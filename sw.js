/**
 * Service worker: офлайн-оболочка приложения.
 *
 * Кэшируется только статика сайта (HTML, CSS, шрифты, модули, иконки).
 * Поток, API AzuraCast и обложки треков идут с других источников и не
 * перехватываются — эфир всегда свежий.
 *
 * Стратегии:
 *   - переходы по страницам (navigation) — сеть, при офлайне кэш index.html;
 *   - остальная статика — из кэша сразу, свежая копия тихо обновляется
 *     в фоне (stale-while-revalidate).
 */

const CACHE = 'datamosh-radio-v2';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './css/style.css',
  './fonts/ibm-plex-sans-cyrillic.woff2',
  './fonts/ibm-plex-sans-latin.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/main.js',
  './js/config.js',
  './js/player.js',
  './js/metadata.js',
  './js/icy.js',
  './js/now-playing.js',
  './js/history.js',
  './js/favorites.js',
  './js/track.js',
  './js/storage.js',
  './js/ui.js',
  './js/library-ui.js',
  './js/visualizer.js',
  './js/install.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./'))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || network;
    }),
  );
});
