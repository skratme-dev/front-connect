/**
 * [SOLO DEMO] «Base de datos» en localStorage. Se relee en cada petición
 * para que el panel y la web de ejemplo con el widget, en dos pestañas,
 * compartan estado. También guarda el registro de eventos del stream.
 */
import { DEMO_ORGS, buildOrg } from './seed.js';
import { PERMISSIONS } from '../domain/connect.js';

const KEY = 'skrat_connect_mock_db'; const FLAGS = 'skrat_connect_mock_flags'; const VERSION = 1; const LOG_MAX = 200;
export const ORG_IDS = DEMO_ORGS.map((s) => s.id);
export const orgMeta = (id) => DEMO_ORGS.find((s) => s.id === id) || DEMO_ORGS[0];
export const USER = { id: 'u_laura', email: 'laura@demo.example', fullName: 'Laura Demo', name: 'Laura Demo', locale: 'es' };
const without = (...x) => PERMISSIONS.filter((p) => !x.includes(p));
export const ROLE_PERMISSIONS = { OWNER: [...PERMISSIONS], MANAGER: without('connect.settings', 'connect.audit'), AGENT: ['connect.read', 'connect.reply', 'connect.assign', 'connect.contacts'] };

const build = () => ({ v: VERSION, idem: {}, tickets: {}, seq: 1000, log: [], orgs: Object.fromEntries(DEMO_ORGS.map((o) => [o.id, buildOrg(o)])) });
let db = null;
export function loadDb() {
  try { const raw = localStorage.getItem(KEY); if (raw) { const d = JSON.parse(raw); if (d.v === VERSION) { db = d; return db; } } } catch (e) { /* se regenera */ }
  db = build(); saveDb(); return db;
}
export function saveDb() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { throw Object.assign(new Error('Sin espacio'), { quota: true }); } }
export function resetDb() { localStorage.removeItem(KEY); localStorage.removeItem(FLAGS); db = null; }

const DEFAULT_FLAGS = { role: 'OWNER', latency: 'fast', simulate: true, sseDown: false, failReads: false, offline: false, failNext: false, tightPlan: false };
export function flags() { try { return { ...DEFAULT_FLAGS, ...JSON.parse(localStorage.getItem(FLAGS) || '{}') }; } catch (e) { return { ...DEFAULT_FLAGS }; } }
export function setFlag(k, v) { localStorage.setItem(FLAGS, JSON.stringify({ ...flags(), [k]: v })); }

/** Añade un evento al registro (el «outbox» del backend) y devuelve la entrada. target: null = panel; id de conversación = widget. */
export function appendEvent(orgId, type, data, target = null) {
  db.seq += 1;
  const entry = { seq: db.seq, orgId, target, envelope: { id: 'evt_' + db.seq, type, version: 1, occurredAt: new Date().toISOString(), ...(target ? {} : { organizationId: orgId }), data } };
  db.log.push(entry); if (db.log.length > LOG_MAX) db.log.splice(0, db.log.length - LOG_MAX);
  return entry;
}
export const readLog = () => loadDb().log;
