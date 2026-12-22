import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreDraft} from '../src/services/restore-draft.js';
import {createInitialDraft} from '../src/engine/game-state.js';
import {createTodDeck} from '../src/services/tod-deck.js';
import {createNeverDeck} from '../src/services/never-deck.js';
import {createGameStore} from '../src/services/game-store.js';

const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
for(const [make,key,cat] of [[createTodDeck,'unify-custom-tod-v1',{heat:'chill',kind:'truth'}],[createNeverDeck,'unify-never-custom-v1',{vibe:'life'}]]) {
  test(key+': failed add/import/remove do not change the acknowledged deck, retry survives lost readback',()=>{
    for(const mode of ['throw','silent','lost-readback']){
      const s=mem(),io={...s},deck=make({storage:io}),old=deck.addCustomCard({...cat,text:'Previous card'}),prior=s.getItem(key);
      // The confirmed old record may include newer metadata this parser does not own.
      s.setItem(key,JSON.stringify([{...JSON.parse(prior)[0],futureField:'preserved'}]));
      const initial=s.getItem(key);let armed=false;
      const fault=()=>{
        io.setItem=(k,v)=>{if(k!==key)return s.setItem(k,v);if(mode==='throw')throw Error('quota');
          if(mode==='lost-readback'){s.setItem(k,v);armed=true;}};
        io.getItem=k=>{if(armed&&k===key)throw Error('readback');return s.getItem(k);};
      };
      const restore=()=>{armed=false;io.setItem=s.setItem;io.getItem=s.getItem;};
      fault();assert.throws(()=>deck.addCustomCard({...cat,text:'Retry addition'}),{code:'DECK_UNVERIFIED'});
      assert.deepEqual(deck.getCustomCards().map(c=>c.id),[old.id]);
      if(mode!=='lost-readback')assert.equal(s.getItem(key),initial);
      restore();deck.addCustomCard({...cat,text:'Retry addition'});assert.equal(make({storage:s}).getCustomCards().length,2);
      fault();assert.throws(()=>deck.importCustomCards([{...cat,text:'Retry import'}]),{code:'DECK_UNVERIFIED'});
      restore();deck.importCustomCards([{...cat,text:'Retry import'}]);assert.equal(make({storage:s}).getCustomCards().length,3);
      assert.equal(JSON.parse(s.getItem(key)).find(c=>c.id===old.id).futureField,'preserved');
      fault();assert.throws(()=>deck.removeCustomCard(old.id),{code:'DECK_UNVERIFIED'});
      assert.ok(deck.getCustomCards().some(c=>c.id===old.id));restore();deck.removeCustomCard(old.id);
      assert.equal(make({storage:s}).getCustomCards().length,2);
    }
  });
  test(key+': independent edits preserve prior rows, unreadable/invalid decks are not replaced',()=>{
    const s=mem(),a=make({storage:s}),b=make({storage:s});
    a.addCustomCard({...cat,text:'Card from A'});b.addCustomCard({...cat,text:'Card from B'});assert.equal(make({storage:s}).getCustomCards().length,2);
    for(const raw of ['{','[null]','{}']){
      s.setItem(key,raw);assert.throws(()=>a.addCustomCard({...cat,text:'Do not overwrite'}),{code:'DECK_UNVERIFIED'});assert.equal(s.getItem(key),raw);
    }
  });
}
test('discard captures the observed ID/revision; a conflict leaves the in-memory game, seen cache and checkpoint unchanged',async()=>{
  const expect=[];let marked=0;
  const store=createGameStore({removeGame:async (...args)=>{expect.push(args);throw Object.assign(Error('conflict'),{code:'STALE_GAME'});},
    wordPool:{markSeenMany:()=>marked++},getUiState:()=>({})});
  const old={gameId:'old',_rev:7};store.setObservedRevision(7);store.setGame(old);store.setCommittedGame(old);
  await assert.rejects(store.discardGame({families:['held'],history:'clear'}),{code:'STALE_GAME'});
  assert.deepEqual(expect[0],[{gameId:'old',revision:7,checkpointOnly:false},{families:['held'],history:'clear'}]);
  assert.equal(marked,0);assert.equal(store.getObservedRevision(),7);assert.equal(store.getGame(),old);
});
test('recover only damaged roster fields: keep valid names, settings, alternate slot, fallback and checkpoint unmodified',()=>{
  const alt=createInitialDraft();alt.teams[0].name='First backup';alt.teams[1].players=['Spare A','Spare B'];
  const game={teams:[{id:'one',name:'Real A',players:['A','B']},{id:'two',name:'Real B',players:['C','D']}]};
  const src={teams:[null,{name:'Keep mine',players:['Still here',null]}],participants:[null,{id:'okay',name:'Keep person'},null],roundSeconds:84,
    previousSettings:{teams:[null,null],participants:[null,null,null]},lastStarter:{wrong:true}};
  const before=structuredClone({src,game,alt});const out=restoreDraft(src,{alternate:alt,game});assert.ok(out.issues.includes('teams'));
  assert.equal(out.draft.teams[0].name,'First backup');assert.deepEqual(out.draft.teams[1].players,['Still here','Spare B']);
  assert.equal(out.draft.teams[1].name,'Keep mine');assert.equal(out.draft.roundSeconds,84);
  assert.equal(out.draft.participants[1].name,'Keep person');assert.equal(out.draft.previousSettings.teams[1].name,'Keep mine');
  assert.deepEqual({src,game,alt},before);assert.doesNotThrow(()=>restoreDraft({teams:[null,null]}));
  assert.equal(restoreDraft({teams:[null,null]},{game}).draft.teams[0].name,'Real A');
});
