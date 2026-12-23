/** Chat web: aspecto, textos y comportamiento, con vista previa real y fragmento de instalación. */
import { t, $, esc, icon, debounce, onLangChange } from '../core/boot.js';
import { can } from '../core/context.js';
import { handleError, applyFieldErrors } from '../core/errors.js';
import { initPrivatePage } from './shared/private-page.js';
import { WidgetService, ChannelService } from '../services/channel-service.js';
import { AssistantService } from '../services/assistant-service.js';
import { withStates } from '../components/states.js';
import { F, readForm, wireForm, saveBar } from '../components/form.js';
import { LANGUAGES } from '../domain/connect.js';

let w; let channel; let assistant; const view = { device: 'desktop', open: true, lang: null };
const card = (key, body) => `<section class="card card-pad stack"><div><h2 class="t-title-lg">${esc(t(`widget.${key}.title`))}</h2></div>${body}</section>`;
/** Contraste WCAG entre los dos colores elegidos. */
function contrast(a, b) { const lum = (hex) => { const [r, g, bl] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; }; const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); }
export const snippet = (key) => `<script src="${window.SKRAT_CONNECT_WIDGET_URL}" data-widget-key="${key}" async></script>`;

function form(ro) {
  const o = { disabled: ro };
  return `<form class="stack" id="wg" novalidate>
    ${card('look', `<div class="form-grid">${F.text(w, 'title', t('widget.name'), { ...o, max: 40, required: true })}${F.select(w, 'position', t('widget.position'), ['RIGHT', 'LEFT'].map((p) => [p, t('widget.positions.' + p)]), o)}${F.color(w, 'primaryColor', t('widget.primary'), o)}${F.color(w, 'textColor', t('widget.textColor'), o)}${F.text(w, 'logoUrl', t('widget.logo'), { ...o, type: 'url', max: 300, placeholder: 'https://' })}${F.text(w, 'avatarUrl', t('assistant.avatar'), { ...o, type: 'url', max: 300, placeholder: 'https://' })}</div><p class="notice notice-warning" data-contrast hidden>${icon('warning', 'icon-md')}<span>${esc(t('widget.contrast'))}</span></p>`)}
    ${card('texts', `${LANGUAGES.map((l) => F.text(w, 'greeting.' + l, t('widget.greeting', { language: t('languages.' + l) }), { ...o, max: 160 })).join('')}${F.select(w, 'defaultLanguage', t('widget.defaultLanguage'), LANGUAGES.map((l) => [l, t('languages.' + l)]), o)}${F.lines(w, 'suggestedQuestions', t('widget.questions'), { ...o, rows: 4, hint: t('widget.questionsHint') })}`)}
    ${card('behaviour', `${F.checks(w, 'quickActions', t('widget.quickActions'), ['BOOK', 'MENU', 'HUMAN'].map((a) => [a, t('widget.actions.' + a)]), o)}<div class="form-grid">${F.text(w, 'actionUrls.BOOK', t('widget.bookUrl'), { ...o, type: 'url', max: 300, placeholder: 'https://' })}${F.text(w, 'actionUrls.MENU', t('widget.menuUrl'), { ...o, type: 'url', max: 300, placeholder: 'https://' })}</div>${F.toggle(w, 'showHours', t('widget.showHours'), o)}${F.toggle(w, 'allowHandoff', t('widget.allowHandoff'), o)}${F.text(w, 'privacyUrl', t('widget.privacyUrl'), { ...o, type: 'url', max: 300, placeholder: 'https://' })}`)}
    ${card('install', `<p class="t-body-md text-muted">${esc(t('widget.installText'))}</p><pre class="code-block" tabindex="0">${esc(snippet(w.widgetKey))}</pre><div class="row"><button type="button" class="btn btn-secondary btn-sm" data-copy>${icon('content_copy')}<span>${esc(t('common.copy'))}</span></button></div><p class="t-body-sm text-muted">${esc(t('widget.keyPublic'))}</p>${F.lines(w, 'allowedDomains', t('widget.domains'), { ...o, hint: t('widget.domainsHint') })}<p class="t-body-sm text-muted">${esc(t('widget.pagesHint'))}</p>`)}</form>`;
}
function send() {
  const f = $('#wg'); const frame = $('#wg-frame'); if (!frame || !frame.contentWindow) return; const c = readForm(f, w); $('[data-contrast]').hidden = contrast(c.primaryColor, c.textColor) >= 4.5;
  frame.contentWindow.postMessage({ type: 'skrat-widget-config', lang: view.lang || c.defaultLanguage, open: view.open, config: { ...c, assistantName: assistant.name, discloseAi: assistant.discloseAi, aiActive: (channel.aiMode || assistant.defaultMode) === 'AUTO', availability: { teamOnline: true, today: [{ from: '13:00', to: '23:30' }] } } }, window.location.origin);
}
(async () => {
  const boot = await initPrivatePage({ active: 'channels', titleKey: 'widget.pageTitle' }); if (!boot) return; const main = $('main'); main.removeAttribute('aria-busy'); const ro = !can('connect.channels'); const later = debounce(send, 200);
  window.addEventListener('message', (e) => { if (e.origin === window.location.origin && e.data && e.data.type === 'skrat-widget-ready') send(); });
  const render = () => {
    const tool = (attr, items, cur) => `<div class="segmented" role="group">${items.map(([v, x]) => `<button type="button" ${attr}="${v}" class="${v === cur ? 'active' : ''}" aria-pressed="${v === cur}">${x}</button>`).join('')}</div>`;
    main.innerHTML = `<div class="row between"><a class="link" href="channels">← ${esc(t('shell.nav.channels'))}</a></div>${channel.status === 'CONNECTED' ? '' : `<p class="notice notice-warning">${icon('warning', 'icon-md')}<span class="grow">${esc(t('widget.notConnected'))}</span><a class="btn btn-secondary btn-sm" href="channels">${esc(t('channel.connect'))}</a></p>`}<div class="two-col"><div class="stack" data-form>${form(ro)}</div><aside class="card card-pad stack-sm sticky"><h2 class="t-title-lg">${esc(t('widget.preview'))}</h2><div class="row between">${tool('data-device', [['desktop', icon('desktop_windows') + `<span class="visually-hidden">${esc(t('widget.desktop'))}</span>`], ['mobile', icon('smartphone') + `<span class="visually-hidden">${esc(t('widget.mobile'))}</span>`]], view.device)}${tool('data-lang', LANGUAGES.map((l) => [l, l.toUpperCase()]), view.lang || w.defaultLanguage)}</div><div class="wg-stage is-${view.device}"><iframe id="wg-frame" src="widget-preview" title="${esc(t('widget.preview'))}"></iframe></div><p class="t-body-sm text-muted">${esc(t('widget.previewHint'))}</p></aside></div>`;
    const f = $('#wg'); const host = $('[data-form]'); const bar = ro ? null : saveBar(host, async () => { try { w = await WidgetService.save(readForm(f, w)); window.SkratUI.toast(t('common.saved'), 'success'); return true; } catch (e) { if (!applyFieldErrors(f, e)) handleError(e); return false; } });
    wireForm(f, () => { if (bar) bar.touch(); later(); }); host.addEventListener('form:discard', render);
    main.querySelectorAll('[data-device]').forEach((b) => b.addEventListener('click', () => { view.device = b.dataset.device; $('.wg-stage').className = 'wg-stage is-' + view.device; main.querySelectorAll('[data-device]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)); }); send(); }));
    main.querySelectorAll('aside [data-lang]').forEach((b) => b.addEventListener('click', () => { view.lang = b.dataset.lang; main.querySelectorAll('aside [data-lang]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)); }); send(); }));
    $('[data-copy]').addEventListener('click', async (e) => { const btn = e.currentTarget; if (await window.SkratUI.copyText(snippet(w.widgetKey))) window.SkratUI.copyFeedback(btn, t('common.copied')); });
  };
  await withStates(main, () => Promise.all([WidgetService.get(), ChannelService.list(), AssistantService.get()]), (r) => { w = r[0]; channel = r[1].find((c) => c.code === 'WEBCHAT'); [, , assistant] = r; render(); }, { rows: 3, height: 180 });
  onLangChange(() => { if ($('#wg')) w = readForm($('#wg'), w); if (w) render(); });
})();
