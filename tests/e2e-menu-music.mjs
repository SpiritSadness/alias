import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {MENU_MUSIC_TRACKS} from '../src/services/menu-music-tracks.js?v=93';
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--mute-audio']});
try{
 const ctx=await browser.newContext({viewport:{width:393,height:873},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'allow',reducedMotion:'reduce'});
 const errors=[],external=[];const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(!r.url().startsWith(url))external.push(r.url());});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());await ctx.addInitScript(()=>{localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-company-v1',JSON.stringify(['Ира','Лев','Маша'].map(name=>({name}))));
 window.qaGains=[];const gain=AudioContext.prototype.createGain;AudioContext.prototype.createGain=function(){const n=gain.call(this);window.qaGains.push(n);return n};
 const connect=AudioNode.prototype.connect;AudioNode.prototype.connect=function(dest,...args){if(dest instanceof AudioDestinationNode&&!window.qaAnalyser){const a=this.context.createAnalyser();a.fftSize=2048;window.qaAnalyser=a;connect.call(this,a);connect.call(a,dest);return dest;}return connect.call(this,dest,...args);};
 const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){this.qaPlays=(this.qaPlays||0)+1;return play.call(this)};});
 page.setDefaultTimeout(15000);const click=async(a,s='')=>{const target=page.locator(`[data-action="${a}"]${s}:visible`).first();await target.scrollIntoViewIfNeeded();await target.tap();};const media=page.locator('audio[data-menu-music]');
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
  for(const [key,value] of [['masterVolume','70'],['musicVolume','40'],['buttonVolume','25'],['effectsVolume','55']])assert.equal(await page.locator(`[data-volume="${key}"]:visible`).inputValue(),value);
  await page.waitForFunction(()=>window.qaGains.length>=3&&Math.abs(document.querySelector('audio[data-menu-music]').volume-.1274)<.005);
  const gains=await page.evaluate(()=>window.qaGains.slice(0,3).map(n=>n.gain.value));
  for(let i=0;i<3;i++)assert.ok(Math.abs(gains[i]-[1.176,.0625,.3025][i])<.001);
  await page.evaluate(()=>{window.qaPeak=0;window.qaSignalFrames=[];const a=window.qaAnalyser,b=new Float32Array(a.fftSize);const sample=()=>{a.getFloatTimeDomainData(b);let p=0;for(const x of b)p=Math.max(p,Math.abs(x));window.qaPeak=Math.max(window.qaPeak,p);window.qaSignalFrames.push(p);};window.qaSampling=setInterval(sample,12)});
  await click('settings-signal');await page.waitForTimeout(1500);
  const peak=await page.evaluate(()=>{clearInterval(window.qaSampling);return window.qaPeak;});
  assert.ok(peak>.005&&peak<.90,`actual timer output peak ${peak}`);console.log('DEFAULT_AUDIO_GRAPH',{gains,peak,peakDbFS:20*Math.log10(peak),worstAlignedMusicPlusTimer:peak+.1274*10**(.2/20)});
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
  const status=()=>page.evaluate(()=>[...document.querySelectorAll('audio[data-menu-music]')].map(a=>({src:a.currentSrc,time:a.currentTime,volume:a.volume,paused:a.paused,plays:a.qaPlays||0})));
  const settle=()=>page.waitForFunction(()=>{const a=[...document.querySelectorAll('audio[data-menu-music]')];return a.filter(x=>!x.paused&&x.volume>0.005&&x.readyState>=2).length===1&&a.filter(x=>!x.paused).length===1&&a.every(x=>!x.paused||x.volume===0)});
  const active=async()=>{await settle();return (await status()).find(a=>!a.paused);};
  const same=async(before)=>{const a=await active();assert.equal(a.src,before.src);assert.equal(a.plays,before.plays);assert.ok(a.time>=before.time-.1);};
  const home=await active();await click('open-unify-info');await click('open-privacy');
  const privacy=page.locator('#unify-privacy-dialog[open]');await privacy.locator('article h2').first().waitFor();
  assert.equal(ctx.pages().length,1);const policy=await page.evaluate(async()=>{const doc=new DOMParser().parseFromString(await (await fetch('./privacy.html')).text(),'text/html');return {expected:[...doc.querySelector('main').children].filter(e=>e.tagName!=='A').map(e=>e.textContent),actual:[...document.querySelector('.unify-privacy-content').children].map(e=>e.textContent)};});assert.deepEqual(policy.actual,policy.expected);await same(home);
  await page.keyboard.press('Escape');await privacy.waitFor({state:'hidden'});assert.equal(await page.locator('#unify-info-dialog[open]').count(),1);await same(home);
  await click('open-privacy');await privacy.locator('[data-action=close-dialog]').tap();await page.locator('#unify-info-dialog[open] [data-action=close-dialog]').tap();await same(home);
  await page.evaluate(()=>{window.qaCross=[];window.qaCrossTimer=setInterval(()=>{const a=[...document.querySelectorAll('audio[data-menu-music]')];window.qaCross.push({time:performance.now(),vol:a.filter(x=>!x.paused).map(x=>x.volume)});},30);});
  await click('open-never');await page.waitForTimeout(1650);const trace=await page.evaluate(()=>{clearInterval(window.qaCrossTimer);return window.qaCross;});
  assert.ok(trace.some(x=>x.vol.length===2&&x.vol.every(v=>v>0.005)));assert.ok(trace.every(x=>x.vol.length<=2&&x.vol.reduce((a,b)=>a+b,0)<=.23));assert.ok(trace.every(x=>x.vol.some(v=>v>0)));const game=await active();assert.notEqual(game.src,home.src);
  await click('never-start');
  const prompt=page.locator('.tod-prompt-card.is-never .reading-copy');await prompt.waitFor();const beforePrompt=await prompt.textContent();assert.ok(beforePrompt.trim());
  await same(game);
  // Deck actions await the shared deck lock before replacing the DOM. An
  // already-playing recording is not proof that the next prompt committed.
  await click('never-next');await page.waitForFunction(prior=>{const el=document.querySelector('.tod-prompt-card.is-never .reading-copy');return Boolean(el?.textContent.trim()&&el.textContent!==prior);},beforePrompt);
  await same(game);
  await click('never-back-setup');await page.locator('[data-action=never-start]:visible').waitFor();await same(game);
  await click('back-unify');await page.waitForTimeout(1550);assert.equal((await active()).src,home.src);console.log('CROSSFADE',{samples:trace.length,overlap:trace.filter(x=>x.vol.length===2).length,max:Math.max(...trace.map(x=>x.vol.reduce((a,b)=>a+b,0)))});
  for(const id of ['alias','tod','danetki','five','spy','croc','who','truths','twenty','assoc','choice']){
    await click('open-'+id);await page.waitForTimeout(1700);const playing=await active();assert.notEqual(playing.src,'');assert.ok(playing.volume>0);
    if(id==='tod'){await click('tod-start-table');await same(playing);await click('tod-back-setup');await same(playing);}
    if(['five','spy','croc','who','truths','twenty','assoc','choice'].includes(id)){await click('open-extra-info');await same(playing);await page.locator('#extra-info-dialog[open] [data-action=close-dialog]').tap();await same(playing);}
    await click('back-unify');await page.waitForTimeout(1650);assert.equal((await active()).src,home.src);console.log('SCENE',id,playing.src.split('/').pop());
  }
  // App SW downloads the immutable kit, then range requests must be served from
  // the exact selected cache with no network after cold reload.
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await ctx.setOffline(true);await page.reload();await ready();assert.equal(await media.count(),0);await click('open-unify-settings');await page.locator('[data-action=settings-section][data-section=audio]').tap();await playing();assert.equal(await page.locator('[data-volume=musicVolume]:visible').inputValue(),'47');
  const range=await page.evaluate(async src=>{const r=await fetch(src,{headers:{Range:'bytes=0-31'}});return {status:r.status,range:r.headers.get('Content-Range'),length:(await r.arrayBuffer()).byteLength};},MENU_MUSIC_TRACKS[0].src);
  assert.equal(range.status,206);assert.match(range.range,/^bytes 0-31\//);assert.equal(range.length,32);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log(`PASS ${MENU_MUSIC_TRACKS.length} locally pinned tracks: decode, mute, independent volume, visibility, all game worlds, privacy, crossfade, next, cold offline, Range`);
 }
 await ctx.close();
}finally{await browser.close();server.closeAllConnections();server.close();}
