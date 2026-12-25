// Real mobile entry path and persisted ordinary/long cases, not synthetic DOM.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {DANETKI_CARDS as cards} from '../src/data/danetki-cards.js?v=86';
import {DANETKI_KEY} from '../src/services/danetki.js?v=86';
import {mkdir} from 'node:fs/promises';
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const dest=process.env.UNIFY_DANETKI_SCROLL_EVIDENCE;
const probe=process.env.UNIFY_DANETKI_SCROLL_PROBE==='1';
const short=cards.slice().sort((a,b)=>a.story.length-b.story.length)[0];
const long=cards.slice().sort((a,b)=>b.story.length+b.hints.join('').length-a.story.length-a.hints.join('').length)[0];
const candle=cards.find(card=>card.title==='Девятый огонёк');assert.ok(candle);
if(dest)await mkdir(dest,{recursive:true});
try {
 for(const [w,h,scale,card,extra,top=0,bottom=0] of [[393,873,100,candle,true,24,16],[360,800,100,candle,true],[393,873,100,short,false],[393,873,100,long,true],[393,780,100,long,true,24,20],[320,568,100,short,false],[320,568,100,long,true],[320,568,200,long,true],[700,350,100,short,false],[700,350,200,long,true]]){
  const id=[w,h,scale,card.id,extra?'expanded':'ordinary',top,bottom].join('-');
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  const cdp=await ctx.newCDPSession(p);
  await ctx.addInitScript(({key,card})=>{localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem(key,JSON.stringify({version:1,history:[],current:card,hints:0}));},{key:DANETKI_KEY,card:card.id});
  const a=k=>p.locator('[data-action='+k+']:visible').first();
  await p.goto(url);await a('open-danetki').waitFor();
  if(top||bottom)await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,topMax:top,bottom,bottomMax:bottom}});
  if(scale!==100) await p.addStyleTag({content:`html{font-size:${scale}%!important}`});
  await a('open-danetki').click();await p.locator('#dan-case-title').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForTimeout(100);
  const measure=()=>p.evaluate(()=>{
   const geom=q=>{const e=document.querySelector(q);const g=e.getBoundingClientRect();return {width:Math.round(g.width),top:Math.round(g.top),bottom:Math.round(g.bottom),height:Math.round(g.height),content:e.scrollHeight,client:e.clientHeight,overflow:getComputedStyle(e).overflowY,scroll:e.scrollTop}};
   return {inner:innerHeight,viewport:visualViewport.height,root:document.documentElement.scrollHeight,body:document.body.scrollHeight,windowY:scrollY,shell:geom('.dan-shell'),nav:geom('.dan-nav'),studio:geom('.dan-studio'),painting:geom('.dan-painting'),paper:geom('.dan-paper'),dossier:geom('.dan-dossier'),hint:geom('[data-action=dan-hint]'),solve:geom('[data-action=dan-solved]'),skip:geom('[data-action=dan-skip]')};
  });
  const snap=async label=>{if(dest)await p.screenshot({path:`${dest}/${id}-${label}.png`});};
  const before=await measure();await snap('ordinary');
  const fail=(msg,m)=>msg+' '+id+' '+JSON.stringify(m);
  function stable(m){
   if(probe)return;
   assert.ok(m.root<=m.inner+1&&m.body<=m.inner+1,fail('Document scroll overflow',m));
   assert.equal(m.windowY,0,fail('Document moved',m));
   assert.equal(m.nav.top,before.nav.top,fail('Header moved',m));
   assert.ok(m.nav.top>=top&&m.nav.bottom<=h,fail('Header clipped',m));
   assert.ok(m.dossier.client>0&&m.dossier.bottom<=h-bottom+1,fail('Dossier clipped by viewport',m));
  }
  stable(before);
  const rail=w<h&&scale===100;
  if(!probe&&rail){
    assert.ok(before.painting.width>=before.dossier.width-2,'Office must fill the scene, not shrink to a miniature '+id);
    assert.ok(before.painting.height>=(h>=700?120:40),'Reserve real office space '+id);
    assert.ok(before.skip.bottom<=before.dossier.bottom,fail('Action rail not visible',before));
    for(const k of ['hint','solve','skip'])assert.ok(before[k].height>=48,fail('Touch target shrunk',before));
  }
  if(!probe&&card===short&&rail)assert.equal(before.paper.content,before.paper.client,'Ordinary case should need no reading scroll on this screen');
  await p.evaluate(()=>window.scrollTo(0,10000));const scrolled=await measure();stable(scrolled);await snap('drag');
  await p.evaluate(()=>window.scrollTo(0,0));
  // Check a real upward touch-swipe inside the story/dossier rather than
  // just setting window.scrollTo. Long content must remain touch-scrollable.
  const topY=Math.max(before.paper.top,before.dossier.top)+8;
  const bottomY=Math.min(before.paper.bottom,before.dossier.bottom)-8;
  if(bottomY-topY>35){
    const x=Math.round(w/2);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:Math.round(bottomY)}]});
    for(let n=1;n<=5;n++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(bottomY-(bottomY-topY)*n/5)}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);
  }
  const touch=await measure();stable(touch);
  if(!probe&&bottomY-topY>35&&(before.paper.content>before.paper.client+4||before.dossier.content>before.dossier.client+4))assert.ok(touch.paper.scroll>0||touch.dossier.scroll>0,fail('Touch cannot scroll overflowing content',touch));
  console.log(id,JSON.stringify({before,scrolled:scrolled.windowY,touch:{window:touch.windowY,paper:touch.paper.scroll,dossier:touch.dossier.scroll}}));
  await p.evaluate(()=>window.scrollTo(0,0));
  if(extra){
   for(let i=0;i<2;i++){await a('dan-hint').click();await p.locator('.dan-hints li').nth(i).waitFor();}
   await p.waitForTimeout(100);const expanded=await measure();stable(expanded);await snap('hints');
   if(!probe&&rail){assert.equal(expanded.painting.width,before.painting.width,'Clues must not shrink the office');assert.equal(expanded.painting.height,before.painting.height,'Clues must not steal painting space');}
   if(!probe&&rail)for(const k of ['hint','solve','skip'])assert.ok(Math.abs(before[k].top-expanded[k].top)<=1,fail('Action rail jumped: '+k,expanded));
   // Both clues can be reached by scrolling and remain inside the scrollable
   // content. The host modal and solving still work with enlarged text.
   const last=p.locator('.dan-hints li').last();
   await last.scrollIntoViewIfNeeded();stable(await measure());
   const visible=await last.evaluate(n=>{const r=n.getBoundingClientRect(),d=n.closest('.dan-dossier').getBoundingClientRect(),paper=n.closest('.dan-paper').getBoundingClientRect();return Math.min(r.bottom,d.bottom,paper.bottom)>Math.max(r.top,d.top,paper.top)});assert.ok(visible,'Last hint not reachable');console.log('expanded',id,JSON.stringify(expanded));
   await a('dan-host').click();await a('dan-reveal').click();await p.locator('.dan-private').waitFor();await a('dan-close').click();
  }
  await a('dan-solved').click();await p.locator('.dan-ending').waitFor();await a('dan-next').click();await p.locator('#dan-case-title').waitFor();const next=await measure();stable(next);if(!probe)assert.equal(next.paper.scroll+next.dossier.scroll,0,'New case must begin at top');
  await a('back-unify').click();await a('open-danetki').waitFor();assert.deepEqual(errors,[]);
  await ctx.close();
 }
}finally{await browser.close();server.closeAllConnections();server.close()}
