/**
 * Gráficos SVG sin dependencias: líneas, barras y barras horizontales.
 * Colores de los tokens de gráfica (--chart-*). Cada gráfico lleva su tabla
 * de datos oculta para lectores de pantalla y tooltip con teclado (foco en
 * cada punto). Los datos llegan ya agregados de la API.
 *
 *   lineChart(el, { labels, series: [{ name, values, color, format }], yFormat })
 *   barChart(el,  { labels, series: [...], stacked })
 *   hbars(el,     [{ label, value, display }])
 */
import { esc } from '../core/boot.js';
import { num } from '../core/format.js';

const COLORS = ['var(--chart-emerald)', 'var(--chart-cobalt)', 'var(--chart-amber)', 'var(--chart-teal)', 'var(--chart-slate)'];
const W = 640; const H = 220; const P = { t: 12, r: 12, b: 28, l: 44 };

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const m = [1, 2, 3, 4, 6, 8, 10].find((x) => n <= x) * p;
  return Math.max(4, Math.ceil(m / 4) * 4); // múltiplo de 4: las marcas de los recuentos son enteras
}
function srTable(labels, series) {
  return `<table class="visually-hidden"><thead><tr><th></th>${series.map((s) => `<th>${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${labels.map((l, i) => `<tr><th>${esc(l)}</th>${series.map((s) => `<td>${esc((s.format || num)(s.values[i]))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function legend(series) {
  return series.length > 1 ? `<div class="chart-legend" aria-hidden="true">${series.map((s, i) => `<span><i class="dot" style="background:${s.color || COLORS[i]}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
}
function axes(labels, max, yFormat, x) {
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const y = (v) => P.t + (H - P.t - P.b) * (1 - v / max);
  const every = Math.ceil(labels.length / 8);
  return `<g class="grid">${ticks.map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
    <g class="axis">${ticks.map((v) => `<text x="${P.l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(yFormat(v))}</text>`).join('')}
    ${labels.map((l, i) => (i % every === 0 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>` : '')).join('')}</g>`;
}
function wireTips(el) {
  const svg = el.querySelector('svg');
  const tip = document.createElement('div');
  tip.className = 'chart-tip'; tip.hidden = true;
  el.style.position = 'relative';
  el.appendChild(tip);
  const show = (pt) => {
    const r = svg.getBoundingClientRect(); const er = el.getBoundingClientRect();
    tip.textContent = pt.getAttribute('data-tip');
    tip.style.left = (r.left - er.left + (Number(pt.getAttribute('data-x')) / W) * r.width) + 'px';
    tip.style.top = (r.top - er.top + (Number(pt.getAttribute('data-y')) / H) * r.height) + 'px';
    tip.hidden = false;
  };
  el.querySelectorAll('[data-tip]').forEach((pt) => {
    pt.addEventListener('mouseenter', () => show(pt));
    pt.addEventListener('focus', () => show(pt));
    pt.addEventListener('mouseleave', () => { tip.hidden = true; });
    pt.addEventListener('blur', () => { tip.hidden = true; });
  });
}

export function lineChart(el, { labels, series, yFormat = num, max }) {
  const all = series.flatMap((s) => s.values);
  const m = max || niceMax(Math.max(0, ...all));
  const x = (i) => P.l + ((W - P.l - P.r) * (labels.length === 1 ? 0.5 : i / (labels.length - 1)));
  const y = (v) => P.t + (H - P.t - P.b) * (1 - v / m);
  const paths = series.map((s, si) => {
    const c = s.color || COLORS[si];
    const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const area = si === 0 ? `<path class="area" fill="${c}" d="${d} L${x(s.values.length - 1)},${y(0)} L${x(0)},${y(0)} Z"/>` : '';
    const pts = s.values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${c}" tabindex="0" data-x="${x(i)}" data-y="${y(v)}" data-tip="${esc(labels[i] + ' · ' + s.name + ': ' + (s.format || yFormat)(v))}"><title>${esc(labels[i] + ': ' + (s.format || yFormat)(v))}</title></circle>`).join('');
    return `${area}<path class="line" stroke="${c}" d="${d}"/>${pts}`;
  }).join('');
  el.innerHTML = `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(series.map((s) => s.name).join(', '))}">${axes(labels, m, yFormat, x)}${paths}</svg>${legend(series)}${srTable(labels, series)}</div>`;
  wireTips(el);
}

export function barChart(el, { labels, series, yFormat = num, stacked = false }) {
  const totals = labels.map((_, i) => (stacked ? series.reduce((a, s) => a + s.values[i], 0) : Math.max(...series.map((s) => s.values[i]))));
  const m = niceMax(Math.max(0, ...totals));
  const band = (W - P.l - P.r) / labels.length;
  const x = (i) => P.l + band * i + band / 2;
  const y = (v) => P.t + (H - P.t - P.b) * (1 - v / m);
  const bw = Math.min(28, band * 0.7) / (stacked ? 1 : series.length);
  const bars = labels.map((l, i) => {
    let acc = 0;
    return series.map((s, si) => {
      const v = s.values[i]; const c = s.color || COLORS[si];
      const bx = stacked ? x(i) - bw / 2 : x(i) - (bw * series.length) / 2 + si * bw;
      const top = stacked ? y(acc + v) : y(v);
      const h = stacked ? y(acc) - y(acc + v) : y(0) - y(v);
      acc += v;
      return `<rect class="bar" x="${bx}" y="${top}" width="${bw - 2}" height="${Math.max(0, h)}" fill="${c}" tabindex="0" data-x="${bx + bw / 2}" data-y="${top}" data-tip="${esc(l + ' · ' + s.name + ': ' + (s.format || yFormat)(v))}"><title>${esc(l + ': ' + (s.format || yFormat)(v))}</title></rect>`;
    }).join('');
  }).join('');
  el.innerHTML = `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(series.map((s) => s.name).join(', '))}">${axes(labels, m, yFormat, x)}${bars}</svg>${legend(series)}${srTable(labels, series)}</div>`;
  wireTips(el);
}

export function hbars(el, rows, { color } = {}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  el.innerHTML = rows.map((r) => `<div class="hbar"><span class="truncate">${r.labelHtml || esc(r.label)}</span><div class="hbar-track" role="presentation"><div class="hbar-fill" style="width:${Math.round((r.value / max) * 100)}%;${color || r.color ? `background:${r.color || color}` : ''}"></div></div><span class="tabular t-label-sm">${esc(r.display != null ? r.display : num(r.value))}</span></div>`).join('');
}
