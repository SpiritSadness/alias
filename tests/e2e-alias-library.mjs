import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
const {server,url}=await startDistServer(process.env.LIBRARY_DIST);
const baseline=process.env.BASELINE==='1';
let browser;
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 for(const [w,h,zoom] of [[393,873,100],[320,568,200],[844,390,100]]){
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1',JSON.stringify([{name:'А'},{name:'Б'}]));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-offline-choice-v1','1');}});
  const p=await c.newPage(),session=await c.newCDPSession(p),errors=[];
  p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
  const act=s=>p.locator('[data-action="'+s+'"]:visible').first();
  const panel=p.locator('.library-panel'), scroll=p.locator('.library-scroll');
  const tick=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await p.goto(url);await act('open-alias').waitFor();
  if(zoom>100) await p.addStyleTag({content:'html{font-size:200%!important}'});
  await session.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:24,topMax:24,bottom:22,bottomMax:22,left:w===844?29:0,leftMax:w===844?29:0,right:w===844?29:0,rightMax:w===844?29:0}});
  await act('open-alias').click();
  async function measure(label) {
   await panel.waitFor();await tick();
   if(zoom===200 && !baseline) await p.locator('.library-panel').evaluate(e=>{
     const items=[...e.querySelectorAll('button,summary,p,strong,b,small,span,.panel-title')].filter(el=>!el.dataset.testZoom).map(el=>[el,parseFloat(getComputedStyle(el).fontSize)]);for(const [el,size] of items){el.dataset.testZoom='1';el.style.fontSize=2*size+'px';}
   });
   await tick();
   const geometry=await panel.evaluate(e=>{const r=e.getBoundingClientRect(),nav=document.querySelector('.topbar').getBoundingClientRect(),s=e.querySelector('.library-scroll')||e;return {x:r.x,y:r.y,w:r.width,h:r.height,end:r.bottom,navBottom:nav.bottom,scrollH:s.scrollHeight,clientH:s.clientHeight,scrollW:s.scrollWidth,clientW:s.clientWidth,bodyH:document.documentElement.scrollHeight,bodyW:document.documentElement.scrollWidth}});
   if(process.env.LIBRARY_SHOTS)await p.screenshot({path:process.env.LIBRARY_SHOTS+'/'+label+'-'+w+'.png',animations:'disabled'});
   if(!baseline){
    const metrics=await panel.evaluate(e=>{const grid=e.querySelector('.stats-kpi-grid');const broken=[];for(const label of grid?.querySelectorAll('.stats-kpi span')||[]){const node=label.firstChild;if(node?.nodeType!==Node.TEXT_NODE)continue;for(const word of node.textContent.matchAll(/[^\s]+/g)){const range=document.createRange();range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);if(range.getClientRects().length!==1)broken.push(word[0]);}}return {columns:grid?getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(n=>parseFloat(n)>0).length:0,broken};});
    assert.deepEqual(metrics.broken,[],JSON.stringify(metrics));assert.equal(metrics.columns,zoom===200?1:3);
    assert.ok(geometry.y>=geometry.navBottom+6,JSON.stringify(geometry));assert.ok(geometry.end<=h-22, JSON.stringify(geometry));assert.ok(geometry.scrollW<=geometry.clientW+1,JSON.stringify(geometry));assert.ok(geometry.bodyH<=h+1&&geometry.bodyW<=w+1,JSON.stringify(geometry));if(w===393)assert.ok(geometry.y>h*.25,JSON.stringify(geometry));}
   console.log(label,w,h,zoom,geometry);
  }
  await act('open-stats').click();await measure('stats-empty');
  const start=act('new-game');if(!baseline){await start.scrollIntoViewIfNeeded();assert.ok(await start.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}));}
  await act('back').click();
  await p.evaluate(async()=>{const {saveMatchHistoryEntry}=await import('./storage.js?v=82');for(let i=0;i<8;i++)await saveMatchHistoryEntry({gameId:'test'+i,finishedAt:'2026-12-24T11:00:00Z',mode:'classic',scoreMode:'target',goalValue:20,winnerName:'Северное сияние',winnerIndex:0,bestTurn:{net:7,correct:7,teamName:'Северное сияние'},totalGuessed:20,totalWords:23,teams:[{name:'Северное сияние',score:20,color:'#346784'},{name:'Ламповая компания',score:8,color:'#bd433a'}]});});
  await p.reload();if(zoom>100)await p.addStyleTag({content:'html{font-size:200%!important}'});
  await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');if(await act('open-alias').count())await act('open-alias').click();
  await act('open-stats').click();await measure('stats-populated');assert.equal(await p.locator('.match-card').count(),8);await p.locator('.match-del-btn').last().scrollIntoViewIfNeeded();
  await act('ask-clear-stats').click();await p.locator('#clear-stats-dialog[open]').waitFor();await act('close-dialog').click();assert.equal(await p.locator('.match-card').count(),8);
  await act('back').click();await act('open-words').click();await measure('dictionary-categories');
  await p.locator('[data-action=set-words-filter]').last().click();assert.equal(await p.locator('[data-action=set-words-filter]').last().getAttribute('aria-pressed'),'true');
  await p.locator('.setup-more summary').click();await p.locator('[data-action=export-history]').scrollIntoViewIfNeeded();await measure('dictionary-details');
  assert.ok(await p.locator('[data-action=export-history]').isVisible());
  await act('back').click();await act('new-game').waitFor();assert.deepEqual(errors,[]);
  await c.close();
 }
}finally{await browser?.close();server.closeAllConnections();server.close()}
