/** [SOLO DEMO] Asistente, conocimiento, canales, widget, integraciones, plantillas, envíos y automatizaciones. */
import { route } from './mock-router.js';
import { HttpError, invalid, planLimit, notInPlan, paginate, idempotent, newId, nowIso } from './mock-http.js';
import { emit, later } from './mock-events.js';
import { answer } from './mock-ai.js';
import { find } from './mock-inbox.js';
import { checkVersion, need, audit, usageOf } from './routes-common.js';
import { CAMPAIGN_TRANSITIONS, SYNCED_SOURCES, RETRYABLE_ERRORS } from '../domain/connect.js';
import { unknownVariables } from '../domain/template.js';

const byKey = (list, k, v) => { const x = list.find((y) => y[k] === v); if (!x) throw new HttpError(404, 'NOT_FOUND', 'No existe'); return x; };
const COST = 6; // céntimos por plantilla: valor de ejemplo

// ---------- Asistente ----------
const autoAllowed = (mode, limit) => { if (mode === 'AUTO' && !limit('connect.ai.auto')) throw notInPlan('connect.ai.auto'); };
route('GET', '/connect/assistant', 'connect.read', ({ o }) => o.assistant);
route('PUT', '/connect/assistant', 'connect.assistant', ({ o, body, limit }) => { checkVersion(o.assistant, body); need(body, ['name']); if (!body.languages.length) throw invalid([{ field: 'languages', code: 'REQUIRED' }]); autoAllowed(body.defaultMode, limit); o.assistant = { ...body, version: body.version + 1 }; audit(o, 'ASSISTANT', 'assistant.updated'); return o.assistant; });
route('POST', '/connect/assistant/simulations', 'connect.assistant', ({ o, body }) => { const last = body.messages.at(-1); need(last || {}, ['text']); const r = answer(o, last.text, { config: body.assistant || o.assistant, simulated: true }); return { reply: r.text, sources: r.sources, tools: r.tools, handoffReason: r.handoff, unknown: r.unknown, blocked: r.blocked }; });

// ---------- Conocimiento ----------
function process(orgId, id) {
  later(900, (db) => { const s = db.orgs[orgId].knowledge.find((x) => x.id === id); if (s) s.status = 'PROCESSING'; });
  later(3200, (db) => { const s = db.orgs[orgId].knowledge.find((x) => x.id === id); if (!s) return; const bad = s.type === 'URL' && /localhost|127\.|192\.168|10\./.test(s.url || '') ? 'URL_BLOCKED' : s.type === 'PDF' && /vinos/.test(s.fileName || '') ? 'UNREADABLE' : null; Object.assign(s, { status: bad ? 'ERROR' : 'READY', error: bad ? { code: bad } : null, processedAt: nowIso(), itemCount: bad ? 0 : Math.max(1, s.itemCount) }); });
}
function checkSource(b) { need(b, ['title', 'type']); if (['FAQ', 'TEXT', 'HOURS', 'POLICY'].includes(b.type)) need(b, b.type === 'FAQ' ? ['question', 'content'] : ['content']); if (['PDF', 'FILE'].includes(b.type)) need(b, ['attachmentId']); if (b.type === 'URL' && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(b.url || '')) throw invalid([{ field: 'url', code: 'URL_HTTPS' }]); }
route('GET', '/connect/knowledge-sources', 'connect.read', ({ o, query }) => { const q = String(query.q || '').toLowerCase(); return paginate(o.knowledge.filter((s) => (!query.type || s.type === query.type) && (!query.status || s.status === query.status) && (!q || (s.title + ' ' + (s.content || '')).toLowerCase().includes(q))), query); });
route('POST', '/connect/knowledge-sources', 'connect.knowledge', ({ db, o, body, headers, limit }) => idempotent(db, o.orgId, headers, () => {
  const max = limit('connect.knowledge_sources.max'); if (max != null && o.knowledge.length >= max) throw planLimit('connect.knowledge_sources.max', max); checkSource(body);
  if (SYNCED_SOURCES.includes(body.type) && byKey(o.integrations, 'module', body.type === 'PAGES' ? 'PAGES' : 'MENU').status !== 'ACTIVE') throw new HttpError(409, 'MODULE_REQUIRED', 'Módulo sin activar');
  const now = nowIso(); const s = { id: newId('ks'), type: body.type, title: body.title, enabled: body.enabled !== false, status: 'QUEUED', content: body.content || null, question: body.question || null, url: body.url || null, fileName: body.attachmentId ? find(o.attachments, body.attachmentId).fileName : null, attachmentId: body.attachmentId || null, establishmentId: body.establishmentId || null, itemCount: 0, error: null, processedAt: null, updatedAt: now, version: 1 };
  o.knowledge.unshift(s); process(o.orgId, s.id); audit(o, 'KNOWLEDGE', 'knowledge.created', s.id); return s;
}));
route('PUT', '/connect/knowledge-sources/{id}', 'connect.knowledge', ({ o, params, body }) => {
  const s = find(o.knowledge, params.id); checkVersion(s, body); checkSource({ ...s, ...body }); const again = !SYNCED_SOURCES.includes(s.type) && ['content', 'question', 'url', 'attachmentId'].some((k) => body[k] !== undefined && body[k] !== s[k]);
  ['title', 'enabled', 'establishmentId', ...(SYNCED_SOURCES.includes(s.type) ? [] : ['content', 'question', 'url', 'attachmentId'])].forEach((k) => { if (body[k] !== undefined) s[k] = body[k]; }); s.updatedAt = nowIso(); s.version += 1; if (again) { s.status = 'QUEUED'; s.error = null; process(o.orgId, s.id); } audit(o, 'KNOWLEDGE', 'knowledge.updated', s.id); return s;
});
route('DELETE', '/connect/knowledge-sources/{id}', 'connect.knowledge', ({ o, params }) => { find(o.knowledge, params.id); o.knowledge = o.knowledge.filter((s) => s.id !== params.id); audit(o, 'KNOWLEDGE', 'knowledge.deleted', params.id); });
route('POST', '/connect/knowledge-sources/{id}/reprocess', 'connect.knowledge', ({ db, o, params, headers }) => idempotent(db, o.orgId, headers, () => { const s = find(o.knowledge, params.id); s.status = 'QUEUED'; s.error = null; s.version += 1; process(o.orgId, s.id); return s; }));

// ---------- Canales y widget ----------
const channelEvent = (o, c) => emit(o.orgId, 'connect.channel.status_changed', { code: c.code, status: c.status, lastError: c.lastError });
route('GET', '/connect/channels', 'connect.read', ({ o }) => o.channels);
route('PUT', '/connect/channels/{code}', 'connect.channels', ({ o, params, body, limit }) => { const c = byKey(o.channels, 'code', params.code); checkVersion(c, body); autoAllowed(body.aiMode, limit); ['aiMode', 'welcomeMessage', 'useBusinessHours', 'hours'].forEach((k) => { if (body[k] !== undefined) c[k] = body[k]; }); if (body.displayName && c.identity) c.identity.displayName = body.displayName; c.version += 1; audit(o, 'CHANNEL', 'channel.updated', c.code); return c; });
route('POST', '/connect/channels/{code}/connect', 'connect.channels', ({ db, o, params, headers, limit }) => idempotent(db, o.orgId, headers, () => {
  const c = byKey(o.channels, 'code', params.code); if (c.status === 'COMING_SOON') throw new HttpError(409, 'CHANNEL_NOT_AVAILABLE', 'Próximamente'); const max = limit('connect.channels.max'); if (['NOT_CONFIGURED', 'DISCONNECTED'].includes(c.status) && max != null && usageOf(o)['connect.channels.max'] >= max) throw planLimit('connect.channels.max', max);
  c.status = 'CONNECTING'; c.lastError = null; c.version += 1; channelEvent(o, c); audit(o, 'CHANNEL', 'channel.connect_requested', c.code);
  later(1800, (d) => { const org = d.orgs[o.orgId]; const x = byKey(org.channels, 'code', c.code); if (x.status !== 'CONNECTING') return; x.status = 'CONNECTED'; x.connectedAt = nowIso(); x.version += 1; x.identity = x.identity || { displayName: org.widget.title, address: c.code === 'WHATSAPP' ? '+34 900 000 000' : 'connect.skrat.me', avatarUrl: null }; channelEvent(org, x); });
  return { channel: c, redirectUrl: null };
}));
route('POST', '/connect/channels/{code}/disconnect', 'connect.channels', ({ o, params }) => { const c = byKey(o.channels, 'code', params.code); if (!['CONNECTED', 'ERROR', 'CONNECTING'].includes(c.status)) throw new HttpError(409, 'INVALID_TRANSITION', 'No está conectado'); c.status = 'DISCONNECTED'; c.lastError = null; c.version += 1; channelEvent(o, c); audit(o, 'CHANNEL', 'channel.disconnected', c.code); return c; });
route('GET', '/connect/widget', 'connect.read', ({ o }) => o.widget);
route('PUT', '/connect/widget', 'connect.channels', ({ o, body }) => { checkVersion(o.widget, body); ['primaryColor', 'textColor'].forEach((k) => { if (!/^#[0-9a-f]{6}$/i.test(body[k])) throw invalid([{ field: k, code: 'COLOR' }]); }); const bad = body.allowedDomains.filter((d) => !/^(\*\.)?([a-z0-9-]+\.)+[a-z]{2,}$/i.test(d)); if (bad.length) throw invalid([{ field: 'allowedDomains', code: 'DOMAIN' }]); o.widget = { ...body, widgetKey: o.widget.widgetKey, version: body.version + 1 }; audit(o, 'CHANNEL', 'widget.updated'); return o.widget; });

// ---------- Integraciones ----------
route('GET', '/connect/integrations', 'connect.read', ({ o }) => o.integrations);
route('PUT', '/connect/integrations/{module}', 'connect.integrations', ({ o, params, body }) => { const i = byKey(o.integrations, 'module', params.module); checkVersion(i, body); if (!i.contracted) throw new HttpError(409, 'MODULE_REQUIRED', 'Módulo no contratado'); i.status = body.active ? 'ACTIVE' : 'INACTIVE'; body.actions.forEach((a) => { const x = i.actions.find((y) => y.code === a.code); if (x) { x.enabled = a.enabled; x.requiresConfirmation = x.kind === 'SENSITIVE' ? true : a.requiresConfirmation; } }); i.version += 1; audit(o, 'INTEGRATION', 'integration.updated', i.module); return i; });
route('GET', '/connect/integrations/{module}/executions', 'connect.read', ({ o, params, query }) => paginate(o.executions.filter((e) => e.module === params.module), query));

// ---------- Plantillas ----------
route('GET', '/connect/message-templates', 'connect.read', ({ o, query }) => o.templates.filter((t) => (!query.channel || t.channel === query.channel) && (!query.status || t.status === query.status)));
route('POST', '/connect/message-templates', 'connect.campaigns', ({ db, o, body, headers }) => idempotent(db, o.orgId, headers, () => { need(body, ['name', 'body']); const bad = unknownVariables(body.body); if (bad.length) throw invalid([{ field: 'body', code: 'UNKNOWN_VARIABLE', params: { names: bad.join(', ') } }]); if (body.category === 'COMMERCIAL' && !/baja|stop|спри/i.test(body.body)) throw invalid([{ field: 'body', code: 'OPT_OUT_REQUIRED' }]); const t = { id: newId('tp'), name: body.name, channel: body.channel, category: body.category, language: body.language, body: body.body, status: 'IN_REVIEW', rejectionReason: null, version: 1, createdAt: nowIso() }; o.templates.unshift(t); later(6000, (d) => { const x = d.orgs[o.orgId].templates.find((y) => y.id === t.id); if (x) x.status = 'APPROVED'; }); audit(o, 'CAMPAIGN', 'template.created', t.id); return t; }));
route('DELETE', '/connect/message-templates/{id}', 'connect.campaigns', ({ o, params }) => { find(o.templates, params.id); if (o.automations.some((a) => a.enabled && a.templateId === params.id) || o.campaigns.some((c) => ['SCHEDULED', 'SENDING', 'PAUSED'].includes(c.status) && c.templateId === params.id)) throw new HttpError(409, 'TEMPLATE_IN_USE', 'En uso'); o.templates = o.templates.filter((t) => t.id !== params.id); });

// ---------- Envíos (el segmento lo resuelve Marketing) ----------
route('GET', '/crm/segments', 'connect.campaigns', ({ o, query }) => paginate(o.segments.map((s) => ({ id: s.id, name: s.name, memberCount: s.size })), query));
function estimate(o, { segmentId, category }) {
  const s = find(o.segments, segmentId); const pct = (k) => Math.round(s.size * k); const ex = [['NO_ADDRESS', pct(0.05)], ['OPTED_OUT', pct(0.03)], ...(category === 'COMMERCIAL' ? [['NO_CONSENT', pct(0.18)], ['FREQUENCY_CAP', pct(0.03)]] : [])].map(([reason, count]) => ({ reason, count })).filter((x) => x.count); const valid = s.size - ex.reduce((a, x) => a + x.count, 0);
  return { segmentSize: s.size, validRecipients: valid, exclusions: ex, estimatedCost: { amountCents: valid * COST, currency: 'EUR' }, costNote: 'ESTIMATE_PROVIDER_RATES' };
}
const guard = (limit) => { if (!limit('connect.campaigns')) throw notInPlan('connect.campaigns'); };
route('GET', '/connect/campaigns', 'connect.read', ({ o, query }) => paginate(o.campaigns.filter((c) => !query.status || c.status === query.status), query));
route('GET', '/connect/campaigns/{id}', 'connect.read', ({ o, params }) => find(o.campaigns, params.id));
route('POST', '/connect/campaigns/estimate', 'connect.campaigns', ({ o, body }) => estimate(o, body));
route('POST', '/connect/campaigns', 'connect.campaigns', ({ db, o, body, headers, limit }) => idempotent(db, o.orgId, headers, () => {
  guard(limit); need(body, ['name', 'segmentId', 'templateId']); const t = find(o.templates, body.templateId); if (t.status !== 'APPROVED') throw invalid([{ field: 'templateId', code: 'TEMPLATE_NOT_READY' }]); if (t.channel !== body.channel) throw invalid([{ field: 'templateId', code: 'TEMPLATE_CHANNEL' }]);
  if (body.scheduledAt && Date.parse(body.scheduledAt) < Date.now()) throw invalid([{ field: 'scheduledAt', code: 'PAST_DATE' }]); const e = estimate(o, { segmentId: body.segmentId, category: t.category }); if (!e.validRecipients) throw new HttpError(409, 'NO_RECIPIENTS', 'Sin destinatarios');
  const c = { id: newId('cp'), name: body.name, marketingCampaignId: newId('mkc'), segmentId: body.segmentId, segmentName: find(o.segments, body.segmentId).name, channel: body.channel, category: t.category, templateId: t.id, variables: body.variables || {}, status: 'DRAFT', scheduledAt: body.scheduledAt || null, startedAt: null, finishedAt: null, estimatedCost: e.estimatedCost, totals: { recipients: e.validRecipients, sent: 0, delivered: 0, read: 0, replied: 0, failed: 0, retryable: 0, optedOut: 0 }, createdAt: nowIso(), version: 1 };
  o.campaigns.unshift(c); audit(o, 'CAMPAIGN', 'campaign.created', c.id); return c;
}));
function send(orgId, id) { later(1500, (db) => { const c = db.orgs[orgId].campaigns.find((x) => x.id === id); if (!c || c.status !== 'SENDING') return; const n = c.totals.recipients; const f = Math.round(n * 0.05); c.totals = { recipients: n, sent: n, delivered: n - f, read: Math.round(n * 0.4), replied: 0, failed: f, retryable: Math.ceil(f / 2), optedOut: 0 }; c.status = 'COMPLETED'; c.finishedAt = nowIso(); c.version += 1; }); }
route('POST', '/connect/campaigns/{id}/actions', 'connect.campaigns', ({ o, params, body, limit }) => { if (['SCHEDULE', 'RESUME'].includes(body.action)) guard(limit); const c = find(o.campaigns, params.id); checkVersion(c, body); if (!CAMPAIGN_TRANSITIONS[c.status].includes(body.action)) throw new HttpError(409, 'INVALID_TRANSITION', 'Acción no disponible'); const go = () => { if (c.scheduledAt && Date.parse(c.scheduledAt) > Date.now()) c.status = 'SCHEDULED'; else { c.status = 'SENDING'; c.startedAt = nowIso(); send(o.orgId, c.id); } }; if (['SCHEDULE', 'RESUME'].includes(body.action)) go(); else c.status = body.action === 'PAUSE' ? 'PAUSED' : 'CANCELLED'; c.version += 1; audit(o, 'CAMPAIGN', 'campaign.' + body.action.toLowerCase(), c.id); return c; });
const ERR = ['RECIPIENT_UNAVAILABLE', 'PROVIDER_ERROR', 'OPTED_OUT', 'RATE_LIMITED', 'TEMPLATE_PAUSED'];
route('GET', '/connect/campaigns/{id}/deliveries', 'connect.read', ({ o, params, query }) => { const c = find(o.campaigns, params.id); const t = c.totals; const names = ['Marta V.', 'Jon E.', 'Pablo N.', 'Lucía P.', 'Iván M.', 'Sofía L.', 'Teo V.', 'Nerea G.']; const l = Array.from({ length: t.sent }, (_, i) => { const s = i < t.failed ? 'FAILED' : i < t.failed + t.read ? 'READ' : 'DELIVERED'; const code = i < t.retryable ? ['RECIPIENT_UNAVAILABLE', 'PROVIDER_ERROR', 'RATE_LIMITED'][i % 3] : ERR[2]; return { id: `${c.id}_${i}`, contactName: names[i % names.length], addressMasked: '••• ••• ' + String(100 + ((i * 37) % 900)), status: s, errorCode: s === 'FAILED' ? code : null, retryable: s === 'FAILED' && RETRYABLE_ERRORS.includes(code), attempts: 1, updatedAt: c.finishedAt || c.createdAt }; }); return paginate(l.filter((x) => !query.status || x.status === query.status), query); });
route('POST', '/connect/campaigns/{id}/retries', 'connect.campaigns', ({ db, o, params, headers }) => idempotent(db, o.orgId, headers, () => { const c = find(o.campaigns, params.id); if (!c.totals.retryable) throw new HttpError(409, 'NOTHING_TO_RETRY', 'Nada que reintentar'); const n = c.totals.retryable; c.totals.failed -= n; c.totals.delivered += n; c.totals.retryable = 0; c.version += 1; audit(o, 'CAMPAIGN', 'campaign.retried', c.id); return c; }));

// ---------- Automatizaciones ----------
route('GET', '/connect/automations', 'connect.read', ({ o }) => o.automations);
route('PUT', '/connect/automations/{trigger}', 'connect.campaigns', ({ o, params, body, limit }) => {
  const a = byKey(o.automations, 'trigger', params.trigger); checkVersion(a, body);
  if (body.enabled) { const t = body.templateId && o.templates.find((x) => x.id === body.templateId); if (!t) throw invalid([{ field: 'templateId', code: 'REQUIRED' }]); if (t.status !== 'APPROVED') throw invalid([{ field: 'templateId', code: 'TEMPLATE_NOT_READY' }]); if (t.category === 'COMMERCIAL' && a.category === 'OPERATIONAL') throw invalid([{ field: 'templateId', code: 'TEMPLATE_CATEGORY' }]); const max = limit('connect.automations.max'); if (!a.enabled && max != null && o.automations.filter((x) => x.enabled).length >= max) throw planLimit('connect.automations.max', max); }
  Object.assign(a, { enabled: body.enabled, channel: body.channel, templateId: body.templateId || null, offsetMinutes: body.offsetMinutes || 0, version: a.version + 1 }); audit(o, 'CAMPAIGN', 'automation.updated', a.trigger); return a;
});
