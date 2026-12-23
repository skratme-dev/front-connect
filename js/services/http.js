/**
 * Puerta única de acceso a la API para js/services/*.
 *
 * Ningún componente visual llama a fetch ni conoce rutas: usa un servicio.
 * El transporte es SkratApi.request() (js/api.js): sesión, renovación del
 * token y, en modo mock, el adaptador de js/mocks/ con el mismo contrato.
 *
 * Convenciones del contrato (openapi.yaml):
 * - X-Organization-Id en toda petición privada (organización activa).
 * - Idempotency-Key en los comandos que crean algo, emiten o cobran: el mismo
 *   valor en cada reintento de la misma acción del usuario.
 * - Las actualizaciones llevan `version` (concurrencia optimista): 409
 *   VERSION_CONFLICT si otro usuario ya lo cambió.
 * - /public/** va sin Authorization (auth: false).
 */
import { scope } from '../core/context.js';
import { uuid } from '../core/boot.js';

const api = () => window.SkratApi;

export const enc = encodeURIComponent;
export const newIdempotencyKey = () => uuid();

function orgHeaders(extra) {
  const h = Object.assign({}, extra);
  if (scope.organizationId) h['X-Organization-Id'] = scope.organizationId;
  if (window.SkratI18n) h['Accept-Language'] = window.SkratI18n.getLang();
  return h;
}

/** Petición privada. opts: { body, query, headers, idempotencyKey } */
export function req(method, path, opts = {}) {
  const headers = orgHeaders(opts.headers);
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  return api().request(method, path, { body: opts.body, query: opts.query, headers });
}

/** Petición pública (consumidor final), sin sesión del hostelero. */
export function pub(method, path, opts = {}) {
  const headers = Object.assign({}, opts.headers);
  if (window.SkratI18n) headers['Accept-Language'] = window.SkratI18n.getLang();
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  return api().request(method, path, { body: opts.body, query: opts.query, headers, auth: false });
}

/** Añade el establecimiento activo a una query (si hay uno elegido). */
export function withScope(query = {}) {
  const q = Object.assign({}, query);
  if (q.establishmentId === undefined && scope.establishmentId) q.establishmentId = scope.establishmentId;
  return q;
}
