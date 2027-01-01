#!/usr/bin/env node
// Statik çıktıyı (out/ klasörü) GitHub Pages'e benzer şekilde bilgisayarda gösterir.
// Kullanım: npm run build && npm run preview
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'out');
const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');
const port = Number(process.env.PORT ?? 3000);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

if (!existsSync(root)) {
  console.error('out/ klasörü yok. Önce "npm run build" çalıştırın.');
  process.exit(1);
}

createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  if (base) {
    if (path === '/' || path === base) {
      res.writeHead(302, { Location: `${base}/` });
      return res.end();
    }
    if (!path.startsWith(`${base}/`)) {
      res.writeHead(404);
      return res.end('Bulunamadı');
    }
    path = path.slice(base.length);
  }
  let file = normalize(join(root, path));
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403);
    return res.end();
  }
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith('/')) {
      res.writeHead(301, { Location: `${base}${path}/` });
      return res.end();
    }
    file = join(file, 'index.html');
  }
  if (!existsSync(file)) {
    const notFound = join(root, '404.html');
    res.writeHead(404, { 'Content-Type': types['.html'] });
    return existsSync(notFound) ? createReadStream(notFound).pipe(res) : res.end('404');
  }
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(port, () => {
  console.log(`Bizim Bütçe önizleme: http://localhost:${port}${base}/`);
});
