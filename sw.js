const CACHE_NAME = 'myfinancesos-v5';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/data.js',
  './js/debtEngine.js',
  './js/habitEngine.js',
  './js/sync.js',
  './js/charts.js',
  './js/ui.js',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/icons/brand-glyph.svg',
  './assets/icons/sync-icon.svg',
  './assets/icons/check-icon.svg',
  './assets/icons/plus-icon.svg',
  './assets/icons/glyph-prox-sueldo.svg',
  './assets/icons/glyph-deuda-total.svg',
  './assets/icons/icon-pasaje.svg',
  './assets/icons/icon-comida.svg',
  './assets/icons/icon-sueldo.svg',
  './assets/icons/icon-deuda.svg',
  './assets/icons/star-empty.svg',
  './assets/icons/nav-hoy-active.svg',
  './assets/icons/nav-hoy.svg',
  './assets/icons/nav-deudas-active.svg',
  './assets/icons/nav-deudas.svg',
  './assets/icons/nav-analisis-active.svg',
  './assets/icons/nav-analisis.svg',
  './assets/icons/nav-ajustes-active.svg',
  './assets/icons/nav-ajustes.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.hostname.includes('script.google.com') || url.hostname.includes('googleusercontent.com')) {
    return;
  }
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
