import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startDistServer, findChromeExecutable } from './e2e-smoke.mjs';

const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'igrolampa-boot-recovery-'));
let browser,server;
try {
  await fs.cp('dist',tmp,{recursive:true});
  // Fault injection changes only the test worker. Every production file and
  // its exact cache integrity remains unchanged until the explicit incomplete
  // case. Test markers live in an unrelated cache, never in the app kit.
  const worker=path.join(tmp,'sw.js');
  const sw=await fs.readFile(worker,'utf8');
  const needle='    if(navigation){';
  assert.ok(sw.includes(needle));
  // The graph uses immutable per-resource URLs: a CSS-only release can keep
  // its previously verified app module URL. Fault the exact URL imported by
  // the shipped entry and require it to be present in this worker's file kit.
  const entry=await fs.readFile(path.join(tmp,'entry.js'),'utf8');
  const imports=[...entry.matchAll(/import\(['"](\.\/app\.js\?v=\d+)['"]\)/g)].map(m=>m[1]);
  assert.equal(imports.length,1,'expected one shipped main module import');
  const listed=sw.match(/const FILES = \[([\s\S]*?)\];/)[1];
  assert.ok([...listed.matchAll(/'([^']+)'/g)].some(m=>m[1]===imports[0]),'entry and worker must agree on exact app URL');
  const injected=`    if(!navigation&&u.href===new URL(${JSON.stringify(imports[0])},scope).href){
      const qa=await caches.open('qa-boot-fault');
      const key=new URL('.qa-boot-fault',scope);
      const data=await qa.match(key);
      if(data){
        const fault=await data.json();
        if(fault.count>0){
          const counter=new URL('.qa-boot-fault-count',scope),seen=await qa.match(counter);
          await qa.put(counter,new Response(String(Number(seen?await seen.text():0)+1)));
          if(fault.count===1)await qa.delete(key);
          else await qa.put(key,new Response(JSON.stringify({...fault,count:fault.count-1})));
          if(fault.incomplete)await (await caches.open(CACHE)).delete(new URL(FILES.find(f=>f.startsWith('./preferences.js?v=')),scope));
          if(fault.wrong)await qa.put(new URL('.qa-boot-wrong',scope),new Response('wrong'));
          // Make the failed document's opaque curtain observable even on fast CI.
          await new Promise(resolve=>setTimeout(resolve,150));
          return Response.error();
        }
      }
    }
`;
  let fixture=sw.replace(needle,injected+needle);
  const status='if (msg.type===\'OFFLINE_STATUS\') { reply={ready:true,version:VERSION}; return; }';
  assert.ok(fixture.includes(status));
  fixture=fixture.replace(status,`if (msg.type==='OFFLINE_STATUS') {
    const qa=await caches.open('qa-boot-fault');const key=new URL('.qa-boot-wrong',scope);
    const wrong=await qa.match(key);if(wrong)await qa.delete(key);
    reply={ready:true,version:wrong?String(Number(VERSION)+1):VERSION}; return;
  }`);
  await fs.writeFile(worker,fixture);
  const served=await startDistServer(tmp);server=served.server;const url=served.url;
  browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
  const c=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'});
  await c.addInitScript(()=>{
    if(location.protocol!=='http:')return;
    if(!localStorage.getItem('unify-company-v1')){
      localStorage.setItem('unify-company-v1','[{"name":"А","id":"a"},{"name":"Б","id":"b"}]');
      localStorage.setItem('unify-company-prompted-v1','1');
      localStorage.setItem('unify-offline-choice-v1','1');
    }
    let count=0;try{count=Number(sessionStorage.getItem('qa-loads')||0)+1;sessionStorage.setItem('qa-loads',String(count));}catch{}
    const phases=[];
    const frame=()=>{
      const cover=document.querySelector('#startup-curtain'),canvas=document.querySelector('#winter-canvas');
      if(cover&&canvas&&document.documentElement.dataset.startup==='pending')phases.push([getComputedStyle(cover).opacity,getComputedStyle(canvas).visibility]);
      if(phases.length<600&&document.documentElement.dataset.startup==='pending')requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    addEventListener('pagehide',()=>{
      try{sessionStorage.setItem('qa-prior-frames',JSON.stringify(phases));}catch{}
    });
  });
  const p=await c.newPage();await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  await p.waitForFunction(()=>navigator.serviceWorker.controller);
  const hit=a=>p.locator('[data-action='+a+']:visible').first().click();
  await hit('open-alias');await hit('new-game');await p.locator('[data-action=setup-step][data-step="2"]').click();await hit('start-game');await hit('start-turn');
  await p.locator('[data-action=correct]').waitFor();await p.waitForTimeout(330);await hit('correct');await hit('pause-timer');
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.timer?.paused);
  const old=await p.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game);
  const verify=async(page)=>{
    const g=await page.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game);
    for(const k of ['gameId','phase','turn','activeTeam','word','teams','timer'])assert.deepEqual(g[k],old[k],k);
  };
  await c.setOffline(true);
  for(const [name,fault,expected,count]of [
    ['one failed module',{count:1},'ready',2],
    ['two failed modules',{count:2},'error',2],
    ['wrong generation',{count:1,wrong:true},'error',1],
    ['incomplete kit',{count:1,incomplete:true},'error',1]
  ]){
    await p.evaluate(async fault=>{const cache=await caches.open('qa-boot-fault');await cache.delete(new URL('.qa-boot-fault-count',location.origin));await cache.put(new URL('.qa-boot-fault',location.origin),new Response(JSON.stringify(fault)));},fault);
    const cold=await c.newPage(),navs=[];
    cold.on('response',r=>{if(r.request().isNavigationRequest()&&r.url()===url)navs.push([r.status(),r.fromServiceWorker()]);});
    await cold.goto(url,{waitUntil:'domcontentloaded'});
    // App recovery alone may navigate. The test only observes the window.
    await cold.waitForFunction(expected=>document.documentElement.dataset.startup===expected,expected,{polling:100,timeout:16000});
    if(expected==='ready')await cold.locator('[data-action=resume-timer]').waitFor();
    await cold.waitForTimeout(300);
    const injectedCount=await p.evaluate(async()=>{const q=await caches.open('qa-boot-fault'),r=await q.match(new URL('.qa-boot-fault-count',location.origin));return r?Number(await r.text()):0;});
    assert.equal(injectedCount,fault.count,name+': every requested network fault reached the actual module');
    assert.deepEqual(navs,Array.from({length:count},()=>[200,true]),name);
    assert.equal(await cold.evaluate(()=>Number(sessionStorage.getItem('qa-loads'))),count,name+' reload limit');
    assert.equal(await cold.locator('meta[name=unify-build]').getAttribute('content'),sw.match(/unify-static-v(\d+)/)[1]);
    if(expected==='ready'){
      assert.equal(await cold.evaluate(()=>sessionStorage.getItem('igrolampa-startup-recovery-v1')),null);
      const frames=await cold.evaluate(()=>JSON.parse(sessionStorage.getItem('qa-prior-frames')||'[]'));
      assert.ok(frames.length>0&&frames.every(([opacity,visibility])=>opacity==='1'&&visibility==='hidden'),'prior document must stay branded/opaque');
    }
    await verify(cold);await cold.close();
    console.log('PASS',name,count,'worker-served documents, paused raw state unchanged');
  }
  await c.close();
  // Business/storage failure is not a module fetch error. No automatic reload.
  const business=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
  await business.addInitScript(()=>{IDBFactory.prototype.open=function(){throw new DOMException('QA denied storage','SecurityError')};window.qaLoad=1;});
  const errorPage=await business.newPage();let loads=0;errorPage.on('response',r=>{if(r.request().isNavigationRequest())loads++});
  await errorPage.goto(url);await errorPage.waitForFunction(()=>document.documentElement.dataset.startup==='error');
  await errorPage.waitForTimeout(350);assert.equal(loads,1);await business.close();
  console.log('PASS business storage error: no automatic reload');
} finally { await browser?.close();server?.closeAllConnections();server?.close();await fs.rm(tmp,{recursive:true,force:true}); }
