import { turnWords } from './review.js?v=101';
export const TEAM_COLORS = [
  ['Рубин','#c93838'],['Хвоя','#2e6b3e'],['Индиго','#385c94'],['Янтарь','#d98a2b'],
  ['Слива','#754782'],['Бирюза','#35857e'],['Терракота','#bf5839'],['Сирень','#6d6ab0'],
  ['Охра','#b57b3a'],['Листва','#4b995d'],['Малина','#b84266'],['Мороз','#4d8ba6'],
  ['Олива','#6e823c'],['Каштан','#8c4b2b'],['Коралл','#d4624c'],['Сланец','#525e70']
];
export function teamColor(team, index = 0) {
  return TEAM_COLORS.some(([, value]) => value === team?.color) ? team.color : TEAM_COLORS[index % TEAM_COLORS.length][1];
}
export function selectedCategories(settings) {
  return Array.isArray(settings.categories) ? [...new Set(settings.categories.filter(value => typeof value === 'string' && value !== 'all'))] : settings.category && settings.category !== 'all' ? [settings.category] : [];
}
export function isAliasWord(word) {
  return typeof word?.text === 'string' && Boolean(word.text.trim()) && !/\s/u.test(word.text.trim());
}
export function matchesWordSettings(word, settings) {
  if (!isAliasWord(word)) return false;
  const categories = selectedCategories(settings);
  return (categories.length ? categories.includes(word.category) : word.category !== 'adult')
    && (settings.mode === 'classic' || !settings.difficulty || settings.difficulty === 'mixed' || word.difficulty === settings.difficulty);
}

export function tieContenders(game) {
  const values = game.mode === 'custom' && game.scoreMode === 'round'
    ? game.teams.map((_, index) => (game.roundHistory || []).filter(round => round.winnerIndex === index).length)
    : game.teams.map(team => team.score);
  const best = Math.max(...values);
  return values.flatMap((value, index) => value === best ? [index] : []);
}

export function targetOutcome(game) {
  const best = Math.max(...game.teams.map(team => team.score));
  return best < game.targetScore ? 'round' : tieContenders(game).length === 1 ? 'finished' : 'gameTie';
}

export function buildTurnSummary(game, teamIndex = game.activeTeam) {
  const actions = game.actions || [];
  const team = game.teams[teamIndex];
  const lastAction = actions.filter(action => action.type === 'last').pop();
  const lastWord = game.lastWordResult || (lastAction ? { word: lastAction.word, teamIndex: lastAction.teamIndex, ...(lastAction.occurrenceId?{occurrenceId:lastAction.occurrenceId}:{}) } : null);
  const allocations = game.teams.map((item, index) => {
    const firstAction = actions.find(action => action.teamIndex === index);
    const start = game.turnStartScores?.[index] ?? firstAction?.previousScore ?? (index === teamIndex ? game.turnStartScore : item.score);
    return { teamIndex: index, teamName: item.name, delta: item.score - (start ?? item.score) };
  });
  const ownLast = actions.filter(action => action.type === 'last' && action.teamIndex === teamIndex).length;
  const specialCorrect = actions.filter(action => action.type === 'special').length;
  return {
    teamIndex, teamName: team.name, roundNumber: game.roundNumber || 1,
    correct: game.special ? specialCorrect : (game.turnStats?.correct || 0) + ownLast,
    skipped: game.special ? Math.max(0, (game.specialPlayed || 0) - specialCorrect) : game.turnStats?.skipped || 0,
    net: game.special ? allocations.reduce((sum, item) => sum + item.delta, 0) : allocations[teamIndex].delta,
    special: Boolean(game.special), allocations, words: turnWords(game),
    lastWord: lastWord ? { word: lastWord.word, teamIndex: lastWord.teamIndex, ...(lastWord.occurrenceId?{occurrenceId:lastWord.occurrenceId}:{}), teamName: game.teams[lastWord.teamIndex]?.name || null, ...(lastAction?.previousScores?.length > 1 ? {recipients:lastAction.previousScores.map(item => game.teams[item.teamIndex].name)} : {}) } : null
  };
}

// Show only information not already explained by the main result or last-word card.
export function additionalTurnChanges(summary) {
  const allocations = summary.allocations || [];
  const changed = allocations.filter(item => item.delta !== 0);
  const showOwn = Boolean(summary.special && changed.length > 1);
  const last = summary.lastWord;
  return allocations.flatMap(item => {
    if (item.teamIndex === summary.teamIndex && !showOwn) return [];
    const coveredByLastWord = Boolean(last?.teamName && (last.recipients?.length
      ? last.recipients.includes(item.teamName) : item.teamIndex === last.teamIndex));
    const delta = item.delta - (coveredByLastWord ? 1 : 0);
    return delta ? [{...item,delta,excludingLastWord:coveredByLastWord}] : [];
  });
}
