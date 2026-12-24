// One real old bundle and one real modern bundle. Build the public base commit
// 093b54a9 in a separate directory; no live deployment or external requests.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {findChromeExecutable} from './e2e-smoke.mjs';

const prev=process.env.UNIFY_LEGACY_PWA_DIST;
if(!prev) throw Error('Set UNIFY_LEGACY_PWA_DIST to a locally built v62 (093b54a9) dist/');
const old=path.resolve(prev),current=path.resolve('dist');
const oldHtml=await fs.readFile(path.join(old,'index.html'),'utf8');
assert.match(oldHtml,/entry\.js\?v=62/);
const version=(await fs.readFile(path.join(current,'index.html'),'utf8')).match(/name="unify-build" content="(\d+)"/)[1];
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'};
let active=old,browser;const errors=[];
// Playwright waitForFunction invokes an async predicate without awaiting its
// boolean before deciding whether to stop polling. A Promise resolving false
// can therefore satisfy the wait. Explicitly await the actual browser result.
async function waitForTrue(page, predicate, arg, {timeout=12000}={}) {
  const deadline=performance.now()+timeout;
  let timer;
  try {
    await Promise.race([
      (async()=>{
        while(performance.now()<deadline) {
          if(await page.evaluate(predicate,arg)===true)return;
          await new Promise(resolve=>setTimeout(resolve,70));
        }
        throw Error('Timed out waiting for confirmed service worker lifecycle');
      })(),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timed out waiting for confirmed service worker lifecycle')),timeout);})
    ]);
  } finally {clearTimeout(timer);}
}
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/observe'){res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'}).end('<title>Local test observer</title>');return;}
  if(!u.pathname.startsWith('/alias/')){res.writeHead(404).end();return;}
  const f=path.resolve(active,u.pathname.slice('/alias/'.length)||'index.html');
  if(!f.startsWith(active+path.sep)){res.writeHead(404).end();return;}
  try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});res.end(b);}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,url=origin+'/alias/';
try{
  browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  const ctx=await browser.newContext({locale:'ru-RU',reducedMotion:'reduce'});ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await ctx.addInitScript(()=>{if(location.protocol!=='http:'||!location.pathname.startsWith('/alias/'))return;if(localStorage.getItem('unify-company-v1'))return;localStorage.setItem('unify-app-settings-v1','{"offlineOnly":true,"hideAdult":true}');localStorage.setItem('unify-company-v1','[{"name":"Аня"},{"name":"Лёня"}]');});
  const p=await ctx.newPage();await p.goto(url);await p.locator('.unify-launch-card').first().waitFor();
  await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('?v=62'));
  const click=(a,s='')=>p.locator('[data-action="'+a+'"]'+s+':visible').first().click();
  await click('open-alias');await click('new-game');await click('setup-step','[data-step="2"]');await click('start-game');await click('start-turn');
  await p.locator('[data-action=correct]').waitFor();await p.waitForTimeout(330);await click('correct');
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.teams.some(t=>t.score>0));
  const baselineNav=await p.evaluate(()=>performance.timeOrigin);active=current;
  await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
  await waitForTrue(p,async()=>{const waiting=(await navigator.serviceWorker.getRegistration())?.waiting;return waiting?.state==='installed';});
  assert.equal(await p.evaluate(()=>performance.timeOrigin),baselineNav);assert.equal(await p.locator('#update-notice').count(),0);
  assert.equal(await p.locator('[data-action=correct]').isVisible(),true);
  // A v62 tab cannot offer a new v68 update UI. Pause using the old app and
  // wait for its own durable write before closing the original client.
  await click('pause-timer');await p.locator('[data-action=resume-timer]').waitFor();
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game.timer?.paused);
  const oldGame=await p.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game);
  // The old HTML cannot voluntarily activate the new worker. Observe the
  // *actual* lifecycle before reopening; rapidly closing/reopening may keep
  // a client on v62 and must never be sold as a successful upgrade.
  const observer=await ctx.newPage();await observer.goto(origin+'/observe');await p.close();await ctx.setOffline(true);
  await waitForTrue(observer,async({url,version})=>{
    const reg=await navigator.serviceWorker.getRegistration(url),a=reg?.active;
    if(!a||a.state!=='activated'||reg.waiting)return false;
    const ch=new MessageChannel();const reply=await new Promise(r=>{const t=setTimeout(()=>{ch.port1.close();r(null);},450);ch.port1.onmessage=e=>{clearTimeout(t);ch.port1.close();r(e.data)};a.postMessage({type:'OFFLINE_STATUS'},[ch.port2]);});
    return reply?.ready===true&&reply?.version===version;
  },{url,version},{timeout:12000});
  const cold=await ctx.newPage();const nav=await cold.goto(url,{waitUntil: "domcontentloaded"});assert.equal(nav.fromServiceWorker(),true,"cold document must come from the activated worker");const actual=await cold.evaluate(async()=>({meta:document.querySelector('meta[name=unify-build]')?.content,entry:document.querySelector('script[type=module]')?.src,controller:navigator.serviceWorker.controller?.scriptURL,caches:await caches.keys()}));
  assert.equal(actual.meta,version,JSON.stringify({actual,fromSw:nav.fromServiceWorker()}));
  await cold.locator('[data-action=resume-timer]').waitFor();const next=await cold.evaluate(()=>JSON.parse(localStorage.getItem('alias-session-v4')).game);
  assert.ok(oldGame.gameId);assert.equal(next.gameId,oldGame.gameId);assert.equal(next.phase,oldGame.phase);assert.equal(next.word.family,oldGame.word.family);
  assert.equal(next.activeTeam,oldGame.activeTeam);assert.deepEqual(next.teams.map(t=>t.score),oldGame.teams.map(t=>t.score));
  assert.equal(next.timer.paused,true);assert.equal(await cold.evaluate(()=>localStorage.getItem('unify-family-legacy-on-v1')),'1');
  cold.setDefaultTimeout(7500);
  for(let n=0;n<3&&!await cold.locator('.unify-launch-card').first().isVisible();n++){
    const toHub=cold.getByRole('button',{name:'К играм: вернуться в главное меню'});
    if(await toHub.isVisible())await toHub.click();
    else await cold.locator('[data-action=back]:visible').first().click();
  }
  await cold.locator('[data-action=open-unify-settings]:visible').first().click();
  const gameTile=cold.locator('[data-section=game]');if(await gameTile.isVisible())await gameTile.click();
  assert.equal(await cold.locator('[data-setting=hideAdult]').getAttribute('aria-pressed'),'true');
  await cold.locator('#unify-settings-dialog [data-action=close-dialog]').click();
  await cold.waitForFunction(()=>document.querySelector('.install-hint p')?.textContent.includes('без интернета')||document.querySelector('#install-dialog .field-note')?.textContent.includes('уже сохранены'),null,{timeout:3500});
  assert.deepEqual(errors,[]);console.log('PASS real release v62 → '+version+': active turn never force-reloaded; legacy tab had no retroactive banner; after deliberate pause/close, cold offline client retained game, team, points, word, pause and family choice.');
}finally{await browser?.close();server.closeAllConnections();server.close();}
