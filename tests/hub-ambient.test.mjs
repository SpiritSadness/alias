import test from 'node:test';
import assert from 'node:assert/strict';
import {drawHubAmbient} from '../src/ui/hub-ambient.js';
const scenes=['cabin','cafe','campfire','veranda','winterVillage'];
function frame(scene,t) {
 const marks=[];
 const ctx={clearRect(...r){assert.deepEqual(r,[0,0,180,380])},fillRect(x,y,w,h){marks.push([x,y,w,h,this.fillStyle,this.globalAlpha])}};
 drawHubAmbient(ctx,scene,t);
 for(const [x,y,w,h,color,a] of marks){
  assert.ok(x>=0&&y>=0&&x+w<=180&&y+h<=380,scene);
  assert.ok(y>=72 || x+w<50 || x>130,'Wordmark exclusion: '+scene);
  assert.ok(w*h<=18&&a>=0&&a<=1,scene);
 }
 assert.equal(ctx.globalAlpha,1);
 return marks;
}
test('all five hub paintings have distinct, deterministic localized movement',()=>{
 const first=scenes.map(s=>frame(s,0));
 assert.equal(new Set(first.map(JSON.stringify)).size,5);
 for(const scene of scenes){
  assert.deepEqual(frame(scene,.5),frame(scene,.5));
  const frames=Array.from({length:61},(_,i)=>frame(scene,i/12));
  assert.ok(new Set(frames.map(JSON.stringify)).size>40,scene);
  assert.ok(frames.every(m=>m.length<=30&&m.length>0),scene);
 }
});
test('unknown/fallback painting has no localized overlay',()=>assert.deepEqual(frame('unknown',2),[]));
