/** Utilidades sin DOM global, compartidas por el panel y la página pública. */
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
export const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const shortId = (p = 'b') => p + '_' + Math.random().toString(36).slice(2, 10);

export function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
export function setPath(obj, path, value) {
  const keys = path.split('.'); let o = obj;
  keys.slice(0, -1).forEach((k) => { if (!isObj(o[k]) && !Array.isArray(o[k])) o[k] = {}; o = o[k]; });
  if (value === undefined) delete o[keys[keys.length - 1]]; else o[keys[keys.length - 1]] = value;
  return obj;
}
/** Mezcla profunda sin mutar. Las listas se sustituyen enteras; undefined, null y '' de `over` no pisan. */
export function mergeDefined(base, over) {
  if (!isObj(over)) return clone(base);
  const out = isObj(base) ? clone(base) : {};
  Object.entries(over).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    out[k] = isObj(v) ? mergeDefined(out[k], v) : clone(v);
  });
  return out;
}

/** Solo protocolos seguros. Devuelve '' si la URL no es admisible (javascript:, data:text…). */
export function safeUrl(url, { image = false } = {}) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(u)) return u;
  if (/^(\/(?!\/)|#|\.\.?\/)/.test(u)) return u;
  if (image && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(u)) return u;
  if (!image && /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/i.test(u)) return u;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(u)) return 'https://' + u;
  return '';
}
export function slugify(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}
export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;
