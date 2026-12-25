// Exercise the ordinary hub and game buttons (no dev bridge). All data is local.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable, startDistServer} from './e2e-smoke.mjs';

const {server,url} = await startDistServer(process.env.UNIFY_ROSTER_DIST);
let browser;
try {
  browser = await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,
    args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  const ctx=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  const p=await ctx.newPage(), errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  const click=(page,action)=>page.locator('[data-action="'+action+'"]:visible').first().click();
  const inputs=page=>page.locator('#company-dialog[open] [data-company-idx]');
  const names=page=>inputs(page).evaluateAll(ns=>ns.map(n=>n.value));
  const rows=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('unify-company-v1')));
  await p.goto(url);
  await click(p,'open-never');
  await click(p,'company-skip');
  await click(p,'never-start');
  await click(p,'open-company');
  assert.deepEqual(await names(p),['','','']);
  await click(p,'company-add-player'); await click(p,'company-done');
  const four=await rows();
  assert.equal(new Set(four.map(r=>r.id)).size,4); assert.deepEqual(four.map(p=>p.name),['','','','']);
  await click(p,'open-company'); await inputs(p).nth(3).fill('Валесия'); await click(p,'company-done');
  const saved=await rows(); assert.deepEqual(saved.map(p=>p.id),four.map(p=>p.id));
  assert.deepEqual(saved.map(p=>p.name),['','','','Валесия']);
  await click(p,'never-back-setup'); await click(p,'back-unify'); await click(p,'open-tod'); await click(p,'open-company');
  assert.deepEqual(await names(p),['','','','Валесия']); await click(p,'company-done');
  await click(p,'back-unify'); await click(p,'open-alias'); await click(p,'new-game');
  const teamValues=page=>page.locator('input[data-field=player]').evaluateAll(ns=>ns.map(n=>n.value));
  assert.deepEqual((await teamValues(p)).sort(),['Игрок 1','Игрок 2','Игрок 3','Валесия'].sort());
  await click(p,'open-company'); await inputs(p).nth(0).fill('Да'); await inputs(p).nth(1).fill('Да'); await click(p,'company-done');
  assert.deepEqual((await teamValues(p)).sort(),['Да №1','Да №2','Игрок 3','Валесия'].sort());
  await p.reload();
  // During startup a visible unrelated control does not identify the settled
  // screen. Wait for the app's input-ready contract and a known navigation
  // target; keep the assertion strict when neither supported screen appears.
  await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  await p.locator('[data-action=open-never]:visible, [data-action=back-unify]:visible').first().waitFor();
  if (!await p.locator('[data-action=open-never]:visible').count()) await click(p,'back-unify');
  await click(p,'open-never'); await click(p,'never-start'); await click(p,'open-company');
  assert.deepEqual(await names(p),['Да','Да','','Валесия']); await click(p,'company-done');
  const pick=()=>p.evaluate(async()=>{
    // handleAction may enter the exclusive action queue. Keep the synthetic
    // RNG active until this exact result is rendered instead of assuming a
    // synchronous handler; do not make probabilistic assertions.
    const real=Math.random, target=document.querySelector('#never-narrator-result');
    try {
      Math.random=()=>0;
      await new Promise((ok,fail)=>{
        const observer=new MutationObserver(()=>{clearTimeout(timer);observer.disconnect();ok();});
        const timer=setTimeout(()=>{observer.disconnect();fail(Error('no new narrator'));},3000);
        observer.observe(target,{childList:true});
        document.querySelector('[data-action=never-pick-victim]').click();
      });
    } finally {Math.random=real;}
  });
  const result=p.locator('#never-narrator-result');
  for(let i=0;i<4;i++)await click(p,'never-hands-inc');
  await pick(); await result.locator('[data-narrator-name]').waitFor();
  assert.equal(await result.locator('[data-narrator-name]').textContent(),'Да');
  assert.equal(await result.evaluate(n=>n.style.getPropertyValue('--narrator-color')),'#e86858');
  await pick(); assert.equal(await result.evaluate(n=>n.style.getPropertyValue('--narrator-color')),'#58b8e8');
  await click(p,'open-company'); await p.locator('[data-action=company-remove-player][data-idx="0"]').click();
  await click(p,'company-done');
  assert.deepEqual((await rows()).map(p=>p.id),four.map(p=>p.id).slice(1));
  assert.equal(await result.textContent(),'');assert.equal(await p.locator('[data-action=never-pick-victim]').isEnabled(),false);
  for(let i=0;i<3;i++)await click(p,'never-hands-inc');await pick();
  assert.equal(await result.evaluate(n=>n.style.getPropertyValue('--narrator-color')),'#58b8e8');
  // Another same-origin window must see the edit, not write new names over stale rows.
  const second=await ctx.newPage(); await second.goto(url); await click(second,'open-company');
  assert.deepEqual(await names(second),['Да','','Валесия']);
  await click(p,'open-company'); await inputs(p).nth(2).fill('Лена'); await click(p,'company-done');
  await second.waitForFunction(()=>document.querySelector('#company-dialog[open] [data-company-idx="2"]')?.value==='Лена');
  await click(second,'company-done');
  assert.deepEqual((await rows()).map(p=>p.name),['Да','','Лена']);
  assert.deepEqual(errors,[]);
  console.log('PASS: skipped names, four unnamed, only fourth named, shared ToD/Never/Alias, duplicates, persisted IDs on reload, distinct narrator colors, deletion, two windows.');
  await ctx.close();

  // The receiving window is deliberately not the author. Wait for the real
  // storage event; merely reading localStorage does not prove a UI processed it.
  for (const game of ['tod','never','alias']) {
    const c=await browser.newContext({viewport:{width:393,height:873},locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
    await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
    await c.addInitScript(()=>{
      if (!localStorage.getItem('unify-company-v1')) {
        localStorage.setItem('unify-company-v1',JSON.stringify([{name:'Первый'},{name:'Второй'}]));
        localStorage.setItem('unify-offline-choice-v1','1');
      }
    });
    const a=await c.newPage(),b=await c.newPage();
    await Promise.all([a.goto(url),b.goto(url)]);
    await click(a,'open-'+game);
    let primary, secondary;
    if (game === 'alias') {
      await click(a,'new-game');
      primary='input[data-field=player][data-team="0"][data-player="0"]';
    } else {
      await click(a,game+'-open-custom');
      await click(a,game+'-toggle-import');
      primary='#'+game+'-custom-input';
      secondary='#'+game+'-import-input';
      await a.locator(secondary).fill('Незавершённый импорт');
    }
    const value=game === 'alias' ? 'Только в Alias' : 'Вопрос не сохранён';
    await a.locator(primary).fill(value);
    await a.locator(primary).evaluate(e=>{
      window.originalLocalInput=e;
      e.setSelectionRange(2,5);
      window.receivedForeignRoster=new Promise(resolve=>{
        const listener=ev=>{
          if(ev.key!=='unify-company-v1'||!ev.newValue?.includes('Иное имя')) return;
          window.removeEventListener('storage',listener);
          requestAnimationFrame(()=>requestAnimationFrame(resolve));
        };
        window.addEventListener('storage',listener);
      });
    });
    await click(b,'open-company'); await b.locator('[data-company-idx="0"]').fill('Иное имя');
    await a.evaluate(()=>window.receivedForeignRoster);
    const state=await a.locator(primary).evaluate(e=>({
      originalNode:e===window.originalLocalInput,focused:e===document.activeElement,open:e.closest('dialog')?.open??true,
      value:e.value,selection:[e.selectionStart,e.selectionEnd]
    }));
    assert.deepEqual(state,{originalNode:true,focused:true,open:true,value,selection:[2,5]},game);
    if(secondary) assert.equal(await a.locator(secondary).inputValue(),'Незавершённый импорт');
    if(game==='alias'){
      // Re-render this screen from the Alias draft, not just its input element.
      await a.locator('[data-action=setup-step][data-step="1"]').click();
      await a.locator('[data-action=setup-step][data-step="0"]').click();
      assert.equal(await a.locator(primary).inputValue(),value);
    }
    await c.close();
  }
  console.log('PASS: foreign roster typing preserves mounted ToD/Never card + import drafts, caret/focus, and locally edited Alias lineup after re-render.');
} finally { await browser?.close(); await new Promise(resolve=>server.close(resolve)); }
