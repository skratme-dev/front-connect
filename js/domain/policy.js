/**
 * Reglas de canal y consentimiento que la interfaz EXPLICA. No sustituyen a
 * las del backend, que rechaza con WINDOW_CLOSED, CONSENT_REQUIRED, etc.
 */

/** Ventana de atención de WhatsApp: fuera de ella solo valen plantillas aprobadas. */
export function windowState(conversation, now = Date.now()) {
  if (!conversation || conversation.channel !== 'WHATSAPP') return { applies: false, open: true, msLeft: null };
  const end = conversation.windowExpiresAt ? new Date(conversation.windowExpiresAt).getTime() : 0;
  return { applies: true, open: end > now, msLeft: Math.max(0, end - now) };
}

/** Por qué no se puede escribir texto libre (null si se puede). */
export function composerBlock(conversation, channel, canReply, now = Date.now()) {
  if (!canReply) return 'NO_PERMISSION';
  if (conversation.status === 'CLOSED') return 'CLOSED';
  if (channel && channel.status !== 'CONNECTED') return 'CHANNEL_DOWN';
  if (!windowState(conversation, now).open) return 'WINDOW_CLOSED';
  return null;
}

/** Una comunicación comercial exige consentimiento expreso del canal; una operativa, no. */
export function mayContact(category, consent) { return category === 'OPERATIONAL' || (!!consent && consent.status === 'GRANTED'); }
