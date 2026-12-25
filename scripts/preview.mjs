// Test-only loopback origin. No request logging or forwarding to arbitrary origins.
import { createServer, request } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
const root = resolve('dist/preview/browser');
if (!existsSync(resolve(root, 'index.html'))) throw Error('Run npm run build:preview first.');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
};
const server = createServer((req, res) => {
  const fail = (code) => {
    if (!res.headersSent) res.writeHead(code);
    res.end();
  };
  if (
    !['localhost:4200', '127.0.0.1:4200', '[::1]:4200'].includes(req.headers.host) ||
    !req.url.startsWith('/') ||
    req.url.startsWith('//')
  )
    return fail(400);
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
  );
  if (req.url.startsWith('/api/v1/')) {
    const upstream = request(
      {
        hostname: '127.0.0.1',
        port: 5188,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: '127.0.0.1:5188' },
      },
      (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400) {
          response.resume();
          return fail(502);
        }
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      },
    );
    res.on('close', () => upstream.destroy());
    upstream.on('error', () => fail(502));
    req.pipe(upstream);
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return fail(400);
  }
  let file = resolve(root, '.' + pathname);
  if ((file !== root && !file.startsWith(root + sep)) || pathname.includes('\0')) return fail(400);
  if (!existsSync(file) || !statSync(file).isFile()) {
    if (extname(file) && file !== root) return fail(404);
    file = resolve(root, 'index.html');
  }
  res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
  createReadStream(file)
    .on('error', () => fail(404))
    .pipe(res);
});
server.listen(4200, 'localhost', () => console.log('Test preview http://localhost:4200'));
