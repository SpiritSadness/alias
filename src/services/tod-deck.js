import { TOD_PROMPTS } from '../data/tod-prompts.js?v=46';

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
          .filter(c => c && typeof c.id === 'string' && ['chill', 'party', 'hot'].includes(c.heat) && ['truth', 'dare'].includes(c.kind) && typeof c.text === 'string' && c.text.trim().length >= 4)
          .map(c => ({ id: c.id, heat: c.heat, kind: c.kind, text: c.text.trim().slice(0, 140) }));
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

  function bucketFor(heat, kind) {
    if (kind === 'fant') return TOD_PROMPTS.fants;
    const h = TOD_PROMPTS[heat] ? heat : 'party';
    const k = kind === 'dare' ? 'dare' : 'truth';
    const base = TOD_PROMPTS[h][k] || TOD_PROMPTS.party.truth;
    const extra = customCards.filter(c => c.heat === h && c.kind === k);
    return extra.length ? [...base, ...extra] : base;
  }

  return {
    /** Draw an unseen card for (heat, kind), cycling only that bucket cleanly when exhausted. */
    draw({ heat = 'party', kind = 'truth', excludeId = null } = {}) {
      const cards = bucketFor(heat, kind);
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
      const chosen = pool[Math.floor(random() * pool.length) % pool.length];
      if (chosen?.id) {
        seen.add(chosen.id);
        save();
      }
      const remaining = cards.filter(c => !seen.has(c.id)).length;
      return { card: chosen, remaining, total: cards.length, cycled };
    },

    /** Count fresh & total cards per heat tier (including custom user cards). */
    getStats({ hideAdult = false } = {}) {
      const stats = {};
      for (const heat of ['chill', 'party', 'hot']) {
        const truth = bucketFor(heat, 'truth');
        const dare = bucketFor(heat, 'dare');
        const total = truth.length + dare.length;
        const fresh = truth.filter(c => !seen.has(c.id)).length + dare.filter(c => !seen.has(c.id)).length;
        const custom = customCards.filter(c => c.heat === heat).length;
        stats[heat] = { fresh, total, custom };
      }
      stats.fants = {
        fresh: TOD_PROMPTS.fants.filter(c => !seen.has(c.id)).length,
        total: TOD_PROMPTS.fants.length
      };
      stats.customTotal = hideAdult
        ? customCards.filter(c => c.heat !== 'hot').length
        : customCards.length;
      return stats;
    },

    /** List custom cards (all or filtered by heat tier). */
    getCustomCards(heat = null) {
      return heat ? customCards.filter(c => c.heat === heat) : [...customCards];
    },

    /** Add a custom card to a specific heat/kind bucket. */
    addCustomCard({ heat = 'party', kind = 'truth', text = '' } = {}) {
      const clean = String(text || '').trim().slice(0, 140);
      if (clean.length < 4) return null;
      const safeHeat = ['chill', 'party', 'hot'].includes(heat) ? heat : 'party';
      const safeKind = kind === 'dare' ? 'dare' : 'truth';
      const card = {
        id: `custom-${Date.now().toString(36)}-${Math.floor(random() * 99999).toString(36)}`,
        heat: safeHeat,
        kind: safeKind,
        text: clean
      };
      customCards.unshift(card);
      saveCustom();
      return card;
    },

    /** Import multiple custom cards cleanly, skipping duplicates. */
    importCustomCards(list = []) {
      const existing = new Set(customCards.map(c => `${c.heat}|${c.kind}|${c.text.toLocaleLowerCase('ru')}`));
      let addedCount = 0;
      let skippedCount = 0;
      for (const raw of Array.isArray(list) ? list : []) {
        const clean = String(raw?.text || '').trim().slice(0, 140);
        if (clean.length < 4) { skippedCount += 1; continue; }
        const safeHeat = ['chill', 'party', 'hot'].includes(raw?.heat) ? raw.heat : 'party';
        const safeKind = raw?.kind === 'dare' ? 'dare' : 'truth';
        const key = `${safeHeat}|${safeKind}|${clean.toLocaleLowerCase('ru')}`;
        if (existing.has(key)) { skippedCount += 1; continue; }
        existing.add(key);
        customCards.unshift({
          id: `custom-${Date.now().toString(36)}-${Math.floor(random() * 99999).toString(36)}-${addedCount}`,
          heat: safeHeat,
          kind: safeKind,
          text: clean
        });
        addedCount += 1;
      }
      if (addedCount) saveCustom();
      return { addedCount, skippedCount };
    },

    /** Remove a custom card by ID. */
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

    /** Reset seen cards for one heat tier or the entire ToD deck. */
    reset(heat = null) {
      if (!heat) {
        seen.clear();
      } else if (TOD_PROMPTS[heat]) {
        for (const c of [...bucketFor(heat, 'truth'), ...bucketFor(heat, 'dare')]) {
          seen.delete(c.id);
        }
      }
      save();
    },

    /** Snapshot seen IDs (useful in tests). */
    getSeenIds() {
      return [...seen];
    },

    /** Clear all seen history and custom user cards. */
    clearAll() {
      seen.clear();
      customCards = [];
      save();
      saveCustom();
    }
  };
}
