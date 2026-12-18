import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialDraft,
  createNewGame,
  validateRoster,
  validateRules
} from '../src/engine/game-state.js';
import {
  beginCountdownState,
  tickCountdownState,
  prepareTurnState,
  attachWordState,
  applyAnswerState,
  applySpecialAnswerState,
  applyUndoState,
  applyTimeoutState,
  applyLastWordState,
  finishTurnState,
  applyToggleRoundWordState,
  applyUpdateLastWordRoundState,
  applyPauseTimerState,
  applyResumeTimerState,
  applyStartTiebreakState,
  applySuddenAnswerState,
  applyNewRoundState,
  migrateGameOnLoad
} from '../src/engine/turn-engine.js';

function makeGame(overrides = {}) {
  const draft = createInitialDraft();
  const game = createNewGame({
    draft,
    observedRevision: 0,
    now: '2026-12-17T19:00:00.000Z',
    uuid: () => 'test-game-id',
    random: () => 0
  });
  return { ...game, ...overrides };
}

test('validateRoster and validateRules catch invalid inputs', () => {
  const draft = createInitialDraft();
  assert.equal(validateRoster(draft), null);
  assert.equal(validateRules(draft), null);

  const dup = createInitialDraft();
  dup.teams[1].players[0] = draft.teams[0].players[0];
  assert.ok(validateRoster(dup));

  const badRules = createInitialDraft();
  badRules.targetScore = 2;
  assert.ok(validateRules(badRules));
});

test('full classic turn lifecycle: countdown, play, undo, timeout, lastWord, finishTurn', () => {
  const game = makeGame();
  beginCountdownState(game, 'turn', 1000);
  assert.equal(game.phase, 'countdown');
  assert.equal(game.countdownValue, 3);

  const tick2 = tickCountdownState(game, 2500);
  assert.equal(tick2.changed, true);
  assert.equal(tick2.value, 2);
  assert.equal(tick2.completed, false);

  const tickDone = tickCountdownState(game, 4500);
  assert.equal(tickDone.completed, true);

  prepareTurnState(game, 5000);
  attachWordState(game, { text: 'Лампа', family: 'лампа' }, { now: 5000 });
  assert.equal(game.phase, 'playing');

  const res1 = applyAnswerState(game, 'correct', 6000);
  assert.equal(res1.status, 'ok');
  assert.equal(game.teams[0].score, 1);
  assert.equal(game.turnStats.correct, 1);

  attachWordState(game, { text: 'Стол', family: 'стол' }, { now: 6100 });
  const res2 = applyAnswerState(game, 'skip', 7000);
  assert.equal(res2.status, 'ok');
  assert.equal(game.teams[0].score, 0);
  assert.equal(game.turnStats.skipped, 1);

  // Undo restores score, stats, and marks skipped word unanswered
  const undone = applyUndoState(game);
  assert.ok(undone);
  assert.equal(game.teams[0].score, 1);
  assert.equal(game.turnStats.skipped, 0);
  assert.equal(game.turnWords.find(w => w.family === 'стол').status, 'unanswered');

  // Pause & resume preserve exact remaining milliseconds
  assert.equal(applyPauseTimerState(game, 15000), true);
  assert.equal(game.timer.paused, true);
  assert.equal(game.timer.remainingMs, 50000);
  assert.equal(applyAnswerState(game, 'correct', 16000).status, 'ignored');
  assert.equal(applyResumeTimerState(game, 20000), true);
  assert.equal(game.timer.deadline, 70000);

  // Expire timer -> lastWord -> finishTurn
  assert.equal(applyTimeoutState(game, 70500), true);
  assert.equal(game.phase, 'lastWord');
  assert.equal(applyLastWordState(game, 1), true);
  assert.equal(game.teams[1].score, 1);

  assert.equal(finishTurnState(game), true);
  assert.equal(game.phase, 'round');
  assert.equal(game.activeTeam, 1);
  assert.equal(game.teams[0].turns, 1);
  assert.equal(game.turnHistory.length, 1);

  // Flip guessed word 'Лампа' -> skipped cleanly on round summary (0 + (-1) = -1)
  assert.equal(applyToggleRoundWordState(game, 'Лампа'), true);
  assert.equal(game.teams[0].score, -1);
  assert.equal(game.lastSummary.correct, 0);
  assert.equal(game.lastSummary.skipped, 1);
  assert.equal(applyToggleRoundWordState(game, 'Лампа'), true);
  assert.equal(game.teams[0].score, 1);
  assert.equal(game.lastSummary.correct, 1);
});

test('finishTurn prunes undone ghost words and round screen edits toggle cleanly in both directions', () => {
  const game = makeGame();
  beginCountdownState(game, 'turn', 1000);
  prepareTurnState(game, 5000);

  attachWordState(game, { text: 'Лайнер', family: 'лайнер' }, { now: 5000 });
  applyAnswerState(game, 'skip', 6000);

  attachWordState(game, { text: 'Подагра', family: 'подагра' }, { now: 6100 });
  applyAnswerState(game, 'correct', 7000);

  attachWordState(game, { text: 'Икра', family: 'икра' }, { now: 7100 });
  // Undo 'Подагра' while 'Икра' is displayed
  applyUndoState(game);
  assert.equal(game.turnWords.find(w => w.text === 'Подагра').status, 'unanswered');
  applyAnswerState(game, 'correct', 8000);

  attachWordState(game, { text: 'Подшивка', family: 'подшивка' }, { now: 8100 });
  assert.equal(applyTimeoutState(game, 70500), true);
  assert.equal(applyLastWordState(game, 1), true);
  assert.equal(finishTurnState(game), true);

  // Undone 'Подагра' must be pruned from finalized turnWords so no phantom un-toggleable red word remains
  assert.equal(game.lastSummary.words.some(w => w.text === 'Подагра'), false);
  assert.deepEqual(game.lastSummary.words.map(w => w.text), ['Лайнер', 'Икра', 'Подшивка']);
  assert.equal(game.lastSummary.correct, 1);
  assert.equal(game.lastSummary.skipped, 1);

  // Both skipped -> guessed and guessed -> skipped must toggle round-trip reliably
  assert.equal(applyToggleRoundWordState(game, 'Икра'), true);
  assert.equal(game.lastSummary.correct, 0);
  assert.equal(game.lastSummary.skipped, 2);
  assert.equal(applyToggleRoundWordState(game, 'Икра'), true);
  assert.equal(game.lastSummary.correct, 1);
  assert.equal(game.lastSummary.skipped, 1);

  assert.equal(applyToggleRoundWordState(game, 'Лайнер'), true);
  assert.equal(game.lastSummary.correct, 2);
  assert.equal(game.lastSummary.skipped, 0);
  assert.equal(applyToggleRoundWordState(game, 'Лайнер'), true);
  assert.equal(game.lastSummary.correct, 1);
  assert.equal(game.lastSummary.skipped, 1);

  // Reassign Last Word ('Подшивка') between team 0, nobody (-1), and team 1 (Team 0 is at -1 + 1 = 0)
  assert.equal(applyUpdateLastWordRoundState(game, 0), true);
  assert.equal(game.teams[0].score, 1);
  assert.equal(game.teams[1].score, 0);
  assert.equal(game.lastSummary.lastWord.teamIndex, 0);

  assert.equal(applyUpdateLastWordRoundState(game, -1), true);
  assert.equal(game.teams[0].score, 0);
  assert.equal(game.teams[1].score, 0);
  assert.equal(game.lastSummary.lastWord.teamIndex, null);
});

test('special steal turn undo stays symmetric on both point awards and skips', () => {
  const game = makeGame();
  game.teams[0].stealNext = true;
  prepareTurnState(game, 1000);
  assert.equal(game.special, true);
  assert.equal(game.timer, null);

  attachWordState(game, { text: 'Окно', family: 'окно' });
  const a1 = applySpecialAnswerState(game, 1);
  assert.deepEqual(a1, { status: 'ok', finished: false });
  assert.equal(game.teams[1].score, 1);
  assert.equal(game.specialPlayed, 1);

  const undone = applyUndoState(game);
  assert.ok(undone);
  assert.equal(game.teams[1].score, 0);
  assert.equal(game.specialPlayed, 0);

  attachWordState(game, { text: 'Мост', family: 'мост' });
  applySpecialAnswerState(game, -1);
  assert.equal(game.specialPlayed, 1);
  const undoneSkip = applyUndoState(game);
  assert.equal(undoneSkip.type, 'special-skip');
  assert.equal(game.specialPlayed, 0);
});

test('round-mode tiebreak and sudden death resolve game cleanly', () => {
  const draft = createInitialDraft();
  draft.mode = 'custom';
  draft.scoreMode = 'round';
  draft.roundCount = 2;
  draft.tieMode = 'sudden';
  const game = makeGame({
    ...draft,
    phase: 'roundTie',
    roundNumber: 2,
    roundHistory: [{ scores: [5, 2], winnerIndex: 0 }, { scores: [3, 6], winnerIndex: 1 }]
  });

  const tb = applyStartTiebreakState(game);
  assert.equal(tb.status, 'ok');
  assert.equal(game.phase, 'suddenHandoff');
  assert.deepEqual(game.suddenContenders, [0, 1]);

  attachWordState(game, { text: 'Снег', family: 'снег' }, { sudden: true });
  assert.equal(game.phase, 'suddenWord');
  assert.equal(applySuddenAnswerState(game, 1), true);
  assert.equal(game.phase, 'roundFinished');
  assert.equal(game.tiebreak.winnerIndex, 1);

  // Also check newRound guard when pool is short
  const tieGame = makeGame({
    ...draft,
    phase: 'roundTie',
    roundNumber: 2,
    roundHistory: [{ scores: [5, 2], winnerIndex: 0 }, { scores: [3, 6], winnerIndex: 1 }]
  });
  assert.equal(applyNewRoundState(tieGame, 1), false);
  assert.equal(applyNewRoundState(tieGame, 2), true);
  assert.equal(tieGame.roundNumber, 3);
  assert.equal(tieGame.phase, 'handoff');
});

test('migrateGameOnLoad returns changed=false for modern valid games', () => {
  const game = makeGame();
  const result = migrateGameOnLoad(game);
  assert.equal(result.changed, false);

  const legacy = makeGame();
  delete legacy.roundStartTeam;
  const migrated = migrateGameOnLoad(legacy);
  assert.equal(migrated.changed, true);
  assert.equal(migrated.game.roundStartTeam, 0);
});
