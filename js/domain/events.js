/**
 * Contrato de eventos SSE de Connect (docs/sse-events.md).
 *
 * El navegador solo RECIBE por SSE; toda orden va por REST. En el cable:
 *   id: <cursor monotónico por organización>
 *   event: <type>
 *   data: <EventEnvelope en JSON>
 */
export const EVENT_TYPES = Object.freeze([
  'connect.conversation.created',
  'connect.conversation.updated',
  'connect.conversation.assigned',
  'connect.conversation.handoff_requested',
  'connect.message.created',
  'connect.message.status_changed',
  'connect.assistant.action_executed',
  'connect.channel.status_changed',
]);
/** Lo que recibe el widget: solo su propia conversación y sin datos internos. */
export const PUBLIC_EVENT_TYPES = Object.freeze(['connect.public.message_created', 'connect.public.conversation_updated']);
/** Eventos de control del stream: no llevan id y no mueven el cursor. */
export const STREAM_EVENTS = Object.freeze({ HEARTBEAT: 'heartbeat', RESYNC: 'stream.resync_required' });
export const EVENT_SCHEMA_VERSION = 1;
