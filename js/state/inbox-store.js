/**
 * Estado de la bandeja, sin DOM. Une dos orígenes —respuestas REST y eventos
 * SSE— que pueden llegar repetidos o desordenados: cada conversación lleva
 * `version` y un mensaje solo avanza de estado, nunca retrocede.
 */
import { DELIVERY_STATUS } from '../domain/connect.js';

const rank = (s) => (s === 'FAILED' ? 1.5 : DELIVERY_STATUS.indexOf(s));
/** Un reintento abre un intento nuevo, que manda sobre el estado del anterior. */
const progress = (m) => (m.attempt || 1) * 10 + rank(m.deliveryStatus);
const byDate = (a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1);

export function createInboxStore() {
  const s = { conversations: new Map(), messages: new Map(), order: [], nextCursor: null, counts: null, selectedId: null };
  const listeners = new Set();
  const emit = (what) => listeners.forEach((fn) => fn(what));

  function upsert(c, silent) {
    const cur = s.conversations.get(c.id);
    if (cur && cur.version > c.version) return false; // evento atrasado
    s.conversations.set(c.id, c); if (!silent) emit('conversations'); return true;
  }
  function merge(id, items) {
    const cur = new Map((s.messages.get(id) || []).map((m) => [m.id, m]));
    items.forEach((m) => {
      // El eco del servidor sustituye al mensaje provisional del envío.
      if (m.clientMessageId) [...cur.values()].forEach((x) => { if (x.id !== m.id && x.clientMessageId === m.clientMessageId) cur.delete(x.id); });
      const old = cur.get(m.id); cur.set(m.id, old && m.deliveryStatus && progress(old) > progress(m) ? { ...m, deliveryStatus: old.deliveryStatus, attempt: old.attempt, error: old.error } : m);
    });
    s.messages.set(id, [...cur.values()].sort(byDate));
  }

  return {
    state: s,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    selected: () => s.conversations.get(s.selectedId) || null,
    select(id) { s.selectedId = id; emit('selection'); },
    /** Primera página (o recarga): sustituye el orden. append=true añade la siguiente. */
    setPage({ items, nextCursor, counts }, { append = false } = {}) {
      items.forEach((c) => upsert(c, true)); const ids = items.map((c) => c.id);
      s.order = append ? [...new Set([...s.order, ...ids])] : ids; s.nextCursor = nextCursor; if (counts) s.counts = counts; emit('conversations');
    },
    list: () => s.order.map((id) => s.conversations.get(id)).filter(Boolean).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    upsert,
    /** Conversación que llega por SSE: entra en la lista solo si cumple el filtro activo. */
    receive(c, matches) {
      if (!upsert(c, true)) return;
      const inList = s.order.includes(c.id); const ok = matches(c) || c.id === s.selectedId;
      if (ok && !inList) s.order.unshift(c.id); if (!ok && inList) s.order = s.order.filter((x) => x !== c.id); emit('conversations');
    },
    messages: (id) => s.messages.get(id) || [],
    putMessages(id, items) { merge(id, items); emit('messages'); },
    dropMessage(id, messageId) { s.messages.set(id, (s.messages.get(id) || []).filter((m) => m.id !== messageId)); emit('messages'); },
    setDelivery(id, { messageId, deliveryStatus, attempt = 1, error = null }) {
      const l = s.messages.get(id); const m = l && l.find((x) => x.id === messageId); if (!m || progress(m) > progress({ deliveryStatus, attempt })) return;
      Object.assign(m, { deliveryStatus, attempt, error }); emit('messages');
    },
  };
}
