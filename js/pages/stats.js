/** Estadísticas del periodo. Todo llega agregado del backend; aquí solo se dibuja. */
import { t, $, esc, icon, onLangChange } from '../core/boot.js';
import { num, pct, date, money, compact } from '../core/format.js';
import { initPrivatePage } from './shared/private-page.js';
import { StatsService } from '../services/stats-service.js';
import { withStates, emptyView } from '../components/states.js';
import { lineChart, barChart, hbars } from '../components/charts.js';
import { rangePicker, rangeOf } from '../components/bits.js';
import { LIVE_CHANNELS } from '../domain/connect.js';

const state = { range: '30', custom: {}, channel: '', data: null }; let body;
const secs = (s) => (s == null ? '—' : s < 60 ? t('units.seconds', { n: num(s) }) : t('units.minutes', { n: num(Math.round(s / 60)) }));
const stat = (label, value) => `<div class="stat"><span class="stat-label">${esc(t('stats.' + label))}</span><span class="stat-value">${esc(value)}</span></div>`;
const card = (key, inner, hint) => `<section class="card card-pad stack-sm"><h2 class="t-title-lg">${esc(t(`stats.${key}`))}</h2>${hint ? `<p class="t-body-sm text-muted">${esc(t(`stats.${hint}`))}</p>` : ''}${inner}</section>`;
/** Más de 45 días: por semanas, para que se lea. */
function buckets(series) { if (series.length <= 45) return series.map((s) => ({ ...s, label: date(s.date, { day: 'numeric', month: 'short' }) })); const out = []; series.forEach((s, i) => { if (i % 7 === 0) out.push({ label: date(s.date, { day: 'numeric', month: 'short' }), conversations: 0, aiResolved: 0, handoffs: 0, messages: 0 }); ['conversations', 'aiResolved', 'handoffs', 'messages'].forEach((k) => { out.at(-1)[k] += s[k]; }); }); return out; }
function paint() {
  const d = state.data; const k = d.totals; if (!k.conversations) { body.innerHTML = emptyView({ iconName: 'bar_chart', title: t('stats.emptyTitle'), text: t('stats.empty') }); return; } const b = buckets(d.series); const labels = b.map((x) => x.label); const ai = d.aiUsage;
  body.innerHTML = `<div class="stat-grid">${stat('conversations', num(k.conversations))}${stat('messages', num(k.messages))}${stat('aiResolvedRate', pct(k.aiResolvedRate, { digits: 0 }))}${stat('handoffs', num(k.handoffs))}${stat('unresolved', num(k.unresolved))}${stat('bookings', num(k.bookings))}</div>
    ${card('volume', '<div data-volume></div>')}<div class="dash-grid">${card('resolution', '<div data-resolution></div>')}${card('times', `<div class="stat-grid">${stat('firstResponse', secs(d.responseTimes.firstResponseSeconds))}${stat('aiTime', secs(d.responseTimes.aiSeconds))}${stat('humanTime', secs(d.responseTimes.humanSeconds))}${stat('resolutionTime', d.responseTimes.resolutionMinutes == null ? '—' : t('units.minutes', { n: num(d.responseTimes.resolutionMinutes) }))}</div>`)}</div>
    <div class="dash-grid">${card('actions', `<div class="dt-wrap"><table class="dt"><thead><tr><th>${esc(t('stats.action'))}</th><th class="num">${esc(t('stats.executions'))}</th><th class="num">${esc(t('stats.errors'))}</th></tr></thead><tbody>${d.actions.map((a) => `<tr><td>${esc(t('actions.' + a.code.replace(/\./g, '_')))}</td><td class="num">${esc(num(a.executions))}</td><td class="num">${esc(num(a.errors))}</td></tr>`).join('')}</tbody></table></div>`)}${card('topics', '<div data-topics></div>')}</div>
    ${d.campaigns.length ? card('campaigns', `<div class="dt-wrap"><table class="dt"><thead><tr><th>${esc(t('campaigns.name'))}</th>${['sent', 'delivered', 'read', 'replied'].map((x) => `<th class="num">${esc(t('campaigns.' + x))}</th>`).join('')}</tr></thead><tbody>${d.campaigns.map((c) => `<tr><td>${esc(c.name)}</td>${['sent', 'delivered', 'read', 'replied'].map((x) => `<td class="num">${esc(num(c[x]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`) : ''}
    ${card('aiUsage', `<div class="stat-grid">${stat('credits', num(ai.credits))}${stat('inputTokens', compact(ai.inputTokens))}${stat('outputTokens', compact(ai.outputTokens))}${stat('estimatedCost', money(ai.estimatedCost))}</div>`, 'aiUsageHint')}
    <section class="card card-pad stack-sm"><div class="row"><h2 class="t-title-lg">${esc(t('stats.opportunities'))}</h2>${d.opportunities.available ? '' : `<span class="chip tone-neutral">${esc(t('stats.soon'))}</span>`}</div><p class="t-body-sm text-muted">${esc(t('stats.opportunitiesHint'))}</p><ul class="plain-list">${d.opportunities.items.map((o) => `<li>${icon({ UNCOVERED_QUESTION: 'help', MISSING_PRODUCT: 'search_off', LOST_BOOKING: 'event_busy', RECURRING_COMPLAINT: 'priority_high' }[o.kind], 'icon-md')}<span class="grow stack-xs"><span class="t-label-md">${esc(o.subject)}</span><span class="t-body-sm text-muted">${esc(t('enums.opportunity.' + o.kind))}</span></span><span class="tabular">${esc(t('stats.occurrences', { count: num(o.occurrences) }))}</span></li>`).join('')}</ul></section>`;
  lineChart($('[data-volume]', body), { labels, series: [{ name: t('stats.conversations'), values: b.map((x) => x.conversations) }] });
  barChart($('[data-resolution]', body), { labels, stacked: true, series: [{ name: t('stats.byAi'), values: b.map((x) => x.aiResolved) }, { name: t('stats.byTeam'), values: b.map((x) => Math.max(0, x.conversations - x.aiResolved)) }] });
  hbars($('[data-topics]', body), d.topics.map((x) => ({ label: t('topics.' + x.topic), value: x.conversations })));
}
(async () => {
  const boot = await initPrivatePage({ active: 'stats', titleKey: 'shell.nav.stats', onScopeChange: () => load() }); if (!boot) return; const main = $('main'); main.removeAttribute('aria-busy');
  const load = () => withStates(body, () => StatsService.get({ ...rangeOf(state.range, state.custom), channel: state.channel || undefined }), (d) => { state.data = d; paint(); }, { rows: 4, height: 130 });
  const build = () => { main.innerHTML = `<div class="toolbar"><div data-range></div><select class="select select-sm" data-channel aria-label="${esc(t('inbox.channel'))}"><option value="">${esc(t('inbox.anyChannel'))}</option>${LIVE_CHANNELS.map((c) => `<option value="${c}"${c === state.channel ? ' selected' : ''}>${esc(t('channels.' + c))}</option>`).join('')}</select></div><div class="stack" data-body></div>`; body = $('[data-body]', main); rangePicker($('[data-range]', main), state, load); $('[data-channel]', main).addEventListener('change', (e) => { state.channel = e.target.value; load(); }); };
  build(); await load(); onLangChange(() => { build(); if (state.data) paint(); });
})();
