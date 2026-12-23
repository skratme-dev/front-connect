/** Plantillas con variables {{nombre}}. Solo se sustituye texto: nunca HTML ni expresiones. */
export const VARIABLES = Object.freeze(['first_name', 'business_name', 'booking_date', 'booking_time', 'party_size', 'order_number', 'reward_name', 'coupon_code', 'expiry_date', 'link']);
const RE = /\{\{\s*([a-z_]+)\s*\}\}/g;

export const variablesOf = (body) => [...new Set([...String(body || '').matchAll(RE)].map((m) => m[1]))];
export const unknownVariables = (body) => variablesOf(body).filter((v) => !VARIABLES.includes(v));
export const fill = (body, values = {}) => String(body || '').replace(RE, (all, k) => (values[k] != null && values[k] !== '' ? String(values[k]) : all));
