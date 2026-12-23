/**
 * Iconos SVG propios (trazo, 24×24). Los usa la página pública, que así no
 * descarga ninguna fuente de iconos, y el panel para lo que no está en la
 * fuente común (Material Symbols). Todos los nombres empiezan por «s-».
 */
const P = {
  's-drag': '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  's-hero': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 10h10M9 14h6"/>',
  's-text': '<path d="M4 6h16M4 11h16M4 16h10"/>',
  's-image': '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-4 4 3 3-3 4 4"/>',
  's-gallery': '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
  's-carousel': '<rect x="6" y="5" width="12" height="14" rx="2"/><path d="M3 8v8M21 8v8"/>',
  's-video': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  's-button': '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M8 12h8"/>',
  's-divider': '<path d="M3 12h18M8 6h8M8 18h8"/>',
  's-spacer': '<path d="M4 4h16M4 20h16M12 8v8M9.500 10 12 7.500 14.500 10M9.500 14l2.500 2.500 2.500-2.500"/>',
  's-help': '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 17h.01"/>',
  's-file': '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4"/>',
  's-megaphone': '<path d="M4 10v4a1 1 0 0 0 1 1h3l8 4V5L8 9H5a1 1 0 0 0-1 1zM19 9.500a4 4 0 0 1 0 5"/>',
  's-store': '<path d="M4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5"/>',
  's-clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  's-pin': '<path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  's-route': '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-7H9a3 3 0 0 1 0-6h7"/>',
  's-phone': '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  's-mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  's-share': '<circle cx="18" cy="5" r="2.500"/><circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="19" r="2.500"/><path d="m8.200 10.800 7.600-4.500M8.200 13.200l7.600 4.500"/>',
  's-wifi': '<path d="M3 9.500a13 13 0 0 1 18 0M6 13a8.500 8.500 0 0 1 12 0M9 16.300a4.200 4.200 0 0 1 6 0M12 19.500h.01"/>',
  's-users': '<circle cx="9" cy="8" r="3.500"/><path d="M3 20a6 6 0 0 1 12 0M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500a6 6 0 0 1 3 5.500"/>',
  's-scale': '<path d="M12 4v16M8 20h8M5 7h14M5 7l-3 7a3.200 3.200 0 0 0 6 0zM19 7l-3 7a3.200 3.200 0 0 0 6 0z"/>',
  's-access': '<circle cx="12" cy="4.500" r="1.500"/><path d="M5 8.500c2 .7 4.500 1 7 1s5-.3 7-1M12 9.500V14M12 14l-3 7M12 14l3 7"/>',
  's-utensils': '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5s1.200-6 3-6z"/>',
  's-bag': '<path d="M6 8h12l1 12H5zM9 8V7a3 3 0 0 1 6 0v1"/>',
  's-scissors': '<circle cx="6" cy="6" r="2.500"/><circle cx="6" cy="18" r="2.500"/><path d="M8 7.500 20 18M8 16.500 20 6"/>',
  's-tag': '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.500" cy="8.500" r="1.200"/>',
  's-star': '<path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>',
  's-percent': '<path d="m6 18 12-12"/><circle cx="7.500" cy="7.500" r="2.500"/><circle cx="16.500" cy="16.500" r="2.500"/>',
  's-chat': '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12.500h5"/>',
  's-quote': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  's-bell': '<path d="M4 18h16M6 18a6 6 0 0 1 12 0M12 12V9M10 9h4M5 21h14"/>',
  's-receipt': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 15.500h3"/>',
  's-order': '<path d="M5 8h14l-1 12H6zM8 8a4 4 0 0 1 8 0"/><path d="m9.500 14 2 2 3.500-3.500"/>',
  's-calendar': '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  's-heart': '<path d="M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20z"/>',
  's-ticket': '<path d="M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14 7v10"/>',
  's-music': '<circle cx="7" cy="18" r="2.500"/><circle cx="17" cy="16" r="2.500"/><path d="M9.500 18V6l10-2v12"/>',
  's-playlist': '<path d="M4 6h12M4 11h12M4 16h6"/><circle cx="16" cy="18" r="2"/><path d="M18 18v-7l3 1"/>',
  's-plus': '<path d="M12 5v14M5 12h14"/>', 's-minus': '<path d="M5 12h14"/>', 's-check': '<path d="m5 12.500 4.500 4.500L19 7"/>', 's-x': '<path d="m6 6 12 12M18 6 6 18"/>',
  's-down': '<path d="m6 9 6 6 6-6"/>', 's-left': '<path d="m14.500 6-6 6 6 6"/>', 's-right': '<path d="m9.500 6 6 6-6 6"/>', 's-arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  's-copy': '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  's-external': '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  's-download': '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>',
  's-globe': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  's-search': '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 5 5"/>',
  's-eye': '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
  's-eye-off': '<path d="M4 4l16 16M9 6.100A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-3 3.700M6.200 7.800A16 16 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-.9"/>',
  's-palette': '<path d="M12 3a9 9 0 0 0 0 18c1.500 0 2-1 1.500-2-.7-1.500.3-3 2-3H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7.500" r="1"/><circle cx="16" cy="10" r="1"/>',
  's-desktop': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>', 's-tablet': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M11 18h2"/>', 's-mobile': '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  's-undo': '<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3"/>', 's-redo': '<path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h3"/>',
  's-bold': '<path d="M7 5h6a3.500 3.500 0 0 1 0 7H7zM7 12h7a3.500 3.500 0 0 1 0 7H7z"/>', 's-italic': '<path d="M10 5h8M6 19h8M14 5l-4 14"/>', 's-list': '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>', 's-link': '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  's-grid': '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  's-leaf': '<path d="M5 19c0-9 5-14 15-14 0 10-5 14-11 14-2 0-4-1-4-3 0-3 4-5 8-7"/>',
  's-sun': '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  's-page': '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M8 12h8M8 16h5"/>',
  's-briefcase': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
  's-dumbbell': '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>', 's-bed': '<path d="M3 6v13M3 15h18v4M21 15v-2a4 4 0 0 0-4-4h-7v6"/><circle cx="6.500" cy="11.500" r="1.500"/>', 's-burger': '<path d="M4 10a8 5.500 0 0 1 16 0zM3 13.500h18M5 17h14a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/>', 's-cup': '<path d="M5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h1.500a2.500 2.500 0 0 1 0 5H17M9 3v3M13 3v3"/>', 's-card': '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.500" cy="11" r="2"/><path d="M5.500 16a3 3 0 0 1 6 0M14 10h4M14 14h3"/>',
};
// Marcas de redes: glifos de relleno simplificados.
const F = {
  's-whatsapp': '<path d="M12 3a9 9 0 0 0-7.700 13.600L3 21l4.500-1.200A9 9 0 1 0 12 3zm5.200 12.600c-.2.700-1.300 1.300-1.900 1.300-1.500 0-6.900-2.400-7.800-6.700-.1-1 .6-2.100 1.200-2.400.4-.2.900-.1 1.100.3l.8 1.800c.1.300.1.500-.1.700l-.6.700c.5 1.300 1.900 2.500 3.200 3l.8-.9c.2-.2.400-.3.700-.2l1.800.9c.6.300.9.800.8 1.500z"/>',
  's-instagram': '<path d="M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3zm4 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm4.700-3.700a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/>',
  's-facebook': '<path d="M14 21v-8h3l.5-3.500H14V7.500c0-1 .4-1.700 1.800-1.700h1.800V2.700A20 20 0 0 0 15 2.500c-2.800 0-4.600 1.700-4.600 4.700v2.300H7.500V13h2.900v8z"/>',
  's-tiktok': '<path d="M16 3c.3 2.300 1.700 3.900 4 4.100v3.100a8 8 0 0 1-4-1.200v6a6 6 0 1 1-6-6l.9.100v3.200a2.800 2.800 0 1 0 2 2.700V3z"/>',
  's-youtube': '<path d="M21.500 7.500a2.700 2.700 0 0 0-1.900-1.900C18 5 12 5 12 5s-6 0-7.600.6a2.700 2.700 0 0 0-1.900 1.900A28 28 0 0 0 2 12c0 1.500.1 3 .5 4.500a2.700 2.700 0 0 0 1.900 1.900C6 19 12 19 12 19s6 0 7.600-.6a2.700 2.700 0 0 0 1.900-1.900c.4-1.500.5-3 .5-4.500s-.1-3-.5-4.500zM10 15V9l5.200 3z"/>',
  's-linkedin': '<path d="M4 9h3.500v11H4zM5.700 3.700a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 9h3.300v1.600c.6-1 1.800-1.900 3.500-1.900 3.300 0 4.200 2.100 4.200 5V20h-3.500v-5.700c0-1.400-.2-2.700-1.900-2.700-1.700 0-2.100 1.300-2.100 2.700V20H10z"/>',
  's-x-social': '<path d="M4 4h5l3.600 5L17 4h2.500l-5.800 6.700L20.500 20h-5l-4-5.600L6.700 20H4.200l6.200-7.100z"/>',
  's-website': '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm6 8h-3a14 14 0 0 0-1-5 7 7 0 0 1 4 5zm-6-6c.8 1 1.600 3.200 1.700 6h-3.400C10.400 8.200 11.200 6 12 5zM10 6a14 14 0 0 0-1 5H6a7 7 0 0 1 4-5zm-4 7h3a14 14 0 0 0 1 5 7 7 0 0 1-4-5zm6 6c-.8-1-1.600-3.200-1.700-6h3.400c-.1 2.800-.9 5-1.700 6zm2-1a14 14 0 0 0 1-5h3a7 7 0 0 1-4 5z"/>',
};
export const SVG_ICON_NAMES = [...Object.keys(P), ...Object.keys(F)];
export function svgIcon(name, cls = '') {
  const c = `svg-icon${cls ? ' ' + cls : ''}`;
  if (F[name]) return `<svg class="${c}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${F[name]}</svg>`;
  if (P[name]) return `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`;
  return '';
}
