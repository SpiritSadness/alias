import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();let b;
try{
 b=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 const c=await b.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'no-preference'});
 const p=await c.newPage();p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
 await p.evaluate(async()=>{await navigator.serviceWorker.ready;localStorage.setItem('unify-company-v1','[{"name":"А"},{"name":"Б"}]');localStorage.setItem('unify-company-prompted-v1','1')});
 await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await c.setOffline(true);
 const selector='#hub-backdrop canvas.hub-ambient';
 const visible=()=>p.waitForFunction(sel=>{const el=document.querySelector(sel);return el&&!el.hidden},selector);
 const pixels=()=>p.locator(selector).evaluate(el=>el.toDataURL());
 const sizes=()=>p.locator('#hub-backdrop').evaluate(e=>Array.from(e.children).map(el=>[el.offsetWidth,el.offsetHeight,getComputedStyle(el).objectPosition,getComputedStyle(el).objectFit]));
 for(const scene of ['cabin','cafe','campfire','veranda','winterVillage']){
  await p.evaluate(s=>{sessionStorage.removeItem('unify-hub-session-v1');localStorage.setItem('unify-hub-scene-v1',JSON.stringify({scene:s,opens:0,day:null}))},scene);
  await p.reload();await visible();
  assert.equal(await p.locator('#hub-backdrop').getAttribute('data-scene'),scene);
  const a=await pixels();await p.waitForTimeout(600);assert.notEqual(await pixels(),a,scene);
  const [img,canvas]=await sizes();assert.deepEqual(canvas,img,scene);
  await p.emulateMedia({reducedMotion:'reduce'});await p.locator(selector+'[hidden]').waitFor({state:'attached'});
  const still=await pixels();await p.waitForTimeout(350);assert.equal(await pixels(),still);
  await p.emulateMedia({reducedMotion:'no-preference'});await visible();
  console.log(scene, 'moving offline, reduced motion stops, equal cover geometry');
 }
 const hit=a=>p.locator('[data-action="'+a+'"]:visible').first().click();
 await hit('open-company');await p.locator('#company-dialog[open] input').first().click();
 const geometry=await sizes();
 for(const h of [506,300]){await p.setViewportSize({width:393,height:h});await p.waitForFunction(h=>innerHeight===h,h);assert.deepEqual(await sizes(),geometry);}
 await p.setViewportSize({width:393,height:873});await hit('company-done');
 await p.setViewportSize({width:700,height:350});await p.waitForFunction(()=>matchMedia('(orientation:landscape)').matches);
 const [img,canvas]=await sizes();assert.deepEqual(canvas,img);
 await p.setViewportSize({width:393,height:873});await hit('open-danetki');await p.locator('#hub-backdrop[hidden]').waitFor({state:'attached'});
 await p.locator(selector+'[hidden]').waitFor({state:'attached'});const stopped=await pixels();await p.waitForTimeout(500);assert.equal(await pixels(),stopped);
 await hit('back-unify');await visible();await p.evaluate(()=>document.documentElement.dataset.calmMotion='true');await p.locator(selector+'[hidden]').waitFor({state:'attached'});
 assert.deepEqual(errors,[]);console.log('PASS geometry, lifecycle, all five local animated scenes');
}finally{await b?.close();server.closeAllConnections();server.close();}
