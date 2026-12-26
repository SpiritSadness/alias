import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';

const {server,url}=await startDistServer(),origin=new URL(url).origin;
let browser;const errors=[];
try {
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--mute-audio']});
 const c=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'no-preference'});
 await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await c.addInitScript(()=>{
  localStorage.setItem('unify-offline-choice-v1','1');
  localStorage.setItem('unify-company-prompted-v1','1');
  localStorage.setItem('unify-company-v1',JSON.stringify([{id:'qa-a',name:'А',slot:0},{id:'qa-b',name:'Б',slot:1}]));
  // Simulate slow hardware only during scenic movement; timers, game/deadline
  // state and every other browser frame retain their real clocks.
  const real=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);let seq=0;const ids=new Map();
  window.qaSlow=true;
  window.requestAnimationFrame=fn=>{const id=++seq,run=time=>{ids.delete(id);fn(time);};if(qaSlow&&document.body?.classList.contains('scene-camera-moving'))ids.set(id,['timer',setTimeout(()=>run(performance.now()),112)]);else ids.set(id,['raf',real(run)]);return id;};
  window.cancelAnimationFrame=id=>{const item=ids.get(id);if(item){if(item[0]==='timer')clearTimeout(item[1]);else cancel(item[1]);ids.delete(id);}};
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
 const tap=a=>p.locator(`[data-action=${a}]:visible`).first().tap();
 const settled=()=>p.waitForFunction(()=>!document.querySelector('#app').inert&&!document.body.classList.contains('scene-switching'));
 await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
 await p.evaluate(()=>{window.watch=[];const timer=setInterval(()=>{const a=document.querySelector('#app'),stage=a.querySelector('.unify-stage-content'),button=a.querySelector('[data-action=tod-start-table]');if(stage&&button){const r=button.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);watch.push({t:performance.now(),inert:a.inert,marker:stage.dataset.sceneArrived??null,opacity:Number(getComputedStyle(stage).opacity),name:getComputedStyle(stage).animationName,arriving:a.classList.contains('is-scene-arriving'),hit:hit?.closest('[data-action=tod-start-table]')===button});}},15);window.stopWatch=()=>clearInterval(timer);});
 await tap('open-tod');await p.locator('[data-action=tod-start-table]').waitFor();await settled();await p.waitForTimeout(500);
 const trace=await p.evaluate(()=>{stopWatch();return watch;});
 assert.ok(trace.length>8,'actual destination sampled');
 assert.ok(trace.every(x=>!x.arriving),'slow journey took immediate watchdog branch, not ordinary parent fade');
 assert.ok(trace.filter(x=>!x.inert).length>5,'watchdog released real controls');
 assert.ok(trace.filter(x=>!x.inert).every(x=>x.marker==='true'&&x.opacity===1&&x.name==='none'),'unlocked stage is visible and never restarts its nested animation: '+JSON.stringify(trace));
 assert.ok(trace.at(-1).hit,'settled start button hit-testable');
 await tap('tod-start-table');await p.locator('[data-action=tod-spin]').first().waitFor();
 await tap('tod-back-setup');await p.locator('[data-action=tod-start-table]').waitFor();
 console.log('PASS slow watchdog visible/unlocked/interactive',JSON.stringify({samples:trace.length,first:trace[0],last:trace.at(-1)}));
 // Normal journey still uses its genuine RAF/arrival; neither mode loses its destination.
 await p.evaluate(()=>{qaSlow=false;});await tap('back-unify');await settled();await tap('open-tod');await p.waitForFunction(()=>document.body.classList.contains('scene-camera-moving'));
 await p.locator('[data-action=tod-start-table]').waitFor();await settled();
 assert.equal(await p.locator('.unify-stage-content').first().getAttribute('data-scene-arrived'),'true');
 assert.equal(await p.locator('.unify-stage-content').first().evaluate(s=>getComputedStyle(s).animationName),'none');
 await tap('back-unify');await settled();await p.emulateMedia({reducedMotion:'reduce'});
 await tap('open-tod');await p.locator('[data-action=tod-start-table]').waitFor();await settled();
 assert.equal(await p.locator('.unify-stage-content').first().evaluate(s=>Number(getComputedStyle(s).opacity)),1);
 assert.deepEqual(errors,[]);console.log('PASS ordinary and reduced route remain interactive without a duplicate entrance');
 await c.close();
}finally{await browser?.close();server.closeAllConnections();server.close();}
