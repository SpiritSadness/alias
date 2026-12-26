let loadingPromise = null;

// These are ordinary playable words whose unrelated imported second senses
// are unsuitable for family play. Curate by family and exact permitted sense,
// never by broad keyword matching. Other neutral definitions remain intact;
// non-family mode keeps the original dictionary and source attribution.
const FAMILY_MEANINGS = Object.freeze({
  'магнит': ['Физ. тело, обладающее собственным магнитным полем'],
  'пластилин': ['Незасыхающая пластичная масса из глины, воска и жиров, применяемая для лепки'],
  'кочегар': ['Рабочий, обслуживающий топки паровых котлов'],
  'вышка': ['Высокое сооружение, как правило, ажурной конструкции, предназначенное для наблюдения за окружающей местностью/территорией, передачи сигналов, прыжков с парашютом'],
  'мох': ['Ботан. стелющееся или имеющее прямые стебли споровое зелёное растение с корневыми волосками вместо корней и без цветков, произрастающее обычно в сырых местах на земле, деревьях, камнях и т. п. и образующее обычно сплошной стелющийся покров'],
  'чернила': ['Красящая жидкость, используемая для письма или создания иных изображений'],
  'шило': ['Инструмент для прокалывания отверстий; заострённая спица или игла на рукоятке'],
  'пацан': ['Мальчик; ребёнок или подросток мужского пола'],
  'мясорубка': ['Механическое или электромеханическое устройство для приготовления фарша путём измельчения мяса или других продуктов']
});

/**
 * Lazily import the ~1.2 MB definitions dictionary only when the user opens
 * a word definition in review, keeping initial startup light and fast.
 */
export async function loadDefinitions() {
  if (!loadingPromise) {
    loadingPromise = import('../../definitions.js?v=82')
      .then(mod => mod.DEFINITIONS || {})
      .catch(error => {
        loadingPromise = null;
        throw error;
      });
  }
  return loadingPromise;
}

// A missing/failed/unknown policy must not expose an unfiltered meaning.
export function familyProtection(getHideAdult = () => false) {
  try { return getHideAdult() !== false; } catch { return true; }
}

export function selectWordDefinitions(dict, family, hideAdult) {
  if (hideAdult && Object.hasOwn(FAMILY_MEANINGS,family)) return [...FAMILY_MEANINGS[family]];
  return Object.hasOwn(dict,family) ? dict[family] : [];
}

export async function getWordDefinitions(family, { getHideAdult = () => false } = {}) {
  const dict = await loadDefinitions();
  return selectWordDefinitions(dict, family, familyProtection(getHideAdult));
}
