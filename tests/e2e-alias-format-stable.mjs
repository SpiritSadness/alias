import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const baseline=process.env.MEASURE_BASELINE==='1';
const out=process.env.ALIAS_FORMAT_EVIDENCE;
if(out)await mkdir(out,{recursive:true});
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const results=[];
const modes=['teams','pairs','versus','pairs','teams','versus','teams'];
const metrics=page=>page.evaluate(()=>{
  const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,scroll:e.scrollHeight,client:e.clientHeight,top:e.scrollTop};};
  const panel=document.querySelector('.wizard-panel'), bar=panel.querySelector('.play-style-bar');
  return {panel:box(panel),bar:box(bar),buttons:[...bar.querySelectorAll('button')].map(box),nav:box(panel.querySelector('.stardew-tabs')),start:box(panel.querySelector('[data-action=start-game]')),scroll:box(panel.querySelector('.wizard-scroll')),mode:bar.querySelector('.active').dataset.value,screen:Math.min(innerHeight,visualViewport.height),width:innerWidth,docWidth:document.documentElement.scrollWidth,Y:scrollY};
});
const delta=(a,b)=>Math.max(...['panel','bar','nav','start'].flatMap(k=>['x','y','w','h'].map(axis=>Math.abs(a[k][axis]-b[k][axis]))),...a.buttons.flatMap((v,i)=>['x','y','w','h'].map(axis=>Math.abs(v[axis]-b.buttons[i][axis]))));
const stable=(a,b)=>{if(!baseline)assert.ok(delta(a,b)<=1,JSON.stringify({a,b,delta:delta(a,b)}));};
const visible=m=>{
 if(baseline)return;
 assert.ok(m.panel.y>=0&&m.bar.y>=m.panel.y&&m.bar.b<=m.scroll.y+1&&m.start.b<=m.screen-10,JSON.stringify(m));
 assert.ok(m.buttons.every(r=>r.w>=48&&r.h>=48),JSON.stringify(m));
 assert.ok(m.scroll.h>=36&&m.nav.h>=48&&m.start.h>=48&&m.docWidth<=m.width+1&&m.Y<=1,JSON.stringify(m));
};
try {
 for(const [w,h,zoom] of [[320,568,100],[393,873,100],[320,568,200],[393,873,200]]){
  for(const size of [2,3,4,10]){
   const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
   await ctx.addInitScript(size=>{localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-company-v1',JSON.stringify(Array.from({length:size},(_,i)=>({id:'person-'+i,slot:i,name:i===0?'':i<3?'Ника':'Игрок '+(i+1)}))));}, size);
   const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
   const click=(a,qual='')=>p.locator(`[data-action="${a}"]${qual}:visible`).first().click();
   await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
   if(zoom!==100) await p.addStyleTag({content:`html{font-size:${zoom}%!important}`});
   await click('open-alias');await click('new-game');
   await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
   const first=await metrics(p);let prev=first,max=0,modeYs={},samples=[];
   const snap=async label=>{if(out&&[3,10].includes(size))await p.screenshot({path:`${out}/${w}x${h}-${zoom}-${size}-${label}.png`});};
   for(let i=0;i<modes.length;i++){
    const mode=modes[i]; await click('set-play-style',`[data-value="${mode}"]`);
    // Scrolling only the content is allowed. Format buttons must remain
    // reachable even when the roster has been scrolled to its last player.
    const m=await metrics(p);assert.equal(m.mode,mode);visible(m);stable(first,m);max=Math.max(max,delta(prev,m));prev=m;modeYs[mode]=m.bar.y;samples.push({mode,bar:m.bar.y,panel:m.panel.y,nav:m.nav.y,start:m.start.y,scroll:m.scroll.h});
    if(i===0||i===1||i===2) await snap(mode);
    if(i===1||i===2){
      await p.locator('.wizard-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);
      if(!baseline){const scrolled=await metrics(p);assert.ok(Math.abs(scrolled.bar.y-m.bar.y)<=1,'Format selector moved with roster scroll');assert.ok(Math.abs(scrolled.start.y-m.start.y)<=1,'Footer moved with roster scroll');}
    }
   }
   const ordinary={w,h,zoom,size,max,modeYs,samples};results.push(ordinary);
   console.log(JSON.stringify(ordinary));
   // Preserve edited blank/duplicate names and game state across format changes.
   if(!baseline){
    await click('set-play-style','[data-value="pairs"]');const input=p.locator('[data-field="participant-name"]');assert.ok(await input.count()>=Math.max(3,size));
    await input.nth(0).fill('');await input.nth(1).fill('Одинаковые');await input.nth(2).fill('Одинаковые');
    const values=await input.evaluateAll(es=>es.map(e=>e.value));
    await click('set-play-style','[data-value="teams"]');await click('set-play-style','[data-value="versus"]');await click('set-play-style','[data-value="pairs"]');assert.deepEqual(await input.evaluateAll(es=>es.map(e=>e.value)),values);
    // IME sim: visual viewport only, leave layout viewport tall. If the roster
    // is active, only its area may change and focused input must be reachable.
    if(size===10&&zoom===100){
     const field=input.last();await field.focus();await p.evaluate(H=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>H});visualViewport.dispatchEvent(new Event('resize'));},w===320?415:460);await p.waitForTimeout(100);
     const ime=await metrics(p);visible(ime);const scope=await field.evaluate(e=>{const f=e.getBoundingClientRect(),s=e.closest('.wizard-scroll').getBoundingClientRect();return f.top>=s.top-1&&f.bottom<=s.bottom+1;});assert.equal(scope,true,'Focused name obscured by IME');
     await field.fill('После клавиатуры');const pre=await metrics(p);await snap('ime');
     await click('set-play-style','[data-value="versus"]');stable(pre,await metrics(p));await click('set-play-style','[data-value="pairs"]');stable(pre,await metrics(p));assert.equal(await field.inputValue(),'После клавиатуры');
     await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});await p.waitForTimeout(80);stable(first,await metrics(p));
    }
    await click('setup-step','[data-step="1"]');await click('setup-step','[data-step="0"]');stable(first,await metrics(p));
    assert.deepEqual(errors,[]);
   }
   await ctx.close();
  }
 }
}finally{if(out)await writeFile(`${out}/metrics.json`,JSON.stringify(results,null,2));await browser.close();server.closeAllConnections();server.close();}
