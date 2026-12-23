/**
 * [SOLO DEMO] Reparto de eventos y EventSource simulado (misma API que el
 * nativo). Reproduce el stream real: ticket de un solo uso, reanudación con
 * lastEventId, resincronización, latido y cortes. BroadcastChannel hace de
 * «otras instancias»: lo que ocurre en una pestaña llega a las demás.
 */
import { appendEvent, readLog, loadDb, saveDb, flags } from './mock-db.js';
import { EVENT_TYPES, PUBLIC_EVENT_TYPES, STREAM_EVENTS } from '../domain/events.js';

const bus = 'BroadcastChannel' in globalThis ? new BroadcastChannel('skrat_connect_demo') : null;
const live = new Set(); let queue = [];
const deliver = (msg) => live.forEach((es) => es._handle(msg));
if (bus) bus.onmessage = (e) => deliver(e.data);

/** Se encola y solo sale cuando la base de datos ya está guardada (patrón outbox). */
export function emit(orgId, type, data, target) {
  if (![...EVENT_TYPES, ...PUBLIC_EVENT_TYPES].includes(type)) throw new Error('Evento fuera de contrato: ' + type);
  queue.push(appendEvent(orgId, type, JSON.parse(JSON.stringify(data)), target));
}
export function flush() { const q = queue; queue = []; q.forEach((entry) => { const msg = { entry }; deliver(msg); if (bus) bus.postMessage(msg); }); }
export function control(action) { deliver({ action }); if (bus) bus.postMessage({ action }); }

/** Efecto posterior del «servidor»: relee, modifica, guarda y avisa. */
export function later(ms, fn) {
  const h = setTimeout(() => { try { fn(loadDb()); saveDb(); flush(); } catch (e) { console.warn('[mock] efecto', e); } }, ms);
  if (h && h.unref) h.unref(); return h;
}

export class MockEventSource {
  constructor(url) {
    this.readyState = 0; this.h = {}; this.onopen = null; this.onerror = null;
    const u = new URL(url, 'http://demo.localhost'); this.q = u.searchParams; this.isPublic = u.pathname.includes('/public/');
    setTimeout(() => this._open(), 120);
  }
  addEventListener(t, f) { (this.h[t] = this.h[t] || []).push(f); }
  close() { this.readyState = 2; clearInterval(this.beat); live.delete(this); }
  _fail() { if (this.readyState === 2) return; this.close(); if (this.onerror) this.onerror({ type: 'error' }); }
  _open() {
    if (this.readyState === 2) return; const f = flags(); if (f.offline || f.sseDown) { this._fail(); return; }
    const db = loadDb(); const t = db.tickets[this.q.get('ticket')]; if (!t || !!t.conversationId !== this.isPublic) { this._fail(); return; }
    delete db.tickets[this.q.get('ticket')]; saveDb();
    this.orgId = t.orgId; this.target = t.conversationId || null; this.readyState = 1; live.add(this);
    this.beat = setInterval(() => this._emit(STREAM_EVENTS.HEARTBEAT, '{}'), 20000); if (this.onopen) this.onopen({ type: 'open' });
    const last = this.q.get('lastEventId');
    if (last) { const log = readLog(); if (log.length && Number(last) < log[0].seq - 1) this._emit(STREAM_EVENTS.RESYNC, '{}'); else log.filter((e) => e.seq > Number(last)).forEach((e) => this._deliver(e)); }
  }
  _handle({ entry, action }) { if (this.readyState !== 1) return; if (entry) this._deliver(entry); if (action === 'cut' && (flags().offline || flags().sseDown)) this._fail(); if (action === 'reset') this._emit(STREAM_EVENTS.RESYNC, '{}'); }
  _deliver(e) { if (e.orgId === this.orgId && (e.target || null) === this.target) this._emit(e.envelope.type, JSON.stringify(e.envelope), String(e.seq)); }
  _emit(type, data, id = '') { (this.h[type] || []).forEach((f) => f({ type, data, lastEventId: id })); }
}
