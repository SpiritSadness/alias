import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidGame,
  normaliseSettings,
  pauseGame,
  checkpoint,
  readCheckpoint,
  writeCheckpoint,
  restoreGame
} from '../session.js';
import { createActionRunner } from '../src/services/action-queue.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value))
  };
}

function validSampleGame(overrides = {}) {
  return {
    gameId: 'g-1',
    _rev: 2,
    phase: 'playing',
    mode: 'classic',
    playStyle: 'teams',
    activeTeam: 0,
    teams: [
      { name: 'А', players: ['1', '2'], score: 3, turns: 1 },
      { name: 'Б', players: ['3', '4'], score: 2, turns: 1 }
    ],
    word: { text: 'Дом', family: 'дом' },
    timer: { durationMs: 60000, remainingMs: 40000, deadline: 100000, paused: false },
    ...overrides
  };
}

test('normaliseSettings clamps bounds and handles NaN values', () => {
  const normalised = normaliseSettings({
    targetScore: 999,
    roundCount: 1,
    roundSeconds: 'abc',
    wordSeconds: 15.6
  });
  assert.equal(normalised.targetScore, 200);
  assert.equal(normalised.roundCount, 2);
  assert.equal(normalised.roundSeconds, 120);
  assert.equal(normalised.wordSeconds, 16);
});

test('isValidGame validates structure and writeCheckpoint prevents revision downgrade', () => {
  const game = validSampleGame();
  assert.equal(isValidGame(game), true);
  assert.equal(isValidGame({ ...game, phase: 'invalid' }), false);

  const storage = memoryStorage();
  const snapNew = writeCheckpoint({ view: 'game', draft: {}, game }, storage, 60000);
  assert.ok(snapNew);
  assert.equal(snapNew.game.timer.remainingMs, 40000);

  // Older revision must not overwrite newer checkpoint
  const older = validSampleGame({ _rev: 1 });
  assert.equal(writeCheckpoint({ view: 'game', draft: {}, game: older }, storage, 61000), null);
  assert.equal(readCheckpoint(storage).game._rev, 2);
});

test('pauseGame and restoreGame freeze timers cleanly', () => {
  const game = validSampleGame({
    timer: { durationMs: 60000, remainingMs: 50000, deadline: 80000, paused: false }
  });
  pauseGame(game, 55000);
  assert.equal(game.timer.paused, true);
  assert.equal(game.timer.remainingMs, 25000);
  assert.equal(game.timer.deadline, null);

  const running = validSampleGame({
    timer: { durationMs: 60000, remainingMs: 12000, deadline: 80000, paused: false }
  });
  restoreGame(running);
  assert.equal(running.timer.paused, true);
  assert.equal(running.timer.deadline, null);
  assert.equal(running.timer.remainingMs, 12000);
});

test('createActionRunner prevents concurrent taps, protects double-taps, and flushes exact pause timestamp', async () => {
  let state = { count: 0 };
  let pausedWith = null;
  let staleHit = false;
  let releaseWork;

  const runner = createActionRunner({
    snapshotState: () => ({ ...state }),
    restoreState: prev => { state = prev; },
    onStale: () => { staleHit = true; },
    onError: () => {},
    onPauseRequested: async ts => { pausedWith = ts; },
    doubleTapGuardMs: 200
  });

  const firstRun = runner.runExclusive(async () => {
    await new Promise(resolve => { releaseWork = resolve; });
    state.count += 1;
  });

  // Concurrent user tap is ignored while transaction is in-flight
  const secondRun = await runner.runExclusive(async () => {
    state.count += 100;
  });
  assert.equal(secondRun, false);

  // Minimize/pause requested mid-transaction records exact timestamp and flushes after settle
  const pausePromise = runner.requestPause(123456);
  assert.equal(pausedWith, null);

  releaseWork();
  await firstRun;
  await pausePromise;

  assert.equal(state.count, 1);
  assert.equal(pausedWith, 123456);

  // Double-tap guard blocks immediate taps after word change
  runner.markWordShown(5000);
  assert.equal(runner.isDoubleTapBlocked(5080), true);
  assert.equal(runner.isDoubleTapBlocked(5250), false);

  // Rollback on failure vs stale handling
  await runner.runExclusive(async () => {
    state.count = 999;
    throw new Error('boom');
  });
  assert.equal(state.count, 1);

  await runner.runExclusive(async () => {
    const err = new Error('stale');
    err.code = 'STALE_GAME';
    throw err;
  });
  assert.equal(staleHit, true);
});
