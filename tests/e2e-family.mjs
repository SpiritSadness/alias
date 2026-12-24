// Run after npm run build. A fresh guest Chromium profile; no upstream traffic.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
const {server,url}=await startDistServer(); let browser;
try {
  browser=await chromium.launch({chromiumSandbox:true,executablePath:findChromeExecutable(),args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  const ctx=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin ? r.continue() : r.abort());
  await ctx.addInitScript(()=>{
    if(!sessionStorage.familyTestSeed) {
      localStorage.setItem('unify-company-v1',JSON.stringify(['QA1','QA2','QA3','QA4'].map(name=>({name}))));
      sessionStorage.familyTestSeed='1';
    }
    // Exercise the real load path for a checkpoint left on the playing screen.
    if(sessionStorage.familyTestBoot==='yes') {
      delete sessionStorage.familyTestBoot;
      const key='alias-session-v4',checkpoint=JSON.parse(localStorage.getItem(key));
      checkpoint.view='game';checkpoint.savedAt=Date.now();localStorage.setItem(key,JSON.stringify(checkpoint));
      window.familyPaint=[];
      new MutationObserver(list=>{
        for(const m of list)for(const n of m.addedNodes){
          if(n.nodeType!==1)continue;
          if(n.matches('.word-card,.last-word-card')||n.querySelector('.word-card,.last-word-card'))window.familyPaint.push('word');
        }
      }).observe(document,{subtree:true,childList:true});
    }
  });
  const page=await ctx.newPage();page.setDefaultTimeout(7500);const errors=[];page.on('pageerror',err=>errors.push(String(err)));
  const click=(a,s='')=>page.locator('[data-action="'+a+'"]'+s+':visible').first().click();
  const shown=s=>page.locator(s).first().waitFor({state:'visible'});
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game);
  const family=async()=>{await click('open-unify-settings');await page.locator('[data-section=game]').click();await click('toggle-app-setting','[data-setting=hideAdult]');await page.locator('#unify-settings-dialog [data-action=close-dialog]').click();};
  await page.goto(url);await shown('.unify-launch-card');
  await click('open-never');await click('never-set-vibe','[data-vibe=spicy]');await click('never-open-custom');
  await page.locator('#never-custom-input').fill('Отмеченная тестовая карточка');await click('never-add-custom');
  await page.locator('#never-custom-dialog [data-action=close-dialog]').click();await click('back-unify');await family();
  await click('open-never');await click('never-set-vibe','[data-vibe=all]');await click('never-open-custom');
  assert.equal(await page.locator('#never-custom-dialog').getByText('Отмеченная тестовая карточка',{exact:false}).count(),0);
  assert.equal(await page.locator('#never-custom-dialog [data-action=never-del-custom]').count(),0);
  await page.locator('#never-custom-dialog [data-action=close-dialog]').click();await click('back-unify');await family();
  await click('open-never');await click('never-set-vibe','[data-vibe=all]');await click('never-open-custom');
  await shown('#never-custom-dialog [data-action=never-del-custom]');await page.locator('#never-custom-dialog').getByText('Отмеченная тестовая карточка',{exact:false}).waitFor();
  await page.locator('#never-custom-dialog [data-action=close-dialog]').click();await click('back-unify');
  console.log('PASS Never: family hides text and delete button, disabling restores both');
  await click('open-alias');await click('new-game');await click('setup-step','[data-step="2"]');await click('open-categories');
  await page.locator('input[value=adult]').check();await page.locator('#categories-dialog button').last().click();await click('start-game');await click('start-turn');
  await shown('[data-action=correct]');await page.waitForTimeout(300);await click('correct');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.teams.some(t=>t.score>0));
  await click('pause-timer');
  const before=await state(); const scores=before.teams.map(t=>t.score);
  assert.equal(before.word.category,'adult');
  await click('back');await click('back');await page.getByRole('button',{name:'К играм: вернуться в главное меню'}).click();await family();await click('open-alias');
  await click('resume-game');await shown('#family-held-note');assert.equal(await page.locator('[data-action=correct]').count(),0);
  assert.equal(await page.locator('#app').getByText(before.word.text,{exact:true}).count(),0);
  await page.evaluate(()=>{sessionStorage.familyTestBoot='yes'});await page.reload();await shown('#family-held-note');
  assert.deepEqual(await page.evaluate(()=>window.familyPaint),[]);assert.equal(await page.locator('[data-action=correct]').count(),0);
  const held=await state();assert.equal(held.gameId,before.gameId);assert.deepEqual(held.teams.map(t=>t.score),scores);assert.equal(held.word.family,before.word.family);
  await page.getByRole('button',{name:'К играм: вернуться в главное меню'}).click();await family();await click('open-alias');await click('resume-game');await shown('[data-action=resume-timer]');
  await click('resume-timer');await shown('[data-action=correct]');assert.equal((await state()).gameId,before.gameId);
  assert.deepEqual((await state()).teams.map(t=>t.score),scores);
  // A second same-origin window exercises the native cross-window storage event.
  const second=await ctx.newPage();await second.goto(url+'word-data-notice.txt');
  // Simulate delivery of the settings event being withheld from this active match;
  // the real visibility handler, independent of delivery, must reread the choice.
  await page.evaluate(()=>{
    window.preventFamilyEvent=e=>e.stopImmediatePropagation();
    window.addEventListener('storage',window.preventFamilyEvent,true);
    // Headless Chromium may keep more than one page visible. Drive the same
    // visibility lifecycle deterministically, without editing any game state.
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await page.locator('#app .word-card').count(),0,'hidden document retained a stale word');
  await second.evaluate(async()=>{
    const {createAppSettings}=await import('/src/services/app-settings.js?v=64r2');
    createAppSettings({storage:localStorage}).set('hideAdult',true);
  });
  await page.bringToFront();
  await page.evaluate(()=>{
    delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
  });
  await shown('#family-held-note');assert.equal(await page.locator('[data-action=correct]').count(),0);
  assert.equal(await page.locator('#app').getByText(before.word.text,{exact:true}).count(),0);
  await second.close();
  assert.deepEqual(errors,[]);console.log('PASS Alias: real scored 18+ game held on resume, no word painted on active-screen reload, original score and game restored when filter disabled');
} finally {await browser?.close();server.close();}
