// Exercise real buttons through the production dist. Compact viewport below models a resized
// WebView, not an actual Android keyboard. PHYSICAL IME testing is separate.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { startDistServer, findChromeExecutable } from './e2e-smoke.mjs';

const dir = process.env.RAIL_EVIDENCE;
const collect = process.env.RAIL_BASELINE === '1'; // measurement-only for the previous release
const rows = [];
const {server,url} = await startDistServer(process.env.RAIL_DIST);
let browser;
try {
  if (dir) await fs.mkdir(dir, {recursive:true});
  browser = await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,
    args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  for (const [w,h] of [[393,873],[320,568],[430,932],[1280,800]]) {
    const mobile = w<600, c = await browser.newContext({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
    await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
    await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1',JSON.stringify(['Ира','Лев','Маша'].map(name=>({name}))));localStorage.setItem('unify-offline-choice-v1','1');} Math.random=()=>0.42;});
    const p = await c.newPage(); p.setDefaultTimeout(7500);
    if(!collect) await p.clock.install(); // install before the app creates intervals
    const goto = async()=> {await p.goto(url);await p.locator('[data-action="open-tod"]').waitFor();await p.evaluate(()=>document.fonts.ready);};
    const a=action=>p.locator('[data-action="'+action+'"]:visible').first();
    const click=async action=>a(action).click();
    const measure=async (state,sel,panelSel=null) => {
      const l=p.locator(sel+':visible').first();await l.waitFor();
      await p.evaluate(()=>document.fonts.ready);
      const data=await l.evaluate((e,ps)=>{
        const rect=el=>{const r=el.getBoundingClientRect();return Object.fromEntries(['x','y','width','height','bottom'].map(k=>[k,Math.round(r[k]*10)/10]));};
        const panel=e.closest(ps||'section,article,main');return {button:rect(e),panel:panel?rect(panel):null,scrollY:Math.round(scrollY),height:innerHeight,pageHeight:document.documentElement.scrollHeight,overflowX:document.documentElement.scrollWidth>innerWidth};
      },panelSel);
      rows.push({viewport:[w,h],state,...data});
      if(dir && w===393) await p.screenshot({path:dir+'/'+state+'.png',animations:'disabled'});
      if(!collect) assert.equal(data.overflowX,false,[state,w,'horizontal overflow'].join(' '));
      return data;
    };
    await goto(); await click('open-alias'); await measure('alias-home','[data-action=new-game]','.home-dock');
    await goto(); await click('open-tod'); const start=await measure('tod-setup','[data-action=tod-start-table]','.tod-setup-panel');
    await click('tod-start-table'); await measure('tod-wheel','[data-action=tod-spin]','.tod-table-stage'); await click('tod-skip-spin');
    await measure('tod-choice','[data-action=tod-pick]','.tod-table-stage');
    await p.locator('[data-action=tod-pick][data-kind=truth]').click();
    const prompt=await measure('tod-truth','[data-action=tod-swap]','.tod-prompt-card');
    const before=await measure('timer-idle','#tod-timer-chip');
    await click('tod-toggle-action-timer');
    const running=await measure('timer-running','#tod-timer-chip');await click('tod-toggle-action-timer');
    if(!collect) {
      assert.equal(running.button.width,before.button.width); assert.equal(running.button.height,before.button.height);
      assert.ok(before.button.height>=48&&before.button.width>=48);
      const timer = a('tod-toggle-action-timer');
      assert.equal(await timer.getAttribute('aria-label'),'Запустить таймер, осталось '+(await timer.textContent()).trim().split(' ').at(-1));
      await timer.click(); await p.clock.fastForward(302000);
      await p.waitForFunction(()=>document.querySelector('#tod-timer-chip').classList.contains('is-done'));
      assert.equal((await timer.textContent()).trim(),'↻ 0:00');
      assert.equal(await timer.getAttribute('aria-label'),'Время вышло. Запустить таймер заново');
      const expired=await timer.boundingBox();
      assert.equal(expired.width,before.button.width);assert.equal(expired.height,before.button.height);
      await timer.click();
      assert.ok((await timer.getAttribute('aria-label')).startsWith('Приостановить таймер'));
    }
    await click('tod-fant'); await measure('tod-fant','[data-action=tod-next-player]','.tod-prompt-card');
    await goto(); await click('open-never'); const neverSetup=await measure('never-setup','[data-action=never-start]','.tod-setup-panel');
    await click('never-start'); const neverPlay=await measure('never-card','[data-action=never-next]','.tod-prompt-card');
    if(!collect && mobile && h>700) {
      const bottoms=[start,prompt,neverSetup,neverPlay].map(x=>x.panel.bottom);
      assert.ok(Math.max(...bottoms)-Math.min(...bottoms)<8,'Aligned party panel lower edges: '+bottoms);
      for(const row of [start,neverSetup,neverPlay])assert.ok(row.button.y+row.button.height*.5>=h*.76 && row.button.bottom<=h-12,JSON.stringify(row));
    }
    if(mobile) {
      await click('open-company');
      await p.setViewportSize({width:w,height:Math.round(h*.62)});
      // CDP reports a new innerHeight before it delivers the matching resize /
      // visualViewport event and recomputes 100dvh. Do not mix the new
      // emulated keyboard with the old rendered frame in one measurement.
      if (!collect) {
        await p.clock.runFor(64);
        await p.waitForFunction(()=>{const h=Math.floor(Math.min(innerHeight,visualViewport.height));
          return parseFloat(document.documentElement.style.getPropertyValue('--roster-visible'))===h && parseFloat(getComputedStyle(document.querySelector('#company-dialog')).maxBlockSize)<=h;});
      }
      const close=await measure('company-keyboard-three','[data-action=company-done]','#company-dialog');
      await click('company-add-player');
      const four=await measure('company-keyboard-four','[data-action=company-done]','#company-dialog');
      if(!collect) {
        for(const row of [close,four])assert.ok(row.button.bottom<=row.height && row.height-row.button.bottom<72,JSON.stringify(row));
        assert.ok(Math.abs(close.button.bottom-four.button.bottom)<2,'roster footer should stay still when adding');
        if(w===320) {
          // A very small viewport with enlarged text must remain navigable; no pinned overlay.
          await p.locator('#company-dialog').evaluate(dialog=>{
            const nodes=[...dialog.querySelectorAll('h3,p,button,input')];
            const sizes=nodes.map(e=>parseFloat(getComputedStyle(e).fontSize));
            nodes.forEach((e,i)=>e.style.fontSize=sizes[i]*2+'px');
          });
          const done=a('company-done'); await done.scrollIntoViewIfNeeded();
          assert.ok(await done.evaluate(e=>{const r=e.getBoundingClientRect();return r.height>=48 && e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'large-text Done is fully tappable');
          const input=p.locator('#company-dialog input').last(); await input.scrollIntoViewIfNeeded();
          await input.focus(); assert.ok(await input.evaluate(e=>document.activeElement===e));
          assert.equal(await p.locator('#company-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
        }
      }
    }
    await c.close();
  }
  console.log(collect?'BASELINE measured':'PASS party rails, timer geometry, roster keyboard-sized layout; desktop and mobile',rows.length,'states');
} finally { if(dir)await fs.writeFile(dir+'/metrics.json',JSON.stringify(rows,null,2));await browser?.close();server.closeAllConnections();server.close(); }
