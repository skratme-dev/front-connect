/** Entorno mínimo de navegador para probar en Node la lógica y el servidor simulado. */
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const listeners = () => ({ addEventListener() {}, removeEventListener() {} });
globalThis.window = globalThis; Object.assign(globalThis, listeners()); globalThis.document = { visibilityState: 'visible', ...listeners() };
delete globalThis.BroadcastChannel;
const { mockTransport } = await import('../../js/mocks/mock-router.js');
await Promise.all(['common', 'inbox', 'config', 'public'].map((n) => import(`../../js/mocks/routes-${n}.js`)));
const db = await import('../../js/mocks/mock-db.js'); const events = await import('../../js/mocks/mock-events.js');
export const { setFlag, resetDb, readLog, loadDb } = db; export const { MockEventSource } = events;
export const api = (method, path, { org = 'org_elfaro', headers = {}, ...o } = {}) => mockTransport(method, path, { ...o, headers: { Authorization: 'Bearer demo-token-test', 'X-Organization-Id': org, ...headers } });
export const pub = (method, path, { token, headers = {}, ...o } = {}) => mockTransport(method, path, { ...o, headers: { ...(token ? { 'X-Visitor-Token': token } : {}), ...headers } });
setFlag('latency', 'none'); setFlag('simulate', false);
export const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const fails = async (promise, code) => { try { await promise; } catch (e) { if (e.code !== code) throw new Error(`Se esperaba ${code} y llegó ${e.code}: ${e.message}`); return e; } throw new Error(`Se esperaba ${code} y no falló`); };
