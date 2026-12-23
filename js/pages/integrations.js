/** Integraciones con los demás módulos: qué puede consultar o hacer el asistente en cada uno. */
import { t, tOr, $, $$, esc, icon, onLangChange } from '../core/boot.js';
import { can } from '../core/context.js';
import { handleError } from '../core/errors.js';
import { num, dateTime } from '../core/format.js';
import { initPrivatePage } from './shared/private-page.js';
import { IntegrationService } from '../services/integration-service.js';
import { withStates } from '../components/states.js';
import { openSideSheet } from '../components/side-sheet.js';
import { statusChip, simulatedChip, pager } from '../components/bits.js';
import { MODULE_ICON } from '../domain/connect.js';

let list = []; let body; const label = (code) => t('actions.' + code.replace(/\./g, '_'));
function card(i) {
  const on = i.actions.filter((a) => a.enabled).length; const name = t(`modules.${i.module}.name`);
  return `<article class="mod-card${i.status === 'ACTIVE' ? '' : ' is-off'}"><span class="mod-icon">${icon(MODULE_ICON[i.module], 'icon-lg')}</span><div class="grow stack-sm"><h2 class="t-title-lg">${esc(name)}</h2><div class="row">${statusChip('enums.contract', i.contracted ? 'CONTRACTED' : 'NOT_CONTRACTED', i.contracted ? 'success' : 'neutral')}${i.contracted ? statusChip('enums.integrationStatus', i.status) : ''}${i.simulated && i.status === 'ACTIVE' ? simulatedChip() : ''}</div><p class="t-body-md text-muted">${esc(t(`modules.${i.module}.${i.contracted ? 'text' : 'upsell'}`))}</p>
    ${i.contracted ? `<p class="t-body-sm text-muted">${esc(t('integrations.enabled', { on: num(on), total: num(i.actions.length) }))} · ${esc(t('integrations.runs', { count: num(i.executions30d) }))}</p><div><button type="button" class="btn btn-secondary btn-sm" data-config="${i.module}">${icon('tune')}<span>${esc(t('channel.configure'))}</span></button></div>` : `<div><a class="btn btn-secondary btn-sm" href="${esc(window.SKRAT_WWW_URL)}/app/dashboard">${icon('open_in_new')}<span>${esc(t('integrations.discover', { module: name }))}</span></a></div>`}</div></article>`;
}
const paint = () => { body.innerHTML = `<div class="card-grid">${[...list].sort((a, b) => b.contracted - a.contracted).map(card).join('')}</div>`; };
function configure(module) {
  let i = list.find((x) => x.module === module); const ro = !can('connect.integrations'); const dis = ro ? ' disabled' : '';
  const sheet = openSideSheet({ title: t(`modules.${module}.name`), onMount: ({ body: b }) => {
    b.innerHTML = `<form class="stack" novalidate><label class="toggle-row"><span><span class="t-label-md">${esc(t('integrations.active'))}</span><p class="field-hint">${esc(t('integrations.activeHint'))}</p></span><span class="switch"><input type="checkbox" role="switch" name="active"${i.status === 'ACTIVE' ? ' checked' : ''}${dis}><span class="track"></span></span></label>
      <fieldset class="stack-sm"><legend class="t-title-md">${esc(t('integrations.actions'))}</legend>${i.actions.map((a) => `<div class="ctx-card"><label class="toggle-row"><span class="stack-xs"><span class="row"><span class="t-label-md">${esc(label(a.code))}</span>${statusChip('enums.actionKind', a.kind)}</span><span class="t-body-sm text-muted">${esc(t('integrations.kindText.' + a.kind))}</span></span><span class="switch"><input type="checkbox" role="switch" data-a="${esc(a.code)}"${a.enabled ? ' checked' : ''}${dis}><span class="track"></span></span></label>${a.kind === 'READ' ? '' : `<label class="checkbox-row"><input type="checkbox" data-c="${esc(a.code)}"${a.requiresConfirmation ? ' checked' : ''}${a.kind === 'SENSITIVE' ? ' disabled' : dis}><span class="t-body-sm">${esc(t(a.kind === 'SENSITIVE' ? 'integrations.alwaysConfirm' : 'integrations.confirm'))}</span></label>`}</div>`).join('')}</fieldset>
      <p class="t-body-sm text-muted">${esc(t('integrations.serverHint'))}</p>${ro ? '' : `<button type="submit" class="btn btn-primary">${esc(t('common.save'))}</button>`}</form><section><h3 class="t-title-md mb-3">${esc(t('integrations.history'))}</h3><div data-history></div><div data-pager></div></section>`;
    const f = $('form', b); f.addEventListener('submit', (e) => { e.preventDefault(); window.SkratUI.withBusy($('[type="submit"]', f), async () => { try { i = await IntegrationService.save(module, { active: f.active.checked, actions: i.actions.map((a) => { const c = $(`[data-c="${a.code}"]`, f); return { code: a.code, enabled: $(`[data-a="${a.code}"]`, f).checked, requiresConfirmation: c ? c.checked : false }; }), version: i.version }); list = list.map((x) => (x.module === module ? i : x)); paint(); window.SkratUI.toast(t('common.saved'), 'success'); sheet.close(); } catch (err) { handleError(err); } }); });
    const history = (page) => withStates($('[data-history]', b), () => IntegrationService.executions(module, { page, size: 10 }), (d) => { $('[data-history]', b).innerHTML = d.items.length ? `<ul class="plain-list">${d.items.map((x) => `<li><span class="grow stack-xs"><span class="t-body-md">${esc(label(x.code))}</span><span class="t-body-sm text-muted">${esc(dateTime(x.at))}${x.errorCode ? ' · ' + esc(tOr('actionResult.' + x.errorCode, x.errorCode)) : ''}</span></span>${x.conversationId ? `<a class="link t-body-sm" href="conversations?c=${encodeURIComponent(x.conversationId)}">${esc(t('integrations.see'))}</a>` : ''}${statusChip('enums.actionStatus', x.status)}</li>`).join('')}</ul>` : `<p class="t-body-md text-muted">${esc(t('integrations.noHistory'))}</p>`; pager($('[data-pager]', b), d, history); }, { rows: 2, height: 44 }); history(0);
  } });
}
(async () => {
  const boot = await initPrivatePage({ active: 'integrations', titleKey: 'shell.nav.integrations' }); if (!boot) return; const main = $('main'); main.removeAttribute('aria-busy');
  const build = () => { main.innerHTML = `<div class="page-head"><p class="t-body-md text-muted">${esc(t('integrations.intro'))}</p></div><div data-body></div>`; body = $('[data-body]', main); }; build();
  main.addEventListener('click', (e) => { const b = e.target.closest('[data-config]'); if (b) configure(b.dataset.config); });
  await withStates(body, () => IntegrationService.list(), (d) => { list = d; paint(); }, { rows: 4, height: 130 }); onLangChange(() => { build(); paint(); });
})();
