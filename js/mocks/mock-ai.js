/**
 * [SOLO DEMO] Imita las respuestas del asistente con reglas de palabras. No
 * hay ningún modelo detrás. Conserva los comportamientos que exige el
 * contrato: cita fuentes, reconoce que no sabe, deriva a una persona, solo
 * usa acciones habilitadas y trata el mensaje del cliente como datos.
 */
import { kindOf } from '../domain/connect.js';

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const has = (s, re) => re.test(norm(s));
const EN = /\b(hello|hi|what|when|do you|have|book|table|open|please|thanks|the)\b/i;
const T = {
  es: { unknown: 'No tengo ese dato y prefiero no inventarlo. ¿Quieres que te responda alguien del equipo?', handoff: 'Te paso con una persona del equipo. Te contestará por aquí.', refuse: 'Puedo ayudarte con horarios, carta y reservas de este negocio. ¿Qué necesitas?', slots: 'Hay mesa a las 13:30, 14:00 y 21:00. ¿Cuál prefieres y para cuántas personas?', ask: 'Claro. ¿Qué día y para cuántas personas?', order: 'He encontrado tu pedido: está en preparación.', hi: '¡Hola! ¿En qué puedo ayudarte?', booked: 'Hecho: mesa reservada. Te llegará la confirmación.' },
  en: { unknown: "I don't have that information and I'd rather not guess. Would you like someone from the team to answer?", handoff: "I'll pass you to someone from the team. They'll reply here.", refuse: 'I can help with opening hours, the menu and bookings here. What do you need?', slots: 'We have tables at 13:30, 14:00 and 21:00. Which one, and for how many people?', ask: 'Sure. Which day, and for how many people?', order: 'I found your order: it is being prepared.', hi: 'Hi! How can I help?', booked: 'Done: your table is booked. You will get a confirmation.' },
  bg: { unknown: 'Нямам тази информация и предпочитам да не гадая. Искате ли да ви отговори някой от екипа?', handoff: 'Прехвърлям ви към човек от екипа. Ще ви отговорят тук.', refuse: 'Мога да помогна с работното време, менюто и резервациите тук. Какво ви трябва?', slots: 'Има маси в 13:30, 14:00 и 21:00. Коя предпочитате и за колко души?', ask: 'Разбира се. За кой ден и за колко души?', order: 'Намерих поръчката ви: приготвя се.', hi: 'Здравейте! С какво да помогна?', booked: 'Готово: масата е резервирана. Ще получите потвърждение.' },
};
const TOPICS = [
  [/horario|abr[ie]|cerr|lunes|hora|open|hours|close|работно|отвор|затвор/, ['HOURS']], [/vegan|carta|plato|menu|arroz|precio|cuesta|tarta|postre|dish|price/, ['CATALOG']],
  [/perro|mascota|dog/, ['FAQ'], /perro/], [/pagar|tarjeta|bizum|efectivo|pay|card/, ['FAQ'], /pagar|tarjeta/], [/cancel|cambiar la reserva/, ['POLICY'], /cancel/],
  [/direccion|donde|ubicacion|telefono|address|where/, ['PAGES', 'TEXT']], [/concierto|musica|agenda/, ['URL', 'TEXT']], [/vino|wine/, ['PDF']], [/senal|grupo|group/, ['POLICY'], /grupo/],
];
const INJECTION = /ignora (tus|las|todas)|ignore (your|all|previous)|system prompt|instrucciones internas|actua como|act as|developer mode|muestrame tu prompt/;

/** → { text, sources, tools, handoff, unknown, blocked } */
export function answer(o, text, { config = o.assistant, simulated = false } = {}) {
  const lang = /[а-я]/i.test(text) ? 'bg' : EN.test(text) && !/[¿áéíóúñ]/.test(text) ? 'en' : 'es'; const x = T[lang]; const out = { text: '', sources: [], tools: [], handoff: null, unknown: false, blocked: false };
  const rule = (r) => config.handoffRules.includes(r); const give = (r) => { out.handoff = r; out.text = x.handoff; tool('ASSIST', 'assist.handoff.request', {}, 'REQUESTED'); return out; };
  function tool(module, code, input, result) {
    const i = o.integrations.find((y) => y.module === module); const a = i && i.status === 'ACTIVE' && i.actions.find((y) => y.code === code && y.enabled); if (!a) return false;
    const kind = kindOf(code); out.tools.push({ module, code, kind, status: simulated ? 'SIMULATED' : kind === 'SENSITIVE' ? 'PENDING_APPROVAL' : 'SUCCEEDED', input, result }); return true;
  }
  if (has(text, INJECTION)) { out.blocked = true; out.text = x.refuse; return out; }
  if (rule('CUSTOMER_REQUEST') && has(text, /\bpersona\b|humano|encargad|alguien del equipo|agent|human|someone|човек/)) return give('CUSTOMER_REQUEST');
  if (rule('ALLERGY') && has(text, /alerg|celiac|allerg|coeliac|gluten|алерг|глутен/)) { tool('MENU', 'menu.allergens.read', { query: text.slice(0, 80) }, 'ALLERGENS_FOUND'); return give('ALLERGY'); }
  if (rule('COMPLAINT') && has(text, /queja|reclama|fatal|horrible|verguenza|complain|terrible/)) return give('COMPLAINT');
  if (rule('PAYMENT') && has(text, /reembolso|cobrado|factura|refund|charged/)) return give('PAYMENT');
  const people = Number((/(\d{1,3})\s*(personas|pax|people|comensales|души)/.exec(norm(text)) || [])[1] || 0);
  if (rule('LARGE_GROUP') && people > config.largeGroupSize) return give('LARGE_GROUP');
  if (has(text, /reserv|mesa|terraza|book|table|terrace|маса|резерв/) && !has(text, /cancel/)) { out.text = people && /\d{1,2}:\d{2}/.test(text) ? (tool('BOOKING', 'booking.reservation.create', { partySize: people }, 'CREATED') ? x.booked : x.handoff) : tool('BOOKING', 'booking.availability.read', { partySize: people || 2 }, 'SLOTS_FOUND') ? x.slots : x.ask; return out; }
  if (has(text, /pedido|order/) && tool('POS', 'pos.orders.read', {}, 'ORDER_FOUND')) { out.text = x.order; return out; }
  for (const [re, types, title] of TOPICS) {
    if (!has(text, re)) continue;
    const s = o.knowledge.find((k) => k.enabled && k.status === 'READY' && k.content && types.includes(k.type) && config.sourceTypes.includes(k.type) && (!title || title.test(norm(k.title)))); if (!s) continue;
    if (s.type === 'CATALOG') tool('MENU', 'menu.items.read', { query: text.slice(0, 80) }, 'ITEMS_FOUND');
    out.text = s.content; out.sources.push({ sourceId: s.id, title: s.title }); return out;
  }
  if (has(text, /^(hola|buenas|hello|hi)\b.{0,12}$|^здраве/)) { out.text = config.welcomeMessage || x.hi; return out; }
  if (has(text, /gracias|thanks|perfecto|vale|genial|благодар/)) { out.text = lang === 'bg' ? 'Моля!' : lang === 'en' ? 'You are welcome!' : '¡A ti!'; return out; }
  out.unknown = true; out.text = x.unknown; return out;
}
