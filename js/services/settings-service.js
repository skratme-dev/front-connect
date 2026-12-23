/** Ajustes del módulo, consumo y auditoría. */
import { req } from './http.js';

export const SettingsService = {
  get: () => req('GET', '/connect/settings'),
  save: (body) => req('PUT', '/connect/settings', { body }),
  usage: () => req('GET', '/connect/usage'),
  audit: (query) => req('GET', '/connect/audit-log', { query }),
};
