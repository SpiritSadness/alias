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

  function load() {
    if (!storage) return;
    try {
      const rawSeen = seenStorageKey ? storage.getItem(seenStorageKey) : null;
      const parsedSeen = rawSeen ? JSON.parse(rawSeen) : [];
      if (Array.isArray(parsedSeen)) {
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

  function saveSeen() {
    if (!storage || !seenStorageKey) return;
    try {
      storage.setItem(seenStorageKey, JSON.stringify([...seen]));
    } catch {
      // Ignore quota errors
    }
  }

  function saveCustom() {
    if (!storage || !customStorageKey) return;
    try {
      storage.setItem(customStorageKey, JSON.stringify(customCards));
    } catch {
      // Ignore quota errors
    }
  }

  load();

  function makeId(suffix = '') {
    const base = `${idPrefix}-${Date.now().toString(36)}-${Math.floor(random() * 99999).toString(36)}`;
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
      if (typeof id !== 'string' || !id) return;
      let changed = false;
      for (const alias of knownAliases.get(id) || [id]) {
        if (!seen.has(alias)) { seen.add(alias); changed = true; }
      }
      if (changed) saveSeen();
    },

    drawFromBucket(cards, { excludeId = null, prefer = null } = {}) {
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
      if (chosen?.id) {
        for (const id of idsFor(chosen)) seen.add(id);
        saveSeen();
      }
      const remaining = cards.filter(c => !isSeen(c)).length;
      return { card: chosen, remaining, total: cards.length, cycled };
    },

    countFresh(cards) {
      return cards.filter(c => !isSeen(c)).length;
    },

    getCustomCards(predicate = null) {
      return predicate ? customCards.filter(predicate) : [...customCards];
    },

    addCustomCard(input) {
      const normalized = normalizeNewCustom(input);
      if (!normalized) return null;
      const card = { id: makeId(), ...normalized };
      customCards.unshift(card);
      saveCustom();
      return card;
    },

    importCustomCards(list = []) {
      const existing = new Set(customCards.map(dedupeKey));
      let addedCount = 0;
      let skippedCount = 0;
      for (const raw of Array.isArray(list) ? list : []) {
        const normalized = normalizeNewCustom(raw);
        if (!normalized) { skippedCount += 1; continue; }
        const key = dedupeKey(normalized);
        if (existing.has(key)) { skippedCount += 1; continue; }
        existing.add(key);
        customCards.unshift({ id: makeId(String(addedCount)), ...normalized });
        addedCount += 1;
      }
      if (addedCount) saveCustom();
      return { addedCount, skippedCount };
    },

    removeCustomCard(id) {
      const before = customCards.length;
      customCards = customCards.filter(c => c.id !== id);
      if (customCards.length !== before) {
        seen.delete(id);
        saveCustom();
        saveSeen();
        return true;
      }
      return false;
    },

    resetBucket(cards = null) {
      if (!cards) {
        seen.clear();
      } else {
        for (const c of cards) for (const id of idsFor(c)) seen.delete(id);
      }
      saveSeen();
    },

    getSeenIds() {
      return [...seen];
    },

    clearAll() {
      seen.clear();
      customCards = [];
      saveSeen();
      saveCustom();
    }
  };
}
