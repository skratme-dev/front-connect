/**
 * [SOLO DEMO] CONFIGURACIÓN PROVISIONAL. Los planes comerciales de Connect
 * (nombres, precios y límites) están por definir: aquí no hay precios y los
 * límites solo sirven para enseñar cómo se verán. `tightPlan` los aprieta
 * para probar los avisos.
 */
const NUM = ['connect.channels.max', 'connect.agents.max', 'connect.conversations_month.max', 'connect.messages_month.max', 'connect.ai_credits_month.max', 'connect.knowledge_sources.max', 'connect.automations.max'];
const BOOL = ['connect.ai.auto', 'connect.campaigns', 'connect.integrations'];
const ent = (limits, flags) => [...NUM.map((featureCode, i) => ({ featureCode, featureName: null, valueType: 'NUMBER', value: limits[i] })), ...BOOL.map((featureCode, i) => ({ featureCode, featureName: null, valueType: 'BOOLEAN', value: flags[i] }))];
const plan = (code, name, sortOrder, limits, flags) => ({ code, name, description: null, sortOrder, purchasable: false, provisional: true, monthlyPrice: null, annualPrice: null, entitlements: ent(limits, flags) });
export const PLANS = [
  plan('provisional-1', 'Plan 1 (provisional)', 1, [1, 2, 300, 3000, 500, 10, 0], [false, false, true]),
  plan('provisional-2', 'Plan 2 (provisional)', 2, [2, 5, 1500, 15000, 3000, 40, 5], [true, true, true]),
  plan('provisional-3', 'Plan 3 (provisional)', 3, [null, null, null, null, 15000, null, null], [true, true, true]),
];
export const planOf = (code) => PLANS.find((p) => p.code === code) || PLANS[0];
export function entitlementsOf(code, tight) {
  const list = planOf(code).entitlements.map((e) => ({ ...e })); if (!tight) return list;
  const over = { 'connect.knowledge_sources.max': 3, 'connect.automations.max': 1, 'connect.ai_credits_month.max': 1900, 'connect.campaigns': false, 'connect.ai.auto': false };
  list.forEach((e) => { if (e.featureCode in over) e.value = over[e.featureCode]; }); return list;
}
