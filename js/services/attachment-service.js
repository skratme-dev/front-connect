/**
 * Archivos: 1) se pide el alta con sus metadatos, 2) el navegador sube el
 * contenido a la URL firmada y de un solo uso que devuelve el backend y
 * 3) el backend lo analiza antes de dejar usarlo. En la demo no hay
 * almacenamiento: uploadUrl llega a null y el contenido no sale del equipo.
 */
import { req, newIdempotencyKey } from './http.js';
import { checkFile, contentTypeOf } from '../domain/attachments.js';

export const AttachmentService = {
  create: (body, key = newIdempotencyKey()) => req('POST', '/connect/attachments', { body, idempotencyKey: key }),
};

export async function uploadFile(purpose, file) {
  const code = checkFile(purpose, file);
  if (code) throw Object.assign(new Error(code), { code, status: 422 });
  const contentType = contentTypeOf(purpose, file);
  const a = await AttachmentService.create({ purpose, fileName: file.name, contentType, sizeBytes: file.size });
  if (a.uploadUrl) {
    // PUT directo al almacenamiento: sin Authorization, la URL ya va firmada.
    const res = await fetch(a.uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file }).catch(() => null);
    if (!res || !res.ok) throw Object.assign(new Error('UPLOAD_FAILED'), { code: 'UPLOAD_FAILED', status: res ? res.status : 0 });
  }
  return a;
}
