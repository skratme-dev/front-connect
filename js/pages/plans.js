/**
 * app/plans — Plan contratado y funciones incluidas. La contratación es la
 * común de skrat.me: aquí no hay precios, límites ni pagos. Mientras el
 * catálogo comercial no exista, los planes llegan marcados `provisional`.
 */
import { t, esc, icon, $, onLangChange } from '../core/boot.js';
import { initPrivatePage } from './shared/private-page.js';
import { PlanService, SubscriptionService } from '../services/plan-service.js';
import { withStates } from '../components/states.js';
import { confirmDialog } from '../components/dialog.js';
import { featureText, featureLabel } from '../core/plan-features.js';
import { money, date } from '../core/format.js';
import { getContext, can } from '../core/context.js';
import { handleError } from '../core/errors.js';

const qp = new URLSearchParams(location.search); let plans = null; let cycle = qp.get('cycle') === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY'; let busy = false;
const list = (items) => `<ul class="plan-feature-list mt-3">${items.map(([on, x]) => `<li>${icon(on ? 'check' : 'remove', 'icon-sm ' + (on ? 'text-primary' : 'text-muted'))}<span class="${on ? '' : 'text-muted'}">${esc(x)}</span></li>`).join('')}</ul>`;
function build() {
  const main = $('main'); main.removeAttribute('aria-busy'); const { plan, entitlements } = getContext();
  main.innerHTML = `<div class="page-head"><div><h2 class="h-headline-md">${esc(t('plans.heading'))}</h2><p class="t-body-md text-muted">${esc(t('plans.intro'))}</p></div>${can('connect.settings') ? `<button type="button" class="btn btn-secondary btn-sm" id="portal">${icon('receipt_long')}<span>${esc(t('plans.billing'))}</span></button>` : ''}</div>
    ${plan.provisional ? `<div class="notice notice-warning">${icon('science', 'icon-md')}<p class="flex-1">${esc(t('plans.provisional'))}</p></div>` : ''}
    <section class="card card-pad" aria-labelledby="cur-h"><p class="t-label-md text-muted">${esc(t('plans.current'))}</p><h3 class="h-headline-sm" id="cur-h">${esc(plan.name)}</h3>${plan.renewsAt ? `<p class="t-body-sm text-muted">${esc(t('plans.renews', { date: date(plan.renewsAt) }))}</p>` : ''}${list((entitlements || []).filter((e) => typeof e.value === 'boolean').map((e) => [e.value, featureLabel(e)]))}</section>
    <section aria-labelledby="ch-h"><h3 class="t-title-lg" id="ch-h">${esc(t('plans.change'))}</h3><div id="cards" class="pricing-grid mt-3"></div><p class="t-body-sm text-muted mt-3">${esc(t('plans.note'))}</p></section>`;
  const p = $('#portal'); if (p) p.addEventListener('click', async () => { try { const r = await SubscriptionService.portal(); if (r.url) location.href = r.url; else window.SkratUI.toast(t('plans.portalDemo')); } catch (e) { handleError(e); } });
  withStates($('#cards'), () => PlanService.list(), (d) => { plans = d.slice().sort((a, b) => a.sortOrder - b.sortOrder); paint(); }, { rows: 1, height: 280 });
}
function paint() {
  const { plan } = getContext(); const chosen = qp.get('plan');
  $('#cards').innerHTML = plans.map((p) => {
    const price = cycle === 'ANNUAL' ? p.annualPrice : p.monthlyPrice; const cur = p.code === plan.code;
    const cta = cur ? `<button type="button" class="btn btn-secondary btn-block" disabled>${esc(t('plans.currentPlan'))}</button>` : !p.purchasable ? `<a class="btn btn-secondary btn-block" href="https://www.skrat.me/contact" rel="noopener">${esc(t('public.pricing.ctaContact'))}</a>` : can('connect.settings') ? `<button type="button" class="btn btn-primary btn-block" data-plan="${esc(p.code)}">${esc(t('plans.switchTo', { name: p.name }))}</button>` : '';
    return `<article class="plan-card${cur ? ' is-highlighted' : ''}${p.code === chosen ? ' is-chosen' : ''}"><div class="plan-card-head"><h4 class="t-title-md">${esc(p.name)}</h4><div class="plan-price">${price ? `<span class="plan-price-amount">${esc(money(price))}</span><span class="plan-price-period">${esc(t('public.pricing.perMonth'))}</span>` : `<span class="plan-price-custom">${esc(t('public.pricing.undefined'))}</span>`}</div></div>${list((p.entitlements || []).map(featureText).filter(Boolean).map((x) => [true, x]))}${cta}</article>`;
  }).join('');
  $('#cards').querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', async () => {
    if (busy) return; const p = plans.find((x) => x.code === b.dataset.plan); if (!await confirmDialog({ title: t('plans.confirmTitle', { name: p.name }), message: t('plans.confirmText'), confirmLabel: t('common.continue') })) return;
    busy = true; b.disabled = true; try { location.href = (await SubscriptionService.checkout({ planCode: p.code, billingCycle: cycle, product: 'connect' })).url; } catch (e) { handleError(e); busy = false; b.disabled = false; }
  }));
}
const page = await initPrivatePage({ active: 'plans', titleKey: 'shell.nav.plans' });
if (page) { build(); onLangChange(build); }
