#!/usr/bin/env node
/**
 * Comprueba los diccionarios: mismas claves y parámetros en es, en y bg,
 * ningún texto vacío y todas las claves que usa el código. Los textos del
 * widget van dentro de widget.js y se comprueban en tests/unit/widget.test.mjs.
 */
import { readFileSync } from 'node:fs';
import { usedKeys } from './i18n-keys.mjs';

const LANGS = ['es', 'en', 'bg'];
const errors = [];
const isPlural = (v) => 'other' in v && Object.keys(v).every((k) => ['zero', 'one', 'two', 'few', 'many', 'other'].includes(k));
const flat = (o, p = '', out = {}) => { for (const [k, v] of Object.entries(o)) { const key = p ? `${p}.${k}` : k; if (v && typeof v === 'object' && !isPlural(v)) flat(v, key, out); else out[key] = v; } return out; };
const read = (f) => flat(JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8')));
const texts = (v) => (typeof v === 'object' ? Object.values(v) : [v]);
const params = (v) => [...new Set(texts(v).flatMap((s) => String(s).match(/\{\w+\}/g) || []))].sort().join();
const dicts = {};
for (const dir of ['locales']) {
  const all = Object.fromEntries(LANGS.map((l) => [l, read(`${dir}/${l}.json`)])); dicts[dir] = all.es;
  const keys = new Set(LANGS.flatMap((l) => Object.keys(all[l])));
  for (const k of keys) for (const l of LANGS) {
    if (!(k in all[l])) { errors.push(`${dir}/${l}: falta ${k}`); continue; }
    if (typeof all[l][k] !== typeof all.es[k]) errors.push(`${dir}/${l}: ${k} no tiene la misma forma que en es`);
    if (texts(all[l][k]).some((s) => !String(s).trim()) && !k.startsWith('units.')) errors.push(`${dir}/${l}: ${k} está vacío`);
    if (params(all[l][k]) !== params(all.es[k])) errors.push(`${dir}/${l}: ${k} no usa los mismos parámetros`);
  }
}
const used = usedKeys(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
for (const [where, dir] of [['admin', 'locales']]) {
  const known = Object.keys(dicts[dir]); const set = new Set(known);
  for (const k of used[where].stat) if (!set.has(k)) errors.push(`${dir}: se usa ${k} y no existe`);
  for (const p of used[where].dyn) if (!known.some((k) => k.startsWith(p))) errors.push(`${dir}: ninguna clave empieza por ${p}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Diccionarios correctos: ${Object.keys(dicts.locales).length} textos en ${LANGS.length} idiomas`);
