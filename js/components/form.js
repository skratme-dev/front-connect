/**
 * Formularios declarativos mínimos. Cada campo lleva data-path con su sitio
 * en el objeto; readForm() devuelve una copia con lo que hay en pantalla.
 * Los textos que llegan aquí ya están traducidos.
 */
import { esc, t } from '../core/boot.js';
import { getPath, setPath, clone } from '../shared/util.js';
import { weekday } from '../core/format.js';

const hint = (h) => (h ? `<p class="field-hint">${esc(h)}</p>` : '');
const attrs = (path, o) => `name="${esc(path)}" data-path="${esc(path)}"${o.required ? ' required' : ''}${o.max ? ` maxlength="${o.max}"` : ''}${o.placeholder ? ` placeholder="${esc(o.placeholder)}"` : ''}${o.disabled ? ' disabled' : ''}`;
const val = (data, path) => { const v = getPath(data, path); return v == null ? '' : v; };
const wrap = (label, inner, o) => `<label class="field${o.cls ? ' ' + o.cls : ''}"><span class="field-label">${esc(label)}</span>${inner}${hint(o.hint)}</label>`;

export const F = {
  text: (data, path, label, o = {}) => wrap(label, `<input class="input" type="${o.type || 'text'}" value="${esc(val(data, path))}" ${attrs(path, o)}>`, o),
  number: (data, path, label, o = {}) => wrap(label, `<input class="input" type="number" data-kind="number" inputmode="numeric" min="${o.min ?? 0}"${o.maxValue ? ` max="${o.maxValue}"` : ''} value="${esc(val(data, path))}" ${attrs(path, o)}>`, o),
  area: (data, path, label, o = {}) => wrap(label, `<textarea class="textarea" rows="${o.rows || 3}" ${attrs(path, o)}>${esc(val(data, path))}</textarea>`, o),
  /** options: [[valor, texto]] · valor '' se lee como null. */
  select: (data, path, label, options, o = {}) => wrap(label, `<select class="select" ${attrs(path, o)}>${options.map(([v, x]) => `<option value="${esc(v)}"${String(val(data, path)) === String(v) ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`, o),
  color: (data, path, label, o = {}) => wrap(label, `<span class="color-field"><input type="color" value="${esc(val(data, path))}" ${attrs(path, o)}><span class="t-mono-md" aria-hidden="true">${esc(val(data, path))}</span></span>`, o),
  toggle: (data, path, label, o = {}) => `<label class="toggle-row"><span class="min-w-0"><span class="t-label-md">${esc(label)}</span>${hint(o.hint)}</span><span class="switch"><input type="checkbox" role="switch" data-kind="bool" ${attrs(path, o)}${getPath(data, path) ? ' checked' : ''}><span class="track"></span></span></label>`,
  /** Varias opciones guardadas como lista. */
  checks: (data, path, label, options, o = {}) => `<fieldset class="field"><legend class="field-label">${esc(label)}</legend>${hint(o.hint)}<div class="check-grid">${options.map(([v, x]) => `<label class="checkbox-row"><input type="checkbox" data-list="${esc(path)}" value="${esc(v)}"${(getPath(data, path) || []).includes(v) ? ' checked' : ''}${o.disabled ? ' disabled' : ''}><span>${esc(x)}</span></label>`).join('')}</div></fieldset>`,
  /** options: [[valor, título, explicación]] */
  cards: (data, path, label, options, o = {}) => `<fieldset class="field"><legend class="field-label">${esc(label)}</legend>${hint(o.hint)}<div class="radio-cards">${options.map(([v, x, d]) => `<label class="radio-card"><input type="radio" name="${esc(path)}" data-path="${esc(path)}" value="${esc(v)}"${String(val(data, path)) === String(v) ? ' checked' : ''}${o.disabled ? ' disabled' : ''}><span class="stack-xs"><span class="t-label-md">${esc(x)}</span>${d ? `<span class="t-body-sm text-muted">${esc(d)}</span>` : ''}</span></label>`).join('')}</div></fieldset>`,
  /** Lista de textos, uno por línea. */
  lines: (data, path, label, o = {}) => wrap(label, `<textarea class="textarea" data-kind="lines" rows="${o.rows || 3}" ${attrs(path, o)}>${esc((getPath(data, path) || []).join('\n'))}</textarea>`, o),
  /** Horario semanal: [{ day, closed, ranges: [{ from, to }] }]. En esta versión, una franja por día. */
  hours: (data, path, label, o = {}) => `<fieldset class="field hours" data-hours="${esc(path)}"><legend class="field-label">${esc(label)}</legend>${hint(o.hint)}${(getPath(data, path) || []).map((d, i) => { const r = d.ranges[0] || { from: '10:00', to: '20:00' }; const name = weekday(d.day, 'long'); return `<div class="hours-line"><label class="checkbox-row"><input type="checkbox" data-open="${i}"${d.closed ? '' : ' checked'}${o.disabled ? ' disabled' : ''}><span class="cap">${esc(name)}</span></label><span class="hours-times"><input class="input" type="time" data-from value="${esc(r.from)}" aria-label="${esc(t('form.from', { day: name }))}"${d.closed || o.disabled ? ' disabled' : ''}><span aria-hidden="true">–</span><input class="input" type="time" data-to value="${esc(r.to)}" aria-label="${esc(t('form.to', { day: name }))}"${d.closed || o.disabled ? ' disabled' : ''}></span></div>`; }).join('')}</fieldset>`,
};

export function readForm(root, base = {}) {
  const out = clone(base);
  root.querySelectorAll('[data-path]').forEach((el) => {
    if (el.type === 'radio' && !el.checked) return; const k = el.dataset.kind;
    setPath(out, el.dataset.path, k === 'bool' ? el.checked : k === 'number' ? (el.value === '' ? null : Number(el.value)) : k === 'lines' ? el.value.split('\n').map((x) => x.trim()).filter(Boolean) : el.tagName === 'SELECT' && el.value === '' ? null : el.value);
  });
  const lists = {}; root.querySelectorAll('[data-list]').forEach((el) => { const l = (lists[el.dataset.list] = lists[el.dataset.list] || []); if (el.checked) l.push(el.value); }); Object.entries(lists).forEach(([k, v]) => setPath(out, k, v));
  root.querySelectorAll('[data-hours]').forEach((fs) => setPath(out, fs.dataset.hours, [...fs.querySelectorAll('.hours-line')].map((line, i) => { const open = line.querySelector('[data-open]').checked; return { day: i + 1, closed: !open, ranges: open ? [{ from: line.querySelector('[data-from]').value, to: line.querySelector('[data-to]').value }] : [] }; })));
  return out;
}

/** Comportamiento común: horas desactivadas en días cerrados y texto del color. */
export function wireForm(root, onChange) {
  root.addEventListener('input', (e) => {
    if (e.target.dataset.open !== undefined) e.target.closest('.hours-line').querySelectorAll('[type="time"]').forEach((x) => { x.disabled = !e.target.checked; });
    if (e.target.type === 'color') e.target.nextElementSibling.textContent = e.target.value; if (onChange) onChange(e);
  });
}

/** Barra «Guardar cambios» que aparece al modificar algo y avisa antes de salir. */
export function saveBar(root, onSave) {
  const bar = document.createElement('div'); bar.className = 'save-bar'; bar.hidden = true; let dirty = false;
  bar.innerHTML = `<span class="t-label-md">${esc(t('form.unsaved'))}</span><span class="row"><button type="button" class="btn btn-ghost btn-sm" data-discard>${esc(t('form.discard'))}</button><button type="button" class="btn btn-primary btn-sm" data-save>${esc(t('common.save'))}</button></span>`;
  root.appendChild(bar); const set = (v) => { dirty = v; bar.hidden = !v; };
  const guard = (e) => { if (dirty && root.isConnected) { e.preventDefault(); e.returnValue = ''; } }; window.addEventListener('beforeunload', guard);
  bar.querySelector('[data-save]').addEventListener('click', (e) => window.SkratUI.withBusy(e.currentTarget, async () => { if (await onSave() !== false) set(false); }));
  bar.querySelector('[data-discard]').addEventListener('click', () => { set(false); root.dispatchEvent(new CustomEvent('form:discard')); });
  return { touch: () => set(true), clear: () => set(false), get dirty() { return dirty; } };
}
