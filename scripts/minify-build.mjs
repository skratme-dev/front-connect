/**
 * Copia el sitio a dist/ con el CSS y el JS minificados (terser y clean-css).
 * Lo ejecuta el workflow antes de `scripts/deploy_gcs.py` con `SOURCE=dist`.
 * Las exclusiones se leen de deploy_gcs.py para no tener dos listas: ni las
 * simulaciones (js/mocks) ni las herramientas llegan a producción.
 */
import fs from 'node:fs';
import path from 'node:path';
import CleanCSS from 'clean-css';
import { minify } from 'terser';

const root = process.cwd(); const dist = path.join(root, 'dist');
const py = fs.readFileSync(path.join(root, 'scripts/deploy_gcs.py'), 'utf8');
const set = (name) => { const m = py.match(new RegExp(`${name} = \\{([\\s\\S]*?)\\n\\}`)); if (!m) throw new Error(`deploy_gcs.py no define ${name}`); return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]); };
const DIRS = new Set(set('EXCLUDED_DIRS')); const ROOT_FILES = new Set(set('EXCLUDED_ROOT_FILES')); const PATHS = set('EXCLUDED_PATHS');
const excluded = (rel) => PATHS.some((p) => rel === p || (p.endsWith('/') && rel.startsWith(p))) || /\.md$/i.test(rel) || (!rel.includes('/') && ROOT_FILES.has(rel.toLowerCase()));
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const abs = path.join(dir, e.name); const rel = path.relative(root, abs).split(path.sep).join('/'); if (e.isDirectory()) { if (!DIRS.has(e.name)) walk(abs, out); } else if (!excluded(rel)) out.push(rel); }
  return out;
}
const CLASSIC = new Set(['js/config.js', 'js/api.js', 'js/i18n.js', 'js/ui.js', 'widget.js']); // el resto son módulos ES
fs.rmSync(dist, { recursive: true, force: true });
const css = new CleanCSS(); let min = 0; let copied = 0; let before = 0; let after = 0;
for (const rel of walk(root)) {
  const src = path.join(root, rel); const dest = path.join(dist, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); const ext = path.extname(rel); let out = null;
  if (ext === '.css') { const r = css.minify(fs.readFileSync(src, 'utf8')); if (r.errors.length) throw new Error(`${rel}: ${r.errors.join('; ')}`); out = r.styles; }
  else if (ext === '.js') { const r = await minify(fs.readFileSync(src, 'utf8'), { module: !CLASSIC.has(rel) }); if (!r.code) throw new Error(`${rel}: terser no ha devuelto código`); out = r.code; }
  else if (ext === '.json') out = JSON.stringify(JSON.parse(fs.readFileSync(src, 'utf8')));
  if (out === null) { fs.copyFileSync(src, dest); copied += 1; } else { fs.writeFileSync(dest, out); min += 1; before += fs.statSync(src).size; after += Buffer.byteLength(out); }
}
console.log(`dist/: ${min} archivos minificados (${Math.round(before / 1024)} → ${Math.round(after / 1024)} KB) y ${copied} copiados`);
