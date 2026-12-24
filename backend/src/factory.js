/**
 * Two-pass anti-conveyor card factory for Игролампа:
 *   Pass 1 (Generator): creates varied candidate cards guided by a least-used (angle, topic, tone) slot
 *                       and explicit forbidden opening phrases from recent DB cards.
 *   Code Filter: strips duplicates, near-duplicates (Jaccard), yes/no, A/B, and banned clichés for free.
 *   Pass 2 (Judge): rates surviving cards 1..10 and keeps only strong, natural, universally playable hits.
 */

import { pickGenerationSpec, validateCandidateCard } from './card-quality.js';

function extractJsonArray(rawText) {
  const s = String(rawText || '').trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1].trim() : s;
  const start = body.indexOf('[');
  const end = body.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) return [];
  const parsed = JSON.parse(body.slice(start, end + 1));
  return Array.isArray(parsed) ? parsed : [];
}

function buildGeneratorPrompt(spec, candidateCount) {
  const rules = [
    'Пиши на живом естественном русском языке, без канцелярита и переводных штампов.',
    'Карточка должна работать ВЕЗДЕ: дома, на прогулке, в парке и в машине (без «за этим столом», «в этой комнате», напитков, тостов, салфеток, пересадок).',
    'ЗАПРЕЩЕНЫ: проверка телефона/вкладок/галереи/стикеров/статусов/поиска/шагомера/батареи, звонки/смс знакомым, театральщина (пение, танцы, подиум, гляделки, пародии, обнимание деревьев).',
    'ЗАПРЕЩЕНЫ закрытые вопросы «да/нет» (Бывало ли, Веришь ли, Приходилось ли) и пустые выборы «А или Б».',
    'ЗАПРЕЩЁН markdown (**звёздочки**, списки). Верни строго JSON-массив строк.'
  ];
  const forbiddenBlock = spec.forbiddenOpenings.length
    ? `\nНе начинай карточки с этих заезженных зачинов: ${spec.forbiddenOpenings.map(o => `«${o}»`).join(', ')}.`
    : '';

  if (spec.game === 'never') {
    return [
      `Сгенерируй ${candidateCount} новых утверждений для игры «Я никогда не…» (тема: ${spec.tier}).`,
      'Пиши только продолжение БЕЗ префикса «Я никогда не» (с маленькой буквы, чтобы звучало после «Я никогда не…»).',
      `Фокус-угол: ${spec.angle}. Якорь-тема: ${spec.topic}.`,
      ...rules,
      forbiddenBlock
    ].join('\n');
  }

  if (spec.kind === 'dare' || spec.kind === 'fant') {
    const label = spec.kind === 'fant' ? 'быстрых штрафных фантов (до 15 секунд)' : `действий (уровень: ${spec.tier})`;
    return [
      `Сгенерируй ${candidateCount} новых ${label} для «Правды или действия».`,
      `Строго используй механику: ${spec.angle}. Контекст: ${spec.topic}.`,
      ...rules,
      forbiddenBlock
    ].join('\n');
  }

  const toneNote = spec.tone === 'light'
    ? 'Лёгкий тон: вкусы, привычки, кино/музыка, повседневные мелочи — без занудства.'
    : spec.tone === 'story'
      ? 'Тон истории: запускает живую смешную или неожиданную историю из реальной жизни.'
      : 'Психологический/острый тон: характер, честность, ложь, зависть, принципы, деньги, границы, репутация (НЕ сводить всё к отношениям!).';

  return [
    `Сгенерируй ${candidateCount} новых вопросов «Правда» для уровня «${spec.tier}».`,
    toneNote,
    `Угол подачи: ${spec.angle}. Тема-якорь: ${spec.topic}.`,
    ...rules,
    forbiddenBlock
  ].join('\n');
}

function buildJudgePrompt(spec, candidates) {
  const numbered = candidates.map((c, idx) => `${idx}: ${c.text}`).join('\n');
  return [
    `Оцени кандидатов для игры «${spec.game}» (режим «${spec.tier}», тип «${spec.kind}») от 1 до 10.`,
    'Критерии: 1) звучит как живой разговор друзей, 2) не повторяет один и тот же шаблон, 3) нет кринжа/телефонов/тостов/«да-нет», 4) хочется обсудить даже на прогулке или в машине.',
    'Верни строго JSON-массив объектов вида [{"i":0,"score":8.5,"ok":true}] — без комментариев.',
    numbered
  ].join('\n');
}

async function callChatCompletion({ baseUrl, apiKey, model, prompt, temperature = 0.9, fetchImpl = fetch }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature,
      messages: [
        { role: 'system', content: 'Ты строгий редактор карточек для офлайн-сборника игр «Игролампа». Отвечай только валидным JSON.' },
        { role: 'user', content: prompt }
      ]
    })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`LLM HTTP ${res.status}: ${body.slice(0, 180)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '[]';
}

function makeServerCardId(game, tier, kind, idx) {
  const uid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().slice(0, 8)
    : `${Date.now().toString(36)}_${idx}`;
  return `srv_${game}_${tier}_${kind}_${idx}_${uid}`;
}

export async function runCardFactoryBatch({
  env,
  db,
  game = 'tod',
  tier = 'party',
  kind = 'truth',
  candidateCount = 18,
  keepMax = 10,
  minJudgeScore = 7.5,
  fetchImpl = fetch,
  random = Math.random
}) {
  if (!env?.LLM_API_KEY) throw new Error('Missing LLM_API_KEY secret');
  const baseUrl = env.LLM_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai';
  const model = env.LLM_MODEL || 'gemini-2.5-flash';

  const recentRes = await db
    .prepare(
      `SELECT id, text, angle, topic, tone
       FROM cards
       WHERE game = ? AND tier = ? AND kind = ? AND status = 'active'
       ORDER BY created_at DESC
       LIMIT 160`
    )
    .bind(game, tier, kind)
    .all();
  const recentCards = Array.isArray(recentRes?.results) ? recentRes.results : [];
  const existingTexts = recentCards.map(r => r.text);

  const spec = pickGenerationSpec({ game, tier, kind, recentCards, random });

  // Pass 1: Generate diverse candidates
  const rawGen = await callChatCompletion({
    baseUrl,
    apiKey: env.LLM_API_KEY,
    model,
    prompt: buildGeneratorPrompt(spec, candidateCount),
    temperature: 0.95,
    fetchImpl
  });
  const parsedGen = extractJsonArray(rawGen);

  // Code filter (free, deterministic)
  const survivors = [];
  const batchSeenTexts = [...existingTexts];
  for (const item of parsedGen) {
    const candidateText = typeof item === 'string' ? item : item?.text;
    const verdict = validateCandidateCard({
      text: candidateText,
      game,
      kind,
      tone: spec.tone,
      existingTexts: batchSeenTexts
    });
    if (verdict.ok) {
      survivors.push(verdict);
      batchSeenTexts.push(verdict.text);
    }
  }

  // Pass 2: LLM Judge keeps only the highest-craft cards
  let accepted = [];
  if (survivors.length > 0) {
    const rawJudge = await callChatCompletion({
      baseUrl,
      apiKey: env.LLM_API_KEY,
      model,
      prompt: buildJudgePrompt(spec, survivors),
      temperature: 0.2,
      fetchImpl
    });
    const scores = extractJsonArray(rawJudge);
    const ranked = [];
    for (const row of scores) {
      const idx = Number(row?.i);
      const score = Number(row?.score);
      if (!Number.isInteger(idx) || idx < 0 || idx >= survivors.length) continue;
      if (row?.ok === false || !Number.isFinite(score) || score < minJudgeScore) continue;
      ranked.push({ candidate: survivors[idx], score });
    }
    ranked.sort((a, b) => b.score - a.score);
    accepted = ranked.slice(0, keepMax);
  }

  const now = Date.now();
  const isAdult = tier === 'hot' || tier === 'spicy' || tier === 'adult' ? 1 : 0;
  let insertedCount = 0;

  for (let i = 0; i < accepted.length; i++) {
    const { candidate, score } = accepted[i];
    const id = makeServerCardId(game, tier, kind, i);
    const info = await db
      .prepare(
        `INSERT OR IGNORE INTO cards
          (id, game, tier, kind, tone, angle, topic, text, norm_text, is_adult, quality_score, source, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ai-factory', 'active', ?)`
      )
      .bind(id, game, tier, kind, spec.tone, spec.angle, spec.topic, candidate.text, candidate.normText, isAdult, score, now)
      .run();
    if (info?.meta?.changes) insertedCount += 1;
  }

  await db
    .prepare(
      `INSERT INTO generation_log
        (game, tier, kind, angle, topic, generated_count, passed_validator, accepted_count, model, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(game, tier, kind, spec.angle, spec.topic, parsedGen.length, survivors.length, insertedCount, model, now)
    .run();

  return {
    spec,
    generatedCount: parsedGen.length,
    passedValidator: survivors.length,
    acceptedCount: insertedCount
  };
}
