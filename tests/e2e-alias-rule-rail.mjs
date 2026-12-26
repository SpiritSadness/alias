import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';

const before=process.env.MEASURE_BASELINE==='1', dir=process.env.ALIAS_RULES_EVIDENCE;
if(dir) await mkdir(dir,{recursive:true});
const {server,url}=await startDistServer(process.env.ALIAS_RULES_DIST), browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const results=[];
const read=page=>page.evaluate(()=>{
 const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,scroll:e.scrollHeight,client:e.clientHeight,top:e.scrollTop};};
 const panel=document.querySelector('.wizard-panel'),grid=panel.querySelector('.mode-grid');
 return {panel:box(panel),grid:box(grid),buttons:[...grid.querySelectorAll('button')].map(box),nav:box(panel.querySelector('.stardew-tabs')),start:box(panel.querySelector('[data-action=start-game]')),scroll:box(panel.querySelector('.wizard-scroll')),mode:grid.querySelector('.active').dataset.value,screen:Math.min(innerHeight,visualViewport.height),width:innerWidth,docWidth:document.documentElement.scrollWidth,Y:scrollY};
});
const delta=(a,b)=>Math.max(...['panel','grid','nav','start'].flatMap(k=>['x','y','w','h'].map(axis=>Math.abs(a[k][axis]-b[k][axis]))),...a.buttons.flatMap((v,i)=>['x','y','w','h'].map(axis=>Math.abs(v[axis]-b.buttons[i][axis]))));
const stable=(a,b)=>{if(!before)assert.ok(delta(a,b)<=1,JSON.stringify({a,b,delta:delta(a,b)}));};
const visible=(m,safe)=>{
 if(before)return;
 assert.ok(m.panel.y>=safe&&m.grid.y>=m.panel.y&&m.grid.b<=m.scroll.y+1&&m.start.b<=m.screen-safe-10,JSON.stringify(m));
 assert.ok(m.buttons.every(r=>r.w>=48&&r.h>=48),JSON.stringify(m));
 assert.ok(m.scroll.h>=36&&m.nav.h>=48&&m.start.h>=48&&m.docWidth<=m.width+1&&m.Y<=1,JSON.stringify(m));
};
try {
 for(const [w,h,zoom,safe] of [[320,568,100,0],[360,780,100,24],[393,873,100,24],[700,350,100,0],[320,568,200,0],[320,640,200,0],[393,873,200,24]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route('**/*',r=>{
    const ru=new URL(r.request().url());if(ru.origin!==new URL(url).origin)return r.abort();
    if(safe&&ru.pathname.endsWith('/styles.css'))return r.fetch().then(async res=>r.fulfill({response:res,body:(await res.text()).replace(/env\(safe-area-inset-(top|bottom)(?:,\s*[^)]*)?\)/g,safe+'px')}));
    return r.continue();
  });
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.setDefaultTimeout(7500);
  const a=(key,val)=>page.locator(`[data-action="${key}"]${val===undefined?'':`[data-value="${val}"]`}:visible`).first();
  const tap=(key,val)=>a(key,val).tap();
  const settle=()=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  await page.goto(url);await page.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  if(zoom!==100) await page.addStyleTag({content:`html{font-size:${zoom}%!important}`});
  await tap('open-alias');await page.locator('#company-dialog[open]').waitFor();await tap('company-skip');await tap('new-game');await tap('setup-next');await settle();
  const initial=await read(page),coords=initial.buttons.map(b=>[b.x+b.w/2,b.y+b.h/2]);
  const snap=async label=>{if(dir){await settle();await page.screenshot({path:`${dir}/${w}x${h}-${zoom}-${label}.png`});}};
  visible(initial,safe);
  if(!before && w===320 && h===568 && zoom===200) assert.ok(initial.scroll.h>=48,'Rule settings need a usable viewport above the fixed rail');
  await snap('classic');
  let maximum=0;
  for(const [i,name] of [[1,'custom'],[0,'classic'],[1,'custom'],[0,'classic'],[1,'custom']]){
    if(before){await tap('set-mode',name);}
    else {
      await page.touchscreen.tap(...coords[i]);
      await page.waitForFunction(name=>document.querySelector('.mode-card.active')?.dataset.value===name,name);
      await page.waitForTimeout(200); // repeat at the same actual screen pixels
    }
    const now=await read(page);assert.equal(now.mode,name);maximum=Math.max(maximum,delta(initial,now));stable(initial,now);visible(now,safe);
    if(name==='custom'){
      await snap('custom');
      await page.locator('.wizard-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);
      const scrolled=await read(page);stable(now,scrolled);
      if(!before)assert.ok(scrolled.scroll.top>0,'long custom settings scroll internally');
    }
  }
  results.push({w,h,zoom,safe,maximum,initial,custom:await read(page)});console.log(JSON.stringify({w,h,zoom,safe,maximum,classicY:initial.grid.y,customY:(await read(page)).grid.y}));
  if(!before){
    // Use real option controls with auto scrolling, not injected drafts.
    const repeatSwitch=async (action,left,right)=>{
      await a(action,left).scrollIntoViewIfNeeded();
      const bounds=await Promise.all([a(action,left).boundingBox(),a(action,right).boundingBox()]);
      for(const [i,val] of [[1,right],[0,left],[1,right]]){
        const b=bounds[i];await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
        await page.waitForFunction(([action,val])=>document.querySelector(`[data-action="${action}"][data-value="${val}"]`)?.classList.contains('active'),[action,val]);await page.waitForTimeout(200);
        const found=await a(action,val).boundingBox();assert.ok(Math.abs(found.y-b.y)<=4.1,`${action} shifted from ${b.y} to ${found.y}`);
      }
    };
    await repeatSwitch('set-timer-mode','round','word');await repeatSwitch('set-score-mode','target','round');await page.locator('[data-field=word-seconds][type=number]').fill('37');await page.locator('[data-field=round-count][type=number]').fill('5');
    await tap('set-skip-penalty','0');await tap('set-tie-mode','sudden');await tap('set-party-mode','sometimes');
    await page.touchscreen.tap(...coords[0]);await page.waitForFunction(()=>document.querySelector('.mode-card.active')?.dataset.value==='classic');await page.waitForTimeout(200);
    await page.touchscreen.tap(...coords[1]);await page.waitForFunction(()=>document.querySelector('.mode-card.active')?.dataset.value==='custom');
    stable(initial,await read(page));assert.equal(await page.locator('[data-field=word-seconds][type=number]').inputValue(),'37');assert.equal(await page.locator('[data-field=round-count][type=number]').inputValue(),'5');
    for(const [action,value] of [['set-timer-mode','word'],['set-score-mode','round'],['set-skip-penalty','0'],['set-tie-mode','sudden'],['set-party-mode','sometimes']])assert.equal(await a(action,value).evaluate(e=>e.classList.contains('active')),true);
    await tap('setup-next');await tap('set-allow-repeats','1');
    const repeats=await a('set-allow-repeats','1').boundingBox();
    await tap('set-allow-repeats','0');
    const repeatsOff=await a('set-allow-repeats','1').boundingBox();
    assert.ok(Math.abs(repeats.y-repeatsOff.y)<=1,'repeat controls shifted on toggle');
    // Keep the tap target on the lower scroll edge where an erroneous IME
    // focus-reveal pass used to move the freshly painted button by 4px.
    await settle();
    await a('set-allow-repeats','1').scrollIntoViewIfNeeded();
    await page.evaluate(()=>{
      const sc=document.querySelector('.wizard-scroll'), btn=document.querySelector('[data-action="set-allow-repeats"][data-value="1"]');
      if(sc.scrollHeight>sc.clientHeight+1)sc.scrollTop+=btn.getBoundingClientRect().bottom-sc.getBoundingClientRect().bottom;
    });
    await settle();
    const repeatRail=await Promise.all([a('set-allow-repeats','0').boundingBox(),a('set-allow-repeats','1').boundingBox()]);
    for(const [i,val] of [[1,'1'],[0,'0'],[1,'1'],[0,'0']]){
      const b=repeatRail[i];
      await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
      await page.waitForFunction(value=>document.querySelector('[data-action="set-allow-repeats"][data-value="'+value+'"]')?.getAttribute('aria-pressed')==='true',val);
      const immediate=await a('set-allow-repeats',val).boundingBox();
      await settle();
      const settled=await a('set-allow-repeats',val).boundingBox();
      for(const actual of [immediate,settled])assert.ok(Math.abs(actual.y-b.y)<=1,JSON.stringify({w,h,zoom,val,expected:b.y,actual:actual.y}));
      assert.equal(await a('set-allow-repeats',String(1-i)).getAttribute('aria-pressed'),'false');
    }
    // Tab/Space must still focus and activate the adjacent button naturally.
    await a('set-allow-repeats','0').focus();
    await page.keyboard.press('Tab');
    assert.equal(await a('set-allow-repeats','1').evaluate(e=>e===document.activeElement),true);
    const keyboardBefore=await a('set-allow-repeats','1').boundingBox();
    await page.keyboard.press('Space');
    await page.waitForFunction(()=>document.querySelector('[data-action="set-allow-repeats"][data-value="1"]')?.getAttribute('aria-pressed')==='true');
    await settle();
    const keyboardAfter=await a('set-allow-repeats','1').boundingBox();
    assert.equal(await a('set-allow-repeats','1').evaluate(e=>e===document.activeElement),true);
    assert.ok(Math.abs(keyboardAfter.y-keyboardBefore.y)<=1,'keyboard activation shifted repeat controls');
    console.log(JSON.stringify({w,h,zoom,repeatTaps:4,keyboard:'Tab/Space',repeatRailY:repeatRail.map(b=>b.y)}));
    await tap('setup-back-step');await settle();stable(initial,await read(page));assert.equal(await page.locator('[data-field=word-seconds][type=number]').inputValue(),'37');
    assert.deepEqual(errors,[]);
  }
  await ctx.close();
 }
} finally {if(dir)await writeFile(dir+'/metrics.json',JSON.stringify(results,null,2));await browser.close();server.closeAllConnections();server.close();}
