import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DARE_FAMILIES,
  ROMANCE_TOPIC,
  pickGenerationSpec,
  validateCandidateCard,
  jaccardSimilarity
} from '../backend/src/card-quality.js';
import { runCardFactoryBatch } from '../backend/src/factory.js';
import worker from '../backend/src/worker.js';

function createMockDb(initialCards = []) {
  const cards = [...initialCards];
  const logs = [];
  return {
    cards,
    logs,
    prepare(sql) {
      let params = [];
      const stmt = {
        bind(...args) {
          params = args;
          return stmt;
        },
        async all() {
          if (sql.includes('FROM cards') && sql.includes('GROUP BY')) {
            const counts = new Map();
            for (const c of cards) {
              const key = `${c.game}|${c.tier}|${c.kind}|${c.status}`;
              counts.set(key, (counts.get(key) || 0) + 1);
            }
            return {
              results: [...counts.entries()].map(([k, cnt]) => {
                const [game, tier, kind, status] = k.split('|');
                return { game, tier, kind, status, cnt };
              })
            };
          }
          if (sql.includes('FROM generation_log')) {
            return { results: logs.slice(-20) };
          }
          if (sql.includes('FROM cards')) {
            let filtered = cards.filter(c => c.status === 'active');
            const [game] = params;
            filtered = filtered.filter(c => c.game === game);
            if (sql.includes('is_adult = 0')) filtered = filtered.filter(c => !c.is_adult);
            if (sql.includes('tier = ?')) {
              const tierIdx = sql.includes('is_adult = 0') ? 1 : 1;
              filtered = filtered.filter(c => c.tier === params[tierIdx]);
            }
            if (sql.includes('kind = ?')) {
              const kindParam = sql.includes('tier = ?') ? params[2] : params[1];
              filtered = filtered.filter(c => c.kind === kindParam);
            }
            if (sql.includes("kind = 'never'")) filtered = filtered.filter(c => c.kind === 'never');
            if (sql.includes('id NOT IN')) {
              const excluded = new Set(params.slice(0, -1).filter(p => typeof p === 'string'));
              filtered = filtered.filter(c => !excluded.has(c.id));
            }
            const limitMatch = sql.includes('LIMIT ?') ? Number(params.at(-1)) : 160;
            return { results: filtered.slice(0, limitMatch) };
          }
          return { results: [] };
        },
        async run() {
          if (sql.includes('INSERT OR IGNORE INTO cards')) {
            const [id, game, tier, kind, tone, angle, topic, text, norm_text, is_adult, quality_score, created_at] = params;
            if (cards.some(c => c.norm_text === norm_text)) return { meta: { changes: 0 } };
            cards.push({ id, game, tier, kind, tone, angle, topic, text, norm_text, is_adult, quality_score, source: 'ai-factory', status: 'active', created_at });
            return { meta: { changes: 1 } };
          }
          if (sql.includes('INSERT INTO generation_log')) {
            logs.push({ game: params[0], tier: params[1], kind: params[2], angle: params[3], topic: params[4], generated: params[5], passed: params[6], accepted: params[7] });
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 0 } };
        }
      };
      return stmt;
    }
  };
}

test('card-quality anti-conveyor matrix avoids overused openings, enforces romance cap, and blocks bad prompts', () => {
  const recent = Array.from({ length: 12 }, (_, i) => ({
    text: `Какая самая странная привычка номер ${i}?`,
    angle: 'конкретный эпизод из прошлого',
    topic: ROMANCE_TOPIC,
    tone: 'deep'
  }));
  const spec = pickGenerationSpec({ game: 'tod', tier: 'hot', kind: 'truth', recentCards: recent, random: () => 0 });
  assert.notEqual(spec.angle, 'конкретный эпизод из прошлого');
  assert.notEqual(spec.topic, ROMANCE_TOPIC);
  assert.notEqual(spec.tone, 'deep');
  assert.ok(spec.forbiddenOpenings.includes('какая самая странная'));

  const dareSpec = pickGenerationSpec({ game: 'tod', tier: 'party', kind: 'dare', recentCards: [], random: () => 0 });
  assert.ok(DARE_FAMILIES.includes(dareSpec.angle));

  assert.equal(validateCandidateCard({ text: 'Бывало ли, что ты врал друзьям?', game: 'tod', kind: 'truth' }).reason, 'yes-no');
  assert.equal(validateCandidateCard({ text: 'Что лучше: кино дома или прогулка по ночному городу?', game: 'tod', kind: 'truth' }).reason, 'ab-choice');
  assert.equal(validateCandidateCard({ text: 'Покажи открытые вкладки в браузере прямо сейчас.', game: 'tod', kind: 'dare' }).reason, 'banned');
  assert.equal(validateCandidateCard({ text: 'Я никогда не врал коллегам о сроках', game: 'never', kind: 'never' }).reason, 'redundant-prefix');
  assert.equal(validateCandidateCard({ text: 'Расскажи **жирный** секрет?', game: 'tod', kind: 'truth' }).reason, 'markup');

  const existing = ['Какую самую бесполезную покупку за последний год ты оправдываешь перед собой?'];
  assert.equal(
    validateCandidateCard({
      text: 'Какую бесполезную покупку за последний год ты до сих пор оправдываешь?',
      game: 'tod',
      kind: 'truth',
      existingTexts: existing
    }).reason,
    'similar'
  );
  assert.ok(jaccardSimilarity(existing[0], 'Какую бесполезную покупку за последний год ты до сих пор оправдываешь?') >= 0.58);

  const good = validateCandidateCard({
    text: 'За какое маленькое обещание самому себе тебе до сих пор неловко?',
    game: 'tod',
    kind: 'truth',
    tone: 'deep',
    existingTexts: existing
  });
  assert.equal(good.ok, true);
});

test('runCardFactoryBatch runs two-pass Generator -> Code Filter -> Judge -> D1 insert', async () => {
  const db = createMockDb([
    { id: 'seed-1', game: 'tod', tier: 'party', kind: 'truth', tone: 'light', text: 'Какой фильм ты пересматривал десять раз?', norm_text: 'какой фильм ты пересматривал десять раз', is_adult: 0, status: 'active' }
  ]);
  const calls = [];
  const mockFetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body.messages[1].content);
    const content = calls.length === 1
      ? JSON.stringify([
          'Бывало ли, что ты прогуливал работу?',
          'Покажи количество открытых вкладок в браузере.',
          'О какой импульсивной идее ты долго жалел, но всё равно повторил бы ради адреналина?',
          'Какое странное правило твоей семьи до сих пор кажется тебе единственно верным?'
        ])
      : JSON.stringify([
          { i: 0, score: 9.0, ok: true },
          { i: 1, score: 6.0, ok: false }
        ]);
    return {
      ok: true,
      async json() {
        return { choices: [{ message: { content } }] };
      }
    };
  };

  const report = await runCardFactoryBatch({
    env: { LLM_API_KEY: 'test-key' },
    db,
    game: 'tod',
    tier: 'party',
    kind: 'truth',
    fetchImpl: mockFetch,
    random: () => 0
  });

  assert.equal(calls.length, 2);
  assert.equal(report.generatedCount, 4);
  assert.equal(report.passedValidator, 2);
  assert.equal(report.acceptedCount, 1);
  assert.equal(db.cards.length, 2);
  assert.equal(db.logs.length, 1);
});

test('Worker API handles CORS, ping, filtered cards without totals, tone alternation, and admin auth', async () => {
  const db = createMockDb([
    { id: 't1', game: 'tod', tier: 'party', kind: 'truth', tone: 'deep', text: 'Первый глубокий вопрос про принципы?', norm_text: '1', is_adult: 0, status: 'active' },
    { id: 't2', game: 'tod', tier: 'party', kind: 'truth', tone: 'deep', text: 'Второй глубокий вопрос про зависть?', norm_text: '2', is_adult: 0, status: 'active' },
    { id: 't3', game: 'tod', tier: 'party', kind: 'truth', tone: 'light', text: 'Какая песня всегда поднимает настроение?', norm_text: '3', is_adult: 0, status: 'active' },
    { id: 't4', game: 'tod', tier: 'party', kind: 'truth', tone: 'story', text: 'Расскажи про самую нелепую отмазку?', norm_text: '4', is_adult: 0, status: 'active' },
    { id: 'h1', game: 'tod', tier: 'hot', kind: 'truth', tone: 'deep', text: 'Острый взрослый вопрос без клише?', norm_text: '5', is_adult: 1, status: 'active' }
  ]);
  const env = {
    DB: db,
    ADMIN_TOKEN: 'secret-admin',
    ALLOWED_ORIGINS: 'https://spiritsadness.github.io'
  };

  const pingRes = await worker.fetch(new Request('https://api.unify.test/v1/ping', {
    method: 'POST',
    headers: { Origin: 'https://spiritsadness.github.io' }
  }), env);
  assert.equal(pingRes.status, 200);
  assert.equal(pingRes.headers.get('Access-Control-Allow-Origin'), 'https://spiritsadness.github.io');

  const cardsRes = await worker.fetch(new Request('https://api.unify.test/v1/cards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ game: 'tod', heat: 'party', kind: 'truth', excludeIds: ['t2'], limit: 10 })
  }), env);
  const payload = await cardsRes.json();
  assert.equal(payload.ok, true);
  assert.equal('total' in payload, false);
  assert.equal(payload.cards.some(c => c.id === 't2'), false);
  assert.equal(payload.cards.length, 3);
  assert.deepEqual(payload.cards.map(c => c.tone), ['light', 'story', 'deep']);

  const famHotRes = await worker.fetch(new Request('https://api.unify.test/v1/cards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ game: 'tod', heat: 'hot', kind: 'truth', hideAdult: true })
  }), env);
  assert.deepEqual((await famHotRes.json()).cards, []);

  const unauthRes = await worker.fetch(new Request('https://api.unify.test/admin/stats'), env);
  assert.equal(unauthRes.status, 401);

  const authRes = await worker.fetch(new Request('https://api.unify.test/admin/stats', {
    headers: { Authorization: 'Bearer secret-admin' }
  }), env);
  assert.equal(authRes.status, 200);
  assert.equal((await authRes.json()).ok, true);
});
