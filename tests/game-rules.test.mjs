import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TEAM_COLORS,
  teamColor,
  selectedCategories,
  matchesWordSettings,
  tieContenders,
  targetOutcome,
  buildTurnSummary,
  additionalTurnChanges
} from '../game-rules.js';

test('teamColor keeps valid preset color and falls back cleanly', () => {
  const validColor = TEAM_COLORS[2][1];
  assert.equal(teamColor({ color: validColor }, 0), validColor);
  assert.equal(teamColor({ color: '#000000' }, 1), TEAM_COLORS[1][1]);
  assert.equal(teamColor(null, 17), TEAM_COLORS[1][1]);
});

test('selectedCategories handles all, legacy single category, and arrays', () => {
  assert.deepEqual(selectedCategories({ category: 'all' }), []);
  assert.deepEqual(selectedCategories({ category: 'food' }), ['food']);
  assert.deepEqual(selectedCategories({ categories: ['food', 'all', 'food', 'nature'] }), ['food', 'nature']);
});

test('matchesWordSettings excludes adult by default and applies difficulty in custom mode', () => {
  const adultWord = { text: 'пример', category: 'adult', difficulty: 'medium' };
  const foodEasy = { text: 'пример', category: 'food', difficulty: 'easy' };
  const foodHard = { text: 'пример', category: 'food', difficulty: 'hard' };

  assert.equal(matchesWordSettings(adultWord, { mode: 'classic', categories: [] }), false);
  assert.equal(matchesWordSettings(adultWord, { mode: 'custom', categories: ['adult'], difficulty: 'mixed' }), true);
  assert.equal(matchesWordSettings(foodHard, { mode: 'classic', categories: [], difficulty: 'easy' }), true);
  assert.equal(matchesWordSettings(foodHard, { mode: 'custom', categories: [], difficulty: 'easy' }), false);
  assert.equal(matchesWordSettings(foodEasy, { mode: 'custom', categories: ['food'], difficulty: 'easy' }), true);
});

test('tieContenders and targetOutcome evaluate target-score and round-score games', () => {
  const targetGame = {
    mode: 'classic',
    targetScore: 30,
    teams: [{ score: 30 }, { score: 30 }, { score: 25 }]
  };
  assert.deepEqual(tieContenders(targetGame), [0, 1]);
  assert.equal(targetOutcome(targetGame), 'gameTie');
  assert.equal(targetOutcome({ mode: 'classic', targetScore: 30, teams: [{ score: 31 }, { score: 29 }] }), 'finished');
  assert.equal(targetOutcome({ mode: 'classic', targetScore: 30, teams: [{ score: 20 }, { score: 29 }] }), 'round');

  const roundGame = {
    mode: 'custom',
    scoreMode: 'round',
    teams: [{ score: 0 }, { score: 0 }],
    roundHistory: [{ winnerIndex: 1 }, { winnerIndex: null }, { winnerIndex: 0 }]
  };
  assert.deepEqual(tieContenders(roundGame), [0, 1]);
});

test('buildTurnSummary and additionalTurnChanges summarize steal and last-word allocations', () => {
  const game = {
    activeTeam: 0,
    roundNumber: 2,
    special: true,
    specialPlayed: 5,
    turnStartScore: 10,
    turnStartScores: [10, 12],
    teams: [
      { name: 'Команда 1', score: 12 },
      { name: 'Команда 2', score: 14 }
    ],
    actions: [
      { teamIndex: 0, previousScore: 10, delta: 1, type: 'special', word: 'Слово 1' },
      { teamIndex: 1, previousScore: 12, delta: 1, type: 'special', word: 'Слово 2' },
      { teamIndex: 0, previousScore: 11, delta: 1, type: 'special', word: 'Слово 3' },
      { teamIndex: 1, previousScore: 13, delta: 1, type: 'last', word: 'Слово 4', previousScores: [{ teamIndex: 1, score: 13 }] }
    ],
    turnWords: [
      { text: 'Слово 1', status: 'guessed' },
      { text: 'Слово 2', status: 'guessed' },
      { text: 'Слово 3', status: 'guessed' },
      { text: 'Слово 4', status: 'guessed' },
      { text: 'Слово 5', status: 'skipped' }
    ],
    lastWordResult: { word: 'Слово 4', teamIndex: 1 }
  };

  const summary = buildTurnSummary(game, 0);
  assert.equal(summary.correct, 3);
  assert.equal(summary.skipped, 2);
  assert.equal(summary.net, 4);

  const extra = additionalTurnChanges(summary);
  assert.deepEqual(extra, [
    { teamIndex: 0, teamName: 'Команда 1', delta: 2, excludingLastWord: false },
    { teamIndex: 1, teamName: 'Команда 2', delta: 1, excludingLastWord: true }
  ]);
});
