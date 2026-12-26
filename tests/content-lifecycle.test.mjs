import test from 'node:test';
import assert from 'node:assert/strict';
import {createContentProvider, ONLINE_CACHE_STORAGE_KEY as CACHE} from '../src/services/content-provider.js';
import {createAppSettings} from '../src/services/app-settings.js';

const bucket={game:'never',bucketKey:'never:company:all'};
const card=id=>({ok:true,cards:[{id,text:'Synthetic '+id,vibe:'company',kind:'never'}]});
function shared(){
  const m=new Map(); return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
}
function fixture(storage=shared(),timeoutMs=1000){
  const jobs=[],states=[],nav={onLine:true},win=new EventTarget();
  let manual=false;
  const provider=createContentProvider({storage,navigatorRef:nav,win,isOfflineOnly:()=>manual,
    recheckMs:0,timeoutMs,recoverySuccesses:2,onStatusChange:s=>states.push(s),
    // Deliberately ignore abort. A remote adapter can deliver either outcome anyway.
    remoteFetcher:({action,signal})=>new Promise((resolve,reject)=>jobs.push({action,signal,resolve,reject}))
  });
  return {provider,jobs,states,storage,nav,win,manual:v=>{manual=v}};
}

test('F3: late ping cannot clear manual offline indication',async()=>{
  const {provider:p,jobs,states,manual}=fixture();const ping=p.checkConnectivity();
  manual(true);p.syncSetting();const count=states.length;jobs[0].resolve({ok:true});await ping;
  assert.equal(p.getStatus().offlineReason,'manual');assert.equal(p.isOnline(),false);
  assert.equal(states.length,count);assert.equal(await p.prefetch(bucket),0);assert.equal(jobs.length,1);p.dispose();
});

test('F4: late old card cannot refill memory, buffer or persisted cache after clear',async()=>{
  const {provider:p,jobs,storage}=fixture();const old=p.prefetch(bucket);p.clearCache();
  jobs[0].resolve(card('old'));assert.equal(await old,0);
  assert.equal(storage.getItem(CACHE),null);assert.deepEqual(p.getCachedCards('never'),[]);
  assert.equal(p.takeBufferedCard(bucket.bucketKey),null);p.dispose();
});

test('obsolete failure and finally cannot downgrade or unlock a new-generation request for same key',async()=>{
  for(const action of ['cards','ping']){
    const {provider:p,jobs,states,manual}=fixture();
    const start=()=>action==='cards'?p.prefetch(bucket):p.checkConnectivity();
    const a=start();manual(true);p.syncSetting();manual(false);p.syncSetting({probe:false});
    const b=start();assert.ok(jobs[0].signal.aborted);assert.equal(jobs.length,2);
    const n=states.length;jobs[0].reject(Error('obsolete failure'));await a;
    assert.equal(p.isOnline(),true);assert.equal(states.length,n);
    const duplicate=start();assert.equal(jobs.length,2);
    jobs[1].resolve(action==='cards'?card('fresh'):{ok:true});await Promise.all([b,duplicate]);
    if(action==='cards')assert.deepEqual(p.getCachedCards('never').map(x=>x.id),['fresh']);
    p.dispose();
  }
});

test('manual setting wins over OS offline, network recovery still requires two consecutive pings',async()=>{
  const {provider:p,jobs,manual,win,nav}=fixture();const stop=p.startMonitoring(),old=p.checkConnectivity();
  manual(true);p.syncSetting();nav.onLine=false;win.dispatchEvent(new Event('offline'));
  jobs[0].reject(Error('late network'));await old;assert.equal(p.getStatus().offlineReason,'manual');
  manual(false);p.syncSetting();assert.equal(p.getStatus().offlineReason,'network');
  nav.onLine=true;win.dispatchEvent(new Event('online'));
  const r1=p.checkConnectivity();jobs[1].resolve({ok:true});await r1;assert.equal(p.isOnline(),false);
  const r2=p.checkConnectivity();jobs[2].resolve({ok:true});await r2;assert.equal(p.isOnline(),true);
  stop();win.dispatchEvent(new Event('online'));assert.equal(jobs.length,3);
});

test('dispose cancels old ping and cards; ignored aborts cannot change status, store or trigger another fetch',async()=>{
  const {provider:p,jobs,states,storage,win}=fixture();
  const detach=p.startMonitoring(),a=p.checkConnectivity(),b=p.prefetch(bucket);detach();
  assert.ok(jobs.every(x=>x.signal.aborted));jobs[0].reject(Error('late'));jobs[1].resolve(card('late'));
  await Promise.all([a,b]);win.dispatchEvent(new Event('online'));
  await p.checkConnectivity();assert.equal(await p.prefetch(bucket),0);
  assert.equal(jobs.length,2);assert.equal(states.length,0);assert.equal(storage.getItem(CACHE),null);
});

test('two instances: before/during-reset work is fenced even without delivery of a storage event',async()=>{
  const storage=shared(),a=fixture(storage),b=fixture(storage);const p=b.provider;
  const prime=p.prefetch(bucket);b.jobs[0].resolve(card('initial'));await prime;
  const before=p.prefetch(bucket);const finish=a.provider.beginReset();
  assert.equal(await a.provider.prefetch(bucket),0);assert.equal(a.jobs.length,0);
  const during=p.prefetch(bucket);assert.equal(b.jobs.length,2,'no request starts while durable hold exists');
  assert.deepEqual(p.getCachedCards('never'),[]);finish();finish();
  // Fresh owner and old owner overlap. Releasing old requests must leave the fresh claim alone.
  const fresh=p.prefetch(bucket);assert.equal(b.jobs.length,3);
  b.jobs[1].resolve(card('before'));
  assert.deepEqual(await Promise.all([before,during]),[0,0]);assert.equal(storage.getItem(CACHE),null);
  assert.equal(await p.prefetch(bucket),0);assert.equal(b.jobs.length,3);
  b.jobs[2].resolve(card('fresh'));assert.equal(await fresh,1);
  assert.deepEqual(fixture(storage).provider.getCachedCards('never').map(c=>c.id),['fresh']);
  assert.doesNotMatch(storage.getItem(CACHE),/initial|before|during/);p.dispose();a.provider.dispose();
});

test('cross-tab policy read: unseen manual choice survives an unrelated preferences write; local-only intent stays offline',()=>{
  const storage=shared(),a=createAppSettings({storage}),b=createAppSettings({storage});
  a.set('offlineOnly',true);b.set('masterVolume',10);assert.equal(b.readOfflineOnly(),true);
  a.set('offlineOnly',false);assert.equal(b.readOfflineOnly(),false);
  const write=storage.setItem;storage.setItem=()=>{throw Error('quota')};b.set('offlineOnly',true);
  assert.equal(b.readOfflineOnly(),true);assert.equal(a.readOfflineOnly(),false);
  storage.setItem=write;b.set('offlineOnly',true);assert.equal(a.readOfflineOnly(),true);
});


test('real deadline: obsolete timeout is inert; current timeout falls back; new probes recover normally',async()=>{
  const {provider:p,jobs,states,manual}=fixture(shared(),10);
  const old=p.checkConnectivity();manual(true);p.syncSetting();const before=states.length;
  await old;assert.equal(states.length,before);assert.equal(p.getStatus().offlineReason,'manual');
  manual(false);p.syncSetting({probe:false});await p.checkConnectivity();
  assert.equal(p.getStatus().offlineReason,'network');assert.ok(jobs[1].signal.aborted);
  for(let i=2;i<=3;i++){const ping=p.checkConnectivity();jobs[i].resolve({ok:true});await ping;}
  assert.equal(p.isOnline(),true);p.dispose();
});

test('legacy cache loads before first reset but a stale untagged value is never revived after a reset',()=>{
  const storage=shared();const raw=JSON.stringify({never:card('legacy').cards});
  storage.setItem(CACHE,raw);const old=fixture(storage).provider;
  assert.equal(old.getCachedCards('never')[0].id,'legacy');old.clearCache();old.dispose();
  storage.setItem(CACHE,raw);const fresh=fixture(storage).provider;
  assert.deepEqual(fresh.getCachedCards('never'),[]);fresh.dispose();
});

test('a late boot ping ACK after a real timeout is not healthy; manual ON/OFF cannot skip the two-probe recovery',async()=>{
  let manual=false;
  const jobs=[];
  const provider=createContentProvider({isOfflineOnly:()=>manual,navigatorRef:{onLine:true},timeoutMs:20,recheckMs:0,
    remoteFetcher:({action,signal})=>new Promise(resolve=>jobs.push({action,signal,resolve}))});
  try {
    await provider.checkConnectivity(); // This particular request intentionally gets no ACK before timeout.
    assert.equal(jobs[0].signal.aborted,true);
    jobs[0].resolve({ok:true});
    manual=true;provider.syncSetting({probe:false});
    manual=false;provider.syncSetting({probe:false});
    assert.equal(provider.getStatus().offlineReason,'network');
    assert.equal(await provider.prefetch(bucket),0);
    for(let i=1;i<=2;i++){
      const call=provider.checkConnectivity();
      assert.equal(jobs[i].action,'ping');jobs[i].resolve({ok:true});await call;
      assert.equal(provider.isOnline(),i===2);
    }
    const cards=provider.prefetch(bucket);
    assert.equal(jobs[3].action,'cards');jobs[3].resolve(card('after-two-probes'));assert.equal(await cards,1);
  }finally{provider.dispose();}
});
