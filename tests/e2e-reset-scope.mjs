// Isolated origin and invented records only. Prove the two-step control's
// declared scope rather than testing only for a success message.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();let b;
try{
 b=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 const c=await b.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'});
 await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
 const p=await c.newPage();p.setDefaultTimeout(7500);const a=k=>p.locator('[data-action='+k+']:visible').first();
 const marker='TEST-reset-scope',teamName='Тестовая команда Лис';
 await p.goto(url);await p.waitForFunction(()=>navigator.serviceWorker.controller);
 // Enter an actual non-default Alias value through the normal controls. A UI
 // session is a real object, not an invalid marker that a routine save replaces.
 await a('open-alias').click();
 await Promise.race([a('new-game').waitFor(),a('company-skip').waitFor()]);
 if(await a('company-skip').isVisible())await a('company-skip').click();
 await a('new-game').click();
 await p.locator('.team-name:visible').first().fill(teamName);
 await p.locator('[data-action=setup-step][data-step="1"]:visible').click();
 await p.locator('[data-action=set-number-preset][data-field=target-score][data-value="75"]:visible').click();
 await a('back').click();await a('back-unify').click();await a('open-unify-settings').click();
 await p.locator('[data-section=more]:visible').click();
 const keys=['unify-company-v1','unify-custom-tod-v1','unify-never-custom-v1','unify-tod-seen-v1','unify-never-seen-v1','unify-danetki-v1','unify-online-cache-v1','unify-app-settings-v1','alias-theme'];
 await p.evaluate(async keys=>{
  const marker='TEST-reset-scope'; keys.forEach(k=>localStorage.setItem(k,JSON.stringify({marker})));localStorage.setItem('test-unrelated',marker);
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('svoyi-slova-v1');r.onsuccess=()=>ok(r.result);r.onerror=no});
  const tx=db.transaction(['meta','seen'],'readwrite');
  for(const key of ['game-v4','match-history-v1'])tx.objectStore('meta').put({marker},key);
  tx.objectStore('seen').put({family:marker});
  await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onerror=no;});db.close();
 },keys);
 const snapshot=()=>p.evaluate(async keys=>{
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('svoyi-slova-v1');r.onsuccess=()=>ok(r.result);r.onerror=no;});
  const tx=db.transaction(['seen','meta'],'readonly'),get=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=no;});
  const meta=tx.objectStore('meta');
  const [game,history,ui,seen]=await Promise.all([get(meta.get('game-v4')),get(meta.get('match-history-v1')),get(meta.get('ui-session-v4')),get(tx.objectStore('seen').getAll())]);db.close();
  const cached=await caches.match(new URL('./index.html',location.href));
  // savedAt is the sole volatile write timestamp. All actual draft fields,
  // view, gameRev, any other fields and the presence of the row are compared.
  const {savedAt,...session}=ui||{};
  return {owned:Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),game:game??null,history:history??null,
    ui:ui?session:null,savedAt:savedAt??0,seen,unrelated:localStorage.getItem('test-unrelated'),offlineKit:cached?.ok??false};
 },keys);
 async function afterSave(after,predicate){
  const limit=Date.now()+6500;
  while(Date.now()<limit){
    const s=await snapshot();
    if(s.savedAt>after&&predicate(s))return s;
    await p.waitForTimeout(70);
  }
  throw Error('A confirmed ordinary UI-session write did not arrive');
 }
 const {savedAt:beforeTime,...before}=await afterSave(0,s=>s.ui?.view==='unify'&&s.ui.draft?.teams.some(t=>t.name===teamName)&&s.ui.draft.targetScore===75);
 assert.ok(Object.values(before.owned).every(v=>v===JSON.stringify({marker})));
 assert.deepEqual(before.game,{marker});assert.deepEqual(before.history,{marker});assert.deepEqual(before.seen,[{family:marker}]);assert.equal(before.offlineKit,true);
 await a('ask-reset-app-data').click();await a('cancel-reset-app-data').waitFor();
 assert.equal(await a('cancel-reset-app-data').evaluate(e=>e===document.activeElement),true);
 // Deliberately observe AFTER the real debounced save, so the former 3→2
 // marker-count race cannot pass by chance or hide a real deletion.
 const {savedAt:askTime,...asked}=await afterSave(beforeTime,s=>!!s.ui);
 assert.deepEqual(asked,before,'Asking preserves both exact synthetic records and the entire real saved draft');
 await a('cancel-reset-app-data').click();
 const {savedAt:cancelTime,...cancelled}=await afterSave(askTime,s=>!!s.ui);
 assert.deepEqual(cancelled,before,'Cancel keeps original data and real session');
 await a('ask-reset-app-data').click();await a('confirm-reset-app-data').click();await p.locator('#unify-settings-dialog[open]').waitFor({state:'hidden'});
 // A successful reset may persist a new clean default UI session. Verify
 // that it is genuinely new and the former custom draft and all records are
 // gone; do not confuse the new default checkpoint with retained old data.
 const reset=await afterSave(cancelTime,s=>s.ui?.view==='unify'&&Array.isArray(s.ui.draft?.teams)&&s.ui.draft.teams.every(t=>t.name!==teamName));
 assert.ok(Object.values(reset.owned).every(v=>!v?.includes(marker)));
 assert.equal(reset.game,null);assert.equal(reset.history,null);assert.deepEqual(reset.seen,[]);
 assert.equal(reset.ui.gameRev,0);assert.equal(reset.ui.draft.targetScore,30);assert.notDeepEqual(reset.ui.draft,before.ui.draft);assert.ok(!JSON.stringify(reset.ui).includes(teamName));
 assert.equal(reset.unrelated,marker);assert.equal(reset.offlineKit,true);
 await c.setOffline(true);await p.reload();await a('open-danetki').click();await p.locator('#dan-case-title').waitFor();
 await c.close();console.log('PASS full reset: real nondefault Alias draft preserved exactly after the observed ordinary ask/cancel session writes; nine local fields, game/history/seen and unrelated state retained until confirm; confirm writes clean default session with old data cleared; offline kit playable.');
}finally{await b?.close();server.closeAllConnections();server.close();}
