/**
 * Canal de tiempo real sobre SSE. SOLO recibe: las órdenes van por REST.
 * Base: realtime-service.js de Assist, mismo protocolo en el backend.
 *
 * - Ticket de un solo uso (EventSource no admite cabeceras): se pide uno
 *   nuevo en cada conexión, así que cualquier instancia puede atenderla.
 * - Reanudación con ?lastEventId=. El cursor es el del registro de eventos
 *   persistido por organización, no el de una instancia concreta.
 * - Si el servidor ya no conserva esos eventos envía stream.resync_required.
 * - En CADA apertura se llama a onResync() (foto por REST). Hasta que llega,
 *   el estado se marca como no verificado (stale).
 * - Deduplicación por envelope.id: reanudar o repartir entre instancias
 *   puede repetir eventos.
 * - Vigilancia de latido y espera creciente con variación aleatoria.
 *
 * Estados: 'connecting' | 'live' | 'reconnecting' | 'offline' | 'stopped'.
 */
import { req } from './http.js';
import { EVENT_TYPES, STREAM_EVENTS } from '../domain/events.js';

const HEARTBEAT_TIMEOUT_MS = 45000;
const BACKOFF_MS = [1000, 2000, 4000, 8000, 15000, 30000];
const DEDUPE_SIZE = 500;
/** La espera solo se reinicia si la conexión aguanta este tiempo abierta. */
const STABLE_AFTER_MS = 15000;

export const RealtimeService = {
  ticket: () => req('POST', '/connect/events/ticket'),
};
const defaultFactory = (url) => new ((window.SKRAT_DEMO_MODE && window.SkratDemoEventSource) || window.EventSource)(url);

export class RealtimeChannel {
  constructor({ onResync = async () => {}, ticket = RealtimeService.ticket, createSource = defaultFactory, baseUrl, random = Math.random } = {}) {
    Object.assign(this, { onResync, ticket, createSource, random, baseUrl });
    this.status = 'stopped'; this.stale = true; this.lastEventId = null; this.es = null; this.attempt = 0; this.run = 0;
    this.handlers = new Map(); this.statusListeners = new Set(); this.seen = new Set(); this.timers = {};
    this._online = () => this.retry();
    this._offline = () => { this._teardown(); this._setStatus('offline'); };
    this._visible = () => { if (document.visibilityState === 'visible' && this.status === 'reconnecting') this.retry(); };
  }

  /** type: uno de EVENT_TYPES o '*'. Devuelve la función para dejar de escuchar. */
  on(type, fn) { if (!this.handlers.has(type)) this.handlers.set(type, new Set()); this.handlers.get(type).add(fn); return () => this.handlers.get(type).delete(fn); }
  onStatus(fn) { this.statusListeners.add(fn); fn(this.snapshot()); return () => this.statusListeners.delete(fn); }
  snapshot() { return { status: this.status, stale: this.stale }; }

  start() {
    window.addEventListener('online', this._online); window.addEventListener('offline', this._offline); document.addEventListener('visibilitychange', this._visible);
    window.addEventListener('pagehide', () => this._teardown());
    window.addEventListener('pageshow', (e) => { if (e.persisted) this.retry(); });
    this._connect(); return this;
  }
  stop() {
    window.removeEventListener('online', this._online); window.removeEventListener('offline', this._offline); document.removeEventListener('visibilitychange', this._visible);
    this._teardown(); this._setStatus('stopped');
  }
  retry() { this._teardown(); this.attempt = Math.max(this.attempt, 1); this._connect(); }

  _setStatus(status) { this.status = status; if (status !== 'live') this.stale = true; this.statusListeners.forEach((fn) => fn(this.snapshot())); }

  async _connect() {
    clearTimeout(this.timers.reconnect);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { this._setStatus('offline'); return; }
    const run = ++this.run; this._setStatus(this.attempt === 0 ? 'connecting' : 'reconnecting');
    let ticket;
    try { ({ ticket } = await this.ticket()); } catch (e) {
      if (run !== this.run) return;
      if (e && (e.status === 401 || e.status === 403)) { this.stop(); return; } // sin sesión o permiso, insistir no ayuda
      this._schedule(); return;
    }
    if (run !== this.run) return; // otra reconexión se adelantó mientras se pedía el ticket
    const q = new URLSearchParams({ ticket }); if (this.lastEventId) q.set('lastEventId', this.lastEventId);
    const es = this.createSource((this.baseUrl ?? window.SkratApi.apiBaseUrl) + '/connect/events?' + q); this.es = es;
    es.onopen = () => {
      if (this.es !== es) return;
      this.timers.stable = setTimeout(() => { if (this.es === es) this.attempt = 0; }, STABLE_AFTER_MS);
      this._beat(); this._resync(es);
    };
    es.onerror = () => { if (this.es !== es) return; this._teardown(); this._schedule(); };
    EVENT_TYPES.forEach((type) => es.addEventListener(type, (ev) => { if (this.es === es) this._dispatch(type, ev); }));
    es.addEventListener(STREAM_EVENTS.HEARTBEAT, () => this._beat());
    es.addEventListener(STREAM_EVENTS.RESYNC, () => { this.lastEventId = null; this.stale = true; this._resync(es); });
  }

  async _resync(es) {
    try { await this.onResync(); if (this.es !== es) return; this.stale = false; this._setStatus('live'); } catch (e) {
      if (this.es !== es) return; this._teardown(); this._schedule(); // sin foto no se puede afirmar que esté al día
    }
  }

  _dispatch(type, ev) {
    this._beat();
    let envelope; try { envelope = JSON.parse(ev.data); } catch (e) { return; }
    if (ev.lastEventId) this.lastEventId = ev.lastEventId;
    const id = envelope.id || ev.lastEventId;
    if (id) { if (this.seen.has(id)) return; this.seen.add(id); if (this.seen.size > DEDUPE_SIZE) this.seen.delete(this.seen.values().next().value); }
    [type, '*'].forEach((k) => (this.handlers.get(k) || []).forEach((fn) => { try { fn(envelope); } catch (e) { console.error('[connect] evento', type, e); } }));
  }

  _beat() { clearTimeout(this.timers.watchdog); this.timers.watchdog = setTimeout(() => { this._teardown(); this._schedule(); }, HEARTBEAT_TIMEOUT_MS); }
  _teardown() { this.run += 1; Object.values(this.timers).forEach(clearTimeout); if (this.es) { const { es } = this; this.es = null; es.close(); } }
  _schedule() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { this._setStatus('offline'); return; }
    const delay = Math.round(BACKOFF_MS[Math.min(this.attempt, BACKOFF_MS.length - 1)] * (0.75 + this.random() * 0.5));
    this.attempt += 1; this._setStatus('reconnecting'); this.timers.reconnect = setTimeout(() => this._connect(), delay);
  }
}
