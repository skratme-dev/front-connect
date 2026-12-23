/** Validador mínimo de JSON Schema: solo lo que usa nuestro contrato. Avisa de propiedades no documentadas. */
const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
export function validate(spec, schema, value, at = '$', open = false) {
  const deref = (s) => (s.$ref ? deref(s.$ref.slice(2).split('/').reduce((o, k) => o[k], spec)) : s); const s = deref(schema); const out = []; const bad = (m) => out.push(`${at}: ${m}`);
  if (s.const !== undefined && s.const !== value) bad(`debe ser ${s.const}`); if (s.enum && !s.enum.includes(value)) bad(`«${value}» no está en [${s.enum}]`);
  if (s.type) { const t = [].concat(s.type); const k = kind(value); if (!t.includes(k) && !(k === 'integer' && t.includes('number'))) { bad(`es ${k} y debe ser ${t}`); return out; } }
  if (typeof value === 'string') { if (s.pattern && !new RegExp(s.pattern, 'u').test(value)) bad(`«${value}» no cumple ${s.pattern}`); if (s.maxLength && value.length > s.maxLength) bad('demasiado largo'); }
  if (typeof value === 'number') { if (s.minimum != null && value < s.minimum) bad('menor que ' + s.minimum); if (s.maximum != null && value > s.maximum) bad('mayor que ' + s.maximum); }
  if (Array.isArray(value)) { if (s.maxItems != null && value.length > s.maxItems) bad('demasiados'); if (s.minItems != null && value.length < s.minItems) bad('muy pocos'); if (s.items) value.forEach((v, i) => out.push(...validate(spec, s.items, v, `${at}[${i}]`))); }
  if (s.oneOf) {
    if (s.discriminator && value) { const r = s.discriminator.mapping[value[s.discriminator.propertyName]]; if (!r) bad('discriminador desconocido'); else out.push(...validate(spec, { $ref: r }, value, at)); }
    else { const tries = s.oneOf.map((x) => validate(spec, x, value, at)); if (tries.filter((t) => !t.length).length !== 1) out.push(...(tries.find((t, i) => deref(s.oneOf[i]).type !== 'null') || ['?'])); }
  }
  if (kind(value) === 'object') {
    const known = new Set(); (function collect(x) { const d = deref(x); Object.keys(d.properties || {}).forEach((k) => known.add(k)); (d.allOf || []).forEach(collect); })(s);
    (s.allOf || []).forEach((x) => out.push(...validate(spec, x, value, at, true)));
    (s.required || []).forEach((k) => { if (value[k] === undefined) bad('falta ' + k); });
    if (s.propertyNames) Object.keys(value).forEach((k) => { if (!new RegExp(s.propertyNames.pattern).test(k)) bad(`clave ${k} no válida`); });
    Object.entries(value).forEach(([k, v]) => { if (s.properties && s.properties[k]) out.push(...validate(spec, s.properties[k], v, `${at}.${k}`)); else if (s.additionalProperties && typeof s.additionalProperties === 'object') out.push(...validate(spec, s.additionalProperties, v, `${at}.${k}`)); else if (!open && known.size && !known.has(k) && s.additionalProperties !== true) bad('sin documentar ' + k); });
  }
  return [...new Set(out)];
}
