const RESULTS = new Set(['round','roundResult','roundTie','roundFinished','gameTie','finished','drawFinished','tieEmpty','depleted','stopped']);
export const canReview = game => Boolean(game && RESULTS.has(game.phase));
export function sameWordOccurrence(word, ref) {
  if (!word || !ref) return false;
  if (word.occurrenceId || ref.occurrenceId) return Boolean(word.occurrenceId && word.occurrenceId===ref.occurrenceId && word.text===(ref.text??ref.word));
  return word.text === (ref.text ?? ref.word);
}
export function turnWords(game) {
  if (game.turnWords) return structuredClone(game.turnWords);
  const words = (game.actions || []).filter(a => a.word).map(a => ({ text:a.word, ...(a.wordFamily?{family:a.wordFamily}:{}), ...(a.occurrenceId?{occurrenceId:a.occurrenceId}:{}), status:['correct','special','last'].includes(a.type) ? 'guessed' : 'skipped' }));
  const last = game.lastWordResult;
  if (last?.word && !words.some(w => sameWordOccurrence(w,last))) words.push({text:last.word,...(last.occurrenceId?{occurrenceId:last.occurrenceId}:{}),status:last.teamIndex == null ? 'unanswered' : 'guessed'});
  if (game.word?.text && !words.some(w => sameWordOccurrence(w,{text:game.word.text,occurrenceId:game.wordOccurrenceId}))) words.push({...game.word,...(game.wordOccurrenceId?{occurrenceId:game.wordOccurrenceId}:{}),status:'unanswered'});
  return words;
}
export function reviewWords(game, scope = 'all') {
  if (!canReview(game)) return [];
  const turns = game.turnHistory?.length ? game.turnHistory : game.lastSummary ? [game.lastSummary] : [];
  const selected = scope === 'turn' ? [game.lastSummary].filter(Boolean) : scope === 'round' ? turns.filter(turn => turn.roundNumber === game.roundNumber) : turns;
  const words = selected.flatMap(turn => turn.words || (turn.lastWord ? [{text:turn.lastWord.word,status:turn.lastWord.teamIndex == null ? 'unanswered' : 'guessed'}] : []));
  if (['depleted','empty'].includes(game.phase)) words.push(...turnWords(game));
  if (scope === 'all') words.push(...(game.decidingWords || (game.tiebreak ? [{text:game.tiebreak.word,status:'guessed'}] : [])));
  // One row per recorded appearance, including intentional pool repeats.
  // Old rows without an ID are still readable; never invent missing outcomes.
  return words.filter(word=>word?.text).map(word=>({family:word.family || String(word.text).toLowerCase().replace(/ё/g,'е').trim(),...word}))
    .sort((a,b) => Number(a.status === 'guessed') - Number(b.status === 'guessed'));
}
