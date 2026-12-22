/** A family filter never rewrites a saved match, scores, reviews or custom decks. */
export function createAliasFamilyGuard(words) {
  const adult = new Set();
  for (const word of words) {
    if (word.category === 'adult') { adult.add(word.family); adult.add(word.text); }
  }
  // Check only word fields (never team/player names), including v3 review shapes.
  const hasAdultWord = w => typeof w === 'string' ? adult.has(w) :
    w?.category === 'adult' || adult.has(w?.family) || adult.has(w?.text) || adult.has(w?.word);
  const any = (xs, predicate) => xs != null && (!Array.isArray(xs) || xs.some(predicate));
  const hasAdultSummary = t => hasAdultWord(t?.lastWord) || any(t?.words, hasAdultWord);
  return function isHeld(game, hideAdult) {
    if (!hideAdult || !game) return false;
    return game.category === 'adult' || any(game.categories, c => c === 'adult') ||
      hasAdultWord(game.word) || any(game.matchWords, hasAdultWord) ||
      any(game.turnWords, hasAdultWord) || any(game.decidingWords, hasAdultWord) ||
      hasAdultWord(game.tiebreak) || hasAdultWord(game.lastWordResult) ||
      any(game.actions, hasAdultWord) || hasAdultSummary(game.lastSummary) ||
      any(game.turnHistory, hasAdultSummary);
  };
}

export function visibleCustomCards(game, cards, hideAdult) {
  if (!hideAdult) return cards;
  return cards.filter(card => game === 'tod' ? card.heat !== 'hot' : card.vibe !== 'spicy');
}
