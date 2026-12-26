import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';

const {server,url}=await startDistServer(),origin=new URL(url).origin;
let browser;const errors=[];
const players=['Ира','Лев','Маша','Паша'].map((name,slot)=>({id:'runtime-'+slot,slot,name}));
const tap=(p,a)=>p.locator(`[data-action="${a}"]:visible`).first().tap();
const ready=p=>p.waitForFunction(()=>document.documentElement.dataset.startup==='ready'&&!document.querySelector('#app').inert&&!document.body.classList.contains('scene-switching'));
const gain=(p,g)=>p.waitForFunction(g=>[...document.querySelectorAll('audio[data-menu-music]')].some(a=>!a.paused&&a.readyState>=2&&Math.abs(a.volume-g)<.002),g);
const active=p=>p.waitForFunction(()=>[...document.querySelectorAll('audio[data-menu-music]')].filter(a=>!a.paused&&a.readyState>=2&&a.volume>.005).length===1);
async function profile({mode='normal',landscape=false,abort=null}={}){
 const c=await browser.newContext({viewport:landscape?{width:873,height:393}:{width:393,height:873},deviceScaleFactor:landscape?3:1,isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:mode==='reduce'?'reduce':'no-preference'});
 await c.route('**/*',r=>new URL(r.request().url()).origin!==origin||abort?.(new URL(r.request().url()).pathname)?r.abort():r.continue());
 await c.addInitScript(({players,calm})=>{
  if(!localStorage.getItem('unify-company-v1'))localStorage.setItem('unify-company-v1',JSON.stringify(players));
  localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-offline-choice-v1','1');
  if(!localStorage.getItem('unify-app-settings-v1'))localStorage.setItem('unify-app-settings-v1',JSON.stringify({calmMotion:calm}));
  window.qaRuntime={fills:0,rain:0,snow:0,frost:0,notes:0};
  const fill=CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect=function(...a){
    const s=this.fillStyle;if(this.canvas.id==='winter-canvas')qaRuntime.fills++;
    if(s==='rgba(151, 175, 175, 0.42)')qaRuntime.rain++;
    if(s==='rgba(234, 245, 255, 0.72)')qaRuntime.snow++;
    if(/^rgba\(175, 224, 255,/.test(s)&&this.canvas.id==='fx-canvas')qaRuntime.frost++;
    return fill.apply(this,a);
  };
  const osc=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){qaRuntime.notes++;return osc.apply(this,args)};
 },{players,calm:mode==='calm'});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(url);await ready(p);return {p,c};
}
async function activate(p){await tap(p,'open-unify-info');await p.locator('#unify-info-dialog[open] [data-action=close-dialog]').tap();await active(p);}
async function canvasState(p){return p.evaluate(()=>({hash:document.querySelector('#winter-canvas').toDataURL(),fills:qaRuntime.fills,notes:qaRuntime.notes}));}
// Deliberate 350ms private-card reveal protection is part of gameplay.
// Do not test a suppressed double-tap when testing timer or fallback.
async function extra(p,type){await p.waitForTimeout(500);await p.locator(`[data-action=extra-act][data-extra-type=${type}]:visible`).first().tap();}

try {
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--mute-audio']});
 for(const mode of ['calm','reduce']){
  const {p,c}=await profile({mode,landscape:true});try{
   await tap(p,'open-alias');await ready(p);await p.waitForTimeout(500);
   const before=await canvasState(p);await p.waitForTimeout(400);const idle=await canvasState(p);
   assert.equal(idle.hash,before.hash,mode+' idle image');assert.equal(idle.fills,before.fills,mode+' idle redraw');
   await p.mouse.click(174,265);await p.waitForTimeout(500);const after=await canvasState(p);
   assert.equal(after.hash,idle.hash,mode+' cat should remain still');assert.equal(after.fills,idle.fills,mode+' hit should not restart redraw');
   assert.ok(after.notes>idle.notes,mode+' preserved scene sound');console.log('PASS reduced cat',mode,{idleFills:idle.fills-before.fills,tapFills:after.fills-idle.fills,notes:after.notes-idle.notes});
  }finally{await c.close();}
 }
 {
  const {p,c}=await profile({mode:'reduce'});try{
   await tap(p,'open-alias');await ready(p);await tap(p,'new-game');
   await p.locator('[data-action=setup-step][data-step="1"]').tap();await p.locator('[data-action=set-mode][data-value=custom]').tap();
   const input=p.locator('input[data-field=round-seconds]');await input.fill('10');await input.blur();await p.waitForTimeout(300);
   await tap(p,'start-game');await tap(p,'start-turn');await p.locator('[data-action=correct]').waitFor({timeout:15000});
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.timer.durationMs),10000);
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.phase==='lastWord',{},{timeout:13000});
   await p.waitForTimeout(750);assert.equal(await p.evaluate(()=>qaRuntime.frost),0,'reduced timeout decoration');
   console.log('PASS real 10s timeout, lastWord, zero frost overlay');
  }finally{await c.close();}
 }
 {
  let failing=true;const {p,c}=await profile({abort:x=>failing&&x==='/assets/extra/five.svg'});try{
   await tap(p,'open-five');await p.locator('[data-extra-game=five]').waitFor();await ready(p);
   assert.equal(await p.locator('#extra-backdrop').getAttribute('data-art-ready'),'fallback');
   assert.equal(await p.locator('#extra-backdrop').getAttribute('data-scene'),'five');assert.equal(await p.locator('#extra-backdrop img').isVisible(),false);
   await extra(p,'start');await extra(p,'peek');await extra(p,'go');await extra(p,'answered');
   await p.locator('.extra-shell[data-extra-step=judge]').waitFor();
   await extra(p,'yes');
   await p.locator('[data-extra-type=next]').waitFor();
   await tap(p,'back-unify');await p.locator('.unify-hub-panel').waitFor();await ready(p);
   failing=false;await tap(p,'open-five');await p.locator('[data-extra-game=five]').waitFor();await ready(p);
   assert.equal(await p.locator('#extra-backdrop').getAttribute('data-art-ready'),'decoded');
   assert.ok(await p.locator('#extra-backdrop img').evaluate(i=>i.naturalWidth>0&&i.currentSrc.endsWith('/five.svg')));
   console.log('PASS local game played through missing SVG, returns, next entry recovers artwork');
  }finally{await c.close();}
 }
 {
  const {p,c}=await profile({mode:'normal'});try{
   await tap(p,'open-danetki');await ready(p);await tap(p,'back-unify');await ready(p);
   const x=await p.evaluate(()=>qaRuntime);assert.equal(x.rain,0);assert.ok(x.snow>0);console.log('PASS winter office route',x);
  }finally{await c.close();}
 }
 {
  const {p,c}=await profile({mode:'reduce'});try{
   await activate(p);await tap(p,'open-tod');await ready(p);await gain(p,.091728);
   await tap(p,'tod-start-table');await tap(p,'tod-skip-spin');await p.locator('[data-action=tod-pick][data-kind=truth]').tap();
   await gain(p,.091728);await tap(p,'tod-toggle-action-timer');await gain(p,.05096);
   await tap(p,'tod-toggle-action-timer');await gain(p,.091728);await p.waitForTimeout(3000);await gain(p,.091728);
   console.log('PASS ToD pause unducks immediately/stably');await tap(p,'tod-back-setup');await tap(p,'back-unify');await ready(p);
   await tap(p,'open-five');await ready(p);await gain(p,.091728);await extra(p,'start');await extra(p,'peek');await extra(p,'go');await gain(p,.05096);
   await extra(p,'pause');await gain(p,.091728);await extra(p,'resume');await gain(p,.05096);await extra(p,'answered');await gain(p,.091728);
   await p.locator('.extra-shell[data-extra-step=judge]').waitFor();await extra(p,'yes');await p.locator('[data-extra-type=next]').waitFor();await gain(p,.091728);
   console.log('PASS Five timer start/pause/resume/end unchanged');
  }finally{await c.close();}
 }
 {
  const {p,c}=await profile({mode:'reduce'});try{
   await activate(p);await gain(p,.1274);
   const q=await c.newPage();q.on('pageerror',e=>errors.push(String(e)));await q.goto(url);await ready(q);await q.bringToFront();await activate(q);await gain(q,.1274);
   // A passive foreign mute must not replace the first tab's currently open modal.
   await tap(p,'open-unify-info');const marker=await p.locator('#unify-info-dialog').evaluate(d=>{d.dataset.qaMarker='retained';return d.dataset.qaMarker;});
   await tap(q,'toggle-sound');
   await p.waitForFunction(()=>[...document.querySelectorAll('audio[data-menu-music]')].every(a=>a.paused&&a.volume===0));
   assert.equal(await p.locator('[data-action=toggle-sound]').first().getAttribute('aria-label'),'Включить звуки');
   assert.equal(await p.locator('#unify-info-dialog[open]').getAttribute('data-qa-marker'),marker);
   assert.equal(await p.evaluate(()=>localStorage.getItem('alias-sound')),'off');
   await tap(q,'toggle-sound');await gain(q,.1274);await gain(p,.1274);
   console.log('PASS cross-tab mute/unmute and passive modal preservation');await q.close();
  }finally{await c.close();}
 }
 assert.deepEqual(errors,[]);
 console.log('PASS audit fixes through real mobile touch entry point');
} finally { await browser?.close();server.closeAllConnections();server.close(); }
