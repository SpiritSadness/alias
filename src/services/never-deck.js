import { NEVER_PROMPTS } from '../data/never-prompts.js?v=101';
import { createCardDeck } from './card-deck.js?v=101';

const SEEN_STORAGE_KEY = 'unify-never-seen-v1';
const CUSTOM_STORAGE_KEY = 'unify-never-custom-v1';
const VALID_VIBES = ['company', 'life', 'spicy', 'all'];

export function totalNeverDeckSize({ hideAdult = false } = {}) {
  const vibes = hideAdult ? ['company', 'life'] : ['company', 'life', 'spicy'];
  return vibes.reduce(
    (sum, k) => sum + NEVER_PROMPTS[k].length,
    0
  );
}

/** Persistent non-repeating deck manager for «Я никогда не…» with custom cards. */
export function createNeverDeck({ storage = null, random = Math.random, getCachedCards = () => [] } = {}) {
  function cleanCardText(raw) {
    return String(raw || '')
      .trim()
      .replace(/^я\s+никогда\s+не(?:\s+|\.{1,3}|\u2026)*/i, '')
      .replace(/^(?:\.{1,3}|\u2026)+/, '')
      .trim()
      .slice(0, 140);
  }

  const deck = createCardDeck({
    seenStorageKey: SEEN_STORAGE_KEY,
    customStorageKey: CUSTOM_STORAGE_KEY,
    storage,
    random,
    idPrefix: 'ncustom',
    normalizeStoredCustom: c => {
      if (!c || typeof c.id !== 'string' || !VALID_VIBES.includes(c.vibe) || typeof c.text !== 'string') {
        return null;
      }
      const clean = c.text.trim().slice(0, 140);
      return clean.length >= 4 ? { id: c.id, vibe: c.vibe, text: clean } : null;
    },
    normalizeNewCustom: raw => {
      const clean = cleanCardText(raw?.text);
      if (clean.length < 4) return null;
      return {
        vibe: VALID_VIBES.includes(raw?.vibe) ? raw.vibe : 'company',
        text: clean
      };
    },
    dedupeKey: c => `${c.vibe}|${c.text.toLocaleLowerCase('ru')}`
  });

  function bucketFor(vibe, { hideAdult = false } = {}) {
    if (vibe === 'all') {
      const baseSpicy = hideAdult ? [] : NEVER_PROMPTS.spicy.map(c => ({ ...c, vibe: 'spicy' }));
      const allowedCustom = deck.getCustomCards(c => !hideAdult || c.vibe !== 'spicy');
      return deck.mergeCards([
        ...NEVER_PROMPTS.company.map(c => ({ ...c, vibe: 'company' })),
        ...NEVER_PROMPTS.life.map(c => ({ ...c, vibe: 'life' })),
        ...baseSpicy,
        ...allowedCustom
      ], getCachedCards().filter(c => ['company', 'life', 'spicy', 'all'].includes(c.vibe) && (!hideAdult || c.vibe !== 'spicy')));
    }
    const rawKey = hideAdult && vibe === 'spicy' ? 'company' : vibe;
    const key = NEVER_PROMPTS[rawKey] ? rawKey : 'company';
    const base = NEVER_PROMPTS[key].map(c => ({ ...c, vibe: key }));
    const extra = deck.getCustomCards(c => (c.vibe === key || c.vibe === 'all') && (!hideAdult || c.vibe !== 'spicy'));
    return deck.mergeCards([...base, ...extra], getCachedCards().filter(c => (c.vibe === key || c.vibe === 'all') && (!hideAdult || c.vibe !== 'spicy')));
  }

  return {
    draw({ vibe = 'company', excludeId = null, hideAdult = false } = {}) {
      return deck.drawFromBucket(bucketFor(vibe, { hideAdult }), { excludeId });
    },

    getStats({ hideAdult = false } = {}) {
      const stats = {};
      const allCustom = deck.getCustomCards();
      for (const vibe of ['company', 'life', 'spicy']) {
        const cards = bucketFor(vibe, { hideAdult: false });
        stats[vibe] = {
          fresh: deck.countFresh(cards),
          total: cards.length,
          custom: allCustom.filter(c => c.vibe === vibe || c.vibe === 'all').length
        };
      }
      const allCards = bucketFor('all', { hideAdult });
      stats.all = {
        fresh: deck.countFresh(allCards),
        total: allCards.length,
        custom: hideAdult ? allCustom.filter(c => c.vibe !== 'spicy').length : allCustom.length
      };
      stats.customTotal = stats.all.custom;
      return stats;
    },

    getCustomCards(vibe = null) {
      if (!vibe || vibe === 'all') return deck.getCustomCards();
      return deck.getCustomCards(c => c.vibe === vibe || c.vibe === 'all');
    },

    addCustomCard({ vibe = 'company', text = '' } = {}) {
      return deck.addCustomCard({ vibe, text });
    },

    importCustomCards(list = []) {
      return deck.importCustomCards(list);
    },

    removeCustomCard(id, allowed) {
      return deck.removeCustomCard(id, allowed);
    },

    reset(vibe = null, { hideAdult = false } = {}) {
      if (!vibe && !hideAdult) deck.resetBucket(null);
      else if (!vibe || vibe === 'all' || NEVER_PROMPTS[vibe]) {
        deck.resetBucket(bucketFor(vibe || 'all', { hideAdult }));
      }
    },

    markSeen(id) { bucketFor('all'); return deck.markSeen(id); },

    getSeenIds() {
      return deck.getSeenIds();
    },

    clearAll() {
      deck.clearAll();
    }
  };
}
