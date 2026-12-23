/**
 * Formatos dependientes del idioma (Intl). Nada de formatos a mano: fechas,
 * monedas, porcentajes y números salen siempre del idioma activo.
 *
 * Dinero: los importes de facturas son cadenas decimales («1234.56») y se
 * pintan con eur(). Los precios de los planes siguen el Money común de
 * skrat.me ({ amountCents, currency }) y se pintan con money().
 */
const LOCALE_TAG = { es: 'es-ES', en: 'en-GB', bg: 'bg-BG' };
export const locale = () => LOCALE_TAG[(window.SkratI18n && window.SkratI18n.getLang()) || 'es'] || 'es-ES';

let defaultCurrency = 'EUR';
export function setDefaultCurrency(c) { if (c) defaultCurrency = c; }

export function num(n, opts) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return new Intl.NumberFormat(locale(), opts).format(n);
}
export function compact(n) { return num(n, { notation: 'compact', maximumFractionDigits: 1 }); }

/** eur('1234.56') → «1.234,56 €». Solo presentación: nunca se calcula con el número resultante. */
export function eur(value, { digits = 2, compactForm = false } = {}) {
  if (value == null || value === '') return '—';
  const o = { style: 'currency', currency: defaultCurrency, useGrouping: 'always', minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, 2) };
  if (compactForm) Object.assign(o, { notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 });
  return new Intl.NumberFormat(locale(), o).format(value);
}
/** Número decimal de la API sin moneda: cantidad, porcentaje, precio unitario. */
export function decimal(value, min = 0, max = 6) {
  return value == null || value === '' ? '' : new Intl.NumberFormat(locale(), { minimumFractionDigits: min, maximumFractionDigits: max }).format(value);
}
/** Igual que decimal(), sin separador de millares: para el valor de un campo editable. */
export function inputDecimal(value, min = 0) {
  return value == null || value === '' ? '' : new Intl.NumberFormat(locale(), { useGrouping: false, minimumFractionDigits: min, maximumFractionDigits: 6 }).format(value);
}
export const percent = (value) => decimal(value) + ' %';

/** money({ amountCents, currency }) o money(cents, currency) */
export function money(value, currency) {
  if (value == null) return '—';
  const cents = typeof value === 'object' ? value.amountCents : value;
  const cur = (typeof value === 'object' && value.currency) || currency || defaultCurrency;
  if (cents == null) return '—';
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(locale(), { style: 'currency', currency: cur, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(cents / 100);
}

/** pct(0.153) → «15,3 %». Recibe una fracción. */
export function pct(fraction, { signed = false, digits = 1 } = {}) {
  if (fraction == null) return '—';
  return new Intl.NumberFormat(locale(), { style: 'percent', maximumFractionDigits: digits, signDisplay: signed ? 'exceptZero' : 'auto' }).format(fraction);
}

function toDate(v) { return v instanceof Date ? v : new Date(v); }
export function date(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '—';
  // 'YYYY-MM-DD' es una fecha local (sin zona): no se desplaza.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00') : toDate(iso);
  return d.toLocaleDateString(locale(), opts);
}
export function dateTime(iso) {
  if (!iso) return '—';
  return toDate(iso).toLocaleString(locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function time(iso) { return iso ? toDate(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : '—'; }
export function monthShort(iso) { return date(iso, { month: 'short' }); }
export function weekday(isoWeekday, style = 'short') { return new Date(2024, 0, isoWeekday).toLocaleDateString(locale(), { weekday: style }); }

/** «hace 3 días», «en 2 horas». */
export function relative(iso) {
  if (!iso) return '—';
  const diff = (toDate(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
  if (abs < 60) return rtf.format(Math.round(diff), 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), 'month');
  return rtf.format(Math.round(diff / (86400 * 365)), 'year');
}
export function daysSince(iso) { return iso ? Math.floor((Date.now() - toDate(iso).getTime()) / 86400000) : null; }

export function initials(name) {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

/** Lista legible: «a, b y c» (o «a, b o c» con type='disjunction') según el idioma. */
export function list(items, type = 'conjunction') {
  try { return new Intl.ListFormat(locale(), { style: 'long', type }).format(items); } catch (e) { return items.join(', '); }
}
