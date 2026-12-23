/** Configuración del asistente y simulador. El prompt final, el modelo y las claves viven en el backend. */
import { req } from './http.js';

export const AssistantService = {
  get: () => req('GET', '/connect/assistant'),
  save: (body) => req('PUT', '/connect/assistant', { body }),
  /** Prueba con la configuración sin guardar. No toca conversaciones ni ejecuta acciones reales. */
  simulate: (body) => req('POST', '/connect/assistant/simulations', { body }),
};
