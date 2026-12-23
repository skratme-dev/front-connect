/** Columna 1: buscador, filtros y lista de conversaciones. */
import { t, $, $$, esc, icon, debounce } from '../../core/boot.js';
import { num, time, date } from '../../core/format.js';
import { avatar, channelIcon } from '../bits.js';
import { emptyView, loadingView } from '../states.js';
import { CONVERSATION_STATUS, LIVE_CHANNELS, AI_MODES } from '../../domain/connect.js';

const sameDay = (iso) => new Date(iso).toDateString() === new Date().toDateString();
const when = (iso) => (sameDay(iso) ? time(iso) : date(iso, { day: 'numeric', month: 'short' }));
const opt = (v, x, cur) => `<option value="${esc(v)}"${String(cur || '') === v ? ' selected' : ''}>${esc(x)}</option>`;
export const activeFilters = (f) => ['channel', 'assignee', 'mode', 'tag', 'unread', 'needsHuman'].filter((k) => f[k]).length;

function row(c, selected, typing) {
  const last = c.lastMessage; const who = last && last.direction === 'OUT' ? (last.authorType === 'AI' ? t('inbox.byAi') : t('inbox.byTeam')) + ': ' : '';
  const ai = c.aiMode === 'AUTO' && c.status !== 'CLOSED' && !c.needsHuman;
  return `<li><a href="?c=${encodeURIComponent(c.id)}" class="cv-row${selected ? ' is-selected' : ''}${c.unreadCount ? ' is-unread' : ''}" data-id="${esc(c.id)}"${selected ? ' aria-current="true"' : ''}>${avatar(c.contact.displayName, c.contact.anonymous)}
    <span class="cv-main"><span class="cv-top"><span class="cv-name truncate">${esc(c.contact.displayName)}</span>${channelIcon(c.channel)}<time class="cv-time" datetime="${esc(c.updatedAt)}">${esc(when(c.updatedAt))}</time></span>
    <span class="cv-mid"><span class="cv-text truncate">${esc(who + ((last && last.text) || t('inbox.noMessages')))}</span>${c.unreadCount ? `<span class="nav-badge cv-unread">${esc(num(c.unreadCount))}<span class="visually-hidden"> ${esc(t('inbox.unread'))}</span></span>` : ''}</span>
    <span class="cv-bottom">${c.needsHuman ? `<span class="chip tone-warning">${icon('priority_high')}${esc(t('inbox.needsHuman'))}</span>` : ai ? `<span class="chip tone-info">${icon('auto_awesome')}${esc(t('inbox.aiHandling'))}</span>` : ''}${c.assignee ? `<span class="cv-assignee">${icon('person')}${esc(c.assignee.name)}</span>` : ''}${c.tags.slice(0, 2).map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</span></span></a></li>`;
}

export function mountList(root, { filters, team, onFilter, onSelect, onMore }) {
  root.innerHTML = `<div class="cv-tools"><div class="row nowrap"><label class="input-icon-field grow">${icon('search')}<span class="visually-hidden">${esc(t('inbox.search'))}</span><input class="input" type="search" data-q placeholder="${esc(t('inbox.search'))}" value="${esc(filters.q || '')}" maxlength="80"></label><button type="button" class="btn btn-icon btn-secondary" data-filter-btn aria-expanded="false" aria-controls="cv-filters" aria-label="${esc(t('inbox.filters'))}">${icon('filter_alt', 'icon-md')}<span class="filter-dot" hidden></span></button></div>
    <div class="cv-status" role="group" aria-label="${esc(t('inbox.statusGroup'))}"></div><div class="cv-filters" id="cv-filters" hidden></div></div><div class="cv-scroll" tabindex="-1"></div>`;
  const status = $('.cv-status', root); const panel = $('.cv-filters', root); const scroll = $('.cv-scroll', root); const btn = $('[data-filter-btn]', root);
  $('[data-q]', root).addEventListener('input', debounce((e) => { filters.q = e.target.value.trim(); onFilter(); }, 300));
  btn.addEventListener('click', () => { panel.hidden = !panel.hidden; btn.setAttribute('aria-expanded', String(!panel.hidden)); });
  function paintFilters() {
    $('.filter-dot', root).hidden = !activeFilters(filters);
    panel.innerHTML = `<div class="cv-filter-grid"><select class="select select-sm" data-f="channel" aria-label="${esc(t('inbox.channel'))}">${opt('', t('inbox.anyChannel'))}${LIVE_CHANNELS.map((c) => opt(c, t('channels.' + c), filters.channel)).join('')}</select>
      <select class="select select-sm" data-f="assignee" aria-label="${esc(t('inbox.assignee'))}">${opt('', t('inbox.anyAssignee'))}${opt('me', t('inbox.mine'), filters.assignee)}${opt('none', t('inbox.unassigned'), filters.assignee)}${team.map((m) => opt(m.id, m.name, filters.assignee)).join('')}</select>
      <select class="select select-sm" data-f="mode" aria-label="${esc(t('inbox.mode'))}">${opt('', t('inbox.anyMode'))}${AI_MODES.map((m) => opt(m, t('enums.aiMode.' + m), filters.mode)).join('')}</select>
      <input class="input input-sm" data-f="tag" maxlength="40" placeholder="${esc(t('inbox.tag'))}" aria-label="${esc(t('inbox.tag'))}" value="${esc(filters.tag || '')}"></div>
      <div class="row between"><span class="row"><label class="checkbox-row"><input type="checkbox" data-f="unread"${filters.unread ? ' checked' : ''}><span>${esc(t('inbox.onlyUnread'))}</span></label><label class="checkbox-row"><input type="checkbox" data-f="needsHuman"${filters.needsHuman ? ' checked' : ''}><span>${esc(t('inbox.needsHuman'))}</span></label></span>${activeFilters(filters) ? `<button type="button" class="btn-quiet" data-clear>${esc(t('inbox.clearFilters'))}</button>` : ''}</div>`;
    $$('[data-f]', panel).forEach((el) => el.addEventListener('change', () => { filters[el.dataset.f] = el.type === 'checkbox' ? el.checked || undefined : el.value.trim() || undefined; paintFilters(); onFilter(); }));
    const clear = $('[data-clear]', panel); if (clear) clear.addEventListener('click', () => { ['channel', 'assignee', 'mode', 'tag', 'unread', 'needsHuman'].forEach((k) => delete filters[k]); paintFilters(); onFilter(); });
  }
  paintFilters();
  status.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { filters.status = b.dataset.s || undefined; onFilter(); } });
  scroll.addEventListener('click', (e) => { if (e.target.closest('[data-more]')) { onMore(e.target.closest('[data-more]')); return; } const a = e.target.closest('[data-id]'); if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); onSelect(a.dataset.id); } });
  scroll.addEventListener('keydown', (e) => { if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return; const l = $$('.cv-row', scroll); const i = l.indexOf(document.activeElement); const n = l[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (n) { e.preventDefault(); n.focus(); } });
  return {
    loading() { scroll.innerHTML = loadingView(6, 76); },
    paint(store) {
      const c = store.state.counts || {}; const focus = document.activeElement && document.activeElement.dataset && scroll.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      status.innerHTML = ['', ...CONVERSATION_STATUS].map((s) => `<button type="button" data-s="${s}" class="${(filters.status || '') === s ? 'active' : ''}" aria-pressed="${(filters.status || '') === s}">${esc(t(s ? 'enums.conversationStatusPlural.' + s : 'inbox.all'))}${s && c[s] != null ? `<span class="count">${esc(num(c[s]))}</span>` : ''}</button>`).join('');
      const l = store.list(); const filtered = filters.q || filters.status || activeFilters(filters);
      scroll.innerHTML = l.length ? `<ul class="cv-list" aria-label="${esc(t('shell.nav.conversations'))}">${l.map((x) => row(x, x.id === store.state.selectedId)).join('')}</ul>${store.state.nextCursor ? `<button type="button" class="btn btn-ghost btn-sm btn-block" data-more>${esc(t('inbox.more'))}</button>` : ''}`
        : emptyView({ iconName: filtered ? 'search_off' : 'forum', title: t(filtered ? 'inbox.noResultsTitle' : 'inbox.emptyTitle'), text: t(filtered ? 'inbox.noResults' : 'inbox.empty'), action: filtered ? '' : `<a class="btn btn-secondary btn-sm" href="channels">${esc(t('inbox.goChannels'))}</a>` });
      if (focus) { const el = $$('[data-id]', scroll).find((x) => x.dataset.id === focus); if (el) el.focus({ preventScroll: true }); }
    },
    scroll,
  };
}
