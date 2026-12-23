/** Columna 3: quién es el cliente y qué sabemos de él en los demás módulos. */
import { t, tOr, $, $$, esc, icon, debounce, uuid } from '../../core/boot.js';
import { can } from '../../core/context.js';
import { num, money, date, dateTime, relative } from '../../core/format.js';
import { handleError, applyFieldErrors } from '../../core/errors.js';
import { avatar, channelIcon, statusChip } from '../bits.js';
import { openDialog, confirmDialog } from '../dialog.js';
import { ContactService } from '../../services/contact-service.js';
import { CONSENT_SOURCES } from '../../domain/connect.js';
import { F, readForm } from '../form.js';

const section = (title, body, action = '') => `<section class="ctx-section"><div class="row between"><h3 class="ctx-title">${esc(title)}</h3>${action}</div>${body}</section>`;
const edit = (attr, label) => `<button type="button" class="btn-quiet" ${attr}>${esc(label)}</button>`;
const block = (b, render) => (!b.available ? `<p class="t-body-sm text-muted">${esc(t('contact.unavailable.' + b.reason))}</p>` : b.items.length ? b.items.map(render).join('') : `<p class="t-body-sm text-muted">${esc(t('contact.none'))}</p>`);

function linkSection(c) {
  const l = c.link; const edits = can('connect.contacts');
  if (l.customer) return section(t('contact.crm'), `<div class="ctx-card"><p class="row between"><span class="t-label-md">${esc(l.customer.displayName)}</span>${statusChip('enums.linkState', l.state)}</p><p class="t-body-sm text-muted">${esc(t('contact.visits', { count: num(l.customer.visits) }))} · ${esc(l.customer.segment)}</p><p class="t-body-sm text-muted">${esc(t('enums.linkEvidence.' + l.evidence))} · ${esc(date(l.linkedAt))}</p></div>`, edits ? edit('data-unlink', t('contact.unlink')) : '');
  return section(t('contact.crm'), `${l.suggestions.map((s) => `<div class="ctx-card is-hint"><p class="t-label-md">${esc(s.customer.displayName)}</p><p class="t-body-sm">${esc(t('contact.suggested.' + s.evidence))}</p>${edits ? `<button type="button" class="btn btn-primary btn-sm" data-link="${esc(s.customer.id)}" data-evidence="${esc(s.evidence)}">${icon('link')}<span>${esc(t('contact.link'))}</span></button>` : ''}</div>`).join('')}${l.suggestions.length ? '' : `<p class="t-body-sm text-muted">${esc(t('contact.notLinked'))}</p>`}`, edits ? edit('data-search-crm', t('contact.search')) : '');
}

export function mountContext(root, { conversation, notes, onContact, onOpen, onClose }) {
  let contact = null;
  root.innerHTML = `<header class="ctx-head only-compact"><h2 class="t-title-md">${esc(t('inbox.customer'))}</h2><button type="button" class="btn btn-icon btn-ghost" data-ctx-close aria-label="${esc(t('common.close'))}">${icon('close', 'icon-md')}</button></header><div class="ctx-body"></div>`; const body = $('.ctx-body', root); $('[data-ctx-close]', root).addEventListener('click', onClose);
  const act = async (fn, ok) => { try { contact = await fn(); onContact(contact); paint(contact, notes); if (ok) window.SkratUI.toast(t(ok), 'success'); return true; } catch (e) { handleError(e); return false; } };

  function paint(c, ns) {
    contact = c; notes = ns; const edits = can('connect.contacts'); const name = t('contact.anonymous');
    body.innerHTML = `<div class="ctx-id">${avatar(c.displayName, c.anonymous)}<div class="grow"><p class="t-title-md truncate">${esc(c.displayName)}</p><p class="t-body-sm text-muted">${esc(c.anonymous ? name : t('contact.since', { date: date(c.createdAt) }))}</p></div>${edits ? `<button type="button" class="btn btn-icon btn-ghost" data-edit aria-label="${esc(t('contact.edit'))}">${icon('edit', 'icon-md')}</button>` : ''}</div>
      <ul class="plain-list ctx-lines">${c.identities.map((i) => `<li>${channelIcon(i.channel)}<span class="grow truncate">${esc(i.channel === 'WEBCHAT' ? t('contact.webVisitor') : i.address)}</span>${i.verified ? `<span class="chip tone-success">${esc(t('contact.verified'))}</span>` : ''}</li>`).join('')}${c.email ? `<li>${icon('mail')}<span class="truncate">${esc(c.email)}</span></li>` : ''}<li>${icon('language')}<span>${esc(t('languages.' + c.language))}</span></li></ul>
      ${c.tags.length ? `<div class="tag-list">${c.tags.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>` : ''}
      ${linkSection(c)}
      ${section(t('contact.bookings'), block(c.bookings, (b) => `<div class="ctx-card"><p class="row between"><span class="t-label-md">${esc(dateTime(b.at))}</span>${statusChip('enums.bookingStatus', b.status, { CONFIRMED: 'success', PENDING: 'warning' }[b.status])}</p><p class="t-body-sm text-muted">${esc(t('contact.people', { count: num(b.partySize) }))}${b.notes ? ' · ' + esc(b.notes) : ''}</p></div>`))}
      ${section(t('contact.orders'), block(c.orders, (o) => `<div class="ctx-card row between"><span><span class="t-label-md">${esc(o.number)}</span> <span class="t-body-sm text-muted">${esc(date(o.at))}</span></span><span class="tabular">${esc(money(o.total))}</span></div>`))}
      ${section(t('contact.loyalty'), block(c.loyalty, (l) => `<div class="ctx-card"><p class="row between"><span class="t-label-md">${esc(l.program)}</span><span class="tabular">${esc(t('contact.points', { count: num(l.points) }))}</span></p><p class="t-body-sm text-muted">${esc([l.tier, ...l.rewards].filter(Boolean).join(' · '))}</p></div>`))}
      ${section(t('contact.consents'), `<p class="t-body-sm text-muted">${esc(t('contact.consentHint'))}</p><ul class="plain-list">${c.consents.map((x) => `<li title="${esc(x.updatedAt ? dateTime(x.updatedAt) + (x.source ? ' · ' + t('enums.consentSource.' + x.source) : '') : '')}"><span class="grow">${esc(tOr('channels.' + x.channel, x.channel))}</span>${statusChip('enums.consent', x.status)}${edits ? edit(`data-consent="${esc(x.channel)}"`, t('contact.change')) : ''}</li>`).join('')}</ul>`)}
      ${section(t('contact.interactions'), `<ul class="plain-list">${c.interactions.map((i) => `<li>${channelIcon(i.channel)}<span class="grow">${i.conversationId === conversation.id ? esc(t('contact.thisConversation')) : `<button type="button" class="btn-quiet" data-open="${esc(i.conversationId)}">${esc(i.topic ? t('topics.' + i.topic) : t('contact.conversation'))}</button>`}</span><span class="t-body-sm text-muted">${esc(relative(i.at))}</span></li>`).join('')}</ul>`)}
      ${section(t('contact.notes'), notes.length ? notes.map((n) => `<div class="ctx-card is-note"><p class="t-body-sm">${esc(n.text)}</p><p class="t-body-sm text-muted">${esc(n.author.name)} · ${esc(relative(n.createdAt))}</p></div>`).join('') : `<p class="t-body-sm text-muted">${esc(t('contact.none'))}</p>`)}
      ${can('connect.settings') ? section(t('contact.privacy'), `<div class="stack-sm">${edit('data-export', t('contact.export'))}<button type="button" class="btn-quiet danger" data-erase>${esc(t('contact.erase'))}</button></div>`) : ''}`;
  }

  const linkTo = (customerId, evidence) => act(() => ContactService.link(contact.id, { customerId, evidence, version: contact.version }), 'contact.linked');
  async function searchCrm() {
    let chosen = null;
    await openDialog({
      title: t('contact.searchTitle'), size: 'lg', body: `<p class="notice notice-warning">${icon('warning', 'icon-md')}<span>${esc(t('contact.manualWarning'))}</span></p><label class="input-icon-field">${icon('search')}<span class="visually-hidden">${esc(t('contact.searchLabel'))}</span><input class="input" type="search" placeholder="${esc(t('contact.searchLabel'))}" maxlength="80"></label><div class="stack-sm" data-results aria-live="polite"></div><label class="checkbox-row" data-sure hidden><input type="checkbox"><span>${esc(t('contact.manualConfirm'))}</span></label>`,
      onMount: ({ root: r }) => {
        const res = $('[data-results]', r);
        $('input[type="search"]', r).addEventListener('input', debounce(async (e) => { const q = e.target.value.trim(); chosen = null; $('[data-sure]', r).hidden = true; if (q.length < 2) { res.innerHTML = ''; return; } try { const { items } = await ContactService.searchCrm({ q }); res.innerHTML = items.length ? items.map((x) => `<label class="radio-card"><input type="radio" name="crm" value="${esc(x.id)}"><span class="stack-xs"><span class="t-label-md">${esc(x.displayName)}</span><span class="t-body-sm text-muted">${esc([x.phone, x.email, t('contact.visits', { count: num(x.visits) })].filter(Boolean).join(' · '))}</span></span></label>`).join('') : `<p class="t-body-sm text-muted">${esc(t('contact.noResults'))}</p>`; } catch (err) { handleError(err); } }, 300));
        res.addEventListener('change', (e) => { chosen = e.target.value; const s = $('[data-sure]', r); s.hidden = false; $('input', s).checked = false; });
      },
      actions: [{ label: t('common.cancel') }, { label: t('contact.link'), className: 'btn-primary', onClick: async ({ root: r }) => { if (!chosen || !$('[data-sure] input', r).checked) { window.SkratUI.toast(t('contact.pickFirst'), 'error'); return false; } return linkTo(chosen, 'MANUAL'); } }],
    });
  }
  const editContact = () => openDialog({
    title: t('contact.edit'), body: `<form class="stack" novalidate>${F.text(contact, 'displayName', t('contact.name'), { max: 80, required: true })}${F.text(contact, 'email', t('contact.email'), { type: 'email', max: 120 })}${F.text(contact, 'phone', t('contact.phone'), { type: 'tel', max: 24 })}${F.select(contact, 'language', t('contact.language'), ['es', 'en', 'bg'].map((l) => [l, t('languages.' + l)]))}<label class="field"><span class="field-label">${esc(t('contact.tags'))}</span><input class="input" name="tags" maxlength="200" value="${esc(contact.tags.join(', '))}"><p class="field-hint">${esc(t('contact.tagsHint'))}</p></label></form>`,
    actions: [{ label: t('common.cancel') }, { label: t('common.save'), className: 'btn-primary', onClick: async ({ root: r }) => { const f = $('form', r); const v = readForm(f, contact); try { contact = await ContactService.update(contact.id, { displayName: v.displayName, email: v.email || null, phone: v.phone || null, language: v.language, tags: $('[name="tags"]', f).value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 10), version: contact.version }); onContact(contact); paint(contact, notes); return true; } catch (e) { if (!applyFieldErrors(f, e)) handleError(e); return false; } } }],
  });
  const consentDialog = (channel) => { const cur = contact.consents.find((x) => x.channel === channel); const data = { status: cur.status === 'GRANTED' ? 'DENIED' : 'GRANTED', source: 'CONVERSATION', evidence: '' }; return openDialog({
    title: t('contact.consentTitle', { channel: tOr('channels.' + channel, channel) }), body: `<form class="stack" novalidate><p class="t-body-md text-muted">${esc(t('contact.consentText'))}</p>${F.cards(data, 'status', t('contact.consentAnswer'), ['GRANTED', 'DENIED'].map((s) => [s, t('enums.consent.' + s), t('contact.consentMeaning.' + s)]))}${F.select(data, 'source', t('contact.consentSource'), CONSENT_SOURCES.map((s) => [s, t('enums.consentSource.' + s)]))}${F.text(data, 'evidence', t('contact.consentEvidence'), { max: 200, hint: t('contact.consentEvidenceHint') })}</form>`,
    actions: [{ label: t('common.cancel') }, { label: t('common.save'), className: 'btn-primary', onClick: async ({ root: r }) => { const f = $('form', r); try { contact = await ContactService.setConsent(contact.id, channel, readForm(f, data)); onContact(contact); paint(contact, notes); return true; } catch (e) { if (!applyFieldErrors(f, e)) handleError(e); return false; } } }],
  }); };
  const erase = () => { const key = uuid(); return openDialog({
    title: t('contact.eraseTitle'), body: `<form class="stack" novalidate><p class="notice notice-error">${icon('warning', 'icon-md')}<span>${esc(t('contact.eraseText'))}</span></p>${F.text({}, 'confirmation', t('contact.eraseConfirm', { name: contact.displayName }))}</form>`,
    actions: [{ label: t('common.cancel') }, { label: t('contact.erase'), className: 'btn-danger-solid', onClick: async ({ root: r }) => { const f = $('form', r); try { await ContactService.requestErasure(contact.id, readForm(f), key); window.SkratUI.toast(t('contact.eraseDone'), 'success'); onOpen(conversation.id, true); return true; } catch (e) { if (!applyFieldErrors(f, e)) handleError(e); return false; } } }],
  }); };

  body.addEventListener('click', async (e) => {
    const b = (s) => e.target.closest(s); let x;
    if ((x = b('[data-link]'))) { const { link, evidence } = x.dataset; window.SkratUI.withBusy(x, () => linkTo(link, evidence)); } else if (b('[data-search-crm]')) searchCrm(); else if (b('[data-edit]')) editContact(); else if ((x = b('[data-consent]'))) consentDialog(x.dataset.consent); else if ((x = b('[data-open]'))) onOpen(x.dataset.open); else if (b('[data-erase]')) erase();
    else if (b('[data-unlink]')) { if (await confirmDialog({ title: t('contact.unlinkTitle'), message: t('contact.unlinkText'), confirmLabel: t('contact.unlink') })) act(() => ContactService.unlink(contact.id), 'contact.unlinked'); } else if (b('[data-export]')) { try { await ContactService.requestExport(contact.id); window.SkratUI.toast(t('contact.exportDone'), 'success'); } catch (err) { handleError(err); } }
  });
  return { paint, error(html) { body.innerHTML = html; }, body };
}
