import { matchesWordSettings, selectedCategories, teamColor, tieContenders } from '../../game-rules.js?v=101';
import { playStyle, entrants, makePairSchedule } from '../../play-modes.js?v=82';
import { normalizePartyMode, pickTurnChallenge, shouldAssignChallenge } from './party-challenges.js?v=82';

export const FINISHED_PHASES = new Set(['finished', 'roundFinished', 'drawFinished', 'stopped']);

export const SETUP_STEPS = ['Участники', 'Правила', 'Слова'];

export const SNAPSHOT_KEYS = [
  'playStyle', 'mode', 'timerMode', 'roundSeconds', 'wordSeconds',
  'scoreMode', 'roundCount', 'targetScore', 'category', 'categories',
  'difficulty', 'allowRepeats', 'skipPenalty', 'tieMode', 'stealEnabled', 'partyMode',
  'participants', 'teams'
];

/** Create the default setup draft state. */
export function createInitialDraft() {
  return {
    setupStep: 0,
    setupFurthest: 2,
    playStyle: 'teams',
    participants: [
      { id: 'person-a', name: 'Игрок 1' },
      { id: 'person-b', name: 'Игрок 2' },
      { id: 'person-c', name: 'Игрок 3' }
    ],
    mode: 'classic',
    timerMode: 'round',
    roundSeconds: 60,
    wordSeconds: 30,
    scoreMode: 'target',
    roundCount: 3,
    targetScore: 30,
    category: 'all',
    categories: [],
    difficulty: 'mixed',
    allowRepeats: false,
    skipPenalty: 0,
    tieMode: 'round',
    stealEnabled: false,
    partyMode: 'off',
    teams: [
      { id: 'team-a', name: 'Команда А', players: ['Игрок 1', 'Игрок 2'] },
      { id: 'team-b', name: 'Команда Б', players: ['Игрок 3', 'Игрок 4'] }
    ]
  };
}

/** Extract portable settings fields from a draft or game object. */
export function settingsSnapshot(source) {
  return structuredClone(
    Object.fromEntries(
      SNAPSHOT_KEYS
        .filter(key => source[key] !== undefined)
        .map(key => [key, source[key]])
    )
  );
}

/** Clamp and round an integer value to inclusive bounds. */
export function clampInt(value, low, high) {
  return Math.min(high, Math.max(low, Math.round(Number(value)) || low));
}

/** Compute score milestones where steal turns trigger. */
export function stealSpaces(target) {
  return [0.25, 0.5, 0.75]
    .map(factor => Math.round(target * factor))
    .filter((value, index, list) => value > 0 && value < target && list.indexOf(value) === index);
}

/** Whether general steal turns are active for the given game rules. */
export function stealsEnabled(game) {
  return playStyle(game) === 'teams' &&
    game?.scoreMode !== 'round' &&
    (game?.mode === 'classic' || Boolean(game?.stealEnabled));
}

/** Return the next upcoming steal score milestone above the current team's score, if any. */
export function nextStealMilestone(game, team = game?.teams?.[game?.activeTeam]) {
  if (!team || !stealsEnabled(game) || game?.special || team.stealNext) return null;
  return stealSpaces(game.targetScore).find(space => space > (team.score || 0)) ?? null;
}

/** Whether the active team has already crossed a new steal milestone during the current turn. */
export function willTriggerStealThisTurn(game) {
  const team = game?.teams?.[game?.activeTeam];
  if (!team || !stealsEnabled(game) || game?.special) return false;
  return stealSpaces(game.targetScore).some(
    space => (team.score || 0) >= space && (game.turnStartScore ?? 0) < space
  );
}

/** Compute current explainer index for a team. */
export function defaultRoles(team) {
  return { explainer: ((team.explainerStart ?? 0) + team.turns) % team.players.length };
}

/** Pick a random starting explainer index for a team. */
export function randomExplainer(team, random = Math.random) {
  return Math.floor(random() * team.players.length);
}

/** Validate participant/team names for the current play style. */
export function validateRoster(draft) {
  const roster = entrants(draft);
  const individual = playStyle(draft) === 'pairs';
  if (individual && (roster.length < 3 || roster.length > 12)) {
    return 'Нужно от 3 до 12 участников.';
  }
  if (!individual && (roster.length < 2 || roster.some(team => team.players.length < (playStyle(draft) === 'versus' ? 1 : 2)))) {
    return playStyle(draft) === 'versus'
      ? 'Нужно две команды хотя бы по одному человеку.'
      : 'Нужно минимум две команды по два участника.';
  }
  const names = roster.flatMap(team => team.players.map(name => name.trim().toLocaleLowerCase('ru')));
  if (roster.some(team => !team.name.trim()) || names.some(name => !name)) {
    return 'Заполните имена участников и названия команд.';
  }
  if (new Set(names).size !== names.length) {
    return 'Имена участников должны различаться.';
  }
  if (!individual && new Set(roster.map(team => team.name.trim().toLocaleLowerCase('ru'))).size !== roster.length) {
    return 'Названия команд должны различаться.';
  }
  return null;
}

/** Validate score targets, round counts, and timer durations. */
export function validateRules(draft) {
  if ((draft.mode === 'classic' || draft.scoreMode === 'target') && (!Number.isInteger(draft.targetScore) || draft.targetScore < 5 || draft.targetScore > 200)) {
    return 'Цель по очкам должна быть от 5 до 200.';
  }
  if (draft.mode === 'custom' && draft.scoreMode === 'round' && (!Number.isInteger(draft.roundCount) || draft.roundCount < 2 || draft.roundCount > 20)) {
    return 'Число раундов должно быть от 2 до 20.';
  }
  if (draft.mode === 'custom') {
    const seconds = draft.timerMode === 'round' ? draft.roundSeconds : draft.wordSeconds;
    if (!Number.isInteger(seconds) || seconds < 10 || seconds > 600) {
      return 'Время должно быть целым числом от 10 до 600 секунд.';
    }
  }
  return null;
}

/** Validate that at least one playable word matches the selected filters. */
export function validateWords(draft, words, seenSet) {
  const allowRepeats = Boolean(draft?.allowRepeats);
  const hasFresh = words.some(word =>
    (allowRepeats || !seenSet.has(word.family)) && matchesWordSettings(word, draft)
  );
  if (!hasFresh) {
    return allowRepeats
      ? 'Нет слов для этих настроек. Выберите другую тему.'
      : 'Новых слов для этих настроек не осталось. Выберите другую тему или разрешите слова из прошлых игр.';
  }
  return null;
}

/** Validate the entire draft before starting a match. */
export function validateDraft(draft, words, seenSet) {
  return validateRoster(draft) || validateRules(draft) || validateWords(draft, words, seenSet);
}

/** Validate an individual step/tab of the setup view. */
export function validateSetupStep(step, draft, words, seenSet) {
  if (step === 0) return validateRoster(draft);
  if (step === 1) return validateRules(draft);
  if (step === 2) return validateWords(draft, words, seenSet);
  return validateDraft(draft, words, seenSet);
}

/** Create a brand-new game object from validated draft settings. */
function pickStarterIndex(teams, avoidStarter, random) {
  const indices = teams.map((_, idx) => idx);
  const filtered = avoidStarter && teams.length > 1
    ? indices.filter(idx => teams[idx]?.id !== avoidStarter)
    : indices;
  const pool = filtered.length ? filtered : indices;
  return pool[Math.floor(random() * pool.length)];
}

function pickPairStartOffset(teams, schedule, avoidStarter, random) {
  if (!Array.isArray(schedule) || schedule.length <= 1) return 0;
  const indices = schedule.map((_, idx) => idx);
  if (!avoidStarter) return indices[Math.floor(random() * indices.length)];
  const prevExplainerId = avoidStarter.startsWith('pair:') ? avoidStarter.slice(5).split('>')[0] : null;
  const diffExplainer = prevExplainerId
    ? indices.filter(idx => teams[schedule[idx][0]]?.id !== prevExplainerId)
    : [];
  const diffPair = indices.filter(idx => {
    const [eIdx, rIdx] = schedule[idx];
    return `pair:${teams[eIdx]?.id}>${teams[rIdx]?.id}` !== avoidStarter;
  });
  const pool = diffExplainer.length ? diffExplainer : diffPair.length ? diffPair : indices;
  return pool[Math.floor(random() * pool.length)];
}

/** Return an identifier for whoever starts first in the given game (used to alternate starters across matches). */
export function starterKey(game) {
  if (!game?.teams?.length) return null;
  if (playStyle(game) === 'pairs' && Array.isArray(game.pairSchedule) && game.pairSchedule.length) {
    const [eIdx, rIdx] = game.pairSchedule[0];
    return `pair:${game.teams[eIdx]?.id}>${game.teams[rIdx]?.id}`;
  }
  return game.teams[game.roundStartTeam ?? game.activeTeam]?.id || null;
}

export function createNewGame({
  draft,
  observedRevision = 0,
  now = new Date().toISOString(),
  uuid = () => crypto.randomUUID(),
  random = Math.random,
  avoidStarter = null
}) {
  const roster = entrants(draft);
  const game = {
    ...settingsSnapshot(draft),
    gameId: uuid(),
    _rev: observedRevision,
    categories: selectedCategories(draft),
    allowRepeats: Boolean(draft.allowRepeats),
    matchWords: [],
    tieMode: draft.mode === 'classic' ? 'sudden' : draft.tieMode,
    stealEnabled: draft.mode === 'classic' ? true : Boolean(draft.stealEnabled),
    partyMode: normalizePartyMode(draft.partyMode),
    teams: roster.map((team, index) => ({
      ...structuredClone(team),
      color: teamColor(team, index),
      score: 0,
      turns: 0,
      stealNext: false,
      explainerStart: randomExplainer(team, random)
    })),
    activeTeam: pickStarterIndex(roster, avoidStarter, random),
    phase: 'handoff',
    roles: null,
    roundNumber: 1,
    roundHistory: [],
    actions: [],
    word: null,
    timer: null,
    special: false,
    specialPlayed: 0,
    turnChallenge: null,
    usedChallenges: [],
    turnHistory: [],
    classicCategoryEnabled: true,
    createdAt: now
  };
  if (playStyle(game) === 'pairs') {
    const rawSchedule = makePairSchedule(game.teams.length, random);
    const offset = pickPairStartOffset(game.teams, rawSchedule, avoidStarter, random);
    game.pairSchedule = offset ? [...rawSchedule.slice(offset), ...rawSchedule.slice(0, offset)] : rawSchedule;
    game.pairIndex = 0;
    game.activeTeam = game.pairSchedule[0][1];
  }
  game.roundStartTeam = game.activeTeam;
  game.roles = defaultRoles(game.teams[game.activeTeam]);
  if (shouldAssignChallenge(game)) {
    game.turnChallenge = pickTurnChallenge(game, random);
  }
  return game;
}

/** Whether a tiebreak requires a full cycle instead of a sudden-death single word. */
export function needsFullCircle(game) {
  return (playStyle(game) === 'pairs' && tieContenders(game).length === game.teams.length) ||
    (playStyle(game) === 'versus' && game.teams.every(team => team.players.length === 1));
}

/** Number of turns in one complete round cycle. */
export function cycleSize(game) {
  return playStyle(game) === 'pairs' ? game.teams.length * (game.teams.length - 1) : game.teams.length;
}

export function isGameFinished(game) {
  return Boolean(game && FINISHED_PHASES.has(game.phase));
}

export function isGameResumable(game) {
  return Boolean(game && !FINISHED_PHASES.has(game.phase));
}
