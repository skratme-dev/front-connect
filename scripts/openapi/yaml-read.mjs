/**
 * Lector YAML estricto del subconjunto que emite yaml.mjs (mapas y listas
 * en bloque, listas de escalares en línea, cadenas JSON, bloques `|-`).
 * Sirve para comprobar que openapi.yaml se lee de vuelta
 * exactamente igual que el objeto de spec.mjs. Lanza error ante cualquier
 * cosa fuera de ese subconjunto.
 */
function parseScalar(s, ln) {
  if (s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === '[]') return [];
  if (s === '{}') return {};
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s.startsWith('"')) { try { return JSON.parse(s); } catch (e) { throw new Error(`línea ${ln}: cadena mal formada ${s}`); } }
  if (s.startsWith('[')) {
    if (!s.endsWith(']')) throw new Error(`línea ${ln}: lista en línea sin cerrar`);
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    const out = []; let cur = ''; let inStr = false;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (ch === '"' && inner[i - 1] !== '\\') inStr = !inStr;
      if (ch === ',' && !inStr) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    out.push(cur.trim());
    return out.map((x) => parseScalar(x, ln));
  }
  if (/^[\-?:,[\]{}#&*!|>'%@`]/.test(s) || / #/.test(s)) throw new Error(`línea ${ln}: escalar ambiguo «${s}»`);
  return s;
}
const keyOf = (k, ln) => (k.startsWith('"') ? parseScalar(k, ln) : k);

export function fromYaml(text) {
  const lines = text.split('\n').map((raw, i) => ({ raw, n: i + 1, blank: !raw.trim() || raw.trim().startsWith('#') }));
  let i = 0;
  const skip = () => { while (i < lines.length && lines[i].blank) i++; };
  const indentOf = (l) => l.raw.length - l.raw.trimStart().length;

  function readBlockScalar(minIndent) {
    const out = [];
    while (i < lines.length) {
      if (lines[i].raw.trim() === '') { out.push(''); i++; continue; }
      if (indentOf(lines[i]) < minIndent) break;
      out.push(lines[i].raw.slice(minIndent)); i++;
    }
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.join('\n');
  }

  function splitKey(content, ln) {
    let k; let rest;
    if (content.startsWith('"')) {
      const end = content.indexOf('":');
      if (end < 0) throw new Error(`línea ${ln}: clave entre comillas sin «:»`);
      k = content.slice(0, end + 1); rest = content.slice(end + 2);
    } else {
      const m = content.match(/^([^:]+):(.*)$/);
      if (!m) throw new Error(`línea ${ln}: se esperaba «clave: valor» en «${content}»`);
      k = m[1]; rest = m[2];
    }
    return [keyOf(k, ln), rest.trim()];
  }

  function readValue(rest, indent, ln) {
    if (rest === '|-') return readBlockScalar(indent + 2);
    if (rest !== '') return parseScalar(rest, ln);
    skip();
    if (i >= lines.length) return null;
    const next = lines[i];
    const ni = indentOf(next);
    if (next.raw.trimStart().startsWith('- ') && ni >= indent) return readList(ni);
    if (ni <= indent) return null;
    return readMap(ni);
  }

  function readMap(indent, first) {
    const out = {};
    if (first) { const [k, rest] = splitKey(first.content, first.n); out[k] = readValue(rest, first.indent, first.n); }
    while ((skip(), i < lines.length)) {
      const l = lines[i]; const ind = indentOf(l);
      if (ind < indent) break;
      if (ind > indent) throw new Error(`línea ${l.n}: sangría inesperada`);
      const content = l.raw.trim();
      if (content.startsWith('- ')) break;
      i++;
      const [k, rest] = splitKey(content, l.n);
      if (k in out) throw new Error(`línea ${l.n}: clave repetida ${k}`);
      out[k] = readValue(rest, indent, l.n);
    }
    return out;
  }

  function readList(indent) {
    const out = [];
    while ((skip(), i < lines.length)) {
      const l = lines[i]; const ind = indentOf(l);
      const content = l.raw.trim();
      if (ind !== indent || !content.startsWith('- ')) break;
      i++;
      const item = content.slice(2);
      const isMapItem = /^("[^"]*"|[A-Za-z_$][^:"]*):( |$)/.test(item) && !item.startsWith('"') || /^"[^"]*":( |$)/.test(item);
      if (isMapItem) out.push(readMap(indent + 2, { content: item, n: l.n, indent: indent + 2 }));
      else if (item === '|-') out.push(readBlockScalar(indent + 4));
      else out.push(parseScalar(item, l.n));
    }
    return out;
  }

  const root = readMap(0);
  skip();
  if (i < lines.length) throw new Error(`línea ${lines[i].n}: contenido sin leer`);
  return root;
}
