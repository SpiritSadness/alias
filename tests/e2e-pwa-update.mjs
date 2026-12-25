// Local two-release fixture, actual SW/CacheStorage/IndexedDB, no real backend.
// The second marker belongs exclusively to this in-memory server, not a release.
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {chromium} from 'playwright-core';import {findChromeExecutable} from './e2e-smoke.mjs';
import {observeUpdate} from './helpers/observe-sw-update.mjs';
async function readKit(directory){
 const doc=await fs.readFile(path.join(directory,'index.html'),'utf8'),ver=doc.match(/name="unify-build" content="(\d+)"/)?.[1];
 if(!ver)throw Error('Use test:pwa:legacy for old releases without the modern update UI');
 const sw=await fs.readFile(path.join(directory,'sw.js'),'utf8');
 const files=[...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 const assets=new Map();for(const f of files){const name=f==='./'?'index.html':f.split('?')[0].slice(2);assets.set(name,await fs.readFile(path.join(directory,name)));}
 assets.set('sw.js',Buffer.from(sw));return {ver,sw,files,assets};
}
const current=await readKit('dist'),base=process.env.UNIFY_MODERN_PREDECESSOR_DIST?await readKit(process.env.UNIFY_MODERN_PREDECESSOR_DIST):current;
const ver=base.ver,next=base===current?String(Number(ver)+1):current.ver,original=base.assets;
const future=base===current?new Map():current.assets;
if(base===current){
 const hashes={},advance=s=>s.replaceAll('?v='+ver,'?v='+next).replace('unify-static-v'+ver,'unify-static-v'+next).replace('name="unify-build" content="'+ver+'"','name="unify-build" content="'+next+'"');
 for(const f of base.files){const name=f==='./'?'index.html':f.split('?')[0].slice(2),bytes=original.get(name);
  const data=/\.(?:html|css|js|webmanifest)$/.test(name)?Buffer.from(advance(bytes.toString())):bytes;
  future.set(name,data);hashes[advance(f)]='sha256-'+createHash('sha256').update(data).digest('base64');
 }
 future.set('sw.js',Buffer.from(advance(base.sw).replace(/^const INTEGRITY = .*; \/\/ generated/m,'const INTEGRITY = '+JSON.stringify(hashes)+'; // generated')));
}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg','.wav':'audio/wav','.txt':'text/plain'};
let released=false,broken=false,corruptServed=0;
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),name=u.pathname.slice(1)||'index.html';
 const b=(released?future:original).get(name);
 // Simulate deployment/CDN skew: 200 OK, valid Javascript, wrong bytes.
 const corrupt=broken&&released&&name==='appearance.js';if(corrupt)corruptServed++;
 res.writeHead(b?200:404,{'Content-Type':mime[path.extname(name)]||'text/plain','Cache-Control':'no-store'});
 res.end(corrupt?'/* wrong revision */':b??'missing');});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
let browser;const errors=[];
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 const ctx=await browser.newContext({locale:'ru-RU',reducedMotion:'reduce',viewport:{width:393,height:873}});
 await ctx.addInitScript(()=>{if(localStorage.getItem('fixture-initialized'))return;localStorage.setItem('fixture-initialized','yes');localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-family-choice-v1','1');
 if(!localStorage.getItem('unify-company-v1'))localStorage.setItem('unify-company-v1','[{"name":"Игрок А"},{"name":"Игрок Б"}]')});
 const p=await ctx.newPage();p.setDefaultTimeout(10500);p.on('pageerror',e=>errors.push(e.message));
 const click=(a,s='')=>p.locator('[data-action="'+a+'"]'+s+':visible').first().click(),turn=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game);
 const version=()=>p.locator('meta[name=unify-build]').getAttribute('content');
 const help=()=>p.locator('#update-notice'),apply=()=>p.locator('[data-update-apply]').click();
 const waitHelp=str=>p.waitForFunction(t=>document.querySelector('#update-notice')?.textContent.includes(t),str);
 async function readyPage(p){await p.goto(url);await p.locator('.unify-launch-card').first().waitFor();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);}
 await readyPage(p);
 // The first installation may claim an already-open network document. A
 // controlled navigation is the installed predecessor's actual offline kit,
 // with an explicit client pin before staging a second complete kit. Never
 // guess the provenance of an unversioned audio URL across two kits.
 await p.reload();await p.locator('.unify-launch-card').first().waitFor();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const b=await ctx.newPage();await readyPage(b);await p.bringToFront();
 const upd=async expected=>{
  // A page timer cannot diagnose a stalled renderer. Bound that case from Node as well.
  console.log('[pwa] observing '+expected+' candidate '+next);
  let timer;try{return await Promise.race([p.evaluate(observeUpdate,{expected,version:next}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PWA renderer did not finish: '+expected+' '+next)),20_000);})]);
  }finally{clearTimeout(timer);}
 };
 released=broken=true;assert.equal(await upd('redundant'),'redundant');assert.ok(corruptServed>0,'wrong bytes actually served');assert.equal(await version(),ver);
 assert.equal(await help().isVisible(),false);assert.equal(await p.evaluate(()=>caches.has('unify-static-v'+document.querySelector('meta[name=unify-build]').content)),true);
 // Old HTML and old lazy imports remain usable even while the server hosts the new release.
 await ctx.setOffline(true);await b.reload();await b.locator('.unify-launch-card').first().waitFor();assert.equal(await b.locator('meta[name=unify-build]').getAttribute('content'),ver);
 await ctx.setOffline(false);broken=false;assert.equal(await upd('installed'),'installed');await help().waitFor();
 await p.bringToFront();await apply();await waitHelp('Закройте другие вкладки');assert.equal(await version(),ver);await b.close();
 // Real in-memory party screens cannot be silently reloaded. Delaying or
 // dismissing does not cause a reload when a timer expires or a worker changes.
 for (const [open,start,back] of [['open-tod','tod-start-table','tod-back-setup'],['open-never','never-start','never-back-setup']]){
   await click(open);await click(start);await apply();await waitHelp('Сначала завершите');
   assert.equal(await version(),ver);await click(back);await click('back-unify');
 }
 // A real played turn with points. Do not inject a synthetic game into storage.
 await click('open-alias');await click('new-game');await click('setup-step','[data-step="2"]');await click('start-game');await click('start-turn');
 await p.locator('[data-action=correct]').waitFor();await p.waitForTimeout(330);await click('correct');
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.teams.some(t=>t.score>0));
 await apply();await waitHelp('Сначала завершите');assert.equal(await version(),ver);
 await click('pause-timer');await p.locator('[data-action=resume-timer]').waitFor();
 const old=await turn();
 // The latest scene mixer must have a real decoded recording (not a failed
 // audio MIME or mocked player), so this exercises the incumbent decoder
 // lifecycle during update. Historical predecessors may not play in-game.
 const activeAudio=()=>[...document.querySelectorAll('audio[data-menu-music]')].find(a=>!a.paused&&!a.error&&a.readyState>=2&&a.currentTime>.1&&a.volume>0)?.currentSrc;
 let recording;
 if(base===current){await p.waitForFunction(activeAudio);recording=await p.evaluate(activeAudio);}
 await p.evaluate(()=>{window.originalTxn=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(){throw new DOMException('synthetic','InvalidStateError')}});
 await apply();await waitHelp('Обновление отложено');assert.equal(await version(),ver);
 assert.equal(await p.locator('#app').evaluate(e=>e.inert),false);
 await p.evaluate(()=>{IDBDatabase.prototype.transaction=window.originalTxn});
 if(recording){
   // Refusal must release both decoders and softly recover the same recording,
   // not clear settings, leave the player muted or restart a different scene.
   await p.waitForFunction(src=>[...document.querySelectorAll('audio[data-menu-music]')].some(a=>a.currentSrc===src&&!a.paused&&!a.error&&a.readyState>=2&&a.volume>0),recording);
 }
 // Everything required for explicit update is in the two already verified builds.
 await ctx.setOffline(true);await apply();await p.waitForFunction(v=>document.querySelector('meta[name=unify-build]')?.content===v,next,{timeout:15000});
 await p.locator('[data-action=resume-timer]').waitFor();const restored=await turn();
 for(const k of ['gameId','phase','turn','activeTeam','word','teams','timer'])assert.deepEqual(restored[k],old[k],k);
 assert.equal(restored.timer.paused,true);assert.equal(await p.evaluate(()=>localStorage.getItem('unify-family-choice-v1')),'1');
 assert.equal(await p.evaluate(()=>navigator.serviceWorker.controller!==null),true);
 await click('resume-timer');await p.locator('[data-action=correct]').waitFor();
 assert.equal((await turn()).word.family,restored.word.family);
 const cold=await ctx.newPage();await cold.goto(url);await cold.waitForFunction(v=>document.querySelector('meta[name=unify-build]')?.content===v,next);
 await cold.locator('#app [data-action=resume-timer],#app .unify-launch-card,#app [data-action=sync-game]').first().waitFor();assert.deepEqual(errors,[]);
 console.log('PASS real Chromium '+ver+' → '+next+': corrupt SRI failed without eviction; old offline tab kept old build; another app window blocks activation; ToD/Never/live Alias not reloaded; failed IDB blocks update; explicit offline pause update retains game/score/word/team/timer/family; new tab opens latest offline.');
}finally{await browser?.close();server.closeAllConnections();server.close();}
