/** Dashboard operativo: qué hay que atender ahora y cómo va el periodo. */
import { t, $, esc, icon, debounce, onLangChange } from '../core/boot.js';
import { can, usage } from '../core/context.js';
import { num, pct, relative } from '../core/format.js';
import { initPrivatePage } from './shared/private-page.js';
import { StatsService } from '../services/stats-service.js';
import { withStates, limitBanner } from '../components/states.js';
import { hbars } from '../components/charts.js';
import { rangePicker, rangeOf, statusChip, channelIcon, avatar, simulatedChip } from '../components/bits.js';
import { startLive } from '../components/live.js';

const state = { range: '7', custom: {}, data: null };
export const duration = (s) => (s == null ? '—' : s < 60 ? t('units.seconds', { n: num(s) }) : s < 3600 ? t('units.minutes', { n: num(Math.round(s / 60)) }) : t('units.hours', { n: num(s / 3600, { maximumFractionDigits: 1 }) }));

/** goodUp=false: bajar es mejor (tiempo de respuesta). */
function delta({ value, previous }, goodUp = true) {
  if (previous == null || value == null || !previous) return `<span>${esc(t('dashboard.noPrevious'))}</span>`;
  const d = (value - previous) / previous; const good = d === 0 ? null : (d > 0) === goodUp;
  return `<span class="${good == null ? '' : good ? 'delta-up' : 'delta-down'}">${esc(pct(d, { signed: true, digits: 0 }))}</span><span>${esc(t('dashboard.vsPrevious'))}</span>`;
}
const kpi = (key, m, fmt = num, o = {}) => `<article class="card kpi"><span class="kpi-label">${esc(t('dashboard.kpi.' + key))}</span><span class="kpi-num">${esc(m.value == null ? '—' : fmt(m.value))}</span><span class="kpi-foot">${o.now ? esc(t('dashboard.now')) : delta(m, o.goodUp)}</span></article>`;

function setupCard(d) {
  const steps = [['channel', d.channels.some((c) => c.status === 'CONNECTED'), 'channels'], ['knowledge', usage('connect.knowledge_sources.max') > 0, 'knowledge'], ['assistant', false, 'assistant'], ['modules', false, 'integrations']];
  return `<section class="card card-pad stack"><div><h2 class="t-title-lg">${esc(t('dashboard.setup.title'))}</h2><p class="t-body-md text-muted">${esc(t('dashboard.setup.text'))}</p></div><ol class="setup-list">${steps.map(([k, done, href]) => `<li class="${done ? 'is-done' : ''}">${icon(done ? 'check_circle' : 'radio_button_unchecked', 'icon-md')}<div class="grow"><p class="t-label-md">${esc(t(`dashboard.setup.${k}.title`))}</p><p class="t-body-sm text-muted">${esc(t(`dashboard.setup.${k}.text`))}</p></div>${done ? '' : `<a class="btn btn-secondary btn-sm" href="${href}">${esc(t('dashboard.setup.go'))}</a>`}</li>`).join('')}</ol></section>`;
}
const pendingRow = (c) => `<a class="pending-row" href="conversations?c=${encodeURIComponent(c.id)}">${avatar(c.contact.displayName, c.contact.anonymous)}<span class="grow stack-xs"><span class="row nowrap"><span class="t-label-md truncate">${esc(c.contact.displayName)}</span>${channelIcon(c.channel)}</span><span class="t-body-sm text-muted truncate">${esc((c.lastMessage || {}).text || '')}</span></span><span class="stack-xs pending-side"><span class="t-body-sm text-muted">${esc(relative(c.updatedAt))}</span>${c.needsHuman ? `<span class="chip tone-warning">${esc(t('inbox.needsHuman'))}</span>` : ''}</span></a>`;

function render(root) {
  const d = state.data; const k = d.kpis; const empty = !k.received.value && !d.pendingConversations.length; const ai = d.aiUsage; const ratio = ai.limit ? Math.min(1, ai.used / ai.limit) : 0;
  root.innerHTML = `${limitBanner({ used: ai.used, limit: ai.limit, labelKey: 'dashboard.aiCredits' })}
    ${empty ? setupCard(d) : `<section class="kpi-grid-6 kpi-3">${kpi('pending', k.pending, num, { now: true })}${kpi('received', k.received)}${kpi('resolved', k.resolved)}${kpi('aiHandledRate', k.aiHandledRate, (v) => pct(v, { digits: 0 }))}${kpi('firstResponseSeconds', k.firstResponseSeconds, duration, { goodUp: false })}${kpi('bookings', k.bookings)}</section>`}
    <div class="dash-grid"><section class="card card-pad"><div class="section-title"><h2 class="t-title-lg">${esc(t('dashboard.pendingTitle'))}</h2><a class="link t-body-sm" href="conversations?status=PENDING">${esc(t('dashboard.seeAll'))}</a></div>
      ${d.pendingConversations.length ? d.pendingConversations.map(pendingRow).join('') : `<p class="t-body-md text-muted">${esc(t('dashboard.nothingPending'))}</p>`}</section>
      <div class="stack"><section class="card card-pad"><div class="section-title"><h2 class="t-title-lg">${esc(t('dashboard.channelsTitle'))}</h2><a class="link t-body-sm" href="channels">${esc(t('dashboard.manage'))}</a></div><ul class="plain-list">${d.channels.map((c) => `<li>${channelIcon(c.code, 'icon-md')}<span class="grow">${esc(t('channels.' + c.code))}</span>${statusChip('enums.channelStatus', c.status)}${c.simulated && c.status === 'CONNECTED' ? simulatedChip() : ''}</li>`).join('')}</ul></section>
      <section class="card card-pad stack-sm"><h2 class="t-title-lg">${esc(t('dashboard.aiTitle'))}</h2><p class="row between t-body-md"><span>${esc(t('dashboard.aiCredits'))}</span><span class="tabular">${esc(ai.limit == null ? t('shell.unlimited', { count: num(ai.used) }) : num(ai.used) + ' / ' + num(ai.limit))}</span></p>${ai.limit ? `<div class="usage-track" role="progressbar" aria-valuenow="${Math.round(ratio * 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(t('dashboard.aiCredits'))}"><div class="usage-fill" style="width:${Math.round(ratio * 100)}%"></div></div>` : ''}<a class="link t-body-sm" href="settings?tab=usage">${esc(t('dashboard.seeUsage'))}</a></section></div></div>
    ${d.byChannel.length ? `<section class="card card-pad"><h2 class="t-title-lg mb-3">${esc(t('dashboard.byChannel'))}</h2><div data-by-channel></div></section>` : ''}`;
  const bc = $('[data-by-channel]', root); if (bc) hbars(bc, d.byChannel.map((c) => ({ label: t('channels.' + c.channel), value: c.conversations })));
}

(async () => {
  const boot = await initPrivatePage({ active: 'dashboard', titleKey: 'shell.nav.dashboard', onScopeChange: () => load() }); if (!boot) return;
  const main = $('main'); main.removeAttribute('aria-busy');
  main.innerHTML = `<div class="page-head"><p class="t-body-md text-muted">${esc(t('dashboard.intro'))}</p><div data-range></div></div><div class="stack" data-body></div>`; const body = $('[data-body]', main);
  const fetchData = () => StatsService.dashboard(rangeOf(state.range, state.custom));
  const load = () => withStates(body, fetchData, (d) => { state.data = d; render(body); }, { rows: 3, height: 110 });
  /** Refresco silencioso: sin esqueletos ni saltos. */
  const refresh = async () => { state.data = await fetchData(); render(body); };
  rangePicker($('[data-range]', main), state, load); await load();
  if (can('connect.read')) startLive(boot.shell, { onResync: refresh, on: { 'connect.conversation.created connect.conversation.updated connect.channel.status_changed': debounce(() => refresh().catch(() => {}), 1200) } });
  onLangChange(() => { $('.page-head p', main).textContent = t('dashboard.intro'); rangePicker($('[data-range]', main), state, load); if (state.data) render(body); });
})();
