/**
 * [SOLO DEMO] Utilidades HTTP del servidor simulado: errores con el mismo
 * ErrorResponse del contrato, paginación, ordenación e idempotencia.
 */
export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message || code);
    this.status = status; this.code = code; this.details = details;
  }
}
export const notFound = () => new HttpError(404, 'NOT_FOUND', 'Recurso no encontrado');
export const forbidden = () => new HttpError(403, 'FORBIDDEN', 'Permisos insuficientes');
export const invalid = (fields) => new HttpError(422, 'VALIDATION_ERROR', 'Datos no válidos', { fields });
export const conflict = (currentVersion) => new HttpError(409, 'VERSION_CONFLICT', 'El registro ha cambiado', { currentVersion });
export const planLimit = (feature, limit) => new HttpError(402, 'PLAN_LIMIT', 'Límite del plan alcanzado', { feature, limit });
export const notInPlan = (feature) => new HttpError(402, 'FEATURE_NOT_IN_PLAN', 'Función no incluida en el plan', { feature });

export function paginate(list, query, maxSize = 100) {
  const size = Math.min(maxSize, Math.max(1, Number(query.size) || 25));
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(0, Number(query.page) || 0), totalPages - 1);
  return { items: list.slice(page * size, page * size + size), page, size, total, totalPages };
}

/** sort='-campo' (desc) o 'campo' (asc); getters opcionales por campo. */
export function sortBy(list, sort, getters = {}) {
  if (!sort) return list;
  const desc = sort.startsWith('-');
  const key = desc ? sort.slice(1) : sort;
  const get = getters[key] || ((x) => x[key]);
  return list.slice().sort((a, b) => {
    const va = get(a); const vb = get(b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    const c = typeof va === 'string' ? va.localeCompare(vb, 'es') : va - vb;
    return desc ? -c : c;
  });
}

/** Misma Idempotency-Key + misma organización = misma respuesta, sin repetir el efecto. */
export function idempotent(db, orgId, headers, fn) {
  const key = headers['Idempotency-Key'];
  if (!key) return fn();
  const k = orgId + ':' + key;
  const hit = db.idem[k];
  if (hit && Date.now() - hit.at < 24 * 3600e3) return JSON.parse(hit.body);
  const body = fn();
  db.idem[k] = { at: Date.now(), body: JSON.stringify(body) };
  return body;
}

export const nowIso = () => new Date().toISOString();
export const newId = (p) => p + '_' + Math.random().toString(36).slice(2, 10);
export const money = (amountCents, currency = 'EUR') => ({ amountCents: Math.round(amountCents || 0), currency });
