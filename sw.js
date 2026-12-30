/* Service worker приложения «Учёт».
   Стратегия: сеть → кэш (network first). Когда есть интернет, всегда свежая версия;
   офлайн приложение открывается из кэша. При обновлении файлов увеличьте CACHE_VERSION. */
const CACHE_VERSION = 'uchet-v1.9.2';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './staff-costs.js',
  './kaspi.js',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/winter.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/kaspi.svg',
  './fonts/inter-cyrillic-ext.woff2',
  './fonts/inter-cyrillic.woff2',
  './fonts/inter-latin-ext.woff2',
  './fonts/inter-latin.woff2',
  './vendor/pdf.min.mjs',
  './vendor/pdf.worker.min.mjs'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('uchet-v') && k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) {
        // Для навигации всегда храним под index.html, чтобы работал офлайн-фолбэк
        const key = req.mode === 'navigate' ? './index.html' : req;
        cache.put(key, fresh.clone()).catch(() => {});
      }
      return fresh;
    } catch (err) {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      return new Response('Нет подключения к интернету', {
        status: 503,
        statusText: 'Offline',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
