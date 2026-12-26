// Device-inset emulation is not a native-device test. A deliberately long
// synthetic prompt verifies that the thumb optimization never locks the page.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();let b;
try{
 b=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for(const [width,height]of [[393,873],[844,390]]){
  const c=await b.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1','[{"name":"Ника"},{"name":"Лев"}]');localStorage.setItem('unify-offline-choice-v1','1');}});
  const p=await c.newPage();p.setDefaultTimeout(7500);await p.goto(url);const click=a=>p.locator('[data-action="'+a+'"]:visible').first().click();
  await click('open-never');await click('never-start');const next=p.locator('[data-action=never-next]'),shell=p.locator('.is-party-play');
  await p.evaluate(()=>document.fonts.ready);
  const cdp=await c.newCDPSession(p);
  const padding=()=>shell.evaluate(e=>parseFloat(getComputedStyle(e).paddingBottom));
  const pad0=await padding();
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom:34,bottomMax:34}});
  await p.waitForFunction(([selector,pad])=>parseFloat(getComputedStyle(document.querySelector(selector)).paddingBottom)>=pad+33,['.is-party-play',pad0]);
  const rect=await next.boundingBox();if(width<height){assert.ok(rect.y+rect.height<=height-34);assert.equal(await p.evaluate(()=>scrollY),0);}
  await p.evaluate(()=>{
   const t=document.querySelector('.tod-prompt-text');
   t.textContent='…отправлял письмо с подробным рассказом о том, как всей компанией добирались домой в снегопад и потом долго обсуждали самую смешную часть этой истории.';
   const es=[...document.querySelectorAll('#app :is(button,strong,p,span,small,h2)')].filter(e=>e.checkVisibility());
   const sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));es.forEach((e,i)=>e.style.fontSize=2*sizes[i]+'px');
  });
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  const question=p.locator('.tod-prompt-text'),r=await question.boundingBox();assert.ok(r.height>60);
  assert.equal(await question.evaluate(e=>e.scrollHeight<=e.clientHeight+1),true,'no cropped prompt');
  await next.scrollIntoViewIfNeeded();
  assert.ok(await next.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=-1&&r.bottom<=innerHeight+1&&r.width>=48&&r.height>=48&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'next reachable by ordinary scroll');
  const before=Date.now();await next.tap();await p.waitForFunction(()=>{const t=document.querySelector('.tod-prompt-text')?.textContent?.trim();return !!t&&!t.includes('снегопад')},undefined,{timeout:5000});console.log('actual next card displayed after',Date.now()-before,'ms');assert.ok(!(await question.innerText()).includes('снегопад'));
  console.log('PASS safe inset +34px, real next, long doubled-text prompt and normal scroll',width,height);
  await c.close();
 }
}finally{await b?.close();server.closeAllConnections();server.close();}
