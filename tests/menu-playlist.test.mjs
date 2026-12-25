import {test} from 'node:test';import assert from 'node:assert/strict';
import {createMenuPlaylist} from '../src/services/menu-playlist.js';
class FakeMedia extends EventTarget{constructor(){super();this.paused=true;this.volume=0;this.src='';this.playCount=0;this.pauseCount=0;}play(){this.paused=false;this.playCount++;return Promise.resolve();}pause(){this.paused=true;this.pauseCount++;}}
const track=(id)=>({src:'./assets/menu-music/mock-'+id+'.ogg',license:'CC0-1.0'});
const settle=async()=>{await Promise.resolve();await Promise.resolve();};
test('Empty or remote/protected references do not create or start media',()=>{
 let made=0;const p=createMenuPlaylist({tracks:[{src:'https://remote.test/song.ogg',license:'CC0-1.0'},{src:'./assets/menu-music/restricted.ogg',license:'CC-BY'}],makeMedia:()=>{made++;return new FakeMedia();}});p.set({menu:true});p.unlock();assert.equal(made,0);assert.equal(p.available,false);
});
test('Local menu-only playback after gesture respects background, mute, master and independent music volume',async()=>{
 const m=new FakeMedia();const p=createMenuPlaylist({tracks:[track(1),track(2)],makeMedia:()=>m,frame:null});p.set({menu:true});assert.equal(m.playCount,0);p.unlock();await settle();assert.ok(!m.paused&&m.volume>0);const src=m.src,volume=m.volume;
 p.set({music:70});await settle();assert.ok(m.volume>volume);p.set({master:0});assert.ok(m.paused&&m.volume===0);p.set({master:80});await settle();assert.equal(m.src,src);assert.ok(!m.paused);
 p.set({visible:false});assert.ok(m.paused);p.set({visible:true});await settle();assert.ok(!m.paused);p.set({menu:false});assert.ok(m.paused);p.set({enabled:false,menu:true});assert.ok(m.paused);p.set({enabled:true});await settle();assert.ok(!m.paused);p.set({sound:false});assert.ok(m.paused&&m.volume===0);
});
test('Shuffle uses every available track once and avoids a boundary repeat',async()=>{
 const m=new FakeMedia();const p=createMenuPlaylist({tracks:[track(1),track(2),track(3)],makeMedia:()=>m,random:()=>0,frame:null});p.set({menu:true});p.unlock();await settle();let seen=[];
 for(let i=0;i<5;i++){seen.push(m.src);m.paused=true;m.dispatchEvent(new Event('ended'));await settle();}
 assert.equal(new Set(seen.slice(0,3)).size,3);assert.notEqual(seen[2],seen[3]);
});
test('Autoplay rejection is silent and requires another gesture; a delayed play cannot leak into a game',async()=>{
 const m=new FakeMedia(),p=createMenuPlaylist({tracks:[track(1)],makeMedia:()=>m,frame:null});let reject=true,finish;
 m.play=()=>reject?Promise.reject(Error('NotAllowedError')):new Promise(r=>{finish=()=>{m.paused=false;r();};});p.set({menu:true});p.unlock();await settle();assert.ok(m.paused);reject=false;p.set({music:50});await settle();assert.equal(finish,undefined);p.unlock();p.set({menu:false});finish();await settle();assert.ok(m.paused&&m.volume===0);
});

test('Rapid off/on or background/foreground during a pending play retries a benign abort',async()=>{
 const m=new FakeMedia(),p=createMenuPlaylist({tracks:[track(1)],makeMedia:()=>m,frame:null});let reject,attempts=0;
 m.play=()=>{attempts++;return attempts===1?new Promise((resolve,r)=>{reject=r;}):(m.paused=false,Promise.resolve());};
 p.set({menu:true});p.unlock();assert.equal(attempts,1);p.set({visible:false});p.set({visible:true});reject(Error('AbortError'));await settle();await settle();assert.equal(attempts,2);assert.ok(!m.paused&&m.volume>0);
});
