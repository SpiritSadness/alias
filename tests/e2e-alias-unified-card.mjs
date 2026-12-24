import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const sel=(a,extra='')=>`[data-action=${a}]${extra}`;
const metrics=page=>page.evaluate(()=>{const bounds=s=>{const el=document.querySelector(s),r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,scroll:el.scrollHeight,client:el.clientHeight};};return {nav:bounds('.stardew-tabs'),start:bounds('[data-action=start-game]'),scroll:bounds('.wizard-scroll'),panel:bounds('.wizard-panel'),step:document.querySelector('.tab-item.on').dataset.step,H:Math.min(innerHeight,visualViewport.height),W:innerWidth,docWidth:document.documentElement.scrollWidth,Y:scrollY};});
const stable=(a,b)=>{for(const key of ['nav','start'])for(const axis of ['x','y','w','h']) assert.ok(Math.abs(a[key][axis]-b[key][axis])<=1,`${key}.${axis}: ${a[key][axis]} != ${b[key][axis]}`);};
const visible=m=>{assert.ok(m.start.b<=m.H-16,JSON.stringify(m));assert.ok(m.start.h>=48);assert.ok(m.nav.h>=48);assert.ok(m.docWidth<=m.W+1);assert.ok(m.scroll.h>=48);assert.ok(m.panel.y>=0);assert.ok(m.Y<=1);};
try {
 for(const [w,h,zoom,mode] of [[393,873,100,'teams'],[320,568,100,'pairs'],[700,350,100,'versus'],[320,568,200,'teams']]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  const click=(a,extra='')=>p.click(sel(a,extra));const step=s=>click('setup-step',`[data-step=${JSON.stringify(String(s))}]`);
  await p.goto(url);await click('open-alias');await p.waitForSelector('#company-dialog[open]');await click('company-skip');await click('new-game');
  if(zoom!==100) await p.addStyleTag({content:`html{font-size:${zoom}%!important}`});
  await click('set-play-style',`[data-value=${JSON.stringify(mode)}]`);
  const start=await metrics(p);visible(start);assert.equal(start.step,'0');
  await p.locator('.wizard-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);
  if(mode==='teams'){
    const count=await p.locator('[data-field=player]').count(); await p.locator(sel('add-player')).last().click();assert.equal(await p.locator('[data-field=player]').count(),count+1);assert.ok(await p.locator('.wizard-scroll').evaluate(e=>e.scrollTop>0));
    const last=p.locator('[data-field=player]').last(); await last.fill('Тестовый игрок');
  }
  await click('setup-next');assert.equal((await metrics(p)).step,'1');await click('set-mode','[data-value=custom]');
  await step(2);let word=await metrics(p);visible(word);stable(start,word);await click('open-categories');await p.waitForSelector('#categories-dialog[open]');
  await p.locator('#categories-dialog label').first().click();await p.locator('#categories-dialog [data-action=close-dialog]').last().click();
  await click('set-allow-repeats','[data-value="1"]');assert.equal(await p.locator(sel('set-allow-repeats','[data-value="1"]')).getAttribute('aria-pressed'),'true');
  await click('setup-back-step');assert.equal((await metrics(p)).step,'1');assert.equal(await p.locator(sel('set-mode','[data-value=custom]')).getAttribute('aria-pressed'),'true');
  await step(0);assert.equal(await p.locator(sel('set-play-style',`[data-value=${JSON.stringify(mode)}]`)).getAttribute('aria-pressed'),'true');
  if(mode==='teams')assert.equal(await p.locator('[data-field=player]').last().inputValue(),'Тестовый игрок');
  if(w===393){
    const field=p.locator('[data-field=player]').last();await field.focus();await p.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>460});visualViewport.dispatchEvent(new Event('resize'));});
    await p.waitForFunction(()=>{if(document.querySelector("#app").getBoundingClientRect().height>visualViewport.height+1)return false;const a=document.activeElement.getBoundingClientRect(),b=document.querySelector('.wizard-scroll').getBoundingClientRect();return a.bottom<=b.bottom+1&&a.top>=b.top-1;});const ime=await metrics(p);visible(ime);
    await field.fill('После клавиатуры');await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});assert.equal(await field.inputValue(),'После клавиатуры');await p.waitForFunction(()=>Math.abs(document.querySelector('#app').getBoundingClientRect().height-innerHeight)<1);const recovered=await metrics(p);visible(recovered);stable(start,recovered);
  }
  await step(2);assert.equal(await p.locator(sel('set-allow-repeats','[data-value="1"]')).getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('#categories-dialog input:checked').count(),1);
  if(w===320&&zoom===100){
    // Double the actual computed sizes of nested Russian labels, not merely
    // the root font size. The old picker cue escaped the category button by 29px.
    const reflow=await p.evaluate(async()=>{
      const es=[...document.querySelectorAll('.wizard-panel button,.wizard-panel label,.wizard-panel h2,.wizard-panel span,.wizard-panel small,.wizard-panel input')];
      const saved=es.map(e=>[e,e.style.cssText,parseFloat(getComputedStyle(e).fontSize)]);
      for(const [e,_,size]of saved)e.style.fontSize=2*size+'px';
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const b=document.querySelector('.category-select'),r=b.getBoundingClientRect();
      const bounds=e=>{const x=new Range();x.selectNodeContents(e);return Array.from(x.getClientRects());};
      const l=bounds(b.firstElementChild),c=bounds(b.lastElementChild);
      const overlap=l.some(a=>c.some(z=>Math.min(a.right,z.right)-Math.max(a.left,z.left)>1&&Math.min(a.bottom,z.bottom)-Math.max(a.top,z.top)>1));
      const clipped=[...l,...c].some(a=>a.left<r.left-1||a.right>r.right+1||a.bottom>r.bottom+1||a.top<r.top-1);
      const secondary=document.querySelector('.setup-step-secondary'),sr=secondary.getBoundingClientRect();
      const clippedBack=bounds(secondary).some(a=>a.left<sr.left-1||a.right>sr.right+1||a.bottom>sr.bottom+1||a.top<sr.top-1);
      for(const[e,css]of saved)e.style.cssText=css;
      return {overlap,clipped,clippedBack};
    });
    assert.deepEqual(reflow,{overlap:false,clipped:false,clippedBack:false},'200% picker/secondary text must remain inside its own button');
  }
  await click('start-game');await p.waitForSelector('[data-action=start-turn]');assert.deepEqual(errors,[]);
  console.log(`PASS ${w}×${h} ${zoom}% ${mode}: stable rail, scroll, draft, word category, start, ${w===393?'IME':''}`);await ctx.close();
 }
}finally{await browser.close();server.close();}
