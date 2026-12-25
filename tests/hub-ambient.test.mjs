import test from 'node:test';
import assert from 'node:assert/strict';
import {drawHubAmbient,cafeRainCount,cafeRainParticle} from '../src/ui/hub-ambient.js';
const scenes=['cabin','cafe','campfire','veranda','winterVillage'];
function frame(scene,t) {
 const marks=[];
 const ctx={clearRect(...r){assert.deepEqual(r,[0,0,180,380])},fillRect(x,y,w,h){marks.push([x,y,w,h,this.fillStyle,this.globalAlpha])}};
 drawHubAmbient(ctx,scene,t,{winter:false});
 for(const [x,y,w,h,color,a] of marks){
  assert.ok(x>=0&&y>=0&&x+w<=180&&y+h<=380,scene);
  // The café rain spans the sky behind the HTML wordmark, not a cutout.
  if(scene!=='cafe')assert.ok(y>=72 || x+w<50 || x>130,'Wordmark exclusion: '+scene);
  else assert.ok(a<=.58,'Rain must remain a translucent detail');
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
  assert.ok(frames.every(m=>m.length<=(scene==='cafe'?52:30)&&m.length>0),scene);
 }
});
test('unknown/fallback painting has no localized overlay',()=>assert.deepEqual(frame('unknown',2),[]));

test('each rain drop falls with a fixed vector and respawns outside the sky',()=>{
 assert.equal(cafeRainCount,24);
 for(let i=0;i<cafeRainCount;i++){
   const track=Array.from({length:721},(_,n)=>cafeRainParticle(n/60,i));
   assert.ok(Math.min(...track.map(m=>m.y))<-6,'drop born inside frame');
   assert.ok(Math.max(...track.map(m=>m.y))>140,'drop does not reach the pavement');
   let lastGrid=null, stationary=0;
   for(let j=1;j<track.length;j++){
     const [a,b]=[track[j-1],track[j]];
     assert.equal(a.length,b.length);assert.equal(a.opacity,b.opacity);
     if(a.lap!==b.lap){
       assert.ok(a.y>=a.ground-a.speed/60-1&&b.y+b.length<0,'visible respawn of '+i);
       stationary=0;lastGrid=null;continue;
     }
     const dy=b.y-a.y,dx=b.x-a.x;
     assert.ok(Math.abs(dy-a.speed/60)<1e-8,'nonconstant vertical speed '+i);
     assert.ok(Math.abs(dx+.25*dy)<1e-8,'inconsistent wind direction '+i);
     assert.ok(dy>0&&dy<=1,'excessive pixel travel '+i);
     const grid=Math.floor(b.y);
     stationary=grid===lastGrid?stationary+1:0;lastGrid=grid;
     assert.ok(stationary<2,'pixel stuck for more than two display frames');
   }
 }
});
// A moving canvas is not enough: the previous implementation animated each
// drop but left a 52px-wide empty center. Cover every column at every height
// across several full cycles; period and phase are not tied to wall-clock.
test('cafe rain covers the entire exposed sky and air column over time',()=>{
 const coverage=Array.from({length:10},()=>Array(12).fill(0));
 for(let tick=0;tick<=300;tick++){
   const drops=frame('cafe',tick*.04).filter(mark=>['#adbbcc','#a6b6c8'].includes(mark[4]));
   const seen=new Set();
   for(const [x,y,w,h,color,a] of drops){
     if(a>=.14)for(let yy=y;yy<Math.min(y+h,150);yy++)seen.add(Math.floor(yy/15)*12+Math.floor(x/15));
   }
   for(const cell of seen)coverage[Math.floor(cell/12)][cell%12]++;
 }
 for(const row of coverage){
   const mean=row.reduce((a,b)=>a+b)/row.length;
   assert.ok(mean>40,'Rain contrast/amount is too low');
   assert.ok(Math.min(...row)>=.07*301,'A rain cell remains empty for too long: '+row.join(','));
   assert.ok(Math.min(...row)>=.52*mean,'Gap in the rain at this height: '+row.join(','));
   assert.ok(Math.max(...row)<=1.65*mean,'Rain concentrated in only a few lanes: '+row.join(','));
 }
});

// The winter field is a distinct, bounded full-width layer. Classic rain
// remains under its original regression above (no reduced assertions).
test('winter field moves everywhere outdoors and only within clipped indoor zones',()=>{
 const fields={};
 for(const scene of scenes){const changed=new Set();const bins=new Set();for(let i=0;i<=480;i++){const out=[];const ctx={clearRect(){},fillRect(x,y,w,h){out.push([x,y,w,h,this.fillStyle,this.globalAlpha]);assert.ok(x>=0&&y>=0&&x+w<=180&&y+h<=380);if(['#f4f1e7','#cedee6'].includes(this.fillStyle)){bins.add(Math.floor(x/15)+'/'+Math.floor(y/15));assert.ok(scene!=='cabin'||x>=14&&x<101&&y>=57&&y<111&&!(x>=44&&x<47)&&!(x>=74&&x<77)&&!(y>=81&&y<83));}}};drawHubAmbient(ctx,scene,i*.04,{winter:true});changed.add(JSON.stringify(out));}assert.ok(changed.size>250,scene);fields[scene]=bins;}
 for(const scene of ['cafe','campfire','winterVillage'])for(let x=0;x<12;x++)for(let y=0;y<10;y++)assert.ok(fields[scene].has(x+'/'+y),scene+' gap '+x+'/'+y);
});
