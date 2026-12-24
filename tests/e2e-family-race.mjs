// Two real application windows share an origin. Only event delivery is held;
// settings are changed with the product's actual buttons and volume input.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable, startDistServer} from './e2e-smoke.mjs';

const {server,url}=await startDistServer();let browser;
try {
  browser=await chromium.launch({chromiumSandbox:true,executablePath:findChromeExecutable(),args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  const ctx=await browser.newContext({viewport:{width:393,height:873},reducedMotion:'reduce',locale:'ru-RU',serviceWorkers:'block'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin ? r.continue() : r.abort());
  const a=await ctx.newPage(),b=await ctx.newPage();const errors=[];
  for(const p of [a,b]){p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)))}
  await b.addInitScript(()=>{
    window.familyDelay=false;window.blockedStorage=[];
    for(const [target,event] of [[window,'storage'],[window,'focus'],[document,'visibilitychange']]){
      target.addEventListener(event,e=>{if(window.familyDelay){
        if(event==='storage')window.blockedStorage.push(e.key);
        e.stopImmediatePropagation();
      }},true);
    }
  });
  const button=p=>p.locator('[data-action="toggle-app-setting"][data-setting="hideAdult"]');
  const panel=p=>p.locator('#unify-settings-dialog');
  const open=async p=>{await p.goto(url);await p.locator('[data-action="open-unify-settings"]').click();await p.locator('[data-section=game]').click()};
  await open(a);await open(b);assert.equal(await button(b).getAttribute('aria-pressed'),'false');
  await b.evaluate(()=>{window.familyDelay=true});
  await button(a).click();assert.equal(await button(a).getAttribute('aria-pressed'),'true');
  await b.waitForFunction(()=>window.blockedStorage.includes('unify-family-choice-v1'));
  assert.equal(await button(b).getAttribute('aria-pressed'),'false','B is demonstrably stale before the slider write');
  await b.locator('[data-action=settings-back]').click();await b.locator('[data-section=audio]').click();
  const slider=panel(b).locator('[data-volume="masterVolume"]');await slider.press('Home');await slider.press('ArrowRight');
  const raw=await b.evaluate(()=>({family:localStorage.getItem('unify-family-choice-v1'),volume:JSON.parse(localStorage.getItem('unify-app-settings-v1')).masterVolume}));
  assert.deepEqual(raw,{family:'1',volume:1});
  assert.equal(await button(a).getAttribute('aria-pressed'),'true');
  const cold=await ctx.newPage();await open(cold);assert.equal(await button(cold).getAttribute('aria-pressed'),'true');
  await b.locator('[data-action=settings-back]').click();await b.locator('[data-section=game]').click();
  // Stale displayed OFF must request ON, not invert unseen authoritative ON.
  await button(b).click();assert.equal(await button(b).getAttribute('aria-pressed'),'true');
  await b.evaluate(()=>{window.familyDelay=false;document.dispatchEvent(new Event('visibilitychange'))});
  if(!(await panel(b).isVisible())){await b.locator('[data-action="open-unify-settings"]').click();await b.locator('[data-section=game]').click();}
  await button(b).click();assert.equal(await button(b).getAttribute('aria-pressed'),'false');
  await a.waitForFunction(()=>localStorage.getItem('unify-family-choice-v1')==='0');
  if(!(await panel(a).isVisible())){await a.locator('[data-action="open-unify-settings"]').click();await a.locator('[data-section=game]').click();}
  assert.equal(await button(a).getAttribute('aria-pressed'),'false');
  await cold.reload();await cold.locator('[data-action="open-unify-settings"]').click();await cold.locator('[data-section=game]').click();assert.equal(await button(cold).getAttribute('aria-pressed'),'false');
  // Storage-unavailable path: no claim that a local-only choice survives restart.
  const volatile=await ctx.newPage();await open(volatile);
  await volatile.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='unify-family-choice-v1')throw new DOMException('Synthetic quota','QuotaExceededError');
      return set.call(this,key,value);
    };
  });
  await button(volatile).click();
  assert.equal(await button(volatile).getAttribute('aria-pressed'),'true');
  assert.match(await volatile.locator('#toast').innerText(),/Не удалось сохранить выбор/);
  await volatile.reload();await volatile.locator('[data-action="open-unify-settings"]').click();await volatile.locator('[data-section=game]').click();
  assert.equal(await button(volatile).getAttribute('aria-pressed'),'false');
  assert.deepEqual(errors,[]);
  console.log('PASS real A/B/C: A enables; stale B changes only volume; A and cold C remain protected. B explicitly enables from stale OFF then disables from ON; A and fresh C agree.');
} finally {await browser?.close();server.close();}
