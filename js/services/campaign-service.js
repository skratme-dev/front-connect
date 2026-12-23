/**
 * Envíos, automatizaciones y plantillas de mensaje.
 *
 * Reparto con Marketing: los segmentos, las campañas y los programas se
 * definen allí (GET /crm/segments es su API). Connect elige el canal,
 * comprueba destinatarios, envía y guarda la traza de cada mensaje.
 */
import { req, enc, withScope, newIdempotencyKey } from './http.js';

export const SegmentService = {
  list: (query) => req('GET', '/crm/segments', { query }),
};
export const CampaignService = {
  list: (query) => req('GET', '/connect/campaigns', { query: withScope(query) }),
  get: (id) => req('GET', `/connect/campaigns/${enc(id)}`),
  create: (body, key = newIdempotencyKey()) => req('POST', '/connect/campaigns', { body, idempotencyKey: key }),
  estimate: (body) => req('POST', '/connect/campaigns/estimate', { body }),
  action: (id, body) => req('POST', `/connect/campaigns/${enc(id)}/actions`, { body }),
  deliveries: (id, query) => req('GET', `/connect/campaigns/${enc(id)}/deliveries`, { query }),
  /** Reintenta solo los fallos recuperables, con un máximo de intentos por destinatario. */
  retry: (id, key = newIdempotencyKey()) => req('POST', `/connect/campaigns/${enc(id)}/retries`, { idempotencyKey: key }),
};
export const TemplateService = {
  list: (query) => req('GET', '/connect/message-templates', { query }),
  create: (body, key = newIdempotencyKey()) => req('POST', '/connect/message-templates', { body, idempotencyKey: key }),
  remove: (id) => req('DELETE', `/connect/message-templates/${enc(id)}`),
};
export const AutomationService = {
  list: () => req('GET', '/connect/automations'),
  save: (trigger, body) => req('PUT', `/connect/automations/${enc(trigger)}`, { body }),
};
