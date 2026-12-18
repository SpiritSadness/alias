import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOD_PROMPTS } from '../src/data/tod-prompts.js?v=46';
import {
  createTodDeck, buildTodPlayers, totalTodDeckSize,
  extractAliasRosterNames, extractUnifyNames
} from '../src/services/tod-deck.js?v=46';
import { NEVER_PROMPTS } from '../src/data/never-prompts.js?v=46';
import { createNeverDeck, totalNeverDeckSize } from '../src/services/never-deck.js?v=46';
import { createUnifySceneEngine } from '../src/ui/unify-scene.js?v=46';
import { createInitialDraft } from '../src/engine/game-state.js?v=46';
import { handleSetupAction } from '../src/controllers/setup-actions.js?v=46';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val))
  };
}

test('TOD_PROMPTS contains rich unique curated deck (>= 140 cards across chill, party, hot, fants)', () => {
  const allCards = [];
  for (const heat of ['chill', 'party', 'hot']) {
    assert.ok(Array.isArray(TOD_PROMPTS[heat]?.truth) && TOD_PROMPTS[heat].truth.length >= 20, `${heat}.truth >= 20`);
    assert.ok(Array.isArray(TOD_PROMPTS[heat]?.dare) && TOD_PROMPTS[heat].dare.length >= 20, `${heat}.dare >= 20`);
    allCards.push(...TOD_PROMPTS[heat].truth, ...TOD_PROMPTS[heat].dare);
  }
  assert.ok(Array.isArray(TOD_PROMPTS.fants) && TOD_PROMPTS.fants.length >= 16, 'fants >= 16');
  allCards.push(...TOD_PROMPTS.fants);

  assert.equal(allCards.length, totalTodDeckSize());
  assert.ok(allCards.length >= 140, `Expected >= 140 cards, got ${allCards.length}`);

  const ids = new Set();
  const texts = new Set();
  for (const c of allCards) {
    assert.ok(c.id && typeof c.id === 'string');
    assert.ok(c.text && c.text.trim().length >= 12, `Prompt too short: ${c.id}`);
    assert.ok(!ids.has(c.id), `Duplicate ID: ${c.id}`);
    assert.ok(!texts.has(c.text.trim()), `Duplicate text: ${c.text}`);
    ids.add(c.id);
    texts.add(c.text.trim());
  }
});

test('createTodDeck draws without repeats, persists seen + custom cards, and cycles safely', () => {
  const storage = createMemoryStorage();
  const deck = createTodDeck({ storage, random: () => 0.37 });
  const chillTruthTotal = TOD_PROMPTS.chill.truth.length;
  const drawnIds = new Set();

  let prevId = null;
  for (let i = 0; i < chillTruthTotal; i++) {
    const res = deck.draw({ heat: 'chill', kind: 'truth', excludeId: prevId });
    assert.ok(res.card?.id);
    assert.notEqual(res.card.id, prevId);
    assert.equal(res.cycled, false);
    assert.equal(res.remaining, chillTruthTotal - i - 1);
    assert.ok(!drawnIds.has(res.card.id));
    drawnIds.add(res.card.id);
    prevId = res.card.id;
  }

  const wrapped = deck.draw({ heat: 'chill', kind: 'truth', excludeId: prevId });
  assert.equal(wrapped.cycled, true);
  assert.notEqual(wrapped.card.id, prevId);

  const customAdded = deck.addCustomCard({ heat: 'party', kind: 'dare', text: 'Станцуй под выбранный друзьями трек 15 секунд' });
  assert.ok(customAdded?.id);
  assert.equal(deck.getCustomCards('party').length, 1);

  const restored = createTodDeck({ storage, random: () => 0.5 });
  assert.equal(restored.getCustomCards('party').length, 1);
  assert.equal(restored.getStats().customTotal, 1);
  assert.equal(restored.getStats().party.total, TOD_PROMPTS.party.truth.length + TOD_PROMPTS.party.dare.length + 1);

  assert.equal(restored.removeCustomCard(customAdded.id), true);
  assert.equal(restored.getStats().customTotal, 0);

  restored.reset('chill');
  assert.equal(restored.getStats().chill.fresh, restored.getStats().chill.total);
});

test('NEVER_PROMPTS & createNeverDeck deliver 150 unique cards across vibes plus custom cards', () => {
  const all = [];
  for (const vibe of ['company', 'life', 'spicy']) {
    assert.ok(Array.isArray(NEVER_PROMPTS[vibe]) && NEVER_PROMPTS[vibe].length >= 50, `${vibe} >= 50`);
    all.push(...NEVER_PROMPTS[vibe]);
  }
  assert.equal(all.length, totalNeverDeckSize());
  assert.equal(all.length, 150);

  const ids = new Set();
  const texts = new Set();
  for (const item of all) {
    assert.ok(!ids.has(item.id), `Duplicate never card id ${item.id}`);
    assert.ok(!texts.has(item.text.trim()), `Duplicate never card text ${item.text}`);
    ids.add(item.id);
    texts.add(item.text.trim());
  }

  const storage = createMemoryStorage();
  const deck = createNeverDeck({ storage, random: () => 0.23 });
  const companyCount = NEVER_PROMPTS.company.length;
  const seenCompany = new Set();
  let lastId = null;
  for (let i = 0; i < companyCount; i++) {
    const res = deck.draw({ vibe: 'company', excludeId: lastId });
    assert.equal(res.cycled, false);
    assert.ok(!seenCompany.has(res.card.id));
    seenCompany.add(res.card.id);
    lastId = res.card.id;
  }
  const wrapRes = deck.draw({ vibe: 'company', excludeId: lastId });
  assert.equal(wrapRes.cycled, true);
  assert.notEqual(wrapRes.card.id, lastId);

  const customAdded = deck.addCustomCard({ vibe: 'spicy', text: 'Я никогда не… пел в душе как на концерте' });
  assert.equal(customAdded.text, 'пел в душе как на концерте');

  const restored = createNeverDeck({ storage, random: () => 0.5 });
  assert.equal(restored.getStats().customTotal, 1);
  assert.equal(restored.getStats().spicy.total, NEVER_PROMPTS.spicy.length + 1);
  assert.equal(restored.getStats().life.fresh, NEVER_PROMPTS.life.length);
  assert.equal(restored.removeCustomCard(customAdded.id), true);
  assert.equal(restored.getStats().customTotal, 0);
  restored.reset('company');
  assert.equal(restored.getStats().company.fresh, NEVER_PROMPTS.company.length);
});

test('Company roster sharing between Unify and Alias ignores generic defaults cleanly', () => {
  const blankDraft = createInitialDraft();
  assert.deepEqual(extractAliasRosterNames(blankDraft), []);

  const namedDraft = createInitialDraft();
  namedDraft.teams[0].players = ['Макс', 'Вика'];
  namedDraft.teams[1].players = ['Олег', 'Ира'];
  assert.deepEqual(extractAliasRosterNames(namedDraft), ['Макс', 'Вика', 'Олег', 'Ира']);

  const unify = extractUnifyNames([{ name: ' Артём ' }, { name: '' }, { name: 'Лиза' }, { name: 'артём' }]);
  assert.deepEqual(unify, ['Артём', 'Лиза']);

  const targetDraft = createInitialDraft();
  const handled = handleSetupAction({
    action: 'alias-import-tod',
    button: { dataset: {} },
    draft: targetDraft,
    root: {},
    wordPool: {},
    render: () => {},
    persistUi: () => {},
    unifyPlayers: ['Макс', 'Вика', 'Егор']
  });
  assert.equal(handled, true);
  assert.deepEqual(targetDraft.participants.map(p => p.name), ['Макс', 'Вика', 'Егор']);
  assert.deepEqual(targetDraft.teams[0].players, ['Макс', 'Егор']);
  assert.deepEqual(targetDraft.teams[1].players, ['Вика', 'Игрок 4']);
});

test('buildTodPlayers builds neutral >=2 slots and assigns distinct palette colors', () => {
  const defaults = buildTodPlayers([]);
  assert.equal(defaults.length, 3);
  assert.deepEqual(defaults.map(p => p.label), ['Игрок 1', 'Игрок 2', 'Игрок 3']);

  const oneNamed = buildTodPlayers([{ name: 'Олег' }]);
  assert.equal(oneNamed.length, 2);
  assert.deepEqual(oneNamed.map(p => p.label), ['Олег', 'Игрок 2']);

  const blankSecond = buildTodPlayers([{ name: '  Лена  ' }, { name: '   ' }]);
  assert.deepEqual(blankSecond.map(p => p.label), ['Лена', 'Игрок 2']);
  assert.ok(blankSecond[0].color && blankSecond[0].slice && blankSecond[0].sliceHi);
});

test('Alias default roster and header back navigation are neutral and Unify-connected', async () => {
  const draft = createInitialDraft();
  assert.deepEqual(draft.participants.map(p => p.name), ['Игрок 1', 'Игрок 2', 'Игрок 3']);
  assert.deepEqual(draft.teams.flatMap(t => t.players), ['Игрок 1', 'Игрок 2', 'Игрок 3', 'Игрок 4']);

  const domSrc = await fs.readFile(path.join(ROOT_DIR, 'src/ui/dom.js'), 'utf8');
  assert.match(domSrc, /data-action="back-unify"/);
  assert.match(domSrc, /‹ Unify/);
});

test('createUnifySceneEngine handles 2D Lakeside world transition and Never Have I Ever hitboxes cleanly', () => {
  const events = [];
  const engine = createUnifySceneEngine({
    spawnParticles: (x, y, tone) => events.push(['particles', tone]),
    spawnBubble: (x, y, kind) => events.push(['bubble', kind])
  });

  const ctx = {
    fillStyle: '',
    globalAlpha: 1,
    save() {},
    restore() {},
    fillRect() {},
    createRadialGradient() { return { addColorStop() {} }; }
  };

  engine.transitionTo({ x: 0, y: 1 }, 0);
  assert.deepEqual(engine.getWorldPos(), { x: 0, y: 1 });
  assert.equal(engine.isAliasSettled(), false);

  engine.setTodState({
    screen: 'never-play',
    players: [{ label: 'Макс', color: '#e86858', sliceHi: '#b8393c' }, { label: 'Вика', color: '#58b8e8', sliceHi: '#346da3' }],
    handsCount: 1,
    victim: 'Макс',
    neverVibe: 'spicy'
  });
  engine.advanceTimers(0.05, false);
  engine.drawWorld(ctx, 240, 420, 0.016, 1.5, false, false);

  const hitWater = engine.interactAtVirtual(120, 140, 240, 420);
  assert.equal(hitWater, 'water');
  assert.ok(events.some(([t, v]) => t === 'particles' && v === 'frost'));
  assert.ok(events.some(([t, v]) => t === 'bubble' && v === 'note'));
});
