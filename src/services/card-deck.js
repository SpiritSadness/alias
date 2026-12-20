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

  return {
    drawFromBucket(cards, { excludeId = null, prefer = null } = {}) {
      let pool = cards.filter(c => !seen.has(c.id) && c.id !== excludeId);
      let cycled = false;
      if (!pool.length) {
        const anyUnseenWithoutExclude = cards.filter(c => !seen.has(c.id));
        if (anyUnseenWithoutExclude.length) {
          pool = anyUnseenWithoutExclude;
        } else {
          for (const c of cards) seen.delete(c.id);
          cycled = true;
          pool = cards.filter(c => c.id !== excludeId);
          if (!pool.length) pool = cards;
        }
      }
      const preferred = typeof prefer === 'function' ? pool.filter(prefer) : [];
      const drawPool = preferred.length ? preferred : pool;
      const chosen = drawPool[Math.floor(random() * drawPool.length) % drawPool.length];
      if (chosen?.id) {
        seen.add(chosen.id);
        saveSeen();
      }
      const remaining = cards.filter(c => !seen.has(c.id)).length;
      return { card: chosen, remaining, total: cards.length, cycled };
    },

    countFresh(cards) {
      return cards.filter(c => !seen.has(c.id)).length;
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
        for (const c of cards) seen.delete(c.id);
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
