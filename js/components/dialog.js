/**
 * Diálogos modales sobre .modal-overlay / .modal (components.css).
 * openDialog() devuelve una promesa con el valor de la acción pulsada (o
 * null al cerrar). Escape y clic fuera cierran, el foco queda atrapado
 * dentro y vuelve al elemento que lo abrió. Base: js/components/dialog.js
 * de assist.
 *
 * Acciones con onClick(ctx, btn): pueden devolver false para seguir
 * abiertas (p. ej. errores de validación). Mientras se ejecutan, el botón
 * queda deshabilitado: evita envíos duplicados.
 */
import { esc, t, icon } from '../core/boot.js';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function openDialog({ title, body = '', actions = [], size = '', onMount, dismissible = true }) {
  return new Promise((resolve) => {
    const prevFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const id = 'dlg-' + Math.random().toString(36).slice(2, 8);
    overlay.innerHTML = `
      <div class="modal${size ? ' modal-' + size : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}">
        <div class="flex items-center justify-between gap-3">
          <h2 class="h-headline-sm" id="${id}">${esc(title)}</h2>
          <button type="button" class="btn btn-icon btn-ghost" data-dlg-close aria-label="${esc(t('common.close'))}"><span class="material-symbols-outlined icon-lg" aria-hidden="true">close</span></button>
        </div>
        <div class="dlg-body flex flex-col gap-4">${body}</div>
        ${actions.length ? `<div class="dlg-actions">${actions.map((a, i) => `<button type="button" class="btn ${a.className || 'btn-secondary'}" data-dlg-action="${i}">${a.icon ? icon(a.icon, 'icon-sm') : ''}<span>${esc(a.label)}</span></button>`).join('')}</div>` : ''}
      </div>`;
    document.body.appendChild(overlay);
    document.body.classList.add('has-modal');
    const modal = overlay.querySelector('.modal');

    function close(value) {
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      if (!document.querySelector('.modal-overlay')) document.body.classList.remove('has-modal');
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      resolve(value === undefined ? null : value);
    }
    function onKey(e) {
      if (!overlay.isConnected || overlay !== [...document.querySelectorAll('.modal-overlay')].pop()) return;
      if (e.key === 'Escape' && dismissible) { e.stopPropagation(); close(null); }
      if (e.key === 'Tab') {
        const items = [...modal.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', onKey, true);
    if (dismissible) overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(null); });
    overlay.querySelector('[data-dlg-close]').addEventListener('click', () => close(null));

    const ctx = { root: modal, close };
    overlay.querySelectorAll('[data-dlg-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const a = actions[Number(btn.dataset.dlgAction)];
        if (!a.onClick) { close(a.value); return; }
        if (btn.disabled) return;
        btn.disabled = true;
        const original = btn.innerHTML;
        btn.innerHTML = '<span class="spinner' + (/btn-primary|btn-danger-solid/.test(a.className || '') ? '' : ' spinner-dark') + '"></span>';
        try {
          const r = await a.onClick(ctx, btn);
          if (r !== false) close(r === undefined ? a.value : r);
        } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = original; } }
      });
    });
    // Enter en un formulario del diálogo = acción principal.
    modal.querySelectorAll('form').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      const primary = [...modal.querySelectorAll('[data-dlg-action]')].pop();
      if (primary) primary.click();
    }));
    if (onMount) onMount(ctx);
    const first = modal.querySelector('.dlg-body input, .dlg-body select, .dlg-body textarea') || modal.querySelector('[data-dlg-action]');
    (first || modal).focus();
  });
}

/** Confirmación para acciones sensibles. */
export function confirmDialog({ title, message, confirmLabel, danger = false }) {
  return openDialog({
    title,
    body: `<p class="t-body-md text-muted">${esc(message)}</p>`,
    actions: [
      { label: t('common.cancel'), value: false },
      { label: confirmLabel || t('common.confirm'), value: true, className: danger ? 'btn-danger-solid' : 'btn-primary' },
    ],
  }).then((v) => v === true);
}
