/**
 * Contexto de trabajo: organización, establecimiento activo,
 * permisos, plan, entitlements, uso y módulos contratados.
 *
 * Procede SIEMPRE de GET /connect/context (ContextService). Aquí solo se
 * guarda en memoria y se recuerda, en sessionStorage, qué organización y
 * establecimiento eligió el usuario (preferencia de interfaz, no datos de
 * negocio). Los permisos y límites se usan solo para adaptar la interfaz:
 * quien decide es siempre el backend (403 / PLAN_LIMIT).
 */
const KEY = 'skrat_connect_scope';
const listeners = new Set();
let ctx = null;

function readScope() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
}
function writeScope(scope) {
  try { sessionStorage.setItem(KEY, JSON.stringify(scope)); } catch (e) { /* no disponible */ }
}

export const scope = {
  /** Organización elegida (cabecera X-Organization-Id). */
  get organizationId() { return readScope().organizationId || null; },
  /** Establecimiento elegido; null = todos. */
  get establishmentId() { return readScope().establishmentId || null; },
  setOrganization(id) { writeScope({ organizationId: id, establishmentId: null }); },
  setEstablishment(id) { writeScope({ ...readScope(), establishmentId: id || null }); listeners.forEach((fn) => fn(ctx)); },
};

export function setContext(next) {
  ctx = next;
  const s = readScope();
  if (next && next.organization && s.organizationId !== next.organization.id) {
    writeScope({ organizationId: next.organization.id, establishmentId: null });
  } else if (next && s.establishmentId && !next.establishments.some((e) => e.id === s.establishmentId)) {
    writeScope({ ...s, establishmentId: null });
  }
  listeners.forEach((fn) => fn(ctx));
}
export const getContext = () => ctx;
export function onContextChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** ¿Tiene el usuario este permiso? (solo para mostrar/ocultar acciones). */
export function can(permission) {
  return !!(ctx && ctx.user && Array.isArray(ctx.user.permissions) && ctx.user.permissions.includes(permission));
}
/** Valor de un entitlement (null = ilimitado). */
export function entitlement(code) {
  const e = ctx && ctx.entitlements && ctx.entitlements.find((x) => x.featureCode === code);
  return e ? e.value : undefined;
}
export function hasFeature(code) { return entitlement(code) === true || (typeof entitlement(code) === 'number' && entitlement(code) > 0) || entitlement(code) === null; }
export function usage(code) { return ctx && ctx.usage ? ctx.usage[code] : undefined; }
export function moduleActive(code) { return !!(ctx && ctx.modules && ctx.modules[code] && ctx.modules[code].active); }
/** Establecimiento propuesto en un formulario: el del registro, el elegido arriba o el primero. null si la organización no tiene ninguno. */
export function defaultEstablishmentId(preferred) {
  if (preferred) return preferred;
  if (scope.establishmentId) return scope.establishmentId;
  return ctx && ctx.establishments && ctx.establishments.length ? ctx.establishments[0].id : null;
}
export const hasEstablishments = () => !!(ctx && ctx.establishments && ctx.establishments.length);
export function establishmentName(id) {
  const e = ctx && (ctx.establishments || []).find((x) => x.id === id);
  return e ? e.name : '—';
}
