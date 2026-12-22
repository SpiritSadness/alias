import test from 'node:test';
import assert from 'node:assert/strict';
import {createAppSettings,APP_SETTINGS_KEY,FAMILY_KEY,LEGACY_FAMILY_ON} from '../src/services/app-settings.js?v=64r2';
const shared=(object={})=>{const values=new Map(Object.entries(object));return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}};
const settings=storage=>createAppSettings({storage});

test('two actual instances: stale volume write cannot turn family off across sync or a cold start',()=>{
  const storage=shared();const a=settings(storage),b=settings(storage);
  a.toggle('hideAdult');assert.equal(a.get().hideAdult,true);assert.equal(b.get().hideAdult,false);
  b.set('masterVolume',12);
  assert.equal(storage.getItem(FAMILY_KEY),'1');
  a.syncFamilyFromStorage();assert.equal(a.get().hideAdult,true);
  assert.equal(b.syncFamilyFromStorage(),true);assert.equal(b.get().hideAdult,true);
  assert.equal(settings(storage).get().hideAdult,true);
  b.set('hideAdult',false);a.syncFamilyFromStorage();
  assert.equal(a.get().hideAdult,false);assert.equal(settings(storage).get().hideAdult,false);
});

test('legacy ON/OFF/absent migrate faithfully; an old writer cannot defeat a migrated ON or explicit OFF',()=>{
  for(const value of [true,false,undefined]){
    const storage=shared({[APP_SETTINGS_KEY]:JSON.stringify({hideAdult:value,masterVolume:38})});
    const a=settings(storage);assert.equal(a.get().hideAdult,!!value);assert.equal(a.get().masterVolume,38);
    if(value===true){
      assert.equal(storage.getItem(LEGACY_FAMILY_ON),'1');
      storage.setItem(APP_SETTINGS_KEY,JSON.stringify({hideAdult:false,masterVolume:27})); // old version's whole JSON
      assert.equal(settings(storage).get().hideAdult,true);
      a.set('hideAdult',false);
      storage.setItem(APP_SETTINGS_KEY,JSON.stringify({hideAdult:true}));
      assert.equal(settings(storage).get().hideAdult,false);
    }
  }
});

test('late migration never overwrites a concurrent explicit OFF',()=>{
  const storage=shared({[APP_SETTINGS_KEY]:'{"hideAdult":true}'});
  const put=storage.setItem;storage.setItem=(k,v)=>{if(k===LEGACY_FAMILY_ON)put(FAMILY_KEY,'0');put(k,v)};
  const a=settings(storage);assert.equal(a.get().hideAdult,false);assert.equal(storage.getItem(FAMILY_KEY),'0');
});

test('failed or unconfirmed explicit family write never silently weakens protection',()=>{
  for(const fail of [()=>{throw Error('quota')},()=>{}]) {
    const storage=shared({[FAMILY_KEY]:'1'});storage.setItem=fail;
    const a=settings(storage);assert.equal(a.set('hideAdult',false).hideAdult,true);
    assert.equal(a.familyWriteConfirmed(),false);assert.equal(a.get().hideAdult,true);
    a.set('masterVolume',14);a.syncFamilyFromStorage();assert.equal(a.get().hideAdult,true);
  }
  const storage=shared({[FAMILY_KEY]:'0'});const put=storage.setItem;storage.setItem=()=>{throw Error('quota')};
  const a=settings(storage);assert.equal(a.set('hideAdult',true).hideAdult,true);
  assert.equal(a.familyWriteConfirmed(),false);a.syncFamilyFromStorage();assert.equal(a.get().hideAdult,true);
  assert.equal(settings(storage).get().hideAdult,false); // caller must not claim durability
  storage.setItem=put;a.set('hideAdult',true);assert.equal(a.familyWriteConfirmed(),true);assert.equal(settings(storage).get().hideAdult,true);
});
