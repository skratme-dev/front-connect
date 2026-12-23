/** [SOLO DEMO] Lógica de conversaciones compartida por las rutas del panel, las del widget y el simulador. */
import { TEAM } from './seed.js';
import { emit, later } from './mock-events.js';
import { answer } from './mock-ai.js';
import { newId, nowIso, notFound } from './mock-http.js';
import { flags } from './mock-db.js';

export const find = (list, id) => { const x = list.find((y) => y.id === id); if (!x) throw notFound(); return x; };
const member = (id) => { const t = TEAM.find((x) => x.id === id); return t ? { id: t.id, name: t.name } : null; };
export const isText = (m) => m.type === 'TEXT' || m.type === 'TEMPLATE';
export function conversationView(o, c) {
  const ct = find(o.contacts, c.contactId); const last = c.messages.filter(isText).at(-1);
  return { id: c.id, channel: c.channel, establishmentId: c.establishmentId, contact: { id: ct.id, displayName: ct.displayName, anonymous: ct.anonymous, linkState: ct.linkState }, status: c.status, aiMode: c.aiMode, needsHuman: c.needsHuman, handoffReason: c.handoffReason, assignee: member(c.assigneeId), tags: c.tags, unreadCount: c.unreadCount, language: c.language, topic: c.topic, lastMessage: last ? { text: last.text || (last.attachments[0] || {}).fileName || '', direction: last.direction, authorType: last.author.type, createdAt: last.createdAt } : null, summary: c.summary, createdAt: c.createdAt, updatedAt: c.updatedAt, closedAt: c.closedAt, windowExpiresAt: c.windowExpiresAt, version: c.version };
}
export const messageView = (c, m) => ({ conversationId: c.id, ...m });
export const publicMessage = (m) => ({ id: m.id, from: m.author.type === 'CUSTOMER' ? 'VISITOR' : m.author.type === 'AI' ? 'ASSISTANT' : 'AGENT', authorName: m.author.name, text: m.text, attachments: m.attachments, clientMessageId: m.clientMessageId, createdAt: m.createdAt });
export const publicState = (c) => ({ status: c.status === 'CLOSED' ? 'CLOSED' : 'OPEN', humanRequested: c.needsHuman, agentName: member(c.assigneeId) ? member(c.assigneeId).name.split(' ')[0] : null });

export function touch(o, c, type = 'connect.conversation.updated', extra = {}) { c.version += 1; emit(o.orgId, type, { conversation: conversationView(o, c), ...extra }); if (c.channel === 'WEBCHAT') emit(o.orgId, 'connect.public.conversation_updated', publicState(c), c.id); }
export function push(o, c, m) {
  const msg = { id: newId('msg'), direction: 'OUT', author: { type: 'SYSTEM', id: null, name: null }, type: 'TEXT', text: null, attachments: [], deliveryStatus: null, attempt: 1, error: null, sources: [], action: null, event: null, templateId: null, clientMessageId: null, createdAt: nowIso(), ...m };
  c.messages.push(msg); if (isText(msg)) { c.updatedAt = msg.createdAt; o.usage['connect.messages_month.max'] += 1; }
  emit(o.orgId, 'connect.message.created', { message: messageView(c, msg) });
  if (c.channel === 'WEBCHAT' && isText(msg)) emit(o.orgId, 'connect.public.message_created', { message: publicMessage(msg) }, c.id);
  return msg;
}
export const timeline = (o, c, code, params = {}) => push(o, c, { direction: 'SYSTEM', type: 'EVENT', event: { code, params } });
const at = (db, orgId, id) => { const o = db.orgs[orgId]; const c = o && o.conversations.find((x) => x.id === id); return c ? { o, c } : null; };

/** Estados de entrega que devolvería el proveedor. */
export function progress(orgId, cid, mid, channel) {
  const steps = channel === 'WHATSAPP' ? [['SENT', 500], ['DELIVERED', 1200], ['READ', 3200]] : [['SENT', 300], ['DELIVERED', 700]];
  steps.forEach(([deliveryStatus, ms]) => later(ms, (db) => { const h = at(db, orgId, cid); const m = h && h.c.messages.find((x) => x.id === mid); if (!m || m.deliveryStatus === 'FAILED') return; m.deliveryStatus = deliveryStatus; emit(orgId, 'connect.message.status_changed', { conversationId: cid, messageId: mid, deliveryStatus, attempt: m.attempt, error: null }); }));
}
export function handoff(o, c, reason) { c.needsHuman = true; c.handoffReason = reason; c.status = 'PENDING'; timeline(o, c, 'HANDOFF_REQUESTED', { reason }); touch(o, c, 'connect.conversation.handoff_requested', { reason }); }

function aiReply(orgId, cid, text) {
  later(1500, (db) => {
    const h = at(db, orgId, cid); if (!h) return; const { o, c } = h; if (c.aiMode !== 'AUTO' || c.needsHuman || c.assigneeId || c.status === 'CLOSED') return;
    const r = answer(o, text); o.usage['connect.ai_credits_month.max'] += 1;
    r.tools.filter((t) => t.code !== 'assist.handoff.request').forEach((t) => runAction(o, c, t));
    const m = push(o, c, { author: { type: 'AI', id: null, name: o.assistant.name }, text: r.text, sources: r.sources, deliveryStatus: 'QUEUED' }); progress(orgId, cid, m.id, c.channel);
    if (r.handoff) handoff(o, c, r.handoff); else { c.status = 'OPEN'; c.unreadCount = 0; touch(o, c); }
  });
}
export function runAction(o, c, t) {
  const action = { id: newId('act'), code: t.code, module: t.module, kind: t.kind, status: t.status, input: t.input, result: t.result, decidedBy: null };
  const m = push(o, c, { direction: 'SYSTEM', type: 'ACTION', author: { type: 'AI', id: null, name: o.assistant.name }, action });
  o.executions.unshift({ id: newId('ex'), module: t.module, code: t.code, status: t.status, conversationId: c.id, errorCode: null, durationMs: 240, at: nowIso() });
  emit(o.orgId, 'connect.assistant.action_executed', { conversationId: c.id, messageId: m.id, action }); return m;
}
export function receive(o, c, text, x = {}) {
  const m = push(o, c, { direction: 'IN', author: { type: 'CUSTOMER', id: null, name: null }, text, ...x });
  if (c.status === 'CLOSED') { c.closedAt = null; timeline(o, c, 'REOPENED'); }
  c.status = 'PENDING'; c.unreadCount += 1; if (c.channel === 'WHATSAPP') c.windowExpiresAt = new Date(Date.now() + 864e5).toISOString();
  touch(o, c); aiReply(o.orgId, c.id, text || ''); return m;
}
export function createConversation(o, { channel, contactId, language = 'es', aiMode }) {
  const ch = o.channels.find((x) => x.code === channel); const now = nowIso();
  const c = { id: newId('cv'), contactId, channel, establishmentId: (o.conversations[0] || {}).establishmentId || null, status: 'OPEN', aiMode: aiMode || ch.aiMode || o.assistant.defaultMode, needsHuman: false, handoffReason: null, assigneeId: null, tags: [], unreadCount: 0, language, topic: null, summary: null, createdAt: now, updatedAt: now, closedAt: null, windowExpiresAt: null, version: 1, notes: [], messages: [] };
  o.conversations.push(c); o.usage['connect.conversations_month.max'] += 1; emit(o.orgId, 'connect.conversation.created', { conversation: conversationView(o, c) }); timeline(o, c, 'CREATED'); return c;
}

// ---------- Actividad simulada ----------
const LINES = ['¿Tenéis terraza cubierta?', '¿Cuál es el horario del domingo?', 'Quería reservar mesa para 4 personas', '¿Admitís perros?', 'Perfecto, gracias', '¿Se puede pagar con Bizum?'];
const NAMES = ['Lucía Prado', 'Iván Mora', 'Sofía Llanos', 'Teo Varela', 'Nerea Gil'];
const pick = (l) => l[Math.floor(Math.random() * l.length)];
export const SCENARIOS = {
  message(o) { const l = o.conversations.filter((c) => c.status !== 'CLOSED' && c.channel === 'WHATSAPP'); if (l.length) receive(o, pick(l), pick(LINES)); },
  conversation(o) {
    if (!o.channels.some((c) => c.code === 'WHATSAPP' && c.status === 'CONNECTED')) return; const name = pick(NAMES); const phone = '+34 600 ' + (222000 + Math.floor(Math.random() * 999));
    const ct = { id: newId('ct'), displayName: name, anonymous: false, email: null, phone, language: 'es', tags: [], identities: [{ channel: 'WHATSAPP', address: phone, verified: true }], linkState: 'UNLINKED', crmCustomerId: null, linkEvidence: null, linkedAt: null, createdAt: nowIso(), version: 1, consents: {} };
    o.contacts.push(ct); receive(o, createConversation(o, { channel: 'WHATSAPP', contactId: ct.id, aiMode: 'AUTO' }), pick(LINES));
  },
  assign(o) { const c = o.conversations.find((x) => x.status !== 'CLOSED' && !x.assigneeId) || o.conversations.find((x) => x.status !== 'CLOSED' && x.assigneeId !== 'u_marcos'); if (!c) return; const moved = !!c.assigneeId; c.assigneeId = 'u_marcos'; timeline(o, c, moved ? 'TRANSFERRED' : 'ASSIGNED', { to: 'Marcos Rey' }); touch(o, c, 'connect.conversation.assigned', { previousAssigneeId: null }); },
  action(o) { const c = o.conversations.find((x) => x.status !== 'CLOSED' && x.channel === 'WHATSAPP'); if (c) runAction(o, c, { code: 'booking.availability.read', module: 'BOOKING', kind: 'READ', status: 'SUCCEEDED', input: { partySize: 4 }, result: 'SLOTS_FOUND' }); },
  channel(o) { const ch = o.channels.find((x) => x.code === 'WHATSAPP'); if (!['CONNECTED', 'ERROR'].includes(ch.status)) return; const down = ch.status === 'CONNECTED'; ch.status = down ? 'ERROR' : 'CONNECTED'; ch.lastError = down ? { code: 'PROVIDER_UNAVAILABLE', at: nowIso(), nextRetryAt: new Date(Date.now() + 12e4).toISOString() } : null; ch.version += 1; emit(o.orgId, 'connect.channel.status_changed', { code: ch.code, status: ch.status, lastError: ch.lastError }); },
};
export const runScenario = (orgId, name) => later(0, (db) => SCENARIOS[name](db.orgs[orgId]));
/** Unos pocos sucesos por carga: suficiente para ver el tiempo real sin llenar la demo. */
export function startSimulation(orgId) {
  let left = 5; const next = () => setTimeout(() => { if (flags().simulate && document.visibilityState === 'visible' && left > 0) { left -= 1; runScenario(orgId, pick(['message', 'message', 'conversation', 'assign', 'action'])); } if (left > 0) next(); }, 25000 + Math.random() * 20000); next();
}
