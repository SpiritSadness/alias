import { matchesWordSettings, selectedCategories, isAliasWord } from '../../game-rules.js?v=101';

/**
 * Indexed word-pool helper that avoids scanning and normalizing the full
 * 10,000-word array on every setup keystroke or turn tap, and reports honest
 * per-category / per-difficulty availability excluding already seen words.
 */
export function createWordPool(words, initialSeen = new Set()) {
  let seen = initialSeen instanceof Set ? new Set(initialSeen) : new Set();

  const nonAdultWords = [];
  const byCategory = new Map();
  for (const word of words) {
    if (!isAliasWord(word)) continue;
    if (word.category !== 'adult') nonAdultWords.push(word);
    let bucket = byCategory.get(word.category);
    if (!bucket) {
      bucket = [];
      byCategory.set(word.category, bucket);
    }
    bucket.push(word);
  }

  function candidatesForSettings(settings) {
    const categories = selectedCategories(settings);
    const base = categories.length
      ? categories.flatMap(id => byCategory.get(id) || [])
      : nonAdultWords;
    if (settings.mode === 'classic' || !settings.difficulty || settings.difficulty === 'mixed') {
      return base;
    }
    return base.filter(word => word.difficulty === settings.difficulty);
  }

  function buildExcluder(settings) {
    const allowRepeats = Boolean(settings?.allowRepeats);
    const matchWords = Array.isArray(settings?.matchWords) && settings.matchWords.length
      ? new Set(settings.matchWords)
      : null;
    return word => (!allowRepeats && seen.has(word.family)) || Boolean(matchWords?.has(word.family));
  }

  return {
    getSeenSet() {
      return seen;
    },
    replaceSeen(nextSeen) {
      seen = nextSeen instanceof Set ? new Set(nextSeen) : new Set(nextSeen || []);
    },
    markSeen(family) {
      if (family) seen.add(family);
    },
    markSeenMany(families = []) {
      for (const family of families) {
        if (family) seen.add(family);
      }
    },
    clearSeen(families = null) {
      if (families == null) {
        seen.clear();
        return;
      }
      for (const family of families) {
        if (family) seen.delete(family);
      }
    },
    hasSeen(family) {
      return seen.has(family);
    },
    getCategoryFamilies(categoryId) {
      return [...new Set((byCategory.get(categoryId) || []).map(word => word.family))];
    },
    getFamiliesForSettings(settings) {
      return [...new Set(candidatesForSettings(settings).map(word => word.family))];
    },
    getPool(settings) {
      return candidatesForSettings(settings);
    },
    countFresh(settings) {
      const pool = candidatesForSettings(settings);
      const isExcluded = buildExcluder(settings);
      let count = 0;
      for (const word of pool) {
        if (!isExcluded(word)) count++;
      }
      return count;
    },
    hasAnyFresh(settings) {
      const pool = candidatesForSettings(settings);
      const isExcluded = buildExcluder(settings);
      return pool.some(word => !isExcluded(word));
    },
    hasExpandableFresh(settings = null) {
      const isExcluded = buildExcluder({ allowRepeats: settings?.allowRepeats, matchWords: settings?.matchWords });
      return nonAdultWords.some(word =>
        !isExcluded(word) && matchesWordSettings(word, { categories: [], category: 'all', difficulty: 'mixed', mode: 'custom' })
      );
    },
    getBreakdown(packs = [], difficulty = 'mixed') {
      const matchesDiff = word => difficulty === 'mixed' || word.difficulty === difficulty;
      let totalPlayable = 0;
      let freshPlayable = 0;
      let adultTotal = 0;
      let adultFresh = 0;

      const packStats = packs.map(pack => {
        const list = (byCategory.get(pack.id) || []).filter(matchesDiff);
        let fresh = 0;
        const byDifficulty = { easy: 0, medium: 0, hard: 0 };
        for (const word of list) {
          if (!seen.has(word.family)) {
            fresh++;
            if (byDifficulty[word.difficulty] !== undefined) byDifficulty[word.difficulty]++;
          }
        }
        const total = list.length;
        if (pack.optIn) {
          adultTotal += total;
          adultFresh += fresh;
        } else {
          totalPlayable += total;
          freshPlayable += fresh;
        }
        return {
          id: pack.id,
          name: pack.name,
          optIn: Boolean(pack.optIn),
          total,
          fresh,
          used: Math.max(0, total - fresh),
          byDifficulty
        };
      });

      return {
        totalPlayable,
        freshPlayable,
        usedPlayable: Math.max(0, totalPlayable - freshPlayable),
        adultTotal,
        adultFresh,
        adultUsed: Math.max(0, adultTotal - adultFresh),
        packs: packStats
      };
    }
  };
}
