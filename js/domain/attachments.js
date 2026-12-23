/**
 * Primera criba de adjuntos en el navegador: ahorra subidas inútiles. El
 * backend repite la validación por contenido real y pasa el antivirus.
 */
const MB = 1024 * 1024;
export const ATTACHMENT_RULES = Object.freeze({
  MESSAGE: { maxBytes: 10 * MB, types: { 'image/jpeg': ['jpg', 'jpeg'], 'image/png': ['png'], 'image/webp': ['webp'], 'application/pdf': ['pdf'] } },
  KNOWLEDGE: { maxBytes: 20 * MB, types: { 'application/pdf': ['pdf'], 'text/plain': ['txt'], 'text/markdown': ['md'], 'text/csv': ['csv'] } },
  BRANDING: { maxBytes: 2 * MB, types: { 'image/png': ['png'], 'image/jpeg': ['jpg', 'jpeg'], 'image/webp': ['webp'] } },
});
export const ATTACHMENT_PURPOSES = Object.freeze(Object.keys(ATTACHMENT_RULES));

const ext = (name) => (/\.([a-z0-9]+)$/i.exec(name || '') || ['', ''])[1].toLowerCase();
export function contentTypeOf(purpose, file) {
  const { types } = ATTACHMENT_RULES[purpose];
  // Algunos sistemas no informan del tipo de .md o .csv: se deduce de la extensión permitida.
  return types[file.type] ? file.type : (file.type ? null : Object.keys(types).find((k) => types[k].includes(ext(file.name))) || null);
}
/** null si es válido; si no, código de error. La extensión y el tipo tienen que coincidir. */
export function checkFile(purpose, file) {
  const rule = ATTACHMENT_RULES[purpose]; const type = contentTypeOf(purpose, file);
  if (!type || !rule.types[type].includes(ext(file.name))) return 'FILE_TYPE';
  if (!file.size) return 'FILE_EMPTY';
  return file.size > rule.maxBytes ? 'FILE_TOO_LARGE' : null;
}
export const acceptOf = (purpose) => Object.values(ATTACHMENT_RULES[purpose].types).flat().map((e) => '.' + e).join(',');
