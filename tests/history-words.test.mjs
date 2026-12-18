import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, canonicalFamily } from '../words.js';
import { matchesWordSettings } from '../game-rules.js';
import { prepareHistory } from '../history.js';
import { createWordPool } from '../src/services/word-pool.js';

test('canonicalFamily normalizes ё/е and NFKC consistently', () => {
  assert.equal(canonicalFamily('Ёжик'), canonicalFamily('ежик'));
  assert.equal(canonicalFamily('  ЗОНТ  '), 'зонт');
});

test('prepareHistory rejects invalid structures and prototype keys while deduplicating valid records', () => {
  assert.throws(() => prepareHistory('not-an-array'));
  assert.throws(() => prepareHistory([{ family: '__proto__' }]));
  assert.throws(() => prepareHistory([{ family: 'зонт', firstSeenAt: 'bad-date' }]));
  assert.throws(() => prepareHistory([{ family: 'несуществующееслово12345' }]));

  const sampleFamily = WORDS[0].family;
  const result = prepareHistory([
    { family: sampleFamily, firstSeenAt: '2026-10-05T10:00:00.000Z' },
    { family: sampleFamily, firstSeenAt: '2026-10-01T10:00:00.000Z' },
    { family: 'несуществующееслово12345', firstSeenAt: '2026-10-02T10:00:00.000Z' }
  ]);
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].firstSeenAt, '2026-10-01T10:00:00.000Z');
  assert.equal(result.duplicates, 1);
  assert.equal(result.unknown, 1);
});

test('createWordPool matches WORDS.filter(matchesWordSettings) accurately across presets', () => {
  const seen = new Set([WORDS[0].family, WORDS[1].family]);
  const pool = createWordPool(WORDS, seen);

  const scenarios = [
    { mode: 'classic', categories: [], difficulty: 'mixed' },
    { mode: 'custom', categories: ['food', 'travel'], difficulty: 'easy' },
    { mode: 'custom', categories: ['adult'], difficulty: 'mixed' },
    { mode: 'custom', categories: [], difficulty: 'hard' }
  ];

  for (const settings of scenarios) {
    const expected = WORDS.filter(word => matchesWordSettings(word, settings) && !seen.has(word.family));
    assert.equal(pool.countFresh(settings), expected.length);
    assert.equal(pool.hasAnyFresh(settings), expected.length > 0);
  }
});
