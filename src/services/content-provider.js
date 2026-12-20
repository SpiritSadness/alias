/**
 * Unified online/offline content provider with prefetch buffering, timeout-based
 * fallback, recovery hysteresis, and persistent local caching for Unify games.
 *
 * Stage 1 uses a clearly isolated local stub adapter (`stubRemoteFetch`) when no
 * real backend `endpoint` is configured so the full UX and auto-switching can be
 * tested without network costs or API keys in the client.
 * Stage 2 drops in a Cloudflare Worker / Supabase URL via `endpoint`.
 */

export const ONLINE_CACHE_STORAGE_KEY = 'unify-online-cache-v1';
const MAX_CACHED_PER_GAME = 500;
const DEFAULT_TIMEOUT_MS = 2500;
const DEFAULT_RECOVERY_SUCCESSES = 2;
const DEFAULT_RECHECK_MS = 25000;
const DEFAULT_BATCH_SIZE = 16;

function normalizeCard(raw) {
  if (!raw || typeof raw.id !== 'string' || typeof raw.text !== 'string') return null;
  const text = raw.text.trim().slice(0, 180);
  if (!raw.id || text.length < 4) return null;
  return { ...raw, text };
}

function defaultStubFetcher() {
  // Stage-1 mock remote source: succeeds whenever device appears online and no real backend exists.
  // Returns no extra fabricated cards so offline pools stay deduplicated; real server cards arrive in Stage 2.
  return async ({ signal }) => {
    if (signal?.aborted) {
      throw new Error('Request aborted');
    }
    return { ok: true, cards: [], source: 'stub' };
  };
}

export function createContentProvider({
  storage = null,
  isOfflineOnly = () => false,
  endpoint = '',
  fetchImpl = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null,
  remoteFetcher = null,
  navigatorRef = typeof globalThis.navigator !== 'undefined' ? globalThis.navigator : null,
  win = typeof globalThis.window !== 'undefined' ? globalThis.window : null,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  recoverySuccesses = DEFAULT_RECOVERY_SUCCESSES,
  recheckMs = DEFAULT_RECHECK_MS,
  batchSize = DEFAULT_BATCH_SIZE,
  onStatusChange = () => {}
} = {}) {
  const hasRealEndpoint = typeof endpoint === 'string' && endpoint.trim().length > 0;
  const fetcher = typeof remoteFetcher === 'function'
    ? remoteFetcher
    : hasRealEndpoint && typeof fetchImpl === 'function'
      ? async ({ action, payload, signal }) => {
          const url = `${endpoint.replace(/\/+$/, '')}/v1/${action}`;
          const res = await fetchImpl(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload || {}),
            signal
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        }
      : defaultStubFetcher();

  let effectiveMode = 'offline';
  let offlineReason = isOfflineOnly() ? 'manual' : 'network';
  let consecutiveSuccesses = 0;
  let recheckTimer = 0;
  let disposed = false;
  let inflightCheck = null;
  const buffers = new Map(); // bucketKey -> Array<card>
  const inflightPrefetch = new Set();
  const cachedByGame = { tod: [], never: [], alias: [] };

  function loadCache() {
    if (!storage) return;
    try {
      const raw = storage.getItem(ONLINE_CACHE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      for (const game of ['tod', 'never', 'alias']) {
        if (Array.isArray(parsed?.[game])) {
          cachedByGame[game] = parsed[game]
            .map(normalizeCard)
            .filter(Boolean)
            .slice(-MAX_CACHED_PER_GAME);
        }
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  function saveCache() {
    if (!storage) return;
    try {
      storage.setItem(ONLINE_CACHE_STORAGE_KEY, JSON.stringify(cachedByGame));
    } catch {
      // Ignore quota errors
    }
  }

  function mergeIntoCache(game, cards) {
    if (!cachedByGame[game] || !Array.isArray(cards) || !cards.length) return 0;
    const seenIds = new Set(cachedByGame[game].map(c => c.id));
    const seenTexts = new Set(cachedByGame[game].map(c => c.text.toLocaleLowerCase('ru')));
    let added = 0;
    for (const item of cards) {
      const card = normalizeCard(item);
      if (!card) continue;
      const key = card.text.toLocaleLowerCase('ru');
      if (seenIds.has(card.id) || seenTexts.has(key)) continue;
      seenIds.add(card.id);
      seenTexts.add(key);
      cachedByGame[game].push(card);
      added += 1;
    }
    if (added > 0) {
      if (cachedByGame[game].length > MAX_CACHED_PER_GAME) {
        cachedByGame[game] = cachedByGame[game].slice(-MAX_CACHED_PER_GAME);
      }
      saveCache();
    }
    return added;
  }

  function setStatus(nextMode, nextReason) {
    if (effectiveMode === nextMode && offlineReason === nextReason) return false;
    effectiveMode = nextMode;
    offlineReason = nextReason;
    if (effectiveMode === 'online') {
      stopRecheckLoop();
    } else if (offlineReason === 'network') {
      startRecheckLoop();
    } else {
      stopRecheckLoop();
    }
    try {
      onStatusChange(getStatus());
    } catch {
      // Isolate subscriber errors
    }
    return true;
  }

  function getStatus() {
    return {
      mode: effectiveMode,
      isOnline: effectiveMode === 'online',
      offlineReason: effectiveMode === 'offline' ? offlineReason : null,
      manualOffline: Boolean(isOfflineOnly()),
      cachedCounts: {
        tod: cachedByGame.tod.length,
        never: cachedByGame.never.length,
        alias: cachedByGame.alias.length
      }
    };
  }

  async function callWithTimeout(action, payload) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = 0;
    try {
      const work = fetcher({ action, payload, signal: controller?.signal });
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller?.abort?.();
          reject(new Error('timeout'));
        }, timeoutMs);
      });
      return await Promise.race([work, timeout]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function evaluateImmediateOffline() {
    if (isOfflineOnly()) {
      consecutiveSuccesses = 0;
      setStatus('offline', 'manual');
      return true;
    }
    if (navigatorRef && navigatorRef.onLine === false) {
      consecutiveSuccesses = 0;
      setStatus('offline', 'network');
      return true;
    }
    return false;
  }

  async function checkConnectivity({ forceImmediateRecovery = false } = {}) {
    if (disposed) return getStatus();
    if (evaluateImmediateOffline()) return getStatus();
    if (inflightCheck) return inflightCheck;

    inflightCheck = (async () => {
      try {
        const res = await callWithTimeout('ping', {});
        if (res && res.ok === false) throw new Error('server-not-ok');
        consecutiveSuccesses += 1;
        const needed = forceImmediateRecovery || offlineReason === 'manual' ? 1 : recoverySuccesses;
        if (effectiveMode === 'online' || consecutiveSuccesses >= needed) {
          setStatus('online', null);
        }
      } catch {
        consecutiveSuccesses = 0;
        setStatus('offline', 'network');
      } finally {
        inflightCheck = null;
      }
      return getStatus();
    })();
    return inflightCheck;
  }

  function syncSetting() {
    if (isOfflineOnly()) {
      consecutiveSuccesses = 0;
      setStatus('offline', 'manual');
      return getStatus();
    }
    if (navigatorRef && navigatorRef.onLine === false) {
      consecutiveSuccesses = 0;
      setStatus('offline', 'network');
      return getStatus();
    }
    // Optimistically flip straight to online when user leaves manual Offline while browser reports online
    if (offlineReason === 'manual') {
      consecutiveSuccesses = 1;
      setStatus('online', null);
    }
    void checkConnectivity({ forceImmediateRecovery: true });
    return getStatus();
  }

  function startRecheckLoop() {
    if (disposed || recheckTimer || !recheckMs || recheckMs <= 0) return;
    recheckTimer = setInterval(() => {
      if (!isOfflineOnly()) void checkConnectivity();
    }, recheckMs);
  }

  function stopRecheckLoop() {
    if (!recheckTimer) return;
    clearInterval(recheckTimer);
    recheckTimer = 0;
  }

  async function prefetch({ game, bucketKey, params = {}, excludeIds = [] }) {
    if (disposed || !game || !bucketKey || evaluateImmediateOffline()) return 0;
    if (inflightPrefetch.has(bucketKey)) return 0;
    inflightPrefetch.add(bucketKey);
    try {
      const res = await callWithTimeout('cards', {
        game,
        ...params,
        excludeIds,
        limit: batchSize
      });
      if (!res || res.ok === false || !Array.isArray(res.cards)) {
        throw new Error('bad-payload');
      }
      consecutiveSuccesses += 1;
      if (effectiveMode !== 'online' && consecutiveSuccesses >= recoverySuccesses) {
        setStatus('online', null);
      }
      const existingBuf = buffers.get(bucketKey) || [];
      const bufIds = new Set(existingBuf.map(c => c.id));
      let pushed = 0;
      for (const raw of res.cards) {
        const card = normalizeCard(raw);
        if (!card || bufIds.has(card.id)) continue;
        existingBuf.push(card);
        bufIds.add(card.id);
        pushed += 1;
      }
      if (pushed) buffers.set(bucketKey, existingBuf);
      mergeIntoCache(game, res.cards);
      return pushed;
    } catch {
      consecutiveSuccesses = 0;
      setStatus('offline', 'network');
      return 0;
    } finally {
      inflightPrefetch.delete(bucketKey);
    }
  }

  function takeBufferedCard(bucketKey, { excludeId = null, seenIds = null } = {}) {
    const buf = buffers.get(bucketKey);
    if (!buf || !buf.length) return null;
    while (buf.length > 0) {
      const candidate = buf.shift();
      if (!candidate) continue;
      if (excludeId && candidate.id === excludeId) continue;
      if (seenIds && seenIds.has(candidate.id)) continue;
      return candidate;
    }
    return null;
  }

  function getCachedCards(game) {
    return Array.isArray(cachedByGame[game]) ? [...cachedByGame[game]] : [];
  }

  function getBufferSize(bucketKey) {
    return (buffers.get(bucketKey) || []).length;
  }

  function clearCache() {
    buffers.clear();
    cachedByGame.tod = [];
    cachedByGame.never = [];
    cachedByGame.alias = [];
    try {
      storage?.removeItem?.(ONLINE_CACHE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function startMonitoring() {
    if (!win?.addEventListener) return () => {};
    const handleOnline = () => {
      if (!isOfflineOnly()) void checkConnectivity({ forceImmediateRecovery: false });
    };
    const handleOffline = () => {
      consecutiveSuccesses = 0;
      setStatus('offline', 'network');
    };
    win.addEventListener('online', handleOnline);
    win.addEventListener('offline', handleOffline);
    return () => {
      disposed = true;
      stopRecheckLoop();
      win.removeEventListener('online', handleOnline);
      win.removeEventListener('offline', handleOffline);
    };
  }

  // Initial synchronous boot state: avoid flashing Offline on normal online launch
  loadCache();
  if (isOfflineOnly()) {
    effectiveMode = 'offline';
    offlineReason = 'manual';
  } else if (navigatorRef && navigatorRef.onLine === false) {
    effectiveMode = 'offline';
    offlineReason = 'network';
  } else {
    effectiveMode = 'online';
    offlineReason = null;
  }

  return {
    isOnline: () => effectiveMode === 'online',
    getStatus,
    syncSetting,
    checkConnectivity,
    prefetch,
    takeBufferedCard,
    getCachedCards,
    getBufferSize,
    clearCache,
    startMonitoring,
    dispose() {
      disposed = true;
      stopRecheckLoop();
    }
  };
}
