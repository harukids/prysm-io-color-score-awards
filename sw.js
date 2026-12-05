/* PRYSM iO Awards — offline cache (no personal data leaves the device) */
const CACHE = 'prysm-awards-v17-ending-extinguish-purple-first';
const ASSETS = [
  './',
  './index.html',
  './venue.html',
  './manifest.webmanifest',
  './css/app.css',
  './css/awards.css',
  './css/presentation-builder.css',
  './css/venue.css',
  './js/app.js',
  './js/store.js',
  './js/parse.js',
  './js/ranking.js',
  './js/charts.js',
  './js/awards.js',
  './js/presentation-config.js',
  './js/presentation-validate.js',
  './js/presentation-builder.js',
  './js/presentation-stats.js',
  './js/presentation-presets.js',
  './js/presentation-storage.js',
  './js/media-store.js',
  './js/opening-ending-leds.js',
  './js/opening-ending-visual.js',
  './js/venue-channel.js',
  './js/venue.js',
  './js/pptx-export.js',
  './js/pptxgen.bundle.js',
  './assets/logo.png',
  './assets/awards/background.png',
  './assets/awards/opening/led_off.jpg',
  './assets/awards/opening/led_on.jpg',
  './assets/awards/ending/led_off.jpg',
  './assets/awards/ending/led_on.jpg',
  './assets/awards/badge-1.png',
  './assets/awards/badge-2.png',
  './assets/awards/badge-3.png',
  './assets/awards/badge-4.png',
  './assets/awards/badge-5.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
