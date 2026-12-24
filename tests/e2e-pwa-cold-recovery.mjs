// Corrupt a complete, *waiting* cache, close all scoped tabs, then open offline.
// Optional UNIFY_PREDECESSOR_DIST runs the same exercise with actual old bytes.
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';import {findChromeExecutable} from './e2e-smoke.mjs';
async function kit(folder){const sw=await fs.readFile(path.join(folder,'sw.js'),'utf8'),ver=sw.match(/const CACHE = 'unify-static-v(\d+)'/)[1];
 const data=new Map(),files=[...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 for(const rel of files){const f=rel==='./'?'index.html':rel.slice(2).split('?')[0];data.set(f,await fs.readFile(path.join(folder,f)));}
 data.set('sw.js',Buffer.from(sw));return {ver,data,files};}
function advance(bundle){const {ver,data,files}=bundle,n=String(Number(ver)+1),next=new Map(),hashes={};
 const change=s=>s.replaceAll('?v='+ver,'?v='+n).replace('unify-static-v'+ver,'unify-static-v'+n).replace('name="unify-build" content="'+ver+'"','name="unify-build" content="'+n+'"');
 for(const [f,b] of data)next.set(f,/\.(html|js|css|webmanifest)$/.test(f)?Buffer.from(change(b.toString())):b);
 for(const rel of files){const name=rel==='./'?'index.html':rel.slice(2).split('?')[0];hashes[change(rel)]='sha256-'+createHash('sha256').update(next.get(name)).digest('base64');}
 next.set('sw.js',Buffer.from(next.get('sw.js').toString().replace(/^const INTEGRITY = .*; \/\/ generated/m,'const INTEGRITY = '+JSON.stringify(hashes)+'; // generated')));return {ver:n,data:next};}
const base=await kit(process.env.UNIFY_PREDECESSOR_DIST||'dist'),next=process.env.UNIFY_PREDECESSOR_DIST?await kit('dist'):advance(base);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'};
let available=base,net=true,browser;const errors=[];
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');
 if(!net){res.writeHead(503).end('offline fixture');return;}
 if(u.pathname==='/observe'){res.writeHead(200,{'Content-Type':'text/html'}).end('<title>QA only</title>');return;}
 if(!u.pathname.startsWith('/alias/')){res.writeHead(404).end();return;}
 const name=u.pathname.slice(7)||'index.html',bytes=available.data.get(name);
 res.writeHead(bytes?200:404,{'Content-Type':mime[path.extname(name)]||'text/plain','Cache-Control':'no-store','X-Local-Build':available.ver});res.end(bytes??'not found');});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,url=origin+'/alias/';
const legacy=base.ver==='62';
const shown=p=>p.evaluate(()=>document.querySelector('meta[name=unify-build]')?.content||new URL(document.querySelector('script[src*="entry.js"]').src).searchParams.get('v'));
// The legacy page has no update notice. Positively identify the installed
// candidate and its complete bytes, not just a transient .waiting reference.
async function waiting(p){
  let seen=null;
  for(let n=0;n<100;n++){
    seen=await p.evaluate(async()=>{
      const worker=(await navigator.serviceWorker.getRegistration())?.waiting;
      if(!worker||worker.state!=='installed')return null;
      const ch=new MessageChannel();
      return await new Promise(resolve=>{const t=setTimeout(()=>{ch.port1.close();resolve(null);},1000);
        ch.port1.onmessage=e=>{clearTimeout(t);ch.port1.close();resolve(e.data);};
        worker.postMessage({type:'OFFLINE_STATUS'},[ch.port2]);});
    });
    if(seen?.version===next.ver&&seen.ready===true)return;
    await new Promise(r=>setTimeout(r,70));
  }
  throw Error('Complete waiting build '+next.ver+' not proved: '+JSON.stringify(seen));
}
const ask=async({url,type='OFFLINE_STATUS'})=>{const r=await navigator.serviceWorker.getRegistration(url);if(!r?.active||r.waiting)return null;
 const c=new MessageChannel();return await new Promise(resolve=>{const t=setTimeout(()=>{c.port1.close();resolve(null)},500);
 c.port1.onmessage=e=>{clearTimeout(t);c.port1.close();resolve(e.data)};r.active.postMessage({type},[c.port2]);});};
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for(const file of ['entry.js','index.html']){
  available=base;net=true;const c=await browser.newContext({locale:'ru-RU',reducedMotion:'reduce'});c.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await c.addInitScript(legacy=>{if(location.protocol!=='http:'||!location.pathname.startsWith('/alias/'))return;if(localStorage.getItem('unify-company-v1'))return;localStorage.setItem('unify-app-settings-v1','{"offlineOnly":true,"hideAdult":true}');localStorage.setItem('unify-company-v1','[{"name":"Игрок А"},{"name":"Игрок Б"}]');if(!legacy){localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-family-choice-v1','1');} },legacy);
  const obs=await c.newPage();await obs.goto(origin+'/observe');const p=await c.newPage();p.setDefaultTimeout(10500);
  await p.goto(url);await p.locator('.unify-launch-card').first().waitFor();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const click=(a,s='')=>p.locator('[data-action="'+a+'"]'+s+':visible').first().click();
  await click('open-alias');await click('new-game');await click('setup-step','[data-step="2"]');await click('start-game');await click('start-turn');
  await p.locator('[data-action=correct]').waitFor();await p.waitForTimeout(330);await click('correct');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.teams.some(t=>t.score>0));
  await click('pause-timer');await p.locator('[data-action=resume-timer]').waitFor();
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.timer?.paused);
  const old=await p.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game);assert.ok(old.gameId);
  available=next;await p.evaluate(async()=>{await(await navigator.serviceWorker.getRegistration()).update();});await waiting(p);if(!legacy)await p.locator('#update-notice').waitFor();
  const key=url+file+(file==='entry.js'?'?v='+next.ver:'');
  const cut=await obs.evaluate(async({key,v})=>{const cache=await caches.open('unify-static-v'+v),deleted=await cache.delete(key);return {deleted,key,names:await caches.keys(),entries:deleted?[]:(await cache.keys()).map(x=>x.url)};},{key,v:next.ver});assert.ok(cut.deleted,JSON.stringify(cut));
  if(legacy){assert.equal(await p.locator('#update-notice').count(),0);}
  else{await p.locator('[data-update-apply]').click();await p.waitForFunction(()=>document.querySelector('#update-notice')?.textContent.includes('отложено'));}
  assert.equal(await shown(p),base.ver);
  net=false;await p.close();await c.setOffline(true);
  let status;for(let t=0;t<45;t++){status=await obs.evaluate(ask,{url});if(status?.fallback?.version===base.ver)break;await new Promise(r=>setTimeout(r,80));}
  assert.equal(status?.ready,false);assert.equal(status?.version,next.ver);assert.equal(status?.fallback?.ready,true);assert.equal(status?.fallback?.version,base.ver);
  const cold=await c.newPage();cold.setDefaultTimeout(10500);const nav=await cold.goto(url);assert.equal(nav.fromServiceWorker(),true);assert.equal(nav.headers()['x-local-build'],base.ver);
  await cold.locator('[data-action=resume-timer]').waitFor();assert.equal(await shown(cold),base.ver);
  const snapshot=()=>cold.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game);
  const verify=async()=>{const got=await snapshot();for(const k of ['gameId','phase','turn','activeTeam','word','teams','timer'])assert.deepEqual(got[k],old[k],k);if(legacy){
    assert.equal(await cold.evaluate(()=>JSON.parse(localStorage.getItem('unify-app-settings-v1')).hideAdult),true,'original family policy preserved');
    if(await shown(cold)===next.ver)assert.equal(await cold.evaluate(()=>localStorage.getItem('unify-family-legacy-on-v1')),'1','legacy family choice actually migrated');
  }else assert.equal(await cold.evaluate(()=>localStorage.getItem('unify-family-choice-v1')),'1');};await verify();
  const resources=await cold.evaluate(()=>performance.getEntriesByType('resource').map(e=>new URL(e.name)).filter(u=>u.pathname.startsWith('/alias/')&&u.searchParams.has('v')&&!u.pathname.endsWith('/sw.js')).map(u=>'./'+u.href.slice(new URL('./',location.href).href.length)));
  assert.ok(resources.includes('./entry.js?v='+base.ver),'real entry loaded: '+resources);
  for(const r of resources)assert.ok(base.files.includes(r),'out of pinned graph '+r);
  if(legacy){
    for(const f of ['./appearance.js?v=30','./history.js?v=41','./play-modes.js?v=43']){
      assert.ok(resources.includes(f),'legacy module executed: '+f);
      assert.equal(await cold.evaluate(f=>fetch(f).then(r=>r.headers.get('x-local-build')),f),base.ver);
    }
    for(const wrong of ['appearance.js?v='+next.ver,'appearance.js?v=30&not-in-release=1']){
      const blocked=await cold.evaluate(async url=>{try{return !(await fetch(url)).ok;}catch{return true;}},wrong);
      assert.ok(blocked,'URL not in this release must not be served: '+wrong);
    }
  }
  assert.equal(await cold.evaluate(()=>fetch('word-data-notice.txt').then(r=>r.headers.get('x-local-build'))),base.ver);
  // Repair the SAME immutable bytes via a verified fetch from the local deployment;
  // the observer lies outside /alias/ and cannot return a stale worker-cached asset.
  net=true;await c.setOffline(false);
  const integrity='sha256-'+createHash('sha256').update(next.data.get(file)).digest('base64');
  await obs.evaluate(async({key,v,integrity})=>{const r=await fetch(key,{cache:'no-store',integrity});if(!r.ok||r.headers.get('x-local-build')!==v)throw Error('wrong build');await(await caches.open('unify-static-v'+v)).put(key,r);},{key,v:next.ver,integrity});
  assert.equal((await obs.evaluate(ask,{url})).ready,true);
  assert.equal(await cold.evaluate(()=>fetch('word-data-notice.txt').then(r=>r.headers.get('x-local-build'))),base.ver,'an old open document retains even its unversioned assets after repair');
  if(legacy){
    assert.equal(await cold.locator('#update-notice').count(),0,'no retroactive control on legacy HTML');
    assert.equal(await shown(cold),base.ver);await verify();
    await c.setOffline(true);net=false;await cold.reload(); // deliberate user reload on a saved, paused legacy game
  }else{
    await cold.bringToFront();await cold.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await cold.locator('#update-notice').waitFor();
    await c.setOffline(true);net=false;await cold.locator('[data-update-apply]').click();
  }
  await cold.waitForFunction(v=>document.querySelector('meta[name=unify-build]')?.content===v,next.ver);
  await cold.locator('[data-action=resume-timer]').waitFor();await verify();assert.equal(await cold.evaluate(()=>fetch('word-data-notice.txt').then(r=>r.headers.get('x-local-build'))),next.ver);
  console.log('PASS '+base.ver+' → damaged '+next.ver+' '+file+': cold offline restored one complete '+base.ver+' kit and real paused game; checked repair + deliberate '+(legacy?'manual legacy reload':'update approval')+' advanced to '+next.ver+' with same state.');await c.close();
 }
 // Fresh profile has no saved game: confirm the actual hub is usable. If
 // BOTH cached kits are incomplete, no patchwork UI is allowed, even if their
 // combined inventory contains every requested file.
 available=base;net=true;
 const empty=await browser.newContext({locale:'ru-RU',reducedMotion:'reduce'}),owner=await empty.newPage(),observer=await empty.newPage();
 await empty.addInitScript(()=>{if(location.protocol==='http:'&&location.pathname.startsWith('/alias/')){localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-app-settings-v1','{"offlineOnly":true,"hideAdult":true}');}});
 await observer.goto(origin+'/observe');await owner.goto(url);await owner.locator('.unify-launch-card').first().waitFor();
 await owner.waitForFunction(()=>!!navigator.serviceWorker.controller);
 available=next;await owner.evaluate(async()=>{await(await navigator.serviceWorker.getRegistration()).update();});
 await waiting(owner);if(!legacy)await owner.locator('#update-notice').waitFor();
 await observer.evaluate(async({url,v})=>(await caches.open('unify-static-v'+v)).delete(url+'index.html'),{url,v:next.ver});
 net=false;await owner.close();await empty.setOffline(true);
 let marker;for(let t=0;t<45;t++){marker=await observer.evaluate(ask,{url});if(marker?.fallback?.version===base.ver)break;await new Promise(r=>setTimeout(r,80));}
 assert.equal(marker?.fallback?.version,base.ver);
 const hub=await empty.newPage();await hub.goto(url);await hub.locator('.unify-launch-card').first().waitFor();assert.equal(await shown(hub),base.ver);
 await hub.locator('[data-action=open-alias]').click();await hub.locator('#company-dialog[open],[data-action=new-game]').first().waitFor();
 // The old package now lacks a different required asset while new lacks HTML.
 await observer.evaluate(async({url,v})=>(await caches.open('unify-static-v'+v)).delete(url+'entry.js?v='+v),{url,v:base.ver});
 await hub.close();const noKit=await empty.newPage(),bad=await noKit.goto(url);assert.equal(bad.status(),503);
 assert.ok((await noKit.locator('h1').innerText()).includes('офлайн'));assert.equal(await noKit.locator('script').count(),0);
 await empty.close();console.log('PASS cold hub opens and can enter a game; two individually broken kits never combine into an apparently ready UI.');
 assert.deepEqual(errors,[]);
}finally{await browser?.close();server.closeAllConnections();server.close();}
