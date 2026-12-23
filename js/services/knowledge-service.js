/** Fuentes de la base de conocimiento. El troceado, el índice y la búsqueda son del backend. */
import { req, enc, newIdempotencyKey } from './http.js';

export const KnowledgeService = {
  list: (query) => req('GET', '/connect/knowledge-sources', { query }),
  create: (body, key = newIdempotencyKey()) => req('POST', '/connect/knowledge-sources', { body, idempotencyKey: key }),
  update: (id, body) => req('PUT', `/connect/knowledge-sources/${enc(id)}`, { body }),
  remove: (id) => req('DELETE', `/connect/knowledge-sources/${enc(id)}`),
  reprocess: (id, key = newIdempotencyKey()) => req('POST', `/connect/knowledge-sources/${enc(id)}/reprocess`, { idempotencyKey: key }),
};
