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
 // A real user sees a foreground window. Default Playwright RAF polling can
 // be suspended in a background tab even when the image already decoded.
 // Inspect resolved DOM from Node on a bounded wall clock, and fail loudly if
 // a complete kit did not deliver the exact visible painting.
 const watch=page=>{
  const issues=[],navigations=[],priorIssues=[];
  page.on('response',r=>{
   if(r.request().isNavigationRequest()&&r.url()===url){
    if(navigations.length)priorIssues.push(...issues);
    issues.length=0;
    navigations.push({status:r.status(),worker:r.fromServiceWorker()});
   }
  });
  page.on('pageerror',e=>issues.push('pageerror: '+e.message));
  page.on('requestfailed',r=>{if(r.url().startsWith(url))issues.push(r.url()+' '+r.failure()?.errorText)});
  return {issues,navigations,priorIssues};
 };
 const snapshot=page=>page.evaluate(()=>{
  const layer=document.querySelector('#hub-backdrop'),i=layer?.querySelector('img');
  return {phase:document.documentElement.dataset.startup,art:layer?.dataset.artReady,scene:layer?.dataset.scene,
   layerHidden:layer?.hidden,imageHidden:i?.hidden,complete:i?.complete,width:i?.naturalWidth,
   size:[i?.clientWidth,i?.clientHeight],imageSource:i?.getAttribute('src'),
   visibility:document.visibilityState,controller:navigator.serviceWorker?.controller?.scriptURL,
   url:location.href};
 });
 const waitDecoded=async(page,expected,issues=[])=>{
  await page.bringToFront();
  const end=Date.now()+15000;
  let state;
  while(Date.now()<end){
   try { state=await snapshot(page); }
   catch(error) {
    // A real application recovery may replace the document while we inspect
    // it; the test does not navigate or retry, it observes that same window.
    if(!/Execution context was destroyed|Cannot find context|navigation/i.test(String(error)))throw error;
    await new Promise(r=>setTimeout(r,60));continue;
   }
   if(state.phase==='error'||state.art==='fallback')break;
   if(state.phase==='ready'&&state.art==='decoded'&&state.scene===expected&&
      state.complete&&state.width>0&&!state.layerHidden&&!state.imageHidden&&
      state.size.every(v=>v>0))return state;
   await new Promise(r=>setTimeout(r,60));
  }
  throw Error('Offline painting not decoded: '+JSON.stringify({expected,state,issues}));
 };
 const ready=()=>waitDecoded(p,'cabin');
 await ready();assert.equal(await getScene(),'cabin');
 await p.evaluate(async()=>{await navigator.serviceWorker.ready;localStorage.setItem('unify-company-v1','[{"name":"А"},{"name":"Б"}]');localStorage.setItem('unify-company-prompted-v1','1')});
 const reload=await p.reload();assert.equal(reload?.status(),200);
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{polling:100});
 await ready();
 const art=await p.evaluate(async()=>{const cache=await caches.open('unify-static-v'+document.querySelector('[name=unify-build]').content);return (await cache.keys()).map(x=>x.url).filter(x=>x.includes('/assets/hub-winter/')&&x.endsWith('.webp'))});
 assert.equal(art.length,5,'All five paintings are in the same complete offline kit');await c.setOffline(true);
 for(const scene of HUB_SCENES){
  await p.evaluate(scene=>localStorage.setItem('unify-hub-scene-v1',JSON.stringify({scene,opens:0,day:null})),scene);
  const x=await c.newPage(),{issues,navigations,priorIssues}=watch(x);x.on('pageerror',e=>errors.push(e.message));
  await x.bringToFront();
  const nav=await x.goto(url,{waitUntil:'domcontentloaded'});
  assert.equal(nav?.status(),200,'Offline navigation must return a complete app document');
  assert.equal(nav?.fromServiceWorker(),true,'Cold offline document must be served by its worker');
  const decoded=await waitDecoded(x,scene,issues);
  assert.ok(decoded.controller,'Offline document must have a worker controller');
  assert.deepEqual(decoded.size,[393,873]);assert.deepEqual(issues,[],'No failed local requests in the final offline document '+scene);
  assert.ok(navigations.length>=1&&navigations.length<=2,'At most one verified automatic startup recovery');
  assert.ok(navigations.every(n=>n.status===200&&n.worker),'Every cold navigation served one complete worker document');
  if(navigations.length===2)console.log('Recovered one verified transient import failure before '+scene+' became visible',priorIssues);
  await x.close();
 }
 await p.bringToFront();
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
 await unavailable.route('**/assets/hub-winter/*.webp',r=>r.abort());
 const m=await unavailable.newPage();await m.goto(url);await m.waitForFunction(()=>document.documentElement.dataset.startup==='ready' && document.querySelector('#hub-backdrop').dataset.artReady==='fallback');
 await m.locator('#hub-backdrop img[hidden]').waitFor({state:'attached'});
 assert.ok(await m.locator('.unify-launch-card').first().isVisible());await m.locator('[data-action=open-danetki]').click();await m.locator('.danetki-shell').waitFor();
 assert.deepEqual(errors,[]);await unavailable.close();await c.close();console.log('PASS five decoded offline hub paintings; stable across games, settings, landscape; missing artwork never blocks the menu');
}finally{await b?.close();server.closeAllConnections();server.close();}
