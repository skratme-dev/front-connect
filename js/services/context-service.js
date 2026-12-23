/** Contexto del panel: organización, establecimientos, permisos, plan, límites, uso y módulos contratados. */
import { req } from './http.js';

export const ContextService = {
  get: () => req('GET', '/connect/context'),
  team: () => req('GET', '/connect/team'),
};
