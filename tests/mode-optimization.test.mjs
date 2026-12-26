import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document ||= { documentElement: { dataset: {} }, body: { classList: { toggle() {}, remove() {} } } };
globalThis.localStorage ||= { getItem: () => null, setItem() {} };

const { createInitialDraft, createNewGame, starterKey, stealsEnabled, willTriggerStealThisTurn } = await import('../src/engine/game-state.js');
const { PARTY_CHALLENGES, normalizePartyMode, shouldAssignChallenge } = await import('../src/engine/party-challenges.js');
const {
  beginCountdownState,
  prepareTurnState,
  attachWordState,
  applyAnswerState,
  applyTimeoutState,
  applyLastWordState,
  applyStopDepletedState,
  finishTurnState,
  advanceToHandoffState,
  applyToggleRoundWordState,
  applyUpdateLastWordRoundState
} = await import('../src/engine/turn-engine.js');
const { summarizeCompletedMatch } = await import('../src/engine/match-stats.js');
const { renderGameView } = await import('../src/ui/game-view.js');
const { renderSetupView } = await import('../src/ui/setup-view.js');
const { renderStatsView } = await import('../src/ui/stats-view.js');
const { renderInfoDialogShell, packIcon } = await import('../src/ui/dom.js');
const { getScreenScrollKey, captureUiViewport, restoreUiViewport } = await import('../src/ui/scroll-preserve.js');
const { WORDS, PACKS } = await import('../words.js');
const { createWordPool } = await import('../src/services/word-pool.js');

const wordPool = createWordPool(WORDS);

function sampleWord(text) {
  return {
    id: `w-${text}`,
    text,
    family: text,
    category: 'nature',
    categoryName: 'Природа',
    difficulty: 'easy',
    difficultyName: 'Лёгкое'
  };
}

function playSampleTurn(game, { answers = ['correct', 'skip'], lastWordWinner = -1 } = {}) {
  beginCountdownState(game);
  prepareTurnState(game);
  answers.forEach((action, idx) => {
    attachWordState(game, sampleWord(`слово${idx + 1}`));
    applyAnswerState(game, action);
  });
  attachWordState(game, sampleWord('финал'));
  applyTimeoutState(game, Date.now() + 999_999);
  applyLastWordState(game, lastWordWinner);
  finishTurnState(game);
}

test('createNewGame alternates starters across consecutive games when avoidStarter is passed', () => {
  const draft = createInitialDraft();
  const g1 = createNewGame({ draft, random: () => 0 });
  const k1 = starterKey(g1);
  const g2 = createNewGame({ draft, random: () => 0, avoidStarter: k1 });
  const k2 = starterKey(g2);
  assert.notEqual(k2, k1);

  const g3 = createNewGame({ draft, random: () => 0, avoidStarter: k2 });
  assert.equal(starterKey(g3), k1);

  const pairsDraft = { ...draft, playStyle: 'pairs' };
  const p1 = createNewGame({ draft: pairsDraft, random: () => 0 });
  const pk1 = starterKey(p1);
  const p2 = createNewGame({ draft: pairsDraft, random: () => 0, avoidStarter: pk1 });
  assert.notEqual(starterKey(p2), pk1);
});

test('renderRound hides redundant net tile when skipPenalty is 0 or skipped is 0, and shows penalty breakdown when skipped > 0', () => {
  const base = createInitialDraft();

  const noPenalty = createNewGame({
    draft: { ...base, mode: 'custom', playStyle: 'teams', skipPenalty: 0, scoreMode: 'target' },
    random: () => 0
  });
  playSampleTurn(noPenalty, { answers: ['correct', 'correct', 'skip'] });
  const noPenaltyHtml = renderGameView({ game: noPenalty, wordPool });
  assert.match(noPenaltyHtml, /class="turn-stats is-two"/);
  assert.doesNotMatch(noPenaltyHtml, /Очков за ход|В счёт/);
  assert.match(noPenaltyHtml, /<div class="eyebrow">Ход\u00a01<\/div>/);

  const classicWithSkip = createNewGame({
    draft: { ...base, mode: 'classic', playStyle: 'teams' },
    random: () => 0
  });
  playSampleTurn(classicWithSkip, { answers: ['correct', 'correct', 'skip'] });
  const penaltyHtml = renderGameView({ game: classicWithSkip, wordPool });
  assert.doesNotMatch(penaltyHtml, /turn-stats is-two/);
  assert.match(penaltyHtml, /Пропуск \(−1\)/);
  assert.match(penaltyHtml, /<span>В счёт<\/span>/);

  const classicZeroSkip = createNewGame({
    draft: { ...base, mode: 'classic', playStyle: 'teams' },
    random: () => 0
  });
  playSampleTurn(classicZeroSkip, { answers: ['correct', 'correct'] });
  const zeroSkipHtml = renderGameView({ game: classicZeroSkip, wordPool });
  assert.match(zeroSkipHtml, /class="turn-stats is-two"/);
  assert.doesNotMatch(zeroSkipHtml, /В счёт/);

  const roundScoring = createNewGame({
    draft: { ...base, mode: 'custom', scoreMode: 'round', skipPenalty: 0 },
    random: () => 0
  });
  playSampleTurn(roundScoring, { answers: ['correct'] });
  const roundHtml = renderGameView({ game: roundScoring, wordPool });
  assert.match(roundHtml, /<div class="eyebrow">Раунд\u00a01<\/div>/);
});

test('pairs and versus enforce last-word eligibility and show accurate explainer -> guesser labels', () => {
  const base = createInitialDraft();

  // Pairs mode
  const pairsGame = createNewGame({ draft: { ...base, mode: 'custom', playStyle: 'pairs', skipPenalty: 0 }, random: () => 0 });
  const pairsExplainerIdx = pairsGame.pairSchedule[0][0];
  const pairsGuesserIdx = pairsGame.pairSchedule[0][1];
  const pairsHandoffHtml = renderGameView({ game: pairsGame, wordPool });
  assert.match(pairsHandoffHtml.replace(/\u00a0/g, ' '), new RegExp(`${pairsGame.teams[pairsExplainerIdx].name} загадывает`));
  assert.match(pairsHandoffHtml.replace(/\u00a0/g, ' '), new RegExp(`Отгадывает: <strong>${pairsGame.teams[pairsGuesserIdx].name}</strong>`));

  beginCountdownState(pairsGame);
  prepareTurnState(pairsGame);
  attachWordState(pairsGame, sampleWord('подарок'));
  const pairsPlayingHtml = renderGameView({ game: pairsGame, wordPool });
  assert.match(pairsPlayingHtml.replace(/\u00a0/g, ' '), new RegExp(`<strong>${pairsGame.teams[pairsExplainerIdx].name}</strong></span><span class="hud-recipient-flow" aria-hidden="true"><span class="hud-verb">→</span>.*?<strong>${pairsGame.teams[pairsGuesserIdx].name}</strong>`));
  assert.doesNotMatch(pairsPlayingHtml, /class="hud-team is-split"/);
  assert.ok(pairsPlayingHtml.includes(`aria-label="Объясняет: ${pairsGame.teams[pairsExplainerIdx].name}. Угадывает: ${pairsGame.teams[pairsGuesserIdx].name}."`));


  const pairsFresh = createNewGame({ draft: { ...base, mode: 'custom', playStyle: 'pairs', skipPenalty: 0 }, random: () => 0 });
  playSampleTurn(pairsFresh, { answers: ['correct'], lastWordWinner: pairsGuesserIdx });

  assert.equal(pairsFresh.lastSummary.eligibleLastGuessers.includes(pairsExplainerIdx), false);
  assert.equal(applyUpdateLastWordRoundState(pairsFresh, pairsExplainerIdx), false);
  assert.equal(applyToggleRoundWordState(pairsFresh, 'слово1'), true);
  assert.equal(applyUpdateLastWordRoundState(pairsFresh, pairsExplainerIdx), false);

  const pairsRoundHtml = renderGameView({ game: pairsFresh, wordPool });
  assert.match(pairsRoundHtml.replace(/\u00a0/g, ' '), new RegExp(`Объяснял\\(а\\): ${pairsFresh.teams[pairsExplainerIdx].name}`));
  assert.match(pairsRoundHtml.replace(/\u00a0/g, ' '), new RegExp(`<h1>${pairsFresh.teams[pairsGuesserIdx].name}</h1>`));
  assert.match(pairsRoundHtml, /class="review-box alias-review-drawer"><summary aria-expanded="false">/);

  assert.doesNotMatch(
    pairsRoundHtml,
    new RegExp(`data-action="set-round-last-word" data-index="${pairsExplainerIdx}"`)
  );

  // Versus mode
  const versusGame = createNewGame({ draft: { ...base, mode: 'custom', playStyle: 'versus', skipPenalty: 0 }, random: () => 0 });
  const versusGuesserIdx = versusGame.activeTeam;
  const versusExplainerIdx = 1 - versusGuesserIdx;

  beginCountdownState(versusGame);
  prepareTurnState(versusGame);
  attachWordState(versusGame, sampleWord('мороз'));
  const hudHtml = renderGameView({ game: versusGame, wordPool });
  assert.match(hudHtml.replace(/\u00a0/g, ' '), new RegExp(`<strong>${versusGame.teams[versusExplainerIdx].name}</strong></span><span class="hud-recipient-flow" aria-hidden="true"><span class="hud-verb">→</span>.*?<strong>${versusGame.teams[versusGuesserIdx].name}</strong>`));
  assert.doesNotMatch(hudHtml, /class="hud-team is-split"/);
  assert.ok(hudHtml.includes(`aria-label="Объясняет: ${versusGame.teams[versusExplainerIdx].name}. Угадывает: ${versusGame.teams[versusGuesserIdx].name}."`));

  applyAnswerState(versusGame, 'correct');
  attachWordState(versusGame, sampleWord('сугроб'));
  applyTimeoutState(versusGame, Date.now() + 999_999);
  const lwHtml = renderGameView({ game: versusGame, wordPool });
  assert.match(lwHtml, /Засчитать команде/);
  assert.doesNotMatch(lwHtml, /Кто из соперников/);

  applyLastWordState(versusGame, versusGuesserIdx);
  finishTurnState(versusGame);
  assert.deepEqual(versusGame.lastSummary.eligibleLastGuessers, [versusGuesserIdx]);
  assert.equal(applyUpdateLastWordRoundState(versusGame, versusExplainerIdx), false);

  const versusRoundHtml = renderGameView({ game: versusGame, wordPool });
  assert.doesNotMatch(
    versusRoundHtml,
    new RegExp(`data-action="set-round-last-word" data-index="${versusExplainerIdx}"`)
  );
});

test('word timer resets duration per word and setupView reflects classic steal rules by playStyle', () => {
  const base = createInitialDraft();
  const wordGame = createNewGame({
    draft: { ...base, mode: 'custom', timerMode: 'word', wordSeconds: 18, skipPenalty: 0 },
    random: () => 0
  });
  beginCountdownState(wordGame);
  prepareTurnState(wordGame);
  attachWordState(wordGame, sampleWord('зима'));
  assert.equal(wordGame.timer.durationMs, 18_000);
  applyAnswerState(wordGame, 'correct');
  attachWordState(wordGame, sampleWord('снежинка'));
  assert.equal(wordGame.timer.durationMs, 18_000);

  const teamsSetup = renderSetupView({ draft: { ...base, setupStep: 1, mode: 'classic', playStyle: 'teams' }, wordPool, totalWords: WORDS.length });
  const versusSetup = renderSetupView({ draft: { ...base, setupStep: 1, mode: 'classic', playStyle: 'versus' }, wordPool, totalWords: WORDS.length });
  assert.match(teamsSetup, /перехваты/);
  assert.doesNotMatch(versusSetup, /до\u00a030\u00a0оч\./);
  assert.match(versusSetup, /Сколько очков до победы/);
  assert.doesNotMatch(versusSetup, /без перехватов/);

  const customTeamsSetup = renderSetupView({ draft: { ...base, setupStep: 1, mode: 'custom', playStyle: 'teams', scoreMode: 'target' }, wordPool, totalWords: WORDS.length });
  const customPairsSetup = renderSetupView({ draft: { ...base, setupStep: 1, mode: 'custom', playStyle: 'pairs', scoreMode: 'target' }, wordPool, totalWords: WORDS.length });
  assert.match(customTeamsSetup, /Общий перехват/);
  assert.match(customTeamsSetup, /Задания на ход/);
  assert.doesNotMatch(customPairsSetup, /Общий перехват/);
  assert.match(customPairsSetup, /Задания на ход/);
});

test('stealEnabled toggle, HUD steal forecast, party challenges, and rules dialog work cleanly', () => {
  const base = createInitialDraft();

  // 1) Custom teams with stealEnabled=false does NOT trigger steals at milestone
  const noStealGame = createNewGame({
    draft: { ...base, mode: 'custom', playStyle: 'teams', targetScore: 20, stealEnabled: false },
    random: () => 0
  });
  assert.equal(stealsEnabled(noStealGame), false);
  beginCountdownState(noStealGame);
  prepareTurnState(noStealGame);
  for (let i = 0; i < 5; i++) {
    attachWordState(noStealGame, sampleWord(`слово${i}`));
    applyAnswerState(noStealGame, 'correct');
  }
  assert.equal(willTriggerStealThisTurn(noStealGame), false);
  finishTurnState(noStealGame);
  assert.equal(noStealGame.teams[0].stealNext, false);

  // 2) Custom teams with stealEnabled=true predicts next steal on HUD & triggers live
  const withStealGame = createNewGame({
    draft: { ...base, mode: 'custom', playStyle: 'teams', targetScore: 20, stealEnabled: true, partyMode: true },
    random: () => 0
  });
  assert.equal(stealsEnabled(withStealGame), true);
  assert.ok(withStealGame.turnChallenge);
  assert.match(renderGameView({ game: withStealGame, wordPool }), /class="challenge-banner"/);

  beginCountdownState(withStealGame);
  assert.match(renderGameView({ game: withStealGame, wordPool }), /class="countdown-challenge"/);
  prepareTurnState(withStealGame);
  attachWordState(withStealGame, sampleWord('порог'));
  assert.match(renderGameView({ game: withStealGame, wordPool }), /перехват на\u00a05/);
  assert.match(renderGameView({ game: withStealGame, wordPool }), /class="challenge-strip"/);

  for (let i = 0; i < 5; i++) {
    if (i > 0) attachWordState(withStealGame, sampleWord(`порог${i}`));
    applyAnswerState(withStealGame, 'correct');
  }
  assert.equal(willTriggerStealThisTurn(withStealGame), true);
  assert.match(renderGameView({ game: withStealGame, wordPool }), /дальше перехват/);
  finishTurnState(withStealGame);
  assert.equal(withStealGame.teams[0].stealNext, true);

  // Turn 2 enters handoff with non-repeating challenge for team 1; when team 0 comes back with stealNext, special skips party challenge
  advanceToHandoffState(withStealGame, () => 0);
  const firstId = withStealGame.usedChallenges[0];
  assert.ok(withStealGame.turnChallenge);
  assert.notEqual(withStealGame.turnChallenge.id, firstId);
  beginCountdownState(withStealGame);
  prepareTurnState(withStealGame);
  finishTurnState(withStealGame);
  advanceToHandoffState(withStealGame, () => 0);
  assert.equal(withStealGame.turnChallenge, null); // special steal turn disables regular challenge
  assert.match(renderGameView({ game: withStealGame, wordPool }), /Общий перехват/);

  // 3) Challenge pool has >= 30 unique fun challenges and 'sometimes' alternates evenly per team/pair cycle
  assert.ok(PARTY_CHALLENGES.length >= 30);
  assert.equal(new Set(PARTY_CHALLENGES.map(c => c.id)).size, PARTY_CHALLENGES.length);
  assert.equal(normalizePartyMode(true), 'always');
  assert.equal(normalizePartyMode('sometimes'), 'sometimes');
  assert.equal(normalizePartyMode(false), 'off');

  const cadenceGame = createNewGame({
    draft: { ...base, mode: 'custom', playStyle: 'teams', partyMode: 'sometimes', targetScore: 30 },
    random: () => 0
  });
  assert.ok(cadenceGame.turnChallenge); // Team 0 turn 0 -> challenge!
  beginCountdownState(cadenceGame);
  prepareTurnState(cadenceGame);
  finishTurnState(cadenceGame);
  advanceToHandoffState(cadenceGame);
  assert.ok(cadenceGame.turnChallenge); // Team 1 turn 0 -> challenge too!
  beginCountdownState(cadenceGame);
  prepareTurnState(cadenceGame);
  finishTurnState(cadenceGame);
  advanceToHandoffState(cadenceGame);
  assert.equal(cadenceGame.turnChallenge, null); // Team 0 turn 1 -> breather!
  beginCountdownState(cadenceGame);
  prepareTurnState(cadenceGame);
  finishTurnState(cadenceGame);
  advanceToHandoffState(cadenceGame);
  assert.equal(cadenceGame.turnChallenge, null); // Team 1 turn 1 -> breather!
  beginCountdownState(cadenceGame);
  prepareTurnState(cadenceGame);
  finishTurnState(cadenceGame);
  advanceToHandoffState(cadenceGame);
  assert.ok(cadenceGame.turnChallenge); // Team 0 turn 2 -> challenge again!
  assert.equal(shouldAssignChallenge({ ...cadenceGame, playStyle: 'pairs', pairIndex: 0 }), true);
  assert.equal(shouldAssignChallenge({ ...cadenceGame, playStyle: 'pairs', pairIndex: 1 }), false);

  const seenIds = new Set();
  for (let i = 0; i < PARTY_CHALLENGES.length; i++) {
    const ch = withStealGame.turnChallenge || (() => {
      advanceToHandoffState(withStealGame);
      return withStealGame.turnChallenge;
    })();
    if (ch) seenIds.add(ch.id);
    withStealGame.teams[withStealGame.activeTeam].stealNext = false;
    advanceToHandoffState(withStealGame, () => (i * 0.13) % 1);
  }
  assert.ok(seenIds.size >= 15);

  // 4) Help dialog documents formats, steals, challenges, streak, and tiebreaks
  const infoHtml = renderInfoDialogShell();
  assert.match(infoHtml, /Общий перехват/);
  assert.match(infoHtml, /Задания на ход/);
  assert.match(infoHtml, /Серия/);
  assert.match(infoHtml, /Пары/);
  assert.match(infoHtml, /Дуэль/);
});

test('scroll-preserve snapshots and restores nested containers, window scroll, and open details only on the same screen', () => {
  assert.equal(getScreenScrollKey('setup', null, false, 0), 'setup:0');
  assert.equal(getScreenScrollKey('setup', null, false, 1), 'setup:1');
  assert.equal(getScreenScrollKey('game', { phase: 'round' }, false, 0), 'game:round');
  assert.equal(getScreenScrollKey('words', null, false, 0), 'words');

  const oldNodes = {
    '.wizard-panel': { scrollTop: 245, scrollLeft: 0 },
    '.library-panel': { scrollTop: 310, scrollLeft: 0 },
    '.word-review-list': { scrollTop: 88, scrollLeft: 0 },
    '.setup-more': { open: true },
    '.review-box': { open: false }
  };
  const winCalls = [];
  const mockWin = {
    scrollX: 0,
    scrollY: 160,
    scrollTo(x, y) { winCalls.push([x, y]); }
  };
  const snap = captureUiViewport({ querySelector: sel => oldNodes[sel] || null }, mockWin);
  assert.equal(snap.containers['.wizard-panel'].top, 245);
  assert.equal(snap.openDetails['.setup-more'], true);
  assert.equal(snap.windowY, 160);

  let revealed = false;
  const freshNodes = {
    '.wizard-panel': { scrollTop: 0, scrollLeft: 0 },
    '.library-panel': { scrollTop: 0, scrollLeft: 0 },
    '.word-review-list': { scrollTop: 0, scrollLeft: 0 },
    '.setup-more': { open: false },
    '.review-box': { open: true },
    '.team-grid > :last-child': { scrollIntoView(opts) { if (opts?.block === 'nearest') revealed = true; } }
  };
  restoreUiViewport({ querySelector: sel => freshNodes[sel] || null }, snap, {
    sameScreen: true,
    revealSelector: '.team-grid > :last-child',
    win: mockWin
  });
  assert.equal(freshNodes['.wizard-panel'].scrollTop, 245);
  assert.equal(freshNodes['.library-panel'].scrollTop, 310);
  assert.equal(freshNodes['.word-review-list'].scrollTop, 88);
  assert.equal(freshNodes['.setup-more'].open, true);
  assert.equal(freshNodes['.review-box'].open, false);
  assert.deepEqual(winCalls.at(-1), [0, 160]);
  assert.equal(revealed, true);

  // Navigating to a different tab/screen resets scroll cleanly to top
  restoreUiViewport({ querySelector: () => null }, snap, { sameScreen: false, win: mockWin });
  assert.deepEqual(winCalls.at(-1), [0, 0]);
});

test('applyStopDepletedState transitions cleanly and stats view counts all recorded matches', () => {
  const base = createInitialDraft();
  const game = createNewGame({ draft: { ...base, mode: 'custom', playStyle: 'pairs' }, random: () => 0 });
  beginCountdownState(game);
  prepareTurnState(game);
  attachWordState(game, sampleWord('снег'));
  applyAnswerState(game, 'correct');
  game.phase = 'depleted';

  assert.equal(applyStopDepletedState(game), true);
  assert.equal(game.phase, 'stopped');
  const summary = summarizeCompletedMatch(game);
  assert.equal(summary.stoppedEarly, true);
  const statsHtml = renderStatsView({ matchHistory: [summary] });
  assert.match(statsHtml, /<div class="stats-kpi"><strong>1<\/strong><span>Партий<\/span><\/div>/);
});

test('curated 9-pack category lineup has lively packs, bespoke icons, and expanded 18+ vocabulary', () => {
  const expectedIds = ['party', 'cinema', 'food', 'travel', 'tech', 'nature', 'life', 'magic', 'adult'];
  assert.deepEqual(PACKS.map(p => p.id), expectedIds);

  const regularIcons = new Set(expectedIds.filter(id => id !== 'adult').map(id => packIcon(id)));
  assert.equal(regularIcons.size, 8);

  const byCat = new Map();
  for (const w of WORDS) {
    if (!byCat.has(w.category)) byCat.set(w.category, { easy: 0, medium: 0, hard: 0, total: 0 });
    const stat = byCat.get(w.category);
    stat[w.difficulty] = (stat[w.difficulty] || 0) + 1;
    stat.total++;
  }

  for (const id of expectedIds) {
    const stat = byCat.get(id);
    assert.ok(stat && stat.total >= 200, `Pack ${id} should have >= 200 words, got ${stat?.total}`);
    assert.ok(stat.easy >= 80 && stat.medium >= 80 && stat.hard >= 45, `Pack ${id} needs balanced difficulty spread`);
  }

  const adultStat = byCat.get('adult');
  assert.ok(adultStat.total >= 700, `18+ pack should have >= 700 words, got ${adultStat.total}`);
});
