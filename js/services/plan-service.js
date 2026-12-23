/** Planes y suscripción: contratación común de skrat.me. Precios y límites llegan SIEMPRE de la API. */
import { req, pub } from './http.js';

export const PlanService = {
  list: () => pub('GET', '/plans', { query: { product: 'connect' } }),
};
export const SubscriptionService = {
  checkout: (body) => req('POST', '/subscription/checkout', { body }),
  portal: () => req('POST', '/subscription/portal'),
};
