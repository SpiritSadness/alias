/**
 * Exports Игролампа's curated local decks (ToD 164 + Never 150 + Alias words)
 * into an idempotent backend/seed.sql file for Cloudflare D1.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOD_PROMPTS } from '../../src/data/tod-prompts.js';
import { NEVER_PROMPTS } from '../../src/data/never-prompts.js';
import { WORDS } from '../../words.js';
import { normalizeText } from '../src/card-quality.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT_FILE = path.join(ROOT_DIR, 'backend', 'seed.sql');

function sqlStr(value) {
  if (value === null || value === undefined) return 'NULL';
  return `'${String(value).replace(/'/g, "''")}'`;
}

async function run() {
  const now = Date.now();
  const lines = ['-- Auto-generated idempotent seed for Игролампа D1'];
  let todCount = 0;
  let neverCount = 0;
  let aliasCount = 0;

  for (const heat of ['chill', 'party', 'hot']) {
    const isAdult = heat === 'hot' ? 1 : 0;
    for (const kind of ['truth', 'dare']) {
      for (const card of TOD_PROMPTS[heat][kind] || []) {
        const tone = kind === 'truth' ? card.tone || null : null;
        lines.push(
          `INSERT OR IGNORE INTO cards (id, game, tier, kind, tone, angle, topic, text, norm_text, is_adult, quality_score, source, status, created_at) VALUES (${sqlStr(card.id)}, 'tod', ${sqlStr(heat)}, ${sqlStr(kind)}, ${sqlStr(tone)}, NULL, NULL, ${sqlStr(card.text)}, ${sqlStr(normalizeText(card.text))}, ${isAdult}, 9.0, 'seed', 'active', ${now});`
        );
        todCount += 1;
      }
    }
  }
  for (const card of TOD_PROMPTS.fants || []) {
    lines.push(
      `INSERT OR IGNORE INTO cards (id, game, tier, kind, tone, angle, topic, text, norm_text, is_adult, quality_score, source, status, created_at) VALUES (${sqlStr(card.id)}, 'tod', 'fants', 'fant', NULL, NULL, NULL, ${sqlStr(card.text)}, ${sqlStr(normalizeText(card.text))}, 0, 9.0, 'seed', 'active', ${now});`
    );
    todCount += 1;
  }

  for (const vibe of ['company', 'life', 'spicy']) {
    const isAdult = vibe === 'spicy' ? 1 : 0;
    for (const card of NEVER_PROMPTS[vibe] || []) {
      lines.push(
        `INSERT OR IGNORE INTO cards (id, game, tier, kind, tone, angle, topic, text, norm_text, is_adult, quality_score, source, status, created_at) VALUES (${sqlStr(card.id)}, 'never', ${sqlStr(vibe)}, 'never', NULL, NULL, NULL, ${sqlStr(card.text)}, ${sqlStr(normalizeText(card.text))}, ${isAdult}, 9.0, 'seed', 'active', ${now});`
      );
      neverCount += 1;
    }
  }

  for (let i = 0; i < WORDS.length; i++) {
    const w = WORDS[i];
    const id = `aw_${i + 1}`;
    const tier = w.category || 'everyday';
    const isAdult = tier === 'adult' ? 1 : 0;
    lines.push(
      `INSERT OR IGNORE INTO cards (id, game, tier, kind, tone, angle, topic, text, norm_text, is_adult, quality_score, source, status, created_at) VALUES (${sqlStr(id)}, 'alias', ${sqlStr(tier)}, 'word', NULL, NULL, NULL, ${sqlStr(w.text)}, ${sqlStr(normalizeText(w.text))}, ${isAdult}, 8.5, 'seed', 'active', ${now});`
    );
    aliasCount += 1;
  }

  await fs.writeFile(OUT_FILE, `${lines.join('\n')}\n`, 'utf8');
  console.log(`[seed] Wrote ${OUT_FILE}: tod=${todCount}, never=${neverCount}, alias=${aliasCount}`);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
