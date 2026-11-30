// Service worker sederhana: cache aset statis agar game bisa dibuka cepat & sebagai PWA.
const CACHE = 'kas-v2';
// basis path dari scope (mendukung subfolder seperti /idol_game/)
const BASE = new URL(self.registration.scope).pathname;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([BASE, BASE + 'icon-192.png', BASE + 'icon-512.png'])).catch(() => undefined));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith(BASE + 'api/') || url.origin !== self.location.origin) return;
  // aset _next/static & sprite: cache-first; halaman: network-first
  if (url.pathname.startsWith(BASE + '_next/static/') || url.pathname.startsWith(BASE + 'sprites/') || url.pathname.endsWith('.png')) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })));
  } else {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((hit) => hit || caches.match(BASE))));
  }
});
