/**
 * Anti-conveyor diversity matrix and strict quality validator for Игролампа cards.
 * Pure ES module (zero deps) shared between the Worker factory and unit tests.
 */

export const DIVERSITY_ANGLES = Object.freeze([
  'конкретный эпизод из прошлого',
  'неписаное правило поведения',
  'противоречие в собственном характере',
  'вкус, привычка или антипатия',
  'реакция на стресс или неловкость',
  'первый импульс и честный мотив',
  'компромисс и его реальная цена',
  'наблюдение о компании и ролях',
  'самоирония без самоунижения',
  'неудобный вывод о себе',
  'слепое пятно, которое замечают другие',
  'принцип против удобства или выгоды'
]);

export const TOPIC_ANCHORS = Object.freeze([
  'деньги и траты',
  'работа и учёба',
  'дружба и границы',
  'дорога и поездки',
  'детство и школьные истории',
  'повседневные привычки',
  'споры и упрямство',
  'личные принципы',
  'неловкие промахи',
  'амбиции и прокрастинация',
  'кино, музыка и вкусы',
  'незнакомцы и первое впечатление',
  'репутация и честность',
  'зависть и самолюбие'
]);

export const ROMANCE_TOPIC = 'свидания и симпатия';

export const DARE_FAMILIES = Object.freeze([
  'поворот правил игры (временный запрет, лимит, блиц или перехват хода)',
  'серьёзный нелепый аргумент (защитить странную вещь, придумать оправдание или инструкцию)',
  'короткий безопасный челлендж на память, скорость, логику или слепой набор без отправки'
]);

const BANNED_PATTERN = /(?:вкладк|шагомер|процент\w*\s+заряд|обои|стикер|мессенджер|статус\s+в|истори\w*\s+поиск|галере[ияю]|экранн\w*\s+врем|корзин\w*\s+маркетплейс|стакан\s+вод|налива\w*\s+напит|(?<![\p{L}\p{N}])тост(?![\p{L}\p{N}])|поменяйся\s+местами|в\s+теле\s+игрока|за\s+этим\s+столом|этой\s+комнат|салфетк|позвони\s+(?:маме|папе|другу|бывш)|напиши\s+(?:маме|папе|другу|бывш)|обними\s+дерев|лунн\w*\s+походк|подиум|гляделк|изобрази\s+(?:блендер|пингвин|животн)|(?<![\p{L}\p{N}])(?:спой|станцуй)(?![\p{L}\p{N}]))/iu;

const YES_NO_OPENER = /^(?:бывало\s+ли|приходилось\s+ли|веришь\s+ли|смог\(ла\)\s+бы|есть\s+ли\s+у\s+тебя|хотел\(а\)\s+бы|мог\(ла\)\s+бы|любишь\s+ли|боишься\s+ли)(?![\p{L}\p{N}])/iu;

const BARE_AB_CHOICE = /(?<![\p{L}\p{N}])что\s+(?:лучше|выберешь|круче|ближе)\s*:/iu;

const STOP_WORDS = new Set([
  'что', 'как', 'какой', 'какая', 'какое', 'какие', 'когда', 'почему', 'зачем', 'кто', 'кого', 'кому',
  'или', 'для', 'при', 'про', 'без', 'над', 'под', 'это', 'этот', 'эта', 'эти', 'тебе', 'тебя', 'твой',
  'твоя', 'твоё', 'свой', 'свою', 'свои', 'было', 'была', 'были', 'если', 'хотя', 'даже', 'очень',
  'самый', 'самая', 'самое', 'один', 'одна', 'одно', 'только', 'почти', 'всё', 'все', 'себя', 'себе',
  'других', 'другого', 'людей', 'человек', 'человека', 'компании', 'игрок', 'игрока', 'который', 'которая'
]);

export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractOpening(text, words = 3) {
  return normalizeText(text).split(' ').slice(0, words).join(' ');
}

function tokenStems(text) {
  const tokens = normalizeText(text).split(' ');
  const stems = new Set();
  for (const tok of tokens) {
    if (tok.length < 4 || STOP_WORDS.has(tok)) continue;
    stems.add(tok.slice(0, 5));
  }
  return stems;
}

export function jaccardSimilarity(aText, bText) {
  const a = tokenStems(aText);
  const b = tokenStems(bText);
  if (!a.size || !b.size) return 0;
  let intersect = 0;
  for (const stem of a) {
    if (b.has(stem)) intersect += 1;
  }
  return intersect / (a.size + b.size - intersect);
}

function pickLeastUsed(options, usedCounts, random) {
  let minCount = Infinity;
  for (const item of options) {
    const c = usedCounts.get(item) || 0;
    if (c < minCount) minCount = c;
  }
  const pool = options.filter(item => (usedCounts.get(item) || 0) === minCount);
  return pool[Math.floor(random() * pool.length) % pool.length];
}

/**
 * Pick an under-represented (angle, topic, tone, forbiddenOpenings) generation spec
 * so repeated batches never collapse into identical templates.
 */
export function pickGenerationSpec({
  game = 'tod',
  tier = 'party',
  kind = 'truth',
  recentCards = [],
  random = Math.random
} = {}) {
  const angleCounts = new Map();
  const topicCounts = new Map();
  const toneCounts = new Map();
  const openings = [];

  for (const card of recentCards) {
    if (card?.angle) angleCounts.set(card.angle, (angleCounts.get(card.angle) || 0) + 1);
    if (card?.topic) topicCounts.set(card.topic, (topicCounts.get(card.topic) || 0) + 1);
    if (card?.tone) toneCounts.set(card.tone, (toneCounts.get(card.tone) || 0) + 1);
    if (card?.text) {
      const opening = extractOpening(card.text, 3);
      if (opening && !openings.includes(opening)) openings.push(opening);
    }
  }

  const allowRomance = (tier === 'hot' || tier === 'spicy') && (topicCounts.get(ROMANCE_TOPIC) || 0) < Math.max(1, Math.floor(recentCards.length * 0.1));
  const topicPool = allowRomance ? [...TOPIC_ANCHORS, ROMANCE_TOPIC] : TOPIC_ANCHORS;
  const anglePool = kind === 'dare' || kind === 'fant' ? DARE_FAMILIES : DIVERSITY_ANGLES;

  const angle = pickLeastUsed(anglePool, angleCounts, random);
  const topic = pickLeastUsed(topicPool, topicCounts, random);
  const tone = kind === 'truth'
    ? pickLeastUsed(['light', 'story', 'deep'], toneCounts, random)
    : null;

  return {
    game,
    tier,
    kind,
    tone,
    angle,
    topic,
    forbiddenOpenings: openings.slice(0, 20)
  };
}

/** Validate a single generated card against Игролампа quality, safety, and dedupe rules. */
export function validateCandidateCard({
  text,
  game = 'tod',
  kind = 'truth',
  tone = null,
  existingTexts = [],
  similarityLimit = 0.58
} = {}) {
  const raw = String(text || '').trim();
  if (/[*`_#<>]/.test(raw)) {
    return { ok: false, reason: 'markup' };
  }
  const clean = raw.replace(/\s+/g, ' ').trim();
  const minLen = game === 'alias' ? 2 : 14;
  const maxLen = game === 'alias' ? 32 : 165;

  if (clean.length < minLen || clean.length > maxLen) {
    return { ok: false, reason: 'length' };
  }
  if (game !== 'alias' && BANNED_PATTERN.test(clean)) {
    return { ok: false, reason: 'banned' };
  }
  if (game === 'tod' && kind === 'truth') {
    if (YES_NO_OPENER.test(clean)) return { ok: false, reason: 'yes-no' };
    if (BARE_AB_CHOICE.test(clean)) return { ok: false, reason: 'ab-choice' };
    if (!clean.includes('?')) return { ok: false, reason: 'missing-question-mark' };
    if (tone && !['light', 'story', 'deep'].includes(tone)) return { ok: false, reason: 'bad-tone' };
  }
  if (game === 'never' && /^я\s+никогда\s+не/i.test(clean)) {
    return { ok: false, reason: 'redundant-prefix' };
  }

  const norm = normalizeText(clean);
  if (!norm) return { ok: false, reason: 'empty' };

  for (const prev of existingTexts) {
    const prevNorm = normalizeText(prev);
    if (prevNorm === norm) return { ok: false, reason: 'duplicate' };
    if (game !== 'alias' && jaccardSimilarity(clean, prev) >= similarityLimit) {
      return { ok: false, reason: 'similar' };
    }
  }

  return { ok: true, text: clean, normText: norm };
}
