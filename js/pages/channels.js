/** Canales: estado real de la conexión, configuración propia y límites de cada uno. */
import { t, $, esc, icon, onLangChange } from '../core/boot.js';
import { can, hasFeature } from '../core/context.js';
import { handleError, applyFieldErrors } from '../core/errors.js';
import { date, relative } from '../core/format.js';
import { initPrivatePage } from './shared/private-page.js';
import { ChannelService } from '../services/channel-service.js';
import { withStates } from '../components/states.js';
import { openSideSheet } from '../components/side-sheet.js';
import { confirmDialog, openDialog } from '../components/dialog.js';
import { F, readForm, wireForm } from '../components/form.js';
import { statusChip, simulatedChip } from '../components/bits.js';
import { startLive } from '../components/live.js';
import { AI_MODES, CHANNEL_ICON } from '../domain/connect.js';

let channels = []; let body;
const isUp = (c) => ['CONNECTED', 'ERROR', 'CONNECTING'].includes(c.status);
function card(c) {
  const soon = c.status === 'COMING_SOON'; const edit = can('connect.channels'); const up = isUp(c);
  return `<article class="card card-pad stack-sm${soon ? ' is-soon' : ''}"><div class="row nowrap"><span class="mod-icon">${icon(CHANNEL_ICON[c.code], 'icon-lg')}</span><div class="grow"><h2 class="t-title-lg">${esc(t('channels.' + c.code))}</h2><div class="row">${statusChip('enums.channelStatus', c.status)}${c.simulated && up ? simulatedChip() : ''}</div></div></div>
    <p class="t-body-md text-muted">${esc(t('channel.text.' + c.code))}</p>
    ${c.identity ? `<p class="t-body-md"><strong>${esc(c.identity.displayName)}</strong> · ${esc(c.identity.address)}</p>` : ''}${c.connectedAt && up ? `<p class="t-body-sm text-muted">${esc(t('channel.since', { date: date(c.connectedAt) }))}</p>` : ''}
    ${c.lastError ? `<div class="notice notice-error">${icon('sync_problem', 'icon-md')}<div class="grow"><p class="t-body-md">${esc(t('channel.error.' + c.lastError.code))}</p>${c.lastError.nextRetryAt ? `<p class="t-body-sm">${esc(t('channel.nextRetry', { when: relative(c.lastError.nextRetryAt) }))}</p>` : ''}</div></div>` : ''}
    <div class="tag-list">${c.capabilities.map((x) => `<span class="tag">${esc(t('enums.capability.' + x))}</span>`).join('')}</div>
    ${soon ? '' : `<div class="row">${c.status === 'ERROR' && edit ? `<button type="button" class="btn btn-primary btn-sm" data-connect="${c.code}">${icon('refresh')}<span>${esc(t('channel.reconnect'))}</span></button>` : ''}${!up && edit ? `<button type="button" class="btn btn-primary btn-sm" data-connect="${c.code}">${icon('link')}<span>${esc(t('channel.connect'))}</span></button>` : ''}<button type="button" class="btn btn-secondary btn-sm" data-config="${c.code}">${icon('tune')}<span>${esc(t('channel.configure'))}</span></button>${c.code === 'WEBCHAT' ? `<a class="btn btn-secondary btn-sm" href="widget">${icon('edit')}<span>${esc(t('channel.customize'))}</span></a>` : ''}${up && edit ? `<button type="button" class="btn btn-ghost btn-sm" data-disconnect="${c.code}">${esc(t('channel.disconnect'))}</button>` : ''}</div>`}</article>`;
}
const paint = () => { body.innerHTML = `<div class="card-grid">${channels.map(card).join('')}</div>`; };
const load = () => withStates(body, () => ChannelService.list(), (d) => { channels = d; paint(); }, { rows: 2, height: 200 });
const put = (c) => { channels = channels.map((x) => (x.code === c.code ? c : x)); paint(); };

function configure(code) {
  const c = channels.find((x) => x.code === code); const ro = !can('connect.channels'); const o = { disabled: ro }; const d = { ...c, displayName: c.identity ? c.identity.displayName : '' };
  const sheet = openSideSheet({ title: t('channels.' + code), onMount: ({ body: b }) => {
    b.innerHTML = `<form class="stack" novalidate>${c.identity ? F.text(d, 'displayName', t('channel.displayName'), { ...o, max: 60, hint: code === 'WHATSAPP' ? t('channel.displayNameWhatsapp') : '' }) : ''}
      ${F.select(d, 'aiMode', t('channel.aiMode'), [['', t('channel.inherit')], ...AI_MODES.filter((m) => m !== 'AUTO' || hasFeature('connect.ai.auto')).map((m) => [m, t('enums.aiMode.' + m)])], { ...o, hint: t('channel.aiModeHint') })}${F.area(d, 'welcomeMessage', t('channel.welcome'), { ...o, max: 300 })}${F.toggle(d, 'useBusinessHours', t('channel.useBusinessHours'), o)}<div data-hours-own${d.useBusinessHours ? ' hidden' : ''}>${F.hours(d, 'hours', t('channel.hours'), o)}</div>
      ${code === 'WHATSAPP' ? `<section class="stack-sm"><h3 class="t-title-md">${esc(t('channel.wa.title'))}</h3>${['window', 'templates', 'consent', 'costs'].map((k) => `<div class="feed-item"><span class="feed-icon">${icon({ window: 'schedule', templates: 'description', consent: 'verified_user', costs: 'payments' }[k])}</span><div><p class="t-label-md">${esc(t(`channel.wa.${k}.title`))}</p><p class="t-body-sm text-muted">${esc(t(`channel.wa.${k}.text`))}</p></div></div>`).join('')}<a class="link t-body-sm" href="campaigns?tab=templates">${esc(t('channel.wa.link'))}</a></section>` : ''}
      ${ro ? '' : `<button type="submit" class="btn btn-primary">${esc(t('common.save'))}</button>`}</form>`;
    const f = $('form', b); wireForm(f, (e) => { if (e.target.name === 'useBusinessHours') $('[data-hours-own]', f).hidden = e.target.checked; });
    f.addEventListener('submit', (e) => { e.preventDefault(); const v = readForm(f, d); window.SkratUI.withBusy($('[type="submit"]', f), async () => { try { put(await ChannelService.save(code, { displayName: v.displayName || null, aiMode: v.aiMode, welcomeMessage: v.welcomeMessage, useBusinessHours: v.useBusinessHours, hours: v.hours, version: c.version })); window.SkratUI.toast(t('common.saved'), 'success'); sheet.close(); } catch (err) { if (!applyFieldErrors(f, err)) handleError(err); } }); });
  } });
}
async function connect(code) {
  const c = channels.find((x) => x.code === code);
  if (c.status !== 'ERROR') { const ok = await openDialog({ title: t('channel.connectTitle', { channel: t('channels.' + code) }), body: `<ol class="setup-list">${[1, 2, 3].map((n) => `<li><span class="feed-icon">${n}</span><p class="t-body-md">${esc(t(`channel.steps.${code}.${n}`))}</p></li>`).join('')}</ol>${c.simulated ? `<p class="notice notice-info">${icon('science', 'icon-md')}<span>${esc(t('channel.simulatedNote'))}</span></p>` : ''}`, actions: [{ label: t('common.cancel'), value: false }, { label: t('common.continue'), value: true, className: 'btn-primary' }] }); if (!ok) return; }
  try { const r = await ChannelService.connect(code); if (r.redirectUrl && /^https:\/\//i.test(r.redirectUrl)) { window.location.href = r.redirectUrl; return; } put(r.channel); } catch (e) { handleError(e); }
}
(async () => {
  const boot = await initPrivatePage({ active: 'channels', titleKey: 'shell.nav.channels' }); if (!boot) return; const main = $('main'); main.removeAttribute('aria-busy');
  const build = () => { main.innerHTML = `<div class="page-head"><p class="t-body-md text-muted">${esc(t('channel.intro'))}</p></div><div data-body></div>`; body = $('[data-body]', main); }; build();
  main.addEventListener('click', async (e) => { const b = (k) => { const x = e.target.closest(`[data-${k}]`); return x && x.dataset[k]; }; let code; if ((code = b('config'))) configure(code); else if ((code = b('connect'))) connect(code); else if ((code = b('disconnect'))) { if (await confirmDialog({ title: t('channel.disconnectTitle', { channel: t('channels.' + code) }), message: t('channel.disconnectText'), confirmLabel: t('channel.disconnect'), danger: true })) try { put(await ChannelService.disconnect(code)); } catch (err) { handleError(err); } } });
  await load(); const refresh = async () => { channels = await ChannelService.list(); paint(); }; startLive(boot.shell, { onResync: refresh, on: { 'connect.channel.status_changed': () => refresh().catch(() => {}) } }); onLangChange(() => { build(); paint(); });
})();
