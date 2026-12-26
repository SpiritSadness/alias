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
// A reset fence shared by browser tabs. Opaque, local only, never sent.
export const CONTENT_RESET_KEY = 'unify-content-reset-v1';
const fenceBlocked = value => value === undefined || (typeof value === 'string' && value.startsWith('pending:'));
const MAX_CACHED_PER_GAME = 500;
const DEFAULT_TIMEOUT_MS = 2500;
const DEFAULT_RECOVERY_SUCCESSES = 2;
const DEFAULT_RECHECK_MS = 25000;
const DEFAULT_BATCH_SIZE = 16;

// A page belongs to one generation. A different page's reset is not permission
// to adopt that generation and keep writing its stale in-memory state.
let documentScope = null;
export function bindDocumentResetScope(storage, onStale = () => {}) {
  const read = () => { try { return storage.getItem(CONTENT_RESET_KEY); } catch { return undefined; } };
  let stamp = read(), owned = false, invalidated = false;
  const current = () => {
    const observed = read();
    const ok = !invalidated && stamp !== undefined && (observed === stamp || (owned && typeof stamp === 'string' && observed === stamp.replace(/^pending:/,'done:')));
    if (!ok) { invalidated = true; onStale(observed); }
    return ok;
  };
  const assert = () => {
    if (!current() || (!owned && fenceBlocked(stamp))) throw Object.assign(Error('Игровые данные сбрасываются. Откройте игру заново.'), {code:'RESET_CONTEXT_CHANGED'});
  };
  const guarded = {
    getItem(key) { if (key === CONTENT_RESET_KEY) return storage.getItem(key); if (!current() || (!owned && fenceBlocked(stamp))) return null; return storage.getItem(key); },
    setItem(key, value) { assert(); storage.setItem(key, value); if (!current()) { if (storage.getItem(key) === String(value)) storage.removeItem(key); assert(); } },
    removeItem(key) { assert(); storage.removeItem(key); }
  };
  documentScope = { current, assert, guarded,
    pending: () => !owned && fenceBlocked(stamp),
    beginOwned() { const next = read(); if (invalidated || !fenceBlocked(next) || next === undefined) throw Error('reset-fence-unconfirmed'); stamp = next; owned = true; },
    endOwned() { const next = read(); if (next === stamp || next === stamp?.replace(/^pending:/,'done:')) stamp = next; owned = false; current(); }
  };
  return documentScope;
}
export function assertDocumentWrite() { documentScope?.assert(); }
export function documentWriteAllowed() { try { assertDocumentWrite(); return true; } catch { return false; } }

const adultTier = tier => ['hot','spicy','adult'].includes(tier);
// Legacy Worker carries heat/vibe and kind, not game or is_adult. These
// discriminators are sufficient to infer the legacy contract; explicit
// metadata, when present, must agree. Never invent a missing tier or kind.
function normalizeCard(raw, game, params = {}) {
  if (!raw || typeof raw.id !== 'string' || typeof raw.text !== 'string' || raw.id.length > 64 || /^(?:ncustom|custom)-/u.test(raw.id)) return null;
  const text = raw.text.trim().slice(0, 180);
  if (!raw.id || text.length < 4 || (raw.game != null && raw.game !== game)) return null;
  let tier, kind;
  if (game === 'tod') {
    kind = raw.kind;
    if (!['truth','dare','fant'].includes(kind) || raw.vibe != null) return null;
    tier = kind === 'fant' ? 'fants' : raw.heat ?? raw.tier;
    if (kind === 'fant' ? (raw.heat != null && raw.heat !== 'fants') : !['chill','party','hot'].includes(tier)) return null;
    if (params.kind && params.kind !== kind || params.heat && kind !== 'fant' && params.heat !== tier) return null;
  } else if (game === 'never') {
    kind = 'never'; tier = raw.vibe ?? raw.tier;
    if (raw.heat != null || raw.kind !== kind || !['company','life','spicy'].includes(tier)) return null;
    if (params.vibe && params.vibe !== 'all' && params.vibe !== tier) return null;
  } else if (game === 'alias') {
    kind='word'; tier=raw.tier;
    if (raw.kind !== kind || typeof tier !== 'string' || !tier || (params.tier && params.tier !== tier)) return null;
  } else return null;
  if (raw.tier != null && raw.tier !== tier) return null;
  const adult = adultTier(tier);
  for (const flag of [raw.is_adult, raw.isAdult]) if (flag != null && (!(flag === true || flag === false || flag === 0 || flag === 1) || Boolean(flag) !== adult)) return null;
  if (params.hideAdult && adult) return null;
  return {id:raw.id,text,game,kind,tier,isAdult:adult,...(game==='tod'&&kind!=='fant'?{heat:tier}:{}),...(game==='never'?{vibe:tier}:{}),...(['light','story','deep'].includes(raw.tone)?{tone:raw.tone}:{})};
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
  isActiveDocument = () => true,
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
  // Backend health and permission to use the network are independent.
  // A transient unreadable preference or a reset must not erase a known outage.
  let recoveryRequired = navigatorRef?.onLine === false;
  let consecutivePings = 0;
  let recheckTimer = 0;
  let disposed = false;
  let epoch = 0, resetDepth = 0;
  let removeMonitoring = null;
  let observedPolicy = policy();
  let storedFence = readFence();
  const controllers = new Set();
  let inflightCheck = null;
  const buffers = new Map(); // bucketKey -> Array<card>
  const inflightPrefetch = new Map();
  const cachedByGame = { tod: [], never: [], alias: [] };

  function loadCache() {
    if (!storage) return;
    try {
      const raw = storage.getItem(ONLINE_CACHE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      // A stale tab cannot make a pre-reset cache eligible on the next boot.
      if (fenceBlocked(storedFence) || (parsed?.resetFence ?? null) !== storedFence) return;
      for (const game of ['tod', 'never', 'alias']) {
        if (Array.isArray(parsed?.[game])) {
          cachedByGame[game] = parsed[game]
            .map(raw => normalizeCard(raw, game))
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
      if (!fenceBlocked(storedFence) && readFence() === storedFence) {
        storage.setItem(ONLINE_CACHE_STORAGE_KEY, JSON.stringify({ ...cachedByGame, resetFence: storedFence }));
      }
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
      const card = normalizeCard(item, game);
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
    const forced = disposed ? 'disposed' : resetDepth || fenceBlocked(storedFence) ? 'reset' :
      observedPolicy === 'auto' ? null : observedPolicy;
    const mode = forced ? 'offline' : effectiveMode;
    return {
      mode,
      isOnline: mode === 'online',
      offlineReason: mode === 'offline' ? forced || offlineReason : null,
      manualOffline: observedPolicy === 'manual',
      cachedCounts: {
        tod: cachedByGame.tod.length,
        never: cachedByGame.never.length,
        alias: cachedByGame.alias.length
      }
    };
  }

  function policy() {
    const manual = isOfflineOnly();
    if (manual !== true && manual !== false) return 'unverified';
    return manual ? 'manual' : navigatorRef?.onLine === false ? 'network' : 'auto';
  }

  function readFence() {
    try { return storage ? storage.getItem(CONTENT_RESET_KEY) : null; }
    catch { return undefined; } // no durable write without a readable fence
  }

  function forgetCards() {
    buffers.clear();
    for (const game of Object.keys(cachedByGame)) cachedByGame[game] = [];
  }

  function invalidateWork() {
    ++epoch;
    consecutivePings = 0;
    inflightCheck = null;
    inflightPrefetch.clear();
    const previous = [...controllers];
    controllers.clear();
    for (const c of previous) c.abort();
  }

  function noteNetworkFailure() {
    // Drop any concurrently pending card/ping from before the failure. Neither
    // a late result nor its finally may contribute to this recovery sequence.
    recoveryRequired = true;
    invalidateWork();
  }

  // Check storage directly: an old fetch may resolve before a queued 'storage'
  // event. Abort saves work; epoch is the actual guard if an adapter ignores it.
  function observe() {
    if (disposed || resetDepth) return false;
    if (!isActiveDocument()) { forgetCards(); dispose(); return false; }
    const fence = readFence(), next = policy();
    if (!recoveryRequired && navigatorRef?.onLine === false) noteNetworkFailure();
    if (fence !== storedFence || next !== observedPolicy) {
      invalidateWork();
      if (fence !== storedFence) {
        storedFence = fence;
        forgetCards();
        loadCache();
      }
      observedPolicy = next;
    }
    if (fenceBlocked(fence)) { setStatus('offline', 'reset'); return false; }
    if (next !== 'auto') { setStatus('offline', next); return false; }
    if (recoveryRequired) {
      // Only probes are eligible. Restoring settings access is not a successful ping.
      setStatus('offline', 'network');
    } else if (offlineReason === 'unverified' || offlineReason === 'reset') {
      setStatus('online', null);
    }
    return true;
  }

  function mayApply(captured) {
    return captured === epoch && observe() && captured === epoch;
  }

  async function callWithTimeout(action, payload) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    if (controller) controllers.add(controller);
    let timer;
    try {
      const work = fetcher({ action, payload, signal: controller?.signal });
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('timeout'));
          controller?.abort();
        }, timeoutMs);
      });
      return await Promise.race([work, timeout]);
    } finally {
      clearTimeout(timer);
      controllers.delete(controller);
    }
  }

  function checkConnectivity() {
    if (!observe()) return Promise.resolve(getStatus());
    if (inflightCheck) return inflightCheck.promise;
    const run = { epoch };
    inflightCheck = run;
    run.promise = (async () => {
      try {
        const res = await callWithTimeout('ping', {});
        if (!mayApply(run.epoch)) return getStatus();
        if (res?.ok !== true) throw new Error('server-not-ok');
        if (recoveryRequired && ++consecutivePings < recoverySuccesses) return getStatus();
        recoveryRequired = false;
        consecutivePings = 0;
        setStatus('online', null);
      } catch {
        if (mayApply(run.epoch)) {
          noteNetworkFailure();
          setStatus('offline', 'network');
        }
      } finally {
        if (inflightCheck === run) inflightCheck = null;
      }
      return getStatus();
    })();
    return run.promise;
  }

  function syncSetting({ probe = true } = {}) {
    if (!observe()) return getStatus();
    if (!recoveryRequired && offlineReason === 'manual') setStatus('online', null);
    if (probe) void checkConnectivity();
    return getStatus();
  }

  function startRecheckLoop() {
    if (disposed || resetDepth || recheckTimer || !recheckMs || recheckMs <= 0) return;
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
    if (!game || !bucketKey || !observe() || recoveryRequired) return 0;
    if (inflightPrefetch.has(bucketKey)) return 0;
    const run = { epoch };
    const [bucketGame, bucketTier, bucketKind] = String(bucketKey).split(':');
    if (bucketGame !== game) return 0;
    params = { ...(game === 'tod' ? {heat:bucketTier,kind:bucketKind} : game === 'never' ? {vibe:bucketTier,hideAdult:bucketKind==='fam'} : {tier:bucketTier}), ...params };
    inflightPrefetch.set(bucketKey, run);
    try {
      const res = await callWithTimeout('cards', {
        game,
        ...params,
        excludeIds: excludeIds.filter(id => typeof id === 'string' && !/^(?:custom|ncustom)-/u.test(id) && cachedByGame[game]?.some(card => card.id === id)).slice(-80),
        limit: batchSize
      });
      if (!mayApply(run.epoch)) return 0;
      if (!res || res.ok === false || !Array.isArray(res.cards)) {
        throw new Error('bad-payload');
      }
      const existingBuf = buffers.get(bucketKey) || [];
      const bufIds = new Set(existingBuf.map(c => c.id));
      const accepted = [];
      let pushed = 0, valid = 0;
      for (const raw of res.cards) {
        const card = normalizeCard(raw, game, params);
        if (!card) continue;
        valid++;
        if (bufIds.has(card.id)) continue;
        existingBuf.push(card);
        accepted.push(card);
        bufIds.add(card.id);
        pushed += 1;
      }
      // An entirely malformed non-empty response is a backend contract outage.
      // Continue with built-in cards, and recover only through healthy probes.
      if (res.cards.length && !valid) throw Error('bad-card-contract');
      if (pushed) buffers.set(bucketKey, existingBuf);
      mergeIntoCache(game, accepted);
      return pushed;
    } catch {
      if (mayApply(run.epoch)) {
        noteNetworkFailure();
        setStatus('offline', 'network');
      }
      return 0;
    } finally {
      if (inflightPrefetch.get(bucketKey) === run) inflightPrefetch.delete(bucketKey);
    }
  }

  function takeBufferedCard(bucketKey, { excludeId = null, seenIds = null } = {}) {
    if (!observe()) return null;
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
    if (disposed || resetDepth) return [];
    observe();
    if (disposed || fenceBlocked(storedFence)) return [];
    return Array.isArray(cachedByGame[game]) ? [...cachedByGame[game]] : [];
  }

  function getBufferSize(bucketKey) {
    if (!observe()) return 0;
    return (buffers.get(bucketKey) || []).length;
  }

  function writeVerifiedFence(value) {
    if (!storage) throw new Error('reset-storage-unavailable');
    storage.setItem(CONTENT_RESET_KEY, value);
    if (readFence() !== value) throw new Error('reset-fence-unconfirmed');
  }

  function beginReset() {
    if (resetDepth || !storage || readFence() === undefined) throw new Error('reset-fence-unavailable');
    const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}:${Math.random()}`;
    const hold = 'pending:' + id;
    // Before confirmation, do NOT invalidate the in-memory cache, remove a key
    // or touch IndexedDB. A thrown or silently ignored write cannot authorize deletion.
    writeVerifiedFence(hold);
    ++resetDepth;
    stopRecheckLoop();
    invalidateWork();
    forgetCards();
    storedFence = hold;
    const assertOwned = () => {
      if (readFence() !== hold) throw new Error('reset-fence-lost');
    };
    let closed = false;
    function finish(ok = true) {
      if (closed) return;
      closed = true;
      try {
        if (ok) {
          assertOwned();
          storage.removeItem(ONLINE_CACHE_STORAGE_KEY);
          if (storage.getItem(ONLINE_CACHE_STORAGE_KEY) !== null) throw new Error('reset-cache-unconfirmed');
          assertOwned();
          writeVerifiedFence('done:' + id);
        }
        // Any partial failure leaves 'pending' in place. Old requests, other
        // cooperating tabs and cold starts cannot revive or create cache while held.
      } finally {
        --resetDepth;
        invalidateWork();
        storedFence = readFence();
        if (!disposed) {
          syncSetting({ probe: false });
          if (effectiveMode === 'offline' && offlineReason === 'network') startRecheckLoop();
        }
      }
    }
    finish.assertOwned = assertOwned;
    return finish;
  }

  function clearCache() {
    beginReset()();
  }

  function dispose() {
    disposed = true;
    invalidateWork();
    stopRecheckLoop();
    removeMonitoring?.();
    removeMonitoring = null;
  }

  function startMonitoring() {
    if (win?.addEventListener && !removeMonitoring && !disposed) {
      const handleOnline = () => { void checkConnectivity(); };
      const handleOffline = () => {
        noteNetworkFailure();
        if (!observe()) return; // manual wins even over a network-offline event
        setStatus('offline', 'network');
      };
      win.addEventListener('online', handleOnline);
      win.addEventListener('offline', handleOffline);
      removeMonitoring = () => {
        win.removeEventListener('online', handleOnline);
        win.removeEventListener('offline', handleOffline);
      };
      if (effectiveMode === 'offline' && offlineReason === 'network') startRecheckLoop();
    }
    return dispose;
  }

  // Initial synchronous boot state: avoid flashing Offline on normal online launch
  loadCache();
  if (fenceBlocked(storedFence) || observedPolicy === 'unverified') {
    effectiveMode = 'offline';
    offlineReason = fenceBlocked(storedFence) ? 'reset' : 'unverified';
  } else if (isOfflineOnly()) {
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
    isOnline: () => observe() && effectiveMode === 'online',
    getStatus: () => { observe(); return getStatus(); },
    syncSetting,
    checkConnectivity,
    prefetch,
    takeBufferedCard,
    getCachedCards,
    getBufferSize,
    clearCache,
    beginReset,
    startMonitoring,
    dispose
  };
}
