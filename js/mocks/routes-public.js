/** [SOLO DEMO] API pública del widget: sin sesión del negocio, con clave pública y token opaco del visitante. */
import { route } from './mock-router.js';
import { HttpError, notFound, invalid, idempotent, newId, nowIso } from './mock-http.js';
import { createConversation, receive, publicMessage, publicState, isText, handoff, timeline, touch } from './mock-inbox.js';
import { CRM } from './seed.js';

const orgOf = (db, key) => { const o = Object.values(db.orgs).find((x) => x.widget.widgetKey === key); if (!o) throw notFound(); return o; };
const up = (o) => { if (o.channels.find((c) => c.code === 'WEBCHAT').status !== 'CONNECTED') throw new HttpError(409, 'CHANNEL_NOT_CONNECTED', 'Chat no disponible'); };
/** El token identifica a la conversación: el visitante nunca envía ids internos. */
function visitor(db, headers) { const token = headers['X-Visitor-Token']; for (const o of Object.values(db.orgs)) { const v = o.visitors[token]; if (v) return { o, v, c: o.conversations.find((x) => x.id === v.conversationId) }; } throw new HttpError(401, 'UNAUTHORIZED', 'Visitante desconocido'); }

route('GET', '/public/connect/widgets/{widgetKey}', false, ({ db, params }) => { const o = orgOf(db, params.widgetKey); up(o); const { version, allowedDomains, ...w } = o.widget; const ch = o.channels.find((c) => c.code === 'WEBCHAT'); const h = o.settings.businessHours; const day = h.find((x) => x.day === (new Date().getDay() || 7)); return { ...w, assistantName: o.assistant.name, discloseAi: o.assistant.discloseAi, aiActive: (ch.aiMode || o.assistant.defaultMode) === 'AUTO', availability: { teamOnline: !day.closed, today: day.ranges } }; });
route('POST', '/public/connect/widgets/{widgetKey}/conversations', false, ({ db, params, body, headers }) => {
  const o = orgOf(db, params.widgetKey); return idempotent(db, o.orgId, headers, () => {
    up(o); if (!body.privacyAccepted) throw invalid([{ field: 'privacyAccepted', code: 'REQUIRED' }]); const id = newId('ct'); const n = Math.floor(1000 + Math.random() * 9000);
    o.contacts.push({ id, displayName: 'Visitante ' + n, anonymous: true, email: null, phone: null, language: body.language, tags: [], identities: [{ channel: 'WEBCHAT', address: 'v_' + n, verified: false }], linkState: 'UNLINKED', crmCustomerId: null, linkEvidence: null, linkedAt: null, createdAt: nowIso(), version: 1, consents: {} });
    const c = createConversation(o, { channel: 'WEBCHAT', contactId: id, language: body.language }); const visitorToken = newId('vt') + newId('x'); o.visitors[visitorToken] = { conversationId: c.id, contactId: id, code: null }; return { visitorToken, conversation: publicState(c) };
  });
});
route('GET', '/public/connect/conversation', false, ({ db, headers }) => publicState(visitor(db, headers).c));
route('GET', '/public/connect/conversation/messages', false, ({ db, headers }) => ({ items: visitor(db, headers).c.messages.filter(isText).slice(-100).map(publicMessage) }));
route('POST', '/public/connect/conversation/messages', false, ({ db, headers, body }) => { const { o, c } = visitor(db, headers); return idempotent(db, o.orgId, headers, () => { const text = String(body.text || '').trim(); if (!text) throw invalid([{ field: 'text', code: 'REQUIRED' }]); if (text.length > 1000) throw invalid([{ field: 'text', code: 'TOO_LONG' }]); up(o); return publicMessage(receive(o, c, text, { clientMessageId: body.clientMessageId || null })); }); });
route('POST', '/public/connect/conversation/handoff', false, ({ db, headers }) => { const { o, c } = visitor(db, headers); if (!c.needsHuman) handoff(o, c, 'CUSTOMER_REQUEST'); return publicState(c); });
/** Código de demostración: 246810. El real lo envía el backend por email o SMS. */
route('POST', '/public/connect/conversation/verification', false, ({ db, headers, body }) => { const { v } = visitor(db, headers); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.value || '') && !/^\+?[\d\s]{9,18}$/.test(body.value || '')) throw invalid([{ field: 'value', code: 'INVALID' }]); v.code = { value: body.value, tries: 0 }; return { expiresInSeconds: 600 }; });
route('POST', '/public/connect/conversation/verification/confirm', false, ({ db, headers, body }) => {
  const { o, c, v } = visitor(db, headers); if (!v.code) throw new HttpError(409, 'INVALID_TRANSITION', 'Sin código pedido'); if (v.code.tries >= 5) throw new HttpError(429, 'RATE_LIMITED', 'Demasiados intentos'); if (body.code !== '246810') { v.code.tries += 1; return { verified: false }; }
  const ct = o.contacts.find((x) => x.id === v.contactId); const { value } = v.code; const isMail = value.includes('@'); const clean = (s) => String(s || '').replace(/\D/g, ''); const hits = CRM.filter((x) => (isMail ? x.email === value.toLowerCase() : clean(x.phone) === clean(value))); v.code = null;
  if (isMail) ct.email = value.toLowerCase(); else ct.phone = value; ct.identities.push({ channel: isMail ? 'EMAIL' : 'PHONE', address: value, verified: true });
  // Solo se vincula solo si el dato verificado corresponde a un único cliente.
  if (hits.length === 1) Object.assign(ct, { crmCustomerId: hits[0].id, displayName: hits[0].displayName, anonymous: false, linkState: 'VERIFIED', linkEvidence: isMail ? 'VERIFIED_EMAIL' : 'VERIFIED_PHONE', linkedAt: nowIso() }); ct.version += 1; timeline(o, c, 'CONTACT_VERIFIED', {}); touch(o, c); return { verified: true };
});
route('POST', '/public/connect/conversation/events/ticket', false, ({ db, headers }) => { const { o, c } = visitor(db, headers); const ticket = newId('tk'); db.tickets[ticket] = { orgId: o.orgId, conversationId: c.id }; return { ticket, expiresInSeconds: 30 }; });
