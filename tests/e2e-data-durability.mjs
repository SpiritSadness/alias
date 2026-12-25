// Synthetic local browser profiles only. No account, external requests or service worker.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();let browser;const remote=[],errors=[];
try{
 browser=await chromium.launch({chromiumSandbox:true,executablePath:findChromeExecutable(),args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 async function context(){
  const c=await browser.newContext({viewport:{width:393,height:873},locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  await c.route('**/*',r=>{if(new URL(r.request().url()).origin===new URL(url).origin)return r.continue();remote.push(r.request().url());return r.abort()});
  await c.addInitScript(()=>{
   Object.defineProperty(window,'BroadcastChannel',{value:undefined});
   if(!localStorage.getItem('unify-company-v1'))localStorage.setItem('unify-company-v1','[{"name":"Sample A"},{"name":"Sample B"}]');
   localStorage.setItem('unify-offline-choice-v1','1');
   const set=Storage.prototype.setItem,get=Storage.prototype.getItem;
   Storage.prototype.setItem=function(k,v){
    if(k===window.fault?.key){
     if(window.fault.kind==='throw')throw new DOMException('Synthetic quota','QuotaExceededError');
     if(window.fault.kind==='silent')return;
     if(window.fault.kind==='lost')window.fault.wrote=true;
    }
    return set.call(this,k,v);
   };
   Storage.prototype.getItem=function(k){if(k===window.fault?.key&&window.fault.wrote)throw new DOMException('Synthetic unreadable acknowledgment','SecurityError');return get.call(this,k)};
  });
  return c;
 }
 async function page(ctx,app=true){const p=await ctx.newPage();p.setDefaultTimeout(7500);p.on('pageerror',err=>errors.push(String(err)));
  await p.goto(app?url:url+'word-data-notice.txt');if(app)await p.locator('.unify-launch-card').first().waitFor();return p;}
 const click=(p,a)=>p.locator('[data-action="'+a+'"]:visible').first().click();
 const seed=async p=>p.evaluate(async()=>{
  const {createInitialDraft,createNewGame}=await import('./src/engine/game-state.js?v=62');
  const db=await import('./storage.js?v=66'),draft=createInitialDraft();draft.teams[0].name='Seed Team';draft.teams[0].players=['Keep Alpha','Keep Beta'];
  const g=createNewGame({draft,observedRevision:(await db.getGameRecord()).revision,uuid:()=>'stored-synthetic'});g.teams[0].score=9;
  const saved=await db.saveGame(g,{replace:true});
  await db.saveSession({view:'unify',draft,gameRev:saved._rev,savedAt:Date.now()});localStorage.removeItem('alias-session-v4');return saved;
 });
 const record=p=>p.evaluate(async()=>(await import('./storage.js?v=66')).getGameRecord());
 const keyFor=g=>g==='tod'?'unify-custom-tod-v1':'unify-never-custom-v1';
 const c=await context(),b=await page(c,false);await seed(b);const a=await page(c);
 await click(a,'open-alias');await click(a,'ask-discard-game');
 const updated=await b.evaluate(async()=>{const db=await import('./storage.js?v=66'),g=(await db.getGameRecord()).game;g.teams[0].score=14;return db.saveGame(g)});
 await click(a,'confirm-discard-game');await a.locator('[data-action=sync-game]').waitFor();let rec=await record(b);
 assert.equal(rec.revision,updated._rev);assert.equal(rec.game.gameId,updated.gameId);assert.equal(rec.game.teams[0].score,14);
 await click(a,'sync-game');await a.locator('#app').getByText('Seed Team',{exact:false}).first().waitFor({state:'attached'});
 await a.reload();await a.locator('[data-action=open-alias],[data-action=back]').first().waitFor({state:'attached'});
 // Independent atomic overlap, same current revision but wrong ID, legacy-row fallback, checkpoint-only edge.
 const details=await b.evaluate(async()=>{
  const db=await import('./storage.js?v=66');let r=await db.getGameRecord(),g=r.game;
  const inspect=async x=>{try{await x;return 'ok'}catch(e){return e.code}};
  const wrong=await inspect(db.removeGame({gameId:'another',revision:r.revision},{history:'clear',families:['must-not-mark']}));
  r=await db.getGameRecord();const newer=structuredClone(r.game);newer.teams[0].score=18;
  const race=await Promise.all([inspect(db.saveGame(newer)),inspect(db.removeGame({revision:r.revision,gameId:g.gameId}))]);
  r=await db.getGameRecord();const outcome=await db.removeGame({gameId:r.game.gameId,revision:r.revision},{families:['marked-synthetic']});
  const after=await db.getGameRecord(),seen=await db.getSeen();
  const idb=await new Promise((ok,no)=>{const j=indexedDB.open('svoyi-slova-v1',1);j.onsuccess=()=>ok(j.result);j.onerror=()=>no(j.error)});
  const put=async(fn)=>new Promise((ok,no)=>{const t=idb.transaction('meta','readwrite');fn(t.objectStore('meta'));t.oncomplete=ok;t.onerror=()=>no(t.error)});
  const legacy=structuredClone(g);delete legacy.gameId;legacy._rev=77;
  await put(s=>{s.delete('game-revision-v4');s.put(legacy,'game')});
  const restored=await db.getGameRecord(),tomb=await db.removeGame({gameId:restored.game.gameId,revision:restored.revision});
  const invalid=await inspect(db.removeGame({gameId:'from-backup',revision:tomb.revision}));
  const backup=await db.removeGame({gameId:'from-backup',revision:tomb.revision,checkpointOnly:true});
  idb.close();
  return {wrong,race,after,seen:[...seen],legacyRev:restored.revision,tomb:tomb.revision,invalid,backup:backup.revision,normal:outcome.revision};
 });
 assert.equal(details.wrong,'STALE_GAME');assert.deepEqual(details.race,['ok','STALE_GAME']);assert.equal(details.after.game,null);
 assert.equal(details.normal,details.after.revision);assert.ok(details.seen.includes('marked-synthetic'));assert.ok(!details.seen.includes('must-not-mark'));
 assert.deepEqual([details.legacyRev,details.tomb,details.invalid,details.backup],[77,78,'STALE_GAME',79]);
 // Use the ordinary product dialog for a successful deletion as well.
 await a.close();await seed(b);const x=await page(c);await click(x,'open-alias');await click(x,'ask-discard-game');await click(x,'confirm-discard-game');
 await x.getByText('Незавершённая партия удалена').first().waitFor();assert.equal((await record(b)).game,null);await x.close();
 // A genuinely backup-only game at the current revision can still be explicitly discarded.
 const checkpoint=await b.evaluate(async sample=>{
   const db=await import('./storage.js?v=66'),r=await db.getGameRecord();
   const g={...sample,gameId:'checkpoint-only',_rev:r.revision,updatedAt:Date.now()};
   localStorage.setItem('alias-session-v4',JSON.stringify({version:4,savedAt:Date.now()+1000,view:'home',draft:null,game:g}));
   return r.revision;
 },updated);
 const recovered=await page(c);await click(recovered,'open-alias');await click(recovered,'ask-discard-game');
 assert.equal((await record(b)).game,null,'fixture must really be checkpoint-only, not a resaved DB game');
 await click(recovered,'confirm-discard-game');await recovered.getByText('Незавершённая партия удалена').waitFor();
 assert.equal((await record(b)).revision,checkpoint+1);
 await c.close();
 console.log('PASS F5 Chromium: no BroadcastChannel, A confirmed after B changed score; conflict preserved the newer game; wrong ID and concurrent write protected, normal/legacy/backup deletions handled.');

 for(const game of ['never','tod']){
  const ctx=await context(),p=await page(ctx),key=keyFor(game),other=await page(ctx,false);
  const rows=()=>other.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),key);
  await click(p,'open-'+game);await click(p,game+'-open-custom');
  const input=p.getByRole('textbox',{name:game==='tod'?'Текст своего вопроса или задания':'Текст своей карточки',exact:true});
  await input.fill('Confirmed existing');await p.getByRole('button',{name:'Добавить карточку',exact:true}).click();
  await p.getByText('Своя карточка добавлена').first().waitFor();assert.equal((await rows()).length,1);
  for(const kind of ['throw','silent','lost']){
   const text='Retry '+game+' '+kind;
   await input.fill(text);await p.evaluate(f=>window.fault=f,{key,kind});await click(p,game+'-add-custom');
   await p.getByText(/^Не удалось подтвердить сохранение/).first().waitFor();assert.equal(await input.inputValue(),text);
   assert.equal((await rows()).some(c=>c.text==='Confirmed existing'),true);
   if(kind!=='lost')assert.equal((await rows()).some(c=>c.text===text),false);
   await p.evaluate(()=>window.fault=null);await click(p,game+'-add-custom');
   await p.getByText('Своя карточка добавлена').first().waitFor();assert.equal((await rows()).filter(c=>c.text===text).length,1);
  }
  const exportCode=await p.evaluate(async game=>(await import('./src/services/deck-share.js?v=87')).encodeCustomDeck({game,cards:[game==='tod'?{text:'Imported sentinel',heat:'party',kind:'truth'}:{text:'Imported sentinel',vibe:'company'}]}),game);
  await click(p,game+'-toggle-import');const field=p.getByRole('textbox',{name:'Код колоды для импорта',exact:true});await field.fill(exportCode);
  await p.evaluate(f=>window.fault=f,{key,kind:'silent'});await click(p,game+'-import-custom');await p.getByText(/^Не удалось подтвердить сохранение/).first().waitFor();
  assert.equal(await field.inputValue(),exportCode);assert.equal((await rows()).some(c=>c.text==='Imported sentinel'),false);
  await p.evaluate(()=>window.fault=null);await click(p,game+'-import-custom');await p.getByText(/Добавлено карточек:/).first().waitFor();
  await p.evaluate(f=>window.fault=f,{key,kind:'throw'});await click(p,game+'-del-custom');await p.getByText(/^Удаление не подтверждено/).first().waitFor();
  const n=(await rows()).length;await p.evaluate(()=>window.fault=null);await click(p,game+'-del-custom');await other.waitForFunction(([k,n])=>JSON.parse(localStorage.getItem(k)).length===n-1,[key,n]);
  const peer=await page(ctx);await click(peer,'open-'+game);await click(peer,game+'-open-custom');
  await Promise.all([[p,'Written by A'],[peer,'Written by B']].map(async([tab,text])=>{
    await tab.locator('#'+game+'-custom-input').fill(text);await click(tab,game+'-add-custom');await tab.getByText('Своя карточка добавлена').first().waitFor();
  }));
  const both=await rows();assert.ok(['Written by A','Written by B'].every(text=>both.some(c=>c.text===text)));
  await ctx.close();console.log('PASS F6 Chromium '+game+': quota, silent ignore, lost readback, typed text, one confirmed add on retry. Import and remove keep prior data on failure.');
 }

 const c7=await context(),side=await page(c7,false),valid=await seed(side);
 await side.evaluate(async()=>{
  const db=await import('./storage.js?v=66'),g=await db.getGameRecord();
  const draft={teams:[null,null],participants:[{id:'p1',name:'Keep one'},null,{id:'p3',name:'Keep three'}],roundSeconds:91,previousSettings:{teams:[null,null],participants:[null,null,null]}};
  await db.saveSession({view:'unify',draft,gameRev:g.revision,savedAt:Date.now()});localStorage.removeItem('alias-session-v4');
 });
 for(let i=0;i<2;i++){
  const p=await page(c7);assert.equal(await p.getByText('Не удалось открыть память игры').count(),0);
  // Playwright's browser predicate is synchronous; poll actual finished IDB reads,
  // not a truthy Promise, through the application's normal debounced UI save.
  let d;
  for(let tries=0;tries<70;tries++){
    d=await side.evaluate(async()=>(await (await import('./storage.js?v=66')).getSession())?.draft);
    if(d?.teams?.[0]?.name==='Seed Team')break;
    await new Promise(resolve=>setTimeout(resolve,35));
  }
  assert.deepEqual(d.teams[0].players,['Keep Alpha','Keep Beta']);assert.equal(d.participants[0].name,'Keep one');assert.equal(d.participants[2].name,'Keep three');assert.equal(d.roundSeconds,91);
  const r=await record(side);assert.equal(r.game.gameId,valid.gameId);assert.equal(r.game.teams[0].score,9);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('unify-company-v1')).map(v=>v.name)),['Sample A','Sample B']);
  await p.close();
 }
 const diag=await side.evaluate(()=>JSON.parse(localStorage.getItem('alias-diagnostics-v1')||'[]').filter(x=>x.kind==='draft-recovered'));
 assert.ok(diag.length>=1);assert.ok(diag.every(x=>x.code==='INVALID_DRAFT_SHAPE'&&!x.message.includes('Keep')));
 const denied=await c7.newPage();await denied.addInitScript(()=>{IDBFactory.prototype.open=function(){throw new DOMException('Synthetic denial','SecurityError')}});
 await denied.goto(url);await denied.getByText('Не удалось открыть память игры').waitFor();
 assert.equal(await denied.locator('.unify-launch-card').count(),0);assert.equal((await record(side)).game.gameId,valid.gameId);
 await c7.close();assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
 console.log('PASS F7 Chromium: two real launches with malformed IDB draft repaired only bad fields, retained names/score/settings; genuine DB denial remains a storage error, not empty success.');
}finally{await browser?.close();server.close();}
