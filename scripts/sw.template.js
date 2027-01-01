// Uygulamanın dosyalarını cihazda saklar: açılış ve sayfa geçişleri interneti beklemez.
// Kayıtlara dokunmaz (onlar IndexedDB'de) ve GitHub'dan okunan kayıtları saklamaz.
// out/sw.js, scripts/postbuild.mjs tarafından bu dosyadan üretilir.
const VERSION = __VERSION__;
const BASE = __BASE__;
const FILES = __FILES__;
const PREFIX = `bizim-butce${BASE}:`;
const CACHE = PREFIX + VERSION;

const isHashed = (path) => path.startsWith(`${BASE}/_next/static/`);

async function install() {
  const cache = await caches.open(CACHE);
  const queue = [...FILES];
  const worker = async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      // Adında sürümü olan dosya önceki sürümde varsa yeniden indirilmez
      const old = isHashed(path) ? await caches.match(path) : undefined;
      const response = old ?? (await fetch(path, { cache: 'no-cache' }));
      if (!response.ok || response.redirected) throw new Error(`${path}: ${response.status}`);
      await cache.put(path, response);
    }
  };
  // Biri bile inmezse kurulum iptal olur, eski sürüm çalışmaya devam eder
  try {
    await Promise.all(Array.from({ length: 6 }, worker));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
  await self.skipWaiting();
}

async function activate() {
  // Açık kalmış eski sayfalar için bir önceki sürüm de tutulur
  const own = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
  await Promise.all(own.slice(0, -1).map((key) => caches.delete(key)));
  await self.clients.claim();
}

async function respond(request, path) {
  const cached = (await (await caches.open(CACHE)).match(path)) ?? (isHashed(path) ? await caches.match(path) : undefined);
  if (!cached) return fetch(request);
  return request.method === 'HEAD' ? new Response(null, { headers: cached.headers }) : cached;
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(`${BASE}/`)) return;
  if (request.method !== 'GET' && request.method !== 'HEAD') return;
  event.respondWith(respond(request, url.pathname));
});
