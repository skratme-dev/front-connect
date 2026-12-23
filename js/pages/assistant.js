/** Asistente: configuración a la izquierda y simulador, con los cambios sin guardar, a la derecha. */
import { t, $, $$, esc, icon, onLangChange } from '../core/boot.js';
import { can, hasFeature } from '../core/context.js';
import { handleError, applyFieldErrors } from '../core/errors.js';
import { initPrivatePage } from './shared/private-page.js';
import { AssistantService } from '../services/assistant-service.js';
import { IntegrationService } from '../services/integration-service.js';
import { withStates } from '../components/states.js';
import { F, readForm, wireForm, saveBar } from '../components/form.js';
import { statusChip } from '../components/bits.js';
import { actionCard, richText } from '../components/inbox/message.js';
import { AI_MODES, PERSONALITIES, TONES, REPLY_LENGTHS, LANGUAGES, SOURCE_TYPES, HANDOFF_REASONS, MODULE_ICON } from '../domain/connect.js';

let cfg; let integrations = []; const chat = [];
const card = (key, body, hint = true) => `<section class="card card-pad stack"><div><h2 class="t-title-lg">${esc(t(`assistant.${key}.title`))}</h2>${hint ? `<p class="t-body-md text-muted">${esc(t(`assistant.${key}.text`))}</p>` : ''}</div>${body}</section>`;
const opts = (group, list, desc) => list.map((v) => [v, t(`enums.${group}.${v}`), ...(desc ? [t(`assistant.${desc}.${v}`)] : [])]);

function form(ro) {
  const o = { disabled: ro }; const auto = hasFeature('connect.ai.auto'); const enabled = integrations.filter((i) => i.status === 'ACTIVE').flatMap((i) => i.actions.filter((a) => a.enabled).map((a) => ({ ...a, module: i.module })));
  return `<form class="stack" id="as-form" novalidate>
    ${card('mode', `${F.cards(cfg, 'defaultMode', t('assistant.mode.label'), opts('aiMode', AI_MODES, 'modeText'), o)}${auto ? '' : `<p class="notice notice-info">${icon('workspace_premium', 'icon-md')}<span class="grow">${esc(t('assistant.mode.autoPlan'))}</span><a class="btn btn-secondary btn-sm" href="plans">${esc(t('states.seePlans'))}</a></p>`}<p class="t-body-sm text-muted">${esc(t('assistant.mode.perChannel'))} <a class="link" href="channels">${esc(t('shell.nav.channels'))}</a></p>`)}
    ${card('identity', `<div class="form-grid">${F.text(cfg, 'name', t('assistant.name'), { ...o, max: 40, required: true })}${F.text(cfg, 'avatarUrl', t('assistant.avatar'), { ...o, type: 'url', max: 300, placeholder: 'https://', hint: t('assistant.avatarHint') })}</div>${F.area(cfg, 'welcomeMessage', t('assistant.welcome'), { ...o, max: 300, rows: 2 })}${F.toggle(cfg, 'discloseAi', t('assistant.disclose'), { ...o, hint: t('assistant.discloseHint') })}`)}
    ${card('voice', `<div class="form-grid">${F.select(cfg, 'personality', t('assistant.personality'), opts('personality', PERSONALITIES), o)}${F.select(cfg, 'tone', t('assistant.tone'), opts('tone', TONES), o)}${F.select(cfg, 'replyLength', t('assistant.length'), opts('replyLength', REPLY_LENGTHS), o)}</div>${F.checks(cfg, 'languages', t('assistant.languages'), LANGUAGES.map((l) => [l, t('languages.' + l)]), o)}${F.area(cfg, 'instructions', t('assistant.instructions'), { ...o, max: 2000, rows: 5, hint: t('assistant.instructionsHint') })}`)}
    ${card('sources', `${F.checks(cfg, 'sourceTypes', t('assistant.sources.label'), SOURCE_TYPES.map((s) => [s, t('enums.sourceType.' + s)]), o)}<a class="link t-body-sm" href="knowledge">${esc(t('assistant.sources.link'))}</a>`)}
    ${card('actions', `${enabled.length ? `<ul class="plain-list">${enabled.map((a) => `<li>${icon(MODULE_ICON[a.module], 'icon-md')}<span class="grow">${esc(t('actions.' + a.code.replace(/\./g, '_')))}</span>${statusChip('enums.actionKind', a.kind)}</li>`).join('')}</ul>` : `<p class="t-body-md text-muted">${esc(t('assistant.actions.none'))}</p>`}<a class="link t-body-sm" href="integrations">${esc(t('assistant.actions.link'))}</a>`)}
    ${card('handoff', `${F.checks(cfg, 'handoffRules', t('assistant.handoff.label'), HANDOFF_REASONS.map((r) => [r, t('enums.handoff.' + r)]), o)}${F.number(cfg, 'largeGroupSize', t('assistant.groupSize'), { ...o, min: 2, maxValue: 200 })}`)}
    ${card('hours', `${F.toggle(cfg, 'useBusinessHours', t('assistant.useBusinessHours'), { ...o, hint: t('assistant.useBusinessHoursHint') })}<div data-own-hours${cfg.useBusinessHours ? ' hidden' : ''}>${F.hours(cfg, 'hours', t('assistant.ownHours'), o)}</div>${F.area(cfg, 'outOfHoursMessage', t('assistant.outOfHours'), { ...o, max: 300, rows: 2 })}`)}</form>`;
}

function simulator() {
  const el = $('#sim'); const samples = ['hours', 'booking', 'allergy', 'unknown'];
  const paint = (busy) => { $('.sim-log', el).innerHTML = chat.map((m) => (m.role === 'CUSTOMER' ? `<div class="msg msg-in"><div class="msg-bubble"><p class="msg-text">${richText(m.text)}</p></div></div>` : `<div class="msg msg-out msg-ai"><div class="msg-bubble"><p class="msg-author">${icon('auto_awesome')}${esc(m.name)}</p><p class="msg-text">${richText(m.text)}</p>${m.sources.length ? `<p class="msg-sources">${icon('menu_book')}<span>${esc(t('inbox.sources'))}: ${esc(m.sources.map((s) => s.title).join(', '))}</span></p>` : ''}</div>${m.tools.map((a) => actionCard(a)).join('')}<div class="row">${m.unknown ? `<span class="chip tone-warning">${icon('help')}${esc(t('assistant.sim.unknown'))}</span>` : ''}${m.handoffReason ? `<span class="chip tone-warning">${icon('person')}${esc(t('assistant.sim.handoff', { reason: t('enums.handoff.' + m.handoffReason) }))}</span>` : ''}${m.blocked ? `<span class="chip tone-error">${icon('shield')}${esc(t('assistant.sim.blocked'))}</span>` : ''}${!m.sources.length && !m.tools.length && !m.unknown && !m.handoffReason && !m.blocked ? `<span class="t-body-sm text-muted">${esc(t('assistant.sim.noSources'))}</span>` : ''}</div></div>`)).join('') + (busy ? '<div class="skeleton" style="height:44px"></div>' : '') || `<div class="stack-sm">${samples.map((s) => `<button type="button" class="btn btn-secondary btn-sm" data-sample="${s}">${esc(t('assistant.sim.sample.' + s))}</button>`).join('')}</div>`; const log = $('.sim-log', el); log.scrollTop = log.scrollHeight; };
  el.innerHTML = `<div class="row between"><h2 class="t-title-lg">${esc(t('assistant.sim.title'))}</h2><button type="button" class="btn-quiet" data-clear>${icon('restart_alt')}${esc(t('assistant.sim.clear'))}</button></div><p class="t-body-sm text-muted">${esc(t('assistant.sim.text'))}</p><div class="sim-log" aria-live="polite"></div><form class="row nowrap" novalidate><input class="input grow" maxlength="1000" autocomplete="off" aria-label="${esc(t('assistant.sim.placeholder'))}" placeholder="${esc(t('assistant.sim.placeholder'))}"><button type="submit" class="btn btn-primary btn-icon" aria-label="${esc(t('inbox.send'))}">${icon('send', 'icon-md')}</button></form>`;
  let busy = false; const input = $('input', el);
  const ask = async (text) => { if (busy || !text) return; busy = true; chat.push({ role: 'CUSTOMER', text }); paint(true); try { const assistant = readForm($('#as-form'), cfg); const r = await AssistantService.simulate({ assistant, messages: chat.slice(-20).map(({ role, text: x }) => ({ role, text: x })) }); chat.push({ role: 'ASSISTANT', name: assistant.name, ...r, text: r.reply }); } catch (e) { chat.pop(); input.value = text; handleError(e); } finally { busy = false; paint(); } };
  $('form', el).addEventListener('submit', (e) => { e.preventDefault(); const v = input.value.trim(); input.value = ''; ask(v); });
  el.addEventListener('click', (e) => { const s = e.target.closest('[data-sample]'); if (s) ask(s.textContent.trim()); if (e.target.closest('[data-clear]')) { chat.length = 0; paint(); } }); paint();
}

(async () => {
  const boot = await initPrivatePage({ active: 'assistant', titleKey: 'shell.nav.assistant' }); if (!boot) return; const main = $('main'); main.removeAttribute('aria-busy'); const ro = !can('connect.assistant');
  const render = () => {
    main.innerHTML = `${ro ? `<p class="notice notice-info">${icon('lock', 'icon-md')}<span>${esc(t('common.readOnly'))}</span></p>` : ''}<div class="two-col"><div class="stack" data-form>${form(ro)}</div>${ro ? '' : '<aside class="card card-pad stack-sm sticky" id="sim"></aside>'}</div>`; if (ro) return; const f = $('#as-form'); const host = $('[data-form]');
    const bar = saveBar(host, async () => { try { cfg = await AssistantService.save(readForm(f, cfg)); window.SkratUI.toast(t('common.saved'), 'success'); return true; } catch (e) { if (!applyFieldErrors(f, e)) handleError(e); return false; } });
    wireForm(f, (e) => { bar.touch(); if (e.target.name === 'useBusinessHours') $('[data-own-hours]').hidden = e.target.checked; }); host.addEventListener('form:discard', render); if (!hasFeature('connect.ai.auto')) $$('[value="AUTO"]', f).forEach((x) => { x.disabled = true; }); simulator();
  };
  const load = () => withStates(main, () => Promise.all([AssistantService.get(), IntegrationService.list()]), (r) => { [cfg, integrations] = r; render(); }, { rows: 4, height: 140 });
  await load(); onLangChange(() => { if (cfg) { if ($('#as-form')) cfg = readForm($('#as-form'), cfg); render(); } });
})();
