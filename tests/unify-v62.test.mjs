import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppSettings } from '../src/services/app-settings.js?v=62';
import { MENU_MUSIC_TRACKS } from '../src/services/menu-music-tracks.js?v=93';
import { createPartyGamesController } from '../src/controllers/party-games-controller.js?v=87';
import { createTodDeck } from '../src/services/tod-deck.js?v=62';
import { createNeverDeck } from '../src/services/never-deck.js?v=62';
import { TOD_PROMPTS } from '../src/data/tod-prompts.js?v=57';
import { NEVER_PROMPTS } from '../src/data/never-prompts.js?v=46';
import { renderWordsView } from '../src/ui/words-view.js?v=87';
import { createWordPool } from '../src/services/word-pool.js?v=62';
import { WORDS } from '../words.js?v=41';
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k,v) => m.set(k,v), removeItem: k => m.delete(k) }; };

test('audio levels persist independently, clamp safely, and preserve legacy settings', () => {
  const storage = memory();
  storage.setItem('unify-app-settings-v1', JSON.stringify({ ambientEnabled: true, ambientVolume: 0, masterVolume: 200, buttonVolume: -5, effectsVolume: 'bad', hapticsEnabled: false, hideAdult: true, offlineOnly: true, unrelatedFutureKey: 123, ...(MENU_MUSIC_TRACKS.length ? {musicEnabled:false,musicVolume:42} : {}) }));
  const a = createAppSettings({ storage });
  assert.equal(Object.hasOwn(a.get(),'ambientEnabled'),false);
  assert.equal(Object.hasOwn(a.get(),'ambientVolume'),false);
  assert.equal(a.get().hapticsEnabled,false);
  assert.equal(a.get().hideAdult,true);
  assert.equal(a.get().offlineOnly,true);
  if(MENU_MUSIC_TRACKS.length) {
    assert.equal(a.get().musicEnabled,false);
    assert.equal(a.get().musicVolume,42);
  }
  assert.equal(a.get().masterVolume, 100);
  assert.equal(a.get().buttonVolume, 0);
  assert.equal(a.get().effectsVolume, 55);
  // Old action keys must be inert; only an ordinary new setting write prunes retired fields.
  a.set('ambientEnabled',true); a.set('ambientVolume',37);
  assert.equal(JSON.parse(storage.getItem('unify-app-settings-v1')).ambientVolume,0);
  a.set('effectsVolume',37);
  a.set('buttonVolume', 0);
  a.set('masterVolume', NaN);
  assert.equal(a.get().masterVolume, 100);
  const reloaded=createAppSettings({storage}).get(), persisted=JSON.parse(storage.getItem('unify-app-settings-v1'));
  assert.equal(reloaded.effectsVolume,37);
  assert.equal(reloaded.hideAdult,true); assert.equal(reloaded.offlineOnly,true);
  assert.equal(reloaded.hapticsEnabled,false);
  assert.equal(Object.hasOwn(persisted,'ambientEnabled'),false);
  assert.equal(Object.hasOwn(persisted,'ambientVolume'),false);
  assert.equal(persisted.unrelatedFutureKey,123);
  if(MENU_MUSIC_TRACKS.length) {
    assert.equal(reloaded.musicEnabled,false); assert.equal(reloaded.musicVolume,42);
    // Legacy noise settings cannot select the new playlist's default state or volume.
    for(const oldOn of [true,false]) {
      const legacy=memory(); legacy.setItem('unify-app-settings-v1',JSON.stringify({ambientEnabled:oldOn,ambientVolume:0}));
      const migrated=createAppSettings({storage:legacy}).get();
      assert.equal(migrated.musicEnabled,true); assert.equal(migrated.musicVolume,40);
    }
  }
});

test('party timer is available without opt-in, pauses, expires once, and resets on the next card', async () => {
  const originalNow = Date.now;
  let now = 100000;
  Date.now = () => now;
  const played = [];
  const chip = { textContent: '', setAttribute(k,v) { this[k]=v; }, classList: { toggle() {}, remove() {} } };
  const root = { querySelector: () => chip };
  const c = createPartyGamesController({ getView: () => 'tod-play', playSound: kind => played.push(kind) });
  const act = action => c.handleAction({ action, root, button: { dataset: { kind: 'truth' } } });
  try {
    await act('tod-pick');
    assert.equal(c.tod.timerLeftSec, 300);
    assert.equal(c.tod.timerRunning, false);
    await act('tod-toggle-action-timer');
    now += 65000;
    c.tickTimer(root);
    assert.equal(chip.textContent, '⏸ 3:55');
    assert.equal(chip['aria-label'], 'Приостановить таймер, осталось 3:55');
    await act('tod-toggle-action-timer');
    now += 60000;
    assert.equal(c.tod.timerLeftSec, 235);
    await act('tod-toggle-action-timer');
    now += 236000;
    c.tickTimer(root); c.tickTimer(root);
    assert.equal(c.tod.timerLeftSec, 0);
    assert.equal(chip.textContent, '↻ 0:00');
    assert.equal(chip['aria-label'], 'Время вышло. Запустить таймер заново');
    assert.equal(c.tod.timerRunning, false);
    assert.equal(played.filter(k => k === 'time').length, 1);
    await act('tod-swap');
    assert.equal(c.tod.timerLeftSec, 300);
    assert.equal(c.tod.timerRunning, false);
  } finally { Date.now = originalNow; }
});

test('online ToD cards enter seen history before prefetch; cached aliases dedupe and cycle offline', async () => {
  const source = TOD_PROMPTS.party.truth[0];
  const cached = [{ id: 'srv_duplicate', heat: 'party', kind: 'truth', text: source.text, tone: source.tone }, { id: 'srv_new', heat: 'party', kind: 'truth', text: 'Уникальная история из скачанной колоды', tone: 'story' }];
  const storage = memory();
  const deck = createTodDeck({ storage, getCachedCards: () => cached, random: () => 0 });
  assert.equal(deck.getStats().party.total, TOD_PROMPTS.party.truth.length + TOD_PROMPTS.party.dare.length + 1);
  deck.markSeen('srv_duplicate');
  assert.ok(deck.getSeenIds().includes(source.id), 'Deduplication must preserve local seen state after a cache entry is evicted');
  assert.notEqual(deck.draw({ heat: 'party', kind: 'truth' }).card.text, source.text);
  const reload = createTodDeck({ storage, getCachedCards: () => cached, random: () => 0 });
  const picked = new Set();
  let cycled = false;
  for (let i = 0; i < TOD_PROMPTS.party.truth.length + 4; i++) {
    const result = reload.draw({ heat: 'party', kind: 'truth' });
    picked.add(result.card.id); cycled ||= result.cycled;
  }
  assert.ok(picked.has('srv_new'));
  assert.ok(cycled);
  const requests = [];
  const c = createPartyGamesController({ contentProvider: { isOnline: () => true, takeBufferedCard: () => cached[1], getBufferSize: () => 0, getCachedCards: () => cached, prefetch: args => requests.push(args) } });
  await c.handleAction({ action: 'tod-pick', button: { dataset: { kind: 'truth' } } });
  assert.ok(c.todDeck.getSeenIds().includes('srv_new'));
  assert.ok(requests[0].excludeIds.includes('srv_new'));
});

test('Never cached cards survive reload, join offline draws, and respect family mode', () => {
  const cached = [{ id: 'srv_n', vibe: 'company', text: 'новая скачанная история компании' }, { id: 'srv_adult', vibe: 'spicy', text: 'взрослая скачанная история' }, { id: 'srv_ndup', vibe: 'company', text: NEVER_PROMPTS.company[0].text }];
  const deck = createNeverDeck({ storage: memory(), getCachedCards: () => cached });
  assert.equal(deck.getStats().company.total, 51);
  assert.equal(deck.getStats({ hideAdult: true }).all.total, 101);
  const ids = new Set();
  for (let i = 0; i < 101; i++) ids.add(deck.draw({ vibe: 'all', hideAdult: true }).card.id);
  assert.ok(ids.has('srv_n'));
  assert.ok(!ids.has('srv_adult'));
});

test('Alias word library keeps its local filters, history and reset regardless of the party-card connection', () => {
  const wordPool = createWordPool(WORDS, new Set(['магнит']));
  const opts = {wordPool, wordsFilter:'easy'};
  const online = renderWordsView({ ...opts, isOnline: true });
  const offline = renderWordsView({ ...opts, isOnline: false });
  assert.equal(online, offline);
  for (const action of ['set-words-filter','ask-reset-pack','export-history','import-history','ask-reset-all-words']) {
    assert.ok(online.includes('data-action="'+action+'"'), action);
  }
  assert.match(online, /История угаданных слов/);
  assert.match(online, /Источник словаря и лицензия/);
  assert.match(online, /data-value="easy" aria-pressed="true"/);
});

test('Alias pools and availability exclude phrases while keeping single hyphenated words and old history', () => {
  const words = [
    { id: 'one', family: 'пример', text: 'пример', category: 'food', difficulty: 'easy' },
    { id: 'phrase', family: 'сплав на байдарках', text: 'сплав на байдарках', category: 'food', difficulty: 'easy' },
    { id: 'hyphen', family: 'рок-н-ролл', text: 'рок-н-ролл', category: 'food', difficulty: 'easy' }
  ];
  const pool = createWordPool(words, new Set(['сплав на байдарках']));
  assert.deepEqual(pool.getPool({ mode: 'classic', categories: [] }).map(w => w.id), ['one', 'hyphen']);
  assert.equal(pool.countFresh({ mode: 'classic', categories: [] }), 2);
  assert.ok(pool.getSeenSet().has('сплав на байдарках'));
  assert.equal(pool.getBreakdown([{ id: 'food' }]).totalPlayable, 2);
});
