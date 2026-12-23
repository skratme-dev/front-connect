/**
 * Estados de una vista: carga, error, vacío, sin permisos y límite del plan.
 * Todas las pantallas usan estos mismos bloques para que se comporten igual.
 */
import { esc, t, icon } from '../core/boot.js';

export function loadingView(rows = 3, height = 72) {
  return `<div class="state-loading" aria-busy="true" aria-live="polite"><span class="visually-hidden">${esc(t('common.loading'))}</span>${`<div class="skeleton" style="height:${height}px"></div>`.repeat(rows)}</div>`;
}

/** Error de la API: elige texto según el estado (403, PLAN_LIMIT, red...). */
export function errorView(err, { retry = true } = {}) {
  const code = err && (err.code || (err.status === 403 ? 'FORBIDDEN' : err.status === 0 ? 'NETWORK_ERROR' : null));
  if (code === 'FORBIDDEN') return emptyView({ iconName: 'lock', title: t('states.forbiddenTitle'), text: t('states.forbidden'), tone: 'error' });
  if (code === 'PLAN_LIMIT' || code === 'FEATURE_NOT_IN_PLAN') {
    return emptyView({ iconName: 'workspace_premium', title: t('states.planTitle'), text: t('errors.' + code, (err && err.details) || {}), action: `<a class="btn btn-primary" href="plans">${icon('workspace_premium')}<span>${esc(t('states.seePlans'))}</span></a>` });
  }
  const msg = code === 'NETWORK_ERROR' ? t('errors.NETWORK_ERROR') : t('states.loadError');
  return `<section class="empty-state card is-error" role="alert">
    <div class="empty-icon">${icon('error', 'icon-xl')}</div>
    <p class="t-body-md text-muted">${esc(msg)}</p>
    ${retry ? `<button type="button" class="btn btn-secondary" data-retry>${icon('refresh')}<span>${esc(t('common.retry'))}</span></button>` : ''}
  </section>`;
}

export function emptyView({ iconName = 'inbox', title, text, action = '', tone = '' }) {
  return `<section class="empty-state card${tone === 'error' ? ' is-error' : ''}">
    <div class="empty-icon">${icon(iconName, 'icon-xl')}</div>
    ${title ? `<h3 class="t-title-md">${esc(title)}</h3>` : ''}
    ${text ? `<p class="t-body-md text-muted">${esc(text)}</p>` : ''}
    ${action}
  </section>`;
}

/**
 * Carga asíncrona con estados: pinta carga, ejecuta loader y llama a
 * render(data). Si falla, pinta el error con «Reintentar».
 */
export async function withStates(container, loader, render, { rows, height } = {}) {
  container.innerHTML = loadingView(rows, height);
  try {
    const data = await loader();
    render(data);
    return data;
  } catch (err) {
    console.warn('[connect]', err);
    if (err && err.status === 401) { (await import('../core/errors.js')).handleError(err); return null; }
    container.innerHTML = errorView(err);
    const btn = container.querySelector('[data-retry]');
    if (btn) btn.addEventListener('click', () => withStates(container, loader, render, { rows, height }));
    return null;
  }
}

/** Aviso no invasivo de límite del plan (uso cercano o alcanzado). */
export function limitBanner({ used, limit, labelKey }) {
  if (limit == null || used == null) return '';
  const ratio = used / limit;
  if (ratio < 0.8) return '';
  const reached = used >= limit;
  return `<div class="notice ${reached ? 'notice-error' : 'notice-warning'}" role="status">
    ${icon(reached ? 'block' : 'warning', 'icon-md')}
    <p class="t-body-md flex-1">${esc(t(reached ? 'states.limitReached' : 'states.limitNear', { used, limit, what: t(labelKey) }))}</p>
    <a class="btn btn-secondary btn-sm" href="plans">${esc(t('states.seePlans'))}</a>
  </div>`;
}
