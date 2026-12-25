// An intact word, not just an intact bounding box: a narrow multi-line button
// can pass containment while visually interleaving its caption and count.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {findChromeExecutable, startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer(process.env.UNIFY_NAV_DIST);
const out=process.env.UNIFY_NAV_OUT || '.test-lab/nav-reflow';
await fs.mkdir(out,{recursive:true});
const rows=[],errors=[];let browser;
function recordHeader() {
  const h=document.querySelector('header.party-header'), serialize=r=>[r.left,r.top,r.right,r.bottom].map(n=>Math.round(n*10)/10);
  const items=[...h.querySelectorAll('button')].map(b=>{
    const ed=b.getBoundingClientRect();const words=[...b.querySelectorAll(':scope>span,:scope>small')].filter(e=>e.checkVisibility()).map(e=>{
      const r=document.createRange();r.selectNodeContents(e);
      const lines=[...r.getClientRects()].filter(r=>r.width>0&&r.height>0).map(serialize);
      return {t:e.textContent.trim(),badge:e.tagName==='SMALL',lines,font:parseFloat(getComputedStyle(e).fontSize)};
    });
    return {box:serialize(ed),a:b.getAttribute('aria-label'),words};
  });
  return {width:document.documentElement.scrollWidth,items};
}
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for (const [width,height] of [[320,568],[360,640],[393,873],[430,932],[768,1024],[844,390]]) {
  const c=await browser.newContext({viewport:{width,height},locale:'ru-RU',isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1',JSON.stringify(['Ирина','Василий','Алёна'].map(name=>({name}))));localStorage.setItem('unify-offline-choice-v1','1');}});
  const p=await c.newPage();p.setDefaultTimeout(7500);
  await p.goto(url);const build=await p.locator('meta[name=unify-build]').getAttribute('content');
  if(process.env.UNIFY_EXPECT_BUILD)assert.equal(build,process.env.UNIFY_EXPECT_BUILD);
  const click=a=>p.locator('[data-action="'+a+'"]:visible').first().click();
  async function take(id) {
   const settle=()=>p.evaluate(async()=>{await document.fonts.ready;await Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().iterations)).map(a=>a.finished.catch(()=>{})));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
   await settle();const normal=await p.evaluate(recordHeader);
   await p.evaluate(()=>{const es=[...document.querySelectorAll('#app :is(button,strong,p,span,small,h2)')].filter(e=>e.checkVisibility());const sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));window.__originalNav=es.map(e=>[e,e.style.cssText]);es.forEach((e,i)=>{e.style.fontSize=2*sizes[i]+'px';});});
   await settle();await p.waitForTimeout(550);await settle();const enlarged=await p.evaluate(recordHeader);
   for(const [scale,v] of [[1,normal],[2,enlarged]]){
    const fail=(...why)=>errors.push([width,height,id,scale,...why]);
    if(v.width>width+1||v.items.length!==4)fail('screen-or-count',v.width,v.items.length);
    if(scale===1&&new Set(v.items.map(i=>i.box[1])).size!==1)fail('wrapped-ordinary');
    for(let i=0;i<v.items.length;i++){
     const {box:b,words,a}=v.items[i];
     if(!a||b[2]-b[0]<47.5||b[3]-b[1]<47.5)fail('button',i,a,b);
     if(words.length&&i<2&&!words.every(w=>w.lines.length===1))fail('word-broken',i,words);
     for(const [idx,w]of words.entries()){
      if(scale===2){const n=normal.items[i].words[idx];if(!n||w.font+0.1<n.font*2)fail('shrunken',w.t,w.font,n?.font);}
      for(const r of w.lines)if(r[0]<b[0]-2||r[1]<b[1]-2||r[2]>b[2]+2||r[3]>b[3]+2)fail('outside',w.t,r,b);
     }
     if(i===1){
      if(!a.includes('Компания')||!a.includes('3'))fail('missing-group-name',a);
      const label=words.find(w=>!w.badge),badge=words.find(w=>w.badge);
      if(!badge||badge.t!=='3')fail('missing-count');
      if(label&&badge&&badge.lines[0]&&label.lines[0]){
       const q=label.lines[0];const r=badge.lines[0];
       if(r[0]<q[2]||Math.max(q[1],r[1])>=Math.min(q[3],r[3]))fail('interleaved-count',label,badge);
      }
     }
     for(const other of v.items.slice(i+1)){const o=other.box;if(Math.min(b[2],o[2])-Math.max(b[0],o[0])>1&&Math.min(b[3],o[3])-Math.max(b[1],o[1])>1)fail('overlapping-controls',i,b,o);}
    }
   }
   if(id==='tod-play'&&[393,430,768,844].includes(width))await p.locator('header.party-header').screenshot({path:path.join(out,'header-'+width+'-2x.png'),animations:'disabled'});
   if(id==='never-play'&&width===393)await p.screenshot({path:path.join(out,'never-play-393-2x.png'),fullPage:true,animations:'disabled'});
   await p.evaluate(()=>{for(const[e,css]of window.__originalNav)e.style.cssText=css;delete window.__originalNav;});await settle();
   rows.push({build,width,height,id,normal,enlarged});return normal.items.map(b=>b.box);
  }
  await click('open-tod');const a=await take('tod-setup');await click('tod-start-table');const b=await take('tod-play');
  await click('tod-back-setup');await click('back-unify');await click('open-never');const d=await take('never-setup');await click('never-start');const e=await take('never-play');
  for(const [f,g]of [[a,b],[d,e]])if(JSON.stringify(f)!==JSON.stringify(g))errors.push([width,height,'phase-jump',f,g]);
  await c.close();
 }
 await fs.writeFile(path.join(out,'geometry.json'),JSON.stringify(rows,null,2));await fs.writeFile(path.join(out,'violations.json'),JSON.stringify(errors,null,2));assert.deepEqual(errors,[],'whole words, badge placement, four stable controls and 48px targets');
 console.log('PASS',rows.length,'real party headers at original and doubled rendered text, whole words + count; 6 viewports, 2 games/2 phases, no clipped labels/phase jitter.');
}finally{await browser?.close();server.closeAllConnections();server.close();}
