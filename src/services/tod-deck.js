import { TOD_PROMPTS } from '../data/tod-prompts.js?v=46';
import { createCardDeck } from './card-deck.js?v=51';

const SEEN_STORAGE_KEY = 'unify-tod-seen-v1';
const CUSTOM_STORAGE_KEY = 'unify-custom-tod-v1';
const GENERIC_ALIAS_NAME_RE = /^(?:игрок\s*\d+|команда\s*[а-яa-z0-9]+)$/i;

/** Extract non-generic custom player names from an Alias draft. */
export function extractAliasRosterNames(draft) {
  if (!draft) return [];
  const raw = draft.playStyle === 'pairs'
    ? (draft.participants || []).map(p => p?.name)
    : (draft.teams || []).flatMap(t => t?.players || []);
  const seen = new Set();
  const names = [];
  for (const item of raw) {
    const clean = String(item || '').trim().slice(0, 18);
    if (!clean || GENERIC_ALIAS_NAME_RE.test(clean)) continue;
    const key = clean.toLocaleLowerCase('ru');
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(clean);
    if (names.length >= 10) break;
  }
  return names;
}

/** Extract clean custom player names from Unify's company roster. */
export function extractUnifyNames(players = []) {
  const seen = new Set();
  const names = [];
  for (const p of Array.isArray(players) ? players : []) {
    const clean = String(p?.name || '').trim().slice(0, 18);
    if (!clean) continue;
    const key = clean.toLocaleLowerCase('ru');
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(clean);
    if (names.length >= 10) break;
  }
  return names;
}

export const TOD_PLAYER_PALETTE = [
  { color: '#e86858', slice: '#8c292b', sliceHi: '#b8393c' },
  { color: '#58b8e8', slice: '#254d75', sliceHi: '#346da3' },
  { color: '#f0b840', slice: '#8c5a18', sliceHi: '#b87822' },
  { color: '#64c96b', slice: '#275c32', sliceHi: '#398448' },
  { color: '#b47ef0', slice: '#532d7d', sliceHi: '#7240ab' },
  { color: '#f28b50', slice: '#8a4018', sliceHi: '#b85722' },
  { color: '#5bd4c2', slice: '#1d6157', sliceHi: '#2a8779' },
  { color: '#e86fa8', slice: '#7a2550', sliceHi: '#a6336d' },
  { color: '#a2c94b', slice: '#4d661a', sliceHi: '#6b8f24' },
  { color: '#789cf2', slice: '#2b407a', sliceHi: '#3c59ab' }
];

/** Return normalized Seat list (>=2 seats; defaults neutrally to Игрок 1..3 if unnamed). */
export function buildTodPlayers(customPlayers = []) {
  const real = (Array.isArray(customPlayers) ? customPlayers : []).map((p, idx) => ({
    id: p?.id || `p-${idx + 1}`,
    name: String(p?.name || ''),
    label: String(p?.name || '').trim() || `Игрок ${idx + 1}`,
    ...(TOD_PLAYER_PALETTE[idx % TOD_PLAYER_PALETTE.length])
  }));
  if (real.length >= 2) return real;
  const target = real.length === 1 ? 2 : 3;
  const list = [...real];
  while (list.length < target) {
    const idx = list.length;
    list.push({
      id: `slot-${idx + 1}`,
      name: `Игрок ${idx + 1}`,
      label: `Игрок ${idx + 1}`,
      ...(TOD_PLAYER_PALETTE[idx % TOD_PLAYER_PALETTE.length])
    });
  }
  return list;
}

/** Total curated cards across all heats + fants. */
export function totalTodDeckSize({ hideAdult = false } = {}) {
  const heats = hideAdult ? ['chill', 'party'] : ['chill', 'party', 'hot'];
  return heats.reduce(
    (sum, h) => sum + TOD_PROMPTS[h].truth.length + TOD_PROMPTS[h].dare.length,
    TOD_PROMPTS.fants.length
  );
}

/** Persistent non-repeating Truth-or-Dare deck manager with custom cards. */
export function createTodDeck({ storage = null, random = Math.random } = {}) {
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
    if (kind === 'fant') return TOD_PROMPTS.fants;
    const h = TOD_PROMPTS[heat] ? heat : 'party';
    const k = kind === 'dare' ? 'dare' : 'truth';
    const base = TOD_PROMPTS[h][k] || TOD_PROMPTS.party.truth;
    const extra = deck.getCustomCards(c => c.heat === h && c.kind === k);
    return extra.length ? [...base, ...extra] : base;
  }

  return {
    /** Draw an unseen card for (heat, kind), cycling only that bucket cleanly when exhausted. */
    draw({ heat = 'party', kind = 'truth', excludeId = null } = {}) {
      return deck.drawFromBucket(bucketFor(heat, kind), { excludeId });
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
        fresh: deck.countFresh(TOD_PROMPTS.fants),
        total: TOD_PROMPTS.fants.length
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
    removeCustomCard(id) {
      return deck.removeCustomCard(id);
    },

    /** Reset seen cards for one heat tier or the entire ToD deck. */
    reset(heat = null) {
      if (!heat) {
        deck.resetBucket(null);
      } else if (TOD_PROMPTS[heat]) {
        deck.resetBucket([...bucketFor(heat, 'truth'), ...bucketFor(heat, 'dare')]);
      }
    },

    /** Snapshot seen IDs (useful in tests). */
    getSeenIds() {
      return deck.getSeenIds();
    },

    /** Clear all seen history and custom user cards. */
    clearAll() {
      deck.clearAll();
    }
  };
}
