import { teamColor, tieContenders } from '../../game-rules.js?v=101';
import { playStyle } from '../../play-modes.js?v=82';
import { countRoundWins } from './turn-engine.js?v=101';

function isBetterTurn(candidate, current) {
  if (!candidate || candidate.special) return false;
  if (!Number.isFinite(candidate.net)) return false;
  if (!current) return true;
  const net = candidate.net || 0;
  const curNet = current?.net || 0;
  if (net !== curNet) return net > curNet;
  if (!current) return false;
  return (candidate.correct || 0) > (current.correct || 0);
}

/** Build a compact, self-contained summary of a completed game for persistent match history. */
export function summarizeCompletedMatch(game, finishedAt = new Date().toISOString()) {
  if (!game || !game.gameId || !Array.isArray(game.teams) || !game.teams.length) return null;

  const isRoundScoring = game.mode === 'custom' && game.scoreMode === 'round';
  const stoppedEarly = game.phase === 'stopped';
  const wins = isRoundScoring ? countRoundWins(game) : null;
  const contenders = tieContenders(game);
  const draw = !stoppedEarly && (game.phase === 'drawFinished' || game.drawAccepted || (contenders.length > 1 && game.tiebreak == null));
  const winnerIndex = stoppedEarly || draw
    ? null
    : game.tiebreak?.winnerIndex ?? (wins ? wins.indexOf(Math.max(...wins)) : contenders[0]);
  const winnerName = winnerIndex != null ? game.teams[winnerIndex]?.name || null : null;

  const turnHistory = Array.isArray(game.turnHistory) ? game.turnHistory : [];
  let bestTurn = null;
  let totalGuessed = 0;
  let totalWords = 0;
  for (const turn of turnHistory) {
    const stolenLast = !turn.special && turn.lastWord?.teamIndex != null && turn.lastWord.teamIndex !== turn.teamIndex ? 1 : 0;
    totalGuessed += (turn.correct || 0) + stolenLast;
    totalWords += Array.isArray(turn.words) ? turn.words.length : (turn.correct || 0) + (turn.skipped || 0) + stolenLast;
    if (isBetterTurn(turn, bestTurn)) {
      bestTurn = { teamName: turn.teamName, net: turn.net, correct: turn.correct || 0 };
    }
  }

  const deciding=(game.decidingWords||[]).filter(word=>word?.text && ['guessed','skipped'].includes(word.status));
  totalGuessed+=deciding.filter(word=>word.status==='guessed').length;
  totalWords+=deciding.length;
  // Older saves recorded the deciding winner but did not retain the list.
  if(!deciding.length && game.tiebreak?.word){totalGuessed++;totalWords++;}

  const createdMs = Date.parse(game.createdAt);
  const finishedMs = Date.parse(finishedAt);
  const durationMs = Number.isFinite(createdMs) && Number.isFinite(finishedMs) && finishedMs >= createdMs
    ? finishedMs - createdMs
    : null;
  const hasCompletedRounds = Boolean(wins && (!stoppedEarly || (game.roundHistory || []).length > 0));

  return {
    gameId: game.gameId,
    finishedAt,
    phase: game.phase,
    stoppedEarly,
    isDraw: Boolean(draw),
    mode: game.mode === 'custom' ? 'custom' : 'classic',
    playStyle: playStyle(game),
    scoreMode: isRoundScoring ? 'round' : 'target',
    goalValue: isRoundScoring ? game.roundCount : game.targetScore,
    winnerIndex,
    winnerName,
    bestTurn,
    totalGuessed,
    totalWords,
    turnCount: turnHistory.length,
    durationMs,
    teams: game.teams.map((team, idx) => ({
      name: team.name,
      color: teamColor(team, idx),
      players: Array.isArray(team.players) ? [...team.players] : [],
      score: hasCompletedRounds ? wins[idx] : (team.score ?? 0),
      points: team.score ?? 0,
      turns: team.turns ?? 0
    }))
  };
}

/** Insert or replace a match summary deduplicating strictly by gameId, newest first. */
export function upsertMatchRecord(history, entry, maxEntries = 100) {
  if (!entry?.gameId) return Array.isArray(history) ? history : [];
  const base = Array.isArray(history) ? history.filter(item => item && item.gameId !== entry.gameId) : [];
  return [entry, ...base].slice(0, maxEntries);
}

/** Remove a single recorded match cleanly by gameId. */
export function removeMatchRecord(history, gameId) {
  if (!Array.isArray(history)) return [];
  return history.filter(item => item && item.gameId !== gameId);
}

/** Aggregate lifetime statistics and top winners across saved completed matches. */
export function computeLibraryStats(history) {
  const matches = Array.isArray(history) ? history : [];
  const completed = matches.filter(m => !m.stoppedEarly);
  let totalGuessed = 0;
  let totalWords = 0;
  let draws = 0;
  let bestTurn = null;
  const winCounts = new Map();

  for (const match of matches) {
    totalGuessed += match.totalGuessed || 0;
    totalWords += match.totalWords || 0;
    if (match.isDraw) draws++;
    if (isBetterTurn(match.bestTurn, bestTurn)) {
      bestTurn = match.bestTurn;
    }
    if (!match.stoppedEarly && !match.isDraw && match.winnerName) {
      const prev = winCounts.get(match.winnerName) || { name: match.winnerName, wins: 0, color: null };
      prev.wins++;
      if (!prev.color && Array.isArray(match.teams) && match.winnerIndex != null) {
        prev.color = match.teams[match.winnerIndex]?.color || null;
      }
      winCounts.set(match.winnerName, prev);
    }
  }

  const leaders = [...winCounts.values()]
    .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name, 'ru'))
    .slice(0, 5);

  return {
    totalRecorded: matches.length,
    totalCompleted: completed.length,
    draws,
    totalGuessed,
    totalWords,
    bestTurn,
    leaders
  };
}
