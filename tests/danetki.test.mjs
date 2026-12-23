import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DANETKI_CARDS as cards} from '../src/data/danetki-cards.js?v=86';
import {createDanetki,DANETKI_KEY} from '../src/services/danetki.js?v=86';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('offline deck has stable unique IDs, all texts and progressive unique hints',()=>{
  assert.equal(cards.length,30,'Curated base deck');
  assert.equal(cards.reduce((n,c)=>n+c.hints.length,0),60,'Exactly 60 authored hints');
  const texts=new Set(),ids=new Set();
  for(const {id,title,story,answer,hints} of cards){
    assert.ok(typeof id==='string' && !ids.has(id));ids.add(id);assert.ok(title.length>=3&&!texts.has(story));texts.add(story);
    assert.ok(typeof answer==='string'&&answer.length>=12&&story!==answer);assert.ok(hints.length===2&&new Set(hints).size===hints.length);
  }
});
test('answer requires explicit host confirmation; is never saved or restored',()=>{
  const storage=memory(), d=createDanetki({cards,storage});
  d.open();const id=d.get().card.id;assert.equal(d.get().phase,'playing');assert.equal(d.get().card.answer,undefined);
  d.act('dan-reveal');assert.equal(d.get().answer,'');d.act('dan-hint');assert.equal(d.get().hintCount,1);
  d.act('dan-host');assert.equal(d.get().answer,'');d.act('dan-reveal');const ans=d.get().answer;assert.ok(ans);assert.ok(!storage.getItem(DANETKI_KEY).includes(ans));
  d.close();assert.equal(d.get().answer,'');d.open();assert.equal(d.get().hintCount,1);
  const reopened=createDanetki({cards,storage});reopened.open();assert.equal(reopened.get().card.id,id);assert.equal(reopened.get().hintCount,1);assert.equal(reopened.get().answer,'');
});
test('no repeats (including restarts), skip confirmation, score and explicit new deck',()=>{
 const storage=memory(),deck=cards.slice(0,4);let d=createDanetki({cards:deck,storage,random:()=>0});d.open();const ids=new Set();
 for(let i=0;i<deck.length;i++){
   const id=d.get().card.id;assert.ok(!ids.has(id));ids.add(id);
   if(i%2){d.act('dan-confirm-skip');assert.equal(d.get().phase,'playing');d.act('dan-skip');d.act('dan-close');assert.equal(d.get().phase,'playing');d.act('dan-skip');d.act('dan-confirm-skip');}
   else{d.act('dan-solved');d.act('dan-solved');}
   d=createDanetki({cards:deck,storage,random:()=>0});d.open();assert.equal(d.get().phase,'complete');d.act('dan-next');
 }
 assert.equal(d.get().phase,'exhausted');assert.equal(d.get().solved,2);assert.equal(d.get().skipped,2);
 d.act('dan-restart');assert.equal(d.get().phase,'playing');assert.notEqual(d.get().card.id,[...ids].at(-1));assert.equal(d.get().solved,0);
});
test('an old host request cannot overwrite another tab or restore a discarded answer',()=>{
 const storage=memory(),a=createDanetki({cards,storage,random:()=>0});a.open();
 const b=createDanetki({cards,storage,random:()=>0});b.open();b.act('dan-host');b.act('dan-reveal');
 a.act('dan-solved');b.act('dan-solved');assert.equal(b.get().phase,'complete');assert.equal(b.get().answer,'');assert.equal(b.get().conflict,true);
 storage.removeItem(DANETKI_KEY);b.sync();assert.equal(b.get().phase,'intro');
});
test('failure to save is honest and playable; invalid local data cannot reveal an answer',()=>{
 const st=memory();st.setItem(DANETKI_KEY,'{"wrong":1}');const d=createDanetki({cards,storage:st});d.open();assert.equal(d.get().answer,'');
 const fail=createDanetki({cards,storage:{getItem:()=>null,setItem(){throw Error('quota')}}});fail.open();assert.equal(fail.get().phase,'playing');assert.equal(fail.get().storageOK,false);fail.act('dan-hint');assert.equal(fail.get().hintCount,1);
});
