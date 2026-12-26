import { MENU_MUSIC_TRACKS } from '../src/services/menu-music-tracks.js?v=93';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { TOD_PROMPTS } from '../src/data/tod-prompts.js?v=82';
import { createTodDeck, totalTodDeckSize } from '../src/services/tod-deck.js?v=82';
import { buildCompanySeats, extractCompanyNames, formatCompanySummary } from '../src/services/company-roster.js?v=82';
import { NEVER_PROMPTS } from '../src/data/never-prompts.js?v=82';
import { createNeverDeck, totalNeverDeckSize } from '../src/services/never-deck.js?v=82';
import { createUnifySceneEngine } from '../src/ui/unify-scene.js?v=86';
import { createInitialDraft } from '../src/engine/game-state.js?v=82';
import {
  applyCompanyToAliasDraft, shuffleAliasTeams, hasOnlyGenericAliasPlayers
} from '../src/controllers/setup-actions.js?v=87';
import { createAppSettings } from '../src/services/app-settings.js?v=86';
import { createContentProvider, ONLINE_CACHE_STORAGE_KEY } from '../src/services/content-provider.js?v=82';
import { createEntitlementService, UNIFY_PLANS } from '../src/services/entitlements.js?v=87';
import { createWakeLockManager } from '../src/services/wake-lock.js?v=82';
import { encodeCustomDeck, decodeCustomDeck } from '../src/services/deck-share.js?v=87';
import { createPartyGamesController, COMPANY_PLAYERS_STORAGE_KEY } from '../src/controllers/party-games-controller.js?v=87';
import { createCardDeck } from '../src/services/card-deck.js?v=82';
import { UNIFY_GAMES, findGameByOpenAction, findGameByView, resolveWorldPosForView, isUnifyPartyView } from '../src/games/registry.js?v=86';
import { isCapacitorNative, bindNativeBackButton } from '../src/services/native-bridge.js?v=82';
import { createWordPool } from '../src/services/word-pool.js?v=82';
import { WORDS } from '../words.js?v=82';
import { renderHomeView } from '../src/ui/home-view.js?v=87';
import { renderSetupView } from '../src/ui/setup-view.js?v=87';
import { renderWordsView } from '../src/ui/words-view.js?v=87';
import {
  renderUnifyHubView,
  renderTodSetupView,
  renderTodPlayView,
  renderNeverSetupView,
  renderNeverPlayView
} from '../src/ui/unify-view.js?v=87';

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
  assert.ok(Array.isArray(TOD_PROMPTS.fants) && TOD_PROMPTS.fants.length >= 36, 'fants >= 36');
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
    assert.doesNotMatch(c.text, /\*\*/, `No raw markdown bold in card ${c.id}`);
    assert.doesNotMatch(
      c.text,
      /(?:вкладк|шагомер|процент\w* заряд|обои|стикер|мессенджер|статус в|историю поиска|галере[ияю]|экранное время|корзин\w* маркетплейс|стакан вод|налива\w* напит|тост\b|поменяйся местами|в теле игрока|за этим столом|этой комнат|салфетк)/i,
      `Banned cliché/phone/table pattern in ${c.id}: ${c.text}`
    );
  }

  // Truths carry tone tags ('light' | 'story' | 'deep') and avoid yes/no openers
  const validTones = new Set(['light', 'story', 'deep']);
  for (const heat of ['chill', 'party', 'hot']) {
    const toneCounts = { light: 0, story: 0, deep: 0 };
    for (const c of TOD_PROMPTS[heat].truth) {
      assert.ok(validTones.has(c.tone), `Missing/invalid tone on ${c.id}: ${c.tone}`);
      toneCounts[c.tone] += 1;
      assert.doesNotMatch(
        c.text.trim(),
        /^(?:бывало ли|приходилось ли|веришь ли|смог\(ла\) бы|есть ли у тебя|хотел\(а\) бы)/i,
        `Yes/no opener in truth ${c.id}: ${c.text}`
      );
    }
    assert.ok(toneCounts.light >= 4 && toneCounts.story >= 4 && toneCounts.deep >= 4, `Balanced tones required for ${heat}`);
  }
});

test('createTodDeck alternates Truth tones across consecutive draws', () => {
  const deck = createTodDeck({ storage: createMemoryStorage(), random: () => 0 });
  let prevTone = null;
  let alternated = 0;
  for (let i = 0; i < 12; i++) {
    const { card } = deck.draw({ heat: 'hot', kind: 'truth' });
    if (prevTone && card.tone !== prevTone) alternated += 1;
    prevTone = card.tone;
  }
  assert.equal(alternated, 11);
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

test('Company roster utilities preserve all seat labels, build neutral seats, and format hub summaries', () => {
  const unify = extractCompanyNames([{ name: ' Артём ' }, { name: '' }, { name: 'Лиза' }, { name: 'артём' }]);
  assert.deepEqual(unify, ['Артём', 'Игрок 2', 'Лиза', 'артём']);

  assert.deepEqual(formatCompanySummary([]), {
    title: '+ Добавить друзей',
    subtitle: 'Один раз — для всех игр'
  });
  assert.deepEqual(formatCompanySummary([{ name: 'Макс' }, { name: 'Вика' }]), {
    title: 'Макс, Вика',
    subtitle: '2 игрока · Изменить'
  });

  const targetDraft = createInitialDraft();
  assert.equal(applyCompanyToAliasDraft(targetDraft, ['Макс', 'Вика', 'Егор']), true);
  assert.deepEqual(targetDraft.participants.map(p => p.name), ['Макс', 'Вика', 'Егор']);
  assert.deepEqual(targetDraft.teams[0].players, ['Макс', 'Егор']);
  assert.deepEqual(targetDraft.teams[1].players, ['Вика', 'Игрок 4']);
});

test('buildCompanySeats preserves actual row count and assigns distinct palette colors', () => {
  const defaults = buildCompanySeats([]);
  assert.equal(defaults.length, 3);
  assert.deepEqual(defaults.map(p => p.label), ['Игрок 1', 'Игрок 2', 'Игрок 3']);

  const oneNamed = buildCompanySeats([{ name: 'Олег' }]);
  assert.equal(oneNamed.length, 1);
  assert.deepEqual(oneNamed.map(p => p.label), ['Олег']);

  const blankSecond = buildCompanySeats([{ name: '  Лена  ' }, { name: '   ' }]);
  assert.deepEqual(blankSecond.map(p => p.label), ['Лена', 'Игрок 2']);
  assert.ok(blankSecond[0].color && blankSecond[0].slice && blankSecond[0].sliceHi);
});

test('Alias default roster and header back navigation are neutral and Unify-connected', async () => {
  const draft = createInitialDraft();
  assert.deepEqual(draft.participants.map(p => p.name), ['Игрок 1', 'Игрок 2', 'Игрок 3']);
  assert.deepEqual(draft.teams.flatMap(t => t.players), ['Игрок 1', 'Игрок 2', 'Игрок 3', 'Игрок 4']);

  const domSrc = await fs.readFile(path.join(ROOT_DIR, 'src/ui/dom.js'), 'utf8');
  assert.match(domSrc, /data-action="back-unify"/);
  assert.match(domSrc, /‹ К играм/);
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
    players: [{ id:'seat-1', label: 'Макс', color: '#e86858', sliceHi: '#b8393c' }, { id:'seat-2', label: 'Вика', color: '#58b8e8', sliceHi: '#346da3' }],
    handsCount: 1,
    victimId: 'seat-1',
    neverVibe: 'spicy'
  });
  engine.advanceTimers(0.05, false);
  engine.drawWorld(ctx, 240, 420, 0.016, 1.5, false, false);

  // The old expansive water hitbox gave an effect in empty space. Require a tap
  // on the visible ripple rendered at (130,150), with the former blank point inert.
  assert.equal(engine.interactAtVirtual(120, 140, 240, 420), null);
  assert.equal(events.length, 0);
  const hitWater = engine.interactAtVirtual(130, 150, 240, 420);
  assert.equal(hitWater, 'water');
  assert.ok(events.some(([t, v]) => t === 'particles' && v === 'frost'));
  assert.ok(events.some(([t, v]) => t === 'bubble' && v === 'note'));
});

test('ToD & Never views expose clear rules summaries and inherit mood colors for sound buttons cleanly', async () => {
  const todState = {
    heat: 'chill',
    turnMode: 'wheel',
    wheelAngle: 0,
    spinning: false,
    chosenIdx: 0,
    promptKind: '',
    promptText: '',
    timerEnabled: false,
    players: []
  };
  const neverState = { vibe: 'spicy', text: 'не спал на паре', handsCount: 1, victim: '' };

  for (const html of [renderTodSetupView({ tod: todState }), renderTodPlayView({ tod: todState })]) {
    assert.match(html, /data-action="open-tod-info"/);
    assert.match(html, /id="tod-info-dialog"/);
    assert.match(html, /class="guide-kicker">Правда или действие</);
    assert.match(html, /Штрафной фант/);
    assert.match(html, /class="unify-mini-btn is-icon-only unify-sound-btn"/);
  }

  for (const html of [renderNeverSetupView({ never: neverState }), renderNeverPlayView({ never: neverState })]) {
    assert.match(html, /data-action="open-never-info"/);
    assert.match(html, /id="never-info-dialog"/);
    assert.match(html, /class="guide-kicker">Я никогда не…</);
    // Natural wrapping spans are presentation-only. Verify the exact text,
    // not the absence of safe inline markup inside a sentence.
    assert.match(html.replace(/<span class="natural-token">([^<]*)<\/span>/g, '$1'), /Если с вами такое было, поднимите руку. Если нет, оставьте её опущенной./);
    assert.match(html, /class="unify-mini-btn is-icon-only unify-sound-btn"/);
  }

  const css = await fs.readFile(path.join(ROOT_DIR, 'styles.css'), 'utf8');
  assert.doesNotMatch(css, /\.unify-sound-btn\s*\{[^}]*!important/);
  assert.doesNotMatch(css, /#unify-install-panel\s+p\s*\{/);
  assert.match(css, /dialog\.install-dialog\s+p\s*\{[^}]*color:\s*var\(--ink\)/);
});

test('AppSettings, Entitlements, WakeLock, and Family Mode filter work cleanly across all games', async () => {
  const storage = createMemoryStorage();
  const settings = createAppSettings({ storage });
  assert.deepEqual(settings.get(), {
    largeCards: false, calmMotion: false, guardExit: false,
    keepAwake: true,
    hapticsEnabled: true,
    hideAdult: false,
    offlineOnly: false,
    masterVolume: 70, buttonVolume: 25, effectsVolume: 55, ...(MENU_MUSIC_TRACKS.length ? {musicEnabled:true,musicVolume:40} : {})
  });
  settings.toggle('hideAdult');
  settings.set('hapticsEnabled', false);

  const reloaded = createAppSettings({ storage });
  assert.equal(reloaded.get().hideAdult, true);
  assert.equal(reloaded.get().hapticsEnabled, false);

  const entitlements = createEntitlementService({ storage });
  assert.equal(entitlements.getPlan(), UNIFY_PLANS.FREE);
  assert.equal(entitlements.hasFeature('core-games'), true);
  assert.equal(entitlements.hasFeature('custom-deck-share'), true);
  assert.equal(entitlements.hasFeature('online-rooms'), false);
  assert.ok(entitlements.getCatalog().length >= 4);

  let released = 0;
  let requests = 0;
  const doc = { hidden: false };
  const wl = createWakeLockManager({
    doc,
    nav: {
      wakeLock: {
        async request() {
          requests += 1;
          return { async release() { released += 1; } };
        }
      }
    }
  });
  wl.setActive(true);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(requests, 1);
  assert.equal(wl.isLocked(), true);
  wl.setEnabled(false);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(released, 1);
  assert.equal(wl.isLocked(), false);

  // Family 18+ filter verification across Never, ToD, Alias & UI views
  assert.equal(totalNeverDeckSize({ hideAdult: true }), NEVER_PROMPTS.company.length + NEVER_PROMPTS.life.length);
  assert.ok(totalTodDeckSize({ hideAdult: true }) < totalTodDeckSize({ hideAdult: false }));

  const deck = createNeverDeck({ storage, random: () => 0.99 });
  for (let i = 0; i < 12; i++) {
    const draw = deck.draw({ vibe: 'all', hideAdult: true });
    assert.notEqual(draw.card.vibe, 'spicy');
  }

  let hideAdultFlag = false;
  const controller = createPartyGamesController({
    storage,
    getHideAdult: () => hideAdultFlag
  });
  controller.tod.heat = 'hot';
  controller.never.vibe = 'spicy';
  hideAdultFlag = true;
  controller.enforceFamilyFilter();
  assert.equal(controller.tod.heat, 'party');
  assert.equal(controller.never.vibe, 'company');

  const wordPool = createWordPool(WORDS);
  const setupHtml = renderSetupView({ draft: createInitialDraft(), wordPool, hideAdult: true });
  assert.doesNotMatch(setupHtml, /value="adult"/);
  const wordsHtml = renderWordsView({ wordPool, hideAdult: true });
  assert.doesNotMatch(wordsHtml, /Набор 18\+/);
  assert.match(wordsHtml, /Без 18\+/);

  const hubHtml = renderUnifyHubView({
    settings: reloaded.get(),
    plusCatalog: entitlements.getCatalog()
  });
  assert.match(hubHtml, /id="unify-settings-dialog"/);
  assert.match(hubHtml, /open-unify-settings/);
  assert.match(hubHtml, /Скрывать темы 18\+/);
  assert.match(renderTodSetupView({ tod: controller.tod, hideAdult: true }), /^((?!data-heat="hot").)*$/s);
  assert.match(renderNeverSetupView({ never: controller.never, hideAdult: true }), /^((?!data-vibe="spicy").)*$/s);
});

test('Custom deck share codes encode/decode Cyrillic cards safely and deduplicate on import', () => {
  const storage = createMemoryStorage();
  const todDeck = createTodDeck({ storage });
  todDeck.addCustomCard({ heat: 'party', kind: 'truth', text: 'Какой самый неловкий подарок ты получал?' });
  const code = encodeCustomDeck({ game: 'tod', cards: todDeck.getCustomCards() });
  assert.ok(code.startsWith('UNIFY1:'), 'Same wire format as 1.3: old readers must accept new exports');

  const wrongGame = decodeCustomDeck(code, { expectedGame: 'never' });
  assert.equal(wrongGame.ok, false);
  assert.match(wrongGame.error, /Правды или действия/);

  const parsed = decodeCustomDeck(code, { expectedGame: 'tod' });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.cards[0].text, 'Какой самый неловкий подарок ты получал?');

  const otherDeck = createTodDeck({ storage: createMemoryStorage() });
  assert.deepEqual(otherDeck.importCustomCards(parsed.cards), { addedCount: 1, skippedCount: 0 });
  assert.deepEqual(otherDeck.importCustomCards(parsed.cards), { addedCount: 0, skippedCount: 1 });

  const bad = decodeCustomDeck('NOTACODE');
  assert.equal(bad.ok, false);
});

test('Unify Hub explains project & shared Company cleanly, and ToD pops Truth/Dare right after roulette', async () => {
  const hubHtml = renderUnifyHubView({
    companyPlayers: [{ name: 'Саша' }, { name: 'Катя' }]
  });
  assert.match(hubHtml, /Об Игролампе/);
  assert.match(hubHtml, /12 игр для компании на одном телефоне/);
  assert.match(hubHtml, /class="unify-company-bar"[^>]*data-action="open-company"/);
  assert.match(hubHtml, /Саша, Катя/);
  assert.match(hubHtml, /2 игрока · Изменить/);
  assert.match(hubHtml, /id="company-dialog"/);
  assert.match(hubHtml, /Кто сегодня играет\?/);
  assert.doesNotMatch(hubHtml, /unify-company-uses/);

  const emptyHubHtml = renderUnifyHubView({ companyPlayers: [], onboarding: true });
  assert.match(emptyHubHtml, /\+ Добавить друзей/);
  assert.match(emptyHubHtml, /data-action="company-skip"/);
  assert.match(emptyHubHtml, /data-action="company-done"/);

  const d = createInitialDraft();
  assert.equal(hasOnlyGenericAliasPlayers(d), true);
  assert.equal(applyCompanyToAliasDraft(d, ['Саша', 'Катя', 'Дима', 'Лера']), true);
  assert.equal(hasOnlyGenericAliasPlayers(d), false);
  assert.deepEqual(d.teams.map(t => t.players), [['Саша', 'Дима'], ['Катя', 'Лера']]);
  assert.equal(shuffleAliasTeams(d, { random: () => 0 }), true);
  assert.equal(d.teams.flatMap(t => t.players).sort().join(','), 'Дима,Катя,Лера,Саша');

  // ToD manual five-minute countdown timer appears on Truth, Dare & Fant without auto-starting
  const todSetupOn = renderTodSetupView({
    tod: { heat: 'party', turnMode: 'wheel', timerEnabled: true, customDraftKind: 'truth', players: [] }
  });
  assert.doesNotMatch(todSetupOn, /data-action="tod-toggle-timer"/);
  for (const kind of ['truth', 'dare', 'fant']) {
    const cardHtml = renderTodPlayView({
      tod: {
        heat: 'party', turnMode: 'wheel', wheelAngle: 0, spinning: false, revealing: false,
        wheelLanded: true, chosenIdx: 0, promptKind: kind, promptText: 'Test',
        timerEnabled: true, timerLeftSec: 300, timerRunning: false, players: []
      }
    });
    assert.match(cardHtml, /▶ 5:00/);
    assert.match(cardHtml, /aria-label="Запустить таймер, осталось 5:00"/);
  }

  const preSpinHtml = renderTodPlayView({
    tod: {
      heat: 'party',
      turnMode: 'wheel',
      wheelAngle: 0,
      spinning: false,
      revealing: false,
      wheelLanded: false,
      chosenIdx: 0,
      promptKind: '',
      promptText: '',
      timerEnabled: false,
      players: [{ name: 'Саша' }, { name: 'Катя' }]
    }
  });
  assert.match(preSpinHtml, /data-action="tod-spin"/);
  assert.doesNotMatch(preSpinHtml, /class="tod-choice-spotlight/);
  assert.doesNotMatch(preSpinHtml, /data-action="tod-pick"/);

  const postSpinHtml = renderTodPlayView({
    tod: {
      heat: 'party',
      turnMode: 'wheel',
      wheelAngle: 720,
      spinning: false,
      revealing: false,
      wheelLanded: true,
      chosenIdx: 1,
      promptKind: '',
      promptText: '',
      timerEnabled: false
    },
    companyPlayers: [{ name: 'Саша' }, { name: 'Катя' }]
  });
  assert.match(postSpinHtml, /class="tod-choice-spotlight is-wheel-reveal"/);
  assert.doesNotMatch(postSpinHtml, /Выбор рулетки|За столом:/);
  assert.match(postSpinHtml, /Катя/);
  assert.match(postSpinHtml, /aria-label="Выбирает Катя"><strong>Катя<\/strong>/);
  assert.match(postSpinHtml, /data-action="tod-pick" data-kind="truth"/);
  assert.match(postSpinHtml, /data-action="tod-pick" data-kind="dare"/);
  assert.match(postSpinHtml, /data-action="tod-respin"/);

  const storage = createMemoryStorage();
  const controller = createPartyGamesController({ storage });
  await controller.handleAction({ action: 'tod-skip-spin', button: { dataset: {} }, root: null, draft: createInitialDraft() });
  assert.equal(controller.tod.wheelLanded, true);
  await controller.handleAction({ action: 'tod-complete', button: { dataset: {} }, root: null, draft: createInitialDraft() });
  assert.equal(controller.tod.wheelLanded, false);
});

test('Store release readiness: privacy policy link, reset data confirm, native Android back bridge, and clean dist/', async () => {
  const hubHtml = renderUnifyHubView({ resetDataConfirm: false });
  assert.match(hubHtml, /href="\.\/privacy\.html"/);
  assert.match(hubHtml, /data-action="ask-reset-app-data"/);
  assert.doesNotMatch(hubHtml, /confirm-reset-app-data/);

  const confirmHtml = renderUnifyHubView({ resetDataConfirm: true });
  assert.match(confirmHtml, /data-action="confirm-reset-app-data"/);
  assert.match(confirmHtml, /data-action="cancel-reset-app-data"/);

  const privacyHtml = await fs.readFile(path.join(ROOT_DIR, 'privacy.html'), 'utf8');
  assert.match(privacyHtml, /Политика конфиденциальности Игролампы/);
  assert.match(privacyHtml, /Privacy Policy Summary/);

  // Capacitor native back button bridge behavior
  let backListener = null;
  let minimized = 0;
  let closed = 0;
  const routed = [];
  let modalOpen = true;
  let curView = 'tod-play';
  const mockWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        App: {
          addListener(ev, fn) {
            if (ev === 'backButton') backListener = fn;
            return Promise.resolve({ remove() {} });
          },
          minimizeApp() { minimized += 1; }
        }
      }
    }
  };
  assert.equal(isCapacitorNative(mockWin), true);
  bindNativeBackButton({
    win: mockWin,
    getView: () => curView,
    isModalOpen: () => modalOpen,
    closeModal: () => { modalOpen = false; closed += 1; return true; },
    handleBack: v => routed.push(v)
  });
  backListener({});
  assert.equal(closed, 1);
  backListener({});
  assert.deepEqual(routed, ['tod-play']);
  curView = 'unify';
  backListener({});
  assert.equal(minimized, 1);

  // Verify clean dist/ excludes dev, tests, node_modules, and includes privacy & sw.js
  await promisify(execFile)(process.execPath, [path.join(ROOT_DIR, 'scripts/build-dist.mjs')]);
  await fs.access(path.join(ROOT_DIR, 'dist/index.html'));
  await fs.access(path.join(ROOT_DIR, 'dist/privacy.html'));
  await fs.access(path.join(ROOT_DIR, 'dist/sw.js'));
  await assert.rejects(fs.access(path.join(ROOT_DIR, 'dist/tests')));
  await assert.rejects(fs.access(path.join(ROOT_DIR, 'dist/.dev')));
  await assert.rejects(fs.access(path.join(ROOT_DIR, 'dist/node_modules')));
  await assert.rejects(fs.access(path.join(ROOT_DIR, 'dist/word-bank.json')));
});

test('Shared card-deck engine, game registry, and legacy company key migration work cleanly', () => {
  // Game registry contract
  assert.equal(UNIFY_GAMES.length, 12);
  assert.equal(new Set(UNIFY_GAMES.map(game=>game.id)).size,12);
  assert.equal(findGameByOpenAction('open-danetki')?.entryView,'danetki');
  assert.equal(findGameByOpenAction('open-alias')?.entryView, 'home');
  assert.equal(findGameByOpenAction('open-tod')?.entryView, 'tod-setup');
  assert.equal(findGameByOpenAction('open-never')?.entryView, 'never-setup');
  assert.equal(findGameByOpenAction('unknown'), null);
  assert.deepEqual(resolveWorldPosForView('unify'), { x: 0, y: 0 });
  assert.deepEqual(resolveWorldPosForView('setup'), { x: -1, y: 0 });
  assert.deepEqual(resolveWorldPosForView('tod-play'), { x: 1, y: 0 });
  assert.deepEqual(resolveWorldPosForView('never-play'), { x: 0, y: 1 });
  assert.equal(findGameByView('stats')?.id, 'alias');
  assert.equal(isUnifyPartyView('tod-setup'), true);
  assert.equal(isUnifyPartyView('never-play'), true);
  assert.equal(isUnifyPartyView('home'), false);

  // Shared createCardDeck persistence, dedupe, and cycling
  const map = new Map();
  const memStorage = {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
  const deck = createCardDeck({
    seenStorageKey: 't-seen',
    customStorageKey: 't-custom',
    storage: memStorage,
    random: () => 0,
    idPrefix: 'tc',
    normalizeStoredCustom: c => (c?.id && c?.text ? { id: c.id, text: c.text } : null),
    normalizeNewCustom: c => {
      const clean = String(c?.text || '').trim();
      return clean.length >= 4 ? { text: clean } : null;
    }
  });
  const base = [{ id: 'a', text: 'One' }, { id: 'b', text: 'Two' }];
  assert.equal(deck.drawFromBucket(base).card.id, 'a');
  assert.equal(deck.drawFromBucket(base).card.id, 'b');
  const third = deck.drawFromBucket(base, { excludeId: 'b' });
  assert.equal(third.cycled, true);
  assert.equal(third.card.id, 'a');
  assert.deepEqual(deck.importCustomCards([{ text: 'Custom One' }, { text: 'custom one' }, { text: 'no' }]), {
    addedCount: 1,
    skippedCount: 2
  });
  assert.equal(deck.getCustomCards().length, 1);
  deck.clearAll();
  assert.equal(deck.getSeenIds().length, 0);
  assert.equal(deck.getCustomCards().length, 0);

  // Migration from legacy unify-tod-players-v1 -> unify-company-v1
  map.set('unify-tod-players-v1', JSON.stringify([{ name: 'Аня' }, { name: 'Макс' }]));
  const ctrl = createPartyGamesController({ storage: memStorage });
  assert.equal(COMPANY_PLAYERS_STORAGE_KEY, 'unify-company-v1');
  assert.deepEqual(ctrl.getRenderState().companyPlayers, [{ id:'seat-1', slot:0, name:'Аня' }, { id:'seat-2', slot:1, name:'Макс' }]);
  assert.equal(map.has('unify-company-v1'), true);
  assert.equal(map.has('unify-tod-players-v1'), false);
  ctrl.resetAll();
  assert.deepEqual(JSON.parse(map.get('unify-company-v1')), []);
});

test('ContentProvider handles auto online/offline switching, hysteresis, prefetch cache, and clean online views', async () => {
  const map = new Map();
  const storage = {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
  let shouldFail = false;
  let manualOffline = false;
  const statuses = [];
  const provider = createContentProvider({
    storage,
    isOfflineOnly: () => manualOffline,
    navigatorRef: { onLine: true },
    recoverySuccesses: 2,
    recheckMs: 0,
    remoteFetcher: async ({ action }) => {
      if (shouldFail) throw new Error('network-down');
      if (action === 'ping') return { ok: true };
      return {
        ok: true,
        cards: [
          { id: 'srv-1', heat:'party', kind:'truth', text: 'Первый онлайн вопрос?' },
          { id: 'srv-2', heat:'party', kind:'truth', text: 'Второй онлайн вопрос?' }
        ]
      };
    },
    onStatusChange: s => statuses.push(s.mode)
  });

  assert.equal(provider.isOnline(), true);
  assert.equal(await provider.prefetch({ game: 'tod', bucketKey: 'tod:party:truth' }), 2);
  assert.equal(provider.getCachedCards('tod').length, 2);
  assert.ok(map.has(ONLINE_CACHE_STORAGE_KEY));
  assert.equal(provider.takeBufferedCard('tod:party:truth')?.id, 'srv-1');

  // Drop network -> immediate silent offline switch
  shouldFail = true;
  await provider.checkConnectivity();
  assert.equal(provider.isOnline(), false);
  assert.equal(provider.getStatus().offlineReason, 'network');

  // Recovery requires 2 consecutive successes (hysteresis)
  shouldFail = false;
  await provider.checkConnectivity();
  assert.equal(provider.isOnline(), false);
  await provider.checkConnectivity();
  assert.equal(provider.isOnline(), true);

  // Manual offlineOnly switch overrides network immediately
  manualOffline = true;
  provider.syncSetting();
  assert.equal(provider.isOnline(), false);
  assert.equal(provider.getStatus().offlineReason, 'manual');
  assert.ok(statuses.includes('offline') && statuses.includes('online'));

  // The hub and online party-card decks keep their existing compact UI. Alias is local.
  const wordPool = createWordPool(WORDS);
  const onlineHub = renderUnifyHubView({ isOnline: true, settings: { offlineOnly: false } });
  // Reserved layout text is invisible/aria-hidden, not an online count.
  // Browser frame regression verifies its computed visibility and geometry.
  const visibleOnlineHub = onlineHub.replace(/<span class="unify-caption-reserve" aria-hidden="true">[^<]*<\/span>/g,'').replace(/<p class="unify-offline-note unify-note-reserve" aria-hidden="true">[^<]*<\/p>/g,'');
  assert.equal((onlineHub.match(/class="unify-caption-reserve" aria-hidden="true"/g)||[]).length,3);
  assert.doesNotMatch(visibleOnlineHub, /4\s?164|164\s+карт|150\s+карт|Встроенные карточки/);
  assert.match(onlineHub, /Без загрузки карточек/);
  const offlineHub = renderUnifyHubView({ isOnline: false, settings: { offlineOnly: true } });
  assert.match(offlineHub, /4\s?164/);
  assert.match(offlineHub, /Как играть без интернета/);
  assert.match(offlineHub, /дождитесь загрузки/);
  assert.match(offlineHub, /Встроенные карточки/);

  const onlineTodSetup = renderTodSetupView({
    tod: { heat: 'party', turnMode: 'wheel', timerEnabled: false, customDraftKind: 'truth' },
    todStats: { party: { fresh: 30, total: 44, custom: 0 } },
    isOnline: true
  });
  assert.doesNotMatch(onlineTodSetup, /tod-deck-pill|30 \/ 44|Сброс/);

  const onlineNeverSetup = renderNeverSetupView({
    never: { vibe: 'company' },
    neverStats: { company: { fresh: 40, total: 50, custom: 0 } },
    isOnline: true
  });
  assert.doesNotMatch(onlineNeverSetup, /tod-deck-pill|40 \/ 50|Сброс/);

  const onlineHome = renderHomeView({ game: null, matchHistory: [], freshWords: 5431, isOnline: true });
  assert.match(onlineHome, /Осталось/);
  assert.doesNotMatch(onlineHome, /Темы и правила|История игр/);

  const onlineSetup = renderSetupView({ draft: { ...createInitialDraft(), setupStep: 2 }, wordPool, isOnline: true });
  assert.match(onlineSetup, /setup-word-count/);
  assert.match(onlineSetup, /Подходящих слов/);

  const onlineWords = renderWordsView({ wordPool, isOnline: true });
  assert.match(onlineWords, /stats-kpi-grid/);
  assert.match(onlineWords, /Сколько слов осталось/);
  assert.match(onlineWords, /word-gauge-track/);
  assert.match(onlineWords, /Темы слов/);

  provider.clearCache();
  assert.equal(provider.getCachedCards('tod').length, 0);
  assert.equal(map.has(ONLINE_CACHE_STORAGE_KEY), false);
});

test('One narrator action and a separate empty-then-named polite output; no stand-alone caption or dot', () => {
 const players=[{name:'Ника'},{name:'Лев'}];
 const make=(victimId,companyPlayers=players)=>renderNeverPlayView({never:{vibe:'company',text:'…ел мороженое',handsCount:2,victimId},companyPlayers});
 const initial=make(''),picked=make('seat-1'),unsafe=make('seat-1',[{name:'<Ника>'},{name:'Лев'}]);
 const row=s=>s.split('<div class="never-narrator">')[1].split('</div>')[0];
 const btn=row(picked).split('</button>')[0];
 assert.match(btn,/aria-label="Кто расскажет\? Выбрать рассказчика"/);
 assert.match(btn,/<span>Кто расскажет\?<\/span>$/);assert.doesNotMatch(btn,/Ника|·/);
 assert.equal(row(picked).split('<button').length-1,1);
 assert.match(row(picked),/--narrator-color:#e86858/);assert.match(row(make('seat-2')),/--narrator-color:#58b8e8/);
 assert.match(row(initial),/<output[^>]+aria-live="polite"[^>]*><\/output>/);
 assert.match(row(picked),/<output[^>]+role="status"[^>]+aria-atomic="true"[^>]*><span class="sr-only">Рассказчик: <\/span><span data-narrator-name>Ника<\/span><\/output>/);
 assert.doesNotMatch(row(picked),/·|Рассказывает|class="never-victim-note"/);
 assert.match(picked,/id="never-info-dialog"/);assert.match(picked,/data-action="open-company"/);
 assert.match(unsafe,/data-narrator-name>&lt;Ника&gt;/);assert.doesNotMatch(unsafe,/<Ника>/);
 assert.match(make('seat-1',[]),/data-narrator-name>Игрок 1/);
});
