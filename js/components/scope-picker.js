/**
 * Selector de organización (si el usuario tiene varias) y de establecimiento
 * («Todos los establecimientos» o uno concreto). La lista sale de
 * GET /connect/context; elegir otra organización recarga la página porque
 * cambian permisos, plan y datos.
 */
import { t, esc } from '../core/boot.js';
import { scope } from '../core/context.js';

export function renderOrgPicker(container, ctx) {
  if (!container) return;
  const orgs = ctx.organizations || [];
  if (orgs.length < 2) { container.innerHTML = ''; return; }
  const id = 'org-' + Math.random().toString(36).slice(2, 6);
  container.innerHTML = `<label class="scope-field"><span class="t-label-sm text-muted" id="${id}">${esc(t('shell.organization'))}</span>
    <select class="select select-sm" aria-labelledby="${id}">${orgs.map((o) => `<option value="${esc(o.id)}"${o.id === ctx.organization.id ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>`;
  container.querySelector('select').addEventListener('change', (e) => {
    scope.setOrganization(e.target.value);
    window.location.reload();
  });
}

export function renderEstablishmentPicker(container, ctx) {
  if (!container) return;
  const list = ctx.establishments || [];
  if (list.length < 2) {
    container.innerHTML = list[0] ? `<span class="scope-single">${'<span class="material-symbols-outlined icon-sm" aria-hidden="true">storefront</span>'}<span class="truncate">${esc(list[0].name)}</span></span>` : '';
    return;
  }
  container.innerHTML = `<label class="scope-select">
    <span class="material-symbols-outlined icon-sm" aria-hidden="true">storefront</span>
    <span class="visually-hidden">${esc(t('shell.establishment'))}</span>
    <select class="select select-sm">
      <option value="">${esc(t('shell.allEstablishments'))}</option>
      ${list.map((e) => `<option value="${esc(e.id)}"${e.id === scope.establishmentId ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}
    </select></label>`;
  container.querySelector('select').addEventListener('change', (e) => scope.setEstablishment(e.target.value));
}
