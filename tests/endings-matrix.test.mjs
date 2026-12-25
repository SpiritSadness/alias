import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document ||= { documentElement: { dataset: {} }, body: { classList: { toggle() {}, remove() {} } } };
globalThis.localStorage ||= { getItem: () => null, setItem() {} };

const { WORDS, PACKS, canonicalFamily } = await import('../words.js');
const { DEFINITIONS } = await import('../definitions.js');
const { createWordPool } = await import('../src/services/word-pool.js');
const { createInitialDraft, createNewGame, starterKey, needsFullCircle } = await import('../src/engine/game-state.js');
const {
  beginCountdownState,
  prepareTurnState,
  prepareSuddenWordState,
  attachWordState,
  applyAnswerState,
  applySpecialAnswerState,
  applyTimeoutState,
  applyLastWordState,
  finishTurnState,
  applyToggleRoundWordState,
  applyUpdateLastWordRoundState,
  applyStartTiebreakState,
  applySuddenAnswerState,
  applyExtraTargetState,
  applyNewRoundState,
  applyFinishDrawState,
  applyStopDepletedState,
  applyExpandPoolState
} = await import('../src/engine/turn-engine.js');
const { summarizeCompletedMatch, upsertMatchRecord, computeLibraryStats } = await import('../src/engine/match-stats.js');
const { reviewWords } = await import('../review.js');
const { renderGameView } = await import('../src/ui/game-view.js');
const { renderStatsView } = await import('../src/ui/stats-view.js');

let wordSeq = 0;
function w(text = `слово${++wordSeq}`) {
  return {
    id: `test-${wordSeq}`,
    text,
    family: canonicalFamily(text),
    category: 'nature',
    categoryName: 'Природа',
    difficulty: 'easy',
    difficultyName: 'Лёгкое'
  };
}

function playTurn(game, { correct = 0, skip = 0, lastWinner = undefined } = {}) {
  beginCountdownState(game);
  prepareTurnState(game);
  for (let i = 0; i < correct; i++) {
    attachWordState(game, w());
    assert.equal(applyAnswerState(game, 'correct').status, 'ok');
  }
  for (let i = 0; i < skip; i++) {
    attachWordState(game, w());
    assert.equal(applyAnswerState(game, 'skip').status, 'ok');
  }
  if (lastWinner !== undefined) {
    attachWordState(game, w());
    assert.equal(applyTimeoutState(game, Date.now() + 999_999), true);
    assert.equal(applyLastWordState(game, lastWinner), true);
  }
  assert.equal(finishTurnState(game), true);
}

test('equalizing turns ensure trailing starter or second team wins fairly across teams, versus, and pairs', () => {
  const base = createInitialDraft();

  // Case 1: Team 1 (index 1) starts first and hits targetScore (5) on Turn 1.
  // Team 0 must still receive its equalizing turn and can overtake to win.
  const firstKey = base.teams[0].id;
  const g = createNewGame({
    draft: { ...base, mode: 'classic', playStyle: 'teams', targetScore: 5 },
    random: () => 0,
    avoidStarter: firstKey
  });
  assert.equal(g.activeTeam, 1);
  playTurn(g, { correct: 5 });
  assert.equal(g.phase, 'round'); // Equalizing turn still owed to team 0!
  g.phase = 'handoff';
  playTurn(g, { correct: 6 }); // Team 0 overtakes 6 > 5
  assert.equal(g.phase, 'finished');
  const sum = summarizeCompletedMatch(g);
  assert.equal(sum.winnerIndex, 0);
  assert.equal(sum.winnerName, base.teams[0].name);

  // Case 2: Versus mode where Starter = 1 reaches 5, Team 0 equalizes via Last Word steal -> tie -> extra circle -> Team 0 wins
  const vg = createNewGame({
    draft: { ...base, mode: 'custom', playStyle: 'versus', targetScore: 5, skipPenalty: 0, tieMode: 'round' },
    random: () => 0,
    avoidStarter: base.teams[0].id
  });
  assert.equal(vg.activeTeam, 1);
  playTurn(vg, { correct: 5, lastWinner: -1 });
  assert.equal(vg.phase, 'round');
  vg.phase = 'handoff';
  playTurn(vg, { correct: 4, lastWinner: 0 }); // Team 0 hits 5 on own last word -> 5:5 tie!
  assert.equal(vg.phase, 'gameTie');
  assert.equal(applyExtraTargetState(vg), true);
  // Cycle 2 starts with team 0 (rotated from roundStartTeam=1), then team 1 plays -> fair full circle
  assert.equal(vg.roundStartTeam, 0);
  playTurn(vg, { correct: 2 });
  assert.equal(vg.phase, 'round');
  vg.phase = 'handoff';
  playTurn(vg, { correct: 1 });
  assert.equal(vg.phase, 'finished');
  assert.equal(summarizeCompletedMatch(vg).winnerIndex, 0);

  // Case 3: Pairs mode avoids repeating the same opening explainer back-to-back
  const p1 = createNewGame({ draft: { ...base, mode: 'custom', playStyle: 'pairs', targetScore: 5 }, random: () => 0 });
  const pk1 = starterKey(p1);
  const p2 = createNewGame({ draft: { ...base, mode: 'custom', playStyle: 'pairs', targetScore: 5 }, random: () => 0, avoidStarter: pk1 });
  assert.notEqual(p2.pairSchedule[0][0], p1.pairSchedule[0][0]);
});

test('all tiebreak paths work: sudden death with 2-of-3 contenders, skip-sudden, tieEmpty -> draw, pairs full circle, and versus 1v1 fallback', () => {
  const base = createInitialDraft();

  // 1) 3-team game tie where teams 0 and 2 tie at 10 while team 1 has 4
  const threeTeams = [
    { id: 't0', name: 'Мандарины', players: ['Аня', 'Саша'] },
    { id: 't1', name: 'Олени', players: ['Дима', 'Катя'] },
    { id: 't2', name: 'Сугробы', players: ['Олег', 'Лена'] }
  ];
  const tg = createNewGame({
    draft: { ...base, mode: 'classic', targetScore: 10, teams: threeTeams },
    random: () => 0
  });
  playTurn(tg, { correct: 10 }); // t0 = 10
  tg.phase = 'handoff';
  playTurn(tg, { correct: 4 }); // t1 = 4
  tg.phase = 'handoff';
  playTurn(tg, { correct: 10 }); // t2 = 10 -> cycle complete -> gameTie
  assert.equal(tg.phase, 'gameTie');

  assert.equal(applyStartTiebreakState(tg).status, 'ok');
  assert.deepEqual(tg.suddenContenders, [0, 2]);
  assert.equal(tg.phase, 'suddenHandoff');

  beginCountdownState(tg, 'sudden');
  prepareSuddenWordState(tg);
  attachWordState(tg, w('Метель'), { sudden: true });
  assert.equal(tg.phase, 'suddenWord');

  // Skip sudden word once, then resolve on second word for Team 2
  prepareSuddenWordState(tg);
  attachWordState(tg, w('Гирлянда'), { sudden: true });
  assert.equal(applySuddenAnswerState(tg, 1), false); // Non-contender rejected!
  assert.equal(applySuddenAnswerState(tg, 2), true);
  assert.equal(tg.phase, 'finished');
  assert.equal(tg.teams[2].score, 11);
  assert.deepEqual(tg.tiebreak, { winnerIndex: 2, word: 'Гирлянда' });

  const rev = reviewWords(tg, 'all');
  assert.equal(rev.some(item => item.text === 'Метель' && item.status === 'skipped'), true);
  assert.equal(rev.some(item => item.text === 'Гирлянда' && item.status === 'guessed'), true);
  assert.equal(summarizeCompletedMatch(tg).winnerIndex, 2);

  // 2) Word exhaustion during suddenWord -> tieEmpty -> finishDraw
  const emptyTie = createNewGame({ draft: { ...base, mode: 'classic', targetScore: 5 }, random: () => 0 });
  emptyTie.teams[0].score = 5;
  emptyTie.teams[1].score = 5;
  emptyTie.phase = 'gameTie';
  applyStartTiebreakState(emptyTie);
  prepareSuddenWordState(emptyTie);
  attachWordState(emptyTie, null, { sudden: true });
  assert.equal(emptyTie.phase, 'tieEmpty');
  assert.equal(applyFinishDrawState(emptyTie), true);
  assert.equal(emptyTie.phase, 'drawFinished');
  const drawSum = summarizeCompletedMatch(emptyTie);
  assert.equal(drawSum.isDraw, true);
  assert.equal(drawSum.winnerIndex, null);

  // 3) Pairs 2-of-3 tie assigns 3rd player as suddenHost, whereas 3-of-3 tie falls back to full-circle
  const pairsTie2 = createNewGame({ draft: { ...base, mode: 'custom', playStyle: 'pairs', tieMode: 'sudden', targetScore: 5 }, random: () => 0 });
  pairsTie2.teams[0].score = 5;
  pairsTie2.teams[1].score = 5;
  pairsTie2.teams[2].score = 2;
  pairsTie2.phase = 'gameTie';
  assert.equal(applyStartTiebreakState(pairsTie2).status, 'ok');
  assert.equal(pairsTie2.suddenHost, 2);

  const pairsTieAll = createNewGame({ draft: { ...base, mode: 'custom', playStyle: 'pairs', tieMode: 'sudden', targetScore: 5 }, random: () => 0 });
  pairsTieAll.teams.forEach(t => { t.score = 5; });
  pairsTieAll.phase = 'gameTie';
  assert.equal(needsFullCircle(pairsTieAll), true);
  assert.deepEqual(applyStartTiebreakState(pairsTieAll), { status: 'full-circle', action: 'extra-target' });

  // 4) Versus 1v1 tie falls back cleanly to full-circle even when tieMode is 'sudden'
  const versus1v1 = createNewGame({
    draft: {
      ...base,
      mode: 'custom',
      playStyle: 'versus',
      tieMode: 'sudden',
      targetScore: 5,
      teams: [
        { id: 'v0', name: 'Аня', players: ['Аня'] },
        { id: 'v1', name: 'Дима', players: ['Дима'] }
      ]
    },
    random: () => 0
  });
  versus1v1.teams[0].score = 5;
  versus1v1.teams[1].score = 5;
  versus1v1.phase = 'gameTie';
  assert.equal(needsFullCircle(versus1v1), true);
  assert.deepEqual(applyStartTiebreakState(versus1v1), { status: 'full-circle', action: 'extra-target' });
});

test('round-scoring mode handles draws, multi-round rotation, extra rounds, and round-draw resolution', () => {
  const base = createInitialDraft();
  const rg = createNewGame({
    draft: { ...base, mode: 'custom', scoreMode: 'round', roundCount: 2, tieMode: 'round', skipPenalty: 0 },
    random: () => 0
  });
  const pool = createWordPool(WORDS);

  // Round 1 (starter = 0): Team 0 gets 4, Team 1 gets 2 -> Round 1 win to Team 0
  playTurn(rg, { correct: 4 });
  rg.phase = 'handoff';
  playTurn(rg, { correct: 2 });
  assert.equal(rg.phase, 'roundResult');
  assert.equal(rg.roundHistory[0].winnerIndex, 0);
  const roundResultHtml = renderGameView({ game: rg, wordPool: pool });
  assert.match(roundResultHtml, /Следующий раунд \(2 из 2\)/);

  // Advance to Round 2 -> scores reset to 0, starter rotates to Team 1
  assert.equal(applyNewRoundState(rg, pool.countFresh(rg)), true);
  assert.equal(rg.roundNumber, 2);
  assert.equal(rg.roundStartTeam, 1);
  assert.deepEqual(rg.teams.map(t => t.score), [0, 0]);

  // Round 2 (starter = 1): Team 1 gets 5, Team 0 gets 3 -> Round 2 win to Team 1 -> roundTie (1:1)
  playTurn(rg, { correct: 5 });
  rg.phase = 'handoff';
  playTurn(rg, { correct: 3 });
  assert.equal(rg.phase, 'roundTie');

  // Extra Round 3 -> Team 0 gets 6, Team 1 gets 2 -> Team 0 wins 2:1!
  assert.equal(applyNewRoundState(rg, pool.countFresh(rg)), true);
  assert.equal(rg.roundNumber, 3);
  playTurn(rg, { correct: 6 });
  rg.phase = 'handoff';
  playTurn(rg, { correct: 2 });
  assert.equal(rg.phase, 'roundFinished');

  const summary = summarizeCompletedMatch(rg);
  assert.equal(summary.winnerIndex, 0);
  assert.equal(summary.teams[0].score, 2);
  assert.equal(summary.teams[1].score, 1);
  assert.equal(summary.isDraw, false);

  // Also test finishing roundTie in draw
  const roundDraw = createNewGame({ draft: { ...base, mode: 'custom', scoreMode: 'round', roundCount: 2 }, random: () => 0 });
  roundDraw.roundNumber = 2;
  roundDraw.roundHistory = [{ scores: [3, 3], winnerIndex: null }, { scores: [2, 2], winnerIndex: null }];
  roundDraw.phase = 'roundTie';
  assert.equal(applyFinishDrawState(roundDraw), true);
  assert.equal(roundDraw.phase, 'roundFinished');
  const drawSummary = summarizeCompletedMatch(roundDraw);
  assert.equal(drawSummary.isDraw, true);
  assert.equal(drawSummary.winnerIndex, null);
});

test('classic special steal turn and stolen Last Word compute stats, bestTurn, and stopped-match pills accurately', () => {
  const base = createInitialDraft();
  const g = createNewGame({
    draft: { ...base, mode: 'classic', targetScore: 20 },
    random: () => 0
  });

  // Turn 1 (team 0): reaches 5 (>= steal milestone 5 of 20) -> stealNext = true
  playTurn(g, { correct: 5, lastWinner: 1 }); // Team 0 = 5, Team 1 steals last word = 1
  assert.equal(g.teams[0].stealNext, true);
  assert.equal(g.turnHistory[0].net, 5);

  // Turn 2 (team 1): scores 3 -> Team 1 = 4
  g.phase = 'handoff';
  playTurn(g, { correct: 3 });
  assert.equal(g.teams[1].score, 4);

  // Turn 3 (team 0, SPECIAL STEAL): Team 0 gets 1, Team 1 steals 4 -> Team 1 jumps to 8, Team 0 = 6
  g.phase = 'handoff';
  beginCountdownState(g);
  prepareTurnState(g);
  assert.equal(g.special, true);
  for (let i = 0; i < 4; i++) {
    attachWordState(g, w());
    applySpecialAnswerState(g, 1); // Team 1 steals 4 words
  }
  attachWordState(g, w());
  applySpecialAnswerState(g, 0); // Team 0 gets 1 word
  assert.equal(finishTurnState(g), true);
  assert.equal(g.lastSummary.special, true);
  assert.equal(g.lastSummary.net, 5);

  // Finish game cleanly for Team 0 so stats run
  g.teams[0].score = 20;
  g.phase = 'finished';

  // Critical invariant: bestTurn must NOT falsely credit Team 0 with the multi-team special steal's 5!
  // On non-special turns, Team 0 scored 5 and Team 1 scored 3 -> bestTurn = Team 0 (+5, 5 guessed),
  // AND totalGuessed MUST include Team 1's stolen Last Word from Turn 1 (5 + 1 + 3 + 5 = 14)!
  const sum = summarizeCompletedMatch(g);
  assert.equal(sum.bestTurn.teamName, g.teams[0].name);
  assert.equal(sum.bestTurn.net, 5);
  assert.equal(sum.totalGuessed, 14);

  // Verify special turn losing lead on Team 1 stealing 4 while Turn 1 had only 2 regular points
  const soloCheck = {
    ...g,
    turnHistory: [
      { teamIndex: 0, teamName: 'Команда А', correct: 2, skipped: 0, net: 2, special: false, words: [{}, {}] },
      { teamIndex: 0, teamName: 'Команда А', correct: 5, skipped: 0, net: 5, special: true, words: [{}, {}, {}, {}, {}] }
    ]
  };
  assert.deepEqual(summarizeCompletedMatch(soloCheck).bestTurn, { teamName: 'Команда А', net: 2, correct: 2 });

  // Verify stopped round-mode game shows no winner and preserves current round points if no round completed
  const stoppedRound = createNewGame({ draft: { ...base, mode: 'custom', scoreMode: 'round', roundCount: 5 }, random: () => 0 });
  beginCountdownState(stoppedRound);
  prepareTurnState(stoppedRound);
  attachWordState(stoppedRound, w());
  applyAnswerState(stoppedRound, 'correct');
  stoppedRound.phase = 'depleted';
  assert.equal(applyStopDepletedState(stoppedRound), true);
  const stoppedSum = summarizeCompletedMatch(stoppedRound);
  assert.equal(stoppedSum.stoppedEarly, true);
  assert.equal(stoppedSum.winnerIndex, null);
  assert.equal(stoppedSum.teams[0].score, 1);

  const statsHtml = renderStatsView({ matchHistory: [stoppedSum] });
  assert.doesNotMatch(statsHtml, /match-team-pill\s+is-win/);
  assert.match(statsHtml, /5\u00a0раундов/);
});

test('word-bank integrity, depleted expand-pool recovery, and zero-clamping post-turn edits are exact', () => {
  // 1) All 10,105 words must be unique by text & canonical family and resolve definitions
  const familySet = new Set();
  const textSet = new Set();
  for (const word of WORDS) {
    assert.ok(word.text.trim().length > 0);
    assert.ok(!textSet.has(word.text), `Duplicate word text: ${word.text}`);
    assert.ok(!familySet.has(word.family), `Duplicate family: ${word.family}`);
    assert.ok(Array.isArray(DEFINITIONS[word.family]) && DEFINITIONS[word.family].length > 0, `Missing definition for ${word.family}`);
    textSet.add(word.text);
    familySet.add(word.family);
  }

  // 2) wordPool breakdown accounts for every word cleanly after marking ё/е variants
  const pool = createWordPool(WORDS);
  const initial = pool.getBreakdown(PACKS, 'mixed');
  assert.equal(initial.freshPlayable + initial.adultFresh, WORDS.filter(w => !/\s/u.test(w.text)).length);
  pool.markSeen(canonicalFamily('ёжик'));
  const after = pool.getBreakdown(PACKS, 'mixed');
  assert.equal(after.usedPlayable + after.freshPlayable, initial.totalPlayable);

  // 3) Depleted turn expands pool and attaches valid paused timer + word
  const draft = createInitialDraft();
  const depGame = createNewGame({ draft: { ...draft, mode: 'custom', category: 'food', categories: ['food'] }, random: () => 0 });
  beginCountdownState(depGame);
  prepareTurnState(depGame, 1000);
  attachWordState(depGame, null, { now: 5000 });
  assert.equal(depGame.phase, 'depleted');
  assert.equal(pool.hasExpandableFresh(), true);
  assert.equal(applyExpandPoolState(depGame), true);
  assert.deepEqual(depGame.categories, []);
  attachWordState(depGame, w(), { now: 6000 });
  assert.equal(depGame.phase, 'playing');
  assert.equal(depGame.timer.paused, true);

  // 4) Negative scores are tracked honestly without zero-clamping, and round editing replays exact signed totals
  const clampGame = createNewGame({ draft: { ...draft, mode: 'classic' }, random: () => 0 });
  beginCountdownState(clampGame);
  prepareTurnState(clampGame);
  attachWordState(clampGame, w('Мост'));
  applyAnswerState(clampGame, 'correct'); // 0 -> 1
  attachWordState(clampGame, w('Река'));
  applyAnswerState(clampGame, 'skip'); // 1 -> 0
  attachWordState(clampGame, w('Озеро'));
  applyAnswerState(clampGame, 'skip'); // 0 -> -1
  assert.equal(clampGame.teams[0].score, -1);
  finishTurnState(clampGame);
  assert.equal(clampGame.lastSummary.net, -1);

  // Flip 'Мост' from correct -> skip: [-1, -1, -1] = -3
  // Flip 'Мост' back -> correct: [+1, -1, -1] = -1
  // Flip 'Река' skip -> correct: [+1, +1, -1] = +1
  assert.equal(applyToggleRoundWordState(clampGame, 'Мост'), true);
  assert.equal(clampGame.teams[0].score, -3);
  assert.equal(applyToggleRoundWordState(clampGame, 'Мост'), true);
  assert.equal(clampGame.teams[0].score, -1);
  assert.equal(applyToggleRoundWordState(clampGame, 'Река'), true);
  assert.equal(clampGame.teams[0].score, 1);

  // Check multi-match library stats aggregation across classic win, draw, and early stop
  let history = upsertMatchRecord([], summarizeCompletedMatch({
    ...clampGame,
    gameId: 'agg-1',
    phase: 'finished',
    teams: [{ name: 'Мандарины', score: 30, players: ['А', 'Б'] }, { name: 'Олени', score: 25, players: ['В', 'Г'] }],
    turnHistory: [{ teamIndex: 0, teamName: 'Мандарины', correct: 8, skipped: 0, net: 8, words: new Array(8).fill({}) }]
  }));
  history = upsertMatchRecord(history, summarizeCompletedMatch({
    ...clampGame,
    gameId: 'agg-2',
    phase: 'drawFinished',
    drawAccepted: true,
    teams: [{ name: 'Мандарины', score: 30, players: ['А', 'Б'] }, { name: 'Олени', score: 30, players: ['В', 'Г'] }],
    turnHistory: [{ teamIndex: 1, teamName: 'Олени', correct: 9, skipped: 1, net: 8, words: new Array(10).fill({}) }]
  }));
  const lib = computeLibraryStats(history);
  assert.equal(lib.totalRecorded, 2);
  assert.equal(lib.totalCompleted, 2);
  assert.equal(lib.draws, 1);
  assert.equal(lib.totalGuessed, 17);
  assert.equal(lib.totalWords, 18);
  assert.equal(lib.bestTurn.teamName, 'Олени'); // Tie-breaker on net=8 favors correct=9 > 8!
  assert.equal(computeLibraryStats([...history].reverse()).bestTurn.teamName, 'Олени'); // Order-independent!
  assert.equal(lib.leaders.length, 1);
  assert.equal(lib.leaders[0].name, 'Мандарины');
  assert.equal(lib.leaders[0].wins, 1);
});
