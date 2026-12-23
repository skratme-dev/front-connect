/**
 * Canales y widget. WhatsApp usa la API oficial a través del backend: aquí
 * nunca se piden ni se guardan tokens de Meta. connect() devuelve la URL del
 * alta guiada, que termina en el propio backend.
 */
import { req, enc, newIdempotencyKey } from './http.js';

export const ChannelService = {
  list: () => req('GET', '/connect/channels'),
  save: (code, body) => req('PUT', `/connect/channels/${enc(code)}`, { body }),
  connect: (code, key = newIdempotencyKey()) => req('POST', `/connect/channels/${enc(code)}/connect`, { idempotencyKey: key }),
  disconnect: (code) => req('POST', `/connect/channels/${enc(code)}/disconnect`),
};
export const WidgetService = {
  get: () => req('GET', '/connect/widget'),
  save: (body) => req('PUT', '/connect/widget', { body }),
};
