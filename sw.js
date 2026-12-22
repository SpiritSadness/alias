const CACHE = 'unify-static-v66';
const FILES = [
  './src/services/restore-draft.js?v=66',
  './src/services/family-policy.js?v=64',
  './src/services/party-timer.js?v=62',
  './',
  './index.html',
  './privacy.html',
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
  './styles.css?v=62',
  './appearance.js?v=30',
  './entry.js?v=66',
  './app.js?v=66',
  './game-rules.js?v=62',
  './play-modes.js?v=43',
  './history.js?v=41',
  './review.js?v=41',
  './session.js?v=43',
  './storage.js?v=66',
  './navigation.js?v=46',
  './pwa.js?v=66',
  './preferences.js?v=62',
  './words.js?v=41',
  './word-bank.js?v=41',
  './definitions.js?v=41',
  './src/data/tod-prompts.js?v=57',
  './src/data/never-prompts.js?v=46',
  './src/engine/game-state.js?v=62',
  './src/engine/turn-engine.js?v=62',
  './src/engine/party-challenges.js?v=41',
  './src/engine/match-stats.js?v=62',
  './src/services/app-settings.js?v=65r4',
  './src/services/content-provider.js?v=65r3',
  './src/services/entitlements.js?v=47',
  './src/services/wake-lock.js?v=47',
  './src/services/native-bridge.js?v=49',
  './src/services/deck-share.js?v=47',
  './src/services/word-pool.js?v=62',
  './src/services/card-deck.js?v=66',
  './src/services/company-roster.js?v=58',
  './src/services/tod-deck.js?v=66',
  './src/services/never-deck.js?v=66',
  './src/services/definitions-loader.js?v=51',
  './src/services/diagnostics.js?v=41',
  './src/services/action-queue.js?v=41',
  './src/services/game-store.js?v=66',
  './src/games/registry.js?v=51',
  './src/controllers/setup-actions.js?v=66',
  './src/controllers/party-games-controller.js?v=66',
  './src/controllers/app-system-actions.js?v=65r3',
  './src/controllers/alias-game-actions.js?v=66',
  './src/ui/dom.js?v=62',
  './src/ui/home-view.js?v=64',
  './src/ui/stats-view.js?v=62',
  './src/ui/words-view.js?v=62',
  './src/ui/setup-view.js?v=66',
  './src/ui/game-view.js?v=62',
  './src/ui/unify-view.js?v=66',
  './src/ui/dialogs.js?v=62',
  './src/ui/scroll-preserve.js?v=38',
  './src/ui/ambient-canvas.js?v=62',
  './src/ui/unify-scene.js?v=62',
  './src/ui/motion.js?v=47',
  './src/ui/deck-controller.js?v=28',
  './manifest.webmanifest?v=46',
  './icon.svg?v=46',
  './icon-192-v46.png',
  './icon-512-v46.png',
  './icon-maskable-v46.png',
  './apple-touch-icon-v46.png',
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
          .filter(key => /^(unify-static-|alias-static-|svoyi-slova-static-)/.test(key) && key !== CACHE)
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
