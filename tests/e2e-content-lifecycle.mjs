// Real served UI in an isolated browser. Only the Worker boundary is replaced;
// its transport intentionally ignores AbortSignal, so the response guard is tested.
import {chromium} from 'playwright-core';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';

const {server,url}=await startDistServer(); let browser;
const errors=[],unexpectedNetwork=[];
const key='unify-online-cache-v1';
try {
  browser=await chromium.launch({chromiumSandbox:true,executablePath:findChromeExecutable(),args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  const ctx=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>{
    const u=new URL(r.request().url());if(u.origin===new URL(url).origin)return r.continue();
    unexpectedNetwork.push(u.origin);return r.abort();
  });
  await ctx.addInitScript(()=>{
    const realFetch=window.fetch.bind(window), jobs=[];
    window.syntheticRequests=jobs;
    window.fetch=(input,init)=>{
      const u=new URL(typeof input==='string'?input:input.url,location.href);
      if(u.origin===location.origin || u.protocol!=='https:' || !/^\/v1\/(ping|cards)$/.test(u.pathname) || init?.method!=='POST')return realFetch(input,init);
      const action=u.pathname.split('/').pop();
      return new Promise((resolve,reject)=>{
        const job={action,startedAt:Date.now(),signal:init.signal,respond:body=>resolve(body instanceof Response?body:new Response(JSON.stringify(body),{status:200})),reject};
        jobs.push(job);
        // Only the two designated actors in the stale-mirror scenario must
        // start healthy. Their boot ACK belongs to this mock, not to the
        // speed of launching another browser tab. Later pings remain manual.
        if(action==='ping' && window.mockHealthyBoot && jobs.filter(j=>j.action==='ping').length===1) {
          job.acknowledgedAtBoot=true;job.respond({ok:true});
        }
      });
    };
    for (const [target,event] of [[window,'storage'],[window,'focus'],[document,'visibilitychange']]) {
      target.addEventListener(event,e=>{if(window.holdNotifications)e.stopImmediatePropagation();},true);
    }
    const get=Storage.prototype.getItem, set=Storage.prototype.setItem;
    Storage.prototype.getItem=function(k){
      if(k==='unify-offline-choice-v1'&&window.denyPolicyRead)throw new DOMException('Synthetic read failure','SecurityError');
      return get.call(this,k);
    };
    Storage.prototype.setItem=function(k,v){
      // Capture exactly what B had serialized before A changed policy. Release on
      // demand using real localStorage.setItem, imitating a delayed tab/older build.
      if(k==='unify-app-settings-v1' && window.holdGeneralWrite){
        window.releaseGeneralWrite=()=>{set.call(this,k,v);};return;
      }
      if(k==='unify-offline-choice-v1' && window.prefWriteFault) {
        if(window.prefWriteFault==='throw')throw new DOMException('Synthetic quota failure','QuotaExceededError');
        return;
      }
      if(k==='unify-content-reset-v1'&&window.fenceFault){
        const {phase,kind}=window.fenceFault;
        if(phase==='first'||String(v).startsWith('done:')){
          if(kind==='throw')throw new DOMException('Synthetic quota failure','QuotaExceededError');
          return;
        }
      }
      return set.call(this,k,v);
    };
  });
  const click=(p,action,s='')=>p.locator('[data-action="'+action+'"]'+s+':visible').first().click();
  const open=async({healthyBoot=false}={})=>{const p=await ctx.newPage();
    if(healthyBoot)await p.addInitScript(()=>{window.mockHealthyBoot=true});
    p.on('pageerror',e=>errors.push(String(e)));
    p.setDefaultTimeout(7500);await p.goto(url);await p.locator('.unify-launch-card').first().waitFor();return p;};
  const actionCount=(p,action)=>p.evaluate(a=>window.syntheticRequests.filter(j=>j.action===a).length,action);
  const stillPending=async(p,a,i)=>assert.equal(await p.evaluate(([a,i])=>window.syntheticRequests.filter(j=>j.action===a)[i].signal.aborted,[a,i]),false,'test request must not have already timed out');
  const waitN=(p,action,num)=>p.waitForFunction(([a,n])=>window.syntheticRequests.filter(j=>j.action===a).length>=n,[action,num]);
  const complete=async(p,action,idx,body)=>{await p.evaluate(([a,i,data])=>{
    window.syntheticRequests.filter(j=>j.action===a)[i].respond(data);
    return new Promise(r=>setTimeout(r,0)); // yields to the page; not proof of persistence
  },[action,idx,body]);};
  const toggle=async p=>{await click(p,'open-unify-settings');await p.locator('[data-section=game]').click();await click(p,'toggle-app-setting','[data-setting=offlineOnly]');
    await p.locator('#unify-settings-dialog [data-action=close-dialog]').click();};
  const reset=async p=>{await click(p,'open-unify-settings');await p.locator('[data-section=more]').click();await click(p,'ask-reset-app-data');await click(p,'confirm-reset-app-data');
    await p.waitForFunction(()=>!document.querySelector('#unify-settings-dialog')?.open&&document.querySelector('#toast')?.textContent.includes('Игровые данные удалены'));};
  const start=async p=>{await click(p,'open-never');
    await p.locator('#company-dialog[open],[data-action=never-start]:visible').first().waitFor();
    if(await p.locator('#company-dialog[open]').count()) {
      // After a real full reset there is no roster, so use the actual skip choice.
      await click(p,'company-skip');
    }
    await click(p,'never-start');await p.locator('[data-action=never-next]').first().waitFor();};
  const leaveGame=async p=>{await click(p,'never-back-setup');await click(p,'back-unify');};
  const marker=id=>({ok:true,cards:[{id,vibe:'company',kind:'never',text:'Synthetic '+id}]});
  const cached=p=>p.evaluate(k=>localStorage.getItem(k),key);
  const fence=p=>p.evaluate(()=>localStorage.getItem('unify-content-reset-v1'));
  // Cross-tab persistence is established by the actual writer and by a matching
  // record in the observing tab, not by returning headers or yielding one task.
  const committedCard=(p,id)=>p.waitForFunction(([cacheKey,id,text])=>{
    const data=JSON.parse(localStorage.getItem(cacheKey)||'null');
    return data?.resetFence===localStorage.getItem('unify-content-reset-v1')&&
      data?.never?.some(card=>card.id===id&&card.text===text);
  },[key,id,marker(id).cards[0].text]);
  const checkDone=p=>p.waitForFunction(()=>!document.querySelector('#unify-settings-dialog')?.open&&document.querySelector('#toast').textContent.includes('Игровые данные удалены'));
  const seedSeen=p=>p.evaluate(async()=>{
    const db=await import('./storage.js?v=62');await db.reserveWord([{family:'synthetic-qafence',text:'Synthetic'}]);
    localStorage.setItem('unify-qa-sentinel','keep');
  });
  const hasSeen=p=>p.evaluate(async()=>(await (await import('./storage.js?v=62')).getSeen()).has('synthetic-qafence'));
  const armReset=async p=>{await click(p,'open-unify-settings');await p.locator('[data-section=more]').click();await click(p,'ask-reset-app-data');};

  const a=await open();await waitN(a,'ping',1);await stillPending(a,'ping',0);await toggle(a);
  await complete(a,'ping',0,{ok:true});assert.match(await a.locator('.unify-hub-panel').innerText(),/Встроенные карточки/);
  assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('unify-app-settings-v1')).offlineOnly),true);
  await start(a);await click(a,'never-next');assert.equal(await actionCount(a,'cards'),0);
  await leaveGame(a);await toggle(a);await waitN(a,'ping',2);await complete(a,'ping',1,{ok:true});
  await start(a);await waitN(a,'cards',1);await leaveGame(a);await stillPending(a,'cards',0);await reset(a);
  assert.equal(await cached(a),null);await complete(a,'cards',0,marker('obsolete-tab'));assert.equal(await cached(a),null);
  // Prepare the real confirmation before holding B's response. Its production
  // 2.5 s deadline remains unchanged; do not race three unrelated UI clicks.
  await armReset(a);const oldFence=await fence(a);
  let b=await open();await waitN(b,'ping',1);await complete(b,'ping',0,{ok:true});
  await start(b);await waitN(b,'cards',1);
  // Anti-race holds even if B doesn't handle the storage event/focus callback in time.
  await b.evaluate(()=>{window.holdNotifications=true;window.addEventListener('storage',e=>e.stopImmediatePropagation(),true);});
  await stillPending(b,'cards',0);await click(a,'confirm-reset-app-data');await checkDone(a);
  const newFence=await fence(a);assert.match(newFence,/^done:/);assert.notEqual(newFence,oldFence);
  assert.equal(await fence(b),newFence,'B observed the exact completed reset generation');
  // Prove the old response is genuinely still pending *after* the reset;
  // otherwise a timeout, not the generation guard, could reject it.
  assert.ok(await b.evaluate(()=>Date.now()-window.syntheticRequests.find(j=>j.action==='cards').startedAt<2500),'late response was not a timeout');
  await complete(b,'cards',0,marker('obsolete-sibling'));assert.equal(await cached(a),null);
  await b.locator('[data-reset-stale]').waitFor();
  assert.equal(await b.locator('[data-action=never-next]').count(),0,'stale table cannot continue after reset');
  await b.getByRole('button',{name:'Открыть Игролампу заново'}).click();await b.locator('.unify-launch-card').first().waitFor();
  await waitN(b,'ping',1);await complete(b,'ping',0,{ok:true});await start(b);await waitN(b,'cards',1);await complete(b,'cards',0,marker('new-after-reset'));
  await committedCard(a,'new-after-reset');
  const current=JSON.parse(await cached(a));assert.deepEqual(current.never.map(x=>x.id),['new-after-reset']);
  assert.ok(!JSON.stringify(current).includes('obsolete'));assert.deepEqual(unexpectedNetwork,[]);assert.deepEqual(errors,[]);
  await b.evaluate(()=>{window.holdNotifications=false;});
  const reopenPeer=async (id='fresh-peer')=>{await b.close();b=await open();await waitN(b,'ping',1);await complete(b,'ping',0,{ok:true});await start(b);await waitN(b,'cards',1);await complete(b,'cards',0,marker(id));await committedCard(a,id);};
  console.log('PASS F3/F4 (Chromium): late ping, manual-mode draw, full reset and delayed cards in same / sibling tabs, fresh legitimate request; zero external requests.');
  // Failed prepare may not delete even one key or the actual IndexedDB seen word.
  for(const kind of ['throw','silent']){
    await seedSeen(a);assert.ok(await hasSeen(a));
    const prior=await fence(a);
    await armReset(a);
    const i=await actionCount(b,'cards');await click(b,'never-next');await waitN(b,'cards',i+1);
    await a.evaluate(kind=>{window.fenceFault={phase:'first',kind}},kind);
    await click(a,'confirm-reset-app-data');
    await a.getByText(/^Не удалось начать сброс/).first().waitFor();
    assert.equal(await a.locator('#unify-settings-dialog').getAttribute('open'),'');
    assert.ok(await hasSeen(a));assert.equal(await a.evaluate(()=>localStorage.getItem('unify-qa-sentinel')),'keep');
    assert.equal(await fence(a),prior);assert.doesNotMatch(await a.locator('#toast').innerText(),/Игровые данные удалены/);
    await complete(b,'cards',i,marker('retained-from-unreset-session'));
    await committedCard(a,'retained-from-unreset-session');
    assert.ok((await cached(a)).includes('retained-from-unreset-session'),'no reset actually happened');
    await a.evaluate(()=>{window.fenceFault=null});
    await click(a,'confirm-reset-app-data');await checkDone(a);
    assert.equal(await hasSeen(a),false);assert.equal(await cached(b),null);
    await b.locator('[data-reset-stale]').waitFor();await reopenPeer('fresh-peer-'+kind);
  }
  // Verified prepare, failed finish: direct read sees pending even in an independent cold document.
  for(const kind of ['throw','silent']){
    await seedSeen(a);await armReset(a);
    const i=await actionCount(b,'cards');await click(b,'never-next');await waitN(b,'cards',i+1);
    await a.evaluate(kind=>{window.fenceFault={phase:'second',kind}},kind);
    await click(a,'confirm-reset-app-data');await a.getByText(/^Не удалось завершить сброс/).first().waitFor();
    assert.match(await fence(a),/^pending:/);assert.equal(await hasSeen(a),false);
    assert.doesNotMatch(await a.locator('#toast').innerText(),/Игровые данные удалены/);
    await complete(b,'cards',i,marker('must-not-return'));assert.equal(await cached(a),null);
    const cold=await open();await click(cold,'open-never');
    assert.equal(await cold.locator('[data-action=never-next]').count(),0,'pending reset cold launch does not restore stale play');
    assert.equal(await actionCount(cold,'ping'),0);assert.equal(await actionCount(cold,'cards'),0);
    assert.equal(await cached(cold),null);
    await a.evaluate(()=>{window.fenceFault=null});
    await click(a,'confirm-reset-app-data');await checkDone(a);
    assert.match(await fence(a),/^done:/);
    await cold.locator('[data-reset-stale]').waitFor();await cold.close();
    await reopenPeer('fresh-after-retry');
    assert.deepEqual(JSON.parse(await cached(b)).never.map(x=>x.id),['fresh-after-retry']);
  }
  // A changes the real preference. B has already cached OFF and has a truly pending boot ping.
  const unreadable=await open();await waitN(unreadable,'ping',1);
  await unreadable.evaluate(()=>{window.holdNotifications=true;window.denyPolicyRead=true;});
  await toggle(a);assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('unify-app-settings-v1')).offlineOnly),true);
  await complete(unreadable,'ping',0,{ok:true});await start(unreadable);
  await click(unreadable,'never-next');assert.equal(await actionCount(unreadable,'cards'),0);
  await leaveGame(unreadable);assert.match(await unreadable.locator('.unify-hub-panel').innerText(),/Встроенные карточки/);
  await unreadable.evaluate(()=>{window.denyPolicyRead=false;});
  await start(unreadable);assert.equal(await actionCount(unreadable,'cards'),0,'restored read still says manual');
  await toggle(a);
  await unreadable.evaluate(()=>{window.holdNotifications=false;document.dispatchEvent(new Event('visibilitychange'));});
  await click(unreadable,'never-next');await waitN(unreadable,'cards',1);
  // Headers arrive first; keep the genuine response body unreadable until A
  // has positively observed the pre-commit state. Never write the cache here.
  const fresh='fresh-after-policy-read';
  await unreadable.evaluate(body=>{
    const job=window.syntheticRequests.filter(j=>j.action==='cards')[0];
    const stream=new ReadableStream({start(c){job.finishBody=()=>{c.enqueue(new TextEncoder().encode(JSON.stringify(body)));c.close()};}});
    job.respond(new Response(stream,{status:200}));
  },marker(fresh));
  assert.ok(!(await cached(a)).includes(fresh),'headers alone cannot persist the card');
  await stillPending(unreadable,'cards',0);
  await unreadable.evaluate(()=>window.syntheticRequests.find(j=>j.action==='cards').finishBody());
  await committedCard(a,fresh);
  assert.ok((await cached(a)).includes(fresh));
  assert.equal(await actionCount(unreadable,'cards'),1,'one fresh request; no retry masks a lost write');
  assert.deepEqual(unexpectedNetwork,[]);assert.deepEqual(errors,[]);
  console.log('PASS v65-r2 Chromium: verified first fence or zero deletion (IndexedDB + localStorage), failed second fence holds A/B/cold C; explicit retry and fresh draw work; denied policy read sends zero cards.');

  // The actual provider and request adapter are exercised, not a copied state machine.
  // Network permission becoming readable is not an acknowledgment from the backend.
  const recovery=await open();await waitN(recovery,'ping',1);
  await recovery.evaluate(()=>{window.syntheticRequests.find(j=>j.action==='ping').reject(new TypeError('Synthetic backend unavailable'));
    return new Promise(r=>setTimeout(r,0));});
  const hub=async p=>(await p.locator('.unify-hub-panel').innerText()).includes('Встроенные карточки');
  assert.equal(await hub(recovery),true);
  await recovery.evaluate(()=>{window.denyPolicyRead=true;document.dispatchEvent(new Event('visibilitychange'));});
  await recovery.evaluate(()=>{window.denyPolicyRead=false;document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await hub(recovery),true,'zero successful pings after failed backend and restored storage');
  await start(recovery);assert.equal(await actionCount(recovery,'cards'),0);await leaveGame(recovery);
  const pingEvent=async(p,i)=>{await p.evaluate(()=>window.dispatchEvent(new Event('online')));await waitN(p,'ping',i+1);await complete(p,'ping',i,{ok:true});};
  await pingEvent(recovery,1);assert.equal(await hub(recovery),true,'one successful ping is insufficient');
  await start(recovery);assert.equal(await actionCount(recovery,'cards'),0);await leaveGame(recovery);
  await pingEvent(recovery,2);assert.equal(await hub(recovery),false);
  await start(recovery);await waitN(recovery,'cards',1);await complete(recovery,'cards',0,marker('after-two-real-pings'));
  await recovery.close();

  for(const kind of ['throw','silent'])for(const requested of [true,false]){
    const p=await open();await waitN(p,'ping',1);await complete(p,'ping',0,{ok:true});
    if(!requested)await toggle(p); // durable ON before testing a failed request for OFF
    await p.evaluate(k=>{window.prefWriteFault=k;},kind);
    await click(p,'open-unify-settings');await p.locator('[data-section=game]').click();await click(p,'toggle-app-setting','[data-setting=offlineOnly]');
    assert.equal(await p.locator('#toast').innerText(),'Не удалось сохранить выбор. Сейчас карточки не загружаются. После перезапуска проверьте настройку.');
    const row=p.locator('[data-action=toggle-app-setting][data-setting=offlineOnly]');
    assert.equal(await row.getAttribute('aria-pressed'),'true');
    assert.match(await row.locator('small').innerText(),/Здесь карточки не загружаются.*После перезапуска/i);
    await p.locator('#unify-settings-dialog [data-action=close-dialog]').click();await start(p);
    assert.equal(await actionCount(p,'cards'),0);await leaveGame(p);
    // Cold C honors the previous durable choice, not A's failed change.
    const cold=await open();assert.equal(await hub(cold),!requested);
    assert.equal(await actionCount(cold,'ping'),requested?1:0);
    if(requested)await complete(cold,'ping',0,{ok:true});await cold.close();
    await p.evaluate(()=>{window.prefWriteFault=null;});await toggle(p);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('unify-app-settings-v1')).offlineOnly),false);
    await p.close();
  }
  // Same real product controls as the reported race, delaying only the write boundary.
  const owner=await open({healthyBoot:true}),writer=await open({healthyBoot:true});
  for(const t of [owner,writer]){
    await waitN(t,'ping',1);
    const boot=await t.evaluate(()=>{const j=window.syntheticRequests.find(r=>r.action==='ping');
      return {acked:j.acknowledgedAtBoot===true,aborted:j.signal.aborted};});
    assert.deepEqual(boot,{acked:true,aborted:false},'fixture must establish a healthy first ping, not a late ACK');
    assert.equal(await hub(t),false,'healthy boot is required before exercising the policy race');
  }
  await writer.evaluate(()=>{window.holdNotifications=true;window.holdGeneralWrite=true;});
  await click(writer,'open-unify-settings');await writer.locator('[data-section=audio]').click();
  const volume=writer.locator('[data-volume=masterVolume]');await volume.press('Home');await volume.press('ArrowRight');
  await writer.waitForFunction(()=>typeof window.releaseGeneralWrite==='function');
  assert.equal(await volume.inputValue(),'70','unconfirmed general preference rolls back rather than claiming success');
  await toggle(owner);assert.equal(await owner.evaluate(()=>localStorage.getItem('unify-offline-choice-v1')),'1');
  const legacy=await writer.evaluate(()=>{window.holdGeneralWrite=false;window.releaseGeneralWrite();
    return JSON.parse(localStorage.getItem('unify-app-settings-v1'));});
  assert.equal(legacy.offlineOnly,false,'the delayed old JSON really overwrote ONLY its mirror');
  assert.equal(legacy.masterVolume,71); // Home failed and rolled back to 70; ArrowRight tried 71.
  const cold=await open();
  await writer.locator('#unify-settings-dialog [data-action=close-dialog]').click();
  for(const t of [owner,writer,cold]){
    await start(t);assert.equal(await actionCount(t,'cards'),0);await leaveGame(t);assert.equal(await hub(t),true);
  }
  assert.equal(await actionCount(cold,'ping'),0);await toggle(cold);
  assert.equal(await cold.evaluate(()=>localStorage.getItem('unify-offline-choice-v1')),'0');
  await start(owner);await waitN(owner,'cards',1);await complete(owner,'cards',0,marker('explicit-off-after-collision'));
  await writer.close();await cold.close();await owner.close();
  if(process.env.UNIFY_LEGACY_DIST){
    // Optional real old-build boundary. Both documents have one origin and shared
    // storage. Only legacy assets are served from the specified local build.
    const dir=path.resolve(process.env.UNIFY_LEGACY_DIST),old=await ctx.newPage();
    old.on('pageerror',e=>errors.push(String(e)));
    await old.route('**/*',async r=>{
      const u=new URL(r.request().url());if(u.origin!==new URL(url).origin)return r.fallback();
      const f=path.resolve(dir,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
      if(!f.startsWith(dir+path.sep))return r.abort();
      try{await r.fulfill({path:f});}catch{await r.fulfill({status:404,body:''});}
    });
    const text=await readFile(path.join(dir,'src/services/app-settings.js'),'utf8');
    assert.doesNotMatch(text,/unify-offline-choice-v1/,'must supply a real JSON-only legacy build');
    await old.goto(url);await old.locator('.unify-launch-card').first().waitFor();
    await waitN(old,'ping',1);await complete(old,'ping',0,{ok:true});
    const updated=await open();await waitN(updated,'ping',1);await complete(updated,'ping',0,{ok:true});
    await old.evaluate(()=>{window.holdNotifications=true;window.holdGeneralWrite=true;});
    await click(old,'open-unify-settings');
    const slider=old.locator('[data-volume=masterVolume]');await slider.press('End');
    await old.waitForFunction(()=>typeof window.releaseGeneralWrite==='function');
    await toggle(updated);
    await old.evaluate(()=>{window.holdGeneralWrite=false;window.releaseGeneralWrite();});
    await old.locator('#unify-settings-dialog [data-action=close-dialog]').click();await start(old);
    await waitN(old,'cards',1); // old code actually DOES allow a draw after stale mirror write
    await start(updated);assert.equal(await actionCount(updated,'cards'),0);
    // After navigating the old page to current assets on the same origin it honors the choice too.
    await old.unroute('**/*');await old.reload();await old.locator('.unify-launch-card').first().waitFor();
    await start(old);assert.equal(await actionCount(old,'cards'),0);assert.equal(await actionCount(old,'ping'),0);
    await old.close();await updated.close();
    console.log('PASS mixed real builds at one origin: stale r3 can request one mocked card; r4 refuses; reload from r3 into r4 enforces manual mode, 0 ping/0 cards. No forced update, no external traffic.');
  }
  assert.deepEqual(unexpectedNetwork,[]);assert.deepEqual(errors,[]);
  console.log('PASS v65-r4 Chromium: B stales a real volume write and suppresses notifications, A confirms manual, B overwrites the legacy mirror, A/B/cold C send zero cards; after explicit OFF a fresh draw succeeds.');
  console.log('PASS v65-r3 Chromium: backend failure → unreadable policy → auto; 0 and 1 successful pings keep offline and issue 0 cards; second successful ping unlocks a real draw. Failed ON/OFF (throw + no-op) leave honest persistent hint, protect this tab and distinguish cold scope.');

} finally {await browser?.close();server.close();}
