/** [SOLO DEMO] Enrutador del servidor simulado: sesión, permisos, latencia y errores forzados. */
import { loadDb, saveDb, flags, setFlag, ORG_IDS, ROLE_PERMISSIONS, orgMeta } from './mock-db.js';
import { HttpError, forbidden } from './mock-http.js';
import { entitlementsOf } from './mock-plans.js';
import { flush } from './mock-events.js';
import { clone } from '../shared/util.js';

export const DEMO_TOKEN_PREFIX = 'demo-token-';
const routes = [];
/** perm: permiso exigido; null = basta la sesión; false = pública. */
export function route(method, path, perm, handler) { routes.push({ method, perm, handler, re: new RegExp('^' + path.replace(/\{(\w+)\}/g, '(?<$1>[^/]+)') + '$') }); }
const DELAY = { none: 0, fast: 60, normal: 350, slow: 1600 };
class ApiError extends Error { constructor(e) { super(e.message); this.name = 'ApiError'; this.status = e.status; this.code = e.code; this.details = e.details; } }

export async function mockTransport(method, path, { body, query = {}, headers = {} } = {}) {
  const f = flags(); await new Promise((r) => { setTimeout(r, DELAY[f.latency] ?? 60); });
  try {
    if (f.offline) throw new HttpError(0, 'NETWORK_ERROR', 'Sin conexión simulada');
    let hit = null; for (const r of routes) { const m = r.method === method && r.re.exec(path); if (m) { hit = { r, params: Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)])) }; break; } }
    if (!hit) throw new HttpError(404, 'NOT_FOUND', `Ruta no simulada: ${method} ${path}`);
    if (f.failReads && method === 'GET' && !/context|\/auth\//.test(path)) throw new HttpError(500, 'INTERNAL', 'Error simulado');
    if (f.failNext && method !== 'GET' && !/ticket$|\/read$/.test(path)) { setFlag('failNext', false); throw new HttpError(503, 'UNAVAILABLE', 'Error simulado'); }
    const db = loadDb(); const { role } = f; const perms = ROLE_PERMISSIONS[role]; let o = null;
    if (hit.r.perm !== false) {
      if (!String(headers.Authorization || '').startsWith('Bearer ' + DEMO_TOKEN_PREFIX)) throw new HttpError(401, 'UNAUTHORIZED', 'Sesión no válida');
      o = db.orgs[ORG_IDS.includes(headers['X-Organization-Id']) ? headers['X-Organization-Id'] : ORG_IDS[0]];
      if (hit.r.perm && !perms.includes(hit.r.perm)) throw forbidden();
    }
    const ent = o ? entitlementsOf(orgMeta(o.orgId).plan, f.tightPlan) : []; const limit = (code) => { const e = ent.find((x) => x.featureCode === code); return e ? e.value : null; };
    const out = hit.r.handler({ db, o, role, perms, params: hit.params, query, body: clone(body) || {}, headers, limit, ent });
    if (method !== 'GET') { try { saveDb(); } catch (e) { loadDb(); throw e.quota ? new HttpError(413, 'STORAGE_FULL', 'Sin espacio en el navegador') : e; } flush(); }
    return clone(out);
  } catch (e) {
    if (e instanceof HttpError) throw new ApiError(e);
    console.error('[mock]', method, path, e); throw new ApiError({ status: 500, code: 'INTERNAL', message: String(e && e.message) });
  }
}
