import { BANK } from './word-bank.js?v=101';

export const PACKS = BANK.packs;
const packsById = new Map(PACKS.map(pack => [pack.id, pack]));
const difficultyNames = { easy: 'Легко', medium: 'Средне', hard: 'Сложно' };
const normalise = value => String(value).toLocaleLowerCase('ru').normalize('NFKC').replaceAll('ё', 'е').trim();
const canonicalCache = new Map();

/**
 * Normalise a word family key and resolve alias chains from the dictionary bank.
 * Results are memoized for fast repeated lookups during turn transactions.
 */
export function canonicalFamily(value) {
  const key = String(value);
  const cached = canonicalCache.get(key);
  if (cached !== undefined) return cached;
  let family = normalise(key);
  for (let i = 0; i < 4 && Object.hasOwn(BANK.aliases, family) && typeof BANK.aliases[family] === 'string'; i++) {
    family = BANK.aliases[family];
  }
  if (canonicalCache.size < 25000) canonicalCache.set(key, family);
  return family;
}

export const WORDS = BANK.words.map(([text, category, difficulty, family], index) => {
  const pack = packsById.get(category);
  return {
    id: `alias-${family}`,
    family: canonicalFamily(family),
    text,
    category,
    categoryName: pack.name,
    emoji: pack.emoji,
    slot: index % 8 + 1,
    difficulty,
    difficultyName: difficultyNames[difficulty]
  };
});
