import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../../widget.js', import.meta.url), 'utf8');
const code = src.replace(/^ \*.*$/gm, '');
const literal = src.slice(src.indexOf('var TEXT = ') + 11, src.indexOf('};', src.indexOf('var TEXT = ')) + 1); const TEXT = new Function('return ' + literal)();

test('mismos textos y variables en los tres idiomas', () => {
  assert.deepEqual(Object.keys(TEXT), ['es', 'en', 'bg']); const keys = Object.keys(TEXT.es).sort(); const vars = (s) => (s.match(/\{\w+\}/g) || []).sort();
  for (const l of ['en', 'bg']) { assert.deepEqual(Object.keys(TEXT[l]).sort(), keys, l); keys.forEach((k) => { assert.ok(TEXT[l][k].trim(), `${l}.${k}`); assert.deepEqual(vars(TEXT[l][k]), vars(TEXT.es[k]), `${l}.${k}`); }); }
  keys.forEach((k) => assert.match(TEXT.bg[k], /[а-я]/i, 'bg.' + k)); [...src.matchAll(/\bT\.(\w+)/g)].forEach(([, k]) => assert.ok(k in TEXT.es, 'texto sin definir: ' + k));
});
test('no toca nada del panel', () => { assert.doesNotMatch(code, /X-Organization-Id|Authorization|skrat_token|'\/connect\//); assert.doesNotMatch(src, /\beval\(|document\.write|^import /m); assert.match(src, /credentials: 'omit'/); assert.match(src, /attachShadow/); });
