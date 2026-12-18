const CACHE = 'alias-static-v44';
const FILES = [
  './',
  './index.html',
  './assets/fonts.css?v=30',
  './assets/fonts/alias-font-1.woff2',
  './assets/fonts/alias-font-2.woff2',
  './assets/fonts/alias-font-3.woff2',
  './assets/fonts/alias-font-4.woff2',
  './assets/fonts/alias-font-5.woff2',
  './assets/fonts/alias-font-6.woff2',
  './assets/fonts/alias-font-7.woff2',
  './assets/fonts/alias-font-8.woff2',
  './assets/fonts/alias-font-9.woff2',
  './assets/fonts/alias-font-10.woff2',
  './assets/fonts/alias-font-11.woff2',
  './assets/fonts/alias-font-12.woff2',
  './styles.css?v=44',
  './appearance.js?v=30',
  './entry.js?v=44',
  './app.js?v=44',
  './game-rules.js?v=41',
  './play-modes.js?v=43',
  './history.js?v=41',
  './review.js?v=41',
  './session.js?v=43',
  './storage.js?v=41',
  './navigation.js?v=41',
  './pwa.js?v=44',
  './preferences.js?v=44',
  './words.js?v=41',
  './word-bank.js?v=41',
  './definitions.js?v=41',
  './src/engine/game-state.js?v=41',
  './src/engine/turn-engine.js?v=43',
  './src/engine/party-challenges.js?v=41',
  './src/engine/match-stats.js?v=41',
  './src/services/word-pool.js?v=30',
  './src/services/definitions-loader.js?v=41',
  './src/services/diagnostics.js?v=41',
  './src/services/action-queue.js?v=41',
  './src/services/game-store.js?v=41',
  './src/controllers/setup-actions.js?v=44',
  './src/ui/dom.js?v=44',
  './src/ui/home-view.js?v=44',
  './src/ui/stats-view.js?v=44',
  './src/ui/words-view.js?v=44',
  './src/ui/setup-view.js?v=44',
  './src/ui/game-view.js?v=44',
  './src/ui/dialogs.js?v=44',
  './src/ui/scroll-preserve.js?v=38',
  './src/ui/ambient-canvas.js?v=30',
  './src/ui/motion.js?v=30',
  './src/ui/deck-controller.js?v=28',
  './manifest.webmanifest?v=30',
  './icon.svg?v=18',
  './icon-192-v18.png',
  './icon-512-v18.png',
  './icon-maskable-v18.png',
  './apple-touch-icon-v18.png',
  './word-data-notice.txt'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => /^(alias-static-|svoyi-slova-static-)/.test(key) && key !== CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'OFFLINE_STATUS' || !event.ports[0]) return;
  event.waitUntil(
    caches.open(CACHE).then(async cache => {
      const entries = await Promise.all(FILES.map(file => cache.match(file)));
      event.ports[0].postMessage({ ready: entries.every(Boolean) });
    })
  );
});

// Only the shipped assets enter this cache. Navigation query variants share one key.
const workerBase = new URL('./', self.location.href);
const assetUrls = new Set(FILES.map(file => new URL(file, workerBase).href));
const indexUrl = new URL('./index.html', workerBase).href;

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const navigation = event.request.mode === 'navigate' &&
    [workerBase.pathname, new URL(indexUrl).pathname].includes(url.pathname);
  const key = navigation ? indexUrl : assetUrls.has(url.href) ? url.href : null;
  if (!key) return;

  if (navigation) {
    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = await cache.match(key);
        const networkFetch = fetch(event.request)
          .then(response => {
            if (response.ok) event.waitUntil(cache.put(key, response.clone()));
            return response;
          })
          .catch(() => null);
        try {
          const response = cached
            ? await Promise.race([
                networkFetch,
                new Promise(resolve => setTimeout(() => resolve(null), 2500))
              ])
            : await networkFetch;
          if (!response) return cached || Response.error();
          if (response.status >= 500 || response.status === 408) {
            return cached || response;
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Versioned static assets (including art, word-bank, and lazy definitions) load cache-first.
  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(key);
      if (cached) return cached;
      try {
        const response = await fetch(event.request);
        if (response.ok) event.waitUntil(cache.put(key, response.clone()));
        return response;
      } catch {
        return Response.error();
      }
    })
  );
});
