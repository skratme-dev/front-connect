/**
 * Comprueba el contrato OpenAPI frente al código:
 *   1. openapi.yaml está al día con spec.mjs y se lee de vuelta idéntico.
 *   2. Las $ref existen, los operationId no se repiten y cada parámetro de
 *      ruta está declarado; las privadas llevan X-Organization-Id.
 *   3. Cada llamada de js/services tiene su operación (propia o de otro
 *      módulo), con el mismo x-service e Idempotency-Key, y al revés.
 *   4. El simulador implementa todas.
 * Las respuestas reales se validan en tests/unit/contract.test.mjs.
 * Uso: node scripts/check-openapi.mjs   (código 1 si algo falla)
 */
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { spec, EXTERNAL } from './openapi/spec.mjs';
import { fromYaml } from './openapi/yaml-read.mjs';
import { buildYaml, YAML_PATH, ROOT } from './build-openapi.mjs';

const problems = []; const fail = (m) => problems.push('[openapi] ' + m);
const expected = buildYaml(); const plain = JSON.parse(JSON.stringify(spec));
if (!fs.existsSync(YAML_PATH) || fs.readFileSync(YAML_PATH, 'utf8').replace(/\r\n/g, '\n') !== expected) fail('openapi.yaml no está al día: ejecuta npm run openapi');
try { if (!isDeepStrictEqual(fromYaml(expected), plain)) fail('el YAML no se lee igual que spec.mjs'); } catch (e) { fail('YAML ilegible: ' + e.message); }

const at = (r) => r.slice(2).split('/').reduce((o, k) => (o ? o[k] : undefined), plain); const used = new Set();
(function walk(n, where) {
  if (!n || typeof n !== 'object') return;
  if (typeof n.$ref === 'string') { used.add(n.$ref); if (!at(n.$ref)) fail(`$ref rota ${n.$ref} en ${where}`); }
  if (n.discriminator) Object.values(n.discriminator.mapping).forEach((r) => { if (!at(r)) fail('discriminador roto ' + r); });
  Object.entries(n).forEach(([k, v]) => walk(v, where + '/' + k));
})(plain, '#');
Object.keys(plain.components.schemas).forEach((n) => { if (!used.has('#/components/schemas/' + n) && n !== 'FeatureCode') fail('esquema sin usar: ' + n); });

const norm = (p) => p.replace(/\$?\{[^}]*\}/g, '{}').split('?')[0]; const ops = new Map(); const seen = new Set();
Object.entries(plain.paths).forEach(([p, item]) => Object.entries(item).forEach(([m, o]) => {
  const id = `${m.toUpperCase()} ${p}`; if (seen.has(o.operationId)) fail('operationId repetido: ' + o.operationId); seen.add(o.operationId);
  const params = o.parameters.map((x) => (x.$ref ? at(x.$ref) : x)); const has = (n) => params.some((x) => x.name === n);
  [...p.matchAll(/\{(\w+)\}/g)].forEach(([, n]) => { if (!has(n)) fail(`${id}: falta el parámetro ${n}`); });
  if (!Object.keys(o.responses).some((c) => /^2/.test(c))) fail(id + ': sin respuesta correcta');
  if ((p.startsWith('/public/') || o['x-sse-events'] !== undefined) === has('X-Organization-Id')) fail(id + ': X-Organization-Id solo va en las privadas');
  if (['put', 'patch'].includes(m) && !o.requestBody) fail(id + ': falta el cuerpo');
  if (!o['x-infrastructure']) ops.set(`${m.toUpperCase()} ${norm(p)}`, { service: o['x-service'], idem: has('Idempotency-Key'), body: !!o.requestBody, own: true, id });
}));
EXTERNAL.filter((e) => e.service).forEach((e) => ops.set(`${e.method} ${norm(e.path)}`, { service: e.service, id: `${e.method} ${e.path}` }));

const called = new Set(); const dir = path.join(ROOT, 'js/services');
fs.readdirSync(dir).filter((f) => !/http\.js$/.test(f)).forEach((f) => {
  let owner = '';
  fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((line, i) => {
    const o = line.match(/export const (\w+) = \{?/) || line.match(/export function (\w+)/); if (o) owner = o[1];
    const c = line.match(/\b(?:req|pub)\('(\w+)', ['`]([^'`]+)['`]/) || (line.match(/beacon\(['`]([^'`]+)['`]/) || []).slice(0, 2).reduce((a, x, k) => (k ? ['', 'POST', x] : a), null); if (!c) return;
    const key = `${c[1]} ${norm(c[2])}`; const op = ops.get(key); const where = `${f}:${i + 1}`; if (!op) return fail(`${where}: ${key} no está en el contrato`);
    called.add(key); const m = line.match(/^\s+(\w+): /); const name = m ? `${owner}.${m[1]}` : owner; if (op.service !== name) fail(`${where}: x-service es ${op.service} y debería ser ${name}`);
    if (op.own && op.idem !== /idempotencyKey/.test(line)) fail(`${where}: Idempotency-Key no coincide en ${op.id}`); if (op.own && op.body !== (/\bbody\b/.test(line) || /beacon\(/.test(line))) fail(`${where}: el cuerpo no coincide en ${op.id}`);
  });
});
ops.forEach((o, k) => { if (!called.has(k)) fail('operación sin servicio: ' + o.id); });

// El widget es otro cliente: sus llamadas se comparan aparte.
const widgetSrc = fs.readFileSync(path.join(ROOT, 'widget.js'), 'utf8'); const clean = (s) => norm(s.replace(/' \+ encodeURIComponent\(\w+\) \+ '/g, '{}').replace(/' \+ encodeURIComponent\(\w+\)/g, '{}').replace(/[?'].*$/, ''));
const asked = new Set([...widgetSrc.matchAll(/(?:call|request)\('(\w+)', '((?:[^']|' \+ encodeURIComponent\(\w+\) \+ ')+(?:' \+ encodeURIComponent\(\w+\))?)/g)].map((m) => `${m[1]} ${clean(m[2])}`)); if (/eventSource\('\/public\/connect\/events\?/.test(widgetSrc)) asked.add('GET /public/connect/events');
const offered = new Map(); Object.entries(plain.paths).forEach(([p, item]) => Object.entries(item).forEach(([m, o]) => { if (o['x-client'] === 'widget') offered.set(`${m.toUpperCase()} ${norm(p)}`, o); }));
asked.forEach((k) => { if (!offered.has(k)) fail('widget.js: ' + k + ' no está en el contrato'); }); offered.forEach((o, k) => { if (!asked.has(k)) fail('widget.js no usa ' + k); });

const mock = new Set(fs.readdirSync(path.join(ROOT, 'js/mocks')).filter((f) => f.endsWith('.js')).flatMap((f) => [...fs.readFileSync(path.join(ROOT, 'js/mocks', f), 'utf8').matchAll(/\broute\('(\w+)', '([^']+)'/g)].map((m) => `${m[1]} ${norm(m[2])}`)));
ops.forEach((o, k) => { if (!mock.has(k)) fail('el simulador no implementa ' + o.id); });

offered.forEach((o, k) => { if (!o['x-sse-events'] && !mock.has(k)) fail('el simulador no implementa ' + k); });

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`OpenAPI correcto: ${seen.size} operaciones, ${EXTERNAL.length} de otros módulos, ${Object.keys(plain.components.schemas).length} esquemas.`);
