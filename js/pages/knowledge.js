/** Base de conocimiento: fuentes, su estado de proceso y alta guiada por tipo. */
import { t, $, esc, icon, debounce, uuid, onLangChange } from '../core/boot.js';
import { can, getContext, usage, entitlement, establishmentName, moduleActive } from '../core/context.js';
import { handleError, applyFieldErrors, errorMessage } from '../core/errors.js';
import { num, relative, dateTime } from '../core/format.js';
import { initPrivatePage } from './shared/private-page.js';
import { KnowledgeService } from '../services/knowledge-service.js';
import { uploadFile } from '../services/attachment-service.js';
import { withStates, emptyView, limitBanner } from '../components/states.js';
import { openDialog, confirmDialog } from '../components/dialog.js';
import { openMenu } from '../components/menu.js';
import { F, readForm } from '../components/form.js';
import { statusChip, pager } from '../components/bits.js';
import { acceptOf } from '../domain/attachments.js';
import { SOURCE_TYPES, SOURCE_STATUS, SOURCE_ICON, SYNCED_SOURCES } from '../domain/connect.js';

const state = { q: '', type: '', status: '', page: 0, data: null }; let body; let timer = null; const ro = () => !can('connect.knowledge');
const TEXTUAL = ['TEXT', 'HOURS', 'POLICY']; const MODULE_OF = { PAGES: 'PAGES', CATALOG: 'MENU' };

const row = (s) => `<article class="mod-card${s.enabled ? '' : ' is-off'}"><span class="mod-icon">${icon(SOURCE_ICON[s.type], 'icon-lg')}</span><div class="grow stack-sm"><div class="row between nowrap"><h3 class="t-title-md truncate">${esc(s.title)}</h3>${ro() ? '' : `<button type="button" class="btn btn-icon btn-ghost" data-menu="${esc(s.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('knowledge.actionsFor', { name: s.title }))}">${icon('more_vert', 'icon-md')}</button>`}</div>
  <div class="row">${statusChip('enums.sourceStatus', s.status)}<span class="chip tone-neutral">${esc(t('enums.sourceType.' + s.type))}</span>${s.enabled ? '' : `<span class="chip tone-neutral">${esc(t('knowledge.off'))}</span>`}</div>
  ${s.error ? `<p class="t-body-sm" style="color:var(--color-error)">${esc(t('enums.sourceError.' + s.error.code))}</p>` : ''}<p class="t-body-sm text-muted">${esc([s.fileName || s.url || (SYNCED_SOURCES.includes(s.type) ? t('knowledge.syncedFrom', { module: t('modules.' + MODULE_OF[s.type] + '.name') }) : null), s.status === 'READY' ? t('knowledge.items', { count: num(s.itemCount) }) : null, s.establishmentId ? establishmentName(s.establishmentId) : null].filter(Boolean).join(' · '))}</p><p class="t-body-sm text-muted" title="${esc(dateTime(s.updatedAt))}">${esc(s.processedAt ? t('knowledge.processed', { when: relative(s.processedAt) }) : t('knowledge.updated', { when: relative(s.updatedAt) }))}</p></div></article>`;
function paint() {
  const l = state.data.items; const filtered = state.q || state.type || state.status;
  body.innerHTML = l.length ? `<div class="card-grid">${l.map(row).join('')}</div><div data-pager></div>` : emptyView({ iconName: filtered ? 'search_off' : 'menu_book', title: t(filtered ? 'inbox.noResultsTitle' : 'knowledge.emptyTitle'), text: t(filtered ? 'inbox.noResults' : 'knowledge.empty'), action: filtered || ro() ? '' : `<button type="button" class="btn btn-primary" data-add>${icon('add')}<span>${esc(t('knowledge.add'))}</span></button>` });
  const p = $('[data-pager]', body); if (p) pager(p, state.data, (n) => { state.page = n; load(); });
  clearTimeout(timer); if (l.some((s) => ['QUEUED', 'PROCESSING'].includes(s.status))) timer = setTimeout(() => refresh().catch(() => {}), 2000); // sin evento SSE propio: se consulta solo mientras algo está en curso
}
const query = () => ({ q: state.q || undefined, type: state.type || undefined, status: state.status || undefined, page: state.page, size: 24 });
const load = () => withStates(body, () => KnowledgeService.list(query()), (d) => { state.data = d; paint(); }, { rows: 4, height: 110 });
const refresh = async () => { state.data = await KnowledgeService.list(query()); paint(); };

const content = (type, d) => (type === 'FAQ' ? `${F.text(d, 'question', t('knowledge.question'), { max: 300, required: true })}${F.area(d, 'content', t('knowledge.answer'), { max: 4000, rows: 4, required: true })}`
  : TEXTUAL.includes(type) ? `${F.text(d, 'title', t('knowledge.title'), { max: 120, required: true })}${F.area(d, 'content', t('knowledge.content'), { max: 20000, rows: 8, required: true, hint: t('knowledge.contentHint') })}`
    : type === 'URL' ? `${F.text(d, 'title', t('knowledge.title'), { max: 120, required: true })}${F.text(d, 'url', t('knowledge.url'), { type: 'url', max: 500, placeholder: 'https://', hint: t('knowledge.urlHint'), required: true })}`
      : SYNCED_SOURCES.includes(type) ? `${F.text(d, 'title', t('knowledge.title'), { max: 120, required: true })}<p class="notice notice-info">${icon('sync', 'icon-md')}<span>${esc(t('knowledge.syncedHint', { module: t('modules.' + MODULE_OF[type] + '.name') }))}</span></p>`
        : `${F.text(d, 'title', t('knowledge.title'), { max: 120, required: true })}<label class="field"><span class="field-label">${esc(t('knowledge.file'))}</span><input class="input" type="file" name="attachmentId" accept="${acceptOf('KNOWLEDGE')}"><p class="field-hint">${esc(d.fileName || t('knowledge.fileHint'))}</p></label>`);
async function editor(type, source) {
  const d = source ? { ...source } : { type, title: SYNCED_SOURCES.includes(type) ? t('enums.sourceType.' + type) : '', enabled: true, content: '', question: '', url: '' }; const est = getContext().establishments; const key = uuid();
  await openDialog({
    title: source ? t('knowledge.edit') : t('enums.sourceType.' + type), size: 'lg', body: `<form class="stack" novalidate>${content(type, d)}${est.length > 1 ? F.select(d, 'establishmentId', t('shell.establishment'), [['', t('shell.allEstablishments')], ...est.map((e) => [e.id, e.name])]) : ''}${F.toggle(d, 'enabled', t('knowledge.enabled'), { hint: t('knowledge.enabledHint') })}<p class="t-body-sm text-muted">${esc(t('knowledge.privacyHint'))}</p></form>`,
    actions: [{ label: t('common.cancel') }, { label: t('common.save'), className: 'btn-primary', onClick: async ({ root }) => {
      const f = $('form', root); const v = readForm(f, d); const file = $('input[type="file"]', f); if (type === 'FAQ') v.title = v.question.slice(0, 120);
      const out = { title: v.title, enabled: v.enabled, establishmentId: v.establishmentId || null, ...(SYNCED_SOURCES.includes(type) ? {} : { content: v.content || null, question: v.question || null, url: v.url || null, attachmentId: v.attachmentId || null }) };
      if (!['PDF', 'FILE', ...SYNCED_SOURCES].includes(type)) delete out.attachmentId;
      try { if (file && file.files[0]) { if ((type === 'PDF') !== /\.pdf$/i.test(file.files[0].name)) throw { code: 'VALIDATION_ERROR', details: { fields: [{ field: 'attachmentId', code: 'FILE_TYPE' }] } }; out.attachmentId = (await uploadFile('KNOWLEDGE', file.files[0])).id; } if (source) await KnowledgeService.update(source.id, { ...out, version: source.version }); else await KnowledgeService.create({ type, ...out }, key); window.SkratUI.toast(t(source ? 'common.saved' : 'knowledge.added'), 'success'); refresh().catch(handleError); return true; } catch (e) { if (['FILE_TYPE', 'FILE_EMPTY', 'FILE_TOO_LARGE'].includes(e.code)) window.SkratUI.toast(errorMessage(e), 'error'); else if (!applyFieldErrors(f, e)) handleError(e); return false; }
    } }],
  });
}
async function add() {
  const type = await openDialog({ title: t('knowledge.addTitle'), size: 'lg', body: `<div class="radio-cards">${SOURCE_TYPES.map((s) => { const off = MODULE_OF[s] && !moduleActive(MODULE_OF[s]); return `<button type="button" class="radio-card" data-type="${s}"${off ? ' disabled' : ''}>${icon(SOURCE_ICON[s], 'icon-md')}<span class="stack-xs"><span class="t-label-md">${esc(t('enums.sourceType.' + s))}</span><span class="t-body-sm text-muted">${esc(off ? t('common.notInPlan') : t('knowledge.typeText.' + s))}</span></span></button>`; }).join('')}</div>`, onMount: ({ root, close }) => root.addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) close(b.dataset.type); }) }); if (type) editor(type);
}
function menu(btn) {
  const s = state.data.items.find((x) => x.id === btn.dataset.menu); const run = async (fn, ok) => { try { await fn(); if (ok) window.SkratUI.toast(t(ok), 'success'); } catch (e) { handleError(e); } refresh().catch(() => {}); };
  openMenu(btn, [{ label: t('common.edit'), icon: 'edit', onSelect: () => editor(s.type, s) }, { label: t(s.enabled ? 'knowledge.disable' : 'knowledge.enable'), icon: s.enabled ? 'pause' : 'play_arrow', onSelect: () => run(() => KnowledgeService.update(s.id, { title: s.title, enabled: !s.enabled, version: s.version })) }, { label: t('knowledge.reprocess'), icon: 'refresh', disabled: ['QUEUED', 'PROCESSING'].includes(s.status), onSelect: () => run(() => KnowledgeService.reprocess(s.id), 'knowledge.reprocessing') }, '-',
    { label: t('common.delete'), icon: 'delete', danger: true, onSelect: async () => { if (await confirmDialog({ title: t('knowledge.deleteTitle'), message: t('knowledge.deleteText', { name: s.title }), confirmLabel: t('common.delete'), danger: true })) run(() => KnowledgeService.remove(s.id), 'knowledge.deleted'); } }]);
}
(async () => {
  const boot = await initPrivatePage({ active: 'knowledge', titleKey: 'shell.nav.knowledge' }); if (!boot) return; const main = $('main'); main.removeAttribute('aria-busy');
  const build = () => {
    main.innerHTML = `<div class="page-head"><p class="t-body-md text-muted">${esc(t('knowledge.intro'))}</p>${ro() ? '' : `<button type="button" class="btn btn-primary btn-sm" data-add>${icon('add')}<span>${esc(t('knowledge.add'))}</span></button>`}</div>${limitBanner({ used: usage('connect.knowledge_sources.max'), limit: entitlement('connect.knowledge_sources.max'), labelKey: 'knowledge.sources' })}
      <div class="toolbar"><label class="input-icon-field grow">${icon('search')}<span class="visually-hidden">${esc(t('common.search'))}</span><input class="input" type="search" data-q maxlength="80" placeholder="${esc(t('common.search'))}" value="${esc(state.q)}"></label><select class="select select-sm" data-f="type" aria-label="${esc(t('knowledge.type'))}"><option value="">${esc(t('knowledge.anyType'))}</option>${SOURCE_TYPES.map((s) => `<option value="${s}"${s === state.type ? ' selected' : ''}>${esc(t('enums.sourceType.' + s))}</option>`).join('')}</select><select class="select select-sm" data-f="status" aria-label="${esc(t('knowledge.status'))}"><option value="">${esc(t('knowledge.anyStatus'))}</option>${SOURCE_STATUS.map((s) => `<option value="${s}"${s === state.status ? ' selected' : ''}>${esc(t('enums.sourceStatus.' + s))}</option>`).join('')}</select></div><div data-body></div>`; body = $('[data-body]', main);
    $('[data-q]', main).addEventListener('input', debounce((e) => { state.q = e.target.value.trim(); state.page = 0; load(); }, 300)); main.querySelectorAll('[data-f]').forEach((x) => x.addEventListener('change', () => { state[x.dataset.f] = x.value; state.page = 0; load(); }));
  };
  build(); main.addEventListener('click', (e) => { if (e.target.closest('[data-add]')) add(); const m = e.target.closest('[data-menu]'); if (m) menu(m); });
  await load(); const id = new URLSearchParams(window.location.search).get('id'); const s = id && state.data && state.data.items.find((x) => x.id === id); if (s && !ro()) editor(s.type, s);
  onLangChange(() => { build(); if (state.data) paint(); });
})();
