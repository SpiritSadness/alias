import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startDistServer, findChromeExecutable } from './e2e-smoke.mjs';
import {WINTER_EDITION} from '../src/services/season.js';
const selectedArt=WINTER_EDITION?'**/assets/hub-winter/*.webp':'**/assets/hub/*.webp';

const { server, url } = await startDistServer();
let browser;
try {
  browser = await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
  for (const [mode, reduced, delay, failure] of [
    ['cold',false,700,false], ['reduced',true,700,false],
    ['missing art',false,100,true], ['timeout',true,3100,false]
  ]) {
    const context = await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'});
    await context.addInitScript(() => {
      window.startupFrames=[];
      const sample = () => {
        const c = document.querySelector('#startup-curtain');
        const root = document.querySelector('#app');
        const art = document.querySelector('#hub-backdrop');
        const canvas = document.querySelector('#winter-canvas');
        if (c && root && art && canvas) window.startupFrames.push({
          phase:document.documentElement.dataset.startup,
          cover:getComputedStyle(c).opacity,
          color:getComputedStyle(c).backgroundColor,
          canvas:getComputedStyle(canvas).visibility,
          root:getComputedStyle(root).visibility,
          inert:root.inert,
          art:art.dataset.artReady,
          scene:art.dataset.scene,
          image:!art.firstElementChild.hidden && art.firstElementChild.complete && art.firstElementChild.naturalWidth>0,
          hub:!!root.querySelector('.unify-launch-card')
        });
        if (window.startupFrames.length<600) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    let requests=0;
    await context.route(selectedArt,async route=>{
      requests++;
      await new Promise(resolve=>setTimeout(resolve,delay));
      if(failure) await route.abort(); else await route.continue();
    });
    const page=await context.newPage();
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
    await page.waitForTimeout(mode==='timeout'?1000:240);
    const frames=await page.evaluate(()=>window.startupFrames);
    const pending=frames.filter(f=>f.phase==='pending');
    const revealing=frames.filter(f=>f.phase==='revealing');
    const ready=frames.filter(f=>f.phase==='ready');
    assert.ok(revealing.every(f=>f.inert),'fading logo must keep input inert');
    assert.ok(ready.every(f=>f.cover==='0'&&!f.inert&&f.root==='visible'),mode+' ready means no startup overlay: '+JSON.stringify(ready.filter(f=>f.cover!=='0'||f.inert||f.root!=='visible')));
    if(reduced)assert.ok(revealing.every(f=>f.cover==='0'||(f.cover==='1'&&f.root==='hidden'&&f.canvas==='hidden')),mode+' reduced motion has no translucent overlay frames');
    assert.ok(pending.length>=2,mode+' missing pending frames');
    assert.ok(pending.every(f=>f.cover==='1'&&f.color==='rgb(27, 65, 66)'&&f.canvas==='hidden'&&f.root==='hidden'&&f.inert),mode+' leaked previous scene');
    assert.ok(ready.length>=1 && ready.every(f=>f.hub && f.art===(failure||mode==='timeout'?'fallback':'decoded') && f.image===!(failure||mode==='timeout')),mode+' released prematurely or changed after fallback');
    const before=ready[0].scene;
    await page.locator('[data-action=open-danetki]').click();
    await page.locator('[data-action=back-unify]:visible').first().click();
    await page.waitForFunction(()=>document.querySelector('#hub-backdrop').hidden===false);
    assert.equal(await page.locator('#hub-backdrop').getAttribute('data-scene'),before);
    assert.equal(requests,1);
    console.log('PASS',mode,pending.length,'protected frames;',ready.length,'ready frames');
    await context.close();
  }
  // Direct game restore must prepare the same artwork before accepting input.
  const restored = await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  let restoredRequests=0;
  await restored.route(selectedArt,async route=>{
    restoredRequests++;
    await new Promise(resolve=>setTimeout(resolve,700));await route.continue();
  });
  const gamePage=await restored.newPage();
  await gamePage.goto(url+'#danetki');
  await gamePage.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  assert.equal(await gamePage.locator('#hub-backdrop').getAttribute('data-art-ready'),'decoded');
  assert.equal(await gamePage.locator('#hub-backdrop').isHidden(),true);
  await gamePage.locator('[data-action=back-unify]:visible').first().click();
  await gamePage.waitForFunction(()=>!document.querySelector('#hub-backdrop').hidden);
  assert.equal(await gamePage.locator('#hub-backdrop').getAttribute('data-art-ready'),'decoded');
  assert.equal(restoredRequests,1,'Direct restored game must really request the selected seasonal plate exactly once');
  await restored.close();
  console.log('PASS direct game restore preloads hub before the first return');

} finally { await browser?.close();server.closeAllConnections();server.close(); }
