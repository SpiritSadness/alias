import test from 'node:test';
import assert from 'node:assert/strict';
import {HUB_SCENES,chooseHubScene} from '../src/services/hub-scenery.js';
const KEY='unify-hub-scene-v1', SESSION='unify-hub-session-v1';
const memory=initial=>{const data=new Map(initial);return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),entries:()=>[...data.entries()]};};
const date=(day)=>new Date(2026,0,day,12).getTime();
const launch=(storage,day,sessionStorage=memory(),navigationType='navigate')=>chooseHubScene({storage,sessionStorage,navigationType,now:()=>date(day)});
const snapshot=store=>JSON.parse(store.getItem(KEY));

test('first scene is cabin; fresh opening rotates on every third subsequent launch; entire five-scene cycle has no duplicates',()=>{
  const local=memory();
  const chosen=[launch(local,1)];
  for(let i=2;i<=16;i++){
    const scene=launch(local,i);
    if((i-1)%3===0) chosen.push(scene);
    else assert.equal(scene,chosen.at(-1));
  }
  assert.deepEqual(chosen,[...HUB_SCENES,HUB_SCENES[0]]);
});
test('at most one selection each calendar day; blocked opens saturate and first opening of a later day can advance',()=>{
  const local=memory();
  for(let i=0;i<30;i++)assert.equal(launch(local,1),'cabin');
  assert.equal(snapshot(local).opens,3);
  for(let i=0;i<30;i++)assert.equal(launch(local,2),'cafe');
  assert.equal(snapshot(local).opens,3);
  assert.equal(launch(local,3),'campfire');
});
test('same session reload and back-forward never count, even after midnight; cloned session still identifies fresh navigate',()=>{
  const local=memory(),session=memory();
  assert.equal(launch(local,1,session),'cabin');
  const before=local.getItem(KEY);
  for(const type of ['reload','back_forward',undefined]){
    // Unknown navigation type also uses the saved session, by design.
    assert.equal(chooseHubScene({storage:local,sessionStorage:session,navigationType:type,now:()=>date(2)}),'cabin');
    assert.equal(local.getItem(KEY),before);
  }
  for(let i=0;i<2;i++)assert.equal(launch(local,2,memory(session.entries())),'cabin');
  assert.equal(launch(local,2,memory(session.entries())),'cafe');
  assert.equal(launch(local,3,session,'reload'),'cabin','older running session stays unchanged');
  assert.equal(snapshot(local).scene,'cafe');
});
test('back/forward or reload without a remembered session does not increase count',()=>{
  const local=memory(); launch(local,1);launch(local,1);
  const before=local.getItem(KEY);
  assert.equal(launch(local,3,memory(),'reload'),'cabin');
  assert.equal(launch(local,3,memory(),'back_forward'),'cabin');
  assert.equal(local.getItem(KEY),before);
});
test('clock rollback cannot trigger repeated rotation or erase last rotation day',()=>{
  const local=memory();launch(local,4);
  for(let i=0;i<3;i++)launch(local,5);
  assert.equal(snapshot(local).scene,'cafe'); const savedDay=snapshot(local).day;
  for(const day of [1,2,3,4,5,4,5])assert.equal(launch(local,day),'cafe');
  assert.equal(snapshot(local).day,savedDay);
  assert.equal(snapshot(local).opens,3);
  assert.equal(launch(local,6),'campfire');
});
test('corrupt persisted metadata resets to valid safe record; garbage session is ignored',()=>{
  const invalidRecords=['invalid','[]','null','{"scene":"unknown","opens":3,"day":1}','{"scene":"cafe","opens":999,"day":1}','{"scene":"cafe","opens":2,"day":"junk"}'];
  for(const invalid of invalidRecords){
    const local=memory([[KEY,invalid]]),session=memory([[SESSION,'{"scene":"bad"}']]);
    assert.equal(launch(local,1,session,'reload'),'cabin');
    assert.equal(snapshot(local).scene,'cabin');assert.equal(snapshot(local).opens,0);
    assert.deepEqual(Object.keys(snapshot(local)),['scene','opens','day']);
  }
});
test('browser storage getters, storage access, performance and clock may throw without preventing startup',()=>{
  const inaccessible={get localStorage(){throw new Error('SecurityError');},get sessionStorage(){throw new Error('SecurityError');},get performance(){throw new Error('SecurityError');}};
  assert.equal(chooseHubScene({window:inaccessible,now:()=>{throw new Error('clock');}}),'cabin');
  const unavailable={getItem(){throw Error('disabled')},setItem(){throw Error('quota')}};
  assert.equal(chooseHubScene({storage:unavailable,sessionStorage:unavailable,now:()=>Infinity}),'cabin');
  const local=memory();launch(local,1);launch(local,2);launch(local,3);
  assert.equal(chooseHubScene({storage:local,sessionStorage:unavailable,navigationType:'navigate',now:()=>NaN}),'cabin');
  assert.equal(launch(local,4),'cafe');
});
