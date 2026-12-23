import test from 'node:test';
import assert from 'node:assert/strict';
import { windowState, composerBlock, mayContact } from '../../js/domain/policy.js';
import { variablesOf, unknownVariables, fill } from '../../js/domain/template.js';
import { checkFile, contentTypeOf } from '../../js/domain/attachments.js';
import { createInboxStore } from '../../js/state/inbox-store.js';

const now = Date.parse('2026-01-15T12:00:00Z'); const wa = (h, x = {}) => ({ channel: 'WHATSAPP', status: 'OPEN', windowExpiresAt: new Date(now + h * 36e5).toISOString(), ...x });
test('ventana de 24 h: solo WhatsApp, y se cierra a su hora', () => {
  assert.equal(windowState(wa(1), now).open, true); assert.equal(windowState(wa(-1), now).open, false); assert.equal(windowState(wa(0), now).open, false); assert.equal(windowState(wa(0, { windowExpiresAt: null }), now).open, false); assert.equal(windowState({ channel: 'WEBCHAT' }, now).applies, false);
});
test('motivo por el que no se puede escribir, por orden de importancia', () => {
  const up = { status: 'CONNECTED' }; assert.equal(composerBlock(wa(1), up, true, now), null); assert.equal(composerBlock(wa(1), up, false, now), 'NO_PERMISSION'); assert.equal(composerBlock(wa(1, { status: 'CLOSED' }), up, true, now), 'CLOSED'); assert.equal(composerBlock(wa(-1), { status: 'ERROR' }, true, now), 'CHANNEL_DOWN'); assert.equal(composerBlock(wa(-1), up, true, now), 'WINDOW_CLOSED');
});
test('lo comercial exige consentimiento expreso; no saberlo no basta', () => {
  assert.equal(mayContact('OPERATIONAL', null), true); assert.equal(mayContact('COMMERCIAL', null), false); assert.equal(mayContact('COMMERCIAL', { status: 'UNKNOWN' }), false); assert.equal(mayContact('COMMERCIAL', { status: 'DENIED' }), false); assert.equal(mayContact('COMMERCIAL', { status: 'GRANTED' }), true);
});
test('plantillas: variables, desconocidas y sustitución literal', () => {
  assert.deepEqual(variablesOf('{{first_name}} {{ link }} {{first_name}}'), ['first_name', 'link']); assert.deepEqual(unknownVariables('{{first_name}} {{iban}}'), ['iban']); assert.equal(fill('Hola {{first_name}}, {{link}}', { first_name: '{{link}} $& <b>' }), 'Hola {{link}} $& <b>, {{link}}');
});
test('archivos: extensión y tipo coinciden, y se respeta el tamaño', () => {
  const f = (name, type, size = 10) => ({ name, type, size }); assert.equal(checkFile('MESSAGE', f('a.pdf', 'application/pdf')), null); assert.equal(checkFile('MESSAGE', f('a.exe', 'application/pdf')), 'FILE_TYPE'); assert.equal(checkFile('MESSAGE', f('a.svg', 'image/svg+xml')), 'FILE_TYPE'); assert.equal(checkFile('MESSAGE', f('a.png', 'image/png', 0)), 'FILE_EMPTY'); assert.equal(checkFile('BRANDING', f('a.png', 'image/png', 3e6)), 'FILE_TOO_LARGE'); assert.equal(contentTypeOf('KNOWLEDGE', f('a.md', '')), 'text/markdown');
});

const c = (id, version, x = {}) => ({ id, version, updatedAt: '2026-01-01T00:00:0' + version, status: 'OPEN', ...x }); const m = (id, x = {}) => ({ id, createdAt: '2026-01-01T00:00:00Z', attempt: 1, deliveryStatus: 'QUEUED', clientMessageId: null, ...x });
test('bandeja: un evento atrasado no pisa lo nuevo', () => { const s = createInboxStore(); s.upsert(c('a', 5)); assert.equal(s.upsert(c('a', 4, { status: 'CLOSED' })), false); s.select('a'); assert.equal(s.selected().status, 'OPEN'); });
test('bandeja: el eco del servidor sustituye al provisional, venga por donde venga', () => { const s = createInboxStore(); s.putMessages('a', [m('tmp', { clientMessageId: 'k' })]); s.putMessages('a', [m('msg_1', { clientMessageId: 'k' })]); s.putMessages('a', [m('msg_1', { clientMessageId: 'k' })]); assert.deepEqual(s.messages('a').map((x) => x.id), ['msg_1']); });
test('bandeja: la entrega no retrocede, salvo en un intento nuevo', () => {
  const s = createInboxStore(); const st = () => s.messages('a')[0].deliveryStatus; s.putMessages('a', [m('1')]); s.setDelivery('a', { messageId: '1', deliveryStatus: 'READ' }); s.setDelivery('a', { messageId: '1', deliveryStatus: 'SENT' }); assert.equal(st(), 'READ'); s.putMessages('a', [m('1', { deliveryStatus: 'DELIVERED' })]); assert.equal(st(), 'READ');
  s.putMessages('a', [m('1', { attempt: 2 })]); assert.equal(st(), 'QUEUED'); s.setDelivery('a', { messageId: '1', deliveryStatus: 'FAILED', attempt: 1 }); assert.equal(st(), 'QUEUED');
});
test('bandeja: el filtro decide quién entra y la seleccionada no desaparece', () => {
  const s = createInboxStore(); const open = (x) => x.status === 'OPEN'; s.setPage({ items: [c('a', 1), c('b', 1)], nextCursor: null }); s.receive(c('z', 1, { status: 'CLOSED' }), open); assert.equal(s.list().length, 2); s.select('a'); s.receive(c('a', 2, { status: 'CLOSED' }), open); s.receive(c('b', 2, { status: 'CLOSED' }), open); assert.deepEqual(s.list().map((x) => x.id), ['a']);
});
