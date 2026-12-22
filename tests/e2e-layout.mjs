// A real phone-size layout decision gate: default text, long names, narrow
// landscape, enlarged type, keyboard focus, and actual pre/post wheel states.
import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer(),out=process.env.UNIFY_LAYOUT_OUT||'.test-lab/layout';await fs.mkdir(out,{recursive:true});
let browser;const rows=[];
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for (const [width,height] of [[393,873],[360,640],[320,568],[844,390]]){
 const c=await browser.newContext({viewport:{width,height},locale:'ru-RU',isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
 await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
 await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1',JSON.stringify(['Ника','Женя','Саша'].map(name=>({name}))));localStorage.setItem('unify-offline-choice-v1','1')}});
 const p=await c.newPage();p.setDefaultTimeout(7500);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const click=(a,s='')=>p.locator('[data-action="'+a+'"]'+s+':visible').first().click();
 await p.goto(url);await p.locator('.unify-launch-card').first().waitFor();
 async function take(id){
  // Let style/layout and font metrics settle before measuring actual hit areas.
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});

  const geom=await p.evaluate(()=>{
   const rect=e=>{if(!e)return null;const b=e.getBoundingClientRect();return {x:Math.round(b.x+scrollX),y:Math.round(b.y+scrollY),w:Math.round(b.width),h:Math.round(b.height)}};
   let hdr=document.querySelector('.party-header');
   const btns=[...document.querySelectorAll('#app button')].map(e=>[e,e.getBoundingClientRect()]).filter(([,b])=>b.width&&b.height);
   return {pageWidth:document.documentElement.scrollWidth,minimum:Math.min(...btns.map(([,b])=>Math.min(b.width,b.height))),
    header:rect(hdr),headerY:hdr?[...hdr.querySelectorAll('button')].map(e=>rect(e).y):[],
    backLines:hdr?(()=>{const n=hdr.querySelector('.party-back>span');if(!n||!n.checkVisibility())return 0;const r=new Range();r.selectNodeContents(n);return r.getClientRects().length;})():0,
    hero:rect(document.querySelector('.wood-sign')),spacer:rect(document.querySelector('.home-sky-spacer')),resume:rect(document.querySelector('.resume-main')),controls:[...document.querySelectorAll('.home-actions-row button')].map(rect),
    wheel:rect(document.querySelector('.tod-wheel-disc')),pause:rect(document.querySelector('.paused-word')),
    prompt:rect(document.querySelector('.tod-prompt-text')),font:document.querySelector('.tod-prompt-text')?parseFloat(getComputedStyle(document.querySelector('.tod-prompt-text')).fontSize):null};
  });
  assert.ok(geom.pageWidth<=width+1,JSON.stringify({id,width,geom}));
  assert.ok(geom.minimum>=47.5,JSON.stringify({id,width,geom}));if(geom.font)assert.ok(geom.font>=20);
  if(geom.header){assert.equal(new Set(geom.headerY).size,1);assert.ok(geom.backLines<=1,'Back caption split at '+width+': '+geom.backLines);assert.ok(geom.header.h>=48&&geom.header.h<=54);}
  if(width===320&&id==='never-story')await p.screenshot({path:path.join(out,'never-story-320.png'),animations:'disabled'});
  // 200% text before restoring the real inline metrics for the next game action.
  const stress=await p.evaluate(()=>{
   const es=[...document.querySelectorAll('#app button,#app strong,#app p,#app span,#app small,#app h2')].filter(e=>e.getClientRects().length);
   const old=es.map(e=>e.style.cssText),sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));
   es.forEach((e,i)=>{e.style.fontSize=2*sizes[i]+'px';});
   const max=document.documentElement.scrollWidth;
   es.forEach((e,i)=>{e.style.cssText=old[i]});return max;
  });assert.ok(stress<=width+1,id+' 200% text: '+stress+'px at '+width);
  rows.push({width,height,id,at200PercentWidth:stress,...geom});if(width===393)await p.screenshot({path:path.join(out,id+'.png'),animations:'disabled'});return geom;
 }
 await click('open-alias');let g=await take('alias-menu');assert.ok(g.hero.h<=88&&g.spacer.h<=48);assert.ok(g.controls.every(b=>b.h>=48&&b.h<=64));
 await click('new-game');await click('setup-step','[data-step="2"]');await click('start-game');await click('start-turn');await p.locator('[data-action=correct]').waitFor();await click('pause-timer');
 await p.locator('[data-action=resume-timer]').waitFor();g=await take('alias-paused');assert.ok(g.pause.h<160);
 await click('back');await click('back');await p.locator('.resume-main').waitFor();
 g=await take('alias-saved');assert.ok(g.resume.h>=64&&g.resume.h<=84,JSON.stringify({width,g}));
 if(width===360)assert.ok(g.controls.every(b=>b.y+b.h<=height),'All existing main menu actions in first 360×640 screen');
 await click('ask-discard-game');await p.locator('#discard-game-dialog[open]').waitFor();await p.keyboard.press('Escape');assert.equal(await p.locator('#discard-game-dialog[open]').count(),0);assert.equal(await p.evaluate(()=>document.activeElement?.dataset.action),'ask-discard-game');
 await p.getByRole('button',{name:'Вернуться в Unify'}).click();await click('open-tod');await take('tod-setup');await click('tod-start-table');
 g=await take('tod-wheel');assert.ok(g.wheel.w>=155&&g.wheel.w<=211);assert.equal(await p.locator('.tod-choice-heading').count(),0);
 await click('tod-spin');await p.locator('.tod-choice-heading').waitFor();
 await take('tod-choice');assert.match(await p.locator('.tod-choice-heading').innerText(),/Выбирает .+/);assert.equal(await p.locator('.party-responder').count(),0);
 await click('tod-pick','[data-kind=truth]');await take('tod-card');await click('back-unify');await click('open-never');await click('never-start');await click('never-hands-inc');await click('never-pick-victim');
 await p.locator('.never-victim-note').waitFor();await take('never-story');
 // Deliberately double every rendered text size. This is a text stress, not
 // OS/browser zoom. Long strings may grow vertically but not be cropped.
 const wide=await p.evaluate(()=>{
  for(const e of [...document.querySelectorAll('#app button,#app strong,#app p,#app span,#app small')].reverse()){
   if(e.getClientRects().length)e.style.fontSize=2*parseFloat(getComputedStyle(e).fontSize)+'px';
  }
  return document.documentElement.scrollWidth;
 });assert.ok(wide<=width+1,'200% text overflow at '+width+': '+wide);
 assert.equal(await p.locator('.never-victim-note').isVisible(),true);assert.deepEqual(errors,[]);await c.close();
 }
 await fs.writeFile(path.join(out,'geometry.json'),JSON.stringify(rows,null,2));console.log('PASS',rows.length,'real screen measurements; layout geometry, keyboard, protected discard, enlarged text, own recorded screenshots');
}finally{await browser?.close();server.closeAllConnections();server.close();}
