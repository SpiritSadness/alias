import { TOD_PROMPTS } from '../data/tod-prompts.js?v=101';
import { createCardDeck } from './card-deck.js?v=101';

const SEEN_STORAGE_KEY = 'unify-tod-seen-v1';
const CUSTOM_STORAGE_KEY = 'unify-custom-tod-v1';

/** Total curated cards across all heats + fants. */
export function totalTodDeckSize({ hideAdult = false } = {}) {
  const heats = hideAdult ? ['chill', 'party'] : ['chill', 'party', 'hot'];
  return heats.reduce(
    (sum, h) => sum + TOD_PROMPTS[h].truth.length + TOD_PROMPTS[h].dare.length,
    TOD_PROMPTS.fants.length
  );
}

/** Persistent non-repeating Truth-or-Dare deck manager with custom cards. */
export function createTodDeck({ storage = null, random = Math.random, getCachedCards = () => [] } = {}) {
  const VALID_HEATS = ['chill', 'party', 'hot'];

  function normalizeCard(raw, { requireId = false } = {}) {
    if (!raw || typeof raw.text !== 'string') return null;
    if (requireId && typeof raw.id !== 'string') return null;
    const clean = raw.text.trim().slice(0, 140);
    if (clean.length < 4) return null;
    if (requireId && (!VALID_HEATS.includes(raw.heat) || !['truth', 'dare'].includes(raw.kind))) {
      return null;
    }
    const base = {
      heat: VALID_HEATS.includes(raw.heat) ? raw.heat : 'party',
      kind: raw.kind === 'dare' ? 'dare' : 'truth',
      text: clean
    };
    return requireId ? { id: raw.id, ...base } : base;
  }

  const deck = createCardDeck({
    seenStorageKey: SEEN_STORAGE_KEY,
    customStorageKey: CUSTOM_STORAGE_KEY,
    storage,
    random,
    idPrefix: 'custom',
    normalizeStoredCustom: c => normalizeCard(c, { requireId: true }),
    normalizeNewCustom: c => normalizeCard(c, { requireId: false }),
    dedupeKey: c => `${c.heat}|${c.kind}|${c.text.toLocaleLowerCase('ru')}`
  });

  function bucketFor(heat, kind) {
    if (kind === 'fant') return deck.mergeCards(TOD_PROMPTS.fants, getCachedCards().filter(c => c.kind === 'fant'));
    const h = TOD_PROMPTS[heat] ? heat : 'party';
    const k = kind === 'dare' ? 'dare' : 'truth';
    const base = TOD_PROMPTS[h][k] || TOD_PROMPTS.party.truth;
    const extra = deck.getCustomCards(c => c.heat === h && c.kind === k);
    return deck.mergeCards([...base, ...extra], getCachedCards().filter(c => c.heat === h && c.kind === k));
  }

  const lastToneByBucket = new Map();

  return {
    /** Draw an unseen card for (heat, kind), alternating Truth tones and cycling cleanly when exhausted. */
    draw({ heat = 'party', kind = 'truth', excludeId = null } = {}) {
      const bucketKey = `${heat}:${kind}`;
      const prevTone = kind === 'truth' ? lastToneByBucket.get(bucketKey) : null;
      const prefer = prevTone ? c => c.tone !== prevTone : null;
      const result = deck.drawFromBucket(bucketFor(heat, kind), { excludeId, prefer });
      if (kind === 'truth') {
        if (result.card?.tone) lastToneByBucket.set(bucketKey, result.card.tone);
        else lastToneByBucket.delete(bucketKey);
      }
      return result;
    },

    /** Count fresh & total cards per heat tier (including custom user cards). */
    getStats({ hideAdult = false } = {}) {
      const stats = {};
      const allCustom = deck.getCustomCards();
      for (const heat of VALID_HEATS) {
        const truth = bucketFor(heat, 'truth');
        const dare = bucketFor(heat, 'dare');
        stats[heat] = {
          fresh: deck.countFresh(truth) + deck.countFresh(dare),
          total: truth.length + dare.length,
          custom: allCustom.filter(c => c.heat === heat).length
        };
      }
      stats.fants = {
        fresh: deck.countFresh(bucketFor('fants', 'fant')),
        total: bucketFor('fants', 'fant').length
      };
      stats.customTotal = hideAdult
        ? allCustom.filter(c => c.heat !== 'hot').length
        : allCustom.length;
      return stats;
    },

    /** List custom cards (all or filtered by heat tier). */
    getCustomCards(heat = null) {
      return deck.getCustomCards(heat ? c => c.heat === heat : null);
    },

    /** Add a custom card to a specific heat/kind bucket. */
    addCustomCard({ heat = 'party', kind = 'truth', text = '' } = {}) {
      return deck.addCustomCard({ heat, kind, text });
    },

    /** Import multiple custom cards cleanly, skipping duplicates. */
    importCustomCards(list = []) {
      return deck.importCustomCards(list);
    },

    /** Remove a custom card by ID. */
    removeCustomCard(id, allowed) {
      return deck.removeCustomCard(id, allowed);
    },

    /** Reset seen cards for one heat tier or the entire ToD deck. */
    reset(heat = null) {
      if (!heat) {
        deck.resetBucket(null);
      } else if (heat === 'fants') {
        deck.resetBucket(bucketFor('fants', 'fant'));
      } else if (TOD_PROMPTS[heat]) {
        deck.resetBucket([...bucketFor(heat, 'truth'), ...bucketFor(heat, 'dare')]);
      }
    },

    /** Snapshot seen IDs (useful in tests). */
    markSeen(id) {
      for (const heat of VALID_HEATS) for (const kind of ['truth', 'dare']) bucketFor(heat, kind);
      bucketFor('fants', 'fant');
      return deck.markSeen(id);
    },

    getSeenIds() {
      return deck.getSeenIds();
    },

    /** Clear all seen history and custom user cards. */
    clearAll() {
      deck.clearAll();
    }
  };
}
