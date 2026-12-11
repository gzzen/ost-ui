/**
 * Lightweight production HTTP server for the built OpenScientist frontend (F0.1).
 *
 * Responsibilities:
 * 1. Reverse-proxy `/api/v1/*` requests to the upstream OpenScientist backend
 *    with SSE streaming headers preserved.
 * 2. Serve static assets from `dist/` with SPA fallback to `dist/index.html`.
 *
 * Environment variables:
 * - `PORT`: listening port (default `3000`).
 * - `OPENSCIENTIST_BACKEND`: upstream backend origin (default `http://localhost:8080`).
 */
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 3000);
const BACKEND_URL = new URL(process.env.OPENSCIENTIST_BACKEND || 'http://localhost:8080');

/** Content-Type mapping for static assets served from `dist/`. */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

/**
 * Streams an incoming `/api/v1/*` request to `BACKEND_URL` and pipes the response back.
 * Disables response buffering when the upstream returns `text/event-stream` (SSE).
 *
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 */
function proxyApi(req, res) {
  const client = BACKEND_URL.protocol === 'https:' ? https : http;
  const targetPath = req.url || '/';
  // Rewrite Host header so virtual-hosted backends accept the proxied request.
  const headers = { ...req.headers, host: BACKEND_URL.host };

  const proxyReq = client.request(
    {
      hostname: BACKEND_URL.hostname,
      port: BACKEND_URL.port || (BACKEND_URL.protocol === 'https:' ? 443 : 80),
      path: targetPath,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      const resHeaders = { ...proxyRes.headers };
      if ((resHeaders['content-type'] || '').includes('text/event-stream')) {
        resHeaders['cache-control'] = 'no-cache';
        resHeaders['x-accel-buffering'] = 'no';
      }
      res.writeHead(proxyRes.statusCode || 502, resHeaders);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ detail: `Proxy error reaching ${BACKEND_URL.origin}: ${err.message}` }));
    }
  });

  req.pipe(proxyReq);
}

/**
 * Main HTTP router: forwards `/api/v1/*` to the backend and serves static files
 * (falling back to `index.html` for client-side routes and preventing traversal
 * outside `DIST_DIR`).
 */
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath.startsWith('/api/v1')) {
    proxyApi(req, res);
    return;
  }

  let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`OpenScientist UI listening on http://localhost:${PORT} (proxying /api/v1 -> ${BACKEND_URL.origin})`);
});
