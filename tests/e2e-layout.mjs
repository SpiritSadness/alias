// A real phone-size layout decision gate: default text, long names, narrow
// landscape, enlarged type, keyboard focus, and actual pre/post wheel states.
import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
import {measureTextTargets} from './layout-text-geometry.mjs';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer(process.env.UNIFY_LAYOUT_DIST),out=process.env.UNIFY_LAYOUT_OUT||'.test-lab/layout';await fs.mkdir(out,{recursive:true});
let browser;const rows=[],violations=[];
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for (const [width,height] of [[393,873],[360,640],[320,568],[430,932],[844,390]]){
 const c=await browser.newContext({viewport:{width,height},locale:'ru-RU',isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
 await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
 await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1',JSON.stringify(['Александра-Вероник','Владислав-Алексей','Екатерина-Виктория'].map(name=>({name}))));localStorage.setItem('unify-offline-choice-v1','1')}});
 const p=await c.newPage();p.setDefaultTimeout(7500);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const click=(a,s='')=>p.locator('[data-action="'+a+'"]'+s+':visible').first().click();
 await p.goto(url);await p.locator('.unify-launch-card').first().waitFor();const build=await p.locator('meta[name=unify-build]').getAttribute('content');if(process.env.UNIFY_EXPECT_BUILD)assert.equal(build,process.env.UNIFY_EXPECT_BUILD);
 async function take(id){
  // Let style/layout and font metrics settle before measuring actual hit areas.
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});

  const geom=await p.evaluate(id=>{
   const rect=e=>{if(!e)return null;const b=e.getBoundingClientRect();return {x:Math.round(b.x+scrollX),y:Math.round(b.y+scrollY),w:Math.round(b.width),h:Math.round(b.height)}};
   let hdr=document.querySelector('.party-header');
   const btns=[...document.querySelectorAll('#app button')].map(e=>[e,e.getBoundingClientRect()]).filter(([,b])=>b.width&&b.height);
   const selectors={'alias-menu':['[data-action=new-game]'],'alias-saved':['[data-action=resume-game]'],'alias-paused':['[data-action=resume-timer]'],'tod-setup':['[data-action=tod-start-table]'],'tod-wheel':['.tod-ember-cta[data-action=tod-spin]'],'tod-choice':['[data-action=tod-pick][data-kind=truth]','[data-action=tod-pick][data-kind=dare]'],'tod-card':['[data-action=tod-complete]'],'never-story':['[data-action=never-next]']};
   const primary=selectors[id].map(sel=>rect(document.querySelector(sel)));
   return {primary,viewportHeight:visualViewport?.height||innerHeight,scrollY,pageWidth:document.documentElement.scrollWidth,minimum:Math.min(...btns.map(([,b])=>Math.min(b.width,b.height))),
    header:rect(hdr),headerY:hdr?[...hdr.querySelectorAll('button')].map(e=>rect(e).y):[],
    backLines:hdr?(()=>{const n=hdr.querySelector('.party-back>span');if(!n||!n.checkVisibility())return 0;const r=new Range();r.selectNodeContents(n);return r.getClientRects().length;})():0,
    hero:rect(document.querySelector('.wood-sign')),spacer:rect(document.querySelector('.home-sky-spacer')),resume:rect(document.querySelector('.resume-main')),controls:[...document.querySelectorAll('.home-actions-row button')].map(rect),
    wheel:rect(document.querySelector('.tod-wheel-disc')),pause:rect(document.querySelector('.paused-word')),
    prompt:rect(document.querySelector('.tod-prompt-text')),font:document.querySelector('.tod-prompt-text')?parseFloat(getComputedStyle(document.querySelector('.tod-prompt-text')).fontSize):null};
  },id);
  if(width<height && id!=='tod-setup'){
    for(const b of geom.primary){
      assert.ok(b,'missing primary action: '+id);
      const ratio=(b.y+b.h/2)/geom.viewportHeight;
      if(ratio < (width===320?.60:.68)-.01 || ratio>(width===320?.90:.88)+.01 || b.y+b.h>geom.viewportHeight+1)violations.push([width,id,'ordinary primary not within thumb zone',Number(ratio.toFixed(3)),b]);
    }
  }
  assert.ok(geom.pageWidth<=width+1,JSON.stringify({id,width,geom}));
  assert.ok(geom.minimum>=47.5,JSON.stringify({id,width,geom}));if(geom.font)assert.ok(geom.font>=20);
  if(geom.header){assert.equal(new Set(geom.headerY).size,1);assert.ok(geom.backLines<=1,'Back caption split at '+width+': '+geom.backLines);assert.ok(geom.header.h>=48&&geom.header.h<=54);}
  if(width===320&&id==='never-story')await p.screenshot({path:path.join(out,'never-story-320.png'),animations:'disabled'});
  const settle=()=>p.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().iterations)).map(a=>a.finished.catch(()=>{})));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  });
  await settle();
  const normalLabels=await p.evaluate(measureTextTargets);
  await p.evaluate(()=>{
    const es=[...document.querySelectorAll('#app button,#app strong,#app p,#app span,#app small,#app h2,#app output')].filter(e=>e.checkVisibility());
    const sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));window.__scaledStyles=es.map(e=>[e,e.style.cssText]);
    es.forEach((e,i)=>{e.style.fontSize=2*sizes[i]+'px';});
  });
  await settle();await p.waitForTimeout(550);await settle();
  const largeLabels=await p.evaluate(measureTextTargets),stress=largeLabels.width;
  if(stress>width+1)violations.push([width,id,'document',stress]);
  for(const [scale,v] of [['1x',normalLabels],['2x',largeLabels]])if(v.issues.length)violations.push([width,id,scale,...v.issues]);
  if(width===320&&id==='never-story'){
    const result=p.locator('#never-narrator-result'),target=p.locator('[data-action=never-pick-victim]');
    const row=await p.evaluate(()=>{
      const e=document.querySelector('#never-narrator-result'),b=document.querySelector('[data-action=never-pick-victim]'),r=e.getBoundingClientRect();
      const range=document.createRange();range.selectNodeContents(e.querySelector('[data-narrator-name]'));
      return {stacked:r.top>=b.getBoundingClientRect().bottom+3,name:e.querySelector('[data-narrator-name]').innerText,
        inside:[...range.getClientRects()].every(t=>t.x>=r.x&&t.right<=r.right&&t.top>=r.top&&t.bottom<=r.bottom),
        overflow:e.scrollWidth>e.clientWidth+1,target:b.getBoundingClientRect().height};
    });
    assert.ok(row.stacked&&row.inside&&!row.overflow&&row.name.length>=15&&row.target>=48,JSON.stringify(row));
    await result.scrollIntoViewIfNeeded();
    await p.screenshot({path:path.join(out,'never-story-320-2x.png'),animations:'disabled'});
  }
  if(width===320&&['alias-menu','alias-saved','tod-choice'].includes(id)){
    const pos=id==='tod-choice'?largeLabels.choiceRows:largeLabels.menuRows;
    if(new Set(pos).size!==pos.length)violations.push([width,id,'enlarged controls should reflow to one column',pos]);
    await p.screenshot({path:path.join(out,id+'-320-2x.png'),animations:'disabled',fullPage:true});
  }
  await p.evaluate(()=>{for(const[e,css]of window.__scaledStyles)e.style.cssText=css;delete window.__scaledStyles;});await settle();
  rows.push({build,width,height,id,at200PercentWidth:stress,normalLabels,largeLabels,...geom});if(width===393)await p.screenshot({path:path.join(out,id+'.png'),animations:'disabled'});
  if(['tod-choice','never-story'].includes(id))await p.screenshot({path:path.join(out,id+'-'+width+'-default.png'),animations:'disabled'});
  return geom;
 }
 await click('open-alias');let g=await take('alias-menu');assert.ok(g.hero.h<=88);assert.ok(g.spacer.h>=0);assert.ok(g.controls.every(b=>b.h>=48&&b.h<=64));
 await click('new-game');await click('setup-step','[data-step="2"]');await click('start-game');await click('start-turn');await p.locator('[data-action=correct]').waitFor();await click('pause-timer');
 await p.locator('[data-action=resume-timer]').waitFor();g=await take('alias-paused');assert.ok(g.pause.h<160);
 await click('back');await click('back');await p.locator('.resume-main').waitFor();
 g=await take('alias-saved');assert.ok(g.resume.h>=64&&g.resume.h<=84,JSON.stringify({width,g}));
 if(width===360)assert.ok(g.controls.every(b=>b.y+b.h<=height),'All existing main menu actions in first 360×640 screen');
 await click('ask-discard-game');await p.locator('#discard-game-dialog[open]').waitFor();await p.keyboard.press('Escape');assert.equal(await p.locator('#discard-game-dialog[open]').count(),0);assert.equal(await p.evaluate(()=>document.activeElement?.dataset.action),'ask-discard-game');
 await p.getByRole('button',{name:'К играм: вернуться в главное меню'}).click();await click('open-tod');await take('tod-setup');await click('tod-start-table');
 g=await take('tod-wheel');assert.ok(g.wheel.w>=155&&g.wheel.w<=211);assert.equal(await p.locator('.tod-choice-heading').count(),0);
 await click('tod-spin');await p.locator('.tod-choice-heading').waitFor();
 await take('tod-choice');assert.match(await p.locator('.tod-choice-heading').getAttribute('aria-label'),/^Выбирает .+/);assert.equal(await p.locator('.party-responder').count(),0);
 await click('tod-pick','[data-kind=truth]');await take('tod-card');await click('tod-back-setup');await click('back-unify');await click('open-never');await click('never-start');for(let i=0;i<3;i++)await click('never-hands-inc');const picker=p.getByRole('button',{name:'Кто расскажет? Выбрать рассказчика',exact:true}),status=p.locator('#never-narrator-result');
 assert.equal(await picker.innerText(),'Кто расскажет?');assert.equal(await status.textContent(),'');
 const selected=status.locator('[data-narrator-name]');
 const beforeNext=await p.locator('[data-action=never-next]').boundingBox();
 await picker.evaluate(e=>{window.__narratorButton=e;window.__narratorChanges=[];new MutationObserver(rs=>window.__narratorChanges.push(...rs.map(r=>r.target.textContent))).observe(document.querySelector('#never-narrator-result'),{childList:true,subtree:true});});
 await picker.tap();const first=await selected.textContent();assert.equal(await status.textContent(),'Рассказчик: '+first);
 await picker.focus();await p.keyboard.press('Enter');const second=await selected.textContent();assert.notEqual(first,second);
 assert.equal(await picker.evaluate(e=>document.activeElement===e&&e===window.__narratorButton),true);
 assert.equal(await picker.innerText(),'Кто расскажет?');assert.equal(await status.textContent(),'Рассказчик: '+second);
 assert.deepEqual(await p.evaluate(()=>window.__narratorChanges),['Рассказчик: '+first,'Рассказчик: '+second]);
 assert.equal(await p.locator('.never-victim-note,.never-rule-cue,.party-roster-summary,#party-announcement').count(),0);
 if(width>=360&&width<700){
   const afterNext=await p.locator('[data-action=never-next]').boundingBox();assert.ok(Math.abs(beforeNext.y-afterNext.y)<=1);
   const btn=await picker.boundingBox(),badge=await status.boundingBox();
   assert.ok(Math.abs(btn.y-badge.y)<1&&Math.abs(btn.height-badge.height)<1&&Math.abs(btn.width-badge.width)<1);
   assert.ok(Math.abs(badge.x-btn.x-btn.width-10)<1);
   assert.equal(await status.evaluate(e=>getComputedStyle(e,'::before').content),'""');
 }
 await take('never-story');
 // Deliberately double every rendered text size. This is a text stress, not
 // OS/browser zoom. Long strings may grow vertically but not be cropped.
 const wide=await p.evaluate(()=>{
  for(const e of [...document.querySelectorAll('#app button,#app strong,#app p,#app span,#app small')].reverse()){
   if(e.getClientRects().length)e.style.fontSize=2*parseFloat(getComputedStyle(e).fontSize)+'px';
  }
  return document.documentElement.scrollWidth;
 });assert.ok(wide<=width+1,'200% text overflow at '+width+': '+wide);
 assert.equal(await p.getByRole('button',{name:/Кто расскажет\?/}).isVisible(),true);const previous=await p.locator('.tod-prompt-text').textContent();await click('never-next');await p.waitForFunction(old=>document.querySelector('.tod-prompt-text')?.textContent!==old&&document.querySelector('#never-hands-val')?.textContent==='0'&&document.querySelector('#never-narrator-result')?.textContent==='',previous,{timeout:5000});assert.equal(await picker.innerText(),'Кто расскажет?');assert.equal(await status.textContent(),'');assert.equal(await picker.isEnabled(),false);
 for(let i=0;i<3;i++)await click('never-hands-inc');await click('never-pick-victim');await click('never-back-setup');await click('back-unify');await p.locator('[data-action=open-never]').waitFor();assert.equal(await status.count(),0);
 assert.deepEqual(errors,[]);await c.close();
 }
 await fs.writeFile(path.join(out,'geometry.json'),JSON.stringify(rows,null,2));await fs.writeFile(path.join(out,'violations.json'),JSON.stringify(violations,null,2));assert.deepEqual(violations,[],'visible content must stay inside its own 48px+ control at 1x and 2x');console.log('PASS',rows.length,'real screen measurements; layout geometry, keyboard, protected discard, enlarged text, own recorded screenshots');
}finally{await browser?.close();server.closeAllConnections();server.close();}
