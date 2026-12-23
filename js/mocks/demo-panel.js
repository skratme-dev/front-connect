/**
 * [SOLO DEMO] Distintivo «Demo» y panel de escenarios: negocio, rol, sucesos
 * en tiempo real, cortes de red y límites. Deja claro que nada es real.
 */
import { flags, setFlag, resetDb, ORG_IDS, orgMeta } from './mock-db.js';
import { runScenario, SCENARIOS } from './mock-inbox.js';
import { control } from './mock-events.js';
import { t, esc, icon } from '../core/boot.js';

const SCOPE = 'skrat_connect_scope';
export const currentOrg = () => { try { return JSON.parse(sessionStorage.getItem(SCOPE) || '{}').organizationId; } catch (e) { return null; } };
export function mountDemoPanel() {
  const wrap = document.createElement('div'); wrap.className = 'demo-dock'; document.body.appendChild(wrap); let isOpen = false;
  const opts = (list, cur, label) => list.map((v) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(label(v))}</option>`).join('');
  function render() {
    const f = flags(); const orgId = currentOrg() || ORG_IDS[0];
    const check = (k) => `<label class="checkbox-row"><input type="checkbox" data-flag="${k}"${f[k] ? ' checked' : ''}><span>${esc(t('demo.' + k))}</span></label>`;
    wrap.innerHTML = `<button type="button" class="demo-badge" aria-expanded="${isOpen}" aria-controls="demo-panel">${icon('science')}<span>${esc(t('demo.badge'))}</span></button>
      <section id="demo-panel" class="demo-panel"${isOpen ? '' : ' hidden'} aria-label="${esc(t('demo.title'))}">
        <header class="flex items-center justify-between gap-2"><h2 class="t-title-md">${esc(t('demo.title'))}</h2><button type="button" class="btn btn-icon btn-ghost" data-close aria-label="${esc(t('common.close'))}">${icon('close', 'icon-md')}</button></header>
        <p class="t-label-sm text-muted">${esc(t('demo.notice'))}</p>
        <fieldset class="stack-sm"><legend class="field-label">${esc(t('demo.events'))}</legend><div class="row">${Object.keys(SCENARIOS).map((k) => `<button type="button" class="btn btn-secondary btn-xs" data-run="${k}">${esc(t('demo.run_' + k))}</button>`).join('')}</div></fieldset>
        ${check('simulate')}
        <label class="field"><span class="field-label">${esc(t('demo.organization'))}</span><select class="select select-sm" data-org>${opts(ORG_IDS, orgId, (id) => orgMeta(id).name)}</select></label>
        <label class="field"><span class="field-label">${esc(t('demo.role'))}</span><select class="select select-sm" data-flag="role">${opts(['OWNER', 'MANAGER', 'AGENT'], f.role, (v) => t('roles.' + v))}</select></label>
        <label class="field"><span class="field-label">${esc(t('demo.latency'))}</span><select class="select select-sm" data-flag="latency">${opts(['fast', 'normal', 'slow'], f.latency, (v) => t('demo.latency_' + v))}</select></label>
        ${['sseDown', 'offline', 'failReads', 'failNext', 'tightPlan'].map(check).join('')}
        <div class="flex gap-2 flex-wrap"><a class="btn btn-secondary btn-sm" href="../demo/site.html?org=${esc(orgId)}" target="_blank" rel="noopener">${icon('open_in_new')}<span>${esc(t('demo.openSite'))}</span></a><button type="button" class="btn btn-secondary btn-sm" data-reset>${icon('restart_alt')}<span>${esc(t('demo.reset'))}</span></button><a class="btn btn-ghost btn-sm" href="?demo=0">${esc(t('demo.useRealApi'))}</a></div>
      </section>`;
    const badge = wrap.querySelector('.demo-badge'); const panel = wrap.querySelector('.demo-panel'); const open = (v) => { isOpen = v; panel.hidden = !v; badge.setAttribute('aria-expanded', String(v)); };
    badge.addEventListener('click', () => open(panel.hidden)); wrap.querySelector('[data-close]').addEventListener('click', () => { open(false); badge.focus(); });
    wrap.querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', () => runScenario(orgId, b.dataset.run)));
    wrap.querySelectorAll('[data-flag]').forEach((el) => el.addEventListener('change', () => { setFlag(el.dataset.flag, el.type === 'checkbox' ? el.checked : el.value); if (['offline', 'sseDown'].includes(el.dataset.flag)) control('cut'); if (['role', 'failReads', 'tightPlan'].includes(el.dataset.flag)) window.location.reload(); }));
    wrap.querySelector('[data-org]').addEventListener('change', (e) => { sessionStorage.setItem(SCOPE, JSON.stringify({ organizationId: e.target.value, establishmentId: null })); window.location.href = 'dashboard'; });
    wrap.querySelector('[data-reset]').addEventListener('click', () => { if (!window.confirm(t('demo.resetConfirm'))) return; resetDb(); window.location.href = 'dashboard'; });
  }
  render(); document.addEventListener('skrat:langchange', render);
}
