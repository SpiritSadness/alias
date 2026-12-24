import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
import {HUB_SCENES} from '../src/services/hub-scenery.js';
const {server,url}=await startDistServer();let b;
try{
 b=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 const c=await b.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'});
 const p=await c.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
 const hit=a=>p.locator('[data-action="'+a+'"]:visible').first().click();
 await p.goto(url);await p.locator('.unify-launch-card').first().waitFor();
 const layer=p.locator('#hub-backdrop'),getScene=()=>layer.getAttribute('data-scene');
 const ready=async()=>{await p.waitForFunction(()=>{const i=document.querySelector('#hub-backdrop img');return !i.hidden && i.complete && i.naturalWidth>0})};
 await ready();assert.equal(await getScene(),'cabin');
 await p.evaluate(async()=>{await navigator.serviceWorker.ready;localStorage.setItem('unify-company-v1','[{"name":"А"},{"name":"Б"}]');localStorage.setItem('unify-company-prompted-v1','1')});
 await p.reload();await p.waitForFunction(()=>navigator.serviceWorker.controller);
 const art=await p.evaluate(async()=>{const cache=await caches.open('unify-static-v'+document.querySelector('[name=unify-build]').content);return (await cache.keys()).map(x=>x.url).filter(x=>x.includes('/assets/hub/')&&x.endsWith('.webp'))});
 assert.equal(art.length,5,'All five paintings are in the same complete offline kit');await c.setOffline(true);
 for(const scene of HUB_SCENES){
  await p.evaluate(scene=>localStorage.setItem('unify-hub-scene-v1',JSON.stringify({scene,opens:0,day:null})),scene);
  const x=await c.newPage();x.on('pageerror',e=>errors.push(e.message));
  await x.goto(url);await x.waitForFunction(()=>{const i=document.querySelector('#hub-backdrop img');return i?.complete&&i.naturalWidth>0});
  assert.equal(await x.locator('#hub-backdrop').getAttribute('data-scene'),scene);
  const bounds=await x.locator('#hub-backdrop img').evaluate(i=>[i.naturalWidth,i.naturalHeight,i.clientWidth,i.clientHeight]);assert.equal(bounds[2],393);assert.equal(bounds[3],873);
  await x.close();
 }
 for(const game of ['alias','tod','never','danetki']){
  await hit('open-'+game);await layer.waitFor({state:'hidden'});await hit('back-unify');await layer.waitFor({state:'visible'});await ready();assert.equal(await getScene(),'cabin');
 }
 const artBox=()=>layer.evaluate(e=>[e.offsetWidth,e.offsetHeight,getComputedStyle(e.firstElementChild).objectPosition]);
 const base=await artBox();await hit('open-company');await p.locator('#company-dialog[open] input').first().click();
 for(const height of [506,300]){await p.setViewportSize({width:393,height});await p.waitForFunction(h=>innerHeight===h,height);assert.deepEqual(await artBox(),base,'Editing names must not change the backdrop or camera crop');}
 await p.setViewportSize({width:393,height:873});await hit('company-done');
 await hit('open-unify-settings');await p.locator('#unify-settings-dialog[open]').waitFor();await p.locator('#unify-settings-dialog .settings-done').click();assert.equal(await getScene(),'cabin');
 await p.setViewportSize({width:700,height:350});await p.waitForFunction(()=>matchMedia('(orientation:landscape)').matches && getComputedStyle(document.querySelector('#hub-backdrop img')).objectPosition==='50% 27%');
 assert.equal(await layer.locator('img').evaluate(i=>getComputedStyle(i).objectPosition),'50% 27%');
 const unavailable=await b.newContext({viewport:{width:320,height:568},serviceWorkers:'block',reducedMotion:'reduce'});
 await unavailable.route('**/assets/hub/*.webp',r=>r.abort());
 const m=await unavailable.newPage();await m.goto(url);await m.waitForFunction(()=>document.documentElement.dataset.startup==='ready' && document.querySelector('#hub-backdrop').dataset.artReady==='fallback');
 await m.locator('#hub-backdrop img[hidden]').waitFor({state:'attached'});
 assert.ok(await m.locator('.unify-launch-card').first().isVisible());await m.locator('[data-action=open-danetki]').click();await m.locator('.danetki-shell').waitFor();
 assert.deepEqual(errors,[]);await unavailable.close();await c.close();console.log('PASS five decoded offline hub paintings; stable across games, settings, landscape; missing artwork never blocks the menu');
}finally{await b?.close();server.closeAllConnections();server.close();}
