const CACHE_NAME = 'marcus-today-v19';
const APP_SHELL = [
  '/',
  '/index.html',
  '/Marcus%20Today%20Interface.html',
  '/assets/css/marcus-today.css',
  '/assets/js/supabase-config.js',
  '/assets/js/data-layer.js',
  '/assets/js/marcus-core.js',
  '/assets/js/marcus-sections.js',
  '/assets/js/marcus-state.js',
  '/assets/js/marcus-render.js',
  '/assets/js/marcus-events.js',
  '/assets/js/marcus-weather.js',
  '/assets/js/theme.js',
  '/assets/js/app.js',
  '/assets/js/backup.js',
  '/assets/js/nav.js',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/Marcus%20Today%20Interface.html'))
    );
    return;
  }

  const isAppAsset = /\.(js|css|html|webmanifest)$/i.test(url.pathname) || url.pathname === '/';
  if (isAppAsset) {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
      return res;
    }))
  );
});
