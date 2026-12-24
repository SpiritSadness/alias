import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
const title = 'Игролампа: Игры для компании';
const short = 'Игролампа';
const tag = 'Один телефон — игры офлайн';

test('Store, Android launcher, PWA install and hub use the approved identity without creating a second application',async () => {
  const [cap, manifest, native, build, hub, store] = await Promise.all([
    read('capacitor.config.json').then(JSON.parse),read('manifest.webmanifest').then(JSON.parse),
    read('android/app/src/main/res/values/strings.xml'),read('android/app/build.gradle'),
    read('src/ui/unify-view.js'),read('release-kit/STORE_LISTING.md')
  ]);
  assert.equal(cap.appName,short);assert.equal(cap.appId,'app.unify.party');
  assert.match(native,/<string name="app_name">Игролампа<\/string>/);
  assert.match(native,/<string name="title_activity_main">Игролампа<\/string>/);
  assert.match(build,/applicationId "app\.unify\.party"/);
  assert.deepEqual([manifest.name,manifest.short_name,manifest.description],[title,short,tag]);
  assert.deepEqual([manifest.id,manifest.start_url,manifest.scope],['./','./','./']);
  assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
  for(const {src} of manifest.icons)assert.doesNotMatch(src,/-v46\.png/);
  assert.match(hub,/<img class="unify-crest"[^>]+src="\.\/icon\.svg\?v=\d+"/);
  assert.match(hub,/<span class="unify-wordmark">Игролампа<\/span>/);
  assert.ok(store.includes(title)&&store.includes(tag));
});

test('Installation, storage failure, cold offline fallback and data-sharing instructions do not use the former display name', async () => {
  for(const f of ['index.html','privacy.html','entry.js','pwa.js','src/ui/unify-view.js','src/ui/home-view.js','src/ui/danetki-view.js','src/ui/dom.js','src/controllers/party-games-controller.js']) {
    const s=await read(f);
    // CSS, action IDs, module imports and route fragments are compatibility contracts.
    assert.doesNotMatch(s,/\bUnify\b|>UNIFY</,f);
  }
  const sw=await read('sw.js');
  assert.match(sw,/<title>Игролампа офлайн<\/title>/);
  const deck=await read('src/services/deck-share.js');
  assert.match(deck,/const SHARE_PREFIX = 'UNIFY1:';/);
  for(const msg of deck.matchAll(/error: '([^']+)'/g))assert.doesNotMatch(msg[1],/unify/i);
});

// Golden wire fixtures generated from the exact published Android 1.3 APK
// (SHA-256 b3524c926a82ea4b04683cc39e7b03a824332430ef001316dae9229ef3a0d5f0).
// Branding does not version the wire protocol. Byte-identical exports ensure
// that existing consumers can still read codes; imports preserve card fields.
test('export and import remain compatible with both v86 custom-deck formats',async()=>{
  const {encodeCustomDeck,decodeCustomDeck}=await import('../src/services/deck-share.js');
  const fixtures=[
    ['tod',[{heat:'party',kind:'truth',text:'Тестовая загадка'}],'UNIFY1:eyJ2IjoxLCJnIjoidG9kIiwiYyI6W3siaGVhdCI6InBhcnR5Iiwia2luZCI6InRydXRoIiwidGV4dCI6ItCi0LXRgdGC0L7QstCw0Y8g0LfQsNCz0LDQtNC60LAifV19'],
    ['never',[{vibe:'life',text:'Тестовая карточка'}],'UNIFY1:eyJ2IjoxLCJnIjoibmV2ZXIiLCJjIjpbeyJ2aWJlIjoibGlmZSIsInRleHQiOiLQotC10YHRgtC-0LLQsNGPINC60LDRgNGC0L7Rh9C60LAifV19']
  ];
  for(const [game,cards,code] of fixtures){
    assert.deepEqual(decodeCustomDeck(code,{expectedGame:game}),{ok:true,game,cards});
    assert.equal(encodeCustomDeck({game,cards}),code);
    assert.equal(decodeCustomDeck(code,{expectedGame:game==='tod'?'never':'tod'}).ok,false);
  }
});
