// Exercise the same four game entries and rule controls used on a phone.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable, startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();
let browser;
try {
  browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,headless:true});
  for (const [width,height,zoom] of [[393,873,100],[320,568,200]]) {
    const ctx=await browser.newContext({viewport:{width,height},locale:'ru-RU',isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
    await ctx.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.abort());
    await ctx.addInitScript(()=>{localStorage.setItem('unify-company-v1',JSON.stringify([{name:'А'},{name:'Б'},{name:'В'}]));localStorage.setItem('unify-offline-choice-v1','1')});
    const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
    const action=a=>p.locator('[data-action="'+a+'"]:visible').first();
    await p.goto(url);await action('open-alias').waitFor();
    if(zoom!==100) await p.addStyleTag({content:'html{font-size:200%!important}'});
    await p.evaluate(()=>document.fonts.ready);
    for(const card of await p.locator('.unify-launch-card').all()){
      const box=await card.boundingBox(); assert.ok(box.height>=48&&box.width>=48);
    }
    const heights=await p.locator('.unify-launch-card').evaluateAll(cards=>cards.map(x=>Math.round(x.getBoundingClientRect().height)));
    for(const [game,info,dialog,steps] of [
      ['alias','open-info','#info-dialog',4],['tod','open-tod-info','#tod-info-dialog',3],
      ['never','open-never-info','#never-info-dialog',3],['danetki','dan-rules','#dan-dialog',3]
    ]){
      await action('open-'+game).click();await action(info).click();
      const dlg=p.locator(dialog+'[open]'),detail=dlg.locator('.guide-extra'),toggle=detail.locator('summary');await dlg.waitFor();
      assert.equal(await dlg.locator('.guide-steps li').count(),steps);
      assert.equal(await detail.getAttribute('open'),null);
      await toggle.focus();await p.keyboard.press('Enter');assert.notEqual(await detail.getAttribute('open'),null);
      await detail.locator('dd').last().scrollIntoViewIfNeeded();
      assert.ok(await dlg.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Dialog scrolls only vertically');
      await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
      assert.equal(await action(info).evaluate(e=>e===document.activeElement),true,'focus returned to '+game);
      await action(info).click();assert.equal(await detail.getAttribute('open'),null);
      await dlg.locator(game==='danetki'?'[data-action=dan-close]':'[data-action=close-dialog]').last().click();
      await action('back-unify').click();await action('open-'+game).waitFor();
    }
    assert.deepEqual(errors,[]);console.log('PASS',width+'×'+height,zoom+'%',heights,'4 rule sheets/keyboard disclosure, re-open, return, scroll and touch targets');
    await ctx.close();
  }
} finally {await browser?.close();server.closeAllConnections();server.close();}
