// Uygulamanın dosyalarını cihazda saklar: açılış ve sayfa geçişleri interneti beklemez.
// Kayıtlara dokunmaz (onlar IndexedDB'de) ve GitHub'dan okunan kayıtları saklamaz.
// out/sw.js, scripts/postbuild.mjs tarafından bu dosyadan üretilir.
const VERSION = "9e6b2d3f5ff0";
const BASE = "/bizim-butce";
const FILES = ["/bizim-butce/404/","/bizim-butce/__next.!KGFwcCk.__PAGE__.txt","/bizim-butce/__next._tree.txt","/bizim-butce/_next/static/chunks/02oaqj2sy5d9n.js","/bizim-butce/_next/static/chunks/04j01-9n0rr16.js","/bizim-butce/_next/static/chunks/0bhzqb-st9d5d.js","/bizim-butce/_next/static/chunks/0cz1d0mv5g_q7.js","/bizim-butce/_next/static/chunks/0n6xi_zp7ox3-.js","/bizim-butce/_next/static/chunks/0rqp_ps350r_a.js","/bizim-butce/_next/static/chunks/12ann291mvr1t.js","/bizim-butce/_next/static/chunks/12g24bl_25g-b.js","/bizim-butce/_next/static/chunks/12zzghlqdi8c5.js","/bizim-butce/_next/static/chunks/15k0kbtwgbotl.js","/bizim-butce/_next/static/chunks/16m1utqvofvis.js","/bizim-butce/_next/static/chunks/19dvj66e_xx3d.js","/bizim-butce/_next/static/chunks/1ftqnwjm-dtps.js","/bizim-butce/_next/static/chunks/1ge-tom1yta9w.css","/bizim-butce/_next/static/chunks/1w998bag4a2ul.js","/bizim-butce/_next/static/chunks/1yd_31bldv64d.js","/bizim-butce/_next/static/chunks/275g-e5ymtokx.js","/bizim-butce/_next/static/chunks/27buw87vlbvnf.js","/bizim-butce/_next/static/chunks/2kzpb2luvc8u8.js","/bizim-butce/_next/static/chunks/2mq-pu4_mzyzw.js","/bizim-butce/_next/static/chunks/2mql5o588mbb5.js","/bizim-butce/_next/static/chunks/2oq4oel5gh4br.js","/bizim-butce/_next/static/chunks/2zgr4ocws9bkg.js","/bizim-butce/_next/static/chunks/32pgg8ln0u1xu.js","/bizim-butce/_next/static/chunks/33vms9dvg_fs_.js","/bizim-butce/_next/static/chunks/3b2e2hlmp0878.js","/bizim-butce/_next/static/chunks/3dz7-lnxhqdio.js","/bizim-butce/_next/static/chunks/3g9co7hnr0_dj.js","/bizim-butce/_next/static/chunks/3pw-pqztwm0du.js","/bizim-butce/_next/static/chunks/3rzepx_zr1_ia.js","/bizim-butce/_next/static/chunks/40r0yqqndoaed.js","/bizim-butce/_next/static/chunks/turbopack-2gaelrig2qwcf.js","/bizim-butce/_next/static/dDH6HYBXmjQEDtJknRgql/_buildManifest.js","/bizim-butce/_next/static/dDH6HYBXmjQEDtJknRgql/_clientMiddlewareManifest.js","/bizim-butce/_next/static/dDH6HYBXmjQEDtJknRgql/_ssgManifest.js","/bizim-butce/_next/static/media/apple-icon.3p50h06fyb5c3.png","/bizim-butce/_next/static/media/icon.3ot3iz0o7rlre.svg","/bizim-butce/_next/static/media/inter-latin-ext-wght-normal.1x500p7w39ty8.woff2","/bizim-butce/_next/static/media/inter-latin-wght-normal.2gjwc3b6smagq.woff2","/bizim-butce/_not-found/__next._not-found.__PAGE__.txt","/bizim-butce/_not-found/__next._tree.txt","/bizim-butce/_not-found/","/bizim-butce/_not-found/index.txt","/bizim-butce/apple-icon.png","/bizim-butce/ayarlar/__next.!KGFwcCk.ayarlar.__PAGE__.txt","/bizim-butce/ayarlar/__next._tree.txt","/bizim-butce/ayarlar/","/bizim-butce/ayarlar/index.txt","/bizim-butce/icon-192.png","/bizim-butce/icon-512.png","/bizim-butce/icon.svg","/bizim-butce/","/bizim-butce/index.txt","/bizim-butce/islemler/__next.!KGFwcCk.islemler.__PAGE__.txt","/bizim-butce/islemler/__next._tree.txt","/bizim-butce/islemler/duzenle/__next.!KGFwcCk.islemler.duzenle.__PAGE__.txt","/bizim-butce/islemler/duzenle/__next._tree.txt","/bizim-butce/islemler/duzenle/","/bizim-butce/islemler/duzenle/index.txt","/bizim-butce/islemler/","/bizim-butce/islemler/index.txt","/bizim-butce/islemler/yeni/__next.!KGFwcCk.islemler.yeni.__PAGE__.txt","/bizim-butce/islemler/yeni/__next._tree.txt","/bizim-butce/islemler/yeni/","/bizim-butce/islemler/yeni/index.txt","/bizim-butce/izle/__next._tree.txt","/bizim-butce/izle/__next.izle.__PAGE__.txt","/bizim-butce/izle/","/bizim-butce/izle/index.txt","/bizim-butce/kurulum/__next._tree.txt","/bizim-butce/kurulum/__next.kurulum.__PAGE__.txt","/bizim-butce/kurulum/","/bizim-butce/kurulum/index.txt","/bizim-butce/manifest.webmanifest","/bizim-butce/raporlar/__next.!KGFwcCk.raporlar.__PAGE__.txt","/bizim-butce/raporlar/__next._tree.txt","/bizim-butce/raporlar/","/bizim-butce/raporlar/index.txt"];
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
