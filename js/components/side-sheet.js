/**
 * Panel lateral (detalle sin salir de la lista). Escape y clic fuera
 * cierran; foco atrapado y devuelto al cerrar.
 */
import { esc, t, icon } from '../core/boot.js';

export function openSideSheet({ title, subtitle = '', onMount, onClose }) {
  const prev = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'side-sheet-overlay';
  overlay.innerHTML = `<aside class="side-sheet" role="dialog" aria-modal="true" aria-labelledby="ss-title">
    <header class="side-sheet-head"><div class="min-w-0"><h2 class="h-headline-sm" id="ss-title">${esc(title)}</h2>${subtitle ? `<p class="t-body-md text-muted">${subtitle}</p>` : ''}</div>
    <button type="button" class="btn btn-icon btn-ghost" data-close aria-label="${esc(t('common.close'))}">${icon('close', 'icon-lg')}</button></header>
    <div class="side-sheet-body"></div></aside>`;
  document.body.appendChild(overlay);
  document.body.classList.add('has-modal');
  const sheet = overlay.querySelector('.side-sheet');
  function close() {
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
    if (!document.querySelector('.modal-overlay, .side-sheet-overlay')) document.body.classList.remove('has-modal');
    if (prev && prev.isConnected && prev.focus) prev.focus();
    onClose && onClose();
  }
  function onKey(e) {
    if (document.querySelector('.modal-overlay')) return; // un diálogo encima manda
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') {
      const f = [...sheet.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  overlay.querySelector('[data-close]').addEventListener('click', close);
  const api = { root: sheet, body: sheet.querySelector('.side-sheet-body'), close, setTitle(x) { sheet.querySelector('#ss-title').textContent = x; } };
  if (onMount) onMount(api);
  overlay.querySelector('[data-close]').focus();
  return api;
}
