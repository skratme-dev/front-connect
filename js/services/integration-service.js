/** Conexión con los demás módulos de skrat.me y sus acciones. El backend verifica identidad, permisos y disponibilidad en cada ejecución. */
import { req, enc } from './http.js';

export const IntegrationService = {
  list: () => req('GET', '/connect/integrations'),
  save: (module, body) => req('PUT', `/connect/integrations/${enc(module)}`, { body }),
  executions: (module, query) => req('GET', `/connect/integrations/${enc(module)}/executions`, { query }),
};
