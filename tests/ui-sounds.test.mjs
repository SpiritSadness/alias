import test from 'node:test';
import assert from 'node:assert/strict';
import {createUiSoundPlayer,uiSoundFamily,UI_SOUND_BANK} from '../src/services/ui-sounds.js';
test('semantic recording palette is non-repeating, with existing game cues excluded',()=>{
  const clips=Object.values(UI_SOUND_BANK).flat();assert.equal(new Set(clips).size,15);
  assert.equal(UI_SOUND_BANK.tap.length,3); assert.equal(UI_SOUND_BANK.select.length,2);
  for(const [a,f] of [['never-narrator-toggle','select'],['never-narrator-confirm','confirm'],['never-narrator-cancel','cancel']])assert.equal(uiSoundFamily(a),f);
  assert.equal(uiSoundFamily('open-alias'),'forward');assert.equal(uiSoundFamily('open-unify-settings'),'open');
  assert.equal(uiSoundFamily('back-unify'),'back');assert.equal(uiSoundFamily('never-back-setup'),'back');assert.equal(uiSoundFamily('close-dialog'),'close');
  assert.equal(uiSoundFamily('company-done'),'confirm');assert.equal(uiSoundFamily('company-add-player'),'positive');
  assert.equal(uiSoundFamily('toggle-app-setting',{checked:true}),'off');assert.equal(uiSoundFamily('toggle-app-setting',{checked:false}),'on');
  for(const a of ['correct','skip','start-turn','last-word','settings-signal','tod-complete','celebrate-unify','never-pick-victim','start-game'])assert.equal(uiSoundFamily(a),null,a);
});
test('single voice, rotation, no stale pending cue, mute/zero and fail silent',async()=>{
  let t=1000,enabled=true,starts=[],nodes=[],wait,loadDelay;
  const p=createUiSoundPlayer({now:()=>t,available:()=>enabled,load:async url=>{
    if(loadDelay)await new Promise(r=>wait=r);
    return {path:url.pathname,slice(){return this;}};
  }});
  const ctx={state:'running',async decodeAudioData(b){return b;},createBufferSource(){let n={connect(){},disconnect(){},start(){starts.push(this.buffer.path)},stop(){this.stopped=true;}};nodes.push(n);return n;}},bus={};
  assert.equal(await p.play('tap',ctx,bus),true);
  assert.equal(await p.play('tap',ctx,bus),false);
  nodes.at(-1).onended();t+=25;assert.equal(await p.play('tap',ctx,bus),false);
  t+=100;assert.equal(await p.play('tap',ctx,bus),true);nodes.at(-1).onended();
  t+=120;assert.equal(await p.play('tap',ctx,bus),true);assert.equal(new Set(starts).size,3);
  p.stop();assert.equal(nodes.at(-1).stopped,true);
  enabled=false;assert.equal(await p.play('error',ctx,bus),false);
  enabled=true;loadDelay=true;const future=p.play('error',ctx,bus);await Promise.resolve();p.stop();loadDelay=false;wait();assert.equal(await future,false);assert.equal(starts.length,3);
  const bad=createUiSoundPlayer({load:()=>Promise.reject(Error('offline asset missing'))});
  assert.equal(await bad.play('tap',ctx,bus),false);
});
