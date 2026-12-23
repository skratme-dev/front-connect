/**
 * Vocabulario del dominio de Connect: enumerados, catálogo de acciones y
 * reglas de presentación. Sin DOM ni red. scripts/openapi/spec.mjs importa
 * estos mismos valores: el contrato y la interfaz no pueden divergir.
 *
 * Nada de lo que hay aquí autoriza una operación: el backend vuelve a
 * comprobar permisos, identidad, consentimiento y disponibilidad.
 */
const list = (...v) => Object.freeze(v);

export const CHANNELS = list('WEBCHAT', 'WHATSAPP', 'INSTAGRAM', 'MESSENGER', 'TELEGRAM');
/** Canales con integración en esta versión. El resto se enseña como «próximamente». */
export const LIVE_CHANNELS = list('WEBCHAT', 'WHATSAPP');
export const CHANNEL_STATUS = list('NOT_CONFIGURED', 'CONNECTING', 'CONNECTED', 'ERROR', 'DISCONNECTED', 'COMING_SOON');
export const CHANNEL_CAPABILITIES = list('TEXT', 'ATTACHMENTS', 'TEMPLATES', 'DELIVERY_RECEIPTS', 'READ_RECEIPTS', 'QUICK_ACTIONS', 'PROACTIVE');

export const CONVERSATION_STATUS = list('PENDING', 'OPEN', 'CLOSED');
export const AI_MODES = list('HUMAN', 'COPILOT', 'AUTO');
export const AUTHOR_TYPES = list('CUSTOMER', 'HUMAN', 'AI', 'SYSTEM');
export const MESSAGE_TYPES = list('TEXT', 'TEMPLATE', 'EVENT', 'ACTION');
export const DELIVERY_STATUS = list('QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED');
export const TIMELINE_EVENTS = list('CREATED', 'ASSIGNED', 'UNASSIGNED', 'TRANSFERRED', 'CLOSED', 'REOPENED', 'AI_MODE_CHANGED', 'HANDOFF_REQUESTED', 'CONTACT_LINKED', 'CONTACT_VERIFIED');
export const HANDOFF_REASONS = list('CUSTOMER_REQUEST', 'UNKNOWN_ANSWER', 'COMPLAINT', 'ALLERGY', 'LARGE_GROUP', 'PAYMENT', 'NEGATIVE_SENTIMENT', 'REPEATED_FAILURE');

/** Temas en que el backend clasifica las conversaciones. */
export const TOPICS = list('BOOKING', 'HOURS', 'MENU', 'ALLERGENS', 'GROUPS', 'PARKING', 'COMPLAINT', 'OTHER');

export const MODULES = list('BOOKING', 'MENU', 'PAGES', 'POS', 'ASSIST', 'CRM', 'LOYALTY', 'MARKETING', 'BILLING');
export const INTEGRATION_STATUS = list('ACTIVE', 'INACTIVE', 'ERROR', 'NOT_CONTRACTED');
/** READ consulta · WRITE modifica · SENSITIVE exige identidad verificada y confirmación. */
export const ACTION_KINDS = list('READ', 'WRITE', 'SENSITIVE');
export const ACTION_STATUS = list('PENDING_APPROVAL', 'SUCCEEDED', 'FAILED', 'REJECTED', 'SIMULATED');
export const MODULE_ACTIONS = Object.freeze({
  BOOKING: { 'booking.availability.read': 'READ', 'booking.reservation.create': 'WRITE', 'booking.reservation.update': 'SENSITIVE', 'booking.reservation.cancel': 'SENSITIVE' },
  MENU: { 'menu.items.read': 'READ', 'menu.allergens.read': 'READ' },
  PAGES: { 'pages.info.read': 'READ' },
  POS: { 'pos.orders.read': 'READ' },
  ASSIST: { 'assist.handoff.request': 'WRITE' },
  CRM: { 'crm.customer.identify': 'READ', 'crm.interaction.log': 'WRITE' },
  LOYALTY: { 'loyalty.balance.read': 'READ' },
  MARKETING: { 'marketing.automation.run': 'WRITE', 'marketing.message.send': 'SENSITIVE' },
  BILLING: { 'billing.invoices.read': 'SENSITIVE' },
});
export const ACTION_CODES = Object.freeze(Object.values(MODULE_ACTIONS).flatMap((m) => Object.keys(m)));
export const kindOf = (code) => { for (const m of Object.values(MODULE_ACTIONS)) if (m[code]) return m[code]; return 'READ'; };

export const SOURCE_TYPES = list('FAQ', 'TEXT', 'HOURS', 'POLICY', 'PDF', 'FILE', 'URL', 'PAGES', 'CATALOG');
/** Tipos cuyo contenido lo mantiene otro módulo: aquí no se edita, se sincroniza. */
export const SYNCED_SOURCES = list('PAGES', 'CATALOG');
export const SOURCE_STATUS = list('QUEUED', 'PROCESSING', 'READY', 'ERROR');
export const SOURCE_ERRORS = list('UNREADABLE', 'EMPTY', 'URL_UNREACHABLE', 'URL_BLOCKED', 'UNSUPPORTED', 'MODULE_UNAVAILABLE');

export const TONES = list('WARM', 'NEUTRAL', 'FORMAL', 'CASUAL');
export const PERSONALITIES = list('HOST', 'EXPERT', 'CONCISE', 'ENTHUSIAST');
export const REPLY_LENGTHS = list('SHORT', 'MEDIUM', 'DETAILED');
export const LANGUAGES = list('es', 'en', 'bg');

export const MESSAGE_CATEGORIES = list('OPERATIONAL', 'COMMERCIAL');
export const CAMPAIGN_STATUS = list('DRAFT', 'SCHEDULED', 'SENDING', 'PAUSED', 'COMPLETED', 'CANCELLED', 'FAILED');
export const CAMPAIGN_ACTIONS = list('SCHEDULE', 'PAUSE', 'RESUME', 'CANCEL');
/** Acciones que la interfaz ofrece en cada estado; el servidor valida la transición. */
export const CAMPAIGN_TRANSITIONS = Object.freeze({ DRAFT: ['SCHEDULE', 'CANCEL'], SCHEDULED: ['PAUSE', 'CANCEL'], SENDING: ['PAUSE', 'CANCEL'], PAUSED: ['RESUME', 'CANCEL'], COMPLETED: [], CANCELLED: [], FAILED: [] });
export const EXCLUSION_REASONS = list('NO_CONSENT', 'NO_ADDRESS', 'OPTED_OUT', 'FREQUENCY_CAP');
export const DELIVERY_ERRORS = list('RECIPIENT_UNAVAILABLE', 'WINDOW_CLOSED', 'TEMPLATE_PAUSED', 'RATE_LIMITED', 'PROVIDER_ERROR', 'OPTED_OUT');
/** Errores que tiene sentido reintentar: los demás volverían a fallar. */
export const RETRYABLE_ERRORS = list('RECIPIENT_UNAVAILABLE', 'RATE_LIMITED', 'PROVIDER_ERROR');
export const TEMPLATE_STATUS = list('DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'PAUSED');
export const AUTOMATION_TRIGGERS = Object.freeze({
  BOOKING_CREATED: 'OPERATIONAL', BOOKING_REMINDER: 'OPERATIONAL', BOOKING_CANCELLED: 'OPERATIONAL', ORDER_READY: 'OPERATIONAL',
  BIRTHDAY: 'COMMERCIAL', INACTIVE_CUSTOMER: 'COMMERCIAL', REVIEW_REQUEST: 'COMMERCIAL', REWARD_AVAILABLE: 'COMMERCIAL', COUPON_EXPIRING: 'COMMERCIAL',
});

export const CONSENT_STATUS = list('GRANTED', 'DENIED', 'UNKNOWN');
export const CONSENT_SOURCES = list('IN_PERSON', 'CONVERSATION', 'FORM', 'CRM');
export const LINK_EVIDENCE = list('VERIFIED_PHONE', 'VERIFIED_EMAIL', 'MANUAL');
export const LINK_STATE = list('UNLINKED', 'LINKED', 'VERIFIED');

export const PERMISSIONS = list('connect.read', 'connect.reply', 'connect.assign', 'connect.contacts', 'connect.assistant', 'connect.knowledge', 'connect.channels', 'connect.integrations', 'connect.campaigns', 'connect.stats', 'connect.settings', 'connect.audit');
export const FEATURES = list('connect.channels.max', 'connect.agents.max', 'connect.conversations_month.max', 'connect.messages_month.max', 'connect.ai_credits_month.max', 'connect.knowledge_sources.max', 'connect.automations.max', 'connect.ai.auto', 'connect.campaigns', 'connect.integrations');
export const COST_ORIGINS = list('CONNECT', 'AI', 'PROVIDER');
export const AUDIT_CATEGORIES = list('CONVERSATION', 'CONTACT', 'ASSISTANT', 'KNOWLEDGE', 'CHANNEL', 'INTEGRATION', 'CAMPAIGN', 'PRIVACY', 'SETTINGS');

export const CHANNEL_ICON = { WEBCHAT: 'chat', WHATSAPP: 's-whatsapp', INSTAGRAM: 's-instagram', MESSENGER: 's-facebook', TELEGRAM: 'send' };
export const MODULE_ICON = { BOOKING: 'calendar_month', MENU: 'restaurant', PAGES: 'web', POS: 'point_of_sale', ASSIST: 'room_service', CRM: 'contacts', LOYALTY: 'loyalty', MARKETING: 'campaign', BILLING: 'receipt_long' };
export const SOURCE_ICON = { FAQ: 'help', TEXT: 'short_text', HOURS: 'schedule', POLICY: 'policy', PDF: 'description', FILE: 'description', URL: 'link', PAGES: 'web', CATALOG: 'menu_book' };
