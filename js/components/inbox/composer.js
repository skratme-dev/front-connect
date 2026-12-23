/** Redacción: respuesta o nota interna, adjuntos, respuestas rápidas, plantillas y sugerencia de la IA. */
import { t, $, $$, esc, icon, uuid } from '../../core/boot.js';
import { can } from '../../core/context.js';
import { handleError, errorMessage, applyFieldErrors } from '../../core/errors.js';
import { composerBlock, windowState, mayContact } from '../../domain/policy.js';
import { variablesOf, fill } from '../../domain/template.js';
import { acceptOf } from '../../domain/attachments.js';
import { uploadFile } from '../../services/attachment-service.js';
import { TemplateService } from '../../services/campaign-service.js';
import { openDialog } from '../dialog.js';
import { statusChip } from '../bits.js';
import { actionCard, richText } from './message.js';

/** Borradores por conversación, solo en memoria. */
const drafts = new Map();
const draftOf = (id) => { if (!drafts.has(id)) drafts.set(id, { text: '', mode: 'reply', files: [], suggestion: null, send: null }); return drafts.get(id); };

export function mountComposer(root, { conversation, channel, contact, quickReplies, businessName, onSend, onNote, onSuggest, onReopen }) {
  const c = conversation; const d = draftOf(c.id); const canReply = can('connect.reply'); const block = composerBlock(c, channel, canReply); const win = windowState(c);
  if (!canReply) { root.innerHTML = `<p class="composer-info">${icon('lock')}${esc(t('inbox.block.NO_PERMISSION'))}</p>`; return { focus() {} }; }
  const note = d.mode === 'note';
  const templates = channel && channel.capabilities.includes('TEMPLATES') && channel.status === 'CONNECTED' && c.status !== 'CLOSED';
  const blocked = block && !note;
  root.innerHTML = `<div class="composer${note ? ' is-note' : ''}"><div class="row between composer-tabs"><div class="segmented" role="group" aria-label="${esc(t('inbox.composerMode'))}"><button type="button" data-mode="reply" class="${note ? '' : 'active'}" aria-pressed="${!note}">${esc(t('inbox.reply'))}</button><button type="button" data-mode="note" class="${note ? 'active' : ''}" aria-pressed="${note}">${esc(t('inbox.internalNote'))}</button></div>
    ${win.applies && win.open && !note ? `<span class="t-body-sm text-muted">${esc(t('inbox.windowLeft', { count: Math.max(1, Math.round(win.msLeft / 36e5)) }))}</span>` : ''}</div>
    ${blocked ? `<div class="composer-block">${icon(block === 'CHANNEL_DOWN' ? 'sync_problem' : block === 'CLOSED' ? 'lock' : 'schedule', 'icon-md')}<p class="grow t-body-md">${esc(t('inbox.block.' + block))}</p>${block === 'CLOSED' ? `<button type="button" class="btn btn-secondary btn-sm" data-reopen>${esc(t('inbox.reopen'))}</button>` : block === 'WINDOW_CLOSED' ? `<button type="button" class="btn btn-primary btn-sm" data-template>${esc(t('inbox.useTemplate'))}</button>` : `<a class="btn btn-secondary btn-sm" href="channels">${esc(t('inbox.goChannels'))}</a>`}</div>`
    : `<div data-suggestion></div><div class="quick-pop" hidden role="listbox" aria-label="${esc(t('inbox.quickReplies'))}"></div><textarea class="composer-text" rows="2" maxlength="${note ? 2000 : 4000}" aria-label="${esc(t(note ? 'inbox.notePlaceholder' : 'inbox.placeholder'))}" placeholder="${esc(t(note ? 'inbox.notePlaceholder' : 'inbox.placeholder'))}">${esc(d.text)}</textarea><div class="composer-files"></div>
    <div class="composer-bar"><div class="row nowrap">${note ? '' : `<label class="btn btn-icon btn-ghost" title="${esc(t('inbox.attach'))}">${icon('upload_file', 'icon-md')}<span class="visually-hidden">${esc(t('inbox.attach'))}</span><input type="file" class="visually-hidden" data-file multiple accept="${acceptOf('MESSAGE')}"></label><button type="button" class="btn btn-icon btn-ghost" data-quick title="${esc(t('inbox.quickReplies'))}" aria-label="${esc(t('inbox.quickReplies'))}">${icon('bolt', 'icon-md')}</button>${templates ? `<button type="button" class="btn btn-icon btn-ghost" data-template title="${esc(t('inbox.useTemplate'))}" aria-label="${esc(t('inbox.useTemplate'))}">${icon('description', 'icon-md')}</button>` : ''}${c.aiMode === 'HUMAN' ? '' : `<button type="button" class="btn btn-ghost btn-sm" data-suggest>${icon('auto_awesome')}<span>${esc(t('inbox.suggest'))}</span></button>`}`}</div><button type="button" class="btn btn-primary btn-sm" data-send>${icon(note ? 'save' : 'send')}<span>${esc(t(note ? 'inbox.saveNote' : 'inbox.send'))}</span></button></div>`}</div>`;
  const remount = () => mountComposer(root, { conversation, channel, contact, quickReplies, businessName, onSend, onNote, onSuggest, onReopen });
  $$('[data-mode]', root).forEach((b) => b.addEventListener('click', () => { d.mode = b.dataset.mode; remount().focus(); }));
  $$('[data-template]', root).forEach((b) => b.addEventListener('click', () => templateDialog()));
  const re = $('[data-reopen]', root); if (re) re.addEventListener('click', () => window.SkratUI.withBusy(re, onReopen));
  const text = $('.composer-text', root); if (!text) return { focus() {} };

  const grow = () => { text.style.height = 'auto'; text.style.height = Math.min(180, text.scrollHeight) + 'px'; }; grow();
  const setText = (v) => { text.value = v; d.text = v; grow(); text.focus(); };
  const pop = $('.quick-pop', root);
  function quick(q) {
    const l = q == null ? [] : quickReplies.filter((r) => r.shortcut.startsWith(q)); pop.hidden = q == null;
    pop.innerHTML = l.length ? l.map((r, i) => `<button type="button" role="option" aria-selected="${i === 0}" data-qr="${esc(r.id)}"><span class="t-mono-md">/${esc(r.shortcut)}</span><span class="truncate">${esc(r.text)}</span></button>`).join('') : `<p class="t-body-sm text-muted">${esc(t('inbox.noQuickReplies'))} <a class="link" href="settings?tab=quick">${esc(t('inbox.createQuickReply'))}</a></p>`;
  }
  pop.addEventListener('click', (e) => { const b = e.target.closest('[data-qr]'); if (b) { quick(null); setText(quickReplies.find((r) => r.id === b.dataset.qr).text); } });
  const qb = $('[data-quick]', root); if (qb) qb.addEventListener('click', () => { quick(pop.hidden ? '' : null); const f = $('[data-qr]', pop); if (f) f.focus(); });
  text.addEventListener('input', () => { d.text = text.value; grow(); const m = /^\/([a-z0-9-]*)$/.exec(text.value); quick(m && d.mode === 'reply' ? m[1] : null); });

  const files = $('.composer-files', root);
  const paintFiles = () => { files.innerHTML = d.files.map((f, i) => `<span class="chip ${f.error ? 'tone-error' : 'tone-neutral'}">${f.error ? icon('error') : f.id ? icon('description') : '<span class="spinner spinner-dark"></span>'}<span class="truncate">${esc(f.name)}${f.error ? ' · ' + esc(f.error) : ''}</span><button type="button" data-rm="${i}" aria-label="${esc(t('inbox.removeFile', { name: f.name }))}">${icon('close')}</button></span>`).join(''); };
  files.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { d.files.splice(Number(b.dataset.rm), 1); paintFiles(); } }); paintFiles();
  const fi = $('[data-file]', root); if (fi) fi.addEventListener('change', async () => { const picked = [...fi.files].slice(0, 5); fi.value = ''; for (const f of picked) { const item = { name: f.name, id: null, error: null }; d.files.push(item); paintFiles(); try { item.id = (await uploadFile('MESSAGE', f)).id; } catch (e) { item.error = errorMessage(e); } if (files.isConnected) paintFiles(); } });

  function paintSuggestion() {
    const el = $('[data-suggestion]', root); const s = d.suggestion; if (!s || note) { el.innerHTML = ''; return; }
    el.innerHTML = `<section class="suggestion" aria-live="polite"><p class="msg-author">${icon('auto_awesome')}${esc(t('inbox.suggestion'))}${s.unknown ? ` ${statusChip('enums.answer', 'UNKNOWN', 'warning')}` : ''}</p><p class="t-body-md">${richText(s.text)}</p>${s.sources.length ? `<p class="msg-sources">${icon('menu_book')}<span>${esc(t('inbox.sources'))}: ${esc(s.sources.map((x) => x.title).join(', '))}</span></p>` : ''}${s.tools.map((a) => actionCard(a)).join('')}<div class="row"><button type="button" class="btn btn-secondary btn-sm" data-use>${esc(t('inbox.useSuggestion'))}</button><button type="button" class="btn btn-ghost btn-sm" data-drop>${esc(t('inbox.dropSuggestion'))}</button></div></section>`;
    $('[data-use]', el).addEventListener('click', () => { d.suggestion = null; paintSuggestion(); setText(s.text); }); $('[data-drop]', el).addEventListener('click', () => { d.suggestion = null; paintSuggestion(); text.focus(); });
  }
  paintSuggestion();
  const sg = $('[data-suggest]', root); if (sg) sg.addEventListener('click', () => window.SkratUI.withBusy(sg, async () => { try { d.suggestion = await onSuggest(); if (root.isConnected) paintSuggestion(); } catch (e) { handleError(e); } }));

  const btn = $('[data-send]', root); let busy = false;
  async function submit() {
    const value = text.value.trim(); if (busy || d.files.some((f) => !f.id && !f.error)) return; const ids = d.files.filter((f) => f.id).map((f) => f.id); if (!value && !ids.length) { text.focus(); return; }
    busy = true; btn.disabled = true;
    try {
      if (note) { await onNote(value); Object.assign(d, { text: '', mode: 'reply' }); return; }
      const signature = JSON.stringify([value, ids]); // mismo contenido tras un fallo = misma clave: el servidor no lo envía dos veces
      if (!d.send || d.send.signature !== signature) d.send = { signature, key: uuid(), clientMessageId: uuid() };
      const { key, clientMessageId } = d.send; const keep = { text: d.text, files: d.files }; Object.assign(d, { text: '', files: [], suggestion: null }); text.value = ''; grow(); paintFiles(); paintSuggestion();
      try { await onSend({ text: value, attachmentIds: ids, clientMessageId }, key, keep.files); d.send = null; } catch (e) { if (!d.text) Object.assign(d, keep); if (text.isConnected && !text.value) { text.value = d.text; grow(); paintFiles(); } throw e; }
    } catch (e) { handleError(e); } finally { busy = false; if (btn.isConnected) { btn.disabled = false; if (note) remount(); else text.focus(); } }
  }
  btn.addEventListener('click', submit);
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); quick(null); return; }
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return; e.preventDefault(); const first = !pop.hidden && $('[data-qr]', pop); if (first) first.click(); else submit();
  });

  async function templateDialog() {
    let list; try { list = (await TemplateService.list({ channel: c.channel, status: 'APPROVED' })); } catch (e) { handleError(e); return; }
    const consent = contact && contact.consents.find((x) => x.channel === c.channel); const values = { first_name: c.contact.anonymous ? '' : c.contact.displayName.split(' ')[0], business_name: businessName }; let cur = null; const key = uuid();
    if (!list.length) { await openDialog({ title: t('inbox.useTemplate'), body: `<p class="t-body-md">${esc(t('inbox.noTemplates'))}</p>`, actions: [{ label: t('common.close') }] }); return; }
    await openDialog({
      title: t('inbox.useTemplate'), size: 'lg', body: `<p class="t-body-md text-muted">${esc(t('inbox.templateHint'))}</p><form class="stack" novalidate><label class="field"><span class="field-label">${esc(t('inbox.template'))}</span><select class="select" name="templateId">${list.map((x) => `<option value="${esc(x.id)}">${esc(x.name)} · ${esc(t('enums.category.' + x.category))}</option>`).join('')}</select></label><div data-vars></div><div class="msg-preview" data-preview aria-live="polite"></div><div data-warn></div></form>`,
      onMount: ({ root: r }) => {
        const preview = () => { $('[data-preview]', r).innerHTML = richText(fill(cur.body, values)); };
        const pick = () => { cur = list.find((x) => x.id === $('select', r).value); $('[data-vars]', r).innerHTML = `<div class="form-grid">${variablesOf(cur.body).map((v) => `<label class="field"><span class="field-label">${esc(t('variables.' + v))}</span><input class="input" name="var_${v}" data-v="${v}" maxlength="120" value="${esc(values[v] || '')}"></label>`).join('')}</div>`; $$('[data-v]', r).forEach((i) => i.addEventListener('input', () => { values[i.dataset.v] = i.value.trim(); preview(); })); $('[data-warn]', r).innerHTML = mayContact(cur.category, consent) ? '' : `<p class="notice notice-warning">${icon('block', 'icon-md')}<span>${esc(t('errors.CONSENT_REQUIRED'))}</span></p>`; preview(); };
        $('select', r).addEventListener('change', pick); pick();
      },
      actions: [{ label: t('common.cancel') }, { label: t('inbox.send'), icon: 'send', className: 'btn-primary', onClick: async ({ root: r }) => { try { await onSend({ templateId: cur.id, variables: Object.fromEntries(variablesOf(cur.body).map((v) => [v, values[v] || ''])), clientMessageId: key }, uuid(), []); return true; } catch (e) { if (!applyFieldErrors($('form', r), e)) handleError(e); return false; } } }],
    });
  }
  return { focus: () => text.focus() };
}
