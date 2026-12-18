import test from 'node:test';
import assert from 'node:assert/strict';
import { canReview, turnWords, reviewWords } from '../review.js';

test('canReview and turnWords extract turn words cleanly', () => {
  assert.equal(canReview({ phase: 'playing' }), false);
  assert.equal(canReview({ phase: 'round' }), true);

  const words = turnWords({
    actions: [
      { word: 'Сосна', type: 'correct' },
      { word: 'Волна', type: 'skip' }
    ],
    lastWordResult: { word: 'Искра', teamIndex: null },
    word: { text: 'Маяк', family: 'маяк' }
  });
  assert.deepEqual(words.map(w => [w.text, w.status]), [
    ['Сосна', 'guessed'],
    ['Волна', 'skipped'],
    ['Искра', 'unanswered'],
    ['Маяк', 'unanswered']
  ]);
});

test('reviewWords filters by turn, round, and all scopes with decidingWords included on all', () => {
  const game = {
    phase: 'finished',
    roundNumber: 2,
    lastSummary: {
      roundNumber: 2,
      words: [{ text: 'Плед', family: 'плед', status: 'guessed' }]
    },
    turnHistory: [
      { roundNumber: 1, words: [{ text: 'Чай', family: 'чай', status: 'skipped' }] },
      { roundNumber: 2, words: [{ text: 'Плед', family: 'плед', status: 'guessed' }] }
    ],
    decidingWords: [{ text: 'Салют', family: 'салют', status: 'guessed' }]
  };

  assert.deepEqual(reviewWords(game, 'turn').map(w => w.text), ['Плед']);
  assert.deepEqual(reviewWords(game, 'round').map(w => w.text), ['Плед']);
  assert.deepEqual(reviewWords(game, 'all').map(w => w.text), ['Чай', 'Плед', 'Салют']);
});
