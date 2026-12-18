import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makePairSchedule,
  turnRoles,
  advanceTurn,
  nextCycle,
  lastGuessers,
  applyScore,
  undoScore
} from '../play-modes.js';

test('makePairSchedule produces complete unique directed pairs without self-pairs', () => {
  const count = 4;
  const schedule = makePairSchedule(count, () => 0.37);
  assert.equal(schedule.length, count * (count - 1));
  const seen = new Set();
  for (const [explainer, guesser] of schedule) {
    assert.notEqual(explainer, guesser);
    seen.add(`${explainer}:${guesser}`);
  }
  assert.equal(seen.size, schedule.length);
});

test('advanceTurn and nextCycle rotate properly in teams and pairs styles', () => {
  const teamGame = {
    playStyle: 'teams',
    activeTeam: 0,
    roundStartTeam: 0,
    teams: [{ name: 'A', players: ['1', '2'] }, { name: 'B', players: ['3', '4'] }]
  };
  assert.equal(advanceTurn(teamGame), false);
  assert.equal(teamGame.activeTeam, 1);
  assert.equal(advanceTurn(teamGame), true);
  assert.equal(teamGame.activeTeam, 0);

  nextCycle(teamGame);
  assert.equal(teamGame.roundStartTeam, 1);
  assert.equal(teamGame.activeTeam, 1);

  const pairGame = {
    playStyle: 'pairs',
    pairSchedule: [[0, 1], [1, 2], [2, 0]],
    pairIndex: 0,
    activeTeam: 1,
    teams: [{ name: 'Аня' }, { name: 'Паша' }, { name: 'Маша' }]
  };
  assert.deepEqual(turnRoles(pairGame), { explainerIndex: 0, receiverIndex: 1, explainers: 'Аня', guessers: 'Паша' });
  assert.deepEqual(lastGuessers(pairGame), [1, 2]);
  assert.equal(advanceTurn(pairGame), false);
  assert.equal(pairGame.activeTeam, 2);
});

test('applyScore allows negative scores and undoScore restores exact prior score', () => {
  const game = {
    teams: [{ score: 0 }, { score: 5 }],
    word: { text: 'Комета' }
  };
  const penaltyAtZero = applyScore(game, 0, -1, 'skip');
  assert.equal(game.teams[0].score, -1);
  assert.equal(penaltyAtZero.delta, -1);
  undoScore(game, penaltyAtZero);
  assert.equal(game.teams[0].score, 0);

  const point = applyScore(game, 1, 1, 'correct');
  assert.equal(game.teams[1].score, 6);
  undoScore(game, point);
  assert.equal(game.teams[1].score, 5);
});
