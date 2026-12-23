/** Tiempo real de una página del panel: indicador de conexión, contador de pendientes y suscripciones. */
import { debounce } from '../core/boot.js';
import { RealtimeChannel } from '../services/realtime-service.js';
import { ContextService } from '../services/context-service.js';
import { mountConnection } from './bits.js';

export function startLive(shell, { onResync = async () => {}, on = {} } = {}) {
  const channel = new RealtimeChannel({ onResync }); mountConnection(shell.slot('connection'), channel);
  const badge = debounce(async () => { try { shell.setBadge('conversations', (await ContextService.get()).badges.conversations); } catch (e) { /* se corrige con el siguiente evento */ } }, 1500);
  ['connect.conversation.created', 'connect.conversation.updated', 'connect.conversation.handoff_requested'].forEach((x) => channel.on(x, badge));
  Object.entries(on).forEach(([types, fn]) => types.split(' ').forEach((x) => channel.on(x, fn)));
  return channel.start();
}
