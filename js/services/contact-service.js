/**
 * Contacto de una conversación. La ficha maestra es de CRM; Connect guarda
 * la identidad del canal y su vínculo, que siempre es explícito o verificado.
 */
import { req, enc, newIdempotencyKey } from './http.js';

export const ContactService = {
  get: (id) => req('GET', `/connect/contacts/${enc(id)}`),
  update: (id, body) => req('PATCH', `/connect/contacts/${enc(id)}`, { body }),
  /** Busca en CRM para vincular a mano. */
  searchCrm: (query) => req('GET', '/connect/crm-customers', { query }),
  link: (id, body) => req('PUT', `/connect/contacts/${enc(id)}/crm-link`, { body }),
  unlink: (id) => req('DELETE', `/connect/contacts/${enc(id)}/crm-link`),
  setConsent: (id, channel, body) => req('PUT', `/connect/contacts/${enc(id)}/consents/${enc(channel)}`, { body }),
  /** Derechos RGPD: exportación y supresión. Son trabajos asíncronos del backend. */
  requestExport: (id, key = newIdempotencyKey()) => req('POST', `/connect/contacts/${enc(id)}/exports`, { idempotencyKey: key }),
  requestErasure: (id, body, key = newIdempotencyKey()) => req('POST', `/connect/contacts/${enc(id)}/erasures`, { body, idempotencyKey: key }),
};
