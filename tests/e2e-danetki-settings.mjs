// Integration only: change preferences through the user's menu and exercise
// them on a real, saved mystery, not on the samples within Settings.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {DANETKI_KEY} from '../src/services/danetki.js?v=86';
import {DANETKI_CARDS} from '../src/data/danetki-cards.js?v=86';
import {WINTER_EDITION} from '../src/services/season.js';
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
try {
 const ctx=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'no-preference'});
 const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));
 await ctx.addInitScript(()=>localStorage.setItem('unify-offline-choice-v1','1'));
 const a=k=>p.locator('[data-action='+k+']:visible').first(),tap=k=>a(k).click();
 const pane=p.locator('#unify-settings-dialog'),sec=k=>pane.locator('[data-section='+k+']:visible').click();
 const toggle=k=>pane.locator('[data-setting='+k+']:visible').click(),back=()=>pane.locator('.settings-back').click();
 const size=q=>p.locator(q).first().evaluate(n=>parseFloat(getComputedStyle(n).fontSize));
 const fx=()=>p.locator('.dan-rain,.dan-snow,.dan-steam,.dan-light').evaluateAll(ns=>ns.map(n=>getComputedStyle(n).animationName));
 const persisted=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),DANETKI_KEY);
 await p.goto(url);await p.waitForFunction(()=>navigator.serviceWorker.controller);
 await tap('open-danetki');await p.locator('#dan-case-title').waitFor();
 const old=await size('.dan-story .reading-copy'),nav=await size('[data-action=dan-hint]'),animations=await fx();
 // In winter the rain is replaced by two live snow layers, not a
 // stationary plate or a missing weather effect. Classic remains covered.
 assert.equal(await p.locator('.dan-rain').count(),WINTER_EDITION?0:1);
 assert.equal(await p.locator('.dan-snow').count(),WINTER_EDITION?2:0);
 assert.equal(await p.locator('.dan-steam').count(),1);assert.equal(await p.locator('.dan-light').count(),1);
 assert.equal(animations.length,WINTER_EDITION?4:3);assert.ok(animations.every(s=>s!=='none'));
 const weather=p.locator(WINTER_EDITION?'.dan-snow':'.dan-rain').first(),position=()=>weather.evaluate(e=>getComputedStyle(e).transform);
 const beforeWeather=await position();await p.waitForTimeout(WINTER_EDITION?250:530);assert.notEqual(await position(),beforeWeather,'Weather actually moves');
 const id=(await persisted()).current,card=DANETKI_CARDS.find(x=>x.id===id);assert.ok(card);
 await tap('dan-hint');await p.locator('.dan-hints li').waitFor();
 await tap('back-unify');await tap('open-unify-settings');
 await sec('device');await sec('type');await toggle('largeCards');await back();await sec('motion');await toggle('calmMotion');await back();await back();
 await sec('game');await sec('exit');await toggle('guardExit');await pane.locator('[data-action=close-dialog]:visible').click();
 await tap('open-danetki');await p.locator('.dan-hints li').waitFor();
 assert.equal((await persisted()).current,id);assert.ok((await size('.dan-story .reading-copy'))>old*1.2);assert.equal(await size('[data-action=dan-hint]'),nav);
 for(const q of ['.dan-story','.dan-hints li [data-reading-text]'])assert.ok((await size(q+' .reading-copy'))/(await size(q))>1.2,q);
 assert.ok((await fx()).every(s=>s==='none'));assert.ok(!(await p.locator('#app').textContent()).includes(card.answer));
 await tap('dan-host');await tap('dan-reveal');await p.locator('.dan-private').waitFor();
 assert.ok((await size('.dan-private .reading-copy'))/(await size('.dan-private'))>1.2);
 await p.keyboard.press('Escape');await tap('back-unify');await a('open-danetki').waitFor();assert.equal(await p.locator('dialog[open]').count(),0,'saved investigation must leave without interrupt warning');
 await ctx.setOffline(true);await p.reload();await p.locator('html[data-large-cards=true][data-calm-motion=true]').waitFor();await tap('open-danetki');
 await p.locator('.dan-hints li').waitFor();assert.equal((await persisted()).current,id);assert.ok(!(await p.locator('#app').textContent()).includes(card.answer));
 assert.deepEqual(errors,[]);await ctx.close();
 console.log('PASS real Danetki: size of story/hint/secret vs unchanged controls; ambient calm with OS no-preference; safe exit with guard; exact saved mystery and prefs after cold offline reload.');
} finally {await browser.close();server.closeAllConnections();server.close()}
