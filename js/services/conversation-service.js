/** Bandeja: conversaciones, mensajes, notas, respuestas rápidas y ayuda de la IA. Tags OpenAPI: Conversaciones, Mensajes, Notas. */
import { req, enc, withScope, newIdempotencyKey } from './http.js';

export const ConversationService = {
  /** query: { status, channel, assignee (me|none|id), mode, tag, unread, needsHuman, contactId, q, cursor, size } → { items, nextCursor, counts } */
  list: (query) => req('GET', '/connect/conversations', { query: withScope(query) }),
  get: (id) => req('GET', `/connect/conversations/${enc(id)}`),
  update: (id, body) => req('PATCH', `/connect/conversations/${enc(id)}`, { body }),
  assign: (id, body) => req('POST', `/connect/conversations/${enc(id)}/assignment`, { body }),
  setStatus: (id, body) => req('POST', `/connect/conversations/${enc(id)}/status`, { body }),
  markRead: (id, body) => req('POST', `/connect/conversations/${enc(id)}/read`, { body }),
  summarize: (id) => req('POST', `/connect/conversations/${enc(id)}/summary`),
  suggest: (id) => req('POST', `/connect/conversations/${enc(id)}/suggestions`),
  /** Decide sobre una acción sensible que la IA dejó pendiente. */
  decideAction: (id, actionId, body) => req('POST', `/connect/conversations/${enc(id)}/actions/${enc(actionId)}/decision`, { body }),
};
export const MessageService = {
  /** Del más antiguo al más reciente. `before` pagina hacia atrás. */
  list: (id, query) => req('GET', `/connect/conversations/${enc(id)}/messages`, { query }),
  send: (id, body, key = newIdempotencyKey()) => req('POST', `/connect/conversations/${enc(id)}/messages`, { body, idempotencyKey: key }),
  retry: (id, messageId, key = newIdempotencyKey()) => req('POST', `/connect/conversations/${enc(id)}/messages/${enc(messageId)}/retry`, { idempotencyKey: key }),
};
export const NoteService = {
  list: (id) => req('GET', `/connect/conversations/${enc(id)}/notes`),
  create: (id, body, key = newIdempotencyKey()) => req('POST', `/connect/conversations/${enc(id)}/notes`, { body, idempotencyKey: key }),
  remove: (id, noteId) => req('DELETE', `/connect/conversations/${enc(id)}/notes/${enc(noteId)}`),
};
export const QuickReplyService = {
  list: () => req('GET', '/connect/quick-replies'),
  create: (body, key = newIdempotencyKey()) => req('POST', '/connect/quick-replies', { body, idempotencyKey: key }),
  update: (id, body) => req('PUT', `/connect/quick-replies/${enc(id)}`, { body }),
  remove: (id) => req('DELETE', `/connect/quick-replies/${enc(id)}`),
};
