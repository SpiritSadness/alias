import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const seed=[{name:'',slot:0,id:'a'},{name:'Лена',slot:1,id:'b'},{name:'Лена',slot:2,id:'c'}];
try {
 for(const [w,h,zoom] of [[393,873,100],[320,568,200],[873,393,100]]) {
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  await c.addInitScript(seed=>{if(!localStorage.getItem('unify-company-v1'))localStorage.setItem('unify-company-v1',JSON.stringify(seed));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-offline-choice-v1','1');},seed);
  await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  const p=await c.newPage(),cdp=await c.newCDPSession(p),errors=[];p.on('pageerror',e=>errors.push(String(e)));
  const act=s=>p.locator(`[data-action=${s}]:visible`).first();const tick=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const d=p.locator('#company-dialog[open]');const fields=d.locator('input');
  const geom=()=>d.evaluate(e=>{let r=x=>{let b=x.getBoundingClientRect();return {y:b.y,b:b.bottom,h:b.height};};let list=e.querySelector('.unify-list-rows'),last=list.lastElementChild,foot=e.querySelector('.tod-modal-actions'),focus=document.activeElement;return {sheet:r(e),list:r(list),last:r(last),foot:r(foot),blankGap:r(foot).y-r(last).b,scroll:list.scrollHeight,client:list.clientHeight,focus:focus.tagName==='INPUT'?r(focus):null,H:Math.min(innerHeight,visualViewport.height),docWidth:document.documentElement.scrollWidth};});
  const stable=(a,b)=>assert.ok(Math.abs(a.foot.b-b.foot.b)<2,JSON.stringify({a,b}));
  await p.goto(url);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:24,topMax:24,bottom:22,bottomMax:22}});if(zoom===200)await p.addStyleTag({content:'html{font-size:200%!important}'});await act('open-company').click();await d.waitFor();await tick();
  const a=await geom();assert.equal(a.focus,null);assert.ok(a.sheet.y>=24);assert.ok(a.sheet.b<=h-33&&a.sheet.b>=h-36,JSON.stringify(a));assert.ok(a.blankGap<=14,JSON.stringify(a));assert.ok(a.docWidth<=w+1);
  if(w===393)await p.screenshot({path:'company-after.png'});
  await act('company-add-player').click();await fields.nth(3).waitFor();await tick();const four=await geom();stable(a,four);assert.equal(four.focus,null);
  for(let i=4;i<10;i++)await act('company-add-player').click();await tick();const ten=await geom();stable(a,ten);assert.ok(ten.scroll>ten.client);assert.ok(await act('company-add-player').isDisabled());assert.equal(ten.focus,null);
  const last=fields.last();await last.click();await last.fill('Тест');
  if(w===393){for(const [kind,vh] of [['visual',506],['resized',465]]){
    if(kind==='visual')await p.evaluate(vh=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>vh});visualViewport.dispatchEvent(new Event('resize'));},vh);
    else await p.setViewportSize({width:w,height:vh});
    await p.waitForFunction(()=>{let d=document.querySelector('#company-dialog'),l=d.querySelector('.unify-list-rows').getBoundingClientRect(),a=document.activeElement.getBoundingClientRect();return Math.abs(d.getBoundingClientRect().bottom-(visualViewport.height-34))<2&&a.bottom<=l.bottom+1&&a.top>=l.top-1;});
    const ime=await geom();assert.ok(ime.focus);assert.ok(ime.sheet.b<=vh-33,JSON.stringify(ime));
    if(kind==='visual')await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});else await p.setViewportSize({width:w,height:h});
    await tick();stable(a,await geom());
  }}
  await act('company-done').click();await p.reload();await act('open-company').click();await d.waitFor();assert.deepEqual(await fields.evaluateAll(xs=>xs.map(e=>e.value)),['','Лена','Лена','','','','','','','Тест']);await act('company-done').click();assert.deepEqual(errors,[]);
  console.log(`PASS bottom sheet ${w}x${h} ${zoom}%: footer stable, 3/4/10, blank+duplicate retained, safe area, no autofocus${w===393?', visual and layout IME':''}`);await c.close();
 }
}finally{await browser.close();server.close();}
