import { NEVER_PROMPTS } from '../data/never-prompts.js?v=46';

const SEEN_STORAGE_KEY = 'unify-never-seen-v1';
const CUSTOM_STORAGE_KEY = 'unify-never-custom-v1';

export function totalNeverDeckSize({ hideAdult = false } = {}) {
  const vibes = hideAdult ? ['company', 'life'] : ['company', 'life', 'spicy'];
  return vibes.reduce(
    (sum, k) => sum + NEVER_PROMPTS[k].length,
    0
  );
}

/** Persistent non-repeating deck manager for «Я никогда не…» with custom cards. */
export function createNeverDeck({ storage = null, random = Math.random } = {}) {
  const seen = new Set();
  let customCards = [];

  function load() {
    if (!storage) return;
    try {
      const raw = storage.getItem(SEEN_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === 'string' && id) seen.add(id);
        }
      }
      const rawCustom = storage.getItem(CUSTOM_STORAGE_KEY);
      const parsedCustom = rawCustom ? JSON.parse(rawCustom) : [];
      if (Array.isArray(parsedCustom)) {
        customCards = parsedCustom
          .filter(c => c && typeof c.id === 'string' && ['company', 'life', 'spicy', 'all'].includes(c.vibe) && typeof c.text === 'string' && c.text.trim().length >= 4)
          .map(c => ({ id: c.id, vibe: c.vibe, text: c.text.trim().slice(0, 140) }));
      }
    } catch {
      // Optional storage persistence
    }
  }

  function save() {
    if (!storage) return;
    try {
      storage.setItem(SEEN_STORAGE_KEY, JSON.stringify([...seen]));
    } catch {
      // Ignore quota errors
    }
  }

  function saveCustom() {
    if (!storage) return;
    try {
      storage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(customCards));
    } catch {
      // Ignore quota errors
    }
  }

  load();

  function cleanCardText(raw) {
    return String(raw || '')
      .trim()
      .replace(/^я\s+никогда\s+не(?:\s+|\.{1,3}|\u2026)*/i, '')
      .replace(/^\.{1,3}|\u2026+/, '')
      .trim()
      .slice(0, 140);
  }

  function bucketFor(vibe, { hideAdult = false } = {}) {
    if (vibe === 'all') {
      const baseSpicy = hideAdult ? [] : NEVER_PROMPTS.spicy.map(c => ({ ...c, vibe: 'spicy' }));
      const allowedCustom = hideAdult ? customCards.filter(c => c.vibe !== 'spicy') : customCards;
      return [
        ...NEVER_PROMPTS.company.map(c => ({ ...c, vibe: 'company' })),
        ...NEVER_PROMPTS.life.map(c => ({ ...c, vibe: 'life' })),
        ...baseSpicy,
        ...allowedCustom
      ];
    }
    const rawKey = hideAdult && vibe === 'spicy' ? 'company' : vibe;
    const key = NEVER_PROMPTS[rawKey] ? rawKey : 'company';
    const base = NEVER_PROMPTS[key].map(c => ({ ...c, vibe: key }));
    const extra = customCards.filter(c => (c.vibe === key || c.vibe === 'all') && (!hideAdult || c.vibe !== 'spicy'));
    return extra.length ? [...base, ...extra] : base;
  }

  return {
    draw({ vibe = 'company', excludeId = null, hideAdult = false } = {}) {
      const cards = bucketFor(vibe, { hideAdult });
      let pool = cards.filter(c => !seen.has(c.id) && c.id !== excludeId);
      let cycled = false;
      if (!pool.length) {
        const unseenAny = cards.filter(c => !seen.has(c.id));
        if (unseenAny.length) {
          pool = unseenAny;
        } else {
          for (const c of cards) seen.delete(c.id);
          cycled = true;
          pool = cards.filter(c => c.id !== excludeId);
          if (!pool.length) pool = cards;
        }
      }
      const chosen = pool[Math.floor(random() * pool.length) % pool.length];
      if (chosen?.id) {
        seen.add(chosen.id);
        save();
      }
      const remaining = cards.filter(c => !seen.has(c.id)).length;
      return { card: chosen, remaining, total: cards.length, cycled };
    },

    getStats({ hideAdult = false } = {}) {
      const stats = {};
      for (const vibe of ['company', 'life', 'spicy']) {
        const cards = bucketFor(vibe, { hideAdult: false });
        stats[vibe] = {
          fresh: cards.filter(c => !seen.has(c.id)).length,
          total: cards.length,
          custom: customCards.filter(c => c.vibe === vibe).length
        };
      }
      const allCards = bucketFor('all', { hideAdult });
      stats.all = {
        fresh: allCards.filter(c => !seen.has(c.id)).length,
        total: allCards.length,
        custom: hideAdult ? customCards.filter(c => c.vibe !== 'spicy').length : customCards.length
      };
      stats.customTotal = stats.all.custom;
      return stats;
    },

    getCustomCards(vibe = null) {
      if (!vibe || vibe === 'all') return [...customCards];
      return customCards.filter(c => c.vibe === vibe || c.vibe === 'all');
    },

    addCustomCard({ vibe = 'company', text = '' } = {}) {
      const clean = cleanCardText(text);
      if (clean.length < 4) return null;
      const safeVibe = ['company', 'life', 'spicy', 'all'].includes(vibe) ? vibe : 'company';
      const card = {
        id: `ncustom-${Date.now().toString(36)}-${Math.floor(random() * 99999).toString(36)}`,
        vibe: safeVibe,
        text: clean
      };
      customCards.unshift(card);
      saveCustom();
      return card;
    },

    importCustomCards(list = []) {
      const existing = new Set(customCards.map(c => `${c.vibe}|${c.text.toLocaleLowerCase('ru')}`));
      let addedCount = 0;
      let skippedCount = 0;
      for (const raw of Array.isArray(list) ? list : []) {
        const clean = cleanCardText(raw?.text);
        if (clean.length < 4) { skippedCount += 1; continue; }
        const safeVibe = ['company', 'life', 'spicy', 'all'].includes(raw?.vibe) ? raw.vibe : 'company';
        const key = `${safeVibe}|${clean.toLocaleLowerCase('ru')}`;
        if (existing.has(key)) { skippedCount += 1; continue; }
        existing.add(key);
        customCards.unshift({
          id: `ncustom-${Date.now().toString(36)}-${Math.floor(random() * 99999).toString(36)}-${addedCount}`,
          vibe: safeVibe,
          text: clean
        });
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
        save();
        return true;
      }
      return false;
    },

    reset(vibe = null) {
      if (!vibe || vibe === 'all') {
        seen.clear();
      } else if (NEVER_PROMPTS[vibe]) {
        for (const c of bucketFor(vibe)) seen.delete(c.id);
      }
      save();
    },

    getSeenIds() {
      return [...seen];
    },

    clearAll() {
      seen.clear();
      customCards = [];
      save();
      saveCustom();
    }
  };
}
