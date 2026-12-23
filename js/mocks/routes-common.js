/** [SOLO DEMO] Sesión, contexto, planes, consumo, dashboard, estadísticas, ajustes y auditoría. */
import { route, DEMO_TOKEN_PREFIX } from './mock-router.js';
import { ORG_IDS, orgMeta, USER, ROLE_PERMISSIONS } from './mock-db.js';
import { HttpError, conflict, invalid, paginate, newId, nowIso } from './mock-http.js';
import { PLANS, planOf } from './mock-plans.js';
import { TEAM } from './seed.js';
import { conversationView } from './mock-inbox.js';

export const checkVersion = (cur, body) => { if (body.version !== cur.version) throw conflict(cur.version); };
export const need = (body, fields) => { const f = fields.filter((k) => body[k] == null || String(body[k]).trim() === ''); if (f.length) throw invalid(f.map((field) => ({ field, code: 'REQUIRED' }))); };
export function audit(o, category, action, resourceId = null) { o.audit.unshift({ id: newId('au'), category, action, actor: { type: 'USER', name: USER.name }, resourceId, at: nowIso() }); o.audit.length = Math.min(o.audit.length, 200); }

const session = () => ({ token: DEMO_TOKEN_PREFIX + 'laura', refreshToken: 'demo-refresh', user: USER });
route('GET', '/auth/me', null, () => USER);
route('POST', '/auth/logout', false, () => undefined);
route('POST', '/auth/sso/code', null, () => ({ code: 'demo-code' }));
route('POST', '/auth/sso/exchange', false, session);
route('POST', '/auth/refresh', false, session);
route('GET', '/plans', false, () => PLANS);
route('POST', '/subscription/checkout', 'connect.settings', () => { throw new HttpError(503, 'UNAVAILABLE', 'Sin contratación en la demo'); });
route('POST', '/subscription/portal', 'connect.settings', () => ({ url: null }));

export const usageOf = (o) => ({ ...o.usage, 'connect.channels.max': o.channels.filter((c) => ['CONNECTED', 'ERROR', 'CONNECTING'].includes(c.status)).length, 'connect.agents.max': TEAM.length, 'connect.knowledge_sources.max': o.knowledge.length, 'connect.automations.max': o.automations.filter((a) => a.enabled).length });
route('GET', '/connect/context', null, ({ o, role, ent }) => {
  const m = orgMeta(o.orgId); const p = planOf(m.plan);
  return {
    organization: { id: m.id, name: m.name, currency: 'EUR', timezone: 'Europe/Madrid' }, organizations: ORG_IDS.map((id) => ({ id, name: orgMeta(id).name })), establishments: m.establishments,
    user: { ...USER, role, permissions: ROLE_PERMISSIONS[role] }, plan: { code: p.code, name: p.name, provisional: true, billingCycle: null, renewsAt: null }, entitlements: ent, usage: usageOf(o),
    modules: Object.fromEntries(o.integrations.map((i) => [i.module, { active: i.contracted }])), badges: { conversations: o.conversations.filter((c) => c.status === 'PENDING').length },
  };
});
route('GET', '/connect/team', 'connect.read', () => TEAM);

// ---------- Datos agregados (deterministas por día) ----------
const rnd = (seed) => { let x = Math.sin(seed) * 1e4; x -= Math.floor(x); return x; };
const dayList = (from, to) => { const out = []; const end = new Date((to || nowIso().slice(0, 10)) + 'T12:00:00Z'); const d = new Date((from || new Date(end - 29 * 864e5).toISOString().slice(0, 10)) + 'T12:00:00Z'); while (d <= end && out.length < 400) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); } return out; };
const sum = (l, k) => l.reduce((a, x) => a + x[k], 0);
function series(o, { from, to, establishmentId, channel }) {
  const live = o.conversations.length > 0; const share = establishmentId === 'est_centro' ? 0.35 : establishmentId ? 0.65 : 1; const cs = channel === 'WHATSAPP' ? 0.68 : channel === 'WEBCHAT' ? 0.32 : channel ? 0 : 1;
  return dayList(from, to).map((date) => { const n = Date.parse(date) / 864e5; const wd = new Date(date).getUTCDay(); const conversations = live ? Math.round((9 + rnd(n) * 9 + ([5, 6, 0].includes(wd) ? 7 : 0)) * share * cs) : 0; const messages = Math.round(conversations * (6 + rnd(n + 1) * 3)); const byAi = Math.round(conversations * (0.52 + rnd(n + 2) * 0.16)); const handoffs = Math.round(conversations * (0.14 + rnd(n + 3) * 0.08)); return { date, conversations, messages, resolved: Math.round(conversations * 0.9), byAi, handoffs, bookings: Math.round(conversations * (0.16 + rnd(n + 4) * 0.1)), actions: Math.round(conversations * 1.6), actionErrors: rnd(n + 5) > 0.8 ? Math.round(1.4 * share) : 0, firstResponse: live ? Math.round(70 + rnd(n + 6) * 110) : 0 }; });
}
const avg = (l, k) => (l.length ? Math.round(sum(l, k) / l.length) : null);
const ratio = (a, b) => (b ? Math.round((a / b) * 1000) / 1000 : null);
function previous(q) { const d = dayList(q.from, q.to); const n = d.length; const shift = (x) => new Date(Date.parse(x) - n * 864e5).toISOString().slice(0, 10); return { ...q, from: shift(d[0]), to: shift(d.at(-1)) }; }

route('GET', '/connect/dashboard', 'connect.read', ({ o, query, limit }) => {
  const s = series(o, query); const p = series(o, previous(query)); const inScope = (c) => !query.establishmentId || c.establishmentId === query.establishmentId; const pending = o.conversations.filter((c) => c.status === 'PENDING' && inScope(c));
  const total = sum(s, 'conversations'); const metric = (value, prev) => ({ value, previous: prev });
  return {
    kpis: { received: metric(total, sum(p, 'conversations')), pending: metric(pending.length, null), resolved: metric(sum(s, 'resolved'), sum(p, 'resolved')), aiHandledRate: metric(ratio(sum(s, 'byAi'), total), ratio(sum(p, 'byAi'), sum(p, 'conversations'))), firstResponseSeconds: metric(total ? avg(s, 'firstResponse') : null, sum(p, 'conversations') ? avg(p, 'firstResponse') : null), bookings: metric(sum(s, 'bookings'), sum(p, 'bookings')) },
    byChannel: total ? [{ channel: 'WHATSAPP', conversations: Math.round(total * 0.68) }, { channel: 'WEBCHAT', conversations: total - Math.round(total * 0.68) }] : [],
    channels: o.channels.filter((c) => c.status !== 'COMING_SOON').map((c) => ({ code: c.code, status: c.status, simulated: c.simulated })),
    aiUsage: { used: o.usage['connect.ai_credits_month.max'], limit: limit('connect.ai_credits_month.max') },
    pendingConversations: pending.sort((a, b) => (b.needsHuman - a.needsHuman) || (a.updatedAt < b.updatedAt ? -1 : 1)).slice(0, 5).map((c) => conversationView(o, c)),
  };
});
route('GET', '/connect/stats', 'connect.stats', ({ o, query }) => {
  const s = series(o, query); const total = sum(s, 'conversations'); const msgs = sum(s, 'messages'); const credits = Math.round(sum(s, 'byAi') * 3.1); const eur = (c) => ({ amountCents: Math.round(c), currency: 'EUR' });
  return {
    series: s.map(({ date, conversations, messages, byAi, handoffs }) => ({ date, conversations, messages, aiResolved: byAi, handoffs })),
    totals: { conversations: total, messages: msgs, aiResolvedRate: ratio(sum(s, 'byAi'), total), handoffs: sum(s, 'handoffs'), unresolved: total - sum(s, 'resolved'), bookings: sum(s, 'bookings'), actions: sum(s, 'actions'), actionErrors: sum(s, 'actionErrors') },
    responseTimes: { firstResponseSeconds: total ? avg(s, 'firstResponse') : null, aiSeconds: total ? 4 : null, humanSeconds: total ? 412 : null, resolutionMinutes: total ? 74 : null },
    actions: total ? [['booking.availability.read', 0.42, 0.01], ['menu.items.read', 0.25, 0], ['booking.reservation.create', 0.16, 0.04], ['menu.allergens.read', 0.1, 0], ['loyalty.balance.read', 0.07, 0]].map(([code, k, e]) => ({ code, executions: Math.round(sum(s, 'actions') * k), errors: Math.round(sum(s, 'actions') * k * e) })) : [],
    campaigns: o.campaigns.filter((c) => c.totals.sent).map((c) => ({ id: c.id, name: c.name, sent: c.totals.sent, delivered: c.totals.delivered, read: c.totals.read, replied: c.totals.replied })),
    aiUsage: { inputTokens: credits * 1450, outputTokens: credits * 160, credits, estimatedCost: eur(credits * 0.42) },
    topics: total ? [['BOOKING', 0.34], ['HOURS', 0.21], ['MENU', 0.17], ['ALLERGENS', 0.1], ['GROUPS', 0.07], ['PARKING', 0.06], ['COMPLAINT', 0.05]].map(([topic, k]) => ({ topic, conversations: Math.round(total * k) })) : [],
    opportunities: { available: false, items: total ? [['UNCOVERED_QUESTION', '¿Hay parking cerca?', 23], ['MISSING_PRODUCT', 'Paella para llevar', 14], ['LOST_BOOKING', 'Sábados a las 21:30', 11], ['RECURRING_COMPLAINT', 'Espera entre platos', 6]].map(([kind, subject, occurrences]) => ({ kind, subject, occurrences })) : [] },
  };
});
route('GET', '/connect/usage', 'connect.read', ({ o, ent }) => {
  const u = usageOf(o); const ai = o.usage['connect.ai_credits_month.max']; const eur = (c) => ({ amountCents: Math.round(c), currency: 'EUR' }); const wa = o.templates.length ? 412 : 0;
  const month = new Date(); return {
    periodStart: new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1)).toISOString(), periodEnd: new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)).toISOString(),
    limits: ent.filter((e) => e.valueType === 'NUMBER').map((e) => ({ featureCode: e.featureCode, used: u[e.featureCode] || 0, limit: e.value })),
    costs: [{ origin: 'CONNECT', quantity: null, unit: null, cost: null, estimated: false }, { origin: 'AI', quantity: ai, unit: 'CREDIT', cost: eur(ai * 0.42), estimated: true }, { origin: 'PROVIDER', quantity: wa, unit: 'TEMPLATE_MESSAGE', cost: eur(wa * 6), estimated: true }],
  };
});

// ---------- Ajustes y auditoría ----------
route('GET', '/connect/settings', 'connect.read', ({ o }) => o.settings);
route('PUT', '/connect/settings', 'connect.settings', ({ o, body }) => { checkVersion(o.settings, body); if (!(body.retentionMonths >= 1 && body.retentionMonths <= 60)) throw invalid([{ field: 'retentionMonths', code: 'RANGE', min: 1, max: 60 }]); if (body.attachmentRetentionMonths > body.retentionMonths) throw invalid([{ field: 'attachmentRetentionMonths', code: 'MAX', max: body.retentionMonths }]); o.settings = { ...body, version: body.version + 1 }; audit(o, 'SETTINGS', 'settings.updated'); return o.settings; });
route('GET', '/connect/audit-log', 'connect.audit', ({ o, query }) => paginate(o.audit.filter((a) => !query.category || a.category === query.category), query));
