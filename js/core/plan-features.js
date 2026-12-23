/**
 * Texto de una línea de límite o función de un plan (página pública de
 * precios y app/plans). Usa public.planFeatures.<featureCode con _>; si el
 * código es nuevo, el featureName que traduce el servidor.
 */
import { t } from './boot.js';
import { num } from './format.js';

/** Devuelve null si la función no está incluida. */
export function featureText(e) {
  const k = 'public.planFeatures.' + e.featureCode.replace(/\./g, '_');
  const known = t(k + '.label') !== k + '.label';
  if (e.valueType === 'BOOLEAN' || typeof e.value === 'boolean') {
    if (!e.value) return null;
    return known ? t(k + '.included') : e.featureName || e.featureCode;
  }
  if (e.value === 0) return null; // no incluido
  if (e.value === null || e.value === undefined) return known ? t(k + '.unlimited') : `${e.featureName || e.featureCode}: ${t('public.planValues.unlimited')}`;
  return known ? t(k + '.limited', { count: num(e.value) }) : `${e.featureName || e.featureCode}: ${num(e.value)}`;
}

/** Nombre corto de la función (cabecera de la tabla de uso). */
export function featureLabel(e) {
  const k = 'public.planFeatures.' + e.featureCode.replace(/\./g, '_') + '.label';
  const v = t(k);
  return v === k ? e.featureName || e.featureCode : v;
}
