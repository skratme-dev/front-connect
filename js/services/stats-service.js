/** Dashboard y estadísticas. Los datos llegan agregados: el navegador no calcula métricas de negocio. */
import { req, withScope } from './http.js';

export const StatsService = {
  dashboard: (query) => req('GET', '/connect/dashboard', { query: withScope(query) }),
  get: (query) => req('GET', '/connect/stats', { query: withScope(query) }),
};
