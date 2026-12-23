/**
 * pricing — Planes de Connect (página pública).
 *
 * Todo sale de GET /plans?product=connect: nombres, descripciones,
 * precios, límites y funciones «próximamente». El front no guarda ningún
 * precio; si la API no responde, se muestra el error con «Reintentar» y
 * no se inventa nada. Los límites se describen con textos traducidos por
 * featureCode (public.planFeatures.*); un featureCode desconocido usa el
 * featureName que envía el servidor.
 */
import { bootDemoIfNeeded, t, esc, icon } from '../core/boot.js';
import { money, num } from '../core/format.js';
import { PlanService } from '../services/plan-service.js';
import { featureText } from '../core/plan-features.js';
import { errorView, loadingView } from '../components/states.js';
import { initPublicPage } from './shared/public-page.js';

/** Solo presentación: el plan que se destaca como recomendado. */
const HIGHLIGHT = 'pro';
const CONTACT_URL = 'https://www.skrat.me/contact';

let plans = null;
let error = null;
let billing = 'monthly';
let seq = 0;

await bootDemoIfNeeded({ privatePage: false });
await window.SkratI18n.ready;
initPublicPage();
wirePages();
document.addEventListener('skrat:langchange', load); // el servidor traduce nombres y descripciones
load();

async function load() {
  const my = ++seq;
  const cards = document.getElementById('pricing-cards');
  cards.innerHTML = [0, 1, 2, 3].map(() => '<div class="skeleton plan-skeleton" aria-hidden="true"></div>').join('');
  cards.setAttribute('aria-busy', 'true');
  try {
    const list = await PlanService.list();
    if (my !== seq) return;
    plans = (list || []).slice().sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    error = null;
  } catch (err) {
    if (my !== seq) return;
    console.warn('[connect]', err);
    plans = null; error = err;
  }
  render();
}

function render() {
  const cards = document.getElementById('pricing-cards');
  cards.removeAttribute('aria-busy');
  const compare = document.getElementById('compare-section');
  if (error || !plans || !plans.length) {
    cards.innerHTML = `<div class="pricing-state">${error ? errorView(error) : loadingView(1)}</div>`;
    const r = cards.querySelector('[data-retry]');
    if (r) r.addEventListener('click', load);
    compare.hidden = true;
    return;
  }
  cards.innerHTML = plans.map(cardHtml).join('')
    + (plans.some((p) => p.provisional) ? `<p class="t-label-sm text-muted text-center pricing-demo-note">${esc(t('public.pricing.demoNote'))}</p>` : '');
  cards.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.plan)));
  document.getElementById('plan-compare').innerHTML = compareHtml();
  compare.hidden = false;
  // Sin precios definidos, elegir ciclo no aporta nada.
  document.getElementById('billing-toggle').hidden = !plans.some((p) => p.monthlyPrice && p.annualPrice);
}

// ---------- Tarjetas ----------
const isFree = (p) => p.monthlyPrice && p.monthlyPrice.amountCents === 0;

function priceHtml(p) {
  if (!p.monthlyPrice && !p.annualPrice) {
    return `<div class="plan-price"><span class="plan-price-custom">${esc(t(p.provisional ? 'public.pricing.undefined' : 'public.pricing.custom'))}</span></div>`;
  }
  if (isFree(p)) {
    return `<div class="plan-price"><span class="plan-price-amount">${esc(money(p.monthlyPrice))}</span><span class="plan-price-period">${esc(t('public.pricing.forever'))}</span></div>`;
  }
  const annual = billing === 'annual' && p.annualPrice;
  const shown = annual ? { amountCents: Math.round(p.annualPrice.amountCents / 12), currency: p.annualPrice.currency } : p.monthlyPrice;
  const saving = p.annualPrice && p.monthlyPrice ? 1 - p.annualPrice.amountCents / (p.monthlyPrice.amountCents * 12) : 0;
  const tax = (annual ? p.annualPrice : p.monthlyPrice).taxIncluded;
  return `<div class="plan-price"><span class="plan-price-amount">${esc(money(shown))}</span><span class="plan-price-period">${esc(t('public.pricing.perMonth'))}</span></div>
    ${annual ? `<p class="t-label-sm text-primary plan-price-annual-note">${esc(t('public.pricing.billedAnnually', { price: money(p.annualPrice) }))}${saving > 0.005 ? ' · ' + esc(t('public.pricing.save', { pct: Math.round(saving * 100) })) : ''}</p>` : ''}
    <p class="t-label-sm text-muted plan-tax">${esc(t(tax ? 'public.pricing.taxIncluded' : 'public.pricing.taxExcluded'))}</p>`;
}

function cardHtml(p) {
  const code = String(p.code || '').toLowerCase();
  const highlight = code === HIGHLIGHT;
  const features = (p.entitlements || []).map(featureText).filter(Boolean);
  const soon = p.pendingFeatures || [];
  let cta;
  if (!p.purchasable) cta = `<a class="btn btn-secondary btn-block" href="${esc(CONTACT_URL)}">${esc(t('public.pricing.ctaContact'))}</a>`;
  else cta = `<button type="button" class="btn ${highlight ? 'btn-primary' : 'btn-secondary'} btn-block" data-plan="${esc(code)}">${esc(isFree(p) ? t('public.pricing.ctaFree') : t('public.pricing.ctaChoose', { name: p.name }))}</button>`;
  return `<article class="plan-card${highlight ? ' is-highlighted' : ''}" aria-labelledby="plan-${esc(code)}">
    ${highlight ? `<span class="plan-card-badge">${esc(t('public.pricing.badgePopular'))}</span>` : ''}
    <div class="plan-card-head">
      <h2 class="t-title-md" id="plan-${esc(code)}">${esc(p.name)}</h2>
      ${priceHtml(p)}
      ${p.description ? `<p class="t-body-md text-muted">${esc(p.description)}</p>` : ''}
    </div>
    <ul class="plan-feature-list">${features.map((f) => `<li>${icon('check', 'icon-sm text-primary')}<span>${esc(f)}</span></li>`).join('')}</ul>
    ${soon.length ? `<div class="plan-soon"><span class="t-label-sm text-muted">${esc(t('public.pricing.soon'))}</span><ul class="flex flex-col gap-1">${soon.map((f) => `<li>${icon('schedule', 'icon-sm')}<span>${esc(f)}</span></li>`).join('')}</ul></div>` : ''}
    ${cta}
  </article>`;
}

function choose(code) {
  const UI = window.SkratUI;
  // Con sesión: a Planes dentro de la app, con el plan y el ciclo ya elegidos.
  // Sin sesión: a registrarse; account vuelve a app/dashboard de este módulo.
  if (UI.isAuthenticated()) location.href = 'app/plans?plan=' + encodeURIComponent(code) + '&cycle=' + (billing === 'annual' ? 'ANNUAL' : 'MONTHLY');
  else location.href = UI.accountUrl('register', true);
}

// ---------- Tabla comparativa ----------
function cellHtml(e) {
  if (!e) return `<span class="text-muted" aria-label="${esc(t('public.planValues.no'))}">—</span>`;
  if (e.valueType === 'BOOLEAN' || typeof e.value === 'boolean') {
    return e.value
      ? `${icon('check', 'text-primary')}<span class="sr-only">${esc(t('public.planValues.yes'))}</span>`
      : `<span class="text-muted">—</span><span class="sr-only">${esc(t('public.planValues.no'))}</span>`;
  }
  if (e.value === null || e.value === undefined) return esc(t('public.planValues.unlimited'));
  return esc(num(e.value));
}

function rowLabel(code, sample) {
  const k = 'public.planFeatures.' + code.replace(/\./g, '_') + '.label';
  const v = t(k);
  return v === k ? (sample && sample.featureName) || code : v;
}

function compareHtml() {
  const codes = [];
  plans.forEach((p) => (p.entitlements || []).forEach((e) => { if (!codes.includes(e.featureCode)) codes.push(e.featureCode); }));
  const find = (p, c) => (p.entitlements || []).find((e) => e.featureCode === c);
  return `<table class="compare-table">
    <caption class="sr-only">${esc(t('public.pricing.compare.heading'))}</caption>
    <thead><tr><td></td>${plans.map((p) => `<th scope="col">${esc(p.name)}</th>`).join('')}</tr></thead>
    <tbody>${codes.map((c) => {
      const sample = plans.map((p) => find(p, c)).find(Boolean);
      return `<tr><th scope="row">${esc(rowLabel(c, sample))}</th>${plans.map((p) => `<td>${cellHtml(find(p, c))}</td>`).join('')}</tr>`;
    }).join('')}</tbody>
  </table>`;
}

function wirePages() {
  const buttons = document.querySelectorAll('#billing-toggle [data-billing]');
  buttons.forEach((btn) => btn.addEventListener('click', () => {
    billing = btn.dataset.billing;
    buttons.forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
    if (plans) render();
  }));
}
