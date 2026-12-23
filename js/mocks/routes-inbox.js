/** [SOLO DEMO] Conversaciones, mensajes, notas, respuestas rápidas, contactos, adjuntos y ticket SSE. */
import { route } from './mock-router.js';
import { USER } from './mock-db.js';
import { HttpError, invalid, idempotent, newId, nowIso } from './mock-http.js';
import { TEAM, CRM, CRM_DATA } from './seed.js';
import { emit } from './mock-events.js';
import { answer } from './mock-ai.js';
import { find, conversationView, messageView, touch, push, timeline, progress } from './mock-inbox.js';
import { checkVersion, need, audit } from './routes-common.js';
import { ATTACHMENT_RULES } from '../domain/attachments.js';
import { windowState } from '../domain/policy.js';
import { AI_MODES } from '../domain/connect.js';
import { fill, variablesOf } from '../domain/template.js';

const cv = (o, p) => find(o.conversations, p.id); const me = { type: 'HUMAN', id: USER.id, name: USER.name };
const lower = (s) => String(s || '').toLowerCase();
function listed(o, q) {
  const text = lower(q.q);
  return o.conversations.filter((c) => {
    const ct = o.contacts.find((x) => x.id === c.contactId);
    return (!q.channel || c.channel === q.channel) && (!q.establishmentId || c.establishmentId === q.establishmentId) && (!q.mode || c.aiMode === q.mode) && (!q.tag || c.tags.includes(q.tag)) && (!q.contactId || c.contactId === q.contactId) && (q.unread == null || String(q.unread) !== 'true' || c.unreadCount > 0) && (q.needsHuman == null || String(q.needsHuman) !== 'true' || c.needsHuman)
      && (!q.assignee || (q.assignee === 'none' ? !c.assigneeId : c.assigneeId === (q.assignee === 'me' ? USER.id : q.assignee))) && (!text || lower([ct.displayName, ct.phone, ...c.messages.map((m) => m.text)].join(' ')).includes(text));
  });
}
route('GET', '/connect/conversations', 'connect.read', ({ o, query }) => {
  const all = listed(o, query); const n = (s) => all.filter((c) => c.status === s).length; const l = all.filter((c) => !query.status || c.status === query.status).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const size = Math.min(50, Number(query.size) || 25); const from = Number(query.cursor) || 0;
  return { items: l.slice(from, from + size).map((c) => conversationView(o, c)), nextCursor: from + size < l.length ? String(from + size) : null, counts: { PENDING: n('PENDING'), OPEN: n('OPEN'), CLOSED: n('CLOSED') } };
});
route('GET', '/connect/conversations/{id}', 'connect.read', ({ o, params }) => conversationView(o, cv(o, params)));
route('PATCH', '/connect/conversations/{id}', 'connect.reply', ({ o, params, body, limit }) => {
  const c = cv(o, params); checkVersion(c, body);
  if (body.tags) c.tags = [...new Set(body.tags.map((x) => String(x).trim()).filter(Boolean))].slice(0, 10);
  if (body.aiMode && body.aiMode !== c.aiMode) { if (!AI_MODES.includes(body.aiMode)) throw invalid([{ field: 'aiMode', code: 'INVALID' }]); if (body.aiMode === 'AUTO' && !limit('connect.ai.auto')) throw new HttpError(402, 'FEATURE_NOT_IN_PLAN', 'Sin modo automático', { feature: 'connect.ai.auto' }); c.aiMode = body.aiMode; if (body.aiMode === 'AUTO') { c.needsHuman = false; c.handoffReason = null; } timeline(o, c, 'AI_MODE_CHANGED', { mode: body.aiMode }); audit(o, 'CONVERSATION', 'conversation.ai_mode_changed', c.id); }
  touch(o, c); return conversationView(o, c);
});
route('POST', '/connect/conversations/{id}/assignment', 'connect.assign', ({ o, params, body }) => {
  const c = cv(o, params); checkVersion(c, body); const to = body.assigneeId ? TEAM.find((x) => x.id === body.assigneeId) : null; if (body.assigneeId && !to) throw invalid([{ field: 'assigneeId', code: 'NOT_FOUND' }]); const prev = c.assigneeId; if (prev === body.assigneeId) return conversationView(o, c);
  c.assigneeId = body.assigneeId; if (to) { c.needsHuman = false; if (c.aiMode === 'AUTO') c.aiMode = 'COPILOT'; }
  timeline(o, c, !to ? 'UNASSIGNED' : prev ? 'TRANSFERRED' : 'ASSIGNED', to ? { to: to.name } : {}); if (body.note) c.notes.push({ id: newId('nt'), text: String(body.note).slice(0, 2000), author: { id: USER.id, name: USER.name }, createdAt: nowIso() });
  touch(o, c, 'connect.conversation.assigned', { previousAssigneeId: prev }); audit(o, 'CONVERSATION', 'conversation.assigned', c.id); return conversationView(o, c);
});
route('POST', '/connect/conversations/{id}/status', 'connect.reply', ({ o, params, body }) => {
  const c = cv(o, params); checkVersion(c, body); if (body.status === c.status) throw new HttpError(409, 'INVALID_TRANSITION', 'Ya está en ese estado');
  const closing = body.status === 'CLOSED'; const reopening = c.status === 'CLOSED'; c.status = body.status; c.closedAt = closing ? nowIso() : null; if (closing) { c.needsHuman = false; c.handoffReason = null; c.unreadCount = 0; }
  if (closing || reopening) timeline(o, c, closing ? 'CLOSED' : 'REOPENED', { by: USER.name }); touch(o, c); audit(o, 'CONVERSATION', closing ? 'conversation.closed' : 'conversation.reopened', c.id); return conversationView(o, c);
});
route('POST', '/connect/conversations/{id}/read', 'connect.read', ({ o, params }) => { const c = cv(o, params); if (c.unreadCount) { c.unreadCount = 0; touch(o, c); } return conversationView(o, c); });
route('POST', '/connect/conversations/{id}/summary', 'connect.reply', ({ o, params }) => {
  const c = cv(o, params); const said = c.messages.filter((m) => m.direction === 'IN' && m.text).map((m) => `«${m.text.slice(0, 110)}»`); if (!said.length) throw new HttpError(409, 'NOTHING_TO_SUMMARIZE', 'Sin mensajes');
  c.summary = { text: `El cliente ha escrito ${said.length === 1 ? 'un mensaje' : said.length + ' mensajes'}. Empezó con ${said[0]}${said.length > 1 ? ` y lo último ha sido ${said.at(-1)}` : ''}. ${c.status === 'PENDING' ? 'Está pendiente de respuesta.' : 'No queda nada pendiente.'}`, generatedAt: nowIso() };
  o.usage['connect.ai_credits_month.max'] += 1; touch(o, c); return c.summary;
});
route('POST', '/connect/conversations/{id}/suggestions', 'connect.reply', ({ o, params }) => {
  const c = cv(o, params); const last = c.messages.filter((m) => m.direction === 'IN' && m.text).at(-1); if (!last) throw new HttpError(409, 'NOTHING_TO_SUMMARIZE', 'Sin mensajes'); o.usage['connect.ai_credits_month.max'] += 1;
  const recent = c.messages.filter((m) => m.direction === 'IN' && m.text).slice(-3).map((m) => m.text).join(' '); const r = answer(o, last.text, { config: { ...o.assistant, handoffRules: [], welcomeMessage: '' }, simulated: true });
  if (r.unknown && /gluten|cel[ií]ac|alerg/i.test(recent)) { r.unknown = false; r.text = 'Gracias por avisar. Lo consulto con cocina y te confirmo las opciones enseguida.'; }
  return { id: newId('sg'), text: r.text, unknown: r.unknown, sources: r.sources, tools: r.tools.map((t) => ({ ...t })) };
});
route('POST', '/connect/conversations/{id}/actions/{actionId}/decision', 'connect.reply', ({ o, params, body }) => {
  const c = cv(o, params); const m = c.messages.find((x) => x.action && x.action.id === params.actionId); if (!m) throw new HttpError(404, 'NOT_FOUND', 'Sin acción'); if (m.action.status !== 'PENDING_APPROVAL') throw new HttpError(409, 'INVALID_TRANSITION', 'Ya decidida');
  const ok = body.decision === 'APPROVE'; const ct = o.contacts.find((x) => x.id === c.contactId); if (ok && ct.linkState !== 'VERIFIED') throw new HttpError(409, 'IDENTITY_NOT_VERIFIED', 'Identidad sin verificar');
  Object.assign(m.action, { status: ok ? 'SUCCEEDED' : 'REJECTED', result: ok ? 'UPDATED' : null, decidedBy: { id: USER.id, name: USER.name } });
  if (ok && m.action.input.bookingId) (o.bookingChanges ||= {})[m.action.input.bookingId] = { partySize: m.action.input.partySize };
  o.executions.unshift({ id: newId('ex'), module: m.action.module, code: m.action.code, status: m.action.status, conversationId: c.id, errorCode: null, durationMs: 310, at: nowIso() }); audit(o, 'CONVERSATION', ok ? 'action.approved' : 'action.rejected', m.action.id);
  emit(o.orgId, 'connect.assistant.action_executed', { conversationId: c.id, messageId: m.id, action: m.action }); return messageView(c, m);
});

// ---------- Mensajes ----------
route('GET', '/connect/conversations/{id}/messages', 'connect.read', ({ o, params, query }) => { const c = cv(o, params); const end = query.before ? c.messages.findIndex((m) => m.id === query.before) : c.messages.length; const start = Math.max(0, end - Math.min(100, Number(query.size) || 50)); return { items: c.messages.slice(start, end).map((m) => messageView(c, m)), hasMore: start > 0 }; });
route('POST', '/connect/conversations/{id}/messages', 'connect.reply', ({ db, o, params, body, headers }) => idempotent(db, o.orgId, headers, () => {
  const c = cv(o, params); const ch = o.channels.find((x) => x.code === c.channel); if (c.status === 'CLOSED') throw new HttpError(409, 'CONVERSATION_CLOSED', 'Cerrada'); if (ch.status !== 'CONNECTED') throw new HttpError(409, 'CHANNEL_NOT_CONNECTED', 'Canal caído');
  let text = String(body.text || '').trim(); let type = 'TEXT';
  if (body.templateId) { const t = find(o.templates, body.templateId); if (t.status !== 'APPROVED') throw invalid([{ field: 'templateId', code: 'TEMPLATE_NOT_READY' }]); const miss = variablesOf(t.body).filter((v) => !(body.variables || {})[v]); if (miss.length) throw invalid(miss.map((v) => ({ field: 'var_' + v, code: 'REQUIRED' }))); if (t.category === 'COMMERCIAL' && ((o.contacts.find((x) => x.id === c.contactId).consents[c.channel] || {}).status !== 'GRANTED')) throw new HttpError(409, 'CONSENT_REQUIRED', 'Sin consentimiento'); text = fill(t.body, body.variables); type = 'TEMPLATE'; }
  else if (!windowState(c).open) throw new HttpError(409, 'WINDOW_CLOSED', 'Fuera de la ventana de 24 h');
  const attachments = (body.attachmentIds || []).map((id) => { const a = find(o.attachments, id); return { id: a.id, fileName: a.fileName, contentType: a.contentType, sizeBytes: a.sizeBytes, url: null }; });
  if (!text && !attachments.length) throw invalid([{ field: 'text', code: 'REQUIRED' }]); if (text.length > 4000) throw invalid([{ field: 'text', code: 'TOO_LONG' }]);
  const m = push(o, c, { author: me, type, text: text || null, attachments, templateId: body.templateId || null, clientMessageId: body.clientMessageId || null, deliveryStatus: 'QUEUED' });
  c.status = 'OPEN'; c.needsHuman = false; c.unreadCount = 0; if (!c.assigneeId) { c.assigneeId = USER.id; timeline(o, c, 'ASSIGNED', { to: USER.name }); } if (c.aiMode === 'AUTO') { c.aiMode = 'COPILOT'; timeline(o, c, 'AI_MODE_CHANGED', { mode: 'COPILOT' }); }
  touch(o, c); progress(o.orgId, c.id, m.id, c.channel); return messageView(c, m);
}));
route('POST', '/connect/conversations/{id}/messages/{messageId}/retry', 'connect.reply', ({ db, o, params, headers }) => idempotent(db, o.orgId, headers, () => {
  const c = cv(o, params); const m = find(c.messages, params.messageId); if (m.deliveryStatus !== 'FAILED') throw new HttpError(409, 'INVALID_TRANSITION', 'No ha fallado'); if (!windowState(c).open && m.type !== 'TEMPLATE') throw new HttpError(409, 'WINDOW_CLOSED', 'Fuera de ventana');
  Object.assign(m, { deliveryStatus: 'QUEUED', error: null, attempt: m.attempt + 1 }); progress(o.orgId, c.id, m.id, c.channel); return messageView(c, m);
}));

// ---------- Notas y respuestas rápidas ----------
route('GET', '/connect/conversations/{id}/notes', 'connect.read', ({ o, params }) => cv(o, params).notes);
route('POST', '/connect/conversations/{id}/notes', 'connect.reply', ({ db, o, params, body, headers }) => idempotent(db, o.orgId, headers, () => { need(body, ['text']); const n = { id: newId('nt'), text: String(body.text).slice(0, 2000), author: { id: USER.id, name: USER.name }, createdAt: nowIso() }; cv(o, params).notes.push(n); return n; }));
route('DELETE', '/connect/conversations/{id}/notes/{noteId}', 'connect.reply', ({ o, params }) => { const c = cv(o, params); find(c.notes, params.noteId); c.notes = c.notes.filter((n) => n.id !== params.noteId); });
const quick = (o, body, except) => { need(body, ['shortcut', 'text']); if (!/^[a-z0-9-]{2,24}$/.test(body.shortcut)) throw invalid([{ field: 'shortcut', code: 'SLUG' }]); if (o.quickReplies.some((x) => x.shortcut === body.shortcut && x.id !== except)) throw invalid([{ field: 'shortcut', code: 'TAKEN' }]); };
route('GET', '/connect/quick-replies', 'connect.read', ({ o }) => o.quickReplies);
route('POST', '/connect/quick-replies', 'connect.settings', ({ db, o, body, headers }) => idempotent(db, o.orgId, headers, () => { quick(o, body); const r = { id: newId('qr'), shortcut: body.shortcut, text: body.text, version: 1 }; o.quickReplies.push(r); return r; }));
route('PUT', '/connect/quick-replies/{id}', 'connect.settings', ({ o, params, body }) => { const r = find(o.quickReplies, params.id); checkVersion(r, body); quick(o, body, r.id); return Object.assign(r, { shortcut: body.shortcut, text: body.text, version: r.version + 1 }); });
route('DELETE', '/connect/quick-replies/{id}', 'connect.settings', ({ o, params }) => { find(o.quickReplies, params.id); o.quickReplies = o.quickReplies.filter((x) => x.id !== params.id); });

route('POST', '/connect/attachments', 'connect.read', ({ db, o, body, headers }) => idempotent(db, o.orgId, headers, () => { const rule = ATTACHMENT_RULES[body.purpose]; if (!rule || !rule.types[body.contentType]) throw invalid([{ field: 'contentType', code: 'FILE_TYPE' }]); if (body.sizeBytes > rule.maxBytes) throw new HttpError(413, 'FILE_TOO_LARGE', 'Demasiado grande'); const a = { id: newId('at'), purpose: body.purpose, fileName: String(body.fileName).slice(0, 160), contentType: body.contentType, sizeBytes: body.sizeBytes, scanStatus: 'CLEAN', uploadUrl: null, uploadExpiresAt: null }; o.attachments.push(a); return a; }));

// ---------- Contactos ----------
const digits = (s) => String(s || '').replace(/\D/g, '');
function contactView(o, ct) {
  const crm = CRM.find((x) => x.id === ct.crmCustomerId) || null; const d = (crm && CRM_DATA[crm.id]) || {}; const on = (m) => o.integrations.find((i) => i.module === m).status === 'ACTIVE'; const linked = !!crm;
  // Solo se sugiere por teléfono o email verificados en el canal. El nombre nunca cuenta.
  const suggestions = linked || !on('CRM') ? [] : ct.identities.filter((i) => i.verified).flatMap((i) => CRM.filter((c) => digits(c.phone) === digits(i.address)).map((c) => ({ customer: customer(c), evidence: 'VERIFIED_PHONE' })));
  const block = (module, data) => ({ available: on(module) && linked, reason: !on(module) ? 'MODULE_NOT_ACTIVE' : linked ? null : 'NOT_LINKED', items: on(module) && linked ? data || [] : [] });
  return { id: ct.id, displayName: ct.displayName, anonymous: ct.anonymous, email: ct.email, phone: ct.phone, language: ct.language, tags: ct.tags, identities: ct.identities, link: { state: ct.linkState, evidence: ct.linkEvidence, linkedAt: ct.linkedAt, customer: crm ? customer(crm) : null, suggestions }, bookings: block('BOOKING', d.bookings && d.bookings.map((b) => ({ ...b, ...(o.bookingChanges || {})[b.id] }))), orders: block('POS', d.orders), loyalty: block('LOYALTY', d.loyalty ? [d.loyalty] : []), consents: ['WHATSAPP', 'EMAIL', 'SMS'].map((channel) => ({ channel, status: 'UNKNOWN', source: null, evidence: null, updatedAt: null, ...ct.consents[channel] })), interactions: o.conversations.filter((c) => c.contactId === ct.id).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).map((c) => ({ conversationId: c.id, channel: c.channel, status: c.status, topic: c.topic, at: c.updatedAt })), createdAt: ct.createdAt, version: ct.version };
}
const customer = (c) => ({ id: c.id, displayName: c.displayName, email: c.email, phone: c.phone, visits: c.visits, lastVisitAt: c.lastVisitAt, segment: c.segment });
const changed = (o, ct) => { ct.version += 1; o.conversations.filter((c) => c.contactId === ct.id).forEach((c) => touch(o, c)); return contactView(o, ct); };
route('GET', '/connect/contacts/{id}', 'connect.read', ({ o, params }) => contactView(o, find(o.contacts, params.id)));
route('PATCH', '/connect/contacts/{id}', 'connect.contacts', ({ o, params, body }) => { const ct = find(o.contacts, params.id); checkVersion(ct, body); if (body.displayName !== undefined) need(body, ['displayName']); if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) throw invalid([{ field: 'email', code: 'EMAIL' }]); ['displayName', 'email', 'phone', 'language', 'tags'].forEach((k) => { if (body[k] !== undefined) ct[k] = body[k] === '' ? null : body[k]; }); if (body.displayName) ct.anonymous = false; return changed(o, ct); });
route('GET', '/connect/crm-customers', 'connect.contacts', ({ o, query }) => { const q = lower(query.q); if (q.length < 2 || o.orgId !== 'org_elfaro') return { items: [] }; return { items: CRM.filter((c) => lower([c.displayName, c.email, c.phone].join(' ')).includes(q)).slice(0, 8).map(customer) }; });
route('PUT', '/connect/contacts/{id}/crm-link', 'connect.contacts', ({ o, params, body }) => {
  const ct = find(o.contacts, params.id); checkVersion(ct, body); const c = find(CRM, body.customerId); const proven = ct.identities.some((i) => i.verified && digits(i.address) === digits(c.phone)); if (body.evidence !== 'MANUAL' && !proven) throw new HttpError(409, 'IDENTITY_NOT_VERIFIED', 'La prueba no coincide');
  Object.assign(ct, { crmCustomerId: c.id, linkState: proven ? 'VERIFIED' : 'LINKED', linkEvidence: proven ? 'VERIFIED_PHONE' : 'MANUAL', linkedAt: nowIso(), anonymous: false }); o.conversations.filter((x) => x.contactId === ct.id).forEach((x) => timeline(o, x, 'CONTACT_LINKED', { by: USER.name, customer: c.displayName })); audit(o, 'CONTACT', 'contact.linked', ct.id); return changed(o, ct);
});
route('DELETE', '/connect/contacts/{id}/crm-link', 'connect.contacts', ({ o, params }) => { const ct = find(o.contacts, params.id); Object.assign(ct, { crmCustomerId: null, linkState: 'UNLINKED', linkEvidence: null, linkedAt: null }); audit(o, 'CONTACT', 'contact.unlinked', ct.id); return changed(o, ct); });
route('PUT', '/connect/contacts/{id}/consents/{channel}', 'connect.contacts', ({ o, params, body }) => { const ct = find(o.contacts, params.id); if (body.status === 'GRANTED') need(body, ['source', 'evidence']); ct.consents[params.channel] = { status: body.status, source: body.source || 'CONVERSATION', evidence: body.evidence || null, updatedAt: nowIso() }; audit(o, 'PRIVACY', body.status === 'GRANTED' ? 'consent.granted' : 'consent.denied', ct.id); return changed(o, ct); });
const job = (kind, ct) => ({ id: newId('job'), kind, contactId: ct.id, status: 'QUEUED', createdAt: nowIso() });
route('POST', '/connect/contacts/{id}/exports', 'connect.settings', ({ db, o, params, headers }) => idempotent(db, o.orgId, headers, () => { const ct = find(o.contacts, params.id); audit(o, 'PRIVACY', 'contact.export_requested', ct.id); return job('EXPORT', ct); }));
route('POST', '/connect/contacts/{id}/erasures', 'connect.settings', ({ db, o, params, body, headers }) => idempotent(db, o.orgId, headers, () => {
  const ct = find(o.contacts, params.id); if (body.confirmation !== ct.displayName) throw invalid([{ field: 'confirmation', code: 'INVALID' }]); audit(o, 'PRIVACY', 'contact.erasure_requested', ct.id);
  o.conversations.filter((c) => c.contactId === ct.id).forEach((c) => { c.messages = c.messages.filter((m) => m.type === 'EVENT'); c.notes = []; c.summary = null; c.tags = []; c.status = 'CLOSED'; c.closedAt = nowIso(); }); Object.assign(ct, { displayName: 'Contacto eliminado', anonymous: true, email: null, phone: null, tags: [], identities: [], crmCustomerId: null, linkState: 'UNLINKED', linkEvidence: null, linkedAt: null, consents: {} }); changed(o, ct); return { ...job('ERASURE', ct), status: 'COMPLETED' };
}));

route('POST', '/connect/events/ticket', 'connect.read', ({ db, o }) => { const ticket = newId('tk'); db.tickets[ticket] = { orgId: o.orgId, conversationId: null }; return { ticket, expiresInSeconds: 30 }; });
