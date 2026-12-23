/**
 * Utilidades de arranque comunes a todas las páginas (ES Modules).
 *
 * - Modo demo: carga js/mocks/ con import() dinámico, SOLO si
 *   SKRAT_API_MODE === 'mock' (localhost). En producción no se descarga.
 * - Atajos de DOM y traducción usados por páginas y componentes.
 */
import { svgIcon } from '../shared/svg-icons.js';
export async function bootDemoIfNeeded({ privatePage }) {
  if (window.SKRAT_API_MODE !== 'mock') return;
  const m = await import('../mocks/demo-bootstrap.js');
  await m.installDemo({ privatePage });
}

/** Traducción: siempre desde el diccionario activo (locales/{lang}.json). */
export function t(k, v) {
  const r = look(k, v);
  if (r === k && window.SKRAT_API_MODE === 'mock') console.warn('[i18n] falta ' + k);
  return r;
}
function look(k, v) {
  const I = window.SkratI18n;
  if (!I) return k;
  // Plurales: en el JSON una clave puede ser { "one": "…", "other": "…" }; la
  // forma se elige con Intl.PluralRules sobre v.count (admite ya formateado).
  const dict = I.getDict && I.getDict();
  const raw = dict ? k.split('.').reduce((a, p) => (a && a[p] !== undefined ? a[p] : undefined), dict) : undefined;
  if (raw && typeof raw === 'object' && raw.other !== undefined) {
    const n = v && v.count != null ? Number(String(v.count).replace(/[^\d-]/g, '')) : 0;
    let form = 'other';
    try { form = new Intl.PluralRules(I.getLang()).select(n); } catch (e) { /* other */ }
    let s = raw[form] !== undefined ? raw[form] : raw.other;
    if (v) Object.keys(v).forEach((x) => { s = s.split('{' + x + '}').join(v[x]); });
    return s;
  }
  return I.t(k, v);
}
/** Traducción con respaldo: si la clave no existe, devuelve fallback. */
export const tOr = (k, fallback, v) => { const r = look(k, v); return r === k ? fallback : r; };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
/** Escape HTML: TODO dato que venga de la API pasa por aquí antes de ir a innerHTML. */
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Iconos: los «s-…» son SVG propios (js/shared/svg-icons.js); el resto, la fuente común de skrat.me. */
export const icon = (name, cls = 'icon-sm') => (name.startsWith('s-') ? svgIcon(name, cls) : `<span class="material-symbols-outlined ${cls}" aria-hidden="true">${name}</span>`);

export function debounce(fn, ms = 250) {
  let h;
  return (...args) => { clearTimeout(h); h = setTimeout(() => fn(...args), ms); };
}

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Repinta cuando cambia el idioma (los textos generados en JS no llevan data-i18n). */
export function onLangChange(fn) {
  document.addEventListener('skrat:langchange', () => fn());
}
