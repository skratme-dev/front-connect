// Comprueba que fonts/material-symbols-outlined.woff2 lleva los iconos de
// Material Symbols Outlined que usa Connect (misma convención que
// assist/scripts/check-icons.mjs). Un icono que falta se ve como texto.
//
// La fuente es un subconjunto estático (wght 400, FILL 0, GRAD 0, opsz 24).
// Para regenerarla tras añadir o quitar iconos:
//   1. Actualiza EMBEDDED_ICONS con los que la fuente incluye.
//   2. `node scripts/check-icons.mjs --url` imprime la URL del CSS de Google
//      Fonts con todos los iconos usados; pídela con un User-Agent de
//      navegador moderno (devuelve woff2).
//   3. Descarga el woff2 de fonts.gstatic.com que trae ese CSS y sustituye
//      fonts/material-symbols-outlined.woff2.
//
// Uso: node scripts/check-icons.mjs  (código 1 si falta algún icono)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Iconos que contiene HOY la fuente (regenerada el 22 dic 2026: los usados por Marketing, incluidos Programas, Campañas y Automatizaciones, + los de Assist). */
export const EMBEDDED_ICONS = [
  'account_balance_wallet', 'account_tree', 'add', 'add_circle', 'add_task',
  'alarm', 'all_inclusive', 'alt_route', 'approval', 'apps', 'archive',
  'arrow_back', 'arrow_downward', 'arrow_forward', 'arrow_upward',
  'assignment_ind', 'auto_awesome', 'autorenew', 'bar_chart', 'bedtime',
  'block', 'bolt', 'cake', 'calendar_month', 'call', 'call_made',
  'call_received', 'call_split', 'campaign', 'cancel', 'card_membership',
  'celebration', 'chat', 'check', 'check_circle', 'checklist',
  'chevron_left', 'chevron_right', 'close', 'cloud_off',
  'confirmation_number', 'contact_support', 'contacts', 'content_copy',
  'dashboard', 'delete', 'description', 'desktop_windows', 'directions_run',
  'directions_walk', 'do_not_disturb_on', 'done_all', 'download', 'drafts',
  'drive_file_move', 'edit', 'edit_note', 'emoji_events', 'error', 'event',
  'event_available', 'event_busy', 'event_seat', 'expand_more', 'fact_check',
  'filter_alt', 'filter_alt_off', 'flag', 'format_quote', 'forum', 'gavel',
  'group', 'group_add', 'groups', 'handshake', 'help', 'history',
  'hourglass_bottom', 'hourglass_top', 'how_to_reg', 'hub', 'inbox', 'info',
  'input', 'insights', 'inventory_2', 'key', 'label', 'label_off',
  'language', 'lightbulb', 'link', 'link_off', 'list', 'local_cafe', 'lock',
  'logout', 'loyalty', 'mail', 'mark_chat_read', 'mark_chat_unread', 'menu',
  'menu_book', 'merge', 'monitoring', 'more_horiz', 'more_vert',
  'notifications_active', 'notifications_off', 'open_in_new', 'outbox',
  'pause', 'pause_circle', 'payments', 'person', 'person_add', 'person_off',
  'photo_camera', 'pin', 'play_arrow', 'point_of_sale', 'policy', 'print',
  'priority_high', 'qr_code_2', 'qr_code_scanner', 'radio_button_checked',
  'radio_button_unchecked', 'receipt', 'receipt_long', 'recommend', 'redeem',
  'refresh', 'remove', 'repeat', 'restart_alt', 'restaurant',
  'rocket_launch', 'room_service', 'save', 'savings', 'schedule',
  'schedule_send', 'science', 'search', 'search_off', 'sell', 'send',
  'settings', 'share', 'shield', 'shopping_bag', 'short_text', 'skillet',
  'smartphone', 'sms', 'snooze', 'soup_kitchen', 'space_dashboard', 'stars',
  'sticky_note_2', 'stop_circle', 'storefront', 'subdirectory_arrow_right',
  'swap_vert', 'sync', 'sync_problem', 'table_restaurant', 'table_rows',
  'task_alt', 'timeline', 'timer', 'timer_off', 'toggle_on', 'toys',
  'trending_down', 'trending_up', 'tune', 'undo', 'update', 'upload',
  'upload_file', 'verified_user', 'view_column', 'view_kanban', 'view_list',
  'visibility', 'volume_off', 'volume_up', 'volunteer_activism', 'warning',
  'web', 'webhook', 'weekend', 'wifi', 'wifi_off', 'workspace_premium',
];

/** Iconos que pone ui.js (compartido) y no se ven como literal. */
const DYNAMIC_ICONS = ['error', 'check_circle', 'info', 'menu', 'logout', 'language', 'expand_more'];

const SKIP = new Set(['demo', 'dist', '.git', '.claude', 'node_modules', 'scripts', 'fonts', 'img', 'favicon', 'locales', 'css', 'docs', 'tests']);
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(path.join(dir, e.name), out); continue; }
    if (/\.(js|mjs|html)$/.test(e.name) || !path.extname(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
}

export function usedIcons() {
  const used = new Set(DYNAMIC_ICONS);
  const name = /^[a-z][a-z0-9_]{1,40}$/;
  for (const f of walk(root)) {
    const s = fs.readFileSync(f, 'utf8');
    // icon('x'), icon(cond ? 'a' : 'b', ...): todos los literales del primer argumento.
    for (const m of s.matchAll(/\bicon\(([^,)]*)/g)) for (const q of m[1].matchAll(/'([a-z0-9_]+)'/g)) used.add(q[1]);
    // icon({ A: 'x', B: 'y' }[clave])
    for (const m of s.matchAll(/\bicon\(\{([^}]*)\}/g)) for (const q of m[1].matchAll(/:\s*'([a-z0-9_]+)'/g)) used.add(q[1]);
    // icon: 'x', iconName: 'x'
    for (const m of s.matchAll(/\b(?:icon|iconName)\s*:\s*'([a-z0-9_]+)'/g)) used.add(m[1]);
    // Mapas XXX_ICON = { A: 'x', ... }
    for (const m of s.matchAll(/_ICON\s*=\s*\{([^}]*)\}/g)) for (const q of m[1].matchAll(/:\s*'([a-z0-9_]+)'/g)) used.add(q[1]);
    // <span class="material-symbols-outlined">x</span> en HTML/JS
    for (const m of s.matchAll(/material-symbols-outlined[^"]*"[^>]*>([a-z0-9_]+)</g)) used.add(m[1]);
  }
  return [...used].filter((x) => name.test(x)).sort();
}

if (process.argv[1] && process.argv[1].endsWith('check-icons.mjs')) {
  const used = usedIcons();
  if (process.argv.includes('--url')) {
    console.log(`https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&icon_names=${used.join(',')}&display=block`);
    process.exit(0);
  }
  const have = new Set(EMBEDDED_ICONS);
  const missing = used.filter((x) => !have.has(x));
  const unused = EMBEDDED_ICONS.filter((x) => !used.includes(x));
  console.log(`Iconos usados: ${used.length} · en la fuente: ${EMBEDDED_ICONS.length}`);
  if (unused.length) console.log(`Sobran (peso inútil): ${unused.join(', ')}`);
  if (missing.length) { console.error(`FALTAN ${missing.length} iconos en la fuente: ${missing.join(', ')}`); process.exit(1); }
  console.log('OK: la fuente tiene todos los iconos usados.');
}
