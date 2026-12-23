/**
 * Tratamiento común de errores HTTP (ErrorResponse del contrato).
 *
 * - 401: sesión caducada → aviso y vuelta a iniciar sesión (account).
 * - 403 FORBIDDEN: falta de permisos.
 * - 402/409 PLAN_LIMIT: límite del plan, con enlace a planes.
 * - 409 VERSION_CONFLICT: alguien cambió el registro mientras se editaba.
 * - 422 VALIDATION_ERROR: los detalles se pintan en el formulario.
 * - NETWORK_ERROR: sin conexión con el servidor.
 */
import { t, esc } from './boot.js';
import { date } from './format.js';

export const ErrorCodes = Object.freeze(Object.fromEntries([
  'NETWORK_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'VALIDATION_ERROR', 'PLAN_LIMIT', 'FEATURE_NOT_IN_PLAN', 'VERSION_CONFLICT',
  'RATE_LIMITED', 'INTERNAL', 'UNAVAILABLE', 'INVALID_TRANSITION', 'IDEMPOTENCY_CONFLICT', 'SAME_PLAN', 'STORAGE_FULL', 'FILE_TOO_LARGE', 'FILE_TYPE', 'FILE_EMPTY', 'UPLOAD_FAILED',
  'WINDOW_CLOSED', 'CONSENT_REQUIRED', 'CHANNEL_NOT_CONNECTED', 'CHANNEL_NOT_AVAILABLE', 'CONVERSATION_CLOSED', 'IDENTITY_NOT_VERIFIED', 'NOTHING_TO_SUMMARIZE', 'NOTHING_TO_RETRY', 'NO_RECIPIENTS', 'MODULE_REQUIRED', 'TEMPLATE_IN_USE',
].map((c) => [c, c])));

let sessionNoticeShown = false;
function sessionExpired() {
  if (sessionNoticeShown) return;
  sessionNoticeShown = true;
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="sess-title">
    <h2 class="h-headline-sm" id="sess-title">${esc(t('errors.sessionExpiredTitle'))}</h2>
    <p class="t-body-md text-muted">${esc(t('errors.sessionExpired'))}</p>
    <div class="dlg-actions"><a class="btn btn-primary" href="${esc(window.SkratUI.accountUrl('login', true))}">${esc(t('errors.signInAgain'))}</a></div>
  </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector('a').focus();
}

/** Mensaje traducido para un error de la API. */
export function errorMessage(err, fallbackKey = 'errors.generic') {
  if (!err) return t(fallbackKey);
  const code = err.code || (err.status === 403 ? 'FORBIDDEN' : err.status === 404 ? 'NOT_FOUND' : err.status === 0 ? 'NETWORK_ERROR' : null);
  const key = code ? 'errors.' + code : null;
  const msg = key ? t(key, err.details || {}) : null;
  return msg && msg !== key ? msg : t(fallbackKey);
}

/** Notifica un error de forma visible. Devuelve el código, por si la página quiere reaccionar. */
export function handleError(err, fallbackKey) {
  console.warn('[connect]', err);
  if (err && err.status === 401) { sessionExpired(); return 'UNAUTHORIZED'; }
  window.SkratUI.toast(errorMessage(err, fallbackKey), 'error');
  return err && err.code;
}

/** Los importes y fechas de los parámetros llegan en crudo: se muestran con el formato del idioma. */
export function readable(params) {
  const v = { ...(params || {}) };
  if (v.date) v.date = date(v.date);
  return v;
}

/** Pinta los errores de validación (details.fields = [{ field, code }]) en un formulario. */
export function applyFieldErrors(form, err) {
  form.querySelectorAll('.field.has-error').forEach((f) => f.classList.remove('has-error'));
  const fields = (err && err.details && err.details.fields) || [];
  fields.forEach(({ field, code, min, max, params }) => {
    const input = form.querySelector(`[name="${CSS.escape(field)}"]`);
    const wrap = input && input.closest('.field');
    if (!wrap) return;
    wrap.classList.add('has-error');
    let msg = wrap.querySelector('.field-error');
    if (!msg) { msg = document.createElement('p'); msg.className = 'field-error'; wrap.appendChild(msg); }
    msg.textContent = t('validation.' + code, { min, max, ...readable(params) });
    input.setAttribute('aria-invalid', 'true');
  });
  const first = form.querySelector('.field.has-error input, .field.has-error select, .field.has-error textarea');
  if (first) first.focus();
  return fields.length > 0;
}
