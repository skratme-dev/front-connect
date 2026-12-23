/** Piezas pequeñas: chips de estado, avatar, icono de canal, estado de la conexión y paginación. */
import { t, esc, icon } from '../core/boot.js';
import { initials, num } from '../core/format.js';
import { CHANNEL_ICON } from '../domain/connect.js';

const TONE = { PENDING: 'warning', OPEN: 'info', CLOSED: 'neutral', CONNECTED: 'success', CONNECTING: 'info', ERROR: 'error', DISCONNECTED: 'neutral', NOT_CONFIGURED: 'neutral', COMING_SOON: 'neutral', ACTIVE: 'success', INACTIVE: 'neutral', NOT_CONTRACTED: 'neutral', QUEUED: 'info', PROCESSING: 'info', READY: 'success', DRAFT: 'neutral', SCHEDULED: 'info', SENDING: 'info', PAUSED: 'warning', COMPLETED: 'success', CANCELLED: 'neutral', FAILED: 'error', IN_REVIEW: 'info', APPROVED: 'success', REJECTED: 'error', SUCCEEDED: 'success', PENDING_APPROVAL: 'warning', SIMULATED: 'info', DELIVERED: 'success', READ: 'success', SENT: 'info', GRANTED: 'success', DENIED: 'error', UNKNOWN: 'neutral', VERIFIED: 'success', LINKED: 'info', UNLINKED: 'neutral', WRITE: 'warning', SENSITIVE: 'error', OPERATIONAL: 'info', COMMERCIAL: 'gold' };
/** group: sección del diccionario con el texto de cada valor. */
export const statusChip = (group, value, tone) => `<span class="chip tone-${tone || TONE[value] || 'neutral'}">${esc(t(group + '.' + value))}</span>`;
export const avatar = (name, anonymous) => `<span class="avatar avatar-sm" aria-hidden="true">${anonymous ? icon('person', 'icon-md') : esc(initials(name))}</span>`;
export const channelIcon = (code, cls = 'icon-sm') => `<span class="ch-icon ch-${esc(code)}" title="${esc(t('channels.' + code))}">${icon(CHANNEL_ICON[code] || 'chat', cls)}<span class="visually-hidden">${esc(t('channels.' + code))}</span></span>`;
/** Aviso obligatorio donde se enseña una conexión que no es real. */
export const simulatedChip = () => `<span class="chip tone-demo">${icon('science')}${esc(t('common.simulated'))}</span>`;

const VIEW = { connecting: ['sync', 'warning'], live: ['wifi', 'success'], reconnecting: ['sync_problem', 'warning'], offline: ['wifi_off', 'error'], stopped: ['pause_circle', 'neutral'] };
/** Discreto cuando va bien (un punto); con texto y botón cuando no. */
export function mountConnection(host, channel) {
  let last = null; let timer = null;
  const paint = () => { const [ic, tone] = VIEW[last.status]; const ok = last.status === 'live'; host.innerHTML = `<div class="conn conn-${tone}${ok ? ' is-ok' : ''}" role="status" title="${esc(t('connection.' + last.status))}">${ok ? '<span class="conn-dot"></span>' : icon(ic)}<span class="${ok ? 'visually-hidden' : 'conn-text'}">${esc(t('connection.' + last.status))}</span>${['offline', 'reconnecting'].includes(last.status) ? `<button type="button" class="conn-retry">${esc(t('common.retry'))}</button>` : ''}</div>`; const b = host.querySelector('button'); if (b) b.addEventListener('click', () => channel.retry()); };
  channel.onStatus((s) => { if (!last && s.status === 'stopped') return; last = s; clearTimeout(timer); if (s.status === 'live') paint(); else timer = setTimeout(paint, 900); }); // un microcorte no parpadea
  document.addEventListener('skrat:langchange', () => { if (last) paint(); });
}

export function pager(host, { page, totalPages, total }, go) {
  if (totalPages < 2) { host.innerHTML = ''; return; }
  host.innerHTML = `<nav class="pager" aria-label="${esc(t('pager.label'))}"><span class="t-body-sm text-muted">${esc(t('pager.status', { page: num(page + 1), pages: num(totalPages), total: num(total) }))}</span><span class="pager-buttons"><button type="button" class="btn btn-secondary btn-sm" data-go="${page - 1}"${page ? '' : ' disabled'}>${esc(t('pager.prev'))}</button><button type="button" class="btn btn-secondary btn-sm" data-go="${page + 1}"${page + 1 < totalPages ? '' : ' disabled'}>${esc(t('pager.next'))}</button></span></nav>`;
  host.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.go))));
}
/** Pestañas accesibles: tabs = [[clave, texto]]. */
export function tabBar(host, tabs, current, onChange) {
  host.innerHTML = `<div class="view-tabs" role="tablist">${tabs.map(([k, x]) => `<button type="button" role="tab" id="tab-${k}" aria-controls="tab-panel" aria-selected="${k === current}" tabindex="${k === current ? 0 : -1}" data-tab="${k}">${esc(x)}</button>`).join('')}</div>`;
  const all = [...host.querySelectorAll('[data-tab]')]; const pick = (b) => { all.forEach((x) => { x.setAttribute('aria-selected', String(x === b)); x.tabIndex = x === b ? 0 : -1; }); onChange(b.dataset.tab); };
  all.forEach((b, i) => { b.addEventListener('click', () => pick(b)); b.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = all[(i + d + all.length) % all.length]; n.focus(); pick(n); } }); });
}
/** Rango de fechas de dashboard y estadísticas. */
export const RANGES = ['7', '30', '90', 'custom'];
export function rangeOf(key, custom = {}) {
  if (key === 'custom') return custom; const iso = (d) => window.SkratUI.isoDate(d); const to = new Date(); const from = new Date(); from.setDate(from.getDate() - Number(key) + 1); return { from: iso(from), to: iso(to) };
}
export function rangePicker(host, state, onChange) {
  const custom = state.range === 'custom'; const cur = rangeOf(state.range, state.custom);
  host.innerHTML = `<div class="row"><div class="segmented" role="group" aria-label="${esc(t('range.label'))}">${RANGES.map((r) => `<button type="button" data-r="${r}" class="${r === state.range ? 'active' : ''}" aria-pressed="${r === state.range}">${esc(t('range.' + r))}</button>`).join('')}</div>${custom ? `<input class="input input-date" type="date" data-d="from" value="${esc(cur.from || '')}" max="${esc(cur.to || '')}" aria-label="${esc(t('range.from'))}"><input class="input input-date" type="date" data-d="to" value="${esc(cur.to || '')}" min="${esc(cur.from || '')}" aria-label="${esc(t('range.to'))}">` : ''}</div>`;
  host.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => { state.custom = rangeOf(state.range, state.custom); state.range = b.dataset.r; rangePicker(host, state, onChange); onChange(); }));
  host.querySelectorAll('[data-d]').forEach((i) => i.addEventListener('change', () => { state.custom = { ...state.custom, [i.dataset.d]: i.value }; if (state.custom.from && state.custom.to && state.custom.from <= state.custom.to) onChange(); }));
}
