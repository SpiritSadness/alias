import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const out=process.env.NEVER_NARRATOR_EVIDENCE;if(out)await mkdir(out,{recursive:true});
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
try {
 for(const [w,h,n] of [[320,568,2],[393,873,3],[320,568,10],[393,873,10]]){
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',deviceScaleFactor:2,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[],external=[];await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():(external.push(r.request().url()),r.abort()));
  await c.addInitScript(n=>{if(!localStorage.getItem('unify-company-v1'))localStorage.setItem('unify-company-v1',JSON.stringify(Array.from({length:n},(_,i)=>({id:'synth-'+i,slot:i,name:i===0?'':i===1||i===2?'Саша':['','','','Алина','Максим','Ольга','Виктор','Анна','Артём','Мария'][i]}))));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-offline-choice-v1','1');},n);
  const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
  const a=(name,qual='')=>p.locator(`[data-action="${name}"]${qual}:visible`).first();const click=(name,qual='')=>a(name,qual).tap();
  const dialog=p.locator('#never-narrator-dialog'),result=p.locator('#never-narrator-result'),picker=p.locator('[data-action=never-pick-victim]'),hands=p.locator('#never-hands-val'),confirm=p.locator('[data-action=never-narrator-confirm]');
  const card=p.locator('.tod-prompt-text');const inc=async count=>{for(let i=0;i<count;i++)await click('never-hands-inc');};
  const next=async()=>{const previous=await card.textContent();await click('never-next');await p.waitForFunction(old=>document.querySelector('.tod-prompt-text')?.textContent!==old&&document.querySelector('#never-hands-val')?.textContent==='0'&&document.querySelector('#never-narrator-result')?.textContent==='',previous,{timeout:5000});assert.equal(await picker.isEnabled(),false);};
  const choose=async(id)=>click('never-narrator-toggle',`[data-seat-id="synth-${id}"]`);
  const resultColor=()=>result.evaluate(e=>e.style.getPropertyValue('--narrator-color'));
  const storage=()=>p.evaluate(async()=>{
    const parse=v=>{try{return JSON.parse(v)}catch{return v}};
    const entries=s=>Object.fromEntries(Array.from({length:s.length},(_,i)=>s.key(i)).sort().map(k=>[k,parse(s.getItem(k))]));
    const clean=x=>JSON.stringify(x,(k,v)=>['savedAt','updatedAt','timestamp','time','createdAt'].includes(k)?undefined:v);
    // Compare all browser-owned local/session keys (except time stamps). Deck
    // seen IDs may change on next card, but opening/selecting must not write them.
    const db=await import('./storage.js?v=66');
    const idb=await db.getSession();
    // Initial UI checkpoint may land asynchronously. Validate its exact
    // allowed fields against the already existing local Alias UI snapshot;
    // no Never card, hand count, or identity marks may be written there.
    if(idb){
      if(Object.keys(idb).some(k=>!['view','draft','gameRev','savedAt'].includes(k)))throw Error('Unexpected stored session field');
      const existing=parse(localStorage.getItem('alias-session-v4'));
      if(clean(idb.draft)!==clean(existing.draft))throw Error('Unexpected changed stored draft');
    }
    return clean({local:entries(localStorage),session:entries(sessionStorage),game:await db.getGameRecord(),history:await db.getMatchHistory(),seen:[...await db.getSeen()]});
  });
  const open=async()=>{await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');if(await a('open-never').isVisible())await click('open-never');if(await a('never-start').isVisible())await click('never-start');await picker.waitFor();};
  await open();const nextBefore=await a('never-next').boundingBox();assert.equal(await hands.textContent(),'0');assert.equal(await picker.isEnabled(),false);assert.equal(await result.textContent(),'');
  // 0 hands never opens a picker or prevents the ordinary next-card action.
  await next();assert.equal(await hands.textContent(),'0');assert.equal(await picker.isEnabled(),false);
  await inc(1);const original=await card.textContent();const before=await storage();await picker.tap();await dialog.waitFor();assert.equal(await confirm.isEnabled(),false);assert.equal(await dialog.locator('[data-action=never-narrator-toggle]').count(),n);
  assert.equal(await dialog.getByRole('button',{name:'Игрок 1, место 1'}).count(),1);
  if(n>=3)assert.equal(await dialog.getByRole('button',{name:'Саша, место 2'}).count(),1);
  const layout=await dialog.evaluate(e=>{ const r=e.getBoundingClientRect(), footer=e.querySelector('.never-narrator-actions').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,footerY:footer.y,b:r.bottom,footerB:footer.bottom,scroll:e.querySelector('.never-narrator-grid').scrollHeight,grid:e.querySelector('.never-narrator-grid').clientHeight};});
  assert.ok(layout.y>=10&&layout.b<=h-5&&layout.footerB<=layout.b&&layout.w<=w,JSON.stringify(layout));
  const last=n-1;await choose(last);assert.equal(await confirm.isEnabled(),true);assert.equal(await dialog.locator('[aria-pressed=true]').count(),1);
  const same=await dialog.evaluate(e=>{const r=e.getBoundingClientRect(),footer=e.querySelector('.never-narrator-actions').getBoundingClientRect();return {y:r.y,h:r.height,footerY:footer.y};});assert.deepEqual(same,{y:layout.y,h:layout.h,footerY:layout.footerY},'Marking cannot shift the modal or its footer');
  if(out&&n===10&&w===393)await p.screenshot({path:`${out}/never-narrator-${w}x${h}-partial.png`});
  if(n===10&&w===320){
    await p.setViewportSize({width:320,height:390});await p.waitForTimeout(70);
    const short=await dialog.evaluate(e=>{const g=e.querySelector('.never-narrator-grid'),f=e.querySelector('.never-narrator-actions').getBoundingClientRect();return {scroll:g.scrollHeight,client:g.clientHeight,bottom:f.bottom};});
    assert.ok(short.scroll>short.client&&short.client>=48&&short.bottom<=385,JSON.stringify(short));
    await dialog.locator('.never-narrator-grid').evaluate(e=>e.scrollTop=e.scrollHeight);
    if(out)await p.screenshot({path:`${out}/never-narrator-${w}x${h}-scroll.png`});
    await p.setViewportSize({width:w,height:h});await p.waitForTimeout(70);
  }
  // Cancel and Escape both restore the main action and clear marks, leaving
  // the question, selected count, and quick count untouched.
  await click('never-narrator-cancel');assert.equal(await dialog.isVisible(),false);assert.equal(await result.textContent(),'');assert.equal(await hands.textContent(),'1');assert.equal(await picker.evaluate(e=>document.activeElement===e),true);
  await picker.tap();await choose(last);await p.keyboard.press('Escape');assert.equal(await dialog.isVisible(),false);await picker.tap();assert.equal(await dialog.locator('[aria-pressed=true]').count(),0);assert.equal(await confirm.isEnabled(),false);
  await choose(last);assert.equal(await storage(),before,'Marking must not write any stored deck/person linkage');await p.evaluate(()=>{window.__realRandom=Math.random;Math.random=()=>0});await click('never-narrator-confirm');await dialog.waitFor({state:'hidden'});
  const expected=['#e86858','#58b8e8','#f0b840','#64c96b','#b47ef0','#f28b50','#5bd4c2','#e86fa8','#a2c94b','#789cf2'][last];assert.equal(await resultColor(),expected,'Only marked person can be picked, even if RNG chooses first index');
  assert.equal(await picker.evaluate(e=>document.activeElement===e),true);assert.equal(await card.textContent(),original);assert.equal(await storage(),before,'Picking must not write stored marks or selected identity');
  assert.equal(await dialog.locator('[aria-pressed=true]').count(),0);
  await p.evaluate(()=>Math.random=window.__realRandom);
  if(n>=3){ // Partial 2 hands, mark two among a larger group, including duplicates.
   await inc(1);assert.equal(await result.textContent(),'');await picker.tap();await choose(0);await choose(last);assert.equal(await dialog.locator('[aria-pressed=true]').count(),2);
   if(out&&n===10&&w===393)await p.screenshot({path:`${out}/never-narrator-${w}x${h}-partial.png`});
   await p.evaluate(()=>{window.__realRandom=Math.random;Math.random=()=>.999999});await click('never-narrator-confirm');assert.equal(await resultColor(),expected,'Random can only pick within the marked set');await p.evaluate(()=>Math.random=window.__realRandom);
  }
  // All recorded players: one tap, no picker and repeated pick avoids previous.
  const remain=n-Number(await hands.textContent());await inc(remain);assert.equal(await hands.textContent(),String(n));await picker.tap();assert.equal(await dialog.isVisible(),false);assert.ok((await result.textContent()).includes('Рассказчик: '));const first=await resultColor();await picker.tap();assert.notEqual(await resultColor(),first);
  if(out&&n===3)await p.screenshot({path:`${out}/never-narrator-${w}x${h}-all.png`});
  // Changing the hand count invalidates the chosen result. A new card also
  // erases it, with no modal required for the fast normal path.
  await click('never-hands-dec');assert.equal(await result.textContent(),'');await next();assert.equal(await hands.textContent(),'0');assert.equal(await result.textContent(),'');assert.equal(await picker.isEnabled(),false);
  // A larger aggregate count than the recorded roster cannot be taken as
  // consent from all recorded people; keep the quick counter compatible.
  if(n<10){await inc(n+1);await picker.tap();await dialog.waitFor();await click('never-narrator-cancel');}
  // Fresh selection becomes invalid if a separate window changes the roster.
  await next();await inc(1);await picker.tap();await choose(last);
  const peer=await c.newPage();await peer.goto(url);await peer.evaluate(()=>{const v=JSON.parse(localStorage.getItem('unify-company-v1'));v[0].name='Новая компания';localStorage.setItem('unify-company-v1',JSON.stringify(v));});await dialog.waitFor({state:'hidden'});assert.equal(await result.textContent(),'');assert.equal(await hands.textContent(),'0');assert.equal(await picker.isEnabled(),false);assert.equal(await dialog.locator('[aria-pressed=true]').count(),0);await peer.close();
  await inc(1);await picker.tap();assert.equal(await dialog.locator('[aria-pressed=true]').count(),0);await choose(last);await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');if(await a('open-never').isVisible())await click('open-never');if(await a('never-start').isVisible())await click('never-start');await picker.waitFor();assert.equal(await hands.textContent(),'0');assert.equal(await result.textContent(),'');assert.equal(await picker.isEnabled(),false);assert.equal(await dialog.locator('[aria-pressed=true]').count(),0);
  await inc(1);await picker.tap();await choose(last);await click('never-narrator-cancel');await click('never-back-setup');await click('never-start');await picker.waitFor();assert.equal(await hands.textContent(),'0');assert.equal(await result.textContent(),'');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log(`PASS ${w}x${h}, ${n} seats (DPR2): none/one/partial/all, duplicate/blank seats, cancel+Escape, storage unchanged, next, roster sync, reload, ordinary play`);
  await c.close();
 }
}finally{await browser.close();server.closeAllConnections();server.close();}
