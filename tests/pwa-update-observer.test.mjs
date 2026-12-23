import test from 'node:test';
import assert from 'node:assert/strict';
import {observeUpdate} from './helpers/observe-sw-update.mjs';

function fixture(update,initial){
 const worker=(state,status={ready:true,version:'87'})=>Object.assign(new EventTarget(),{state,postMessage:(_,ports)=>{ports[0].postMessage(status);ports[0].close()}});
 const reg=Object.assign(new EventTarget(),{active:worker('activated'),installing:null,waiting:initial?worker('installed',initial):null});
 reg.update=async()=>update(reg,worker);
 return {getRegistration:async()=>reg};
}
const observe=(registry,expected,budget=300)=>observeUpdate({expected,version:'87',budget},registry);
test('real properties recover an already-installed candidate with no events',async()=>{
 assert.equal(await observe(fixture(()=>{},{ready:true,version:'87'}),'installed'),'installed');
});
test('missed updatefound and statechange still validate waiting worker identity',async()=>{
 const reg=fixture((r,w)=>{r.waiting=w('installed');});
 assert.equal(await observe(reg,'installed'),'installed');
});
test('a retained candidate can prove rejection even when terminal statechange was lost',async()=>{
 const reg=fixture((r,w)=>{const x=r.installing=w('installing');r.dispatchEvent(new Event('updatefound'));x.state='redundant';r.installing=null;});
 assert.equal(await observe(reg,'redundant'),'redundant');
});
test('unchanged active worker or absence of terminal proof times out, never a pass',async()=>{
 await assert.rejects(observe(fixture(()=>{}),'installed',100),/timed out.*"observed":\[\]/);
 await assert.rejects(observe(fixture(()=>{}),'redundant',100),/timed out/);
});
test('reject wrong version, incomplete kit, wrong terminal state and stuck update()',async()=>{
 for(const s of [{ready:true,version:'86'},{ready:false,version:'87'}])
   await assert.rejects(observe(fixture(()=>{},s),'installed'),/Wrong or incomplete/);
 await assert.rejects(observe(fixture(()=>{},{ready:true,version:'87'}),'redundant'),/Unexpected update transition/);
 await assert.rejects(observe(fixture(()=>new Promise(()=>{}),{ready:true,version:'87'}),'installed',100),/timed out/);
});
