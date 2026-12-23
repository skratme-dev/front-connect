/**
 * Serializador YAML mínimo y determinista para el contrato OpenAPI
 * (objetos, listas, cadenas, números, booleanos y null). Sin dependencias.
 */
const PLAIN = /^[A-Za-z_][A-Za-z0-9_ .,()\/#{}-]*$/;
const RESERVED = /^(true|false|null|yes|no|on|off|~|y|n)$/i;

function scalar(v) {
  if (v === null) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  const s = String(v);
  if (s === '' || RESERVED.test(s) || /^[-?:,[\]{}#&*!|>'"%@`\d+.]/.test(s) || /: | #|:$/.test(s) || !PLAIN.test(s)) return JSON.stringify(s);
  return s;
}
const key = (k) => (PLAIN.test(k) && !RESERVED.test(k) && !/^\d/.test(k) && !/: | #|:$/.test(k) ? k : JSON.stringify(k));
const isScalar = (v) => v === null || typeof v !== 'object';

function block(str, pad) {
  return '|-\n' + str.split('\n').map((l) => (l ? pad + l : '')).join('\n');
}

export function toYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    if (value.every(isScalar) && value.length <= 25 && value.every((v) => typeof v !== 'string' || !v.includes('\n'))) {
      const flat = '[' + value.map(scalar).join(', ') + ']';
      if (flat.length + pad.length < 140) return flat;
    }
    return '\n' + value.map((v) => {
      if (isScalar(v)) return `${pad}- ${typeof v === 'string' && v.includes('\n') ? block(v, pad + '  ') : scalar(v)}`;
      const inner = toYaml(v, indent + 1);
      return `${pad}- ${inner.replace(/^\n/, '').replace(new RegExp('^' + pad + '  '), '')}`;
    }).join('\n');
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (!entries.length) return '{}';
    return '\n' + entries.map(([k, v]) => {
      if (typeof v === 'string' && v.includes('\n')) return `${pad}${key(k)}: ${block(v, pad + '  ')}`;
      if (isScalar(v)) return `${pad}${key(k)}: ${scalar(v)}`;
      const inner = toYaml(v, indent + 1);
      return `${pad}${key(k)}:${inner.startsWith('\n') ? inner : ' ' + inner}`;
    }).join('\n');
  }
  return scalar(value);
}

export function render(spec, header) {
  return header + toYaml(spec).replace(/^\n/, '') + '\n';
}
