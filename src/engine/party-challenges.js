import { playStyle } from '../../play-modes.js?v=75';

export const PARTY_CHALLENGES = [
  { id: 'whisper', title: 'Шёпотом', hint: 'Объясняйте очень тихо, почти шёпотом' },
  { id: 'mime', title: 'Только жестами', hint: 'Молча — показывайте мимикой и свободной рукой' },
  { id: 'one-word', title: 'Одним словом', hint: 'На каждую карточку — подсказка из 1 слова' },
  { id: 'three-words', title: 'Максимум 3 слова', hint: 'Объясняйте карточку не длиннее трёх слов' },
  { id: 'actor', title: 'Как в кино', hint: 'Максимально пафосно и драматично, как в трейлере' },
  { id: 'no-gestures', title: 'Без жестов', hint: 'Только голос и мимика, руками не помогайте' },
  { id: 'news', title: 'Диктор новостей', hint: 'Как срочный выпуск в прямом эфире' },
  { id: 'fast', title: 'Скороговоркой', hint: 'Тараторьте без пауз на одном дыхании' },
  { id: 'question', title: 'Одни вопросы', hint: 'Каждая ваша подсказка звучит как вопрос' },
  { id: 'no-verbs', title: 'Без глаголов', hint: 'Только предметы и признаки, без слов-действий' },
  { id: 'singer', title: 'Нараспев', hint: 'Пропевайте свои подсказки, как песню' },
  { id: 'robot', title: 'Роботом', hint: 'Ровный механический голос без эмоций' },
  { id: 'sport', title: 'Комментатор матча', hint: 'Будто до финала остались последние секунды' },
  { id: 'fairytale', title: 'Как сказку', hint: 'Объясняйте тепло и загадочно, как на ночь' },
  { id: 'teacher', title: 'Строгий учитель', hint: 'Назидательным тоном, словно на экзамене' },
  { id: 'guide', title: 'Экскурсовод', hint: 'Будто показываете редкий экспонат в музее' },
  { id: 'tv-shop', title: 'Телемагазин', hint: 'Продавайте каждое слово как супер-товар дня' },
  { id: 'offended', title: 'Обиженно', hint: 'Говорите так, будто вас незаслуженно обидели' },
  { id: 'negations', title: 'Через «не»', hint: 'Объясняйте через отрицания и чего у этого нет' },
  { id: 'comparisons', title: 'Через сравнения', hint: 'Начинайте фразы с «как…» или «похоже на…»' },
  { id: 'rhyme', title: 'В рифму', hint: 'Старайтесь подсказывать рифмами или стишками' },
  { id: 'kid', title: 'Как пятилетнему', hint: 'Самыми простыми словами и примерами' },
  { id: 'official', title: 'Деловой стиль', hint: 'Строго и официально, как на совещании' },
  { id: 'synonyms', title: 'Только синонимы', hint: 'Без длинных историй — близкие по смыслу слова' },
  { id: 'slowmo', title: 'В замедленной съёмке', hint: 'Говорите и двигайтесь так, будто время замедлилось' },
  { id: 'poker', title: 'С покер-фейсом', hint: 'Абсолютно серьёзное лицо, без единой улыбки' },
  { id: 'one-leg', title: 'На одной ноге', hint: 'Держите равновесие на одной ноге весь ход' },
  { id: 'march', title: 'Шагом на месте', hint: 'Не останавливайтесь и шагайте весь ход' },
  { id: 'sounds', title: 'Звуки и жесты', hint: 'Без обычных слов — только звуки и жесты' },
  { id: 'life', title: 'Случай из жизни', hint: 'Описывайте бытовую ситуацию, где это встречается' }
];

/** Normalize party challenge cadence setting ('off' | 'sometimes' | 'always'). */
export function normalizePartyMode(value) {
  if (value === true || value === 'always' || value === '1' || value === 1) return 'always';
  if (value === 'sometimes') return 'sometimes';
  return 'off';
}

/** Whether the current upcoming turn should receive a party challenge based on cadence. */
export function shouldAssignChallenge(game) {
  const mode = normalizePartyMode(game?.partyMode);
  if (mode === 'off') return false;
  if (mode === 'always') return true;
  if (playStyle(game) === 'pairs') {
    return ((game?.pairIndex || 0) % 2) === 0;
  }
  const activeTurns = game?.teams?.[game?.activeTeam]?.turns || 0;
  return (activeTurns % 2) === 0;
}

/** Pick a non-repeating turn challenge for party mode, wrapping cleanly when the deck completes. */
export function pickTurnChallenge(game, random = Math.random) {
  const used = new Set(Array.isArray(game?.usedChallenges) ? game.usedChallenges : []);
  const prevId = game?.turnChallenge?.id || game?.lastChallengeId || null;
  let pool = PARTY_CHALLENGES.filter(item => !used.has(item.id));
  if (!pool.length) {
    if (game) game.usedChallenges = [];
    pool = PARTY_CHALLENGES.filter(item => item.id !== prevId);
  }
  const chosen = pool[Math.floor(random() * pool.length)] || PARTY_CHALLENGES[0];
  if (game) {
    game.usedChallenges ||= [];
    if (!game.usedChallenges.includes(chosen.id)) game.usedChallenges.push(chosen.id);
    game.lastChallengeId = chosen.id;
  }
  return { id: chosen.id, title: chosen.title, hint: chosen.hint };
}
