/** [SOLO DEMO] Datos ficticios de un restaurante. Fechas relativas al momento en que se crea la demo. */
import { MODULES, MODULE_ACTIONS, AUTOMATION_TRIGGERS } from '../domain/connect.js';

const MIN = 6e4; const HOUR = 36e5; const DAY = 864e5;
const ago = (ms) => new Date(Date.now() - ms).toISOString(); const ahead = (ms) => ago(-ms);
/** Un día relativo a hoy a una hora de servicio. */
const at = (days, h, m = 0) => { const d = new Date(Date.now() + days * 864e5); d.setHours(h, m, 0, 0); return d.toISOString(); };
export const DEMO_ORGS = [
  { id: 'org_elfaro', name: 'Bistró El Faro', plan: 'provisional-2', establishments: [{ id: 'est_puerto', name: 'El Faro · Puerto' }, { id: 'est_centro', name: 'El Faro · Centro' }], modules: { BOOKING: 'ACTIVE', MENU: 'ACTIVE', PAGES: 'ACTIVE', POS: 'INACTIVE', ASSIST: 'ACTIVE', CRM: 'ACTIVE', LOYALTY: 'ACTIVE', MARKETING: 'ACTIVE', BILLING: 'NOT_CONTRACTED' } },
  { id: 'org_aurora', name: 'Café Aurora', plan: 'provisional-1', establishments: [{ id: 'est_aurora', name: 'Café Aurora' }], modules: { PAGES: 'ACTIVE' } },
];
export const TEAM = [{ id: 'u_laura', name: 'Laura Demo', role: 'OWNER', online: true }, { id: 'u_marcos', name: 'Marcos Rey', role: 'AGENT', online: true }, { id: 'u_ines', name: 'Inés Soto', role: 'MANAGER', online: false }];

const week = (open, close) => [1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, closed: day === 1, ranges: day === 1 ? [] : [{ from: open, to: close }] }));
const always = () => [1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, closed: false, ranges: [{ from: '00:00', to: '23:59' }] }));
const CAPS = { WEBCHAT: ['TEXT', 'ATTACHMENTS', 'DELIVERY_RECEIPTS', 'QUICK_ACTIONS'], WHATSAPP: ['TEXT', 'ATTACHMENTS', 'TEMPLATES', 'DELIVERY_RECEIPTS', 'READ_RECEIPTS', 'PROACTIVE'], INSTAGRAM: ['TEXT', 'ATTACHMENTS', 'READ_RECEIPTS'], MESSENGER: ['TEXT', 'ATTACHMENTS', 'DELIVERY_RECEIPTS', 'READ_RECEIPTS'], TELEGRAM: ['TEXT', 'ATTACHMENTS'] };
const channel = (code, status, extra = {}) => ({ code, status, simulated: true, capabilities: CAPS[code], identity: null, aiMode: null, welcomeMessage: '', useBusinessHours: true, hours: week('10:00', '23:30'), lastError: null, connectedAt: null, version: 1, ...extra });

const contact = (id, displayName, x = {}) => ({ id, displayName, anonymous: false, email: null, phone: null, language: 'es', tags: [], identities: [], linkState: 'UNLINKED', crmCustomerId: null, linkEvidence: null, linkedAt: null, createdAt: ago(200 * DAY), version: 1, consents: {}, ...x });
const wa = (phone, verified = true) => ({ channel: 'WHATSAPP', address: phone, verified }); const web = (id) => ({ channel: 'WEBCHAT', address: id, verified: false });
const granted = (source, days) => ({ status: 'GRANTED', source, evidence: null, updatedAt: ago(days * DAY) });

/** Clientes que hay en CRM (los sirve el mock de su API). */
export const CRM = [
  { id: 'crm_marta', displayName: 'Marta Vidal', email: 'marta.vidal@demo.example', phone: '+34 600 111 201', visits: 14, lastVisitAt: ago(19 * DAY), segment: 'Habituales' },
  { id: 'crm_jon', displayName: 'Jon Etxeberria', email: 'jon@demo.example', phone: '+34 600 111 202', visits: 3, lastVisitAt: ago(64 * DAY), segment: 'Ocasionales' },
  { id: 'crm_emma', displayName: 'Emma Clarke', email: 'emma.clarke@demo.example', phone: '+44 7700 900 203', visits: 1, lastVisitAt: ago(8 * DAY), segment: 'Turistas' },
  { id: 'crm_carmen', displayName: 'Carmen Ruiz', email: 'carmen.ruiz@demo.example', phone: '+34 600 111 204', visits: 27, lastVisitAt: ago(5 * DAY), segment: 'VIP' },
  { id: 'crm_carmen2', displayName: 'Carmen Ruiz', email: 'cruiz.trabajo@demo.example', phone: '+34 600 111 290', visits: 2, lastVisitAt: ago(210 * DAY), segment: 'Inactivos' },
  { id: 'crm_pablo', displayName: 'Pablo Nieto', email: null, phone: '+34 600 111 205', visits: 6, lastVisitAt: ago(31 * DAY), segment: 'Habituales' },
];
export const CRM_DATA = {
  crm_marta: { bookings: [{ id: 'bk_501', at: at(2, 14, 30), partySize: 4, status: 'CONFIRMED', notes: 'Terraza' }, { id: 'bk_377', at: at(-19, 21), partySize: 2, status: 'COMPLETED', notes: null }], orders: [{ id: 'or_1201', number: 'A-118', at: ago(19 * DAY), total: { amountCents: 6240, currency: 'EUR' }, status: 'COMPLETED' }], loyalty: { program: 'Club El Faro', points: 340, tier: 'Plata', rewards: ['Postre de la casa'] } },
  crm_carmen: { bookings: [{ id: 'bk_512', at: at(9, 14), partySize: 14, status: 'PENDING', notes: 'Comida de empresa' }], orders: [{ id: 'or_1244', number: 'A-131', at: ago(5 * DAY), total: { amountCents: 9870, currency: 'EUR' }, status: 'COMPLETED' }], loyalty: { program: 'Club El Faro', points: 1280, tier: 'Oro', rewards: ['Botella de la casa', 'Postre de la casa'] } },
  crm_jon: { bookings: [{ id: 'bk_509', at: at(1, 21), partySize: 2, status: 'CONFIRMED', notes: null }], orders: [], loyalty: null },
  crm_emma: { bookings: [], orders: [{ id: 'or_1230', number: 'A-126', at: ago(8 * DAY), total: { amountCents: 5410, currency: 'EUR' }, status: 'COMPLETED' }], loyalty: null },
};

let seq = 0;
const AUTHORS = { C: { type: 'CUSTOMER', id: null, name: null }, L: { type: 'HUMAN', id: 'u_laura', name: 'Laura Demo' }, M: { type: 'HUMAN', id: 'u_marcos', name: 'Marcos Rey' }, A: { type: 'AI', id: null, name: 'Faro' }, S: { type: 'SYSTEM', id: null, name: null } };
const base = (who, at) => ({ id: 'msg_' + String(++seq).padStart(4, '0'), direction: who === 'C' ? 'IN' : who === 'S' ? 'SYSTEM' : 'OUT', author: AUTHORS[who], type: 'TEXT', text: null, attachments: [], deliveryStatus: null, attempt: 1, error: null, sources: [], action: null, event: null, templateId: null, clientMessageId: null, createdAt: ago(at) });
const m = (who, minAgo, text, x = {}) => ({ ...base(who, minAgo * MIN), text, ...(who === 'C' || who === 'S' ? {} : { deliveryStatus: 'READ' }), ...x });
const ev = (minAgo, code, params = {}) => ({ ...base('S', minAgo * MIN), type: 'EVENT', event: { code, params } });
const act = (minAgo, code, module, kind, status, input, result) => ({ ...base('A', minAgo * MIN), direction: 'SYSTEM', type: 'ACTION', action: { id: 'act_' + seq, code, module, kind, status, input, result, decidedBy: null } });
const src = (id, title) => ({ sourceId: id, title });

function conversation(id, contactId, ch, x, messages) {
  const text = messages.filter((y) => y.type === 'TEXT' || y.type === 'TEMPLATE'); const last = text.at(-1); const lastIn = text.filter((y) => y.direction === 'IN').at(-1);
  return { id, contactId, channel: ch, establishmentId: 'est_puerto', status: 'OPEN', aiMode: 'COPILOT', needsHuman: false, handoffReason: null, assigneeId: null, tags: [], unreadCount: 0, language: 'es', topic: null, summary: null, createdAt: messages[0].createdAt, updatedAt: last.createdAt, closedAt: null, windowExpiresAt: ch === 'WHATSAPP' && lastIn ? new Date(Date.parse(lastIn.createdAt) + DAY).toISOString() : null, version: 1, notes: [], messages, ...x };
}

function elFaro() {
  const contacts = [
    contact('ct_marta', 'Marta Vidal', { email: 'marta.vidal@demo.example', phone: '+34 600 111 201', tags: ['Habitual', 'Terraza'], identities: [wa('+34 600 111 201')], linkState: 'VERIFIED', crmCustomerId: 'crm_marta', linkEvidence: 'VERIFIED_PHONE', linkedAt: ago(120 * DAY), consents: { WHATSAPP: granted('FORM', 120), EMAIL: granted('FORM', 120) } }),
    contact('ct_carmen', 'Carmen Ruiz', { phone: '+34 600 111 204', tags: ['Empresa'], identities: [wa('+34 600 111 204')], createdAt: ago(2 * DAY) }),
    contact('ct_emma', 'Emma Clarke', { language: 'en', identities: [wa('+44 7700 900 203')], linkState: 'LINKED', crmCustomerId: 'crm_emma', linkEvidence: 'MANUAL', linkedAt: ago(7 * DAY), consents: { WHATSAPP: { status: 'DENIED', source: 'CONVERSATION', evidence: null, updatedAt: ago(7 * DAY) } } }),
    contact('ct_anon1', 'Visitante 4821', { anonymous: true, identities: [web('v_4821')], createdAt: ago(3 * HOUR) }),
    contact('ct_jon', 'Jon Etxeberria', { phone: '+34 600 111 202', identities: [wa('+34 600 111 202')], linkState: 'VERIFIED', crmCustomerId: 'crm_jon', linkEvidence: 'VERIFIED_PHONE', linkedAt: ago(60 * DAY), consents: { WHATSAPP: granted('IN_PERSON', 60) } }),
    contact('ct_pablo', 'Pablo Nieto', { phone: '+34 600 111 205', identities: [wa('+34 600 111 205')] }),
    contact('ct_anon2', 'Visitante 5310', { anonymous: true, identities: [web('v_5310')], createdAt: ago(1 * DAY) }),
  ];
  const conversations = [
    conversation('cv_carmen', 'ct_carmen', 'WHATSAPP', { status: 'PENDING', needsHuman: true, handoffReason: 'LARGE_GROUP', unreadCount: 2, tags: ['Grupos'], topic: 'GROUPS', aiMode: 'AUTO' }, [
      ev(48, 'CREATED'), m('C', 47, 'Hola, ¿tenéis sitio para una comida de empresa el viernes de la semana que viene? Seríamos 14.'),
      act(46.8, 'booking.availability.read', 'BOOKING', 'READ', 'SUCCEEDED', { partySize: 14, time: '14:00' }, 'NO_ONLINE_AVAILABILITY'),
      m('A', 46.5, 'Hola, soy Faro, el asistente de Bistró El Faro. Para grupos de más de 10 personas la reserva la confirma el equipo. ¿Queréis menú cerrado o carta?', { sources: [src('ks_groups', 'Política de grupos')] }),
      m('C', 21, 'Menú cerrado, si puede ser por debajo de 40 € por persona'), m('C', 20, 'Y hay dos celíacos'), ev(19.8, 'HANDOFF_REQUESTED', { reason: 'LARGE_GROUP' })]),
    conversation('cv_web1', 'ct_anon1', 'WEBCHAT', { status: 'OPEN', aiMode: 'AUTO', unreadCount: 0, topic: 'HOURS' }, [
      ev(14, 'CREATED'), m('C', 13.5, '¿Abrís los lunes?'), m('A', 13.3, 'Los lunes cerramos. De martes a domingo abrimos de 13:00 a 23:30.', { deliveryStatus: 'DELIVERED', sources: [src('ks_hours', 'Horario')] }),
      m('C', 9, '¿Y tenéis opciones veganas?'), m('A', 8.8, 'Sí. En la carta están marcados como veganos el arroz de verduras a la brasa y la ensalada de tomate de temporada.', { deliveryStatus: 'DELIVERED', sources: [src('ks_menu', 'Carta de temporada')] })]),
    conversation('cv_marta', 'ct_marta', 'WHATSAPP', { status: 'PENDING', assigneeId: 'u_laura', unreadCount: 1, tags: ['Reserva'], topic: 'BOOKING' }, [
      ev(95, 'CREATED'), m('C', 94, '¡Hola! El domingo tenemos mesa para 4. ¿Podemos pasar a ser 6?'), ev(90, 'ASSIGNED', { to: 'Laura Demo' }),
      m('L', 88, 'Hola, Marta. Lo miro ahora mismo, ¿os va bien a la misma hora?'), m('C', 34, 'Sí, a las 14:30 perfecto. ¿Y podría ser en la terraza?'),
      act(33.5, 'booking.reservation.update', 'BOOKING', 'SENSITIVE', 'PENDING_APPROVAL', { bookingId: 'bk_501', partySize: 6, time: '14:30' }, null)]),
    conversation('cv_emma', 'ct_emma', 'WHATSAPP', { status: 'OPEN', assigneeId: 'u_marcos', language: 'en', establishmentId: 'est_centro', tags: ['Alérgenos'], topic: 'ALLERGENS' }, [
      ev(260, 'CREATED'), m('C', 259, 'Hi! Does the seafood rice contain nuts? My son is allergic.'), act(258.5, 'menu.allergens.read', 'MENU', 'READ', 'SUCCEEDED', { product: 'Arroz de marisco' }, 'ALLERGENS_FOUND'), ev(258, 'HANDOFF_REQUESTED', { reason: 'ALLERGY' }), ev(255, 'ASSIGNED', { to: 'Marcos Rey' }),
      m('M', 250, 'Hi Emma! The recorded allergens for that dish are crustaceans, molluscs and fish. Our kitchen does handle nuts, so please tell the staff when you arrive.')]),
    conversation('cv_jon', 'ct_jon', 'WHATSAPP', { status: 'OPEN', aiMode: 'HUMAN', assigneeId: 'u_laura', topic: 'BOOKING' }, [
      ev(3000, 'CREATED'), m('C', 2990, 'Buenas, ¿la mesa de mañana sigue confirmada?'), m('L', 2980, 'Sí, Jon, dos personas a las 21:00. ¡Te esperamos!'),
      m('L', 180, 'Jon, mañana hay obras en la calle: mejor entrad por el paseo.', { deliveryStatus: 'FAILED', error: { code: 'WINDOW_CLOSED' } })]),
    conversation('cv_pablo', 'ct_pablo', 'WHATSAPP', { status: 'CLOSED', closedAt: ago(26 * HOUR), assigneeId: 'u_marcos', tags: ['Queja'], topic: 'COMPLAINT', summary: { text: 'El cliente avisó de un retraso de 40 minutos en su pedido. Marcos se disculpó y ofreció un postre en la próxima visita. Aceptó y se cerró la conversación.', generatedAt: ago(26 * HOUR) } }, [
      ev(1700, 'CREATED'), m('C', 1695, 'Ayer esperamos 40 minutos por los segundos. No es normal.'), ev(1694, 'HANDOFF_REQUESTED', { reason: 'COMPLAINT' }), m('M', 1650, 'Tienes razón, Pablo, y lo siento. Tuvimos una baja en cocina. En tu próxima visita os invitamos al postre.'), m('C', 1600, 'Gracias, se agradece.'), ev(1560, 'CLOSED', { by: 'Marcos Rey' })]),
    conversation('cv_web2', 'ct_anon2', 'WEBCHAT', { status: 'CLOSED', aiMode: 'AUTO', closedAt: ago(23 * HOUR), topic: 'PARKING' }, [
      ev(1450, 'CREATED'), m('C', 1449, '¿Hay parking cerca?'), m('A', 1448.7, 'No tengo ese dato y prefiero no inventarlo. ¿Quieres que lo consulte alguien del equipo?', { deliveryStatus: 'DELIVERED' }), m('C', 1445, 'No hace falta, gracias'), ev(1390, 'CLOSED', { by: 'Faro' })]),
  ];
  const cv = (id) => conversations.find((c) => c.id === id);
  cv('cv_carmen').notes.push({ id: 'nt_1', text: 'Vinieron en diciembre pasado, quedaron contentos con el menú 2.', author: { id: 'u_ines', name: 'Inés Soto' }, createdAt: ago(18 * MIN) });

  const ks = (id, type, title, x = {}) => ({ id, type, title, enabled: true, status: 'READY', content: null, question: null, url: null, fileName: null, attachmentId: null, establishmentId: null, itemCount: 1, error: null, processedAt: ago(3 * DAY), updatedAt: ago(3 * DAY), version: 1, ...x });
  const knowledge = [
    ks('ks_hours', 'HOURS', 'Horario', { content: 'De martes a domingo, de 13:00 a 23:30. Lunes cerrado. La cocina cierra a las 23:00.' }),
    ks('ks_groups', 'POLICY', 'Política de grupos', { content: 'Las reservas de más de 10 personas las confirma el equipo. Hay menús cerrados desde 32 € por persona y se pide una señal de 10 € por persona.' }),
    ks('ks_cancel', 'POLICY', 'Cancelaciones', { content: 'Se puede cancelar o cambiar una reserva sin coste hasta 4 horas antes.' }),
    ks('ks_pets', 'FAQ', '¿Admitís perros?', { question: '¿Admitís perros?', content: 'Sí, en la terraza. Tenemos cuencos de agua.' }),
    ks('ks_pay', 'FAQ', '¿Cómo se puede pagar?', { question: '¿Cómo se puede pagar?', content: 'Con tarjeta, efectivo y Bizum.' }),
    ks('ks_menu', 'CATALOG', 'Carta de temporada', { itemCount: 42, content: 'Arroz de marisco 19,50 €. Arroz de verduras a la brasa (vegano) 16 €. Ensalada de tomate de temporada (vegana) 11 €. Pulpo a la brasa 21 €. Tarta de queso 6,50 €.', processedAt: ago(5 * HOUR) }),
    ks('ks_pages', 'PAGES', 'Página «Bistró El Faro»', { itemCount: 6, content: 'Dirección: Paseo del Puerto, 12. Teléfono: +34 900 000 012.', processedAt: ago(9 * HOUR) }),
    ks('ks_wine', 'PDF', 'Carta de vinos', { fileName: 'carta-vinos.pdf', attachmentId: 'at_wine', itemCount: 0, status: 'ERROR', error: { code: 'UNREADABLE' }, processedAt: ago(2 * DAY) }),
    ks('ks_events', 'URL', 'Agenda de conciertos', { url: 'https://elfaro.example/agenda', itemCount: 4, content: 'Los jueves a las 21:30 hay música en directo.', enabled: false }),
  ];
  const tpl = (id, name, category, body, x = {}) => ({ id, name, channel: 'WHATSAPP', category, language: 'es', body, status: 'APPROVED', rejectionReason: null, version: 1, createdAt: ago(40 * DAY), ...x });
  const templates = [
    tpl('tp_reminder', 'Recordatorio de reserva', 'OPERATIONAL', 'Hola, {{first_name}}. Te esperamos en {{business_name}} el {{booking_date}} a las {{booking_time}} para {{party_size}} personas. Si no puedes venir, avísanos por aquí.'),
    tpl('tp_booked', 'Reserva confirmada', 'OPERATIONAL', 'Hola, {{first_name}}. Tu reserva del {{booking_date}} a las {{booking_time}} está confirmada.'),
    tpl('tp_ready', 'Pedido preparado', 'OPERATIONAL', '{{first_name}}, tu pedido {{order_number}} ya está listo para recoger.'),
    tpl('tp_followup', 'Retomar conversación', 'OPERATIONAL', 'Hola, {{first_name}}. Tenemos una respuesta para tu consulta en {{business_name}}. ¿Seguimos por aquí?'),
    tpl('tp_autumn', 'Menú de temporada', 'COMMERCIAL', 'Hola, {{first_name}}. Ya está aquí el menú de temporada de {{business_name}}. Resérvalo en {{link}}. Responde BAJA si no quieres recibir más mensajes.'),
    tpl('tp_birthday', 'Cumpleaños', 'COMMERCIAL', '¡Felicidades, {{first_name}}! Este mes te invitamos al postre con el código {{coupon_code}}. Responde BAJA si no quieres recibir más mensajes.'),
    tpl('tp_review', 'Pedir reseña', 'COMMERCIAL', '¿Qué tal fue tu visita, {{first_name}}? Cuéntanoslo en {{link}}. Responde BAJA si no quieres recibir más mensajes.', { status: 'IN_REVIEW', createdAt: ago(DAY) }),
    tpl('tp_promo', 'Promo 2x1', 'COMMERCIAL', '¡¡¡GRATIS!!! {{first_name}}, 2x1 SOLO HOY', { status: 'REJECTED', rejectionReason: 'PROMOTIONAL_CONTENT', createdAt: ago(12 * DAY) }),
  ];
  const camp = (id, name, x) => ({ id, name, marketingCampaignId: 'mkc_' + id.slice(3), segmentId: 'seg_regular', segmentName: 'Habituales', channel: 'WHATSAPP', category: 'COMMERCIAL', templateId: 'tp_autumn', variables: { link: 'https://skr.at/demo-menu' }, status: 'COMPLETED', scheduledAt: null, startedAt: null, finishedAt: null, estimatedCost: { amountCents: 612, currency: 'EUR' }, totals: { recipients: 0, sent: 0, delivered: 0, read: 0, replied: 0, failed: 0, retryable: 0, optedOut: 0 }, createdAt: ago(10 * DAY), version: 1, ...x });
  const campaigns = [
    camp('cp_autumn', 'Menú de temporada', { startedAt: ago(6 * DAY), finishedAt: ago(6 * DAY - HOUR), totals: { recipients: 102, sent: 102, delivered: 97, read: 81, replied: 17, failed: 5, retryable: 3, optedOut: 1 } }),
    camp('cp_winback', 'Te echamos de menos', { segmentId: 'seg_inactive', segmentName: 'Sin visita en 60 días', status: 'SCHEDULED', scheduledAt: ahead(2 * DAY), estimatedCost: { amountCents: 348, currency: 'EUR' }, totals: { recipients: 58, sent: 0, delivered: 0, read: 0, replied: 0, failed: 0, retryable: 0, optedOut: 0 } }),
  ];
  const AUTO = { BOOKING_CREATED: ['tp_booked', true, 0], BOOKING_REMINDER: ['tp_reminder', true, -1440], ORDER_READY: ['tp_ready', false, 0], BIRTHDAY: ['tp_birthday', true, 0] };
  const automations = Object.entries(AUTOMATION_TRIGGERS).map(([trigger, category]) => { const [templateId, enabled, offsetMinutes] = AUTO[trigger] || [null, false, 0]; return { trigger, category, enabled, channel: 'WHATSAPP', templateId, offsetMinutes, sent30d: enabled ? { BOOKING_CREATED: 212, BOOKING_REMINDER: 188, BIRTHDAY: 9 }[trigger] || 0 : 0, failed30d: enabled && trigger === 'BOOKING_REMINDER' ? 4 : 0, version: 1 }; });
  return {
    contacts, conversations, knowledge, templates, campaigns, automations,
    channels: [channel('WEBCHAT', 'CONNECTED', { aiMode: 'AUTO', identity: { displayName: 'Bistró El Faro', address: 'connect.skrat.me', avatarUrl: null }, welcomeMessage: 'Hola, soy Faro. ¿En qué puedo ayudarte?', useBusinessHours: false, hours: always(), connectedAt: ago(90 * DAY) }), channel('WHATSAPP', 'CONNECTED', { identity: { displayName: 'Bistró El Faro', address: '+34 900 000 012', avatarUrl: null }, welcomeMessage: 'Hola, gracias por escribir a Bistró El Faro.', connectedAt: ago(75 * DAY) }), channel('INSTAGRAM', 'COMING_SOON'), channel('MESSENGER', 'COMING_SOON'), channel('TELEGRAM', 'COMING_SOON')],
    quickReplies: [{ id: 'qr_1', shortcut: 'horario', text: 'Abrimos de martes a domingo, de 13:00 a 23:30.', version: 1 }, { id: 'qr_2', shortcut: 'gracias', text: '¡Gracias a ti! Que tengas un buen día.', version: 1 }, { id: 'qr_3', shortcut: 'ubicacion', text: 'Estamos en el Paseo del Puerto, 12. Hay parada de autobús en la puerta.', version: 1 }],
    segments: [{ id: 'seg_regular', name: 'Habituales', size: 143 }, { id: 'seg_inactive', name: 'Sin visita en 60 días', size: 96 }, { id: 'seg_vip', name: 'VIP', size: 31 }],
    usage: { 'connect.conversations_month.max': 486, 'connect.messages_month.max': 3914, 'connect.ai_credits_month.max': 1874 },
  };
}

const assistant = (name, x = {}) => ({ name, avatarUrl: null, defaultMode: 'COPILOT', welcomeMessage: '', personality: 'HOST', tone: 'WARM', languages: ['es', 'en'], instructions: '', replyLength: 'SHORT', useBusinessHours: false, hours: always(), outOfHoursMessage: '', sourceTypes: ['FAQ', 'TEXT', 'HOURS', 'POLICY', 'PDF', 'FILE', 'URL', 'PAGES', 'CATALOG'], handoffRules: ['CUSTOMER_REQUEST', 'UNKNOWN_ANSWER', 'COMPLAINT', 'ALLERGY', 'LARGE_GROUP', 'PAYMENT'], largeGroupSize: 10, discloseAi: true, version: 1, ...x });
const widget = (key, name) => ({ widgetKey: key, primaryColor: '#005D42', textColor: '#FFFFFF', logoUrl: null, avatarUrl: null, position: 'RIGHT', title: name, greeting: { es: '¡Hola! ¿En qué podemos ayudarte?', en: 'Hi! How can we help?', bg: 'Здравейте! С какво да помогнем?' }, defaultLanguage: 'es', suggestedQuestions: ['¿Cuál es el horario?', '¿Tenéis opciones veganas?'], quickActions: ['BOOK', 'MENU', 'HUMAN'], actionUrls: { BOOK: 'https://booking.skrat.me/r/demo', MENU: 'https://pages.skrat.me/p/demo' }, showHours: true, allowHandoff: true, allowedDomains: ['elfaro.example'], privacyUrl: 'https://www.skrat.me/privacy', version: 1 });

export function buildOrg(o) {
  const full = o.id === 'org_elfaro';
  const data = full ? elFaro() : { contacts: [], conversations: [], knowledge: [], templates: [], campaigns: [], automations: Object.entries(AUTOMATION_TRIGGERS).map(([trigger, category]) => ({ trigger, category, enabled: false, channel: 'WHATSAPP', templateId: null, offsetMinutes: 0, sent30d: 0, failed30d: 0, version: 1 })), channels: [channel('WEBCHAT', 'NOT_CONFIGURED'), channel('WHATSAPP', 'NOT_CONFIGURED'), channel('INSTAGRAM', 'COMING_SOON'), channel('MESSENGER', 'COMING_SOON'), channel('TELEGRAM', 'COMING_SOON')], quickReplies: [], segments: [], usage: { 'connect.conversations_month.max': 0, 'connect.messages_month.max': 0, 'connect.ai_credits_month.max': 0 } };
  const off = ['pos.orders.read', 'marketing.message.send', 'booking.reservation.cancel'];
  const integrations = MODULES.map((module) => { const status = o.modules[module] || 'NOT_CONTRACTED'; return { module, status, contracted: status !== 'NOT_CONTRACTED', simulated: true, lastError: null, version: 1, actions: Object.entries(MODULE_ACTIONS[module]).map(([code, kind]) => ({ code, kind, enabled: full && status === 'ACTIVE' && !off.includes(code), requiresConfirmation: kind === 'SENSITIVE' })), executions30d: full && status === 'ACTIVE' ? { BOOKING: 214, MENU: 168, PAGES: 95, ASSIST: 12, CRM: 301, LOYALTY: 27, MARKETING: 6 }[module] || 0 : 0 }; });
  const executions = !full ? [] : [['BOOKING', 'booking.availability.read', 'SUCCEEDED', 46], ['BOOKING', 'booking.reservation.create', 'SUCCEEDED', 190], ['BOOKING', 'booking.reservation.create', 'FAILED', 420, 'SLOT_TAKEN'], ['MENU', 'menu.allergens.read', 'SUCCEEDED', 258], ['MENU', 'menu.items.read', 'SUCCEEDED', 9], ['PAGES', 'pages.info.read', 'SUCCEEDED', 77], ['CRM', 'crm.customer.identify', 'SUCCEEDED', 94], ['LOYALTY', 'loyalty.balance.read', 'SUCCEEDED', 610], ['ASSIST', 'assist.handoff.request', 'SUCCEEDED', 20], ['MARKETING', 'marketing.automation.run', 'SUCCEEDED', 1440]].map(([module, code, status, min, error], i) => ({ id: 'ex_' + i, module, code, status, conversationId: null, errorCode: error || null, durationMs: 180 + i * 37, at: ago(min * MIN) }));
  const audit = !full ? [] : [['CONVERSATION', 'conversation.closed', 'Marcos Rey', 'cv_pablo', 1560], ['ASSISTANT', 'assistant.updated', 'Laura Demo', null, 2100], ['CONTACT', 'contact.linked', 'Inés Soto', 'ct_emma', 7 * 1440], ['CHANNEL', 'channel.connected', 'Laura Demo', 'WHATSAPP', 75 * 1440]].map(([category, action, actor, resourceId, min], i) => ({ id: 'au_' + i, category, action, actor: { type: 'USER', name: actor }, resourceId, at: ago(min * MIN) }));
  return {
    orgId: o.id, ...data, integrations, executions, audit, erasures: [], attachments: [], visitors: {},
    assistant: full ? assistant('Faro', { welcomeMessage: 'Hola, soy Faro, el asistente de Bistró El Faro.', instructions: 'Trata de tú. Si preguntan por reservas, ofrece mirar la disponibilidad.', outOfHoursMessage: 'Ahora mismo no hay nadie del equipo, pero te contestamos en cuanto abramos.' }) : assistant('Asistente'),
    widget: widget(full ? 'wk_demo_elfaro' : 'wk_demo_aurora', o.name),
    settings: { businessHours: week('13:00', '23:30'), timezone: 'Europe/Madrid', autoAssign: false, autoCloseHours: 48, retentionMonths: 24, attachmentRetentionMonths: 12, redactSensitiveData: true, allowAiTraining: false, version: 1 },
  };
}
