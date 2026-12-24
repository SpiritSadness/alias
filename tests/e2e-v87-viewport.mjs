// Device geometry exercise, not a claim that a real IME has been operated.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();let browser;
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 for(const [w,h,zoom] of [[393,873,100],[320,568,200],[700,350,100]]){
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1'))localStorage.setItem('unify-company-v1',JSON.stringify([{name:'',slot:0,id:'a'},{name:'Да',slot:1,id:'b'},{name:'Да',slot:2,id:'c'}]));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-offline-choice-v1','1')});
  const p=await c.newPage(),session=await c.newCDPSession(p),errors=[];
  p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
  const act=s=>p.locator('[data-action="'+s+'"]:visible').first(),tick=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await p.goto(url);await act('open-alias').waitFor();
  if(zoom>100) await p.addStyleTag({content:'html{font-size:200%!important}'});
  for(const name of ['alias','tod','never','danetki']){
   await act('open-'+name).click();const nav=act('back-unify');await nav.waitFor();
   const pos=[];for(const top of [0,24]){
    await session.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,topMax:top}});
    await tick();const box=await nav.boundingBox();pos.push(box.y);
   }
   assert.ok(Math.abs((pos[1]-pos[0])-24)<=1,[name,w,pos].join(':'));
   assert.ok(pos[0]>= (w===700?8:15),[name,w,pos].join(':'));await nav.click();
  }
  await session.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,topMax:0}});
  if(w!==700){
   const dh=w===393?506:330;
   for(const kind of ['closed','visual','resized']){
    await act('open-company').click();
    let d=p.locator('#company-dialog[open]');await d.waitFor();await tick();
    assert.equal(await d.evaluate(x=>x.ownerDocument.activeElement?.tagName==='INPUT'),false);
    const field=d.locator('input').first();await field.click();
    assert.equal(await field.evaluate(x=>x===document.activeElement),true);
    if(kind==='resized')await p.setViewportSize({width:w,height:dh});
    if(kind==='visual')await p.evaluate(v=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>v});visualViewport.dispatchEvent(new Event('resize'))},dh);
    await tick();const before=await act('company-done').boundingBox();
    await act('company-add-player').click();await d.locator('input').nth(3).waitFor();await tick();
    const after=await act('company-done').boundingBox();
    assert.ok(Math.abs(before.y-after.y)<=2,[w,kind,before.y,after.y].join(':'));
    assert.ok(after.y+after.height<=(kind==='closed'?h:dh)+1);
    assert.equal(await d.evaluate(x=>x.ownerDocument.activeElement?.tagName==='INPUT'),false);
    await d.locator('[data-action="company-remove-player"]').last().click();await act('company-done').click();await d.waitFor({state:'hidden'});
    if(kind==='resized')await p.setViewportSize({width:w,height:h});
    if(kind==='visual')await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'))});
    await tick();
   }
   await act('open-company').click();
   for(let i=3;i<10;i++)await act('company-add-player').click();
   assert.ok(await act('company-add-player').isDisabled());
   await p.locator('#company-dialog input').last().fill('Валесия');await act('company-done').click();await p.reload();
   await act('open-company').click();const names=await p.locator('#company-dialog input').evaluateAll(xs=>xs.map(x=>x.value));
   assert.deepEqual(names,['','Да','Да','','','','','','','Валесия']);await act('company-done').click();
  }
  assert.deepEqual(errors,[]);console.log('PASS safe insets and reachable controls',w,h,zoom);await c.close();
 }
} finally {await browser?.close();server.closeAllConnections();server.close()}
