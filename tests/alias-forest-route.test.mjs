import test from 'node:test';
import assert from 'node:assert/strict';
import {aliasJourneyPhase} from '../src/ui/unify-scene.js';
test('the forest is a real separate scene, and its trees clear before village arrival',()=>{
  let forestOnly=0,previous={source:1,forest:1,village:0,walk:0};
  for(let i=0;i<=1000;i++){
    const p=aliasJourneyPhase(i/1000);
    for(const n of Object.values(p))assert.ok(n>=0&&n<=1);
    assert.ok(p.source<=previous.source&&p.forest<=previous.forest&&p.village>=previous.village&&p.walk>=previous.walk);
    assert.ok(p.forest===0||p.village===0,'temporary trees never share scene with cabin');
    if(p.source===0&&p.forest===1&&p.village===0)forestOnly++;
    previous=p;
  }
  assert.ok(forestOnly>=250,'visible independent middle scene');
  assert.deepEqual(aliasJourneyPhase(0),{source:1,forest:1,village:0,walk:0});
  assert.deepEqual(aliasJourneyPhase(1),{source:0,forest:0,village:1,walk:1});
});
test('return reveals the selected hub earlier, only after the standalone forest',()=>{
  let forestOnly=0,previous={source:1,forest:1,village:0,walk:0};
  for(let i=0;i<=1000;i++){
    const raw=i/1000,p=aliasJourneyPhase(raw,true),forward=aliasJourneyPhase(raw);
    assert.ok(p.source>=forward.source);
    assert.deepEqual([p.forest,p.village,p.walk],[forward.forest,forward.village,forward.walk]);
    assert.ok(p.source<=previous.source&&p.forest<=previous.forest&&p.village>=previous.village);
    assert.ok(p.forest===0||p.village===0);
    if(p.source===0&&p.forest===1&&p.village===0)forestOnly++;
    previous=p;
  }
  assert.ok(forestOnly>=190);
  assert.deepEqual(aliasJourneyPhase(0,true),aliasJourneyPhase(0));
  assert.deepEqual(aliasJourneyPhase(1,true),aliasJourneyPhase(1));
});
