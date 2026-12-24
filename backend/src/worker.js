/**
 * Игролампа Content API (Cloudflare Worker + D1).
 * Endpoints:
 *   POST /v1/ping        - lightweight connectivity probe
 *   POST /v1/cards       - filtered non-repeating batch draw (no database totals leaked)
 *   POST /admin/generate - Bearer ADMIN_TOKEN trigger for the anti-conveyor card factory
 *   GET  /admin/stats    - Bearer ADMIN_TOKEN bucket counts and recent factory runs
 */

import { runCardFactoryBatch } from './factory.js';

const CRON_BUCKETS = Object.freeze([
  { game: 'tod', tier: 'chill', kind: 'truth' },
  { game: 'tod', tier: 'chill', kind: 'dare' },
  { game: 'tod', tier: 'party', kind: 'truth' },
  { game: 'tod', tier: 'party', kind: 'dare' },
  { game: 'tod', tier: 'hot', kind: 'truth' },
  { game: 'tod', tier: 'hot', kind: 'dare' },
  { game: 'tod', tier: 'fants', kind: 'fant' },
  { game: 'never', tier: 'company', kind: 'never' },
  { game: 'never', tier: 'life', kind: 'never' },
  { game: 'never', tier: 'spicy', kind: 'never' }
]);

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = String(env?.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const allowOrigin = !allowed.length || allowed.includes('*')
    ? '*'
    : allowed.includes(origin)
      ? origin
      : '';
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
    'Cache-Control': 'no-store'
  };
  if (allowOrigin) headers['Access-Control-Allow-Origin'] = allowOrigin;
  return headers;
}

function jsonResponse(payload, status, request, env) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request, env)
    }
  });
}

async function isAuthorizedAdmin(request, env) {
  const expected = String(env?.ADMIN_TOKEN || '').trim();
  if (!expected) return false;
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return false;
  const provided = auth.slice(7);
  const encoder = new TextEncoder();
  const [aHash, bHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(provided)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected))
  ]);
  if (typeof crypto.subtle.timingSafeEqual === 'function') {
    return crypto.subtle.timingSafeEqual(aHash, bHash);
  }
  const a = new Uint8Array(aHash);
  const b = new Uint8Array(bHash);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function alternateTruthTones(cards) {
  if (cards.length < 3) return cards;
  const byTone = { light: [], story: [], deep: [], other: [] };
  for (const c of cards) {
    if (c.tone && byTone[c.tone]) byTone[c.tone].push(c);
    else byTone.other.push(c);
  }
  const order = ['light', 'story', 'deep', 'other'];
  const result = [];
  let cursor = 0;
  let remaining = cards.length;
  while (remaining > 0) {
    let picked = false;
    for (let step = 0; step < order.length; step++) {
      const key = order[(cursor + step) % order.length];
      if (byTone[key].length) {
        result.push(byTone[key].shift());
        remaining -= 1;
        cursor = (cursor + step + 1) % order.length;
        picked = true;
        break;
      }
    }
    if (!picked) break;
  }
  return result;
}

async function handleDrawCards(request, env) {
  const body = await request.json().catch(() => ({}));
  const game = ['tod', 'never', 'alias'].includes(body?.game) ? body.game : 'tod';
  const hideAdult = Boolean(body?.hideAdult);
  const limit = Math.min(30, Math.max(1, Number(body?.limit) || 16));
  const excludeIds = Array.isArray(body?.excludeIds)
    ? body.excludeIds.filter(id => typeof id === 'string' && id.length <= 64).slice(-80)
    : [];

  const clauses = ["game = ?", "status = 'active'"];
  const params = [game];

  if (hideAdult) {
    clauses.push('is_adult = 0');
  }

  if (game === 'tod') {
    const kind = ['truth', 'dare', 'fant'].includes(body?.kind) ? body.kind : 'truth';
    const heat = kind === 'fant'
      ? 'fants'
      : ['chill', 'party', 'hot'].includes(body?.heat || body?.tier)
        ? (body.heat || body.tier)
        : 'party';
    if (hideAdult && heat === 'hot') {
      return jsonResponse({ ok: true, cards: [], hasMore: false }, 200, request, env);
    }
    clauses.push('tier = ?', 'kind = ?');
    params.push(heat, kind);
  } else if (game === 'never') {
    const vibe = ['company', 'life', 'spicy', 'all'].includes(body?.vibe || body?.tier)
      ? (body.vibe || body.tier)
      : 'company';
    if (hideAdult && vibe === 'spicy') {
      return jsonResponse({ ok: true, cards: [], hasMore: false }, 200, request, env);
    }
    if (vibe !== 'all') {
      clauses.push('tier = ?');
      params.push(vibe);
    }
    clauses.push("kind = 'never'");
  } else {
    if (typeof body?.tier === 'string' && body.tier) {
      clauses.push('tier = ?');
      params.push(body.tier.slice(0, 32));
    }
    clauses.push("kind = 'word'");
  }

  if (excludeIds.length) {
    const placeholders = excludeIds.map(() => '?').join(',');
    clauses.push(`id NOT IN (${placeholders})`);
    params.push(...excludeIds);
  }

  const sql = `SELECT id, game, tier, kind, tone, text, is_adult
               FROM cards
               WHERE ${clauses.join(' AND ')}
               ORDER BY quality_score DESC, RANDOM()
               LIMIT ?`;
  const res = await env.DB.prepare(sql).bind(...params, limit + 1).all();
  const rows = Array.isArray(res?.results) ? res.results : [];
  const hasMore = rows.length > limit;
  let cards = rows.slice(0, limit).map(r => ({
    id: r.id,
    heat: r.game === 'tod' && r.kind !== 'fant' ? r.tier : undefined,
    vibe: r.game === 'never' ? r.tier : undefined,
    kind: r.kind,
    tone: r.tone || undefined,
    text: r.text
  }));

  if (game === 'tod' && cards[0]?.kind === 'truth') {
    cards = alternateTruthTones(cards);
  }

  return jsonResponse({ ok: true, cards, hasMore }, 200, request, env);
}

async function handleAdminStats(request, env) {
  if (!(await isAuthorizedAdmin(request, env))) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401, request, env);
  }
  const counts = await env.DB
    .prepare(
      `SELECT game, tier, kind, status, COUNT(*) AS cnt
       FROM cards
       GROUP BY game, tier, kind, status
       ORDER BY game, tier, kind`
    )
    .all();
  const logs = await env.DB
    .prepare(
      `SELECT game, tier, kind, angle, topic, generated_count, passed_validator, accepted_count, model, created_at
       FROM generation_log
       ORDER BY created_at DESC
       LIMIT 20`
    )
    .all();
  return jsonResponse({
    ok: true,
    buckets: counts?.results || [],
    recentRuns: logs?.results || []
  }, 200, request, env);
}

async function pickSmallestCronBucket(db) {
  const countsRes = await db
    .prepare(`SELECT game, tier, kind, COUNT(*) AS cnt FROM cards WHERE status = 'active' GROUP BY game, tier, kind`)
    .all();
  const map = new Map();
  for (const r of countsRes?.results || []) {
    map.set(`${r.game}:${r.tier}:${r.kind}`, Number(r.cnt) || 0);
  }
  let chosen = CRON_BUCKETS[0];
  let minCount = Infinity;
  for (const b of CRON_BUCKETS) {
    const cnt = map.get(`${b.game}:${b.tier}:${b.kind}`) || 0;
    if (cnt < minCount) {
      minCount = cnt;
      chosen = b;
    }
  }
  return chosen;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }
    if (request.method === 'POST' && url.pathname === '/v1/ping') {
      return jsonResponse({ ok: true, ts: Date.now() }, 200, request, env);
    }
    if (request.method === 'POST' && url.pathname === '/v1/cards') {
      try {
        return await handleDrawCards(request, env);
      } catch (err) {
        console.error(JSON.stringify({ message: 'draw-failed', error: err instanceof Error ? err.message : String(err) }));
        return jsonResponse({ ok: false, error: 'draw-failed' }, 500, request, env);
      }
    }
    if (request.method === 'POST' && url.pathname === '/admin/generate') {
      if (!(await isAuthorizedAdmin(request, env))) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401, request, env);
      }
      try {
        const body = await request.json().catch(() => ({}));
        const report = await runCardFactoryBatch({
          env,
          db: env.DB,
          game: body.game || 'tod',
          tier: body.tier || 'party',
          kind: body.kind || 'truth',
          candidateCount: Math.min(24, Math.max(6, Number(body.candidateCount) || 18)),
          keepMax: Math.min(12, Math.max(2, Number(body.keepMax) || 10))
        });
        console.log(JSON.stringify({ message: 'factory-run', ...report }));
        return jsonResponse({ ok: true, ...report }, 200, request, env);
      } catch (err) {
        console.error(JSON.stringify({ message: 'factory-failed', error: err instanceof Error ? err.message : String(err) }));
        return jsonResponse({ ok: false, error: 'factory-failed' }, 500, request, env);
      }
    }
    if (request.method === 'GET' && url.pathname === '/admin/stats') {
      return handleAdminStats(request, env);
    }
    return jsonResponse({ ok: false, error: 'not-found' }, 404, request, env);
  },

  async scheduled(_event, env, ctx) {
    if (!env?.LLM_API_KEY) return;
    ctx.waitUntil((async () => {
      try {
        const target = await pickSmallestCronBucket(env.DB);
        const report = await runCardFactoryBatch({ env, db: env.DB, ...target, candidateCount: 18, keepMax: 10 });
        console.log(JSON.stringify({ message: 'cron-factory-run', ...report }));
      } catch (err) {
        console.error(JSON.stringify({ message: 'cron-factory-failed', error: err instanceof Error ? err.message : String(err) }));
      }
    })());
  }
};
