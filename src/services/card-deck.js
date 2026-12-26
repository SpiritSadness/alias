/**
 * Shared persistent non-repeating deck engine with user-created cards.
 * Used by Truth or Dare, Never Have I Ever, and future Unify party games.
 */
export function createCardDeck({
  seenStorageKey,
  customStorageKey,
  storage = null,
  random = Math.random,
  idPrefix = 'card',
  normalizeStoredCustom = () => null,
  normalizeNewCustom = () => null,
  dedupeKey = card => `${card.text.toLocaleLowerCase('ru')}`
} = {}) {
  const seen = new Set();
  let customCards = [];
  const knownAliases = new Map();

  function refreshSeen() {
    if (!storage || !seenStorageKey) return true;
    try {
      const raw = storage.getItem(seenStorageKey);
      const rows = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(rows) || rows.some(id => typeof id !== 'string' || !id)) return false;
      seen.clear(); for (const id of rows) seen.add(id);
      return true;
    } catch { return false; /* Retain current data, never overwrite unreadable storage. */ }
  }

  function load() {
    if (!storage) return;
    try {
      const rawSeen = seenStorageKey ? storage.getItem(seenStorageKey) : null;
      const parsedSeen = rawSeen ? JSON.parse(rawSeen) : [];
      if (Array.isArray(parsedSeen)) {
        seen.clear();
        for (const id of parsedSeen) {
          if (typeof id === 'string' && id) seen.add(id);
        }
      }
      const rawCustom = customStorageKey ? storage.getItem(customStorageKey) : null;
      const parsedCustom = rawCustom ? JSON.parse(rawCustom) : [];
      if (Array.isArray(parsedCustom)) {
        const next = [];
        for (const entry of parsedCustom) {
          const normalized = normalizeStoredCustom(entry);
          if (normalized) next.push(normalized);
        }
        customCards = next;
      }
    } catch {
      // Optional storage persistence
    }
  }

  function saveSeen(readConfirmed = true) {
    if (!readConfirmed) return false;
    if (!storage || !seenStorageKey) return true;
    try {
      const raw = JSON.stringify([...seen]);
      storage.setItem(seenStorageKey, raw);
      return storage.getItem(seenStorageKey) === raw;
    } catch { return false; }
  }

  let pendingAdd = null;
  const persistenceError = () => Object.assign(new Error('Не удалось подтвердить запись колоды. Проверьте свободное место и повторите.'), {code:'DECK_UNVERIFIED'});
  function records() {
    if (!storage || !customStorageKey) throw persistenceError();
    const raw = storage.getItem(customStorageKey);
    const rows = raw === null ? [] : JSON.parse(raw);
    // Never replace an unreadable or unknown deck with a new empty one.
    if (!Array.isArray(rows) || rows.some(c => !normalizeStoredCustom(c))) throw persistenceError();
    return rows;
  }
  function accept(rows) { customCards = rows.map(normalizeStoredCustom); }
  function write(rows) {
    const encoded = JSON.stringify(rows);
    storage.setItem(customStorageKey, encoded);
    if (storage.getItem(customStorageKey) !== encoded) throw persistenceError();
    accept(rows);
  }
  function edit(work) {
    try { return work(records()); } catch { throw persistenceError(); }
  }

  load();

  function makeId(suffix = '') {
    const base = idPrefix + '-' + (globalThis.crypto?.randomUUID?.() || (Date.now().toString(36) + '-' + Math.floor(random() * 1e9).toString(36)));
    return suffix ? `${base}-${suffix}` : base;
  }

  const idsFor = card => [card.id, ...(card.aliasIds || [])];
  const isSeen = card => idsFor(card).some(id => seen.has(id));
  const textKey = card => card.text.normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/gu, ' ').trim();

  return {
    mergeCards(base = [], extra = []) {
      const merged = [], byId = new Map(), byText = new Map();
      for (const card of [...base, ...extra]) {
        if (!card || typeof card.id !== 'string' || typeof card.text !== 'string') continue;
        const key = textKey(card);
        const match = byId.get(card.id) || byText.get(key);
        if (match) {
          if (card.id !== match.id && !match.aliasIds.includes(card.id)) match.aliasIds.push(card.id);
          byId.set(card.id, match);
          byText.set(key, match);
        } else {
          const copy = { ...card, aliasIds: [] };
          merged.push(copy); byId.set(card.id, copy); byText.set(key, copy);
        }
      }
      for (const card of merged) {
        const ids = idsFor(card);
        for (const id of ids) knownAliases.set(id, ids);
      }
      return merged;
    },

    markSeen(id) {
      if (typeof id !== 'string' || !id) return false;
      const readConfirmed = refreshSeen();
      let changed = false;
      for (const alias of knownAliases.get(id) || [id]) {
        if (!seen.has(alias)) { seen.add(alias); changed = true; }
      }
      return changed ? saveSeen(readConfirmed) : readConfirmed;
    },

    drawFromBucket(cards, { excludeId = null, prefer = null } = {}) {
      const readConfirmed = refreshSeen();
      let pool = cards.filter(c => !isSeen(c) && !idsFor(c).includes(excludeId));
      let cycled = false;
      if (!pool.length) {
        const anyUnseenWithoutExclude = cards.filter(c => !isSeen(c));
        if (anyUnseenWithoutExclude.length) {
          pool = anyUnseenWithoutExclude;
        } else {
          for (const c of cards) for (const id of idsFor(c)) seen.delete(id);
          cycled = true;
          pool = cards.filter(c => !idsFor(c).includes(excludeId));
          if (!pool.length) pool = cards;
        }
      }
      const preferred = typeof prefer === 'function' ? pool.filter(prefer) : [];
      const drawPool = preferred.length ? preferred : pool;
      const chosen = drawPool[Math.floor(random() * drawPool.length) % drawPool.length];
      let persisted = readConfirmed;
      if (chosen?.id) {
        for (const id of idsFor(chosen)) seen.add(id);
        persisted = saveSeen(readConfirmed);
      }
      const remaining = cards.filter(c => !isSeen(c)).length;
      return { card: chosen, remaining, total: cards.length, cycled, persisted };
    },

    countFresh(cards) {
      refreshSeen();
      return cards.filter(c => !isSeen(c)).length;
    },

    getCustomCards(predicate = null) {
      if (storage && customStorageKey) {
        try { const rows = records(); accept(pendingAdd ? rows.filter(c=>c.id!==pendingAdd.card.id) : rows); } catch { /* Keep last acknowledged deck while its storage is unreadable. */ }
      }
      return predicate ? customCards.filter(predicate) : [...customCards];
    },

    addCustomCard(input) {
      const normalized = normalizeNewCustom(input);
      if (!normalized) return null;
      return edit(rows => {
        const key = dedupeKey(normalized);
        // Keep the operation ID across a lost write acknowledgment. Retrying
        // explicitly must not duplicate a card that actually reached storage.
        const prior = rows.find(c => dedupeKey(normalizeStoredCustom(c)) === key);
        if (prior) {
          const recovering = pendingAdd?.key === key && pendingAdd.card.id === prior.id;
          pendingAdd = null; accept(rows);
          const card = normalizeStoredCustom(prior);
          return recovering ? card : {...card, duplicate:true};
        }
        const card = pendingAdd?.key === key ? pendingAdd.card : { id: makeId(), ...normalized };
        pendingAdd = {key,card};
        if (!rows.some(c => c.id === card.id && dedupeKey(normalizeStoredCustom(c)) === key)) write([card, ...rows]);
        else accept(rows);
        pendingAdd = null;
        return card;
      });
    },

    importCustomCards(list = []) {
      return edit(rows => {
        const existing = new Set(rows.map(c => dedupeKey(normalizeStoredCustom(c))));
        const additions = [];
        let skippedCount = 0;
        for (const raw of Array.isArray(list) ? list : []) {
          const normalized = normalizeNewCustom(raw);
          if (!normalized) { skippedCount++; continue; }
          const key = dedupeKey(normalized);
          if (existing.has(key)) { skippedCount++; continue; }
          existing.add(key);
          additions.unshift({ id: makeId(String(additions.length)), ...normalized });
        }
        if (additions.length) write([...additions,...rows]); else accept(rows);
        return { addedCount: additions.length, skippedCount };
      });
    },

    removeCustomCard(id, allowed = () => true) {
      return edit(rows => {
        const next = rows.filter(c => c.id !== id || !allowed(normalizeStoredCustom(c)));
        if (next.length === rows.length) { accept(rows); return false; }
        write(next);
        const confirmed = refreshSeen(); seen.delete(id); saveSeen(confirmed);
        return true;
      });
    },

    resetBucket(cards = null) {
      if (!refreshSeen()) throw persistenceError();
      const before = [...seen];
      if (!cards) {
        seen.clear();
      } else {
        for (const c of cards) for (const id of idsFor(c)) seen.delete(id);
      }
      if (!saveSeen()) { seen.clear(); for(const id of before) seen.add(id); throw persistenceError(); }
    },

    getSeenIds() {
      refreshSeen();
      return [...seen];
    },

    clearAll() {
      // Confirmed full reset already removed all matching keys. The explicit
      // deck reset also supports stand-alone use; never report unverified success.
      if (storage && customStorageKey && storage.getItem(customStorageKey) !== null) write([]);
      customCards = []; pendingAdd = null;
      seen.clear(); if (!saveSeen()) throw persistenceError();
    }
  };
}
