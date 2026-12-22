import test from 'node:test';import assert from 'node:assert/strict';
import {createGameStore} from '../src/services/game-store.js?v=78';
import {createAppSettings,FAMILY_KEY} from '../src/services/app-settings.js?v=78';
import {pin} from '../scripts/pin-offline.mjs';
function fixture(){
 const initial={gameId:'test',phase:'handoff',_rev:4,teams:[{score:3}],timer:{remainingMs:3000,paused:true}};
 let record={game:structuredClone(initial),revision:4},session=null,view='game',fail=false,drop=false,allowed=true;
 const store=createGameStore({storeGame:async game=>{const out={...game,_rev:record.revision+1};record={game:out,revision:out._rev};return out;},getSession:async()=>session,
  saveSession:async row=>{if(fail)throw Error('denied');if(!drop)session=structuredClone(row);},getGameRecord:async()=>structuredClone(record),
  getUiState:()=>({view,draft:{roundSeconds:90}})});
 store.setGame(structuredClone(initial));store.setCommittedGame(initial);store.setObservedRevision(4);store.setReady(true);
 return {store,initial,gate:()=>allowed,stale(){record.revision++},deny(){fail=true},silent(){drop=true},changeScreen(){view='home'},veto(){allowed=false}};
}
test('update checkpoint: complete retained data, stale/newer revision and missed notification veto reload',async()=>{
 const x=fixture();const verify=await x.store.verifiedUpdateCheckpoint(x.gate);assert.equal(typeof verify,'function');assert.equal(await verify(),true);
 x.stale();assert.equal(await verify(),false);assert.equal(await x.store.verifiedUpdateCheckpoint(x.gate),null);
});
test('update checkpoint: no successful reload proof on quota/no-op write, UI change, or outstanding private state',async()=>{
 const a=fixture();a.deny();await assert.rejects(a.store.verifiedUpdateCheckpoint(a.gate),/denied/);
 const b=fixture();b.silent();assert.equal(await b.store.verifiedUpdateCheckpoint(b.gate),null);
 const c=fixture(),proof=await c.store.verifiedUpdateCheckpoint(c.gate);c.changeScreen();assert.equal(await proof(),false);
 const d=fixture();d.veto();assert.equal(await d.store.verifiedUpdateCheckpoint(d.gate),null);
 const e=fixture();e.store.setCheckpointOnly(true);assert.equal(await e.store.verifiedUpdateCheckpoint(e.gate),null);
});
test('automatic family-safe rendering is not positive proof for reloading',()=>{
 const map=new Map();let blocked=false;
 const s=createAppSettings({storage:{getItem:k=>{if(blocked)throw Error();return map.get(k)??null;},setItem:(k,v)=>map.set(k,v)}});
 s.set('hideAdult',true);assert.equal(s.confirmedFamilyForReload(),true);blocked=true;assert.equal(s.confirmedFamilyForReload(),null);
 blocked=false;map.set(FAMILY_KEY,'bad');assert.equal(s.confirmedFamilyForReload(),null);
});
test('source integrity list agrees with every shipped file',async()=>assert.ok(await pin(new URL('../',import.meta.url).pathname)>70));
