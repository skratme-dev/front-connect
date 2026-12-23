/** El validador de los tests tiene que fallar cuando toca: si no, el contrato no prueba nada. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from './_schema.mjs';
import { spec } from '../../scripts/openapi/spec.mjs';

const check = (name, v) => validate(spec, { $ref: '#/components/schemas/' + name }, v);
const note = { id: 'n', text: 'x', author: { id: 'u', name: 'U' }, createdAt: '2026-01-01T00:00:00Z' };
test('acepta lo correcto y rechaza lo que falta, lo que sobra y lo que no encaja', () => {
  assert.deepEqual(check('Note', note), []);
  assert.equal(check('Note', (({ text, ...x }) => x)(note)).length, 1); assert.match(check('Note', { ...note, secret: 1 })[0], /sin documentar/); assert.equal(check('Note', { ...note, text: 5 }).length, 1);
  assert.equal(check('StatusInput', { version: 1, status: 'OTRO' }).length, 1); assert.ok(check('Note', { ...note, author: { id: 'u' } }).length);
  assert.ok(check('PublicMessage', { id: 'm', from: 'AGENT', authorName: null, text: 'x', attachments: [], clientMessageId: null, createdAt: note.createdAt, sources: [] }).length, 'una fuente interna no puede llegar al widget');
});
