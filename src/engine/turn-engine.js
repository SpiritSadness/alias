import { buildTurnSummary, targetOutcome, tieContenders } from '../../game-rules.js?v=73';
import { playStyle, turnRoles, advanceTurn, nextCycle, lastGuessers, applyScore, undoScore } from '../../play-modes.js?v=73';
import { turnWords } from '../../review.js?v=73';
import { defaultRoles, stealSpaces, stealsEnabled, needsFullCircle, cycleSize } from './game-state.js?v=73';
import { pickTurnChallenge, shouldAssignChallenge } from './party-challenges.js?v=73';

function assignUpcomingChallenge(game, random = Math.random) {
  if (!game) return;
  const active = game.teams?.[game.activeTeam];
  const upcomingSpecial = stealsEnabled(game) && Boolean(active?.stealNext);
  game.turnChallenge = !upcomingSpecial && shouldAssignChallenge(game)
    ? pickTurnChallenge(game, random)
    : null;
}

/** Enter the handoff screen for the next active turn and prepare any party challenge. */
export function advanceToHandoffState(game, random = Math.random) {
  if (!game) return false;
  game.phase = 'handoff';
  assignUpcomingChallenge(game, random);
  return true;
}

/** Remaining milliseconds on the active turn timer. */
export function timerLeft(game, now = Date.now()) {
  if (!game?.timer) return 0;
  return game.timer.paused
    ? game.timer.remainingMs
    : Math.max(0, game.timer.deadline - now);
}

/** Count round wins per team in round-scoring custom games. */
export function countRoundWins(game) {
  return game.teams.map((_, index) => (game.roundHistory || []).filter(round => round.winnerIndex === index).length);
}

/** Transition game into the 3-2-1 countdown phase. */
export function beginCountdownState(game, next = 'turn', now = Date.now()) {
  game.phase = 'countdown';
  game.countdownNext = next;
  game.countdownValue = 3;
  game.countdownEndsAt = now + 3400;
  return game;
}

/** Advance countdown state for the current timestamp. */
export function tickCountdownState(game, now = Date.now()) {
  if (game?.phase !== 'countdown') return { changed: false, completed: false, value: null };
  const value = Math.max(0, Math.ceil((game.countdownEndsAt - now - 400) / 1000));
  const changed = value !== game.countdownValue;
  if (changed) game.countdownValue = value;
  return { changed, value, completed: now >= game.countdownEndsAt };
}

/** Prepare turn state before reserving the first word. */
export function prepareTurnState(game, now = Date.now()) {
  const team = game.teams[game.activeTeam];
  delete game.countdownNext;
  delete game.countdownEndsAt;
  delete game.countdownValue;
  game.special = stealsEnabled(game) && Boolean(team.stealNext);
  team.stealNext = false;
  if (game.special) {
    game.turnChallenge = null;
  } else if (shouldAssignChallenge(game) && !game.turnChallenge) {
    game.turnChallenge = pickTurnChallenge(game);
  }
  game.slot = (((team.score % 8) + 8) % 8) + 1;
  game.turnStartScore = team.score;
  game.turnStartScores = game.teams.map(item => item.score);
  game.lastWordResult = null;
  game.turnStats = { correct: 0, skipped: 0, mistakes: 0 };
  game.specialPlayed = 0;
  game.actions = [];
  game.turnWords = [];
  game.phase = 'playing';
  const durationSec = game.mode === 'classic'
    ? 60
    : game.timerMode === 'round'
      ? game.roundSeconds
      : game.wordSeconds;
  game.timer = game.special
    ? null
    : {
        durationMs: durationSec * 1000,
        remainingMs: durationSec * 1000,
        deadline: now + durationSec * 1000,
        paused: false
      };
  return game;
}

/** Prepare sudden-death state before reserving a tiebreak word. */
export function prepareSuddenWordState(game) {
  game.decidingWords ||= [];
  const previous = game.decidingWords.at(-1);
  if (previous && previous.status !== 'guessed') previous.status = 'skipped';
  delete game.countdownNext;
  delete game.countdownEndsAt;
  delete game.countdownValue;
  return game;
}

/** Attach a newly reserved word (or handle word-bank depletion) on a candidate game copy. */
export function attachWordState(candidate, word, { sudden = false, now = Date.now() } = {}) {
  candidate.word = word;
  candidate.pendingWord = false;
  if (sudden) {
    candidate.timer = null;
    candidate.phase = word ? 'suddenWord' : 'tieEmpty';
  } else if (!word) {
    candidate.depletedTimer = candidate.timer
      ? { ...candidate.timer, remainingMs: timerLeft(candidate, now), deadline: null, paused: true }
      : null;
    candidate.phase = 'depleted';
    candidate.timer = null;
  } else {
    candidate.phase = 'playing';
    if (candidate.mode === 'custom' && candidate.timerMode === 'word' && candidate.timer) {
      candidate.timer.remainingMs = candidate.timer.durationMs;
      candidate.timer.deadline = candidate.timer.paused ? null : now + candidate.timer.durationMs;
    }
  }
  if (word) {
    candidate.matchWords ||= [];
    if (!candidate.matchWords.includes(word.family)) {
      candidate.matchWords.push(word.family);
    }
    const key = sudden ? 'decidingWords' : 'turnWords';
    candidate[key] ||= [];
    if (!candidate[key].some(entry => entry.family === word.family)) {
      candidate[key].push({ text: word.text, family: word.family, status: 'unanswered' });
    }
  }
  return candidate;
}

/** Return unique canonical families of guessed words from the current turn (plus guessed sudden-death words). */
export function guessedTurnFamilies(game) {
  const result = new Set();
  for (const item of game?.turnWords || []) {
    if (item?.status === 'guessed' && item.family) result.add(item.family);
  }
  for (const item of game?.decidingWords || []) {
    if (item?.status === 'guessed' && item.family) result.add(item.family);
  }
  return [...result];
}

/** Record a score action and sync review status / turn stats. */
export function recordScoreState(game, teamIndex, delta, type, label) {
  const review = game.turnWords?.find(word =>
    (game.word?.family && word.family === game.word.family) || word.text === game.word?.text
  );
  if (review) review.status = ['correct', 'special', 'last'].includes(type) ? 'guessed' : 'skipped';
  game.actions.push({ ...applyScore(game, teamIndex, delta, type), label, wordFamily: game.word?.family || null });
  if (type === 'correct') game.turnStats.correct++;
  if (type === 'skip') game.turnStats.skipped++;
  if (type === 'mistake') game.turnStats.mistakes++;
}

/** Apply a standard 'correct' or 'skip' answer during an active turn. */
export function applyAnswerState(game, type, now = Date.now()) {
  if (game?.phase !== 'playing' || !game.word || game.timer?.paused || game.special) {
    return { status: 'ignored' };
  }
  if (timerLeft(game, now) <= 0) {
    return { status: 'timeout' };
  }
  const delta = type === 'correct' ? 1 : game.mode === 'classic' ? -1 : -game.skipPenalty;
  recordScoreState(
    game,
    game.activeTeam,
    delta,
    type,
    type === 'correct' ? 'Угадали +1' : `Пропуск ${delta || '0'}`
  );
  return { status: 'ok', delta };
}

/** Apply an answer during a 5-word steal ('special') turn. */
export function applySpecialAnswerState(game, index) {
  if (game?.phase !== 'playing' || !game.special) {
    return { status: 'ignored', finished: false };
  }
  if (index >= 0) {
    recordScoreState(game, index, 1, 'special', `${game.teams[index].name} +1`);
  } else {
    const lastWord = game.turnWords?.at(-1);
    if (lastWord) lastWord.status = 'skipped';
    game.actions.push({
      teamIndex: game.activeTeam,
      previousScore: game.teams[game.activeTeam].score,
      previousScores: [],
      delta: 0,
      type: 'special-skip',
      word: game.word?.text || '',
      wordFamily: game.word?.family || null,
      label: 'Никто'
    });
  }
  game.specialPlayed = (game.specialPlayed || 0) + 1;
  return { status: 'ok', finished: game.specialPlayed >= 5 };
}

/** Undo the last score action cleanly without corrupting turnStats or special turn counts. */
export function applyUndoState(game) {
  if (!game?.actions?.length || game.phase !== 'playing') return null;
  const previous = game.actions.pop();
  const review = game.turnWords?.find(word =>
    (previous.wordFamily && word.family === previous.wordFamily) || word.text === previous.word
  );
  if (review) review.status = 'unanswered';
  if (previous.previousScores?.length || previous.type !== 'special-skip') {
    undoScore(game, previous);
  }
  if (previous.type === 'correct') game.turnStats.correct = Math.max(0, (game.turnStats.correct || 0) - 1);
  if (previous.type === 'skip') game.turnStats.skipped = Math.max(0, (game.turnStats.skipped || 0) - 1);
  if (previous.type === 'mistake') game.turnStats.mistakes = Math.max(0, (game.turnStats.mistakes || 0) - 1);
  if (game.special && (previous.type === 'special' || previous.type === 'special-skip')) {
    // Word remains consumed in history, but score/turn counter state stays symmetric
    game.specialPlayed = Math.max(0, (game.specialPlayed || 1) - 1);
  }
  return previous;
}

/** Transition an expired playing turn into the lastWord phase. */
export function applyTimeoutState(game, now = Date.now()) {
  if (game?.phase !== 'playing' || game.special || game.timer?.paused || timerLeft(game, now) > 0) {
    return false;
  }
  game.timer.deadline = now;
  game.timer.remainingMs = 0;
  game.phase = 'lastWord';
  return true;
}

/** Record the last-word outcome when the turn clock runs out. */
export function applyLastWordState(game, index) {
  if (game?.phase !== 'lastWord') return false;
  if (!Number.isInteger(index) || (index !== -1 && !lastGuessers(game).includes(index))) return false;
  game.lastWordResult = { word: game.word?.text || '', teamIndex: index >= 0 ? index : null };
  if (index >= 0) {
    recordScoreState(game, index, 1, 'last', `Последнее слово: ${game.teams[index].name} +1`);
  }
  return true;
}

/** Complete the active turn and advance phase, turn order, and round state. */
export function finishTurnState(game) {
  if (!game || !['playing', 'lastWord'].includes(game.phase)) return false;
  if (Array.isArray(game.turnWords)) {
    const lastText = game.lastWordResult?.word;
    game.turnWords = game.turnWords.filter(item =>
      item.status === 'guessed' || item.status === 'skipped' || (lastText && item.text === lastText)
    );
  }
  const team = game.teams[game.activeTeam];
  if (stealsEnabled(game) && !game.special) {
    if (stealSpaces(game.targetScore).some(space => team.score >= space && game.turnStartScore < space)) {
      team.stealNext = true;
    }
  }
  const roles = turnRoles(game);
  const style = playStyle(game);
  const explainerName = style === 'versus'
    ? (game.teams[roles.explainerIndex]?.name || roles.explainers)
    : style === 'pairs'
      ? roles.explainers
      : null;
  game.lastSummary = {
    ...buildTurnSummary(game),
    teamTurn: team.turns + 1,
    ...(explainerName ? { explainerName } : {}),
    eligibleLastGuessers: lastGuessers(game)
  };
  game.turnHistory ||= [];
  game.turnHistory.push(game.lastSummary);
  team.turns++;
  game.word = null;
  game.timer = null;
  game.special = false;
  game.turnChallenge = null;
  const cycleComplete = advanceTurn(game);
  const best = Math.max(...game.teams.map(t => t.score));
  const leaders = game.teams.filter(item => item.score === best);
  if (cycleComplete && game.mode === 'custom' && game.scoreMode === 'round') {
    game.roundHistory ||= [];
    game.roundHistory.push({
      scores: game.teams.map(item => item.score),
      winnerIndex: leaders.length === 1 ? game.teams.indexOf(leaders[0]) : null
    });
    if (game.roundCount && game.roundNumber >= game.roundCount) {
      const wins = countRoundWins(game);
      game.phase = wins.filter(value => value === Math.max(...wins)).length > 1 ? 'roundTie' : 'roundFinished';
    } else {
      game.phase = 'roundResult';
    }
  } else if (cycleComplete) {
    game.phase = targetOutcome(game);
  } else {
    game.phase = 'round';
  }
  game.roles = defaultRoles(game.teams[game.activeTeam]);
  return true;
}

const LEGACY_CATEGORY_MAP = {
  everyday: 'life',
  people: 'life',
  society: 'life',
  feelings: 'life',
  concepts: 'life',
  general: 'life',
  culture: 'cinema',
  science: 'tech',
  events: 'party',
  sports: 'party',
  food: 'food',
  travel: 'travel',
  nature: 'nature',
  adult: 'adult'
};

const VALID_PACK_IDS = new Set(['party', 'cinema', 'food', 'travel', 'tech', 'nature', 'life', 'magic', 'adult']);

function reconstructTurnStartScores(game, teamIdx) {
  const reconstructed = game.teams.map((team, idx) => {
    const first = game.actions.find(action => action.teamIndex === idx);
    if (first && Number.isFinite(first.previousScore)) return first.previousScore;
    if (idx === teamIdx && Number.isFinite(game.turnStartScore)) return game.turnStartScore;
    return team.score;
  });
  game.turnStartScores = reconstructed;
  return reconstructed;
}

function replayTurnSummary(game, teamIdx) {
  const penalty = game.mode === 'classic' ? -1 : -(game.skipPenalty || 0);
  const startScores = Array.isArray(game.turnStartScores) && game.turnStartScores.length === game.teams.length
    ? game.turnStartScores
    : reconstructTurnStartScores(game, teamIdx);
  game.teams.forEach((team, idx) => {
    if (Number.isFinite(startScores[idx])) team.score = startScores[idx];
  });

  let correct = 0;
  let skipped = 0;
  let mistakes = 0;
  for (const action of game.actions) {
    if (action.type === 'correct') correct++;
    else if (action.type === 'skip') skipped++;
    else if (action.type === 'mistake') mistakes++;

    const delta = action.type === 'correct'
      ? 1
      : action.type === 'skip'
        ? penalty
        : action.type === 'last'
          ? 1
          : 0;
    if (action.type === 'special-skip') continue;
    const prev = game.teams[action.teamIndex].score;
    action.previousScore = prev;
    action.previousScores = [{ teamIndex: action.teamIndex, score: prev }];
    game.teams[action.teamIndex].score = prev + delta;
    action.delta = delta;
  }

  game.turnStats = { correct, skipped, mistakes };

  const team = game.teams[teamIdx];
  if (stealsEnabled(game) && team) {
    team.stealNext = stealSpaces(game.targetScore).some(
      space => team.score >= space && (game.turnStartScore ?? 0) < space
    );
  }

  const prevMeta = game.lastSummary ? {
    ...(game.lastSummary.teamTurn != null ? { teamTurn: game.lastSummary.teamTurn } : {}),
    ...(game.lastSummary.explainerName ? { explainerName: game.lastSummary.explainerName } : {}),
    ...(Array.isArray(game.lastSummary.eligibleLastGuessers) ? { eligibleLastGuessers: game.lastSummary.eligibleLastGuessers } : {})
  } : {};
  const rebuilt = { ...buildTurnSummary(game, teamIdx), ...prevMeta };
  game.lastSummary = rebuilt;
  if (Array.isArray(game.turnHistory) && game.turnHistory.length) {
    game.turnHistory[game.turnHistory.length - 1] = rebuilt;
  }
  return true;
}

/**
 * Allow players on the post-turn summary screen to flip a disputed regular word between guessed and skipped,
 * deterministically replaying turn actions from turnStartScores so net scores stay exact.
 */
export function applyToggleRoundWordState(game, wordText) {
  if (game?.phase !== 'round' || !game.lastSummary || game.lastSummary.special) return false;
  if (!Array.isArray(game.actions) || game.lastSummary.lastWord?.word === wordText) return false;

  const targetAction = [...game.actions].reverse().find(
    action => action.word === wordText && ['correct', 'skip'].includes(action.type)
  );
  if (!targetAction) return false;

  const nextType = targetAction.type === 'correct' ? 'skip' : 'correct';
  targetAction.type = nextType;
  const penalty = game.mode === 'classic' ? -1 : -(game.skipPenalty || 0);
  targetAction.label = nextType === 'correct' ? 'Угадали +1' : `Пропуск ${penalty || '0'}`;

  const status = nextType === 'correct' ? 'guessed' : 'skipped';
  for (const item of game.turnWords || []) {
    if (item.text === wordText) item.status = status;
  }

  return replayTurnSummary(game, game.lastSummary.teamIndex);
}

/** Update which team (or nobody: -1) was credited with the Last Word on the post-turn summary. */
export function applyUpdateLastWordRoundState(game, nextTeamIndex) {
  if (game?.phase !== 'round' || !game.lastSummary || game.lastSummary.special) return false;
  const lastWordText = game.lastSummary.lastWord?.word;
  if (!lastWordText || !Array.isArray(game.actions)) return false;
  if (!Number.isInteger(nextTeamIndex) || nextTeamIndex < -1 || nextTeamIndex >= game.teams.length) return false;
  const eligible = game.lastSummary.eligibleLastGuessers;
  if (nextTeamIndex >= 0 && Array.isArray(eligible) && !eligible.includes(nextTeamIndex)) return false;

  const existing = game.actions.find(action => action.type === 'last');
  const family = existing?.wordFamily || game.turnWords?.find(w => w.text === lastWordText)?.family || null;
  game.actions = game.actions.filter(action => action.type !== 'last');

  game.lastWordResult = { word: lastWordText, teamIndex: nextTeamIndex >= 0 ? nextTeamIndex : null };
  if (nextTeamIndex >= 0) {
    game.actions.push({
      teamIndex: nextTeamIndex,
      previousScore: game.teams[nextTeamIndex].score,
      previousScores: [{ teamIndex: nextTeamIndex, score: game.teams[nextTeamIndex].score }],
      delta: 1,
      type: 'last',
      word: lastWordText,
      wordFamily: family,
      label: `Последнее слово: ${game.teams[nextTeamIndex].name} +1`
    });
  }

  const nextStatus = nextTeamIndex >= 0 ? 'guessed' : 'unanswered';
  for (const item of game.turnWords || []) {
    if (item.text === lastWordText) item.status = nextStatus;
  }

  return replayTurnSummary(game, game.lastSummary.teamIndex);
}

export function applyPauseTimerState(game, now = Date.now()) {
  if (!game?.timer || game.timer.paused) return false;
  game.timer.remainingMs = timerLeft(game, now);
  game.timer.paused = true;
  game.timer.deadline = null;
  return true;
}

export function applyResumeTimerState(game, now = Date.now()) {
  if (!game?.timer || !game.timer.paused) return false;
  game.timer.deadline = now + game.timer.remainingMs;
  game.timer.paused = false;
  return true;
}

export function applyStopDepletedState(game) {
  if (!['empty', 'depleted'].includes(game?.phase)) return false;
  const team = game.teams[game.activeTeam];
  const roles = turnRoles(game);
  const style = playStyle(game);
  const explainerName = style === 'versus'
    ? (game.teams[roles.explainerIndex]?.name || roles.explainers)
    : style === 'pairs'
      ? roles.explainers
      : null;
  game.lastSummary = {
    ...buildTurnSummary(game),
    teamTurn: (team?.turns || 0) + 1,
    ...(explainerName ? { explainerName } : {}),
    eligibleLastGuessers: lastGuessers(game)
  };
  game.turnHistory ||= [];
  game.turnHistory.push(game.lastSummary);
  game.phase = 'stopped';
  game.word = null;
  game.timer = null;
  game.turnChallenge = null;
  game.incompleteRound = true;
  return true;
}

function restoreDepletedTimer(game) {
  game.timer = game.depletedTimer || null;
  delete game.depletedTimer;
  if (game.timer) {
    game.timer.remainingMs = Math.max(1500, Number(game.timer.remainingMs) || 0);
    game.timer.paused = true;
    game.timer.deadline = null;
  }
}

export function applyExpandPoolState(game) {
  if (!['empty', 'depleted'].includes(game?.phase)) return false;
  game.categories = [];
  game.category = 'all';
  game.difficulty = 'mixed';
  restoreDepletedTimer(game);
  return true;
}

/** Clear exhausted words from matchWords so players can continue cleanly on a second lap. */
export function applyRestartPoolState(game, resetFamilies = null) {
  if (!['empty', 'depleted', 'tieEmpty'].includes(game?.phase)) return false;
  if (Array.isArray(resetFamilies)) {
    const resetSet = new Set(resetFamilies);
    game.matchWords = (game.matchWords || []).filter(family => !resetSet.has(family));
  } else {
    game.matchWords = [];
  }
  if (game.phase !== 'tieEmpty') restoreDepletedTimer(game);
  return true;
}

export function applyStartTiebreakState(game) {
  if (!['roundTie', 'gameTie'].includes(game?.phase)) return { status: 'ignored' };
  if (needsFullCircle(game)) {
    return { status: 'full-circle', action: game.phase === 'roundTie' ? 'new-round' : 'extra-target' };
  }
  game.suddenContenders = tieContenders(game);
  if (playStyle(game) === 'pairs') {
    game.suddenHost = game.teams.findIndex((_, index) => !game.suddenContenders.includes(index));
  }
  game.phase = 'suddenHandoff';
  return { status: 'ok' };
}

export function applySuddenAnswerState(game, index) {
  if (game?.phase !== 'suddenWord' || !game.suddenContenders?.includes(index)) return false;
  const lastWord = game.decidingWords?.at(-1);
  if (lastWord) lastWord.status = 'guessed';
  game.tiebreak = { winnerIndex: index, word: game.word.text };
  const roundMode = game.mode === 'custom' && game.scoreMode === 'round';
  if (!roundMode) game.teams[index].score++;
  game.word = null;
  game.phase = roundMode ? 'roundFinished' : 'finished';
  return true;
}

export function applyExtraTargetState(game) {
  if (game?.phase !== 'gameTie') return false;
  game.extraCycles = (game.extraCycles || 0) + 1;
  nextCycle(game);
  game.roles = defaultRoles(game.teams[game.activeTeam]);
  advanceToHandoffState(game);
  return true;
}

export function applyNewRoundState(game, freshPoolCount) {
  if (!['roundResult', 'roundTie'].includes(game?.phase)) return false;
  if (game.phase === 'roundTie' && freshPoolCount < cycleSize(game)) return false;
  game.roundNumber = (game.roundNumber || 1) + 1;
  game.teams.forEach(team => { team.score = 0; });
  nextCycle(game);
  game.roles = defaultRoles(game.teams[game.activeTeam]);
  game.lastSummary = null;
  advanceToHandoffState(game);
  return true;
}

export function applyFinishDrawState(game) {
  if (!['roundTie', 'gameTie', 'tieEmpty'].includes(game?.phase)) return false;
  game.phase = game.mode === 'custom' && game.scoreMode === 'round' ? 'roundFinished' : 'drawFinished';
  game.drawAccepted = true;
  return true;
}

/**
 * Normalize legacy game records on startup and report whether anything changed,
 * avoiding unnecessary IndexedDB revision increments on unchanged reads.
 */
export function migrateGameOnLoad(game) {
  if (!game) return { game: null, changed: false };
  let changed = false;
  if (['playing', 'lastWord'].includes(game.phase) && !game.turnWords) {
    game.turnWords = turnWords(game);
    changed = true;
  }
  if (!game.tieMode) {
    game.tieMode = game.mode === 'classic' ? 'sudden' : 'round';
    changed = true;
  }
  if (game.lastSummary && !game.lastSummary.allocations && ['round', 'roundResult', 'roundTie', 'roundFinished', 'finished'].includes(game.phase)) {
    const teamIndex = Math.max(0, game.teams.findIndex(team => team.name === game.lastSummary.teamName));
    game.lastSummary = buildTurnSummary({ ...game, special: game.lastSummary.special }, teamIndex);
    game.turnHistory ||= [game.lastSummary];
    changed = true;
  }
  if (game.mode === 'classic' && !game.classicCategoryEnabled) {
    game.category = 'all';
    game.classicCategoryEnabled = true;
    changed = true;
  }
  if (game.roundStartTeam == null) {
    game.roundStartTeam = 0;
    changed = true;
  }
  if (game.mode === 'custom' && game.scoreMode === 'round' && game.phase === 'roundFinished' && !game.drawAccepted && !game.tiebreak) {
    const wins = countRoundWins(game);
    if (wins.filter(value => value === Math.max(...wins)).length > 1) {
      game.phase = 'roundTie';
      changed = true;
    }
  }
  if (game.teams.some(team => team.explainerStart == null)) {
    game.teams.forEach(team => {
      if (team.explainerStart == null) team.explainerStart = 0;
    });
    if (['handoff', 'round', 'roundResult'].includes(game.phase)) {
      game.roles = defaultRoles(game.teams[game.activeTeam]);
    }
    changed = true;
  }
  if (game.phase === 'empty') {
    game.phase = 'depleted';
    changed = true;
  }
  if (Array.isArray(game.categories) && game.categories.length) {
    const mapped = [...new Set(
      game.categories
        .map(id => LEGACY_CATEGORY_MAP[id] || id)
        .filter(id => VALID_PACK_IDS.has(id))
    )];
    if (mapped.length !== game.categories.length || mapped.some((id, idx) => id !== game.categories[idx])) {
      game.categories = mapped;
      game.category = mapped.length === 1 ? mapped[0] : 'all';
      changed = true;
    }
  } else if (game.category && game.category !== 'all') {
    const mappedCat = LEGACY_CATEGORY_MAP[game.category] || game.category;
    const validCat = VALID_PACK_IDS.has(mappedCat) ? mappedCat : 'all';
    if (validCat !== game.category) {
      game.category = validCat;
      game.categories = validCat === 'all' ? [] : [validCat];
      changed = true;
    }
  }
  if (game.phase === 'round' && Array.isArray(game.actions) && !Array.isArray(game.turnStartScores)) {
    reconstructTurnStartScores(game, game.lastSummary?.teamIndex ?? game.activeTeam);
    changed = true;
  }
  if (['suddenHandoff', 'suddenWord'].includes(game.phase) && needsFullCircle(game)) {
    game.phase = game.mode === 'custom' && game.scoreMode === 'round' ? 'roundTie' : 'gameTie';
    game.word = null;
    changed = true;
  }
  if (!Array.isArray(game.matchWords)) {
    const backfilled = new Set();
    for (const item of game.turnWords || []) if (item?.family) backfilled.add(item.family);
    for (const item of game.decidingWords || []) if (item?.family) backfilled.add(item.family);
    if (game.word?.family) backfilled.add(game.word.family);
    game.matchWords = [...backfilled];
    changed = true;
  }
  return { game, changed };
}
