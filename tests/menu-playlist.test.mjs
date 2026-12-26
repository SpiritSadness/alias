import {test} from 'node:test';import assert from 'node:assert/strict';
import {createMenuPlaylist} from '../src/services/menu-playlist.js';
class FakeMedia extends EventTarget{constructor(){super();this.paused=true;this.volume=0;this.src='';this.playCount=0;this.pauseCount=0;}play(){this.paused=false;this.playCount++;return Promise.resolve();}pause(){this.paused=true;this.pauseCount++;}removeAttribute(name){if(name==='src')this.src='';}load(){this.paused=true;this.loadCount=(this.loadCount||0)+1;}}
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

function mixer({tracks=Array.from({length:6},(_,i)=>track(i+1)),random=()=>0.42}={}){
 let time=0,id=0;const frames=new Map(),media=[];
 const p=createMenuPlaylist({tracks,random,makeMedia:()=>{const m=new FakeMedia();m.currentTime=0;media.push(m);return m;},
   now:()=>time,frame:fn=>{frames.set(++id,fn);return id;},cancelFrame:n=>frames.delete(n)});
 const step=(ms=100)=>{time+=ms;const q=[...frames.values()];frames.clear();q.forEach(fn=>fn());};
 const settleMs=async(ms=1800)=>{await settle();for(let i=0;i<ms;i+=100){step();await settle();}};
 return {p,media,step,settleMs,frames};
}
test('Default hub audio ramps softly, real-world crossfade is continuous and same-scene updates do not restart',async()=>{
 const {p,media,step,settleMs}=mixer();p.set({scene:'hub'});assert.equal(media.length,0);p.unlock();await settle();
 assert.equal(media[0].volume,0);step(200);assert.ok(media[0].volume>0&&media[0].volume<.1274);
 await settleMs();assert.ok(Math.abs(media[0].volume-.1274)<1e-9);
 const old=media[0];old.currentTime=55;p.set({scene:'alias'});await settle();
 assert.equal(media.length,2);const incoming=media[1];assert.notEqual(incoming.src,old.src);assert.equal(incoming.volume,0);
 for(let i=0;i<16;i++){step(100);assert.ok(old.volume+incoming.volume>0);assert.ok(old.volume+incoming.volume<=.1274+1e-9);}
 await settle();assert.ok(old.paused&&!incoming.paused);assert.ok(Math.abs(incoming.volume-.091728)<1e-9);
 const plays=incoming.playCount;incoming.currentTime=21;
 for(let i=0;i<20;i++){p.set({scene:'alias'});p.unlock();step(50);}
 assert.equal(incoming.playCount,plays);assert.equal(incoming.currentTime,21);
 p.set({quiet:true});await settleMs();assert.ok(Math.abs(incoming.volume-.05096)<1e-9);
 p.set({quiet:false});await settleMs();assert.ok(Math.abs(incoming.volume-.091728)<1e-9);
 p.set({scene:'hub'});await settleMs();assert.equal(media.length,2);assert.equal(old.currentTime,55);
 assert.ok(!old.paused&&incoming.paused);
});
test('Rapid world changes keep at most two voices and only the latest target, reversible back and mute never leak',async()=>{
 const {p,media,step,settleMs}=mixer();p.set({scene:'hub'});p.unlock();await settleMs();
 const hub=media[0];p.set({scene:'alias'});await settle();step(400);
 p.set({scene:'hub'});await settleMs();assert.ok(!hub.paused&&media[1].paused);assert.equal(hub.playCount,1);
 p.set({scene:'alias'});await settle();step(300);
 p.set({scene:'never'});p.set({scene:'danetki'});p.set({scene:'five'});
 for(let i=0;i<36;i++){step(100);await settle();assert.ok(media.length<=2);assert.ok(media.reduce((sum,m)=>sum+m.volume,0)>0);assert.ok(media.reduce((sum,m)=>sum+m.volume,0)<=.1274+1e-9);}
 assert.equal(media.filter(m=>!m.paused).length,1);
 const live=media.find(m=>!m.paused);p.set({scene:'five'});await settleMs();assert.equal(media.find(m=>!m.paused),live);
 p.set({scene:'spy'});await settle();step(200);p.set({sound:false});await settleMs();assert.ok(media.every(m=>m.paused&&m.volume===0));
 p.set({sound:true});await settleMs();assert.equal(media.filter(m=>!m.paused).length,1);
 p.set({visible:false});assert.ok(media.every(m=>m.paused&&m.volume===0));p.set({visible:true});await settleMs();
 assert.equal(media.filter(m=>!m.paused).length,1);p.stop();assert.ok(media.every(m=>m.paused&&m.volume===0));
});
test('Delayed decoder from cancelled world never becomes audible, newest scene resumes without extra slot',async()=>{
 const media=[];let finish;
 const p=createMenuPlaylist({tracks:[track(1),track(2),track(3)],frame:null,random:()=>0,makeMedia:()=>{
   const m=new FakeMedia();media.push(m);if(media.length===2)m.play=()=>new Promise(r=>{finish=()=>{m.paused=false;r();};});return m;
 }});
 p.set({scene:'hub'});p.unlock();await settle();const first=media[0];p.set({scene:'alias'});assert.equal(media.length,2);
 p.set({scene:'hub'});assert.ok(!first.paused);
 finish();await settle();await settle();assert.ok(media[1].paused&&media[1].volume===0&&!first.paused);
 p.set({scene:'danetki'});p.set({visible:false});finish();await settle();assert.ok(media.every(x=>x.paused&&x.volume===0));
});

// The result of a deferred in-place PWA update must not alter preferences or
// lose the world's position. Both incumbent media transports are detached.
test('PWA update suspends and unloads both decoders, even during trusted gestures; refusal restores the latest world position',async()=>{
 const {p,media,step,settleMs}=mixer();p.set({scene:'hub'});p.unlock();await settleMs();
 p.set({scene:'alias'});await settle();step(500);assert.equal(media.length,2);
 const alias=media[1],aliasSource=alias.src;alias.currentTime=21;
 p.suspendForUpdate(true);assert.ok(media.every(m=>m.paused&&m.volume===0&&!m.src&&m.loadCount===1));
 const plays=media.reduce((sum,m)=>sum+m.playCount,0);p.set({quiet:true});p.unlock();await settleMs();
 assert.equal(media.reduce((sum,m)=>sum+m.playCount,0),plays);assert.ok(media.every(m=>!m.src));
 p.suspendForUpdate(true);assert.ok(media.every(m=>m.loadCount===1));
 p.suspendForUpdate(false);await settleMs();const live=media.find(m=>!m.paused);
 assert.equal(live.src,aliasSource);assert.equal(live.currentTime,21);assert.ok(Math.abs(live.volume-.05096)<1e-9);
 assert.equal(media.filter(m=>!m.paused).length,1);p.set({sound:false});p.suspendForUpdate(true);p.suspendForUpdate(false);await settleMs();
 assert.ok(media.every(m=>m.paused&&m.volume===0&&!m.src));
});

test('All twelve games reserve a distinct hub recording; no adjacent collision after bag wrap/return',async()=>{
 const {p,media,settleMs}=mixer({random:()=>0.42});
 p.set({scene:'hub'});p.unlock();await settleMs();
 const selected=()=>media.find(m=>!m.paused)?.src;
 const home=selected();
 for(const id of ['alias','tod','never','danetki','five','spy','croc','who','truths','twenty','assoc','choice']){
   p.set({scene:id});await settleMs();assert.notEqual(selected(),home,id);
   const live=selected();p.set({scene:id});await settleMs();assert.equal(selected(),live);
   p.set({scene:'hub'});await settleMs();assert.equal(selected(),home);
 }
 // Direct cross-game browser history may revisit an allocated recording.
 for(const id of ['alias','five','spy','croc','who','alias','twenty','alias']){
   const prior=selected();p.set({scene:id});await settleMs();assert.notEqual(selected(),prior,id);
 }
});
