// Servidor estático SOLO de desarrollo (no se publica). En producción el
// sitio sale de un bucket estático detrás del balanceador, igual que qr,
// booking y assist: las páginas sin extensión se sirven como HTML.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 4182;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.yaml': 'text/yaml; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};
const mimeFor = (f) => { const ext = path.extname(f); return ext ? (MIME[ext] || 'application/octet-stream') : 'text/html; charset=utf-8'; };

http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); res.end('Bad request'); return; }
  if (urlPath === '/') urlPath = '/index.html';
  if (urlPath === '/app' || urlPath === '/app/') { res.writeHead(302, { Location: '/app/dashboard' }); res.end(); return; }
  const filePath = path.join(ROOT, urlPath);
  if (!filePath.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found: ' + urlPath); return; }
    const type = mimeFor(filePath);
    const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
    if (type.startsWith('text/html')) {
      // Solo la vista previa del widget se puede incrustar, y solo desde este origen.
      const framable = urlPath === '/app/widget-preview';
      headers['X-Frame-Options'] = framable ? 'SAMEORIGIN' : 'DENY';
      headers['Content-Security-Policy'] = `frame-ancestors ${framable ? "'self'" : "'none'"}`;
    }
    res.writeHead(200, headers);
    res.end(data);
  });
}).listen(PORT, () => console.log('skrat.me connect static server on http://localhost:' + PORT));
