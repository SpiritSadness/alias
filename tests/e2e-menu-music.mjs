import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {MENU_MUSIC_TRACKS} from '../src/services/menu-music-tracks.js?v=93';
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--mute-audio']});
try{
 const ctx=await browser.newContext({viewport:{width:393,height:873},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'allow',reducedMotion:'reduce'});
 const errors=[],external=[];const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(!r.url().startsWith(url))external.push(r.url());});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());await ctx.addInitScript(()=>{localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-company-prompted-v1','1');});
 page.setDefaultTimeout(15000);const click=(a,s='')=>page.locator(`[data-action="${a}"]${s}:visible`).first().tap();const media=page.locator('audio[data-menu-music]');
 const ready=()=>page.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await page.goto(url);await ready();assert.equal(await media.count(),0,'No audio transport or decoder at startup');
 await click('open-unify-settings');await page.locator('[data-action=settings-section][data-section=audio]').tap();
 if(!MENU_MUSIC_TRACKS.length){
  assert.equal(await page.locator('[data-setting=musicEnabled],[data-volume=musicVolume]').count(),0,'No empty visible music feature');assert.equal(await media.count(),0);assert.deepEqual(errors,[]);console.log('PASS empty asset list: no playback, controls or requests; startup intact');
 }else{
  const playing=()=>page.waitForFunction(()=>{const a=document.querySelector('audio[data-menu-music]');return a&&!a.paused&&a.readyState>=2&&a.currentTime>.1&&a.volume>0;});
  const paused=()=>page.waitForFunction(()=>{const a=document.querySelector('audio[data-menu-music]');return a&&a.paused&&a.volume===0;});
  // Decode real local CC0 frames after a trusted touch gesture. Chrome is muted
  // only at the test device output; element state/time still prove real decode.
  await playing();const current=()=>media.evaluate(a=>a.currentSrc);const first=await current();assert.ok(first.startsWith(url+'assets/menu-music/'));await page.waitForFunction(()=>{const a=document.querySelector('audio[data-menu-music]');return Number.isFinite(a.duration)&&a.duration>=30;});
  const setting=page.locator('[data-setting=musicEnabled]:visible');assert.equal(await setting.getAttribute('aria-pressed'),'true');
  await setting.tap();await paused();assert.equal(await setting.getAttribute('aria-pressed'),'false');await setting.tap();await playing();
  const slider=async(key,value)=>{const a=page.locator(`[data-volume="${key}"]:visible`);await a.fill(String(value));await a.dispatchEvent('input');};
  await slider('musicVolume',0);await paused();await slider('musicVolume',40);await playing();await slider('masterVolume',0);await paused();await slider('masterVolume',80);await playing();
  await page.waitForFunction(()=>Math.abs(document.querySelector('audio[data-menu-music]').volume-.1664)<.005);const prior=await media.evaluate(a=>a.volume);await slider('effectsVolume',0);await page.waitForTimeout(200);assert.ok(Math.abs((await media.evaluate(a=>a.volume))-prior)<.05,'Music independent of effects level');await slider('effectsVolume',60);await slider('musicVolume',47);await playing();
  await page.locator('#unify-settings-dialog [data-action=close-dialog]:visible').tap();await playing();await click('toggle-sound');await paused();await click('toggle-sound');await playing();
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});await paused();await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await playing();
  const decoded=new Map();
  for(let i=0;i<MENU_MUSIC_TRACKS.length;i++){
    await playing();await page.waitForFunction(()=>Number.isFinite(document.querySelector('audio[data-menu-music]').duration));
    const priorTrack=await current(),duration=await media.evaluate(a=>a.duration);const expected=MENU_MUSIC_TRACKS.find(t=>new URL(t.src,url).href===priorTrack);assert.ok(expected);assert.ok(Math.abs(duration-expected.durationSeconds)<.3,`${priorTrack}: ${duration} != ${expected.durationSeconds}`);decoded.set(expected.id,duration);
    await media.evaluate(a=>{a.currentTime=Math.max(0,a.duration-.05)});await page.waitForFunction(prior=>document.querySelector('audio[data-menu-music]').currentSrc!==prior,priorTrack);await playing();
  }
  assert.equal(decoded.size,MENU_MUSIC_TRACKS.length,'Each approved complete recording decodes; no repeat within the bag');console.log('DECODED',JSON.stringify(Object.fromEntries(decoded)));
  const resumedTrack=await current();await click('open-never');await paused();await click('never-start');await paused();await click('never-next');await paused();
  await click('never-back-setup');await click('back-unify');await playing();assert.equal(await current(),resumedTrack);
  // App SW downloads the immutable kit, then range requests must be served from
  // the exact selected cache with no network after cold reload.
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await ctx.setOffline(true);await page.reload();await ready();assert.equal(await media.count(),0);await click('open-unify-settings');await page.locator('[data-action=settings-section][data-section=audio]').tap();await playing();assert.equal(await page.locator('[data-volume=musicVolume]:visible').inputValue(),'47');
  const range=await page.evaluate(async src=>{const r=await fetch(src,{headers:{Range:'bytes=0-31'}});return {status:r.status,range:r.headers.get('Content-Range'),length:(await r.arrayBuffer()).byteLength};},MENU_MUSIC_TRACKS[0].src);
  assert.equal(range.status,206);assert.match(range.range,/^bytes 0-31\//);assert.equal(range.length,32);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log(`PASS ${MENU_MUSIC_TRACKS.length} locally pinned tracks: decode, mute, independent volume, visibility, menu-only, next, cold offline, Range`);
 }
 await ctx.close();
}finally{await browser.close();server.closeAllConnections();server.close();}
