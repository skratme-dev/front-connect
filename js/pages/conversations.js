/**
 * Bandeja omnicanal. Este módulo solo coordina: el estado está en
 * state/inbox-store.js, cada columna en components/inbox/* y los datos llegan
 * por servicios REST y eventos SSE. En pantallas estrechas se ve un panel cada
 * vez (data-panel) y el botón Atrás del navegador vuelve a la lista.
 */
import { t, $, $$, esc, icon, debounce, onLangChange } from '../core/boot.js';
import { can, scope, getContext, establishmentName } from '../core/context.js';
import { handleError } from '../core/errors.js';
import { initPrivatePage } from './shared/private-page.js';
import { createInboxStore } from '../state/inbox-store.js';
import { ConversationService, MessageService, NoteService, QuickReplyService } from '../services/conversation-service.js';
import { ContactService } from '../services/contact-service.js';
import { ChannelService } from '../services/channel-service.js';
import { ContextService } from '../services/context-service.js';
import { startLive } from '../components/live.js';
import { emptyView, errorView, loadingView } from '../components/states.js';
import { openDialog, confirmDialog } from '../components/dialog.js';
import { mountList } from '../components/inbox/list.js';
import { mountThread } from '../components/inbox/thread.js';
import { mountContext } from '../components/inbox/context-panel.js';
import { mountComposer } from '../components/inbox/composer.js';
import { composerBlock } from '../domain/policy.js';

const params = new URLSearchParams(window.location.search);
const filters = { status: params.get('status') || undefined, needsHuman: params.get('needsHuman') === 'true' || undefined };
const store = createInboxStore(); const view = { notes: [], contact: null, hasMore: false, composerKey: '', loadSeq: 0, listSeq: 0 };
let team = []; let channels = []; let quickReplies = []; let list; let thread = null; let context = null; let main; let me;

const matches = (c) => (!filters.status || c.status === filters.status) && (!filters.channel || c.channel === filters.channel) && (!filters.mode || c.aiMode === filters.mode) && (!filters.tag || c.tags.includes(filters.tag)) && (!filters.unread || c.unreadCount > 0) && (!filters.needsHuman || c.needsHuman)
  && (!filters.assignee || (filters.assignee === 'none' ? !c.assignee : !!c.assignee && c.assignee.id === (filters.assignee === 'me' ? me : filters.assignee))) && (!scope.establishmentId || c.establishmentId === scope.establishmentId) && !filters.q;
const query = (extra) => ({ ...filters, ...extra, size: 25 });
const toast = (k) => window.SkratUI.toast(t(k), 'success');
const panel = (name) => { main.dataset.panel = name; };
const selectedId = () => store.state.selectedId;

async function loadList({ quiet = false } = {}) {
  const seq = ++view.listSeq; if (!quiet) list.loading();
  try { const page = await ConversationService.list(query()); if (seq === view.listSeq) store.setPage(page); } catch (e) { if (quiet) throw e; if (seq !== view.listSeq) return; list.scroll.innerHTML = errorView(e); const b = $('[data-retry]', list.scroll); if (b) b.addEventListener('click', () => loadList()); }
}
const recount = debounce(async () => { try { const { counts } = await ConversationService.list({ ...query(), size: 1 }); store.state.counts = counts; list.paint(store); } catch (e) { /* llegará con el siguiente evento */ } }, 800);

// ---------- Conversación activa ----------
const channelOf = (c) => channels.find((x) => x.code === c.channel);
function paintComposer(force) {
  const c = store.selected(); if (!c || !thread) return; const ch = channelOf(c); const key = [c.id, c.status, c.aiMode, ch && ch.status, composerBlock(c, ch, can('connect.reply')), quickReplies.length, view.contact && view.contact.version].join('|'); if (!force && key === view.composerKey) return;
  const focused = thread.composer.contains(document.activeElement) && document.activeElement.matches('textarea'); view.composerKey = key;
  const api = mountComposer(thread.composer, { conversation: c, channel: ch, contact: view.contact, quickReplies, businessName: getContext().organization.name, onSend: send, onNote: async (text) => { view.notes = [...view.notes, await NoteService.create(c.id, { text })]; paintThread('bottom'); paintContext(); }, onSuggest: () => ConversationService.suggest(c.id), onReopen: () => setStatus('OPEN') });
  if (focused) api.focus();
}
const paintThread = (keep) => { if (thread && selectedId()) thread.paint(store.messages(selectedId()), view.notes, { hasMore: view.hasMore, keep }); };
const paintContext = () => { if (context && view.contact) context.paint(view.contact, view.notes); };
async function send(body, key, files) {
  const id = selectedId(); const tmp = 'tmp_' + body.clientMessageId;
  if (body.text || files.length) store.putMessages(id, [{ id: tmp, conversationId: id, direction: 'OUT', author: { type: 'HUMAN', id: me, name: getContext().user.name }, type: 'TEXT', text: body.text || null, attachments: files.map((f) => ({ id: f.id, fileName: f.name, sizeBytes: 0, contentType: '', url: null })), deliveryStatus: 'QUEUED', attempt: 0, error: null, sources: [], clientMessageId: body.clientMessageId, createdAt: new Date().toISOString() }]);
  paintThread('bottom');
  try { store.putMessages(id, [await MessageService.send(id, body, key)]); } catch (e) { store.dropMessage(id, tmp); if (e.code === 'WINDOW_CLOSED' || e.code === 'CONVERSATION_CLOSED') refreshConversation(id); throw e; }
}
async function refreshConversation(id) { try { store.receive(await ConversationService.get(id), matches); } catch (e) { handleError(e); } }
/** Cambio con versión: si otra persona se adelantó, se recarga y se avisa. */
async function change(fn, ok) { const c = store.selected(); if (!c) return false; try { store.receive(await fn(c), matches); if (ok) toast(ok); return true; } catch (e) { handleError(e); if (e.code === 'VERSION_CONFLICT') refreshConversation(c.id); return false; } }
const setStatus = (status) => change((c) => ConversationService.setStatus(c.id, { status, version: c.version }), status === 'CLOSED' ? 'inbox.closed' : null);
const markRead = debounce(() => { const c = store.selected(); if (c && c.unreadCount && document.visibilityState === 'visible' && (main.dataset.panel !== 'list' || !window.matchMedia('(max-width: 899px)').matches)) { const last = store.messages(c.id).at(-1); ConversationService.markRead(c.id, { lastMessageId: last ? last.id : null }).then((x) => store.receive(x, matches)).catch(() => {}); } }, 600);

async function assignDialog() {
  const c = store.selected(); let pick = c.assignee ? '' : me;
  await openDialog({ title: t(c.assignee ? 'inbox.transfer' : 'inbox.assign'), body: `<div class="stack-sm" role="radiogroup" aria-label="${esc(t('inbox.assignee'))}">${team.map((m) => `<label class="radio-card"><input type="radio" name="who" value="${esc(m.id)}"${m.id === pick ? ' checked' : ''}${c.assignee && c.assignee.id === m.id ? ' disabled' : ''}><span class="grow"><span class="t-label-md">${esc(m.name)}${m.id === me ? ' ' + esc(t('inbox.you')) : ''}</span> <span class="t-body-sm text-muted">${esc(t('enums.role.' + m.role))} · ${esc(t(m.online ? 'inbox.online' : 'inbox.away'))}</span></span></label>`).join('')}${c.assignee ? `<label class="radio-card"><input type="radio" name="who" value=""><span class="t-label-md">${esc(t('inbox.unassign'))}</span></label>` : ''}</div><label class="field"><span class="field-label">${esc(t('inbox.transferNote'))}</span><textarea class="textarea" rows="2" maxlength="2000" data-note></textarea></label>`,
    actions: [{ label: t('common.cancel') }, { label: t(c.assignee ? 'inbox.transfer' : 'inbox.assign'), className: 'btn-primary', onClick: async ({ root }) => { const r = $('[name="who"]:checked', root); if (!r) return false; const ok = await change((x) => ConversationService.assign(x.id, { assigneeId: r.value || null, note: $('[data-note]', root).value.trim() || null, version: x.version }), 'inbox.assigned'); if (ok && $('[data-note]', root).value.trim()) { view.notes = await NoteService.list(c.id); paintThread(); paintContext(); } return ok; } }] });
}
const tagsDialog = () => { const c = store.selected(); return openDialog({ title: t('inbox.editTags'), body: `<label class="field"><span class="field-label">${esc(t('contact.tags'))}</span><input class="input" data-tags maxlength="200" value="${esc(c.tags.join(', '))}"><p class="field-hint">${esc(t('contact.tagsHint'))}</p></label>`, actions: [{ label: t('common.cancel') }, { label: t('common.save'), className: 'btn-primary', onClick: ({ root }) => change((x) => ConversationService.update(x.id, { tags: $('[data-tags]', root).value.split(',').map((y) => y.trim()).filter(Boolean).slice(0, 10), version: x.version })) }] }); };

const handlers = {
  current: () => store.selected(),
  onBack: () => { if (window.history.state && window.history.state.fromList) window.history.back(); else { close(); window.history.replaceState(null, '', window.location.pathname); } },
  onContext: () => { panel('context'); $('[data-ctx-close]', main).focus(); },
  onMode: async (mode) => { const c = store.selected(); if (mode === c.aiMode) return; if (mode === 'AUTO' && !(await confirmDialog({ title: t('inbox.autoTitle'), message: t('inbox.autoText'), confirmLabel: t('inbox.autoConfirm') }))) return; change((x) => ConversationService.update(x.id, { aiMode: mode, version: x.version })); },
  onAssign: (btn) => { if (btn && btn.dataset.assign === 'me') change((c) => ConversationService.assign(c.id, { assigneeId: me, note: null, version: c.version }), 'inbox.assigned'); else assignDialog(); },
  onStatus: (s, btn) => window.SkratUI.withBusy(btn, () => setStatus(s)), onTags: tagsDialog,
  onSummary: async (btn) => { const { id } = store.selected(); await window.SkratUI.withBusy(btn, async () => { try { await ConversationService.summarize(id); await refreshConversation(id); const d = $('.th-summary', main); if (d) d.open = true; } catch (e) { handleError(e); } }); },
  onOlder: (btn) => window.SkratUI.withBusy(btn, async () => { const id = selectedId(); try { const p = await MessageService.list(id, { before: store.messages(id)[0].id, size: 50 }); view.hasMore = p.hasMore; store.state.messages.has(id) && store.putMessages(id, p.items); paintThread('top'); } catch (e) { handleError(e); } }),
  onRetry: (mid, btn) => window.SkratUI.withBusy(btn, async () => { const id = selectedId(); try { store.putMessages(id, [await MessageService.retry(id, mid)]); } catch (e) { handleError(e); } }),
  onDecide: async (actionId, decision, btn) => { const id = selectedId(); if (decision === 'APPROVE' && !(await confirmDialog({ title: t('inbox.approveTitle'), message: t('inbox.approveText'), confirmLabel: t('inbox.approve') }))) return; window.SkratUI.withBusy(btn, async () => { try { store.putMessages(id, [await ConversationService.decideAction(id, actionId, { decision })]); toast(decision === 'APPROVE' ? 'inbox.approved' : 'inbox.rejected'); loadContact(); } catch (e) { handleError(e); } }); },
  onDeleteNote: async (nid) => { if (!(await confirmDialog({ title: t('inbox.deleteNote'), message: t('inbox.deleteNoteText'), confirmLabel: t('common.delete'), danger: true }))) return; try { await NoteService.remove(selectedId(), nid); view.notes = view.notes.filter((n) => n.id !== nid); paintThread(); paintContext(); } catch (e) { handleError(e); } },
};

async function loadContact() {
  const c = store.selected(); if (!c) return; try { const x = await ContactService.get(c.contact.id); if (selectedId() !== c.id) return; view.contact = x; paintContext(); paintComposer(); } catch (e) { if (selectedId() === c.id && !view.contact) { context.error(errorView(e)); const b = $('[data-retry]', context.body); if (b) b.addEventListener('click', loadContact); } }
}
async function loadThread(id, { quiet = false } = {}) {
  const seq = ++view.loadSeq; if (!quiet) thread.loading();
  try { const [c, page, notes] = await Promise.all([ConversationService.get(id), MessageService.list(id, { size: 50 }), NoteService.list(id)]); if (seq !== view.loadSeq || selectedId() !== id) return; view.notes = notes; if (!quiet) view.hasMore = page.hasMore; store.upsert(c); store.putMessages(id, page.items); paintThread(quiet ? 'auto' : 'bottom'); paintContext(); markRead(); } catch (e) { if (quiet) throw e; if (seq === view.loadSeq) thread.error(e, () => loadThread(id)); }
}
function placeholder() { thread = null; context = null; $('.ib-thread', main).innerHTML = emptyView({ iconName: 'forum', title: t('inbox.pickTitle'), text: t('inbox.pick') }); $('.ib-context', main).innerHTML = ''; }
function close() { store.select(null); placeholder(); panel('list'); list.paint(store); }
async function open(id, { push = true, reload = false } = {}) {
  if (id === selectedId() && !reload) { panel('thread'); return; }
  Object.assign(view, { notes: [], contact: null, hasMore: false, composerKey: '' });
  if (push) window.history[selectedId() ? 'replaceState' : 'pushState']({ fromList: true }, '', '?c=' + encodeURIComponent(id));
  store.select(id); panel('thread'); thread = mountThread($('.ib-thread', main), handlers); const ctxEl = $('.ib-context', main);
  if (!store.selected()) { try { store.upsert(await ConversationService.get(id)); } catch (e) { thread = null; $('.ib-thread', main).innerHTML = errorView(e, { retry: false }); return; } if (selectedId() !== id) return; }
  const c = store.selected(); context = mountContext(ctxEl, { conversation: c, notes: [], onContact: (x) => { view.contact = x; paintComposer(true); }, onOpen: (cid, r) => open(cid, { reload: r }), onClose: () => panel('thread') }); context.error(loadingView(4, 64));
  thread.paintHead(c); paintComposer(); await Promise.all([loadThread(id), loadContact()]);
}

store.subscribe((what) => { if (what !== 'messages') list.paint(store); const c = store.selected(); if (!thread || !c) return; if (what === 'messages') paintThread(); else if (what === 'conversations') { thread.paintHead(c); paintComposer(); } });

(async () => {
  const boot = await initPrivatePage({ active: 'conversations', titleKey: 'shell.nav.conversations', onScopeChange: () => loadList() }); if (!boot) return;
  document.body.classList.add('is-inbox'); main = $('main'); main.removeAttribute('aria-busy'); me = boot.user.id; main.dataset.panel = 'list';
  main.innerHTML = `<section class="ib-list" aria-label="${esc(t('shell.nav.conversations'))}"></section><section class="ib-thread" aria-label="${esc(t('inbox.active'))}"></section><aside class="ib-context" aria-label="${esc(t('inbox.customer'))}"></aside>`;
  const aux = await Promise.allSettled([ContextService.team(), ChannelService.list(), QuickReplyService.list()]); [team, channels, quickReplies] = aux.map((r) => (r.status === 'fulfilled' ? r.value : []));
  const buildList = () => { list = mountList($('.ib-list', main), { filters, team, onFilter: () => loadList(), onSelect: (id) => open(id), onMore: (btn) => window.SkratUI.withBusy(btn, async () => { try { store.setPage(await ConversationService.list(query({ cursor: store.state.nextCursor })), { append: true }); } catch (e) { handleError(e); } }) }); };
  buildList(); placeholder(); await loadList();
  const first = params.get('c'); if (first) await open(first, { push: false }); else if (window.matchMedia('(min-width: 900px)').matches && store.list().length) await open(store.list()[0].id, { push: false }).then(() => panel('list'));
  window.addEventListener('popstate', () => { const id = new URLSearchParams(window.location.search).get('c'); if (id) open(id, { push: false }); else close(); });
  document.addEventListener('visibilitychange', markRead);

  const onConversation = (ev) => { store.receive(ev.data.conversation, matches); recount(); if (ev.data.conversation.id === selectedId()) { markRead(); if (view.contact && ev.data.conversation.contact.linkState !== view.contact.link.state) loadContact(); } };
  startLive(boot.shell, {
    // Foto completa por REST en cada apertura: cubre lo que se perdiera mientras no había conexión.
    onResync: async () => { channels = await ChannelService.list(); await loadList({ quiet: true }); if (thread && selectedId()) await loadThread(selectedId(), { quiet: true }); paintComposer(); },
    on: {
      'connect.conversation.created connect.conversation.updated connect.conversation.assigned connect.conversation.handoff_requested': onConversation,
      'connect.message.created': ({ data: { message } }) => { if (store.state.messages.has(message.conversationId)) store.putMessages(message.conversationId, [message]); },
      'connect.message.status_changed': ({ data }) => store.setDelivery(data.conversationId, data),
      'connect.assistant.action_executed': ({ data }) => { const m = store.messages(data.conversationId).find((x) => x.id === data.messageId); if (m) store.putMessages(data.conversationId, [{ ...m, action: data.action }]); },
      'connect.channel.status_changed': ({ data }) => { channels = channels.map((c) => (c.code === data.code ? { ...c, ...data } : c)); paintComposer(); },
    },
  });
  setInterval(() => paintComposer(), 60000); // la ventana de WhatsApp caduca sin que llegue ningún evento
  onLangChange(() => { buildList(); list.paint(store); if (selectedId()) open(selectedId(), { push: false, reload: true }); else placeholder(); });
})();
