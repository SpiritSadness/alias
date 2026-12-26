import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPartyGamesController } from '../src/controllers/party-games-controller.js';
import { renderTodPlayView } from '../src/ui/unify-view.js';
import { renderHomeView } from '../src/ui/home-view.js';
import { renderSetupView } from '../src/ui/setup-view.js';
import { renderInfoDialogShell } from '../src/ui/dom.js';
import { getWordDefinitions,loadDefinitions } from '../src/services/definitions-loader.js';
import { createWordPool } from '../src/services/word-pool.js';
import { createInitialDraft } from '../src/engine/game-state.js';
import { WORDS } from '../words.js';
import { BANK } from '../word-bank.js';
import { TOD_PROMPTS } from '../src/data/tod-prompts.js';

const memory = () => { const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}; };

test('CC02: a fant can be exchanged or declined without claiming completion; skip stops timer and advances once', async ()=>{
 const c=createPartyGamesController({getView:()=> 'tod-play',storage:memory()});
 const action=(a,kind='truth')=>c.handleAction({action:a,root:{querySelector:()=>null},button:{dataset:{kind}}});
 await action('tod-pick');
 const original=c.tod.promptId;
 await action('tod-skip-fant'); // stale attempt on truth is inert
 assert.equal(c.tod.promptId,original);
 await action('tod-fant');
 const first=c.tod.promptId, turn=c.tod.turnCount;
 const html=renderTodPlayView({tod:c.tod,companyPlayers:[{name:'А'},{name:'Б'}]});
 assert.match(html,/data-action="tod-skip-fant"/);
 assert.match(html,/data-action="tod-swap"[\s\S]*Другой фант/);
 await action('tod-swap');
 assert.equal(c.tod.promptKind,'fant');
 assert.notEqual(c.tod.promptId,first);
 assert.equal(c.tod.turnCount,turn);
 await action('tod-toggle-action-timer');
 assert.equal(c.tod.timerRunning,true);
 await action('tod-skip-fant');
 assert.equal(c.tod.turnCount,turn+1);
 assert.equal(c.tod.promptKind,'');
 assert.equal(c.tod.timerRunning,false);
 await action('tod-skip-fant');
 assert.equal(c.tod.turnCount,turn+1);
 assert.match(TOD_PROMPTS.fants.find(x=>x.id==='fn2_35').text,/Если не помнишь ни одной/);
});

test('CC04: curated family explanations are neutral, retain original full dictionary outside family mode; unrelated terms unchanged',async()=>{
 const raw=await loadDefinitions();
 for(const family of ['магнит','пластилин','кочегар','вышка','мох','чернила','шило','пацан','мясорубка']){
  assert.equal(raw[family].length,2,family);
  assert.deepEqual(await getWordDefinitions(family,{getHideAdult:()=>true}),[raw[family][0]],family);
  assert.deepEqual(await getWordDefinitions(family,{getHideAdult:()=>false}),raw[family],family);
 }
 for(const family of ['виноград','гитлеровец','молокосос','лимонад','книга','язык','спирт']) {
  assert.deepEqual(await getWordDefinitions(family,{getHideAdult:()=>true}),raw[family],family);
 }
 let changed=false;
 const pending=getWordDefinitions('магнит',{getHideAdult:()=>changed});
 changed=true;
 assert.equal((await pending).length,1);
 assert.deepEqual(await getWordDefinitions('constructor'),[]);
});

test('CC04: dictionary policy unavailable or unknown fails closed without altering ordinary raw meanings',async()=>{
 const raw=await loadDefinitions();
 assert.deepEqual(await getWordDefinitions('магнит',{getHideAdult:()=>{throw Error('preferences unavailable')}}),[raw['магнит'][0]]);
 assert.deepEqual(await getWordDefinitions('магнит',{getHideAdult:()=>undefined}),[raw['магнит'][0]]);
 assert.deepEqual(await getWordDefinitions('магнит',{getHideAdult:()=>false}),raw['магнит']);
 assert.deepEqual(await getWordDefinitions('магнит',{getHideAdult:()=>true}),[raw['магнит'][0]]);
});

test('CC06/08/09: classic goal is not misprinted; family label matches settings; native install disclosure absent',()=>{
 const pool=createWordPool(WORDS);
 for(const targetScore of [20,30,50,75]) {
  const draft={...createInitialDraft(),setupStep:1,mode:'classic',targetScore,playStyle:'pairs'};
  const html=renderSetupView({draft,wordPool:pool});
  assert.doesNotMatch(html,/до(?:\s|&nbsp;)*30(?:\s|&nbsp;)*оч\./);
 }
 const home=renderHomeView({game:{phase:'round',teams:[{name:'А',score:0,turns:0}],activeTeam:0,targetScore:30},familyHeld:true});
 assert.match(home,/выключите «Скрывать темы 18\+»/);
 assert.doesNotMatch(renderInfoDialogShell(''),/guide-install|install-panel|Установка на телефон/);
 assert.match(renderInfoDialogShell('<p>Добавить на главный экран</p>'),/guide-install[\s\S]*Добавить на главный экран/);
});

test('five targeted Alias category corrections preserve duplicate-free IDs and sync the canonical JSON',async()=>{
 const mirror=JSON.parse(await readFile(new URL('../word-bank.json',import.meta.url),'utf8'));
 assert.deepEqual(BANK,mirror);
 const expected={штраф:'life',улика:'life',виновник:'life',гидрозатвор:'tech',теракт:'life'};
 for(const [text,category] of Object.entries(expected)) {
  const word=WORDS.find(w=>w.text===text);
  assert.ok(word,text);assert.equal(word.category,category);assert.equal(word.family,text);
 }
 assert.equal(WORDS.length,5431);
 assert.equal(new Set(WORDS.map(w=>w.id)).size,WORDS.length);
});
