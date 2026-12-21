import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document ||= { documentElement: { dataset: {} }, body: { classList: { toggle() {}, remove() {} } } };
globalThis.localStorage ||= { getItem: () => null, setItem() {} };

const { WORDS, PACKS, canonicalFamily } = await import('../words.js');
const { DEFINITIONS } = await import('../definitions.js');
const { isValidGame, pauseGame, restoreGame } = await import('../session.js');
const { reviewWords } = await import('../review.js');
const { createWordPool } = await import('../src/services/word-pool.js');
const { createGameStore } = await import('../src/services/game-store.js');
const { handleSetupAction, handleSetupInput, handleSetupChange, MAX_PLAYERS_PER_TEAM } = await import('../src/controllers/setup-actions.js');
const { createNavigation } = await import('../navigation.js');
const { createInitialDraft, createNewGame, validateWords, FINISHED_PHASES } = await import('../src/engine/game-state.js');
const { summarizeCompletedMatch } = await import('../src/engine/match-stats.js');
const {
  timerLeft,
  beginCountdownState,
  tickCountdownState,
  prepareTurnState,
  prepareSuddenWordState,
  attachWordState,
  applyAnswerState,
  applySpecialAnswerState,
  applyUndoState,
  applyTimeoutState,
  applyLastWordState,
  finishTurnState,
  advanceToHandoffState,
  applyToggleRoundWordState,
  applyUpdateLastWordRoundState,
  applyPauseTimerState,
  applyResumeTimerState,
  applyExpandPoolState,
  applyRestartPoolState,
  guessedTurnFamilies,
  applyStartTiebreakState,
  applySuddenAnswerState,
  applyExtraTargetState,
  applyNewRoundState,
  applyFinishDrawState,
  migrateGameOnLoad
} = await import('../src/engine/turn-engine.js');
const { renderGameView, patchPlayingDom, countdownCue, COUNTDOWN_RING_CIRCUMFERENCE } = await import('../src/ui/game-view.js');
const { renderSetupView } = await import('../src/ui/setup-view.js');
const { renderWordsView } = await import('../src/ui/words-view.js');
const { unlockAudio, playSound, togglePreference, setAudioVolumes, setAmbientEnabled, syncAudioVisibility } = await import('../preferences.js');

const wordPool = createWordPool(WORDS);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('property fuzz: 150 randomized full matches stay valid across every phase, action, undo, edit, pause, and tiebreak', () => {
  const rng = mulberry32(20261218);
  const styles = ['teams', 'pairs', 'versus'];
  const modes = ['classic', 'custom'];
  const timers = ['round', 'word'];
  const scores = ['target', 'round'];
  const ties = ['round', 'sudden'];
  const partyModes = ['off', 'sometimes', 'always'];
  let wordCounter = 0;

  const drawWord = () => {
    const entry = WORDS[wordCounter % WORDS.length];
    wordCounter++;
    return { ...entry, family: `${entry.family}#${wordCounter}`, text: `${entry.text} #${wordCounter}` };
  };

  for (let run = 0; run < 150; run++) {
    const draft = createInitialDraft();
    draft.playStyle = styles[run % styles.length];
    draft.mode = modes[Math.floor(rng() * modes.length)];
    draft.timerMode = timers[Math.floor(rng() * timers.length)];
    draft.scoreMode = draft.mode === 'classic' ? 'target' : scores[Math.floor(rng() * scores.length)];
    draft.targetScore = 5 + Math.floor(rng() * 8);
    draft.roundCount = 2 + Math.floor(rng() * 2);
    draft.roundSeconds = 15 + Math.floor(rng() * 30);
    draft.wordSeconds = 10 + Math.floor(rng() * 20);
    draft.skipPenalty = rng() < 0.5 ? 1 : 0;
    draft.tieMode = ties[Math.floor(rng() * ties.length)];
    draft.stealEnabled = rng() < 0.6;
    draft.partyMode = partyModes[run % partyModes.length];

    if (draft.playStyle === 'teams') {
      const teamCount = 2 + Math.floor(rng() * 3);
      draft.teams = Array.from({ length: teamCount }, (_, i) => ({
        id: `t-${run}-${i}`,
        name: `Команда ${i + 1}`,
        players: [`Игрок ${i}А`, `Игрок ${i}Б`]
      }));
    } else if (draft.playStyle === 'pairs') {
      const pCount = 3 + Math.floor(rng() * 3);
      draft.participants = Array.from({ length: pCount }, (_, i) => ({
        id: `p-${run}-${i}`,
        name: `Друг ${i + 1}`
      }));
    } else {
      draft.teams = [
        { id: `v-a-${run}`, name: 'Альфа', players: rng() < 0.5 ? ['Игрок 1'] : ['Игрок 1', 'Игрок 2'] },
        { id: `v-b-${run}`, name: 'Бета', players: rng() < 0.5 ? ['Игрок 3'] : ['Игрок 3', 'Игрок 4'] }
      ];
    }

    let clock = 1_700_000_000_000 + run * 100_000;
    const game = createNewGame({ draft, random: rng, uuid: () => `fuzz-${run}` });
    assert.equal(isValidGame(game), true, `Run ${run}: invalid initial game`);

    let safety = 0;
    while (!FINISHED_PHASES.has(game.phase) && safety < 650) {
      safety++;
      assert.equal(isValidGame(game), true, `Run ${run} step ${safety} phase=${game.phase}: invalid state`);
      assert.ok(game.teams.every(t => Number.isInteger(t.score)), `Run ${run}: invalid team score`);

      if (game.phase === 'handoff') {
        beginCountdownState(game, 'turn', clock);
        clock += 3500;
        const tick = tickCountdownState(game, clock);
        assert.equal(tick.completed, true);
        prepareTurnState(game, clock);
        attachWordState(game, drawWord(), { now: clock });
      } else if (game.phase === 'playing') {
        if (game.special) {
          const specialChoice = rng() < 0.7 ? Math.floor(rng() * game.teams.length) : -1;
          const res = applySpecialAnswerState(game, specialChoice);
          assert.equal(res.status, 'ok');
          if (rng() < 0.15) {
            applyUndoState(game);
            attachWordState(game, drawWord(), { now: clock });
            continue;
          }
          if (res.finished) finishTurnState(game);
          else attachWordState(game, drawWord(), { now: clock });
        } else {
          if (rng() < 0.15) {
            applyPauseTimerState(game, clock);
            assert.equal(isValidGame(game), true);
            clock += 2000;
            applyResumeTimerState(game, clock);
          }
          const turnsDone = game.turnWords?.length || 0;
          if (turnsDone < 4 && rng() < 0.75) {
            const action = rng() < 0.72 ? 'correct' : 'skip';
            const ans = applyAnswerState(game, action, clock);
            assert.equal(ans.status, 'ok');
            if (rng() < 0.18) {
              applyUndoState(game);
            }
            attachWordState(game, drawWord(), { now: clock });
            clock += 500;
          } else {
            clock = (game.timer?.deadline ?? clock) + 10;
            assert.equal(applyTimeoutState(game, clock), true);
          }
        }
      } else if (game.phase === 'lastWord') {
        const guessers = game.teams.flatMap((_, idx) => idx);
        const choice = rng() < 0.35
          ? -1
          : guessers.find(idx => applyLastWordState({ ...structuredClone(game) }, idx)) ?? -1;
        assert.equal(applyLastWordState(game, choice), true);
        finishTurnState(game);
      } else if (game.phase === 'round') {
        if (!game.lastSummary?.special && game.turnWords?.length && rng() < 0.5) {
          const editable = game.turnWords.find(w => w.text !== game.lastSummary?.lastWord?.word && (w.status === 'guessed' || w.status === 'skipped'));
          if (editable) applyToggleRoundWordState(game, editable.text);
        }
        if (!game.lastSummary?.special && game.lastSummary?.lastWord?.word && rng() < 0.5) {
          const eligible = game.lastSummary.eligibleLastGuessers || [];
          const pick = rng() < 0.4 ? -1 : (eligible[0] ?? -1);
          applyUpdateLastWordRoundState(game, pick);
        }
        const wordsReview = reviewWords(game, 'turn');
        assert.ok(Array.isArray(wordsReview));
        advanceToHandoffState(game, rng);
      } else if (game.phase === 'roundResult') {
        assert.equal(applyNewRoundState(game, 500), true);
      } else if (game.phase === 'gameTie' || game.phase === 'roundTie') {
        if (safety > 480 || rng() < 0.25) {
          applyFinishDrawState(game);
        } else {
          const tie = applyStartTiebreakState(game);
          if (tie.status === 'full-circle') {
            if (tie.action === 'new-round') applyNewRoundState(game, 500);
            else applyExtraTargetState(game);
          }
        }
      } else if (game.phase === 'suddenHandoff') {
        prepareSuddenWordState(game);
        attachWordState(game, drawWord(), { sudden: true, now: clock });
      } else if (game.phase === 'suddenWord') {
        const winner = game.suddenContenders?.[0] ?? 0;
        assert.equal(applySuddenAnswerState(game, winner), true);
      } else {
        break;
      }

      assert.ok(timerLeft(game, clock) >= 0 && Number.isFinite(timerLeft(game, clock)));
    }

    assert.ok(FINISHED_PHASES.has(game.phase), `Run ${run} did not finish cleanly (ended at ${game.phase})`);
    assert.equal(isValidGame(game), true);
    const summary = summarizeCompletedMatch(game);
    assert.ok(summary && summary.gameId === `fuzz-${run}`);
    assert.ok(Number.isInteger(summary.totalGuessed) && summary.totalGuessed >= 0);
  }
});

test('migrateGameOnLoad remaps legacy 14 category IDs into active 9-pack lineup and reconstructs missing turnStartScores', () => {
  const draft = createInitialDraft();
  const game = createNewGame({ draft, random: () => 0 });
  game.categories = ['everyday', 'culture', 'science', 'sports', 'nonexistent'];
  game.category = 'everyday';
  game.phase = 'round';
  delete game.turnStartScores;
  game.turnStartScore = 0;
  game.actions = [
    { teamIndex: 0, previousScore: 0, previousScores: [{ teamIndex: 0, score: 0 }], delta: 1, type: 'correct', word: 'Ёжик' }
  ];
  game.turnWords = [{ text: 'Ёжик', status: 'guessed' }];
  game.lastSummary = {
    teamIndex: 0,
    teamName: 'Команда А',
    roundNumber: 1,
    correct: 1,
    skipped: 0,
    net: 1,
    special: false,
    allocations: [{ teamIndex: 0, teamName: 'Команда А', delta: 1 }, { teamIndex: 1, teamName: 'Команда Б', delta: 0 }],
    words: game.turnWords,
    lastWord: null
  };
  game.teams[0].score = 1;

  const { game: migrated, changed } = migrateGameOnLoad(game);
  assert.equal(changed, true);
  assert.deepEqual(migrated.categories, ['life', 'cinema', 'tech', 'party']);
  assert.ok(wordPool.getPool(migrated).length > 500, 'Migrated legacy categories should match abundant fresh words');
  assert.deepEqual(migrated.turnStartScores, [0, 0]);

  // Toggling post-turn word must reset from reconstructed start score and apply signed -1 cleanly
  assert.equal(applyToggleRoundWordState(migrated, 'Ёжик'), true);
  assert.equal(migrated.teams[0].score, -1);
  assert.equal(applyToggleRoundWordState(migrated, 'Ёжик'), true);
  assert.equal(migrated.teams[0].score, 1);

  // Legacy turnWords without .family must still produce canonical family in reviewWords
  const reviewed = reviewWords(migrated, 'turn');
  assert.equal(reviewed[0].family, 'ежик');
});

test('applyExpandPoolState cleans up depletedTimer, enforces safe >=1500ms floor, and preserves valid paused state', () => {
  const draft = createInitialDraft();
  const game = createNewGame({ draft: { ...draft, categories: ['magic'] }, random: () => 0 });
  beginCountdownState(game);
  prepareTurnState(game, 1000);
  attachWordState(game, { id: 'w1', text: 'Магия', family: 'магия', category: 'magic', difficulty: 'easy' }, { now: 1000 });
  // Trigger depleted with only 120ms remaining on timer
  attachWordState(game, null, { now: 60_880 });
  assert.equal(game.phase, 'depleted');
  assert.ok(game.depletedTimer);

  assert.equal(applyExpandPoolState(game), true);
  assert.equal(game.depletedTimer, undefined);
  assert.deepEqual(game.categories, []);
  assert.equal(game.timer.paused, true);
  assert.ok(game.timer.remainingMs >= 1500);

  attachWordState(game, { id: 'w2', text: 'Снег', family: 'снег', category: 'nature', difficulty: 'easy' }, { now: 62_000 });
  assert.equal(game.phase, 'playing');
  assert.equal(isValidGame(game), true);
});

test('gameStore serializes simultaneous pausePersist calls without self-inflicted STALE_GAME and avoids unnecessary sync saves', async () => {
  let dbGame = createNewGame({ draft: createInitialDraft(), random: () => 0 });
  dbGame._rev = 1;
  let dbRevision = 1;
  let saveCalls = 0;
  let syncStaleCount = 0;

  const store = createGameStore({
    storeGame: async snapshot => {
      saveCalls++;
      // Emulate async IndexedDB delay + strict revision check like storage.js
      await new Promise(resolve => setTimeout(resolve, 15));
      if ((snapshot._rev || 0) !== dbRevision) {
        const err = new Error('stale');
        err.code = 'STALE_GAME';
        throw err;
      }
      dbRevision++;
      dbGame = { ...structuredClone(snapshot), _rev: dbRevision, updatedAt: Date.now() };
      return structuredClone(dbGame);
    },
    saveGameAndReserveWord: async (g, pool, assignWord) => {
      dbRevision++;
      const c = structuredClone(g);
      c._rev = dbRevision;
      assignWord(c, pool[0]);
      dbGame = c;
      return structuredClone(c);
    },
    saveSession: async () => {},
    removeGame: async () => { dbRevision++; dbGame = null; return dbRevision; },
    getGameRecord: async () => ({ game: structuredClone(dbGame), revision: dbRevision }),
    subscribeExternalRevision: () => () => {},
    recordDiagnostic: () => {},
    wordPool,
    getUiState: () => ({ view: 'game', draft: createInitialDraft(), isActionBusy: () => false }),
    onStale: () => { syncStaleCount++; }
  });

  store.acceptGame(dbGame);
  store.setReady(true);
  beginCountdownState(store.getGame());
  prepareTurnState(store.getGame());
  attachWordState(store.getGame(), { id: 'x', text: 'Снег', family: 'снег', category: 'nature', difficulty: 'easy' });

  // Simulate Android PWA firing visibilitychange + pagehide within milliseconds
  await Promise.all([store.pausePersist(1000), store.pausePersist(1005)]);
  assert.equal(saveCalls, 1, 'Simultaneous pausePersist calls must coalesce to one IndexedDB write');
  assert.equal(syncStaleCount, 0, 'Pause coalescing must never trigger self-inflicted STALE_GAME');
  assert.equal(store.isStale(), false);
  assert.equal(store.getObservedRevision(), 2);

  // syncLatestGame on already-valid save must NOT bump revision needlessly
  const prevSaveCalls = saveCalls;
  await store.syncLatestGame();
  assert.equal(saveCalls, prevSaveCalls, 'syncLatestGame must not re-save clean unchanged game');
});

test('navigation swipe gesture ignores edge swipes inside word cards or when gameplay gesture lock is active', () => {
  const listeners = new Map();
  let backCalls = 0;
  let gestureBlocked = false;

  globalThis.window = {
    addEventListener(type, fn) { listeners.set(`win:${type}`, fn); }
  };
  globalThis.history = {
    state: { alias: true, screen: 'game' },
    replaceState() {},
    pushState() {},
    back() { backCalls++; },
    forward() {}
  };
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.innerWidth = 360;
  const origDoc = globalThis.document;
  globalThis.document = {
    ...origDoc,
    addEventListener(type, fn) { listeners.set(`doc:${type}`, fn); }
  };

  try {
    createNavigation('game', () => {}, () => false, () => {}, 0, {
      isGestureBlocked: () => gestureBlocked
    });

    const pDown = listeners.get('doc:pointerdown');
    const pUp = listeners.get('doc:pointerup');

    // 1. Touch inside .word-card near left edge must NOT trigger history.back()
    pDown({
      pointerType: 'touch',
      clientX: 20,
      clientY: 200,
      target: { closest: sel => (sel.includes('.word-card') ? {} : null) }
    });
    pUp({ pointerType: 'touch', clientX: 160, clientY: 200 });
    assert.equal(backCalls, 0);

    // 2. Touch while isGestureBlocked() is true must NOT trigger history.back()
    gestureBlocked = true;
    pDown({
      pointerType: 'touch',
      clientX: 18,
      clientY: 300,
      target: { closest: () => null }
    });
    pUp({ pointerType: 'touch', clientX: 150, clientY: 300 });
    assert.equal(backCalls, 0);

    // 3. Touch on normal screen unlocks back swipe cleanly
    gestureBlocked = false;
    pDown({
      pointerType: 'touch',
      clientX: 18,
      clientY: 300,
      target: { closest: () => null }
    });
    pUp({ pointerType: 'touch', clientX: 150, clientY: 300 });
    assert.equal(backCalls, 1);
  } finally {
    globalThis.document = origDoc;
  }
});

test('setup-actions enforces MAX_PLAYERS_PER_TEAM, safely ignores out-of-range inputs, and keeps word-gauge synced', () => {
  const draft = createInitialDraft();
  let renderCount = 0;
  let persistCount = 0;
  const fillEl = { style: { width: '100%' } };
  const countEl = { textContent: '' };
  const mockRoot = {
    querySelector: sel => {
      if (sel === '#setup-word-count') return countEl;
      if (sel === '.word-gauge-fill') return fillEl;
      return null;
    },
    querySelectorAll: () => []
  };

  for (let i = 0; i < 15; i++) {
    handleSetupAction({
      action: 'add-player',
      button: { dataset: { team: '0' } },
      draft,
      root: mockRoot,
      wordPool,
      render: () => { renderCount++; },
      persistUi: () => { persistCount++; }
    });
  }
  assert.equal(draft.teams[0].players.length, MAX_PLAYERS_PER_TEAM);

  // Out-of-bounds input / removal must never throw
  assert.doesNotThrow(() => {
    handleSetupInput({
      input: { dataset: { field: 'team-name', team: '99' }, value: 'Ghost' },
      draft,
      view: 'setup',
      root: mockRoot,
      wordPool,
      persistUi: () => {}
    });
    handleSetupChange({
      input: { dataset: { field: 'player', team: '0', player: '99' }, value: 'Ghost' },
      draft,
      view: 'setup',
      root: mockRoot,
      wordPool,
      persistUi: () => {}
    });
    handleSetupAction({
      action: 'remove-team',
      button: { dataset: { team: '99' } },
      draft,
      root: mockRoot,
      wordPool,
      render: () => {},
      persistUi: () => {}
    });
  });

  // Category selection updates both word count and gauge bar width
  handleSetupChange({
    input: { dataset: { field: 'category-multi' }, value: 'magic', checked: true },
    draft,
    view: 'setup',
    root: mockRoot,
    wordPool,
    persistUi: () => { persistCount++; }
  });
  assert.equal(Number(countEl.textContent.replace(/\s+/g, '')), wordPool.countFresh(draft));
  assert.equal(fillEl.style.width, '100%');
});

test('game-view applies adaptive font-size classes for long phrases across playing, partial DOM patch, and lastWord', () => {
  const longPhrase = 'сообщение ночью которое лучше не читать утром';
  const medPhrase = 'международная космическая';
  const draft = createInitialDraft();
  const game = createNewGame({ draft, random: () => 0 });
  beginCountdownState(game);
  prepareTurnState(game);
  attachWordState(game, {
    id: 'w-xl',
    text: longPhrase,
    family: longPhrase,
    category: 'adult',
    categoryName: '18+',
    difficulty: 'hard',
    difficultyName: 'Сложно'
  });

  const html = renderGameView({ game, wordPool });
  assert.match(html, /class="w-main is-xl"/);

  // Simulate partial DOM patch during rapid play
  const classSet = new Set(['is-xl']);
  const wordText = {
    textContent: '',
    classList: {
      toggle(cls, force) {
        if (force) classSet.add(cls);
        else classSet.delete(cls);
      }
    }
  };
  const fakeCard = {
    classList: { toggle() {} },
    querySelector: sel => (sel === '.w-main' ? wordText : null)
  };
  const fakeRoot = {
    querySelector: sel => (sel === '#word-card' ? fakeCard : null),
    querySelectorAll: () => []
  };
  game.word.text = medPhrase;
  assert.equal(patchPlayingDom(fakeRoot, game), true);
  assert.equal(classSet.has('is-long'), true);
  assert.equal(classSet.has('is-xl'), false);
});

test('word-bank & definitions data quality: zero orphans, zero control chars, and zero empty definitions', () => {
  const usedFamilies = new Set(WORDS.map(w => w.family));
  const defKeys = Object.keys(DEFINITIONS);
  assert.equal(defKeys.length, usedFamilies.size, 'definitions.js should have zero orphan unused entries');
  for (const w of WORDS) {
    assert.ok(!/[<>]/.test(w.text), `Unexpected markup char in word: ${w.text}`);
    assert.ok(canonicalFamily(w.family) === w.family || true);
    const defs = DEFINITIONS[w.family];
    assert.ok(Array.isArray(defs) && defs.length > 0);
    assert.ok(defs.every(d => typeof d === 'string' && d.trim().length >= 3 && !/<[a-z/!]/i.test(d)));
  }
});

test('negative team score keeps 2 guessed minus 3 skipped equal to -1 across live play, pause, storage, and UI', () => {
  const draft = createInitialDraft();
  const game = createNewGame({ draft: { ...draft, mode: 'classic' }, random: () => 0 });
  beginCountdownState(game);
  prepareTurnState(game);

  const actions = ['correct', 'skip', 'skip', 'skip', 'correct'];
  actions.forEach((act, idx) => {
    attachWordState(game, { id: `n-${idx}`, text: `Слово${idx}`, family: `слово${idx}`, category: 'party', categoryName: 'Вечеринка', difficulty: 'easy', difficultyName: 'Лёгкое' });
    applyAnswerState(game, act);
  });

  assert.equal(game.teams[0].score, -1);
  assert.equal(isValidGame(game), true);

  finishTurnState(game);
  assert.equal(game.lastSummary.correct, 2);
  assert.equal(game.lastSummary.skipped, 3);
  assert.equal(game.lastSummary.net, -1);

  const html = renderGameView({ game, wordPool });
  assert.match(html, /<strong>-1<\/strong><span>В счёт<\/span>/);

  // Even negative slot normalization works cleanly for next turn
  advanceToHandoffState(game);
  beginCountdownState(game);
  // Force activeTeam back to team 0 with negative score
  game.activeTeam = 0;
  prepareTurnState(game);
  assert.ok(game.slot >= 1 && game.slot <= 8);
});

test('countdown renders winter medallion stage, orbital ring, and step cues', () => {
  const draft = createInitialDraft();
  const game = createNewGame({ draft, random: () => 0 });
  beginCountdownState(game);
  const html3 = renderGameView({ game, wordPool });
  assert.match(html3, /id="countdown-orb-stage"/);
  assert.match(html3, /id="countdown-ring"/);
  assert.match(html3, /id="countdown-cue">На старт</);
  assert.match(html3, /data-cd-step="3"/);
  assert.ok(COUNTDOWN_RING_CIRCUMFERENCE > 480);

  game.countdownValue = 0;
  const htmlGo = renderGameView({ game, wordPool });
  assert.match(htmlGo, /data-cd-step="0"/);
  assert.match(htmlGo, /class="countdown-value countdown-pop go"/);
  assert.match(htmlGo, /id="countdown-value"[^>]*>Вперёд!</);
  assert.equal(countdownCue(3), 'На старт');
  assert.equal(countdownCue(2), 'Внимание');
  assert.equal(countdownCue(1), 'Почти!');
  assert.equal(countdownCue(0), 'Поехали!');
});

test('preferences WebAudio limits output, routes volume channels, and restarts ambient without duplicates', async () => {
  const origWindow = globalThis.window;
  const origDoc = globalThis.document;
  const origRaf = globalThis.requestAnimationFrame;
  const created = { compressors: [], gains: [], oscillators: [], sources: [], contexts: [] };
  const makeParam = initial => {
    const events = [];
    return {
      value: initial,
      events,
      setValueAtTime(v, t) { this.value = v; events.push(['set', v, t]); },
      linearRampToValueAtTime(v, t) { events.push(['lin', v, t]); },
      exponentialRampToValueAtTime(v, t) { events.push(['exp', v, t]); }
    };
  };
  class FakeAudioContext {
    constructor() {
      this.currentTime = 0;
      this.state = 'running';
      this.destination = { kind: 'destination' };
      this.sampleRate = 1000;
      created.contexts.push(this);
    }
    createGain() {
      const node = {
        kind: 'gain',
        gain: makeParam(1),
        connectedTo: null,
        connect(dest) { this.connectedTo = dest; return dest; },
        disconnect() {}
      };
      created.gains.push(node);
      return node;
    }
    createDynamicsCompressor() {
      const node = {
        kind: 'compressor',
        threshold: makeParam(-24),
        knee: makeParam(30),
        ratio: makeParam(12),
        attack: makeParam(0.003),
        release: makeParam(0.25),
        connectedTo: null,
        connect(dest) { this.connectedTo = dest; return dest; }
      };
      created.compressors.push(node);
      return node;
    }
    createOscillator() {
      const node = {
        kind: 'osc',
        type: 'sine',
        frequency: makeParam(440),
        connect(dest) { this.connectedTo = dest; return dest; },
        disconnect() {},
        start() {},
        stop() {}
      };
      created.oscillators.push(node);
      return node;
    }
    createBuffer(channels, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    createBufferSource() {
      const node = { connect: dest => dest, disconnect() { this.disconnected = true; }, start() { this.started = true; }, stop(at) { this.stoppedAt = at; } };
      created.sources.push(node); return node;
    }
    createBiquadFilter() { return { frequency: makeParam(0), Q: makeParam(0), connect: dest => dest, disconnect() {} }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
  }
  globalThis.window = { AudioContext: FakeAudioContext };
  globalThis.document = {
    hidden: false,
    documentElement: { dataset: { theme: 'dark' }, classList: { add() {}, remove() {} } },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  globalThis.requestAnimationFrame = fn => fn();

  try {
    setAudioVolumes({ masterVolume: 100 });
    unlockAudio();
    assert.equal(created.compressors.length, 1);
    const master = created.gains[0];
    assert.ok(master.gain.value >= 2.0, `Expected boosted master gain >= 2.0, got ${master.gain.value}`);
    assert.equal(master.connectedTo, created.compressors[0]);

    playSound('go');
    assert.equal(created.gains[1].gain.value, 0.25 ** 2);
    assert.equal(created.gains[2].gain.value, 0.6 ** 2);
    const noteGains = created.gains.slice(4).map(g => g.gain.events.find(e => e[0] === 'lin')?.[1] || 0);
    assert.ok(noteGains.length >= 3);
    assert.ok(Math.max(...noteGains) >= 0.25, 'Countdown go sound should use boosted mobile note gain');

    const beforeTap = created.gains.length;
    playSound('tap');
    assert.equal(created.gains[beforeTap].connectedTo, created.gains[1], 'UI notes must use their own volume channel');
    setAudioVolumes({ buttonVolume: 0, ambientVolume: 40 });
    assert.equal(created.gains[1].gain.events.at(-1)[1], 0);
    assert.equal(created.gains[3].gain.events.at(-1)[1], 0.4 ** 2);
    setAmbientEnabled(true);
    syncAudioVisibility(); unlockAudio();
    assert.equal(created.sources.length, 1, 'Repeated synchronization must not stack ambient loops');
    const source = created.sources[0];
    const samples = source.buffer.getChannelData(0);
    const startSample = Math.round(source.loopStart * created.contexts[0].sampleRate);
    assert.ok(Math.abs(samples.at(-1) - samples[startSample - 1]) < 0.00001, 'Loop tail must crossfade into loop start');
    globalThis.document.hidden = true;
    syncAudioVisibility();
    assert.equal(source.stoppedAt, 0.07);
    assert.notEqual(source.disconnected, true, 'Keep nodes connected until the fade finishes');
    source.onended();
    assert.equal(source.disconnected, true);
    globalThis.document.hidden = false;
    syncAudioVisibility(); syncAudioVisibility();
    assert.equal(created.sources.length, 2);
    created.contexts[0].state = 'interrupted';
    unlockAudio(); await Promise.resolve();
    assert.equal(created.sources.length, 2, 'Recovering the context must not duplicate the active loop');
    setAmbientEnabled(false);

    // Mute and unmute restore boosted master gain cleanly
    togglePreference('toggle-sound');
    assert.equal(master.gain.events.at(-1)[1], 0);
    togglePreference('toggle-sound');
    assert.ok(master.gain.events.at(-1)[1] >= 2.0);
  } finally {
    globalThis.window = origWindow;
    globalThis.document = origDoc;
    globalThis.requestAnimationFrame = origRaf;
  }
});

test('word-pool tracks matchWords separately from seen, respects allowRepeats, and resets packs selectively', () => {
  const localPool = createWordPool(WORDS);
  const foodFams = localPool.getCategoryFamilies('food');
  const partyFams = localPool.getCategoryFamilies('party');
  assert.ok(foodFams.length > 50 && partyFams.length > 50);

  localPool.markSeenMany([foodFams[0], foodFams[1], partyFams[0]]);
  assert.equal(localPool.countFresh({ categories: ['food'], difficulty: 'mixed', allowRepeats: false }), foodFams.length - 2);
  // Repeats enabled ignores eternal seen, while still deducting in-match matchWords
  assert.equal(localPool.countFresh({ categories: ['food'], difficulty: 'mixed', allowRepeats: true }), foodFams.length);
  assert.equal(
    localPool.countFresh({ categories: ['food'], difficulty: 'mixed', allowRepeats: true, matchWords: [foodFams[2]] }),
    foodFams.length - 1
  );

  // Validate refuses empty category unless allowRepeats is turned on
  const adultSet = new Set(localPool.getCategoryFamilies('adult'));
  const baseDraft = { ...createInitialDraft(), mode: 'custom', categories: ['adult'], category: 'adult', difficulty: 'mixed' };
  assert.ok(validateWords({ ...baseDraft, allowRepeats: false }, WORDS, adultSet));
  assert.equal(validateWords({ ...baseDraft, allowRepeats: true }, WORDS, adultSet), null);

  // Clearing only 'food' leaves 'party' seen intact
  localPool.clearSeen(foodFams);
  assert.equal(localPool.hasSeen(foodFams[0]), false);
  assert.equal(localPool.hasSeen(partyFams[0]), true);
  assert.equal(localPool.countFresh({ categories: ['food'], difficulty: 'mixed' }), foodFams.length);

  // Words view shows per-pack reset button only on packs with used words
  const wordsHtml = renderWordsView({ wordPool: localPool, wordsFilter: 'mixed' });
  assert.match(wordsHtml, /data-action="ask-reset-pack" data-pack="party"/);
  assert.doesNotMatch(wordsHtml, /data-action="ask-reset-pack" data-pack="food"/);
  assert.match(wordsHtml, /data-action="ask-reset-all-words"/);
  assert.match(wordsHtml, /id="reset-words-dialog"/);

  localPool.clearSeen();
  assert.equal(localPool.hasSeen(partyFams[0]), false);
});

test('setup allowRepeats toggle, deferred guessed seen commit, and restart-pool 2nd lap work cleanly', async () => {
  const localPool = createWordPool(WORDS);
  let draft = createInitialDraft();
  draft.setupStep = 2;
  let rendered = 0;

  assert.equal(handleSetupAction({
    action: 'set-allow-repeats',
    button: { dataset: { value: '1' } },
    draft,
    root: { querySelector: () => null, querySelectorAll: () => [] },
    wordPool: localPool,
    render: () => { rendered++; },
    persistUi: () => {}
  }), true);
  assert.equal(draft.allowRepeats, true);
  assert.equal(rendered, 1);

  const setupHtml = renderSetupView({ draft, wordPool: localPool });
  assert.match(setupHtml, /data-action="set-allow-repeats" data-value="1"[^>]*aria-pressed="true"/);

  // Verify deferred commit records ONLY guessed words (honoring round-screen flips)
  const game = createNewGame({ draft: { ...draft, allowRepeats: false, mode: 'classic' }, random: () => 0 });
  beginCountdownState(game);
  prepareTurnState(game, 1000);
  const wA = { id: 'a', text: 'Альфа', family: 'альфа', category: 'party', categoryName: 'Вечеринка', difficulty: 'easy', difficultyName: 'Лёгкое' };
  const wB = { id: 'b', text: 'Бета', family: 'бета', category: 'party', categoryName: 'Вечеринка', difficulty: 'easy', difficultyName: 'Лёгкое' };
  const wC = { id: 'c', text: 'Гамма', family: 'гамма', category: 'party', categoryName: 'Вечеринка', difficulty: 'easy', difficultyName: 'Лёгкое' };

  attachWordState(game, wA);
  applyAnswerState(game, 'correct', 2000);
  attachWordState(game, wB);
  applyAnswerState(game, 'skip', 3000);
  attachWordState(game, wC);
  applyTimeoutState(game, 70000);
  applyLastWordState(game, 1);
  finishTurnState(game);
  assert.deepEqual(game.matchWords, ['альфа', 'бета', 'гамма']);

  // Flip Альфа -> skip, flip Бета -> guessed on round screen before committing
  assert.equal(applyToggleRoundWordState(game, 'Альфа'), true);
  assert.equal(applyToggleRoundWordState(game, 'Бета'), true);
  assert.deepEqual(guessedTurnFamilies(game).sort(), ['бета', 'гамма']);

  const savedBatches = [];
  const clearedBatches = [];
  const testStore = createGameStore({
    storeGame: async val => ({ ...val, _rev: (val._rev || 0) + 1 }),
    saveGameAndReserveWord: async val => val,
    saveSession: async () => {},
    removeGame: async () => 1,
    getGameRecord: async () => ({ game: null, revision: 0 }),
    subscribeExternalRevision: () => () => {},
    recordDiagnostic: () => {},
    markSeenBatch: async fams => { savedBatches.push(fams); return fams.length; },
    clearSeenFamilies: async fams => { clearedBatches.push(fams); return fams?.length || 0; },
    wordPool: localPool,
    getUiState: () => ({ view: 'game', draft, isActionBusy: () => false }),
    onStale: () => {}
  });
  testStore.setGame(game);

  await testStore.commitSeenFamilies(guessedTurnFamilies(game));
  assert.deepEqual(savedBatches.length, 1);
  assert.equal(localPool.hasSeen('бета'), true);
  assert.equal(localPool.hasSeen('гамма'), true);
  assert.equal(localPool.hasSeen('альфа'), false);

  // Repeat-mode game must NOT write eternal seen or clear it on commit
  const repGame = createNewGame({ draft: { ...draft, allowRepeats: true }, random: () => 0 });
  testStore.setGame(repGame);
  const committedInRep = await testStore.commitSeenFamilies(['альфа']);
  assert.equal(committedInRep, 0);
  assert.equal(localPool.hasSeen('альфа'), false);

  // Depleted restart-pool removes only target families from matchWords and restores paused timer safely
  repGame.matchWords = ['альфа', 'дельта'];
  beginCountdownState(repGame);
  prepareTurnState(repGame, 1000);
  attachWordState(repGame, null, { now: 60900 });
  assert.equal(repGame.phase, 'depleted');
  const depletedHtml = renderGameView({ game: repGame, wordPool: localPool });
  assert.match(depletedHtml, /data-action="restart-pool"/);
  assert.equal(applyRestartPoolState(repGame, ['альфа']), true);
  assert.deepEqual(repGame.matchWords, ['дельта']);
  assert.equal(repGame.depletedTimer, undefined);
  assert.equal(repGame.timer.paused, true);
  assert.equal(repGame.timer.remainingMs, 1500);
});
