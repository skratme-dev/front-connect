/**
 * Arranque de una página privada del panel:
 *   1. modo mock (si aplica), 2. i18n, 3. shell, 4. sesión SSO
 *   (SkratUI.initAppShell, el mismo de qr/booking/assist), 5. contexto
 *   de Connect (organización, establecimiento, permisos, plan).
 *
 * onScopeChange: la página vuelve a cargar sus datos al cambiar de
 * establecimiento (sin recargar la página entera).
 */
import { bootDemoIfNeeded, t } from '../../core/boot.js';
import { renderShell } from '../../components/shell.js';
import { renderOrgPicker, renderEstablishmentPicker } from '../../components/scope-picker.js';
import { setContext, onContextChange } from '../../core/context.js';
import { setDefaultCurrency, num } from '../../core/format.js';
import { ContextService } from '../../services/context-service.js';
import { errorView, loadingView } from '../../components/states.js';

const FLASH_KEY = 'skrat_connect_flash';
/** Muestra un aviso en la siguiente página (sobrevive a la redirección). */
export function flashNext(text, type = 'success') { sessionStorage.setItem(FLASH_KEY, JSON.stringify({ text, type })); }

function showFatal(err) {
  const main = document.querySelector('main.app-content');
  main.removeAttribute('aria-busy');
  main.innerHTML = errorView(err);
  const r = main.querySelector('[data-retry]');
  if (r) r.addEventListener('click', () => window.location.reload());
}

export async function initPrivatePage({ active, titleKey, actions, onScopeChange }) {
  await bootDemoIfNeeded({ privatePage: true });
  await window.SkratI18n.ready;
  const shell = renderShell({ active, titleKey, actions });
  const main = document.querySelector('main.app-content'); if (main && !main.querySelector(':scope > :not(noscript)')) main.innerHTML = loadingView(3, 96);
  const user = await window.SkratUI.initAppShell();
  if (!user) {
    // Con sesión pero sin respuesta de /auth/me (sin conexión, servidor caído): no dejamos la página en blanco.
    // Sin sesión, initAppShell ya está redirigiendo al login.
    if (window.SkratApi.getToken()) showFatal({ code: 'NETWORK_ERROR' });
    return null;
  }

  let ctx;
  try {
    ctx = await ContextService.get();
  } catch (err) {
    showFatal(err);
    return null;
  }
  setContext(ctx);
  setDefaultCurrency(ctx.organization.currency);
  renderOrgPicker(shell.slot('org'), ctx);
  renderOrgPicker(shell.slot('org-mobile'), ctx);
  if (['dashboard', 'conversations', 'stats', 'campaigns'].includes(active)) renderEstablishmentPicker(shell.slot('establishment'), ctx); // solo donde filtra o fija el establecimiento
  paintUsage(shell, ctx);
  if (ctx.badges) Object.entries(ctx.badges).forEach(([k, v]) => shell.setBadge(k, v));
  if (onScopeChange) onContextChange(() => onScopeChange());
  document.addEventListener('skrat:langchange', () => paintUsage(shell, ctx));
  // Aviso que dejó la página anterior antes de redirigir (p. ej. «Borrador eliminado»).
  const flash = sessionStorage.getItem(FLASH_KEY);
  if (flash) { sessionStorage.removeItem(FLASH_KEY); try { const f = JSON.parse(flash); window.SkratUI.toast(f.text, f.type || 'success'); } catch (e) { /* ignorar */ } }
  return { shell, user, ctx };
}

/** Conversaciones del mes frente al límite del plan. */
function paintUsage(shell, ctx) {
  const card = shell.slot('usage');
  const u = ctx.usage && ctx.usage['connect.conversations_month.max'];
  const limitE = (ctx.entitlements || []).find((e) => e.featureCode === 'connect.conversations_month.max');
  if (!card || u == null || !limitE) return;
  card.hidden = false;
  const limit = limitE.value;
  card.querySelector('[data-usage-count]').textContent = limit == null ? t('shell.unlimited', { count: num(u) }) : num(u) + ' / ' + num(limit);
  card.querySelector('[data-usage-fill]').style.width = (limit ? Math.min(100, Math.round((u / limit) * 100)) : 100) + '%';
  card.title = t('shell.usageLabel');
}

/** Muestra uno de los bloques de una página: loading | error | content | empty. */
export function showState(map, which) {
  Object.entries(map).forEach(([k, el]) => { if (el) el.hidden = k !== which; });
}
