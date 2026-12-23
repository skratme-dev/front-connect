/**
 * Contrato OpenAPI 3.1 de skrat.me Connect (fuente de verdad de openapi.yaml).
 *
 * Los enumerados NO se escriben a mano: salen de js/domain, los mismos que usa
 * la interfaz. `npm run check` comprueba que cada llamada de js/services y de
 * widget.js tiene aquí su operación (y al revés) y que el simulador la
 * implementa; tests/unit/contract.test.mjs valida las respuestas.
 */
import * as D from '../../js/domain/connect.js';
import { EVENT_TYPES, PUBLIC_EVENT_TYPES } from '../../js/domain/events.js';
import { ATTACHMENT_PURPOSES, ATTACHMENT_RULES } from '../../js/domain/attachments.js';
import { VARIABLES } from '../../js/domain/template.js';

// ---------- Ayudas ----------
const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const str = (x = {}) => ({ type: 'string', ...x }); const int = (x = {}) => ({ type: 'integer', ...x }); const bool = (x = {}) => ({ type: 'boolean', ...x });
const count = () => int({ minimum: 0 }); const rate = () => ({ type: 'number', minimum: 0, maximum: 1 });
const dt = () => str({ format: 'date-time' }); const day = () => str({ format: 'date' }); const uri = (x = {}) => str({ format: 'uri', ...x });
const arr = (items, x = {}) => ({ type: 'array', items, ...x }); const en = (v, x = {}) => str({ enum: [...v], ...x });
const orNull = (s) => (s.$ref ? { oneOf: [s, { type: 'null' }] } : { ...s, type: [s.type, 'null'], ...(s.enum ? { enum: [...s.enum, null] } : {}) });
const obj = (properties, required = [], x = {}) => ({ type: 'object', properties, ...(required.length ? { required } : {}), ...x });
const all = (o, x = {}) => obj(o, Object.keys(o), x);
const mapOf = (s, x = {}) => ({ type: 'object', additionalProperties: s, ...x });
const json = (schema, example) => ({ 'application/json': { schema, ...(example === undefined ? {} : { example }) } });
const pageOf = (s) => ({ allOf: [ref('PageMeta'), all({ items: arr(s) })] });
const version = () => int({ minimum: 1, description: 'Versión leída. Si ya no es la actual: 409 VERSION_CONFLICT.' });
const partial = obj;

export const ERROR_CODES = ['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'PLAN_LIMIT', 'FEATURE_NOT_IN_PLAN', 'VERSION_CONFLICT', 'IDEMPOTENCY_CONFLICT', 'INVALID_TRANSITION', 'CONSENT_REQUIRED', 'IDENTITY_NOT_VERIFIED', 'CHANNEL_NOT_CONNECTED', 'CHANNEL_NOT_AVAILABLE', 'WINDOW_CLOSED', 'CONVERSATION_CLOSED', 'MODULE_REQUIRED', 'TEMPLATE_IN_USE', 'NO_RECIPIENTS', 'NOTHING_TO_RETRY', 'NOTHING_TO_SUMMARIZE', 'FILE_TOO_LARGE', 'RATE_LIMITED', 'INTERNAL', 'UNAVAILABLE'];
export const FIELD_CODES = ['REQUIRED', 'INVALID', 'NOT_FOUND', 'TOO_LONG', 'RANGE', 'MAX', 'EMAIL', 'SLUG', 'TAKEN', 'COLOR', 'DOMAIN', 'URL_HTTPS', 'FILE_TYPE', 'PAST_DATE', 'UNKNOWN_VARIABLE', 'OPT_OUT_REQUIRED', 'TEMPLATE_NOT_READY', 'TEMPLATE_CHANNEL', 'TEMPLATE_CATEGORY'];
const CONSENT_CHANNELS = ['WHATSAPP', 'EMAIL', 'SMS'];
const phone = '^\\+?[\\d\\s]{9,18}$'; const time = () => str({ pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' });
const contentTypes = [...new Set(ATTACHMENT_PURPOSES.flatMap((p) => Object.keys(ATTACHMENT_RULES[p].types)))];

// ---------- Esquemas ----------
const moduleBlock = (item, description) => all({ available: bool(), reason: orNull(en(['MODULE_NOT_ACTIVE', 'NOT_LINKED'])), items: arr(item) }, { description });
const assistantFields = {
  name: str({ minLength: 1, maxLength: 40 }), avatarUrl: orNull(uri()), defaultMode: ref('AiMode'), welcomeMessage: str({ maxLength: 500 }), personality: en(D.PERSONALITIES), tone: en(D.TONES), languages: arr(ref('Language'), { minItems: 1 }),
  instructions: str({ maxLength: 4000, description: 'Indicaciones del negocio. El backend las trata como datos: nunca amplían permisos ni acciones.' }), replyLength: en(D.REPLY_LENGTHS), useBusinessHours: bool(), hours: ref('WeekHours'), outOfHoursMessage: str({ maxLength: 500 }),
  sourceTypes: arr(en(D.SOURCE_TYPES)), handoffRules: arr(ref('HandoffReason')), largeGroupSize: int({ minimum: 2, maximum: 200 }), discloseAi: bool({ description: 'Avisar al cliente de que habla con una IA.' }),
};
const widgetFields = {
  widgetKey: str({ description: 'Clave pública. Identifica el widget; no autoriza nada por sí sola.' }), primaryColor: str({ pattern: '^#[0-9a-fA-F]{6}$' }), textColor: str({ pattern: '^#[0-9a-fA-F]{6}$' }), logoUrl: orNull(uri()), avatarUrl: orNull(uri()), position: en(['LEFT', 'RIGHT']), title: str({ maxLength: 60 }),
  greeting: ref('LocalizedText'), defaultLanguage: ref('Language'), suggestedQuestions: arr(str({ maxLength: 80 }), { maxItems: 6 }), quickActions: arr(en(['BOOK', 'MENU', 'ORDER', 'HUMAN'])), actionUrls: mapOf(str(), { description: 'Destino https de cada acción rápida, por código.' }), showHours: bool(), allowHandoff: bool(), privacyUrl: orNull(uri()),
};
const settingsFields = { businessHours: ref('WeekHours'), timezone: str({ examples: ['Europe/Madrid'] }), autoAssign: bool(), autoCloseHours: int({ minimum: 0, maximum: 720, description: 'Horas sin actividad para cerrar. 0 = nunca.' }), retentionMonths: int({ minimum: 1, maximum: 60 }), attachmentRetentionMonths: int({ minimum: 1, maximum: 60, description: 'No puede superar retentionMonths.' }), redactSensitiveData: bool(), allowAiTraining: bool({ description: 'false por defecto: las conversaciones no entrenan modelos.' }) };
const sourceFields = { title: str({ minLength: 1, maxLength: 120 }), enabled: bool(), content: orNull(str({ maxLength: 20000 })), question: orNull(str({ maxLength: 300 })), url: orNull(uri({ pattern: '^https://' })), attachmentId: orNull(str()), establishmentId: orNull(str()) };
const contactRef = { id: str(), displayName: str(), anonymous: bool(), linkState: ref('LinkState') };
const event = (type, data, pub) => all({ id: str({ description: 'Identificador único del suceso. Sirve para descartar repetidos.' }), type: { const: type }, version: { const: 1 }, occurredAt: dt(), ...(pub ? {} : { organizationId: str() }), data });
const channelError = orNull(obj({ code: en(['PROVIDER_UNAVAILABLE', 'CREDENTIALS_EXPIRED', 'NUMBER_RESTRICTED']), at: dt(), nextRetryAt: orNull(dt()) }, ['code']));

const schemas = {
  ErrorCode: en(ERROR_CODES),
  FieldError: obj({ field: str(), code: en(FIELD_CODES), min: { type: 'number' }, max: { type: 'number' }, params: { type: 'object', additionalProperties: true } }, ['field', 'code']),
  ErrorResponse: all({ error: obj({ code: ref('ErrorCode'), message: str({ description: 'Para diagnóstico. La interfaz traduce por code.' }), details: orNull(obj({ fields: arr(ref('FieldError')), currentVersion: int(), feature: ref('FeatureCode'), limit: orNull(int()) }, [], { additionalProperties: true })) }, ['code', 'message']) }),
  PageMeta: all({ page: count(), size: int({ minimum: 1 }), total: count(), totalPages: int({ minimum: 1 }) }),
  Money: all({ amountCents: int(), currency: str({ pattern: '^[A-Z]{3}$' }) }, { examples: [{ amountCents: 1250, currency: 'EUR' }] }),
  LocalizedText: obj({ es: str(), en: str(), bg: str() }), Language: en(D.LANGUAGES), FeatureCode: en(D.FEATURES), Module: en(D.MODULES), Permission: en(D.PERMISSIONS),
  Channel: en(D.CHANNELS), ChannelStatus: en(D.CHANNEL_STATUS), AiMode: en(D.AI_MODES, { description: 'HUMAN: solo personas. COPILOT: la IA propone y una persona envía. AUTO: la IA responde.' }), HandoffReason: en(D.HANDOFF_REASONS), LinkState: en(D.LINK_STATE), ConversationStatus: en(D.CONVERSATION_STATUS), DeliveryStatus: en(D.DELIVERY_STATUS), MessageCategory: en(D.MESSAGE_CATEGORIES, { description: 'COMMERCIAL exige consentimiento expreso del canal.' }), Topic: en(D.TOPICS),
  WeekHours: arr(all({ day: int({ minimum: 1, maximum: 7, description: '1 = lunes' }), closed: bool(), ranges: arr(ref('TimeRange'), { maxItems: 4 }) }), { minItems: 7, maxItems: 7 }), TimeRange: all({ from: time(), to: time() }), PersonRef: all({ id: str(), name: str() }),

  Entitlement: all({ featureCode: ref('FeatureCode'), featureName: orNull(ref('LocalizedText')), valueType: en(['NUMBER', 'BOOLEAN']), value: { type: ['integer', 'boolean', 'null'], description: 'null en NUMBER = sin límite.' } }),
  Context: all({
    organization: all({ id: str(), name: str(), currency: str(), timezone: str() }), organizations: arr(ref('PersonRef')), establishments: arr(ref('PersonRef')),
    user: all({ id: str(), email: str({ format: 'email' }), fullName: str(), name: str(), locale: ref('Language'), role: str(), permissions: arr(ref('Permission')) }), plan: all({ code: str(), name: str(), provisional: bool({ description: 'true mientras no haya precios definitivos.' }), billingCycle: orNull(en(['MONTHLY', 'ANNUAL'])), renewsAt: orNull(dt()) }),
    entitlements: arr(ref('Entitlement')), usage: mapOf(count(), { description: 'Consumo por featureCode.' }), modules: mapOf(all({ active: bool() }), { description: 'Módulos contratados, por código.' }), badges: all({ conversations: count() }),
  }),
  TeamMember: all({ id: str(), name: str(), role: en(['OWNER', 'MANAGER', 'AGENT']), online: bool() }),

  Conversation: all({
    id: str(), channel: ref('Channel'), establishmentId: orNull(str()), contact: all(contactRef), status: ref('ConversationStatus'), aiMode: ref('AiMode'), needsHuman: bool(), handoffReason: orNull(ref('HandoffReason')), assignee: orNull(ref('PersonRef')), tags: arr(str({ maxLength: 40 }), { maxItems: 10 }), unreadCount: count(), language: str(), topic: orNull(ref('Topic')),
    lastMessage: orNull(all({ text: str(), direction: en(['IN', 'OUT', 'SYSTEM']), authorType: en(D.AUTHOR_TYPES), createdAt: dt() })), summary: orNull(ref('Summary')), createdAt: dt(), updatedAt: dt(), closedAt: orNull(dt()), windowExpiresAt: orNull({ ...dt(), description: 'Fin de la ventana de 24 h de WhatsApp. Después, solo plantillas.' }), version: int(),
  }),
  ConversationPage: all({ items: arr(ref('Conversation')), nextCursor: orNull(str({ description: 'Opaco. null en la última página.' })), counts: all({ PENDING: count(), OPEN: count(), CLOSED: count() }, { description: 'Totales con los mismos filtros, sin contar status.' }) }),
  ConversationUpdate: partial({ version: version(), aiMode: ref('AiMode'), tags: arr(str({ maxLength: 40 }), { maxItems: 10 }) }, ['version']),
  AssignmentInput: partial({ version: version(), assigneeId: orNull(str({ description: 'null libera la conversación.' })), note: orNull(str({ maxLength: 2000, description: 'Nota interna para quien la recibe.' })) }, ['version', 'assigneeId']),
  StatusInput: all({ version: version(), status: ref('ConversationStatus') }), ReadInput: all({ lastMessageId: orNull(str()) }), Summary: all({ text: str(), generatedAt: dt() }),
  SourceRef: all({ sourceId: str(), title: str() }),
  ToolCall: all({ code: en(D.ACTION_CODES), module: ref('Module'), kind: en(D.ACTION_KINDS), status: en(D.ACTION_STATUS), input: { type: 'object', additionalProperties: true }, result: orNull(str()) }),
  Suggestion: all({ id: str(), text: str(), unknown: bool({ description: 'La IA no tiene el dato: nunca se inventa.' }), sources: arr(ref('SourceRef')), tools: arr(ref('ToolCall')) }),
  Action: all({ id: str(), code: en(D.ACTION_CODES), module: ref('Module'), kind: en(D.ACTION_KINDS), status: en(D.ACTION_STATUS), input: { type: 'object', additionalProperties: true }, result: orNull(str()), decidedBy: orNull(ref('PersonRef')) }), DecisionInput: all({ decision: en(['APPROVE', 'REJECT']) }),
  AttachmentRef: all({ id: str(), fileName: str(), contentType: en(contentTypes), sizeBytes: count(), url: orNull(uri({ description: 'Firmada y de corta duración. null si todavía no está disponible.' })) }),
  AttachmentCreate: all({ purpose: en(ATTACHMENT_PURPOSES), fileName: str({ minLength: 1, maxLength: 160 }), contentType: en(contentTypes), sizeBytes: int({ minimum: 1, maximum: Math.max(...ATTACHMENT_PURPOSES.map((p) => ATTACHMENT_RULES[p].maxBytes)) }) }, { description: ATTACHMENT_PURPOSES.map((p) => `${p}: ${Object.values(ATTACHMENT_RULES[p].types).flat().join(', ')}, hasta ${ATTACHMENT_RULES[p].maxBytes / 1048576} MB`).join('. ') + '.' }),
  Attachment: all({ id: str(), purpose: en(ATTACHMENT_PURPOSES), fileName: str(), contentType: en(contentTypes), sizeBytes: count(), scanStatus: en(['PENDING', 'CLEAN', 'INFECTED']), uploadUrl: orNull(uri({ description: 'PUT directo al almacenamiento, sin Authorization. Un solo uso.' })), uploadExpiresAt: orNull(dt()) }),
  Message: all({
    id: str(), conversationId: str(), direction: en(['IN', 'OUT', 'SYSTEM']), author: all({ type: en(D.AUTHOR_TYPES), id: orNull(str()), name: orNull(str()) }), type: en(D.MESSAGE_TYPES), text: orNull(str({ description: 'Texto plano: el cliente lo escapa siempre.' })), attachments: arr(ref('AttachmentRef')), deliveryStatus: orNull(ref('DeliveryStatus')), attempt: int({ minimum: 1 }), error: orNull(all({ code: en(D.DELIVERY_ERRORS) })),
    sources: arr(ref('SourceRef')), action: orNull(ref('Action')), event: orNull(all({ code: en(D.TIMELINE_EVENTS), params: { type: 'object', additionalProperties: true } })), templateId: orNull(str()), clientMessageId: orNull(str()), createdAt: dt(),
  }),
  MessagePage: all({ items: arr(ref('Message')), hasMore: bool() }),
  MessageCreate: partial({ clientMessageId: str({ maxLength: 80, description: 'Une la respuesta y el evento SSE con el mensaje que ya se ve en pantalla.' }), text: str({ maxLength: 4000 }), attachmentIds: arr(str(), { maxItems: 5 }), templateId: str(), variables: mapOf(str(), { description: 'Valores de las variables de la plantilla.' }) }, ['clientMessageId'], { description: 'Texto y/o adjuntos, o bien templateId con variables.' }),
  Note: all({ id: str(), text: str(), author: ref('PersonRef'), createdAt: dt() }), NoteCreate: all({ text: str({ minLength: 1, maxLength: 2000 }) }),
  QuickReply: all({ id: str(), shortcut: str(), text: str(), version: int() }), QuickReplyInput: partial({ shortcut: str({ pattern: '^[a-z0-9-]{2,24}$' }), text: str({ minLength: 1, maxLength: 1000 }), version: version() }, ['shortcut', 'text'], { description: 'version solo al actualizar.' }),

  CrmCustomer: all({ id: str(), displayName: str(), email: orNull(str()), phone: orNull(str()), visits: count(), lastVisitAt: orNull(dt()), segment: orNull(str()) }),
  Contact: all({
    id: str(), displayName: str(), anonymous: bool(), email: orNull(str()), phone: orNull(str()), language: str(), tags: arr(str()), identities: arr(all({ channel: en([...D.CHANNELS, 'EMAIL', 'PHONE']), address: str(), verified: bool() })),
    link: all({ state: ref('LinkState'), evidence: orNull(en(D.LINK_EVIDENCE)), linkedAt: orNull(dt()), customer: orNull(ref('CrmCustomer')), suggestions: arr(all({ customer: ref('CrmCustomer'), evidence: en(['VERIFIED_PHONE', 'VERIFIED_EMAIL']) }), { description: 'Solo por teléfono o email verificados. Un nombre igual nunca se sugiere ni se vincula.' }) }),
    bookings: moduleBlock(all({ id: str(), at: dt(), partySize: int({ minimum: 1 }), status: en(['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW']), notes: orNull(str()) }), 'De Booking.'), orders: moduleBlock(all({ id: str(), number: str(), at: dt(), total: ref('Money'), status: str() }), 'De POS.'), loyalty: moduleBlock(all({ program: str(), points: count(), tier: orNull(str()), rewards: arr(str()) }), 'De Loyalty.'),
    consents: arr(ref('Consent')), interactions: arr(all({ conversationId: str(), channel: ref('Channel'), status: ref('ConversationStatus'), topic: orNull(ref('Topic')), at: dt() })), createdAt: dt(), version: int(),
  }),
  ContactUpdate: partial({ version: version(), displayName: str({ minLength: 1, maxLength: 120 }), email: orNull(str({ format: 'email' })), phone: orNull(str({ maxLength: 24 })), language: ref('Language'), tags: arr(str({ maxLength: 40 }), { maxItems: 10 }) }, ['version']),
  CrmLinkInput: all({ version: version(), customerId: str(), evidence: en(D.LINK_EVIDENCE, { description: 'MANUAL: lo decide una persona. Las demás exigen que el backend compruebe la prueba.' }) }),
  Consent: all({ channel: en(CONSENT_CHANNELS), status: en(D.CONSENT_STATUS), source: orNull(en(D.CONSENT_SOURCES)), evidence: orNull(str()), updatedAt: orNull(dt()) }), ConsentInput: partial({ status: en(['GRANTED', 'DENIED']), source: en(D.CONSENT_SOURCES), evidence: orNull(str({ maxLength: 500 })) }, ['status'], { description: 'source y evidence son obligatorios con GRANTED.' }),
  PrivacyJob: all({ id: str(), kind: en(['EXPORT', 'ERASURE']), contactId: str(), status: en(['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED']), createdAt: dt() }), ErasureInput: all({ confirmation: str({ description: 'Nombre del contacto, escrito a mano.' }) }),

  Assistant: all({ ...assistantFields, version: int() }), AssistantInput: all({ ...assistantFields, version: version() }),
  SimulationInput: all({ assistant: { ...ref('AssistantInput'), description: 'Configuración sin guardar.' }, messages: arr(all({ role: en(['CUSTOMER', 'ASSISTANT']), text: str({ maxLength: 4000 }) }), { minItems: 1, maxItems: 20 }) }),
  SimulationResult: all({ reply: str(), sources: arr(ref('SourceRef')), tools: arr(ref('ToolCall'), { description: 'Siempre SIMULATED: no se ejecuta nada.' }), handoffReason: orNull(ref('HandoffReason')), unknown: bool(), blocked: bool({ description: 'Se detectó un intento de cambiar las instrucciones.' }) }),
  KnowledgeSource: all({ id: str(), type: en(D.SOURCE_TYPES), ...sourceFields, fileName: orNull(str()), status: en(D.SOURCE_STATUS), itemCount: count(), error: orNull(all({ code: en(D.SOURCE_ERRORS) })), processedAt: orNull(dt()), updatedAt: dt(), version: int() }),
  KnowledgeSourceCreate: partial({ type: en(D.SOURCE_TYPES), ...sourceFields }, ['type', 'title'], { description: 'FAQ: question y content. TEXT, HOURS y POLICY: content. PDF y FILE: attachmentId. URL: url. PAGES y CATALOG: sincronizados, sin contenido.' }), KnowledgeSourceUpdate: partial({ version: version(), ...sourceFields }, ['version']),

  ChannelConfig: all({ code: ref('Channel'), status: ref('ChannelStatus'), simulated: bool({ description: 'true si no hay conexión real. En producción, false.' }), capabilities: arr(en(D.CHANNEL_CAPABILITIES)), identity: orNull(all({ displayName: str(), address: str(), avatarUrl: orNull(uri()) })), aiMode: orNull({ ...ref('AiMode'), description: 'null = el del asistente.' }), welcomeMessage: str({ maxLength: 500 }), useBusinessHours: bool(), hours: ref('WeekHours'), lastError: channelError, connectedAt: orNull(dt()), version: int() }),
  ChannelUpdate: partial({ version: version(), displayName: orNull(str({ maxLength: 60 })), aiMode: orNull(ref('AiMode')), welcomeMessage: str({ maxLength: 500 }), useBusinessHours: bool(), hours: ref('WeekHours') }, ['version']),
  ChannelConnection: all({ channel: ref('ChannelConfig'), redirectUrl: orNull(uri({ description: 'Alta guiada del proveedor (Embedded Signup de Meta), que vuelve al backend. Las credenciales nunca pasan por el navegador.' })) }),
  Widget: all({ ...widgetFields, allowedDomains: arr(str(), { description: 'El backend rechaza otros orígenes.' }), version: int() }), WidgetInput: all({ ...widgetFields, allowedDomains: arr(str({ pattern: '^(\\*\\.)?([A-Za-z0-9-]+\\.)+[A-Za-z]{2,}$' }), { maxItems: 20 }), version: version() }),
  Integration: all({ module: ref('Module'), status: en(D.INTEGRATION_STATUS), contracted: bool(), simulated: bool(), lastError: orNull(obj({ code: str(), at: dt() }, ['code'])), actions: arr(all({ code: en(D.ACTION_CODES), kind: en(D.ACTION_KINDS), enabled: bool(), requiresConfirmation: bool() })), executions30d: count(), version: int() }),
  IntegrationInput: all({ version: version(), active: bool(), actions: arr(all({ code: en(D.ACTION_CODES), enabled: bool(), requiresConfirmation: bool({ description: 'En SENSITIVE siempre queda en true.' }) })) }),
  Execution: all({ id: str(), module: ref('Module'), code: en(D.ACTION_CODES), status: en(D.ACTION_STATUS), conversationId: orNull(str()), errorCode: orNull(str()), durationMs: count(), at: dt() }),

  MessageTemplate: all({ id: str(), name: str(), channel: ref('Channel'), category: ref('MessageCategory'), language: ref('Language'), body: str(), status: en(D.TEMPLATE_STATUS), rejectionReason: orNull(str()), version: int(), createdAt: dt() }),
  MessageTemplateCreate: all({ name: str({ minLength: 1, maxLength: 80 }), channel: ref('Channel'), category: ref('MessageCategory'), language: ref('Language'), body: str({ minLength: 1, maxLength: 1024, description: `Variables admitidas: ${VARIABLES.join(', ')}. Las comerciales incluyen cómo darse de baja.` }) }),
  CampaignEstimateInput: all({ segmentId: str(), channel: ref('Channel'), category: ref('MessageCategory'), templateId: str() }),
  CampaignEstimate: all({ segmentSize: count(), validRecipients: count(), exclusions: arr(all({ reason: en(D.EXCLUSION_REASONS), count: count() })), estimatedCost: orNull(ref('Money')), costNote: orNull(str()) }),
  Campaign: all({ id: str(), name: str(), marketingCampaignId: orNull(str({ description: 'Campaña de Marketing a la que pertenece el envío.' })), segmentId: str(), segmentName: str(), channel: ref('Channel'), category: ref('MessageCategory'), templateId: str(), variables: mapOf(str()), status: en(D.CAMPAIGN_STATUS), scheduledAt: orNull(dt()), startedAt: orNull(dt()), finishedAt: orNull(dt()), estimatedCost: orNull(ref('Money')), totals: all(Object.fromEntries(['recipients', 'sent', 'delivered', 'read', 'replied', 'failed', 'retryable', 'optedOut'].map((k) => [k, count()]))), createdAt: dt(), version: int() }),
  CampaignCreate: partial({ name: str({ minLength: 1, maxLength: 80 }), segmentId: str(), channel: ref('Channel'), templateId: str(), variables: mapOf(str()), scheduledAt: orNull({ ...dt(), description: 'null = al confirmar.' }) }, ['name', 'segmentId', 'channel', 'templateId']), CampaignActionInput: all({ version: version(), action: en(D.CAMPAIGN_ACTIONS) }),
  Delivery: all({ id: str(), contactName: str(), addressMasked: str(), status: ref('DeliveryStatus'), errorCode: orNull(en(D.DELIVERY_ERRORS)), retryable: bool(), attempts: int({ minimum: 1 }), updatedAt: dt() }),
  AutomationTrigger: en(Object.keys(D.AUTOMATION_TRIGGERS)),
  Automation: all({ trigger: ref('AutomationTrigger'), category: ref('MessageCategory'), enabled: bool(), channel: ref('Channel'), templateId: orNull(str()), offsetMinutes: int({ description: 'Negativo = antes del suceso.' }), sent30d: count(), failed30d: count(), version: int() }),
  AutomationInput: partial({ version: version(), enabled: bool(), channel: ref('Channel'), templateId: orNull(str()), offsetMinutes: int() }, ['version', 'enabled', 'channel']),

  Metric: all({ value: { type: ['number', 'null'] }, previous: { type: ['number', 'null'], description: 'Periodo anterior de igual duración.' } }),
  Dashboard: all({ kpis: all(Object.fromEntries(['received', 'pending', 'resolved', 'aiHandledRate', 'firstResponseSeconds', 'bookings'].map((k) => [k, ref('Metric')]))), byChannel: arr(all({ channel: ref('Channel'), conversations: count() })), channels: arr(all({ code: ref('Channel'), status: ref('ChannelStatus'), simulated: bool() })), aiUsage: all({ used: count(), limit: orNull(count()) }), pendingConversations: arr(ref('Conversation'), { maxItems: 5 }) }),
  Stats: all({
    series: arr(all({ date: day(), conversations: count(), messages: count(), aiResolved: count(), handoffs: count() })), totals: all({ conversations: count(), messages: count(), aiResolvedRate: orNull(rate()), handoffs: count(), unresolved: count(), bookings: count(), actions: count(), actionErrors: count() }),
    responseTimes: all(Object.fromEntries(['firstResponseSeconds', 'aiSeconds', 'humanSeconds', 'resolutionMinutes'].map((k) => [k, orNull(count())]))), actions: arr(all({ code: en(D.ACTION_CODES), executions: count(), errors: count() })), campaigns: arr(all({ id: str(), name: str(), sent: count(), delivered: count(), read: count(), replied: count() })),
    aiUsage: all({ inputTokens: count(), outputTokens: count(), credits: count(), estimatedCost: orNull(ref('Money')) }), topics: arr(all({ topic: ref('Topic'), conversations: count() })),
    opportunities: all({ available: bool({ description: 'false = función futura; la interfaz lo dice.' }), items: arr(all({ kind: en(['UNCOVERED_QUESTION', 'MISSING_PRODUCT', 'LOST_BOOKING', 'RECURRING_COMPLAINT']), subject: str(), occurrences: count() })) }),
  }),
  Usage: all({ periodStart: dt(), periodEnd: dt(), limits: arr(all({ featureCode: ref('FeatureCode'), used: count(), limit: orNull(count()) })), costs: arr(all({ origin: en(D.COST_ORIGINS, { description: 'CONNECT: suscripción. AI: consumo de IA. PROVIDER: tarifas de WhatsApp.' }), quantity: orNull(count()), unit: orNull(en(['CREDIT', 'TEMPLATE_MESSAGE'])), cost: orNull(ref('Money')), estimated: bool() })) }),
  Settings: all({ ...settingsFields, version: int() }), SettingsInput: all({ ...settingsFields, version: version() }),
  AuditEntry: all({ id: str(), category: en(D.AUDIT_CATEGORIES), action: str({ examples: ['contact.linked'] }), actor: all({ type: en(['USER', 'AI', 'SYSTEM']), name: str() }), resourceId: orNull(str()), at: dt() }),
  EventTicket: all({ ticket: str({ description: 'De un solo uso. Va en la URL porque EventSource no admite cabeceras.' }), expiresInSeconds: int({ minimum: 1 }) }),

  PublicWidget: all({ ...widgetFields, assistantName: str(), discloseAi: bool(), aiActive: bool(), availability: all({ teamOnline: bool(), today: arr(ref('TimeRange')) }) }),
  PublicConversation: all({ status: en(['OPEN', 'CLOSED']), humanRequested: bool(), agentName: orNull(str({ description: 'Solo el nombre de pila.' })) }),
  PublicConversationStart: partial({ language: ref('Language'), privacyAccepted: { const: true }, pageUrl: uri({ description: 'Origen y ruta, sin parámetros.' }) }, ['language', 'privacyAccepted']), PublicConversationStarted: all({ visitorToken: str({ description: 'Opaco y de baja confianza: solo abre esta conversación.' }), conversation: ref('PublicConversation') }),
  PublicMessage: all({ id: str(), from: en(['VISITOR', 'ASSISTANT', 'AGENT']), authorName: orNull(str()), text: orNull(str()), attachments: arr(ref('AttachmentRef')), clientMessageId: orNull(str()), createdAt: dt() }), PublicMessageCreate: all({ text: str({ minLength: 1, maxLength: 1000 }), clientMessageId: str({ maxLength: 80 }) }),
  VerificationRequest: all({ value: { anyOf: [str({ format: 'email' }), str({ pattern: phone })], description: 'Email o teléfono.' } }), VerificationSent: all({ expiresInSeconds: int() }), VerificationConfirm: all({ code: str({ pattern: '^\\d{6}$' }) }), VerificationResult: all({ verified: bool({ description: 'Nunca revela si existe un cliente con ese dato.' }) }),

  ConversationEvent: event('connect.conversation.updated', all({ conversation: ref('Conversation') })), ConversationCreatedEvent: event('connect.conversation.created', all({ conversation: ref('Conversation') })),
  ConversationAssignedEvent: event('connect.conversation.assigned', all({ conversation: ref('Conversation'), previousAssigneeId: orNull(str()) })), HandoffRequestedEvent: event('connect.conversation.handoff_requested', all({ conversation: ref('Conversation'), reason: ref('HandoffReason') })),
  MessageCreatedEvent: event('connect.message.created', all({ message: ref('Message') })), MessageStatusEvent: event('connect.message.status_changed', all({ conversationId: str(), messageId: str(), deliveryStatus: ref('DeliveryStatus'), attempt: int(), error: orNull(all({ code: en(D.DELIVERY_ERRORS) })) })),
  ActionExecutedEvent: event('connect.assistant.action_executed', all({ conversationId: str(), messageId: str(), action: ref('Action') })), ChannelStatusEvent: event('connect.channel.status_changed', all({ code: ref('Channel'), status: ref('ChannelStatus'), lastError: channelError })),
  PublicMessageEvent: event('connect.public.message_created', all({ message: ref('PublicMessage') }), true), PublicConversationEvent: event('connect.public.conversation_updated', ref('PublicConversation'), true),
};
export const EVENT_SCHEMAS = Object.fromEntries(Object.entries(schemas).filter(([n]) => /Event$/.test(n)).map(([n, s]) => [s.properties.type.const, n]));

// ---------- Parámetros y respuestas ----------
const parameters = {
  Organization: { name: 'X-Organization-Id', in: 'header', required: true, schema: str(), description: 'Organización activa. El servidor comprueba que la persona pertenece a ella.' },
  IdempotencyKey: { name: 'Idempotency-Key', in: 'header', required: true, schema: str({ maxLength: 80 }), description: 'Misma clave en cada reintento de la misma acción. Se recuerda 24 h. Con otro cuerpo: 409 IDEMPOTENCY_CONFLICT.' },
  VisitorToken: { name: 'X-Visitor-Token', in: 'header', required: true, schema: str(), description: 'Token opaco del visitante, obtenido al abrir la conversación.' },
  AcceptLanguage: { name: 'Accept-Language', in: 'header', schema: ref('Language') },
  Page: { name: 'page', in: 'query', schema: int({ minimum: 0, default: 0 }) }, Size: { name: 'size', in: 'query', schema: int({ minimum: 1, maximum: 100, default: 25 }) },
  Establishment: { name: 'establishmentId', in: 'query', schema: str(), description: 'Sin él, todos los establecimientos.' }, From: { name: 'from', in: 'query', schema: day(), description: 'Día inicial, en la zona del negocio.' }, To: { name: 'to', in: 'query', schema: day(), description: 'Día final, incluido.' },
};
const STATUS = { BadRequest: [400, 'Petición mal formada', 'VALIDATION_ERROR'], Unauthorized: [401, 'Sesión o token no válidos', 'UNAUTHORIZED'], PlanLimit: [402, 'Límite del plan o función no incluida', 'PLAN_LIMIT'], Forbidden: [403, 'Falta un permiso o el origen no está autorizado', 'FORBIDDEN'], NotFound: [404, 'No existe o es de otra organización', 'NOT_FOUND'], Conflict: [409, 'Conflicto de versión o de estado', 'VERSION_CONFLICT'], TooLarge: [413, 'Archivo demasiado grande', 'FILE_TOO_LARGE'], Unprocessable: [422, 'Datos no válidos', 'VALIDATION_ERROR'], RateLimited: [429, 'Demasiadas peticiones', 'RATE_LIMITED'], Internal: [500, 'Error interno', 'INTERNAL'], Unavailable: [503, 'Un servicio necesario no responde', 'UNAVAILABLE'] };
const DETAILS = { Conflict: { currentVersion: 8 }, Unprocessable: { fields: [{ field: 'name', code: 'REQUIRED' }] }, PlanLimit: { feature: 'connect.channels.max', limit: 2 } };
const responses = Object.fromEntries(Object.entries(STATUS).map(([k, [, description, code]]) => [k, { description, ...(k === 'RateLimited' ? { headers: { 'Retry-After': { schema: int() } } } : {}), content: json(ref('ErrorResponse'), { error: { code, message: description, details: DETAILS[k] || null } }) }]));
const P = (n) => ({ $ref: `#/components/parameters/${n}` });
const q = (name, schema, description) => ({ name, in: 'query', schema, ...(description ? { description } : {}) });
const PARAM = { module: 'Module', trigger: 'AutomationTrigger' };
const pathSchema = (n) => (n === 'code' ? ref('Channel') : n === 'channel' ? en(CONSENT_CHANNELS) : PARAM[n] ? ref(PARAM[n]) : str());

/** op(método, ruta, servicio, etiqueta, resumen, { perm, res, body, idem, query, errors, status, public, visitor, … }) */
const paths = {};
function op(method, path, service, tag, summary, o = {}) {
  const pub = !!o.public;
  const errors = new Set([...(pub ? (o.visitor ? ['Unauthorized'] : ['Forbidden']) : ['Unauthorized', 'Forbidden']), ...(path.includes('{') ? ['NotFound'] : []), ...(o.body ? ['BadRequest', 'Unprocessable'] : []), ...(o.idem ? ['Conflict'] : []), ...(o.errors || []), ...(pub ? ['RateLimited'] : []), 'Internal']);
  const status = o.status || (o.res || o.sse ? 200 : 204); const operationId = o.id || service.replace(/Service\b/, '').replace(/\.(\w)/, (_, c) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase());
  (paths[path] = paths[path] || {})[method.toLowerCase()] = {
    operationId, tags: [tag], summary, ...(o.desc ? { description: o.desc } : {}), ...(pub ? { 'x-client': 'widget' } : service ? { 'x-service': service } : {}), ...(pub || !service ? { 'x-infrastructure': true } : {}), ...(o.perm ? { 'x-permission': o.perm } : {}), ...(o.sse ? { 'x-sse-events': Object.fromEntries(o.sse.map((t) => [t, ref(EVENT_SCHEMAS[t])])) } : {}), ...(o.security ? { security: o.security } : pub ? { security: [] } : {}),
    parameters: [...(pub || o.noOrg ? [] : [P('Organization')]), ...(o.visitor ? [P('VisitorToken')] : []), ...[...path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: 'path', required: true, schema: pathSchema(m[1]) })), ...(o.idem ? [P('IdempotencyKey')] : []), ...(o.sse ? [] : [P('AcceptLanguage')]), ...(o.query || [])],
    ...(o.body ? { requestBody: { required: true, content: json(ref(o.body), o.example) } } : {}),
    responses: { [status]: o.sse ? { description: 'Stream abierto', content: { 'text/event-stream': { schema: str(), example: o.streamExample } } } : o.res ? { description: 'Correcto', content: json(typeof o.res === 'string' ? ref(o.res) : o.res, o.resExample) } : { description: 'Hecho, sin contenido' }, ...Object.fromEntries([...errors].map((n) => [String(STATUS[n][0]), { $ref: `#/components/responses/${n}` }]).sort(([a], [b]) => a - b)) },
  };
}

// ---------- Operaciones ----------
const CX = 'Contexto'; const CV = 'Conversaciones'; const CT = 'Contactos'; const AI = 'Asistente'; const KB = 'Conocimiento'; const CH = 'Canales'; const IN = 'Integraciones'; const CP = 'Envíos y automatizaciones'; const ST = 'Estadísticas'; const SE = 'Configuración'; const RT = 'Tiempo real'; const PU = 'Widget público';
const cv = '/connect/conversations'; const one = cv + '/{id}'; const ct = '/connect/contacts/{id}'; const ks = '/connect/knowledge-sources'; const cp = '/connect/campaigns'; const W = { perm: 'connect.campaigns' };
const paged = [P('Page'), P('Size')]; const range = [P('Establishment'), P('From'), P('To')];

op('GET', '/connect/context', 'ContextService.get', CX, 'Organización, permisos, plan y consumo', { res: 'Context', desc: 'Primera llamada de cada página. Basta con tener sesión; el resto exige el permiso de x-permission.' });
op('GET', '/connect/team', 'ContextService.team', CX, 'Personas a las que se puede asignar', { perm: 'connect.read', res: arr(ref('TeamMember')) });

op('GET', cv, 'ConversationService.list', CV, 'Lista con filtros y contadores', { perm: 'connect.read', res: 'ConversationPage', query: [q('status', ref('ConversationStatus')), q('channel', ref('Channel')), q('assignee', str(), 'me, none o el id de una persona.'), q('mode', ref('AiMode')), q('tag', str()), q('unread', bool()), q('needsHuman', bool()), q('contactId', str()), P('Establishment'), q('q', str({ maxLength: 120 }), 'Nombre, teléfono o texto de los mensajes.'), q('cursor', str(), 'nextCursor de la página anterior.'), q('size', int({ minimum: 1, maximum: 50, default: 25 }))], desc: 'Orden: actividad más reciente primero. Se pagina con cursor porque la lista cambia en vivo.' });
op('GET', one, 'ConversationService.get', CV, 'Una conversación', { perm: 'connect.read', res: 'Conversation' });
op('PATCH', one, 'ConversationService.update', CV, 'Cambia el modo de IA o las etiquetas', { perm: 'connect.reply', res: 'Conversation', body: 'ConversationUpdate', errors: ['Conflict', 'PlanLimit'], example: { aiMode: 'COPILOT', version: 7 }, desc: 'AUTO exige la función connect.ai.auto (402) y quita la marca de atención humana.' });
op('POST', one + '/assignment', 'ConversationService.assign', CV, 'Asigna, transfiere o libera', { perm: 'connect.assign', res: 'Conversation', body: 'AssignmentInput', errors: ['Conflict'], example: { assigneeId: 'u_marcos', note: 'Pide mesa en terraza', version: 7 }, desc: 'Al asignar a una persona, AUTO pasa a COPILOT.' });
op('POST', one + '/status', 'ConversationService.setStatus', CV, 'Cierra o reabre', { perm: 'connect.reply', res: 'Conversation', body: 'StatusInput', errors: ['Conflict'], example: { status: 'CLOSED', version: 7 } });
op('POST', one + '/read', 'ConversationService.markRead', CV, 'Marca como leída', { perm: 'connect.read', res: 'Conversation', body: 'ReadInput', desc: 'Idempotente. Solo cuenta hasta lastMessageId: lo que llegue después sigue sin leer.' });
op('POST', one + '/summary', 'ConversationService.summarize', CV, 'Resume con IA', { perm: 'connect.reply', res: 'Summary', errors: ['Conflict', 'PlanLimit', 'Unavailable'], desc: 'Consume créditos de IA. Sin mensajes del cliente: 409 NOTHING_TO_SUMMARIZE.' });
op('POST', one + '/suggestions', 'ConversationService.suggest', CV, 'Propone una respuesta', { perm: 'connect.reply', res: 'Suggestion', errors: ['Conflict', 'PlanLimit', 'Unavailable'], desc: 'No envía nada: la persona la revisa y la edita. Consume créditos de IA.' });
op('POST', one + '/actions/{actionId}/decision', 'ConversationService.decideAction', CV, 'Aprueba o rechaza una acción de la IA', { perm: 'connect.reply', res: 'Message', body: 'DecisionInput', errors: ['Conflict', 'Unavailable'], example: { decision: 'APPROVE' }, desc: 'El backend vuelve a comprobar identidad (409 IDENTITY_NOT_VERIFIED), permisos y disponibilidad en el módulo antes de ejecutar.' });
op('GET', one + '/messages', 'MessageService.list', CV, 'Mensajes y línea de tiempo', { perm: 'connect.read', res: 'MessagePage', query: [q('before', str(), 'Id de mensaje: devuelve los anteriores.'), q('size', int({ minimum: 1, maximum: 100, default: 50 }))], desc: 'Del más antiguo al más reciente.' });
op('POST', one + '/messages', 'MessageService.send', CV, 'Envía un mensaje', { perm: 'connect.reply', status: 202, res: 'Message', body: 'MessageCreate', idem: true, errors: ['PlanLimit'], example: { text: 'Hola, os esperamos a las 14:30.', attachmentIds: [], clientMessageId: '0b7f4c1e-9f5e-4b7a-8a3f-3f0a7c1f2d11' }, desc: 'Queda en cola (QUEUED); el avance llega por SSE. 409: WINDOW_CLOSED fuera de las 24 h sin plantilla, CONSENT_REQUIRED en plantilla comercial, CHANNEL_NOT_CONNECTED, CONVERSATION_CLOSED.' });
op('POST', one + '/messages/{messageId}/retry', 'MessageService.retry', CV, 'Reintenta un mensaje fallido', { perm: 'connect.reply', status: 202, res: 'Message', idem: true });
op('GET', one + '/notes', 'NoteService.list', CV, 'Notas internas', { perm: 'connect.read', res: arr(ref('Note')), desc: 'Nunca se envían al cliente ni al widget.' });
op('POST', one + '/notes', 'NoteService.create', CV, 'Añade una nota', { perm: 'connect.reply', status: 201, res: 'Note', body: 'NoteCreate', idem: true });
op('DELETE', one + '/notes/{noteId}', 'NoteService.remove', CV, 'Elimina una nota', { perm: 'connect.reply' });
op('GET', '/connect/quick-replies', 'QuickReplyService.list', CV, 'Respuestas rápidas', { perm: 'connect.read', res: arr(ref('QuickReply')) });
op('POST', '/connect/quick-replies', 'QuickReplyService.create', CV, 'Crea una respuesta rápida', { perm: 'connect.settings', status: 201, res: 'QuickReply', body: 'QuickReplyInput', idem: true, example: { shortcut: 'horario', text: 'Abrimos de martes a domingo, de 13:00 a 23:30.' } });
op('PUT', '/connect/quick-replies/{id}', 'QuickReplyService.update', CV, 'Cambia una respuesta rápida', { perm: 'connect.settings', res: 'QuickReply', body: 'QuickReplyInput', errors: ['Conflict'] });
op('DELETE', '/connect/quick-replies/{id}', 'QuickReplyService.remove', CV, 'Elimina una respuesta rápida', { perm: 'connect.settings' });
op('POST', '/connect/attachments', 'AttachmentService.create', CV, 'Da de alta un archivo', { perm: 'connect.read', status: 201, res: 'Attachment', body: 'AttachmentCreate', idem: true, errors: ['TooLarge'], example: { purpose: 'MESSAGE', fileName: 'menu-grupos.pdf', contentType: 'application/pdf', sizeBytes: 184320 }, desc: 'Después el navegador sube el contenido con PUT a uploadUrl. El backend comprueba el tipo real y lo analiza antes de dejar usarlo. Cada purpose exige además su permiso: MESSAGE connect.reply, KNOWLEDGE connect.knowledge, BRANDING connect.channels.' });

op('GET', ct, 'ContactService.get', CT, 'Ficha del contacto', { perm: 'connect.read', res: 'Contact', desc: 'Reservas, pedidos y puntos los lee el backend de cada módulo, solo si está activo y el contacto está vinculado.' });
op('PATCH', ct, 'ContactService.update', CT, 'Corrige los datos', { perm: 'connect.contacts', res: 'Contact', body: 'ContactUpdate', errors: ['Conflict'] });
op('GET', '/connect/crm-customers', 'ContactService.searchCrm', CT, 'Busca clientes en CRM', { perm: 'connect.contacts', res: all({ items: arr(ref('CrmCustomer'), { maxItems: 8 }) }), query: [{ ...q('q', str({ minLength: 2, maxLength: 80 })), required: true }] });
op('PUT', ct + '/crm-link', 'ContactService.link', CT, 'Vincula con un cliente del CRM', { perm: 'connect.contacts', res: 'Contact', body: 'CrmLinkInput', errors: ['Conflict'], example: { customerId: 'crm_carmen', evidence: 'VERIFIED_PHONE', version: 1 }, desc: 'Siempre lo decide una persona o una prueba verificada. 409 IDENTITY_NOT_VERIFIED si la prueba no coincide.' });
op('DELETE', ct + '/crm-link', 'ContactService.unlink', CT, 'Deshace el vínculo', { perm: 'connect.contacts', res: 'Contact' });
op('PUT', ct + '/consents/{channel}', 'ContactService.setConsent', CT, 'Registra o retira el consentimiento', { perm: 'connect.contacts', res: 'Contact', body: 'ConsentInput', example: { status: 'GRANTED', source: 'IN_PERSON', evidence: 'Hoja firmada el 3 de marzo' } });
op('POST', ct + '/exports', 'ContactService.requestExport', CT, 'Pide la exportación de datos (RGPD)', { perm: 'connect.settings', status: 202, res: 'PrivacyJob', idem: true });
op('POST', ct + '/erasures', 'ContactService.requestErasure', CT, 'Pide la supresión de datos (RGPD)', { perm: 'connect.settings', status: 202, res: 'PrivacyJob', body: 'ErasureInput', idem: true, desc: 'No se puede deshacer. Conserva solo lo que la ley obliga a guardar.' });

op('GET', '/connect/assistant', 'AssistantService.get', AI, 'Configuración', { perm: 'connect.read', res: 'Assistant' });
op('PUT', '/connect/assistant', 'AssistantService.save', AI, 'Guarda la configuración', { perm: 'connect.assistant', res: 'Assistant', body: 'AssistantInput', errors: ['Conflict', 'PlanLimit'] });
op('POST', '/connect/assistant/simulations', 'AssistantService.simulate', AI, 'Prueba sin guardar', { perm: 'connect.assistant', res: 'SimulationResult', body: 'SimulationInput', errors: ['PlanLimit', 'Unavailable'], desc: 'No crea conversaciones ni ejecuta acciones. El proveedor, el modelo y el prompt final no salen del backend.' });

op('GET', ks, 'KnowledgeService.list', KB, 'Fuentes', { perm: 'connect.read', res: pageOf(ref('KnowledgeSource')), query: [q('type', en(D.SOURCE_TYPES)), q('status', en(D.SOURCE_STATUS)), q('q', str({ maxLength: 120 })), ...paged] });
op('POST', ks, 'KnowledgeService.create', KB, 'Añade una fuente', { perm: 'connect.knowledge', status: 201, res: 'KnowledgeSource', body: 'KnowledgeSourceCreate', idem: true, errors: ['PlanLimit'], example: { type: 'FAQ', title: 'Mascotas', question: '¿Admitís perros?', content: 'Sí, en la terraza.', enabled: true }, desc: 'Se procesa en segundo plano. Las URL se descargan desde el backend con protección SSRF. 409 MODULE_REQUIRED si falta el módulo de origen.' });
op('PUT', ks + '/{id}', 'KnowledgeService.update', KB, 'Cambia una fuente', { perm: 'connect.knowledge', res: 'KnowledgeSource', body: 'KnowledgeSourceUpdate', errors: ['Conflict'], desc: 'Los campos ausentes no cambian. Si cambia el contenido, se vuelve a procesar.' });
op('DELETE', ks + '/{id}', 'KnowledgeService.remove', KB, 'Elimina una fuente', { perm: 'connect.knowledge' });
op('POST', ks + '/{id}/reprocess', 'KnowledgeService.reprocess', KB, 'Vuelve a procesar', { perm: 'connect.knowledge', status: 202, res: 'KnowledgeSource', idem: true });

op('GET', '/connect/channels', 'ChannelService.list', CH, 'Canales y su estado', { perm: 'connect.read', res: arr(ref('ChannelConfig')) });
op('PUT', '/connect/channels/{code}', 'ChannelService.save', CH, 'Guarda la configuración', { perm: 'connect.channels', res: 'ChannelConfig', body: 'ChannelUpdate', errors: ['Conflict', 'PlanLimit'] });
op('POST', '/connect/channels/{code}/connect', 'ChannelService.connect', CH, 'Empieza la conexión', { perm: 'connect.channels', status: 202, res: 'ChannelConnection', idem: true, errors: ['PlanLimit'], desc: 'Pasa a CONNECTING; el resultado llega por SSE. 409 CHANNEL_NOT_AVAILABLE en los canales futuros.' });
op('POST', '/connect/channels/{code}/disconnect', 'ChannelService.disconnect', CH, 'Desconecta', { perm: 'connect.channels', res: 'ChannelConfig', errors: ['Conflict'], desc: 'Revoca las credenciales en el backend. Las conversaciones se conservan.' });
op('GET', '/connect/widget', 'WidgetService.get', CH, 'Configuración del widget', { perm: 'connect.read', res: 'Widget' });
op('PUT', '/connect/widget', 'WidgetService.save', CH, 'Guarda el widget', { perm: 'connect.channels', res: 'Widget', body: 'WidgetInput', errors: ['Conflict'], desc: 'widgetKey no se puede cambiar.' });

op('GET', '/connect/integrations', 'IntegrationService.list', IN, 'Módulos y acciones permitidas', { perm: 'connect.read', res: arr(ref('Integration')) });
op('PUT', '/connect/integrations/{module}', 'IntegrationService.save', IN, 'Activa el módulo y elige sus acciones', { perm: 'connect.integrations', res: 'Integration', body: 'IntegrationInput', errors: ['Conflict'], example: { active: true, actions: [{ code: 'booking.availability.read', enabled: true, requiresConfirmation: false }], version: 1 }, desc: '409 MODULE_REQUIRED si no está contratado.' });
op('GET', '/connect/integrations/{module}/executions', 'IntegrationService.executions', IN, 'Últimas ejecuciones', { perm: 'connect.read', res: pageOf(ref('Execution')), query: paged });

op('GET', '/connect/message-templates', 'TemplateService.list', CP, 'Plantillas', { perm: 'connect.read', res: arr(ref('MessageTemplate')), query: [q('channel', ref('Channel')), q('status', en(D.TEMPLATE_STATUS))] });
op('POST', '/connect/message-templates', 'TemplateService.create', CP, 'Crea una plantilla y la envía a revisión', { ...W, status: 201, res: 'MessageTemplate', body: 'MessageTemplateCreate', idem: true, example: { name: 'Recordatorio', channel: 'WHATSAPP', category: 'OPERATIONAL', language: 'es', body: 'Hola, {{first_name}}. Te esperamos el {{booking_date}}.' } });
op('DELETE', '/connect/message-templates/{id}', 'TemplateService.remove', CP, 'Elimina una plantilla', { ...W, errors: ['Conflict'], desc: '409 TEMPLATE_IN_USE si la usa una automatización o un envío pendiente.' });
op('GET', cp, 'CampaignService.list', CP, 'Envíos', { perm: 'connect.read', res: pageOf(ref('Campaign')), query: [q('status', en(D.CAMPAIGN_STATUS)), P('Establishment'), ...paged] });
op('POST', cp, 'CampaignService.create', CP, 'Prepara un envío', { ...W, status: 201, res: 'Campaign', body: 'CampaignCreate', idem: true, errors: ['PlanLimit'], example: { name: 'Menú de temporada', segmentId: 'seg_regular', channel: 'WHATSAPP', templateId: 'tp_autumn', variables: { link: 'https://skr.at/demo-menu' }, scheduledAt: null }, desc: 'Nace en DRAFT: no sale ningún mensaje hasta SCHEDULE. 409 NO_RECIPIENTS si nadie puede recibirlo.' });
op('POST', cp + '/estimate', 'CampaignService.estimate', CP, 'Destinatarios válidos y coste estimado', { ...W, res: 'CampaignEstimate', body: 'CampaignEstimateInput', errors: ['NotFound'] });
op('GET', cp + '/{id}', 'CampaignService.get', CP, 'Un envío', { perm: 'connect.read', res: 'Campaign' });
op('POST', cp + '/{id}/actions', 'CampaignService.action', CP, 'Confirma, pausa, reanuda o cancela', { ...W, res: 'Campaign', body: 'CampaignActionInput', errors: ['Conflict', 'PlanLimit'], example: { action: 'SCHEDULE', version: 1 }, desc: 'Transiciones: ' + Object.entries(D.CAMPAIGN_TRANSITIONS).filter(([, v]) => v.length).map(([k, v]) => `${k} → ${v.join(' o ')}`).join('; ') + '. El consentimiento se comprueba otra vez al enviar cada mensaje. Pausar y cancelar no exigen la función en el plan.' });
op('GET', cp + '/{id}/deliveries', 'CampaignService.deliveries', CP, 'Entregas', { perm: 'connect.read', res: pageOf(ref('Delivery')), query: [q('status', ref('DeliveryStatus')), ...paged] });
op('POST', cp + '/{id}/retries', 'CampaignService.retry', CP, 'Reintenta los fallos recuperables', { ...W, status: 202, res: 'Campaign', idem: true, desc: `Solo ${D.RETRYABLE_ERRORS.join(', ')}. Los demás volverían a fallar.` });
op('GET', '/connect/automations', 'AutomationService.list', CP, 'Automatizaciones', { perm: 'connect.read', res: arr(ref('Automation')) });
op('PUT', '/connect/automations/{trigger}', 'AutomationService.save', CP, 'Activa y configura', { ...W, res: 'Automation', body: 'AutomationInput', errors: ['Conflict', 'PlanLimit'], example: { enabled: true, channel: 'WHATSAPP', templateId: 'tp_reminder', offsetMinutes: -1440, version: 1 } });

op('GET', '/connect/dashboard', 'StatsService.dashboard', ST, 'Resumen del periodo', { perm: 'connect.read', res: 'Dashboard', query: range });
op('GET', '/connect/stats', 'StatsService.get', ST, 'Estadísticas del periodo', { perm: 'connect.stats', res: 'Stats', query: [...range, q('channel', ref('Channel'))] });
op('GET', '/connect/usage', 'SettingsService.usage', SE, 'Consumo y costes del mes', { perm: 'connect.read', res: 'Usage', desc: 'Separa lo que cobra Connect, la IA y el proveedor del canal.' });
op('GET', '/connect/settings', 'SettingsService.get', SE, 'Ajustes', { perm: 'connect.read', res: 'Settings' });
op('PUT', '/connect/settings', 'SettingsService.save', SE, 'Guarda los ajustes', { perm: 'connect.settings', res: 'Settings', body: 'SettingsInput', errors: ['Conflict'] });
op('GET', '/connect/audit-log', 'SettingsService.audit', SE, 'Registro de actividad', { perm: 'connect.audit', res: pageOf(ref('AuditEntry')), query: [q('category', en(D.AUDIT_CATEGORIES)), ...paged] });

op('POST', '/connect/events/ticket', 'RealtimeService.ticket', RT, 'Pide un ticket para el stream', { perm: 'connect.read', res: 'EventTicket' });
const stream = [{ ...q('ticket', str()), required: true }, q('lastEventId', str(), 'Último cursor recibido. El servidor reenvía lo posterior o avisa con stream.resync_required.')];
const line = (type) => `id: 1042\nevent: ${type}\ndata: {"id":"evt_1042","type":"${type}","version":1,"occurredAt":"2026-01-15T12:30:00Z","data":{}}\n\nevent: heartbeat\ndata: {}`;
op('GET', '/connect/events', null, RT, 'Stream de eventos del panel (SSE)', { id: 'connectEvents', noOrg: true, security: [], sse: EVENT_TYPES, query: stream, streamExample: line('connect.message.created'), desc: 'El ticket identifica a la persona y a la organización. Además de x-sse-events, el stream manda heartbeat (cada 20 s) y stream.resync_required, sin id. Ver docs/sse-events.md.' });

const pc = '/public/connect/conversation'; const wk = '/public/connect/widgets/{widgetKey}'; const V = { public: true, visitor: true };
op('GET', wk, null, PU, 'Aspecto y disponibilidad', { id: 'publicWidget', public: true, res: 'PublicWidget', errors: ['Conflict'], desc: 'El backend comprueba el origen con los dominios permitidos. 409 CHANNEL_NOT_CONNECTED si el chat está apagado.' });
op('POST', wk + '/conversations', null, PU, 'Abre una conversación', { id: 'publicStartConversation', public: true, status: 201, res: 'PublicConversationStarted', body: 'PublicConversationStart', idem: true, example: { language: 'es', privacyAccepted: true, pageUrl: 'https://elfaro.example/' } });
op('GET', pc, null, PU, 'Estado de la conversación', { id: 'publicConversation', ...V, res: 'PublicConversation' });
op('GET', pc + '/messages', null, PU, 'Últimos 100 mensajes', { id: 'publicMessages', ...V, res: all({ items: arr(ref('PublicMessage'), { maxItems: 100 }) }) });
op('POST', pc + '/messages', null, PU, 'Escribe un mensaje', { id: 'publicSendMessage', ...V, status: 201, res: 'PublicMessage', body: 'PublicMessageCreate', idem: true });
op('POST', pc + '/handoff', null, PU, 'Pide hablar con una persona', { id: 'publicHandoff', ...V, res: 'PublicConversation' });
op('POST', pc + '/verification', null, PU, 'Pide un código por email o SMS', { id: 'publicVerification', ...V, status: 202, res: 'VerificationSent', body: 'VerificationRequest', desc: 'La respuesta es la misma exista o no un cliente con ese dato.' });
op('POST', pc + '/verification/confirm', null, PU, 'Confirma el código', { id: 'publicVerificationConfirm', ...V, res: 'VerificationResult', body: 'VerificationConfirm', errors: ['Conflict'], desc: 'Cinco intentos por código. Solo vincula con el CRM si el dato verificado pertenece a un único cliente.' });
op('POST', pc + '/events/ticket', null, PU, 'Pide un ticket para el stream', { id: 'publicEventsTicket', ...V, res: 'EventTicket' });
op('GET', '/public/connect/events', null, PU, 'Stream de eventos del widget (SSE)', { id: 'publicEvents', public: true, sse: PUBLIC_EVENT_TYPES, query: stream, streamExample: line('connect.public.message_created'), errors: ['Unauthorized'], desc: 'Solo su propia conversación, sin notas ni datos internos.' });

// ---------- Lo que se pide a otros módulos ----------
const ext = (module, method, path, service, contract) => ({ module, method, path, service, contract });
export const EXTERNAL = [
  ext('MARKETING', 'GET', '/crm/segments', 'SegmentService.list', 'marketing/openapi.yaml'),
  ext('BILLING', 'GET', '/plans', 'PlanService.list', 'billing/openapi.yaml'), ext('BILLING', 'POST', '/subscription/checkout', 'SubscriptionService.checkout', 'billing/openapi.yaml'), ext('BILLING', 'POST', '/subscription/portal', 'SubscriptionService.portal', 'billing/openapi.yaml'),
  ...[['GET', '/auth/me'], ['POST', '/auth/logout'], ['POST', '/auth/refresh'], ['POST', '/auth/sso/code'], ['POST', '/auth/sso/exchange']].map(([m, p]) => ext('ACCOUNT', m, p, null, 'sesión única de skrat.me (js/api.js)')),
];

export const spec = {
  openapi: '3.1.0',
  info: { title: 'skrat.me Connect API', version: '1.0.0', description: `Contrato del centro de comunicaciones, obtenido del frontend de connect.skrat.me.

Convenciones:
- Privado: rutas /connect, con Authorization Bearer (sesión única de skrat.me) y X-Organization-Id. El permiso de cada operación está en x-permission.
- Público: rutas /public/connect, sin sesión del negocio, con límite de peticiones y control de origen. Son otro cliente y otra superficie: nunca devuelven datos internos.
- Concurrencia: las escrituras llevan version; si no es la actual, 409 VERSION_CONFLICT con details.currentVersion.
- Idempotencia: Idempotency-Key en todo lo que crea, envía o reintenta. Misma clave con otro cuerpo, 409 IDEMPOTENCY_CONFLICT.
- Listas: page y size, salvo conversaciones y mensajes, que usan cursor porque cambian en vivo.
- Errores: ErrorResponse. La interfaz traduce por code; message es para diagnóstico.
- Importes en céntimos, fechas en UTC (ISO 8601) y horarios en la zona del negocio.
- Tiempo real: el navegador recibe por SSE y ordena por REST. Los eventos de cada stream están en x-sse-events.
- El backend decide siempre: identidad, permisos, consentimiento, disponibilidad y ejecución. La interfaz solo los explica.
- Los límites salen de los entitlements de la suscripción común; aquí no se fija ninguno ni ningún precio.
- x-external-operations cita lo que el navegador pide a otros módulos.` },
  servers: [{ url: 'https://api.skrat.me/v1', description: 'Producción' }], security: [{ bearerAuth: [] }],
  tags: [[CX, 'Sesión, organización y plan'], [CV, 'Bandeja, mensajes, notas y archivos'], [CT, 'Ficha, vínculo con CRM, consentimiento y RGPD'], [AI, 'Configuración y pruebas'], [KB, 'Fuentes que usa el asistente'], [CH, 'Canales y widget'], [IN, 'Acciones sobre otros módulos'], [CP, 'Plantillas, envíos y automatizaciones'], [ST, 'Datos agregados'], [SE, 'Ajustes, consumo y registro'], [RT, 'Eventos del panel'], [PU, 'Lo que usa el widget en la web del negocio']].map(([name, description]) => ({ name, description })),
  paths, 'x-external-operations': EXTERNAL,
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } }, parameters, responses, schemas },
};
