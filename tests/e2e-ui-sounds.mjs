import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {UI_SOUND_BANK} from '../src/services/ui-sounds.js';
const manifest=JSON.parse(await readFile(new URL('../assets/ui-sfx/source-manifest.json',import.meta.url)));
const samples=new Map(manifest.assets.map(a=>[a.sha256,a.asset.replace('.wav','')]));
const {server,url}=await startDistServer(process.env.UNIFY_UI_SFX_DIST);
const origin=new URL(url).origin;
let browser;
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 const ctx=await browser.newContext({viewport:{width:393,height:873},locale:'ru-RU',isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const ext=[],errors=[];await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();ext.push(r.request().url());return r.abort();});
 await ctx.addInitScript(()=>{
  if(!localStorage.getItem('unify-company-v1'))localStorage.setItem('unify-company-v1',JSON.stringify(['Ира','Лев','Маша','Паша'].map(name=>({name}))));
  if(!localStorage.getItem('unify-app-settings-v1'))localStorage.setItem('unify-app-settings-v1',JSON.stringify({ambientEnabled:true,ambientVolume:65,buttonVolume:65,effectsVolume:70,masterVolume:80,hapticsEnabled:true}));
  localStorage.setItem('unify-offline-choice-v1','1');
  window.sfxAudit={clips:[],notes:[],decoded:[],haptics:[],overlaps:0,active:0,rawBuffers:0,backgroundSources:0};
  const edges=new WeakMap(),ids=new WeakMap(),connect=AudioNode.prototype.connect,decode=BaseAudioContext.prototype.decodeAudioData,sourceStart=AudioBufferSourceNode.prototype.start,oscStart=OscillatorNode.prototype.start;
  navigator.vibrate=x=>{window.sfxAudit.haptics.push(x);return true;};
  AudioNode.prototype.connect=function(node,...args){if(node instanceof AudioNode)edges.set(this,node);return connect.call(this,node,...args);};
  const makeBuffer=BaseAudioContext.prototype.createBuffer;
  BaseAudioContext.prototype.createBuffer=function(...args){
    window.sfxAudit.rawBuffers++;
    return makeBuffer.apply(this,args);
  };
  BaseAudioContext.prototype.decodeAudioData=function(raw,...args){
    const hash=crypto.subtle.digest('SHA-256',raw.slice(0)).then(b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join(''));
    const res=decode.call(this,raw,...args);
    return Promise.all([res,hash]).then(([buf,h])=>{ids.set(buf,h);window.sfxAudit.decoded.push(h);return buf;});
  };
  AudioBufferSourceNode.prototype.start=function(...args){
    const hash=ids.get(this.buffer);
    if(!hash||this.loop)window.sfxAudit.backgroundSources++;
    if(hash){
      let a=window.sfxAudit;const channel=edges.get(this),master=edges.get(channel);
      if(a.active++>0)a.overlaps++;const item={hash,bus:channel?.gain?.value,master:master?.gain?.value,at:this.context.currentTime,duration:this.buffer.duration,state:this.context.state,ended:false};
      a.clips.push(item);window.__uiBus=channel?.gain;this.addEventListener('ended',()=>{a.active--;item.ended=true;},{once:true});
    }
    return sourceStart.apply(this,args);
  };
  OscillatorNode.prototype.start=function(...args){const gain=edges.get(edges.get(this));window.sfxAudit.notes.push({bus:gain?.gain?.value,type:this.type});return oscStart.apply(this,args);};
 });
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(10000);
 const a=q=>p.locator('[data-action='+JSON.stringify(q)+']:visible').first(),tap=q=>a(q).tap(),d=p.locator('#unify-settings-dialog'),open=()=>tap('open-unify-settings'),page=s=>d.locator('[data-section='+JSON.stringify(s)+']:visible').tap();
 const pause=ms=>p.waitForTimeout(ms),read=()=>p.evaluate(()=>window.sfxAudit),count=async()=> (await read()).clips.length;
 async function noBackgroundNoise(){
  const {rawBuffers,backgroundSources}=await read();
  assert.equal(rawBuffers,0,'No raw background buffers, even for an old enabled noise profile');
  assert.equal(backgroundSources,0,'Only finite, decoded UI recordings may start on a buffer source');
 }
 async function untilReady(){await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await p.waitForFunction(()=>!!navigator.serviceWorker.controller);}
 await p.goto(url);await untilReady();
 async function hear(action,family){
  await pause(230);const before=await count();await action();
  await p.waitForFunction(n=>window.sfxAudit.clips.length>n,before);await pause(170);const r=await read(),x=r.clips[before],name=samples.get(x.hash);
  assert.ok(UI_SOUND_BANK[family].includes(name),family+' '+name);
  const settled=await p.evaluate(()=>window.__uiBus?.value);assert.ok(Math.abs(settled-.65**2)<.01,'UI buffer on button bus: '+x.bus+' → '+settled);
  assert.equal(x.state,'running');assert.ok(x.duration>0&&x.ended);assert.equal(r.clips.length,before+1);
  return name;
 }
 await hear(open,'open');await p.waitForFunction(n=>new Set(window.sfxAudit.decoded).size>=n,15);
 await hear(()=>page('audio'),'open');await hear(()=>d.locator('[data-action=close-dialog]').tap(),'close');
 await hear(()=>tap('open-company'),'open');await hear(()=>tap('company-add-player'),'positive');await hear(()=>tap('company-remove-player'),'cancel');await hear(()=>tap('company-done'),'confirm');
 await hear(()=>tap('open-never'),'forward');await a('never-start').waitFor();
 const vibes=p.locator('[data-action=never-set-vibe]:visible');assert.ok(await vibes.count()>=2);
 const v1=await hear(()=>vibes.nth(1).tap(),'select'),v2=await hear(()=>vibes.nth(0).tap(),'select');assert.notEqual(v1,v2);
 await hear(()=>tap('never-start'),'confirm');
 const taps=[];for(let i=0;i<3;i++)taps.push(await hear(()=>tap('never-next'),'tap'));assert.equal(new Set(taps).size,3);
 await pause(250);const rapidCount=await count();await p.evaluate(()=>{for(let i=0;i<10;i++)document.querySelector('[data-action=never-hands-inc]')?.click();});await pause(200);
 assert.ok((await count())-rapidCount<=1);assert.equal((await read()).overlaps,0);
 await hear(()=>tap('never-back-setup'),'back');await a('never-start').waitFor();
 await hear(()=>tap('back-unify'),'back');await a('open-unify-settings').waitFor();
 // 0 hides UI only: actual existing timer notes remain on the Effects bus.
 await hear(open,'open');await hear(()=>page('audio'),'open');let vol=d.locator('[data-volume=buttonVolume]');
 await vol.fill('0');await pause(120);let snapshot=await read();await d.locator('[data-action=close-dialog]').tap();await pause(200);
 let muted=await read();assert.equal(muted.clips.length,snapshot.clips.length);assert.ok(muted.haptics.length>snapshot.haptics.length,'haptics independent at zero clicks');
 await open();await page('audio');let notes=(await read()).notes.length;await tap('settings-signal');assert.ok((await read()).notes.length>notes,'timer still plays');
 await vol.fill('65');await d.locator('[data-volume=masterVolume]').fill('0');await pause(120);snapshot=await read();await d.locator('[data-action=close-dialog]').tap();await pause(200);
 assert.equal((await read()).clips.length,snapshot.clips.length);
 await open();await page('audio');await d.locator('[data-volume=masterVolume]').fill('80');await d.locator('[data-action=close-dialog]').tap();await pause(200);
 await tap('toggle-sound');await pause(150);snapshot=await read();await open();await pause(180);assert.equal((await read()).clips.length,snapshot.clips.length);assert.ok((await read()).haptics.length>snapshot.haptics.length);await d.locator('[data-action=close-dialog]').tap();
 await hear(()=>tap('toggle-sound'),'on');
 assert.equal((await read()).overlaps,0);
 // Cold offline page: all assets must actually be present in one installed kit.
 const cached=await p.evaluate(async()=>{let names=(await caches.keys()).filter(n=>n.startsWith('unify-static-v'));let all=[];for(const n of names)all.push(...(await (await caches.open(n)).keys()).map(q=>q.url));return all.filter(u=>u.includes('/assets/ui-sfx/')&&u.endsWith('.wav'));});
 assert.equal(new Set(cached).size,15);
 await noBackgroundNoise();
 await ctx.setOffline(true);await p.reload();await untilReady();await hear(open,'open');await hear(()=>page('audio'),'open');assert.equal((await read()).overlaps,0);
 await noBackgroundNoise();
 assert.deepEqual(errors,[]);assert.deepEqual(ext,[]);
 console.log('PASS actual decoded CC0 buffers for tap variants, selection, open, close, positive, confirm, forward/back; single voice; independent 0/mute/master/effects timer and haptics; cold offline with 15 pinned files; no raw noise/loop sources, external calls or errors');
}finally{await browser?.close();server.closeAllConnections();server.close();}
