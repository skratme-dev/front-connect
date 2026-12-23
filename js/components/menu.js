/**
 * Menú desplegable accesible (botón + lista de acciones) sobre .menu /
 * .menu-item de components.css. Flechas para moverse, Escape para cerrar.
 *
 *   openMenu(anchorBtn, [{ label, icon, onSelect, danger, disabled }, '-' ])
 */
import { esc, icon } from '../core/boot.js';

let current = null;

export function closeMenu() {
  if (!current) return;
  const { el, anchor, onKey, onDoc } = current;
  el.remove();
  anchor.setAttribute('aria-expanded', 'false');
  document.removeEventListener('keydown', onKey, true);
  document.removeEventListener('mousedown', onDoc, true);
  current = null;
}

export function openMenu(anchor, items, { align = 'end' } = {}) {
  if (current && current.anchor === anchor) { closeMenu(); return; }
  closeMenu();
  const el = document.createElement('div');
  el.className = 'menu';
  el.setAttribute('role', 'menu');
  el.innerHTML = items.map((it, i) => (it === '-' ? '<div class="menu-divider" role="separator"></div>'
    : `<button type="button" role="menuitem" class="menu-item${it.danger ? ' danger' : ''}" data-i="${i}"${it.disabled ? ' disabled aria-disabled="true"' : ''}>${it.icon ? icon(it.icon, 'icon-md') : ''}<span>${esc(it.label)}</span></button>`)).join('');
  document.body.appendChild(el);
  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth;
  let left = align === 'end' ? r.right - w : r.left;
  left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  let top = r.bottom + 4 + window.scrollY;
  if (r.bottom + el.offsetHeight + 8 > window.innerHeight) top = r.top + window.scrollY - el.offsetHeight - 4;
  el.style.left = left + 'px';
  el.style.top = top + 'px';
  anchor.setAttribute('aria-expanded', 'true');

  const buttons = [...el.querySelectorAll('.menu-item:not([disabled])')];
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b || b.disabled) return;
    const it = items[Number(b.dataset.i)];
    closeMenu();
    anchor.focus();
    it.onSelect && it.onSelect();
  });
  const onKey = (e) => {
    const idx = buttons.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); anchor.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); (buttons[idx + 1] || buttons[0]).focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (buttons[idx - 1] || buttons[buttons.length - 1]).focus(); }
    else if (e.key === 'Tab') closeMenu();
  };
  const onDoc = (e) => { if (!el.contains(e.target) && !anchor.contains(e.target)) closeMenu(); };
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('mousedown', onDoc, true);
  current = { el, anchor, onKey, onDoc };
  if (buttons[0]) buttons[0].focus();
}
