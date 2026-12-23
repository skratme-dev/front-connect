/** Columna 2: cabecera, avisos, historial y redacción de la conversación activa. */
import { t, $, esc, icon } from '../../core/boot.js';
import { can, hasFeature } from '../../core/context.js';
import { relative } from '../../core/format.js';
import { avatar, channelIcon, statusChip } from '../bits.js';
import { loadingView, errorView } from '../states.js';
import { openMenu } from '../menu.js';
import { AI_MODES } from '../../domain/connect.js';
import { timelineHtml } from './message.js';

const MODE_ICON = { HUMAN: 'person', COPILOT: 'lightbulb', AUTO: 'auto_awesome' };

/** h: manejadores { onBack, onContext, onMode, onAssign, onStatus, onSummary, onTags, onOlder, onRetry, onDecide, onDeleteNote } */
export function mountThread(root, h) {
  root.innerHTML = `<header class="th-head"></header><div class="th-notices"></div><div class="th-scroll" tabindex="0" aria-label="${esc(t('inbox.history'))}"><div class="th-older"></div><ol class="msg-list" aria-live="polite" aria-relevant="additions"></ol></div><button type="button" class="btn btn-secondary btn-sm th-new" hidden>${icon('arrow_downward')}<span>${esc(t('inbox.newMessages'))}</span></button><div class="th-composer"></div>`;
  const head = $('.th-head', root); const notices = $('.th-notices', root); const scroll = $('.th-scroll', root); const list = $('.msg-list', root); const older = $('.th-older', root); const newBtn = $('.th-new', root);
  const atBottom = () => scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 90; const toBottom = () => { scroll.scrollTop = scroll.scrollHeight; newBtn.hidden = true; };
  newBtn.addEventListener('click', toBottom); scroll.addEventListener('scroll', () => { if (atBottom()) newBtn.hidden = true; });
  // Asignación y no addEventListener: root se reutiliza al cambiar de conversación y los manejadores se acumularían.
  root.onclick = (e) => {
    const b = (s) => e.target.closest(s); let x;
    if ((x = b('[data-retry-msg]'))) h.onRetry(x.dataset.retryMsg, x); else if ((x = b('[data-approve]'))) h.onDecide(x.dataset.approve, 'APPROVE', x); else if ((x = b('[data-reject]'))) h.onDecide(x.dataset.reject, 'REJECT', x); else if ((x = b('[data-del-note]'))) h.onDeleteNote(x.dataset.delNote);
    else if ((x = b('[data-older]'))) h.onOlder(x); else if (b('[data-back]')) h.onBack(); else if (b('[data-context]')) h.onContext(); else if ((x = b('[data-assign]'))) h.onAssign(x); else if ((x = b('[data-summary]'))) h.onSummary(x); else if ((x = b('[data-close-cv]'))) h.onStatus(h.current().status === 'CLOSED' ? 'OPEN' : 'CLOSED', x);
    else if ((x = b('[data-mode-btn]'))) openMenu(x, AI_MODES.map((m) => ({ label: t('enums.aiMode.' + m) + (m === 'AUTO' && !hasFeature('connect.ai.auto') ? ' · ' + t('common.notInPlan') : ''), icon: h.current().aiMode === m ? 'check' : MODE_ICON[m], disabled: m === 'AUTO' && !hasFeature('connect.ai.auto'), onSelect: () => h.onMode(m) })));
    else if ((x = b('[data-more-menu]'))) { const c = h.current(); openMenu(x, [...(can('connect.assign') ? [{ label: t(c.assignee ? 'inbox.transfer' : 'inbox.assign'), icon: 'assignment_ind', onSelect: () => h.onAssign() }] : []), { label: t('inbox.editTags'), icon: 'label', onSelect: h.onTags, disabled: !can('connect.reply') }, { label: t('inbox.summarize'), icon: 'auto_awesome', onSelect: () => h.onSummary(), disabled: !can('connect.reply') }, ...(c.status === 'OPEN' ? [{ label: t('inbox.markPending'), icon: 'mark_chat_unread', onSelect: () => h.onStatus('PENDING'), disabled: !can('connect.reply') }] : [])]); }
  };
  return {
    composer: $('.th-composer', root),
    paintHead(c) {
      const reply = can('connect.reply');
      head.innerHTML = `<button type="button" class="btn btn-icon btn-ghost only-narrow" data-back aria-label="${esc(t('inbox.back'))}">${icon('arrow_back', 'icon-md')}</button>${avatar(c.contact.displayName, c.contact.anonymous)}<div class="grow"><h2 class="t-title-md truncate">${esc(c.contact.displayName)}</h2><p class="row nowrap t-body-sm text-muted th-sub">${channelIcon(c.channel)}${statusChip('enums.conversationStatus', c.status)}<span class="truncate">${esc(c.assignee ? c.assignee.name : t('inbox.unassigned'))}</span></p></div>
        <div class="row nowrap"><button type="button" class="btn btn-secondary btn-sm th-mode" data-mode-btn aria-haspopup="menu" aria-expanded="false"${reply && c.status !== 'CLOSED' ? '' : ' disabled'} title="${esc(t('inbox.modeHint'))}">${icon(MODE_ICON[c.aiMode])}<span>${esc(t('enums.aiMode.' + c.aiMode))}</span></button><button type="button" class="btn btn-secondary btn-sm th-close" data-close-cv${reply ? '' : ' disabled'}>${icon(c.status === 'CLOSED' ? 'undo' : 'check')}<span>${esc(t(c.status === 'CLOSED' ? 'inbox.reopen' : 'inbox.close'))}</span></button><button type="button" class="btn btn-icon btn-ghost" data-more-menu aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('inbox.moreActions'))}">${icon('more_vert', 'icon-md')}</button><button type="button" class="btn btn-icon btn-ghost only-compact" data-context aria-label="${esc(t('inbox.customer'))}">${icon('contacts', 'icon-md')}</button></div>`;
      notices.innerHTML = `${c.needsHuman ? `<div class="notice notice-warning">${icon('priority_high', 'icon-md')}<p class="grow t-body-md">${esc(t('inbox.handoffNotice', { reason: t('enums.handoff.' + c.handoffReason) }))}</p>${can('connect.assign') && !c.assignee ? `<button type="button" class="btn btn-secondary btn-sm" data-assign="me">${esc(t('inbox.takeOver'))}</button>` : ''}</div>` : ''}
        ${c.summary ? `<details class="th-summary"><summary>${icon('auto_awesome')}<span>${esc(t('inbox.summary'))}</span><span class="t-body-sm text-muted">${esc(relative(c.summary.generatedAt))}</span></summary><p class="t-body-md">${esc(c.summary.text)}</p>${reply ? `<button type="button" class="btn-quiet" data-summary>${esc(t('inbox.refreshSummary'))}</button>` : ''}</details>` : ''}`;
    },
    loading() { list.innerHTML = `<li>${loadingView(4, 56)}</li>`; older.innerHTML = ''; },
    error(err, retry) { list.innerHTML = `<li>${errorView(err)}</li>`; const b = $('[data-retry]', list); if (b) b.addEventListener('click', retry); },
    /** keep: 'bottom' baja siempre · 'top' conserva la posición al cargar anteriores · auto sigue si ya estabas abajo. */
    paint(messages, notes, { hasMore, keep = 'auto' } = {}) {
      const stick = keep === 'bottom' || (keep === 'auto' && atBottom()); const h0 = scroll.scrollHeight; const top = scroll.scrollTop; const count = Number(list.dataset.count || 0);
      list.innerHTML = timelineHtml(messages, notes, { canReply: can('connect.reply'), canDecide: can('connect.reply') }) || `<li class="msg-day"><span>${esc(t('inbox.noMessages'))}</span></li>`; list.dataset.count = messages.length;
      older.innerHTML = hasMore ? `<button type="button" class="btn btn-ghost btn-sm" data-older>${esc(t('inbox.older'))}</button>` : '';
      if (stick) toBottom(); else { scroll.scrollTop = keep === 'top' ? scroll.scrollHeight - h0 + top : top; if (keep === 'auto' && messages.length > count) newBtn.hidden = false; }
    },
  };
}
