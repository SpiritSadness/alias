// End-to-end, real app shell + service worker. Never hit a real content API.
import {strict as assert} from 'node:assert';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
import {DANETKI_CARDS as cards} from '../src/data/danetki-cards.js?v=86';
import {DANETKI_KEY} from '../src/services/danetki.js?v=86';

const {server,url}=await startDistServer(),dest=process.env.UNIFY_DANETKI_EVIDENCE;
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
try{
 if(dest)await mkdir(dest,{recursive:true});
 for(const [w,h,scale,theme] of [[393,873,1,'dark'],[320,568,2,'light'],[700,350,1,'dark']]){
  const errors=[],external=[];
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'});
  await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(url).origin){external.push(r.request().url());return r.abort()}return r.continue()});
  await ctx.addInitScript(theme=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('alias-theme',theme);sessionStorage.setItem('seeded','1');}},theme);
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
  const shell=p.locator('.danetki-shell');
  const hit=async a=>{
    const loc=p.locator('[data-action="'+a+'"]:visible').first();
    const hints=a==='dan-hint'?await p.locator('.dan-hints li').count():0;
    await loc.click();
    // Observe the product's user-visible state, not the timing of Web Locks.
    const expected={
      'dan-rules':'#dan-dialog[open] h2','dan-host':'#dan-dialog[open] [data-action=dan-reveal]',
      'dan-reveal':'#dan-dialog[open] .dan-private','dan-skip':'#dan-dialog[open] [data-action=dan-confirm-skip]',
      'dan-solved':'.dan-ending','dan-confirm-skip':'.dan-ending','dan-next':'#dan-case-title'
    }[a];
    if(expected)await p.locator(expected).waitFor();
    if(a==='dan-hint')await p.locator('.dan-hints li').nth(hints).waitFor();
    if(a==='dan-close')await p.locator('#dan-dialog[open]').waitFor({state:'hidden'});
  };
  const current=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),DANETKI_KEY);
  const secretAbsent=async answer=>{assert.equal((await p.locator('#app').textContent()).includes(answer),false,'host answer present in DOM');assert.equal((await p.locator('#app').ariaSnapshot()).includes(answer),false,'host answer present in accessibility tree')};
  const snap=async label=>{if(dest){await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:dest+'/'+w+'-'+theme+'-'+label+'.png'})}};
  await p.goto(url);await p.waitForFunction(()=>navigator.serviceWorker.controller);
  if(scale!==1)await p.addStyleTag({content:'html{font-size:200%!important}'});
  await snap('hub');await hit('open-danetki');await shell.waitFor();assert.equal(await p.locator('#company-dialog[open]').count(),0);
  let progress=await current();let card=cards.find(c=>c.id===progress.current);assert.ok(card);
  await secretAbsent(card.answer);await snap('case');
  const b=await shell.evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth,w:innerWidth,full:document.body.scrollWidth}));
  assert.ok(b.scroll<=b.client+1 && b.full<=b.w+1,JSON.stringify(b));
  await hit('dan-rules');assert.equal(await p.locator('#dan-dialog[open] h2').textContent(),'Как играть');await p.keyboard.press('Escape');
  await hit('dan-hint');assert.ok(await p.getByText(card.hints[0],{exact:true}).isVisible());await secretAbsent(card.answer);
  await hit('dan-host');await secretAbsent(card.answer);assert.equal(await p.locator('#dan-dialog [data-action=dan-close]').evaluate(x=>document.activeElement===x),true);
  await snap('host-check');await hit('dan-reveal');assert.ok(await p.getByText(card.answer,{exact:true}).isVisible());await snap('host-answer');
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await secretAbsent(card.answer);
  assert.equal(await p.locator('#dan-dialog[open]').count(),0);
  await ctx.setOffline(true);await p.reload();await shell.waitFor();
  assert.equal((await current()).current,card.id);assert.equal((await current()).hints,1);await secretAbsent(card.answer);
  await hit('open-company');assert.ok(await p.locator('#company-dialog[open]').isVisible());await p.keyboard.press('Escape');
  await hit('dan-skip');await hit('dan-close');assert.equal((await current()).history.length,0);
  await hit('dan-solved');assert.equal((await current()).history.at(-1).outcome,'solved');await snap('complete');
  await hit('dan-next');assert.notEqual((await current()).current,card.id);await hit('dan-skip');await hit('dan-confirm-skip');
  assert.equal((await current()).history.at(-1).outcome,'skipped');await hit('back-unify');await hit('open-danetki');assert.ok(await p.locator('[data-action=dan-next]').isVisible());
  await hit('back-unify');await hit('open-unify-settings');await p.locator('[data-section=more]').click();await hit('ask-reset-app-data');await hit('confirm-reset-app-data');await p.locator('#unify-settings-dialog').waitFor({state:'hidden'});
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),DANETKI_KEY),null);
  assert.deepEqual(errors,[]);await ctx.close();
  assert.deepEqual(external,[],'unexpected network request with manual offline enabled');
  console.log('PASS '+[w,h,scale,theme].join('/')+' hub→actual case, guard/answer/conceal, hints, company, offline reload, solve/skip, return, clear.');
 }
} finally {await browser.close();server.closeAllConnections();server.close()}
