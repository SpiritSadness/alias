import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startDistServer, findChromeExecutable } from './e2e-smoke.mjs';

const { server, url } = await startDistServer();
let browser;
try {
  browser = await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
  const c=await browser.newContext({viewport:{width:873,height:393},isMobile:true,hasTouch:true,deviceScaleFactor:3,locale:'ru-RU',serviceWorkers:'block'});
  await c.addInitScript(()=>{
    localStorage.setItem('unify-app-settings-v1','{"ambientEnabled":false,"calmMotion":false}');
    localStorage.setItem('unify-offline-choice-v1','1');
    localStorage.setItem('unify-company-v1','[{"name":"А"},{"name":"Б"},{"name":"В"}]');
    localStorage.setItem('unify-company-prompted-v1','1');
    window.sceneOscillators=0;
    const start=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){window.sceneOscillators++;return start.apply(this,args)};
  });
  const page=await c.newPage(),errors=[];page.setDefaultTimeout(7500);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await page.locator('[data-action=open-alias]').click();
  await page.locator('[data-action=new-game]').waitFor();
  await page.waitForFunction(()=>!document.body.classList.contains('scene-switching')&&!document.querySelector('#app').inert);
  await page.waitForTimeout(120);
  const x=174,y=265;
  // This real painted cat lies outside the app shell in landscape. A root-only
  // listener used to ignore the click despite the sprite being visibly exposed.
  assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)===document.body,[x,y]),true);
  await page.evaluate(()=>window.sceneOscillators=0);
  await page.mouse.click(x,y);
  await page.waitForFunction(()=>window.sceneOscillators>=2);
  assert.equal(await page.evaluate(()=>window.sceneOscillators),2,'one cat tap, not double dispatch');
  await page.evaluate(()=>window.sceneOscillators=0);
  await page.mouse.click(10,90);
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(()=>window.sceneOscillators),0,'blank point must not trigger effects');
  assert.deepEqual(errors,[]);
  console.log('PASS visible landscape cat outside app shell: one effect; blank canvas inert');
  await c.close();
} finally { await browser?.close();server.closeAllConnections();server.close(); }
