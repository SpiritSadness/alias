// Actual Alias dictionary and Settings in two ordinary local browser windows.
// Delay only dictionary-chunk delivery or preference notification, not real data.
import assert from 'node:assert/strict';
import path from 'node:path';import fs from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {createInitialDraft,createNewGame} from '../src/engine/game-state.js';
import {prepareTurnState,attachWordState,applyAnswerState,finishTurnState} from '../src/engine/turn-engine.js';
import {WORDS} from '../words.js';
import {isAliasWord} from '../game-rules.js';
const out=process.env.FAMILY_DEFINITION_EVIDENCE;if(out)await fs.mkdir(out,{recursive:true});
const {server,url}=await startDistServer(),origin=new URL(url).origin;
let browser,pass=0;
const adult=WORDS.find(w=>w.category==='adult'&&isAliasWord(w));
function fixture(words){const d=createInitialDraft();Object.assign(d,{playStyle:'versus',mode:'custom',scoreMode:'round',roundCount:2,skipPenalty:0,teams:[{id:'a',name:'А',players:['Анна','Вера']},{id:'b',name:'Б',players:['Борис','Дима']}]});const game=createNewGame({draft:d,random:()=>0,uuid:()=>`family-definition-test-${words[0].family}`});for(const word of words){prepareTurnState(game,1000);attachWordState(game,word,{now:1001});assert.equal(applyAnswerState(game,'correct',1002).status,'ok');assert.ok(finishTurnState(game));}return game;}
const safe=WORDS.find(w=>w.text==='магнит'),neutral=WORDS.find(w=>w.text==='чернила');assert.ok(adult&&safe&&neutral);
try {browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
for(const kind of ['ordinary-event','delayed-load','already-open','read-failure','adult-held','idle-io']){
 if(process.argv[2]&&kind!==process.argv[2])continue;
 const c=await browser.newContext({viewport:{width:393,height:873},locale:'ru-RU',hasTouch:true,isMobile:true,reducedMotion:'reduce',serviceWorkers:'block'}),errs=[],external=[];
 await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():(external.push(r.request().url()),r.abort()));
 await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1',JSON.stringify(['Анна','Борис','Вера','Дима'].map((name,i)=>({name,id:'seat-'+i,slot:i}))));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-family-choice-v1','0');}window.Capacitor={isNativePlatform:()=>true,Plugins:{App:{addListener:async()=>({remove:async()=>{}})}}};window.holdFamilyEvents=false;window.heldFamily=[];for(const [target,event]of [[window,'storage'],[window,'focus'],[document,'visibilitychange']])target.addEventListener(event,e=>{if(window.holdFamilyEvents){if(event==='storage')window.heldFamily.push(e.key);e.stopImmediatePropagation();}},true);});
 const fresh=async()=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.setDefaultTimeout(10000);await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');return p;};
 const a=await fresh(),b=await fresh(),tap=async(p,act,qual='')=>p.locator('[data-action='+JSON.stringify(act)+']'+qual+':visible').first().tap();
 const toggle=async()=>{await tap(b,'open-unify-settings');await b.locator('[data-section=game]:visible').tap();await tap(b,'toggle-app-setting','[data-setting=hideAdult]');await b.locator('#unify-settings-dialog [data-action=close-dialog]:visible').tap();};
 const meanings=a.locator('#definition-body > p:not(.definition-source)'),dialog=a.locator('#definition-dialog[open]');
 const open=async word=>{const drawer=a.locator('.alias-review-drawer');if(!await drawer.evaluate(d=>d.open))await drawer.locator('summary').tap();await a.locator('[data-action=open-definition][data-word='+JSON.stringify(word.text)+']:visible').first().tap();await dialog.waitFor();};
 const count=async n=>a.waitForFunction(n=>document.querySelector('#definition-dialog[open]')&&document.querySelectorAll('#definition-body > p:not(.definition-source)').length===n&&!document.querySelector('#definition-body')?.textContent.includes('Загружаем'),n);
 const shot=async n=>{if(out)await a.screenshot({path:path.join(out,kind+'-'+n+'.png'),animations:'disabled'});};
 let release;
 try {
  const word=kind==='adult-held'?adult:safe;
  await a.evaluate(async g=>{const s=await import('./storage.js?v=101');g._rev=(await s.getGameRecord()).revision;const saved=await s.saveGame(g,{replace:true});await s.saveSession({view:'game',gameRev:saved._rev,savedAt:Date.now()+100});localStorage.removeItem('alias-session-v4');},fixture([word,neutral]));await a.reload();await a.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  if(kind==='delayed-load'){
   let start;const hold=new Promise(r=>release=r),requested=new Promise(r=>start=r);await a.route('**/definitions.js?*',async r=>{start();await hold;await r.continue();});
   await a.evaluate(()=>{window.holdFamilyEvents=true;window.observedDefinitionLeak=false;new MutationObserver(()=>{if(/Крим\. жарг\.|Жарг\. нарк\./iu.test(document.querySelector('#definition-body')?.textContent||''))window.observedDefinitionLeak=true;}).observe(document,{subtree:true,childList:true,characterData:true});});
   await open(word);await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('Dictionary was not requested')),5000))]);await toggle();await a.waitForFunction(()=>window.heldFamily.includes('unify-family-choice-v1'));assert.equal(await a.evaluate(()=>localStorage.getItem('unify-family-choice-v1')),'1');release();await count(1);assert.equal(await a.evaluate(()=>window.observedDefinitionLeak),false);await shot('filtered-after-load');
  } else if(kind==='idle-io'){
   await a.evaluate(()=>{window.familyReads=0;const get=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==='unify-family-choice-v1')window.familyReads++;return get.call(this,k);};});
   await a.waitForTimeout(720);const idle=await a.evaluate(()=>window.familyReads);assert.equal(idle,0,'closed modal adds no family-policy polling');
   await open(word);await count(2);await a.evaluate(()=>{window.familyReads=0;window.definitionMutations=0;new MutationObserver(()=>window.definitionMutations++).observe(document.querySelector('#definition-body'),{childList:true,subtree:true,characterData:true});});
   await a.waitForTimeout(720);const stable=await a.evaluate(()=>({reads:window.familyReads,mutations:window.definitionMutations}));assert.ok(stable.reads>=4&&stable.reads<=7,'one authoritative read per 120ms tick');assert.equal(stable.mutations,0,'unchanged policy never repaints definition text');
   await a.evaluate(()=>{window.holdFamilyEvents=true;window.definitionMutations=0;});await toggle();await count(1);const after=await a.evaluate(()=>window.definitionMutations);assert.equal(after,1,'policy transition updates the body once');await a.waitForTimeout(400);assert.equal(await a.evaluate(()=>window.definitionMutations),after);await shot('stable');console.log('PASS family I/O/paint observed',JSON.stringify({idle,stable,transitionMutations:after}));
  } else {
   await open(word);if(kind!=='adult-held')await count(2);else await a.waitForFunction(()=>!document.querySelector('#definition-body')?.textContent.includes('Загружаем'));
   if(kind==='ordinary-event'){
    await toggle();await dialog.waitFor({state:'hidden'});await open(word);await count(1);await shot('ordinary-reopen');
   }else if(kind==='already-open'){
    await a.evaluate(()=>window.holdFamilyEvents=true);await toggle();await a.waitForFunction(()=>window.heldFamily.includes('unify-family-choice-v1'));await count(1);assert.equal(await a.locator('#definition-title').innerText(),'магнит');await shot('filtered-in-place');await toggle();await count(2);await shot('ordinary-restored');
   }else if(kind==='read-failure'){
    await a.evaluate(()=>{window.originalFamilyRead=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==='unify-family-choice-v1')throw new DOMException('Injected unavailable preference read','SecurityError');return window.originalFamilyRead.call(this,k);};});await count(1);await shot('fail-closed');await a.evaluate(()=>Storage.prototype.getItem=window.originalFamilyRead);await count(2);assert.equal(await a.evaluate(()=>localStorage.getItem('unify-family-choice-v1')),'0');
   }else if(kind==='adult-held'){
    await a.evaluate(()=>window.holdFamilyEvents=true);await toggle();await a.waitForFunction(()=>window.heldFamily.includes('unify-family-choice-v1'));await dialog.waitFor({state:'hidden'});await a.locator('#family-held-note').waitFor();assert.equal(await a.locator('#app').getByText(word.text,{exact:true}).count(),0);await shot('held');
   }
  }
  if(kind!=='adult-held'&&kind!=='already-open'&&kind!=='read-failure'){assert.equal(await meanings.count(),1);assert.doesNotMatch(await meanings.innerText(),/Крим\. жарг\.|Жарг\. нарк\./iu);}
  assert.deepEqual(errs,[]);assert.deepEqual(external,[]);pass++;console.log('PASS family definition',kind);
 } finally {release?.();await c.close();}
}
} finally {await browser?.close();server.closeAllConnections();server.close();}
console.log('Family definition scenarios passed',pass);
