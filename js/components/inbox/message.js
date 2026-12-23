/**
 * Pintado de mensajes, eventos, acciones y notas. El texto viene de terceros
 * (clientes, IA, documentos): SIEMPRE se escapa y solo los https se enlazan.
 */
import { t, tOr, esc, icon } from '../../core/boot.js';
import { time, date, dateTime } from '../../core/format.js';
import { statusChip } from '../bits.js';
import { MODULE_ICON } from '../../domain/connect.js';

export const richText = (s) => String(s || '').split(/(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)»])/g).map((p, i) => (i % 2 ? `<a class="link" href="${esc(p)}" target="_blank" rel="noopener noreferrer nofollow ugc">${esc(p)}</a>` : esc(p))).join('').replace(/\n/g, '<br>');
export const fileSize = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const TICK = { QUEUED: 'schedule', SENT: 'check', DELIVERED: 'done_all', READ: 'done_all', FAILED: 'error' };
const delivery = (m) => (m.direction !== 'OUT' || !m.deliveryStatus ? '' : `<span class="msg-tick tick-${m.deliveryStatus}" title="${esc(t('enums.delivery.' + m.deliveryStatus))}">${icon(TICK[m.deliveryStatus])}<span class="visually-hidden">${esc(t('enums.delivery.' + m.deliveryStatus))}</span></span>`);
/** Los adjuntos se abren con la URL temporal que firma el backend; nunca se incrustan sin analizar. */
const file = (a) => { const inner = `${icon('description', 'icon-md')}<span class="min-w-0"><span class="t-label-md truncate">${esc(a.fileName)}</span><span class="t-body-sm text-muted">${esc(fileSize(a.sizeBytes))}</span></span>`; return a.url && /^https:\/\//i.test(a.url) ? `<a class="msg-file" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : `<span class="msg-file">${inner}</span>`; };
const input = (o) => Object.entries(o || {}).map(([k, v]) => `<div><dt>${esc(tOr('actionInput.' + k, k))}</dt><dd>${esc(v)}</dd></div>`).join('');

export function actionCard(a, { canDecide = false } = {}) {
  const pending = a.status === 'PENDING_APPROVAL';
  return `<article class="act-card${pending ? ' is-pending' : ''}"><header class="row">${icon(MODULE_ICON[a.module], 'icon-md')}<span class="grow t-label-md">${esc(t('actions.' + a.code.replace(/\./g, '_')))}</span>${statusChip('enums.actionStatus', a.status)}</header>
    <dl class="act-input">${input(a.input)}</dl>${a.result ? `<p class="t-body-sm">${esc(tOr('actionResult.' + a.result, a.result))}</p>` : ''}${a.decidedBy ? `<p class="t-body-sm text-muted">${esc(t('inbox.decidedBy', { name: a.decidedBy.name }))}</p>` : ''}
    ${pending ? `<p class="t-body-sm text-muted">${esc(t('inbox.sensitiveHint'))}</p>${canDecide ? `<div class="row"><button type="button" class="btn btn-primary btn-sm" data-approve="${esc(a.id)}">${esc(t('inbox.approve'))}</button><button type="button" class="btn btn-secondary btn-sm" data-reject="${esc(a.id)}">${esc(t('inbox.reject'))}</button></div>` : ''}` : ''}</article>`;
}
function eventLine(m) {
  const p = { ...m.event.params }; if (p.mode) p.mode = t('enums.aiMode.' + p.mode); if (p.reason) p.reason = t('enums.handoff.' + p.reason);
  return `<li class="msg-event"><span>${esc(t('timeline.' + m.event.code, { by: '', to: '', customer: '', ...p }))}</span><time datetime="${esc(m.createdAt)}">${esc(time(m.createdAt))}</time></li>`;
}
export const noteBubble = (n) => `<li class="msg msg-note"><div class="msg-bubble"><p class="msg-author">${icon('sticky_note_2')}${esc(t('inbox.noteBy', { name: n.author.name }))}</p><p class="msg-text">${richText(n.text)}</p><p class="msg-meta"><time datetime="${esc(n.createdAt)}">${esc(time(n.createdAt))}</time><button type="button" class="btn-quiet danger" data-del-note="${esc(n.id)}">${esc(t('common.delete'))}</button></p></div></li>`;

export function messageItem(m, opts) {
  if (m.type === 'EVENT') return eventLine(m);
  if (m.type === 'ACTION') return `<li class="msg msg-action">${actionCard(m.action, opts)}</li>`;
  const ai = m.author.type === 'AI'; const out = m.direction === 'OUT'; const failed = m.deliveryStatus === 'FAILED';
  return `<li class="msg ${out ? 'msg-out' : 'msg-in'}${ai ? ' msg-ai' : ''}${failed ? ' is-failed' : ''}"><div class="msg-bubble">${out ? `<p class="msg-author">${ai ? icon('auto_awesome') : ''}${esc(ai ? t('inbox.aiAuthor', { name: m.author.name }) : m.author.name || '')}${m.type === 'TEMPLATE' ? ` · ${esc(t('inbox.template'))}` : ''}</p>` : ''}
    ${m.text ? `<p class="msg-text" lang="">${richText(m.text)}</p>` : ''}${m.attachments.map(file).join('')}
    ${m.sources.length ? `<p class="msg-sources">${icon('menu_book')}<span>${esc(t('inbox.sources'))}: ${m.sources.map((s) => `<a class="link" href="knowledge?id=${encodeURIComponent(s.sourceId)}">${esc(s.title)}</a>`).join(', ')}</span></p>` : ''}
    <p class="msg-meta"><time datetime="${esc(m.createdAt)}" title="${esc(dateTime(m.createdAt))}">${esc(time(m.createdAt))}</time>${delivery(m)}</p></div>
    ${failed ? `<p class="msg-error" role="status">${icon('error')}<span>${esc(t('inbox.sendFailed'))} ${esc(m.error ? tOr('enums.deliveryError.' + m.error.code, '') : '')}</span>${opts.canReply ? `<button type="button" class="btn-quiet" data-retry-msg="${esc(m.id)}">${esc(t('common.retry'))}</button>` : ''}</p>` : ''}</li>`;
}
export const dayLine = (iso) => { const d = new Date(iso); const today = new Date(); const y = new Date(today - 864e5); return `<li class="msg-day"><span>${esc(d.toDateString() === today.toDateString() ? t('inbox.today') : d.toDateString() === y.toDateString() ? t('inbox.yesterday') : date(iso, { weekday: 'long', day: 'numeric', month: 'long' }))}</span></li>`; };
/** Une mensajes y notas por fecha, con separadores de día. */
export function timelineHtml(messages, notes, opts) {
  let day = ''; return [...messages.map((m) => ({ at: m.createdAt, html: () => messageItem(m, opts) })), ...notes.map((n) => ({ at: n.createdAt, html: () => noteBubble(n) }))].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).map((x) => { const k = new Date(x.at).toDateString(); const sep = k !== day ? dayLine(x.at) : ''; day = k; return sep + x.html(); }).join('');
}
