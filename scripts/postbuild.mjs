#!/usr/bin/env node
// "next build" sonrası out/ klasörünü yayına hazırlar ("npm run build" içinde çalışır):
//  1) Sayfa geçiş dosyalarının adını düzeltir. Next.js, Windows'ta "__next.a.b.txt"
//     yerine "__next.a/b.txt" yazar; tarayıcı ilkini istediği için 404 alır.
//  2) Uygulama dosyalarını cihazda saklayan sw.js dosyasını üretir.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = join(root, 'out');
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '.git') return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const segmentDirs = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory() || entry.name === '_next' || entry.name === '.git') return [];
    const path = join(dir, entry.name);
    return entry.name.startsWith('__next') ? [{ parent: dir, path }] : segmentDirs(path);
  });

let renamed = 0;
for (const { parent, path } of segmentDirs(out)) {
  for (const file of walk(path)) {
    const target = join(parent, relative(parent, file).split(sep).join('.'));
    if (existsSync(target)) throw new Error(`Dosya zaten var: ${target}`);
    renameSync(file, target);
    renamed += 1;
  }
  rmSync(path, { recursive: true });
}

// Türkçe metin için latin ve latin-ext yazı tipleri yeter; diğerleri gerekirse internetten gelir
const skip = (path) =>
  path === 'sw.js' || path === '.nojekyll' || path === '404.html' || (path.endsWith('.woff2') && !/inter-latin(-ext)?-/.test(path));
const files = walk(out)
  .map((file) => ({ file, path: relative(out, file).split(sep).join('/') }))
  .filter(({ path }) => !skip(path))
  .sort((a, b) => (a.path < b.path ? -1 : 1));

const hash = createHash('sha256');
for (const { file, path } of files) hash.update(path).update(readFileSync(file));
const template = readFileSync(join(root, 'scripts', 'sw.template.js'), 'utf8');
const urls = files.map(({ path }) => encodeURI(`${base}/${path.replace(/(^|\/)index\.html$/, '$1')}`));
const version = hash.update(template).digest('hex').slice(0, 12);

writeFileSync(
  join(out, 'sw.js'),
  template
    .replace('__VERSION__', () => JSON.stringify(version))
    .replace('__BASE__', () => JSON.stringify(base))
    .replace('__FILES__', () => JSON.stringify(urls)),
);
console.log(`Yayına hazır: ${renamed} dosya adı düzeltildi, ${urls.length} dosya çevrimdışı kullanım için listelendi.`);
