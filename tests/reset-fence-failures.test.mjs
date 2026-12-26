import test from 'node:test';
import assert from 'node:assert/strict';
import {createContentProvider,CONTENT_RESET_KEY as F,ONLINE_CACHE_STORAGE_KEY as C} from '../src/services/content-provider.js';
import {createAppSettings,APP_SETTINGS_KEY as S,OFFLINE_KEY as O,LEGACY_OFFLINE_ON as M} from '../src/services/app-settings.js';

const bucket={game:'never',bucketKey:'never:company:all'};
const card=id=>({ok:true,cards:[{id,text:'Synthetic '+id,vibe:'company',kind:'never'}]});
function store() {
  const values=new Map();
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
}
function fixture(storage,choice=()=>false) {
  const requests=[];
  const p=createContentProvider({storage,win:null,navigatorRef:{onLine:true},isOfflineOnly:choice,recheckMs:0,timeoutMs:1000,
    remoteFetcher:({action,signal})=>new Promise((resolve,reject)=>requests.push({action,signal,resolve,reject}))});
  return {p,requests};
}
const ids=p=>p.getCachedCards('never').map(x=>x.id);

test('F4R: quota error or silent failed first fence never clears existing persistent or in-memory data',async()=>{
  for(const kind of ['throw','silent','unreadable','readback-unavailable']){
    const s=store(), unreliable={...s}, a=fixture(unreliable),b=fixture(s);
    const prime=a.p.prefetch(bucket);a.requests[0].resolve(card('kept'));await prime;
    const before=s.getItem(C);s.setItem('unify-test-player','existing');
    const pending=b.p.prefetch(bucket);let written=false;
    unreliable.getItem=k=>{if(k===F&&(kind==='unreadable'||(kind==='readback-unavailable'&&written)))throw Error('SecurityError');return s.getItem(k)};
    unreliable.setItem=(k,v)=>{if(k===F){if(kind==='throw')throw Error('QuotaExceededError');if(kind==='silent')return;written=true;}s.setItem(k,v)};
    assert.throws(()=>a.p.beginReset());assert.equal(s.getItem(C),before);
    assert.equal(s.getItem('unify-test-player'),'existing');
    b.requests[0].resolve(card('old'));
    if(kind==='readback-unavailable') {
      // The write may have happened. No deletion/success assertion; all cooperating observers hold.
      assert.equal(await pending,0);assert.deepEqual(ids(fixture(s).p),[]);
    } else {
      assert.equal(await pending,1); // no reset occurred; old data is legitimately still live
    }
    unreliable.getItem=s.getItem;unreliable.setItem=s.setItem;
    a.p.clearCache();assert.equal(s.getItem(C),null);assert.deepEqual(ids(fixture(s).p),[]);
  }
});

test('second fence throw/no-op holds A/B/cold C until a verified retry; stale responses cannot return',async()=>{
  for(const kind of ['throw','silent']){
    const s=store(),unreliable={...s},a=fixture(unreliable),b=fixture(s);
    const stale=b.p.prefetch(bucket);
    unreliable.setItem=(k,v)=>{if(k===F&&v.startsWith('done:')){if(kind==='throw')throw Error('quota');return;}s.setItem(k,v)};
    const finish=a.p.beginReset();assert.match(s.getItem(F),/^pending:/);assert.throws(finish);
    const c=fixture(s);b.requests[0].resolve(card('obsolete'));assert.equal(await stale,0);
    for(const {p} of [a,b,c]) {
      assert.deepEqual(ids(p),[]);assert.equal(p.isOnline(),false);assert.equal(await p.prefetch(bucket),0);
    }
    assert.equal(s.getItem(C),null);assert.equal(c.requests.length,0);
    unreliable.setItem=s.setItem;a.p.clearCache();assert.match(s.getItem(F),/^done:/);
    const next=c.p.prefetch(bucket);c.requests[0].resolve(card('new'));assert.equal(await next,1);
    assert.deepEqual(ids(fixture(s).p),['new']);
  }
});

test('lost ownership or incomplete deletion cannot claim other reset; a failed check never seals the fence',()=>{
  const s=store(),a=fixture(s),b=fixture(s);
  const old=a.p.beginReset(),owner=b.p.beginReset();const latest=s.getItem(F);
  assert.throws(old.assertOwned);assert.throws(old);assert.equal(s.getItem(F),latest);
  owner(false);assert.equal(s.getItem(F),latest);assert.equal(fixture(s).p.isOnline(),false);
  a.p.clearCache();assert.match(s.getItem(F),/^done:/);
});

test('F3R: without reading shared manual-offline preference no late ping, online claim or NEW cards request',async()=>{
  for(const failure of ['read denied','invalid JSON','nonboolean','null payload','array']){
    const s=store(),local={...s},a=createAppSettings({storage:s}),b=createAppSettings({storage:local});
    const {p,requests}=fixture(local,b.readOfflineOnly);const old=p.checkConnectivity();
    a.set('offlineOnly',true);local.getItem=k=>{
      if(k!==O)return s.getItem(k);
      if(failure==='read denied')throw Error('SecurityError');
      return {'invalid JSON':'{','nonboolean':'{"offlineOnly":"false"}','null payload':'null','array':'[]'}[failure];
    };
    requests[0].resolve({ok:true});await old;
    assert.equal(p.isOnline(),false);assert.notEqual(p.getStatus().mode,'online');assert.equal(await p.prefetch(bucket),0);
    await p.checkConnectivity();assert.deepEqual(requests.map(x=>x.action),['ping']);
    local.getItem=s.getItem;assert.equal(p.getStatus().offlineReason,'manual');assert.equal(await p.prefetch(bucket),0);
    a.set('offlineOnly',false);p.syncSetting({probe:false});
    const next=p.prefetch(bucket);requests[1].resolve(card('new'));assert.equal(await next,1);
  }
});

test('unrelated slider cannot repair unknown preferences into an implicit permission; explicit verified OFF can',()=>{
  for(const malformed of ['{','null','false','[]','','{"offlineOnly":"false"}']){
    const s=store();s.setItem(S,malformed);const prefs=createAppSettings({storage:s});
    assert.equal(prefs.readOfflineOnly(),null);prefs.set('masterVolume',17);assert.equal(prefs.readOfflineOnly(),null);
    prefs.set('offlineOnly',false);assert.equal(prefs.readOfflineOnly(),false);
    assert.equal(JSON.parse(s.getItem(S)).offlineOnly,false);
  }
});

test('if the final write landed but its readback failed, no caller success; new readers verify the new generation',async()=>{
  const s=store(),io={...s},a=fixture(io),b=fixture(s);let failOnce=false;
  const old=b.p.prefetch(bucket);
  io.setItem=(k,v)=>{s.setItem(k,v);if(k===F&&v.startsWith('done:'))failOnce=true;};
  io.getItem=k=>{if(k===F&&failOnce){failOnce=false;throw Error('lost readback');}return s.getItem(k)};
  const finish=a.p.beginReset();assert.equal(a.p.getStatus().mode,'offline');assert.throws(finish);
  assert.match(s.getItem(F),/^done:/);b.requests[0].resolve(card('obsolete'));assert.equal(await old,0);
  assert.deepEqual(ids(fixture(s).p),[]);io.setItem=s.setItem;a.p.clearCache();
});

test('F3R3: reading auto after an actual backend failure is not a recovery ping',async()=>{
  const s=store(),io={...s},settings=createAppSettings({storage:io}),{p,requests}=fixture(io,settings.readOfflineOnly);
  assert.equal(p.isOnline(),true,'unchanged healthy startup');
  const staleCard=p.prefetch(bucket),broken=p.checkConnectivity();
  requests[1].reject(Error('down'));await broken;
  assert.equal(p.getStatus().offlineReason,'network');
  io.getItem=k=>{if(k===O)throw Error('SecurityError');return s.getItem(k)};
  assert.equal(p.getStatus().offlineReason,'unverified');
  requests[0].resolve(card('from-before-outage'));assert.equal(await staleCard,0);
  assert.deepEqual(ids(p),[]);await p.checkConnectivity();assert.equal(requests.length,2);
  io.getItem=s.getItem;p.syncSetting({probe:false});
  assert.equal(p.getStatus().offlineReason,'network');assert.equal(await p.prefetch(bucket),0);assert.equal(requests.length,2);
  for(const [index,response,online] of [[2,{ok:true},false],[3,{},false],[4,{ok:true},false],[5,{ok:true},true]]) {
    const ping=p.checkConnectivity({forceImmediateRecovery:true}); // older callers cannot bypass required recovery
    assert.equal(requests[index].action,'ping');requests[index].resolve(response);await ping;
    assert.equal(p.isOnline(),online);
    if(!online) assert.equal(await p.prefetch(bucket),0);
  }
  const fresh=p.prefetch(bucket);requests[6].resolve(card('fresh-after-two'));assert.equal(await fresh,1);p.dispose();
});

test('manual/auto and reset cannot erase a known outage; explicit toggles still restore a healthy tab immediately',async()=>{
  const s=store(),prefs=createAppSettings({storage:s}),{p,requests}=fixture(s,prefs.readOfflineOnly);
  prefs.set('offlineOnly',true);p.syncSetting({probe:false});assert.equal(p.isOnline(),false);
  prefs.set('offlineOnly',false);p.syncSetting({probe:false});assert.equal(p.isOnline(),true);
  const old=p.checkConnectivity();requests[0].resolve({ok:false});await old;
  const one=p.checkConnectivity();requests[1].resolve({ok:true});await one;assert.equal(p.isOnline(),false);
  prefs.set('offlineOnly',true);p.syncSetting({probe:false});p.clearCache();
  prefs.set('offlineOnly',false);p.syncSetting({probe:false});assert.equal(p.getStatus().offlineReason,'network');
  const r1=p.checkConnectivity();requests[2].resolve({ok:true});await r1;assert.equal(p.isOnline(),false);
  const r2=p.checkConnectivity();requests[3].resolve({ok:true});await r2;assert.equal(p.isOnline(),true);p.dispose();
});

test('failed or silently dropped offline toggle never pretends to be durable; local restriction and fresh scope differ explicitly',()=>{
  for(const kind of ['throw','silent','lost-readback'])for(const requested of [true,false]){
    const s=store(),io={...s},previous=!requested;
    s.setItem(S,JSON.stringify({offlineOnly:previous}));
    const a=createAppSettings({storage:io});let wrote=false;
    io.setItem=(k,v)=>{if(k!==O)return s.setItem(k,v);if(kind==='throw')throw Error('quota');
      if(kind==='lost-readback'){s.setItem(k,v);wrote=true;}};
    io.getItem=k=>{if(k===O&&wrote)throw Error('lost readback');return s.getItem(k);};
    a.set('offlineOnly',requested);
    assert.equal(a.offlineWriteConfirmed(),false);assert.equal(a.get().offlineOnly,true);assert.equal(a.readOfflineOnly(),true);
    assert.equal(createAppSettings({storage:s}).readOfflineOnly(),kind==='lost-readback'?requested:previous);
    io.getItem=s.getItem;io.setItem=s.setItem;a.set('offlineOnly',requested);
    assert.equal(a.offlineWriteConfirmed(),true);assert.equal(a.readOfflineOnly(),requested);
    assert.equal(createAppSettings({storage:s}).readOfflineOnly(),requested);
  }
});

test('F3R4: delayed volume write begun before confirmed ON never grants network in A/B/cold C',async()=>{
  const s=store();s.setItem(S,JSON.stringify({offlineOnly:false,masterVolume:80}));
  const a=createAppSettings({storage:s});let hook=false,checks=0;
  const writer={...s,setItem(k,v){
    if(hook&&k===S){
      hook=false;a.set('offlineOnly',true);assert.equal(a.offlineWriteConfirmed(),true);
      assert.equal(a.readOfflineOnly(),true);checks++;
    }
    s.setItem(k,v);
  }};
  const b=createAppSettings({storage:writer}),oldB=fixture(writer,b.readOfflineOnly);
  const old=oldB.p.checkConnectivity();hook=true;b.set('masterVolume',72);
  assert.equal(checks,1);assert.deepEqual(JSON.parse(s.getItem(S)),{offlineOnly:false,masterVolume:72});
  assert.equal(s.getItem(O),'1');oldB.requests[0].resolve({ok:true});await old;
  const c=createAppSettings({storage:s});
  for(const prefs of [a,b,c]){
    assert.equal(prefs.readOfflineOnly(),true);
    const {p,requests}=fixture(s,prefs.readOfflineOnly);
    await p.checkConnectivity();assert.equal(await p.prefetch(bucket),0);assert.deepEqual(requests,[]);p.dispose();
  }
  assert.equal(await oldB.p.prefetch(bucket),0);assert.deepEqual(oldB.requests.map(x=>x.action),['ping']);
  c.set('offlineOnly',false);assert.equal(s.getItem(O),'0');
  for(const prefs of [a,b,c])assert.equal(prefs.readOfflineOnly(),false);
  oldB.p.syncSetting({probe:false});const next=oldB.p.prefetch(bucket);
  oldB.requests[1].resolve(card('explicit-auto'));assert.equal(await next,1);oldB.p.dispose();
});

test('legacy ON pins one-way; legacy OFF stays compatible; migration never overwrites newer explicit choice',()=>{
  for(const legacy of [false,true]){
    const s=store();s.setItem(S,JSON.stringify({offlineOnly:legacy,masterVolume:31}));
    const a=createAppSettings({storage:s});assert.equal(a.readOfflineOnly(),legacy);
    assert.equal(s.getItem(O),null);assert.equal(s.getItem(M),legacy?'1':null);
    if(legacy){s.setItem(S,'{"offlineOnly":false}');assert.equal(createAppSettings({storage:s}).readOfflineOnly(),true);}
    a.set('offlineOnly',false);s.setItem(S,'{"offlineOnly":true}');
    assert.equal(createAppSettings({storage:s}).readOfflineOnly(),false);
  }
  const live=store(),observer=createAppSettings({storage:live});
  live.setItem(S,'{"offlineOnly":true}');assert.equal(observer.readOfflineOnly(),true);
  live.setItem(S,'{"offlineOnly":false}');assert.equal(createAppSettings({storage:live}).readOfflineOnly(),true);
  const s=store();const newer=createAppSettings({storage:s});s.setItem(S,'{"offlineOnly":true}');
  const migrating={...s,setItem(k,v){if(k===M)newer.set('offlineOnly',false);s.setItem(k,v);}};
  const a=createAppSettings({storage:migrating});
  assert.equal(s.getItem(M),'1');assert.equal(s.getItem(O),'0');assert.equal(a.readOfflineOnly(),false);
  for(const raw of ['','false','true','2','broken']){
    s.setItem(O,raw);assert.equal(a.readOfflineOnly(),null,'do not fall back to a more permissive JSON');
  }
  s.setItem(O,'1');s.setItem(S,'{');assert.equal(a.readOfflineOnly(),true);
});

test('a failed ON migration is explicitly local and does not undo a future explicit verified choice',()=>{
  for(const kind of ['throw','silent']){
    const s=store();s.setItem(S,'{"offlineOnly":true}');
    const io={...s,setItem(k,v){if(k!==M)return s.setItem(k,v);if(kind==='throw')throw Error('quota');}};
    const a=createAppSettings({storage:io});assert.equal(a.readOfflineOnly(),true);assert.equal(a.offlineWriteConfirmed(),false);
    s.setItem(S,'{"offlineOnly":false}');assert.equal(a.readOfflineOnly(),true);
    a.set('offlineOnly',false);assert.equal(a.readOfflineOnly(),false);assert.equal(a.offlineWriteConfirmed(),true);
  }
});
