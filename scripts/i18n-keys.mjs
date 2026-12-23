// Extrae las claves i18n estáticas y los prefijos dinámicos usados en JS y HTML.
// El widget y su vista previa llevan sus propios textos y no entran aquí.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = ['demo', 'node_modules', 'fonts', 'img', 'favicon', 'locales', 'tests', 'dist', 'scripts', 'docs'];
export function walk(dir, out = []) {
  for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) { if (!SKIP.includes(f)) walk(p, out); } else out.push(p); }
  return out;
}
const isPublic = (f) => /(^|[\\/])widget(-preview)?\.js$/.test(f) && !/js[\\/]pages[\\/]widget\.js$/.test(f);
const isPage = (f) => /\.html$/.test(f) || (!/\.[a-z0-9]+$/i.test(f.split(/[\\/]/).pop()) && /^<!DOCTYPE html>/i.test(readFileSync(f, 'utf8')));
export function usedKeys(root) {
  const files = walk(root).filter((f) => (/\.js$/.test(f) || isPage(f)) && (!/mocks[\\/]/.test(f) || /demo-panel|public-dock/.test(f)));
  const out = { admin: { stat: new Set(), dyn: new Set() }, public: { stat: new Set(), dyn: new Set() } };
  for (const f of files) {
    const { stat, dyn } = out[isPublic(f) ? 'public' : 'admin']; const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of s.matchAll(/\bt(?:Or)?\(\s*'([a-zA-Z0-9_.]+)'\s*([,)])/g)) stat.add(m[1]);
    for (const m of s.matchAll(/\bt(?:Or)?\(\s*'([a-zA-Z0-9_.]+)'\s*\+/g)) dyn.add(m[1]);
    for (const m of s.matchAll(/\bt(?:Or)?\([^()'`]*(?:\([^()]*\))?[^()'`?]*\?\s*'([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)'\s*:\s*'([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)'/g)) { stat.add(m[1]); stat.add(m[2]); }
    for (const m of s.matchAll(/(?:labelKey|titleKey|fallbackKey|emptyKey)\s*[:=]\s*'([a-zA-Z0-9_.]+)'/g)) stat.add(m[1]);
    for (const m of s.matchAll(/data-i18n(?:-html|-title)?="([a-zA-Z0-9_.]+)"/g)) if (!m[1].endsWith('.')) stat.add(m[1]);
    for (const m of s.matchAll(/data-i18n-attr="([^"]+)"/g)) m[1].split('|').forEach((p) => { const k = p.split(':')[1]; if (k && !k.includes('$')) stat.add(k.trim()); });
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { stat: [...v.stat].filter((x) => x.includes('.')).sort(), dyn: [...v.dyn].sort() }]));
}
if (process.argv[1] && process.argv[1].endsWith('i18n-keys.mjs')) console.log(JSON.stringify(usedKeys(process.argv[2] || '.')));
