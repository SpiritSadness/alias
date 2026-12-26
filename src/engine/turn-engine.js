import { buildTurnSummary, targetOutcome, tieContenders } from '../../game-rules.js?v=101';
import { playStyle, turnRoles, advanceTurn, nextCycle, lastGuessers, applyScore, undoScore } from '../../play-modes.js?v=82';
import { turnWords, sameWordOccurrence } from '../../review.js?v=101';
import { defaultRoles, stealSpaces, stealsEnabled, needsFullCircle, cycleSize } from './game-state.js?v=101';
import { pickTurnChallenge, shouldAssignChallenge } from './party-challenges.js?v=82';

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
  delete candidate.wordOccurrenceId;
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
    // A seen-family identifies content, not a played occurrence. The turn
    // ordinal and append-only position remain stable over saves and restarts.
    const occurrenceId=sudden?`s:${candidate[key].length}`:`t:${candidate.turnHistory?.length||0}:${candidate[key].length}`;
    candidate.wordOccurrenceId=occurrenceId;
    candidate[key].push({ text:word.text,family:word.family,status:'unanswered',occurrenceId });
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
  const review = game.turnWords?.findLast(word => sameWordOccurrence(word,{text:game.word?.text,occurrenceId:game.wordOccurrenceId}));
  if (review) review.status = ['correct', 'special', 'last'].includes(type) ? 'guessed' : 'skipped';
  game.actions.push({ ...applyScore(game, teamIndex, delta, type), label, wordFamily: game.word?.family || null, ...(game.wordOccurrenceId?{occurrenceId:game.wordOccurrenceId}:{}) });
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
      ...(game.wordOccurrenceId?{occurrenceId:game.wordOccurrenceId}:{}),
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
  const review = game.turnWords?.findLast(word => sameWordOccurrence(word,previous));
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
  game.lastWordResult = { word: game.word?.text || '', teamIndex: index >= 0 ? index : null, ...(game.wordOccurrenceId?{occurrenceId:game.wordOccurrenceId}:{}) };
  if (index >= 0) {
    recordScoreState(game, index, 1, 'last', `Последнее слово: ${game.teams[index].name} +1`);
  }
  return true;
}

/** Complete the active turn and advance phase, turn order, and round state. */
export function finishTurnState(game) {
  if (!game || !['playing', 'lastWord'].includes(game.phase)) return false;
  if (Array.isArray(game.turnWords)) {
    const last = game.lastWordResult;
    game.turnWords = game.turnWords.filter(item =>
      item.status === 'guessed' || item.status === 'skipped' || (last?.word && sameWordOccurrence(item,last))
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
    action.delta = game.teams[action.teamIndex].score - prev;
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

// A completed round remains amendable until the next round starts. Point-mode
// endings are amendable only for the last turn: older turns may have already
// triggered steals, so replaying them would retroactively change who played.
const isRoundScoring = game => game?.mode === 'custom' && game.scoreMode === 'round';
// Legacy saves may contain the textual form of the two supported settings.
// Reject other values on the completed review path rather than guessing a
// penalty (or performing string concatenation) against already played scores.
function reviewSkipPenalty(game) {
  if (game?.mode === 'classic') return 1;
  const value=game?.skipPenalty;
  return value===0 || value==='0' ? 0 : value===1 || value==='1' ? 1 : null;
}
function atTargetCycleBoundary(game) {
  return !isRoundScoring(game) && (game.turnHistory?.length || 0) >= cycleSize(game) &&
    (playStyle(game) === 'pairs' ? game.pairIndex === 0 : game.activeTeam === game.roundStartTeam);
}

function settleOutcomeAfterEdit(game) {
  if (isRoundScoring(game) && ['roundResult', 'roundTie', 'roundFinished'].includes(game.phase)) {
    const scores = game.teams.map(team => team.score);
    const best = Math.max(...scores);
    const leaders = scores.flatMap((score, index) => score === best ? [index] : []);
    // Replace the existing result, never append a second win for this round.
    game.roundHistory[game.roundHistory.length - 1] = {
      ...game.roundHistory.at(-1), scores, winnerIndex: leaders.length === 1 ? leaders[0] : null
    };
    if (game.roundNumber >= game.roundCount) {
      const wins = countRoundWins(game);
      game.phase = wins.filter(value => value === Math.max(...wins)).length > 1 ? 'roundTie' : 'roundFinished';
    }
  } else if (atTargetCycleBoundary(game) && ['round', 'finished', 'gameTie'].includes(game.phase)) {
    game.phase = targetOutcome(game);
  }
}

function sameScores(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
    a.every((value, i) => Number.isSafeInteger(value) && value === b[i]);
}

function regularWords(turn) {
  return (turn?.words || []).map((word, wordIndex) => ({word, wordIndex}))
    .filter(({word}) => word?.text && !sameWordOccurrence(word,turn.lastWord) &&
      ['guessed', 'skipped'].includes(word.status));
}

function validReviewTurn(game, turn) {
  if (!turn || turn.special || !Number.isInteger(turn.teamIndex) || !game.teams[turn.teamIndex] ||
      !Array.isArray(turn.words) || !Array.isArray(turn.allocations) ||
      turn.allocations.length !== game.teams.length ||
      !turn.allocations.every((item,i)=>item?.teamIndex===i && Number.isSafeInteger(item.delta))) return false;
  // Identified repeated words are independent. Legacy duplicate rows with
  // no identity still fail closed rather than editing an ambiguous score.
  if (!turn.words.every(word=>word && typeof word.text==='string' && word.text.trim() &&
        (!word.occurrenceId || typeof word.occurrenceId==='string') && ['guessed','skipped','unanswered'].includes(word.status)) ||
      new Set(turn.words.map(word=>word.occurrenceId?`id:${word.occurrenceId}`:`legacy:${word.text}`)).size!==turn.words.length) return false;
  const last = turn.lastWord;
  if (turn.words.some(word=>word.status==='unanswered' && !sameWordOccurrence(word,last))) return false;
  if (last && (last.recipients?.length > 1 || (last.teamIndex != null && !game.teams[last.teamIndex]) ||
      turn.words.filter(word=>sameWordOccurrence(word,last) && word.status===(last.teamIndex==null?'unanswered':'guessed')).length!==1)) return false;
  const ordinary = regularWords(turn);
  const guessed = ordinary.filter(({word})=>word.status==='guessed').length;
  const skipped = ordinary.length-guessed;
  const ownLast = Number(last?.teamIndex === turn.teamIndex);
  const penalty = reviewSkipPenalty(game);
  if (penalty===null) return false;
  return turn.correct === guessed+ownLast && turn.skipped === skipped &&
    turn.net === guessed-penalty*skipped+ownLast &&
    turn.allocations.every((item,index)=>item.delta ===
      (index===turn.teamIndex ? guessed-penalty*skipped : 0) + Number(last?.teamIndex===index));
}

function latestActionsAgree(game, turn) {
  if (!validReviewTurn(game, turn) || !game.lastSummary || !Array.isArray(game.actions) ||
      !game.actions.every(action=>action && typeof action==='object') ||
      !Array.isArray(game.turnWords) || !sameScores(game.turnStartScores,
        game.teams.map((team,index)=>team.score-turn.allocations[index].delta))) return false;
  if (game.lastSummary.teamIndex !== turn.teamIndex ||
      JSON.stringify(game.lastSummary.words) !== JSON.stringify(turn.words) ||
      JSON.stringify(game.turnWords) !== JSON.stringify(turn.words)) return false;
  const regular = game.actions.filter(a=>['correct','skip'].includes(a.type));
  const words = regularWords(turn);
  if (regular.length !== words.length || game.actions.some(a=> !['correct','skip','last'].includes(a.type))) return false;
  if (!words.every(({word})=>regular.filter(a=>sameWordOccurrence(word,a) && a.teamIndex===turn.teamIndex &&
      a.type===(word.status==='guessed'?'correct':'skip')).length===1) ||
      game.actions.filter(a=>a.type==='last').length!==Number(turn.lastWord?.teamIndex!=null) ||
      game.actions.some(a=>a.type==='last'&&(!sameWordOccurrence({text:turn.lastWord?.word,occurrenceId:turn.lastWord?.occurrenceId},a)||a.teamIndex!==turn.lastWord?.teamIndex))) return false;
  const expected=[...game.turnStartScores];
  const penalty=reviewSkipPenalty(game);
  if (penalty===null) return false;
  for(const action of game.actions){
    const index=action.teamIndex, previous=action.previousScores;
    const delta=action.type==='skip'?-penalty:1;
    if(!game.teams[index] || action.delta!==delta || action.previousScore!==expected[index] ||
        !Array.isArray(previous) || previous.length!==1 || previous[0]?.teamIndex!==index || previous[0].score!==expected[index]) return false;
    expected[index]+=delta;
  }
  return sameScores(expected,game.teams.map(team=>team.score));
}

/** Exact per-occurrence review identities; never use the globally deduplicated
 * dictionary list to identify a score edit. Legacy/incomplete records remain
 * readable rather than risking a misattributed score. */
export function completedReviewTurns(game) {
  if (!game || !Array.isArray(game.teams) || game.teams.length<2 || reviewSkipPenalty(game)===null || game.tiebreak || game.drawAccepted || game.decidingWords?.length) return [];
  const history=game.turnHistory;
  if (!Array.isArray(history) || !history.length) return [];
  const last=history.at(-1);
  if (!latestActionsAgree(game,last)) return [];
  if (!isRoundScoring(game)) {
    return ['finished','gameTie'].includes(game.phase) && atTargetCycleBoundary(game)
      ? [{turn:last,turnIndex:history.length-1}] : [];
  }
  if (!['roundResult','roundTie','roundFinished'].includes(game.phase) ||
      game.roundHistory?.length!==game.roundNumber ||
      !sameScores(game.roundHistory.at(-1)?.scores,game.teams.map(t=>t.score))) return [];
  const turns=history.flatMap((turn,turnIndex)=>turn?.roundNumber===game.roundNumber ? [{turn,turnIndex}] : []);
  if (turns.length!==cycleSize(game) || turns.some(({turn})=>!validReviewTurn(game,turn))) return [];
  const sums=game.teams.map((_,index)=>turns.reduce((sum,{turn})=>sum+turn.allocations[index].delta,0));
  return sameScores(sums,game.teams.map(t=>t.score)) ? turns : [];
}

// Shift the most recent turn's replay baseline for a correction to an earlier
// turn. The current actions and lastSummary still describe only that last turn.
function rebaseLatestTurn(game, deltas) {
  game.turnStartScores=game.turnStartScores.map((score,index)=>score+deltas[index]);
  if (Number.isFinite(game.turnStartScore)) game.turnStartScore+=deltas[game.lastSummary.teamIndex];
  for (const action of game.actions) {
    if (Number.isFinite(action.previousScore)) action.previousScore+=deltas[action.teamIndex];
    for (const previous of action.previousScores || []) previous.score+=deltas[previous.teamIndex];
  }
}

function reviewIdentity(game, request) {
  if (!request || request.gameId!==game?.gameId || request.roundNumber!==game.roundNumber ||
      !Number.isInteger(request.turnIndex)) return null;
  return completedReviewTurns(game).find(item=>item.turnIndex===request.turnIndex) || null;
}

/** Set, not flip: a queued duplicate click carrying the same visible intent
 * cannot invert the result a second time. No card is drawn or replayed. */
export function applyCompletedWordState(game, request) {
  const item=reviewIdentity(game,request);
  if (!item || !['guessed','skipped'].includes(request.status) || !Number.isInteger(request.wordIndex)) return false;
  const match=regularWords(item.turn).find(({word,wordIndex})=>wordIndex===request.wordIndex && word.text===request.text && (!request.occurrenceId || word.occurrenceId===request.occurrenceId));
  if (!match || match.word.status===request.status) return false;
  const next=structuredClone(game);
  const turn=next.turnHistory[item.turnIndex];
  if (item.turnIndex===next.turnHistory.length-1) {
    // Reuse the proven latest-turn replay path; its normal screen guard is
    // satisfied only on the private candidate, then the outcome is restored.
    const phase=next.phase;
    next.phase='round';
    if (!applyToggleRoundWordState(next,match.word.text,{settle:false,occurrenceId:match.word.occurrenceId})) return false;
    next.phase=phase;
  } else {
    const delta=(request.status==='guessed'?1:-1)*(1+reviewSkipPenalty(next));
    const direction=request.status==='guessed'?1:-1;
    const deltas=next.teams.map((_,index)=>index===turn.teamIndex?delta:0);
    turn.words[request.wordIndex].status=request.status;
    turn.correct+=direction;
    turn.skipped-=direction;
    turn.net+=delta;
    turn.allocations[turn.teamIndex].delta+=delta;
    next.teams[turn.teamIndex].score+=delta;
    rebaseLatestTurn(next,deltas);
  }
  settleOutcomeAfterEdit(next);
  Object.assign(game,next);
  return true;
}

/** Reassign a reviewed last-word award only to an originally eligible team;
 * unlike a regular skip, nobody guessing the last word has no penalty. */
export function applyCompletedLastWordState(game, request) {
  const item=reviewIdentity(game,request), turn=item?.turn;
  const index=request?.teamIndex;
  if (!turn?.lastWord?.word || turn.lastWord.word!==request.text || (request.occurrenceId && turn.lastWord.occurrenceId!==request.occurrenceId) ||
      !Number.isInteger(index) || index < -1 || index>=game.teams.length ||
      !Array.isArray(turn.eligibleLastGuessers) ||
      (index>=0 && !turn.eligibleLastGuessers.includes(index)) ||
      (turn.lastWord.teamIndex??-1)===index) return false;
  const next=structuredClone(game);
  const summary=next.turnHistory[item.turnIndex];
  if (item.turnIndex===next.turnHistory.length-1) {
    const phase=next.phase;
    next.phase='round';
    if (!applyUpdateLastWordRoundState(next,index,{settle:false})) return false;
    next.phase=phase;
  } else {
    const before=summary.lastWord.teamIndex;
    const deltas=next.teams.map((_,i)=>Number(i===index)-Number(i===before));
    summary.lastWord={word:summary.lastWord.word,...(summary.lastWord.occurrenceId?{occurrenceId:summary.lastWord.occurrenceId}:{}),teamIndex:index<0?null:index,teamName:next.teams[index]?.name||null};
    summary.correct+=deltas[summary.teamIndex];
    summary.net+=deltas[summary.teamIndex];
    summary.words.forEach(word=>{if(sameWordOccurrence(word,summary.lastWord))word.status=index<0?'unanswered':'guessed';});
    next.teams.forEach((team,i)=>{team.score+=deltas[i];summary.allocations[i].delta+=deltas[i];});
    rebaseLatestTurn(next,deltas);
  }
  settleOutcomeAfterEdit(next);
  Object.assign(game,next);
  return true;
}

/**
 * Allow players on the post-turn summary screen to flip a disputed regular word between guessed and skipped,
 * deterministically replaying turn actions from turnStartScores so net scores stay exact.
 */
export function applyToggleRoundWordState(game, wordText, {settle=true,occurrenceId,expectedStatus} = {}) {
  if (game?.phase !== 'round' || !game.lastSummary || game.lastSummary.special || !Array.isArray(game.actions)) return false;
  const matches=(game.turnWords||[]).filter(word=>word.text===wordText && (!occurrenceId || word.occurrenceId===occurrenceId) && !sameWordOccurrence(word,game.lastSummary.lastWord) && ['guessed','skipped'].includes(word.status));
  // A text-only legacy click is safe only when it identifies a single row.
  if(matches.length!==1 || (expectedStatus && matches[0].status!==expectedStatus))return false;
  const row=matches[0];
  const actions=game.actions.filter(action=>sameWordOccurrence(row,action) && ['correct','skip'].includes(action.type));
  if(actions.length!==1)return false;
  const targetAction=actions[0];
  if(targetAction.teamIndex!==game.lastSummary.teamIndex || row.status!==(targetAction.type==='correct'?'guessed':'skipped'))return false;

  const nextType = targetAction.type === 'correct' ? 'skip' : 'correct';
  targetAction.type = nextType;
  const penalty = game.mode === 'classic' ? -1 : -(game.skipPenalty || 0);
  targetAction.label = nextType === 'correct' ? 'Угадали +1' : `Пропуск ${penalty || '0'}`;

  const status = nextType === 'correct' ? 'guessed' : 'skipped';
  row.status=status;

  replayTurnSummary(game, game.lastSummary.teamIndex);
  if (settle) settleOutcomeAfterEdit(game);
  return true;
}

/** Update which team (or nobody: -1) was credited with the Last Word on the post-turn summary. */
export function applyUpdateLastWordRoundState(game, nextTeamIndex, {settle=true} = {}) {
  if (game?.phase !== 'round' || !game.lastSummary || game.lastSummary.special) return false;
  const lastWordText = game.lastSummary.lastWord?.word;
  if (!lastWordText || !Array.isArray(game.actions)) return false;
  if (!Number.isInteger(nextTeamIndex) || nextTeamIndex < -1 || nextTeamIndex >= game.teams.length) return false;
  const eligible = game.lastSummary.eligibleLastGuessers;
  if (nextTeamIndex >= 0 && Array.isArray(eligible) && !eligible.includes(nextTeamIndex)) return false;

  const last=game.lastSummary.lastWord;
  const matches=(game.turnWords||[]).filter(w=>sameWordOccurrence(w,last));
  if(matches.length!==1)return false;
  const lastActions=game.actions.filter(action=>action.type==='last');
  if(lastActions.length>1 || (lastActions.length===1 && !sameWordOccurrence(matches[0],lastActions[0])))return false;
  const existing=lastActions[0];
  const family = existing?.wordFamily || matches[0].family || null;
  game.actions = game.actions.filter(action => action.type !== 'last');

  game.lastWordResult = { word: lastWordText, teamIndex: nextTeamIndex >= 0 ? nextTeamIndex : null, ...(last.occurrenceId?{occurrenceId:last.occurrenceId}:{}) };
  if (nextTeamIndex >= 0) {
    game.actions.push({
      teamIndex: nextTeamIndex,
      previousScore: game.teams[nextTeamIndex].score,
      previousScores: [{ teamIndex: nextTeamIndex, score: game.teams[nextTeamIndex].score }],
      delta: 1,
      type: 'last',
      word: lastWordText,
      wordFamily: family,
      ...(last.occurrenceId?{occurrenceId:last.occurrenceId}:{}),
      label: `Последнее слово: ${game.teams[nextTeamIndex].name} +1`
    });
  }

  const nextStatus = nextTeamIndex >= 0 ? 'guessed' : 'unanswered';
  matches[0].status=nextStatus;

  replayTurnSummary(game, game.lastSummary.teamIndex);
  if (settle) settleOutcomeAfterEdit(game);
  return true;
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
  if (game.mode==='custom' && typeof game.skipPenalty==='string' && reviewSkipPenalty(game)!==null) {
    // Canonicalize only known settings. The score/action/history snapshots
    // are untouched; unrecognized legacy values remain available read-only.
    game.skipPenalty=reviewSkipPenalty(game);
    changed=true;
  }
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
