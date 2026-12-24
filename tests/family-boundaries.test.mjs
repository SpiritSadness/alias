import test from 'node:test';
import assert from 'node:assert/strict';
import { createAliasFamilyGuard } from '../src/services/family-policy.js?v=64';
import { createPartyGamesController } from '../src/controllers/party-games-controller.js?v=87';
import { APP_SETTINGS_KEY, LEGACY_OFFLINE_ON, createAppSettings } from '../src/services/app-settings.js?v=64';
import { decodeCustomDeck } from '../src/services/deck-share.js?v=87';

test('Alias keeps an incompatible match intact, including mixed or old current/history words', () => {
  const held = createAliasFamilyGuard([{category:'adult',family:'a',text:'Example A'},{category:'life',family:'b',text:'Example B'}]);
  for (const extra of [{categories:['adult']},{category:'adult'},{categories:['life','adult']},
    {word:{category:'adult'}},{word:{text:'Example A'}},{matchWords:['a']},
    {turnWords:[{family:'a'}]},{decidingWords:[{text:'Example A'}]},
    {turnHistory:[{lastWord:{word:'Example A'}}]}, {lastSummary:{words:[{text:'Example A'}]}},
    {tiebreak:{word:'Example A'}}, {actions:[{word:'Example A'}]}, {categories:'corrupt'}]) {
    const game = {score:14, id:'same', ...extra}; const copy = structuredClone(game);
    assert.ok(held(game, true)); assert.equal(held(game,false),false); assert.deepEqual(game,copy);
  }
  assert.equal(held({categories:['life'],matchWords:['b'],word:{family:'b'}},true),false);
  assert.equal(held(null,true),false);
});

for (const [game, storageKey, category, adult, safe] of [
  ['never','unify-never-custom-v1','vibe','spicy','company'], ['tod','unify-custom-tod-v1','heat','hot','party']
]) test(game + ': family view, removal, share code and original deck obey the same boundary', async () => {
  let family=false;
  const source = [{id:'adult',text:'Adult marker',kind:'truth',[category]:adult},{id:'safe',text:'Safe marker',kind:'truth',[category]:safe}];
  const backing=new Map([[storageKey,JSON.stringify(source)]]);
  const c=createPartyGamesController({getHideAdult:()=>family,storage:{getItem:k=>backing.get(k)??null,setItem:(k,v)=>backing.set(k,v)}});
  const data=()=>game==='tod'?c.getRenderState().customCards:c.getRenderState().neverCustomCards;
  const act=(suffix,id)=>c.handleAction({action:game+'-'+suffix,button:{dataset:{id}},root:null});
  await act('share-custom'); assert.equal(decodeCustomDeck(c[game].shareCode).cards.length,2);
  family=true;
  assert.deepEqual(data().map(x=>x.id),['safe']); assert.equal(c[game].shareCode,'');
  await act('del-custom','adult'); assert.equal(backing.get(storageKey),JSON.stringify(source));
  await act('share-custom'); assert.deepEqual(decodeCustomDeck(c[game].shareCode).cards.map(x=>x.text),['Safe marker']);
  family=false; assert.deepEqual(data().map(x=>x.id),['adult','safe']); assert.equal(c[game].shareCode,'');
});

test('another tab cannot silently disable or overwrite unrelated preferences while synchronizing family mode',()=>{
  let raw=JSON.stringify({hideAdult:false,offlineOnly:true}); const writes=[];
  const st=createAppSettings({storage:{getItem:key=>key===APP_SETTINGS_KEY?raw:null,setItem:(k,v)=>writes.push([k,v])}});
  assert.deepEqual(writes,[[LEGACY_OFFLINE_ON,'1']]); // startup may pin the pre-existing network policy only
  writes.length=0;
  raw=JSON.stringify({hideAdult:true,offlineOnly:false});
  assert.equal(st.syncFamilyFromStorage(),true);assert.equal(st.get().offlineOnly,true);assert.equal(st.get().hideAdult,true);
  raw='{invalid';assert.equal(st.syncFamilyFromStorage(),false);assert.equal(st.get().hideAdult,true);
  assert.deepEqual(writes,[]);
});
