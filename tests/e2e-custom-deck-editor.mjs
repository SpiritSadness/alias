import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const out=process.env.CUSTOM_EDITOR_EVIDENCE;
if(out)await mkdir(out,{recursive:true});
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const games=['never','tod'];
try {
 for(const [width,height] of [[320,568],[393,873]])for(const game of games){
  const errors=[];const c=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  await c.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await c.addInitScript(()=>{
    localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-company-prompted-v1','1');
    const actual=window.visualViewport;
    const vv=new EventTarget(); for(const prop of ['width','height','offsetTop','offsetLeft','pageTop','pageLeft','scale'])Object.defineProperty(vv,prop,{get:()=>window.__ime?.[prop]??actual[prop]});
    Object.defineProperty(window,'visualViewport',{value:vv});
    window.mockIme=(geometry)=>{window.__ime=geometry;vv.dispatchEvent(new Event('resize'));vv.dispatchEvent(new Event('scroll'));};
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied in test')}}});
  });
  const p=await c.newPage();p.on('pageerror',err=>errors.push(String(err)));p.setDefaultTimeout(7500);
  const action=(a,qual='')=>p.locator(`${qual}[data-action="${a}"]:visible`).first();
  const key=game==='tod'?'unify-custom-tod-v1':'unify-never-custom-v1';
  const rows=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)||'[]'),key);
  const waitN=n=>p.waitForFunction(([k,n])=>JSON.parse(localStorage.getItem(k)||'[]').length===n,[key,n]);
  const dialog=p.locator('#'+game+'-custom-dialog');const field=p.locator('#'+game+'-custom-input');const status=dialog.locator('.custom-deck-status');
  const open=async()=>{await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await action('open-'+game).click();await action(game+'-open-custom').tap();await dialog.waitFor();};
  await open();assert.equal(await field.evaluate(e=>document.activeElement===e),false,'No automatic IME on open');
  const shot=async label=>{if(out)await p.screenshot({path:`${out}/${width}x${height}-${game}-${label}.png`});};
  await shot('initial');
  await field.fill('Проверочная карточка один');
  await field.evaluate(e=>{window.initialEdit=e;window.initialDialog=e.closest('dialog');window.blurs=0;e.addEventListener('blur',()=>window.blurs++);});
  // Simulate the layout viewport remaining full height while keyboard pans and
  // resizes just the visual viewport, with a nonzero offset from the WebView.
  const vh=width===320?272:442;await p.evaluate(h=>mockIme({height:h,offsetTop:19,scale:1}),vh);await p.waitForTimeout(70);
  async function geometry(label){
    const res=await dialog.evaluate(e=>{const b=e.getBoundingClientRect(), footer=e.querySelector('[data-action="close-dialog"]').getBoundingClientRect(), sc=e.querySelector('.custom-deck-scroll').getBoundingClientRect();return {b:b.toJSON(),footer:footer.toJSON(),sc:sc.toJSON(),top:visualViewport.offsetTop,height:visualViewport.height,wide:e.scrollWidth>e.clientWidth};});
    assert.ok(res.b.top>=res.top+23&&res.b.bottom<=res.top+res.height-7,`${label}: unsafe dialog ${JSON.stringify(res)}`);
    assert.ok(res.footer.bottom<=res.b.bottom-3&&res.footer.top>=res.b.top&&res.sc.height>24,`${label}: inaccessible footer ${JSON.stringify(res)}`);
    assert.equal(res.wide,false);return res;
  }
  const before=await geometry('IME before edits');
  await action(game+'-add-custom').tap();await waitN(1);await status.getByText('Своя карточка добавлена').waitFor();
  assert.equal(await field.evaluate(e=>e===window.initialEdit&&e.closest('dialog')===window.initialDialog&&document.activeElement===e&&window.blurs===0),true,'Editor and IME focus preserved');
  assert.equal(await field.inputValue(),'');
  let after=await geometry('IME after add');assert.equal(after.footer.top,before.footer.top,'Done must not jump');assert.equal(after.b.top,before.b.top,'Dialog must not jump');
  // Enter composition/repeat must not submit; explicit Enter should submit.
  await field.fill('Вторая карточка для теста');
  await field.evaluate(e=>e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true})));
  await field.evaluate(e=>e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',repeat:true,bubbles:true,cancelable:true})));
  await p.waitForTimeout(100);assert.equal((await rows()).length,1);await field.press('Enter');await waitN(2);await field.waitFor();
  // Exact repeated entry within the same category must not create another row.
  await field.fill('проверочная карточка один');await action(game+'-add-custom').tap();await status.getByText('Такая карточка уже есть').waitFor();assert.equal((await rows()).length,2);
  await field.fill('   ');await action(game+'-add-custom').tap();await status.getByText('Напишите хотя бы 4 символа').waitFor();assert.equal(await field.inputValue(),'   ');assert.equal((await rows()).length,2);
  if(game==='tod'){
   await field.fill('Не терять черновик при смене типа');await action('tod-custom-kind','[data-kind="dare"]').tap();assert.equal(await field.inputValue(),'Не терять черновик при смене типа');await action(game+'-add-custom').tap();await waitN(3);assert.equal((await rows())[0].kind,'dare');
  }
  let n=(await rows()).length;
  await field.fill('Я'.repeat(140));await action(game+'-add-custom').tap();await waitN(++n);assert.equal((await rows())[0].text.length,140);
  for(let i=0;i<5;i++){await field.fill('Карточка для длинного списка номер '+i);await action(game+'-add-custom').tap();await waitN(++n);}
  await shot('ime-list');
  const list=dialog.locator('.unify-list-rows');assert.ok(await list.evaluate(e=>e.scrollWidth<=e.clientWidth));
  await field.fill('Незавершённый текст следует сохранить');await field.evaluate(e=>e.setSelectionRange(2,7));
  const id=(await rows())[1].id;const retained=(await rows())[0].id;
  await dialog.locator(`[data-id="${retained}"]`).evaluate(e=>window.retainedRow=e.closest('.unify-edit-row'));
  await dialog.locator(`[data-id="${id}"]`).tap();await waitN(--n);
  assert.equal(await field.inputValue(),'Незавершённый текст следует сохранить');assert.deepEqual(await field.evaluate(e=>[e.selectionStart,e.selectionEnd]),[2,7]);
  assert.equal(await dialog.locator(`[data-id="${retained}"]`).evaluate(e=>e.closest('.unify-edit-row')===window.retainedRow),true,'Unaffected card rows retained');
  await geometry('after list edits');
  // All controls remain reachable inside the scrollable region even at the
  // smallest simulated visual viewport; footer stays outside that scroller.
  await action(game+'-share-custom').tap();await status.getByText('Скопируйте код из поля ниже').waitFor();
  const share=dialog.locator('.unify-share-code-input');assert.equal(await share.isVisible(),true);const code=await share.inputValue();assert.ok(code.startsWith('UNIFY1:'));
  assert.equal(await field.inputValue(),'Незавершённый текст следует сохранить');
  const imported=p.locator('#'+game+'-import-input');await action(game+'-toggle-import').tap();await imported.fill('ошибочный код');await imported.press('Enter');await status.getByText('Не удалось прочитать код. Скопируйте его целиком.').waitFor();assert.equal(await imported.inputValue(),'ошибочный код');
  const encode=(game,text)=>p.evaluate(async([g,t])=>(await import('./src/services/deck-share.js?v=87')).encodeCustomDeck({game:g,cards:[g==='tod'?{text:t,heat:'party',kind:'truth'}:{text:t,vibe:'company'}]}),[game,text]);
  const wrong=await encode(game==='tod'?'never':'tod','Другой вид игры');await imported.fill(wrong);await action(game+'-import-custom').tap();await status.getByText(/Этот код от/).waitFor();assert.equal(await imported.inputValue(),wrong);
  const valid=await encode(game,'Уникальная карточка из кода');await imported.fill(valid);await action(game+'-import-custom').tap();await waitN(++n);await status.getByText('Добавлено карточек: 1').waitFor();assert.equal(await imported.isVisible(),false);
  await action(game+'-toggle-import').tap();await imported.fill(code);await action(game+'-import-custom').tap();await status.getByText('Новых доступных карточек нет').waitFor();assert.equal((await rows()).length,n);
  assert.equal(await field.inputValue(),'Незавершённый текст следует сохранить');
  await p.evaluate(()=>mockIme(null));await p.waitForTimeout(60);await shot('full-list');
  // Also exercise a real layout resize (adjustResize) rather than the shim.
  await p.setViewportSize({width,height:width===320?280:418});await p.waitForTimeout(100);await geometry('real layout resize');await shot('layout-resized');
  await dialog.locator('[data-action="close-dialog"]').tap();await dialog.waitFor({state:'hidden'});
  const reopened=p.locator(`[data-action="${game}-open-custom"]`);assert.equal(await reopened.evaluate(e=>document.activeElement===e),true,'Return focus to editor opener');
  const stored=await rows();await p.setViewportSize({width,height});await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  if(await action('open-'+game).isVisible())await action('open-'+game).click();await action(game+'-open-custom').tap();await dialog.waitFor();assert.deepEqual(await rows(),stored);assert.equal(await dialog.locator('[data-id]').count(),n);assert.equal(await field.inputValue(),'');
  await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.deepEqual(errors,[]);
  console.log('PASS '+[game,width,height].join('/')+': retained input/dialog/list rows, geometry, IME Enter, duplicate, long/empty, import/export, reload');await c.close();
 }
}finally{await browser.close();server.closeAllConnections();server.close();}
