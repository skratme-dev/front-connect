/**
 * Comprobación completa antes de publicar: sintaxis de todos los módulos,
 * imports que existen, widget sin dependencias del panel, textos,
 * iconos y contrato OpenAPI.
 * Uso: npm run check   (código 1 si algo falla)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const problems = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
const files = [...walk(path.join(ROOT, 'js')), ...walk(path.join(ROOT, 'scripts')), path.join(ROOT, 'widget.js')].filter((f) => /\.m?js$/.test(f));
const node = (args, stdin = '') => new Promise((ok) => { const p = spawn(process.execPath, args, { cwd: ROOT }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => ok({ code, out: out.trim() })); p.stdin.end(stdin); });

const imports = new Map();
files.forEach((f) => {
  const code = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); const add = (re) => [...code.matchAll(re)].map((m) => m[1]).filter((s) => s.startsWith('.')).map((s) => path.resolve(path.dirname(f), s.split('?')[0]));
  const fixed = add(/^\s*(?:import|export)\b[^'"\n;]*?['"]([^'"]+)['"]/gm); const lazy = add(/\bimport\(\s*['"]([^'"]+)['"]/g);
  [...fixed, ...lazy].forEach((t) => { if (!fs.existsSync(t)) problems.push(`${rel(f)}: no existe ${rel(t)}`); }); imports.set(f, fixed);
});
// El widget se incrusta en webs ajenas: un solo archivo, sin módulos ni recursos del panel, y ligero.
const widget = fs.readFileSync(path.join(ROOT, 'widget.js'), 'utf8'); const kb = Buffer.byteLength(widget) / 1024;
if (/^\s*import\b|\bimport\s*\(/m.test(widget)) problems.push('widget.js no puede importar otros archivos');
if (/skrat_(access_)?token|X-Organization-Id/i.test(widget)) problems.push('widget.js usa datos de la sesión de administración');
if (kb > 40) problems.push(`widget.js pesa ${Math.round(kb)} KB sin minificar (máximo 40)`);
// Las simulaciones no llegan a producción: solo las carga el arranque de demo, y de forma dinámica.
imports.forEach((list, f) => { if (!/^js\/mocks\//.test(rel(f))) list.filter((x) => /^js\/mocks\//.test(rel(x))).forEach((x) => problems.push(`${rel(f)} importa ${rel(x)} de forma fija`)); });

const syntax = node(['--experimental-vm-modules', '--no-warnings', 'scripts/_syntax.mjs'], JSON.stringify(files)).then((r) => { if (r.code) problems.push(r.out); });
const checks = ['check-locales', 'check-icons', 'check-openapi'].map(async (n) => { const r = await node([`scripts/${n}.mjs`]); if (r.code) problems.push(r.out); else console.log(r.out); });
await Promise.all([syntax, ...checks]);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`Correcto: ${files.length} archivos y widget de ${Math.round(kb)} KB sin dependencias.`);
