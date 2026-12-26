import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {createInitialDraft,createNewGame} from '../src/engine/game-state.js';
import {prepareTurnState,attachWordState,applyAnswerState,finishTurnState,applyNewRoundState,applyTimeoutState,applyLastWordState} from '../src/engine/turn-engine.js';
const {server,url}=await startDistServer(process.env.ALIAS_ROUND_DIST);
const out=process.env.ALIAS_ROUND_OUT;
if(out)await fs.mkdir(out,{recursive:true});
let seq=0;
function make(round=true,penalty=0){
  const draft=createInitialDraft();
  Object.assign(draft,{mode:'custom',playStyle:'versus',scoreMode:round?'round':'target',roundCount:2,targetScore:5,skipPenalty:penalty,tieMode:'round'});
  draft.teams=[{id:'p',name:'Пушистики',players:['Маша','Паша']},{id:'b',name:'Бенгалы',players:['Вася','Саша']}];
  return createNewGame({draft,random:()=>0,uuid:()=>`review-e2e-${++seq}`});
}
function turn(game,items,last=null){
  prepareTurnState(game,1000);
  for(const [text,type] of items){
    attachWordState(game,{text,family:text.toLowerCase(),category:'nature'},{now:1001});
    assert.equal(applyAnswerState(game,type,1002).status,'ok');
  }
  if(last){attachWordState(game,{text:last,family:last.toLowerCase(),category:'nature'},{now:1001});
    assert.ok(applyTimeoutState(game,999999));assert.ok(applyLastWordState(game,game.activeTeam));}
  assert.ok(finishTurnState(game));
}
const round=make(true,1);
turn(round,[['Рыбак','skip'],['Берег','correct']], 'Лампа');
turn(round,[['Кусочек','correct'],['Мусор','correct'],['Берёза','correct']]);
assert.equal(round.phase,'roundResult');
const last=make(true,0);
turn(last,[['Мост','correct']]);turn(last,[['Лес','skip']]);applyNewRoundState(last,10000);
turn(last,[['Гитара','correct']]);turn(last,[['Кружка','skip']]);
assert.equal(last.phase,'roundTie');
const point=make(false,1);
turn(point,[['Снег','skip']]);
turn(point,[['Лист','correct'],['Зонт','correct'],['Луна','correct'],['Солнце','correct'],['Костёр','skip']]);
assert.equal(point.phase,'round');
const pointTie=make(false,0);
turn(pointTie,['Кот','Кит','Лев','Тигр','Волк'].map(w=>[w,'correct']));
turn(pointTie,['Ёж','Заяц','Лиса','Лось','Сова'].map(w=>[w,'correct']));
assert.equal(pointTie.phase,'gameTie');
let browser;
async function withPage(width,height,fixture,action){
  const c=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  const faults=[];
  await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await c.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true,Plugins:{App:{addListener:async()=>({remove:async()=>{}})}}};localStorage.setItem('unify-company-v1',JSON.stringify(['Маша','Паша','Вася','Саша'].map(name=>({name}))));localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-family-choice-v1','1');});
  const p=await c.newPage();p.on('pageerror',e=>faults.push(e.message));
  const select=(a)=>p.locator('[data-action='+JSON.stringify(a)+']:visible').first();
  const tap=async(a)=>{await select(a).scrollIntoViewIfNeeded();await select(a).tap();};
  const read=()=>p.evaluate(async()=>{const s=await import('./storage.js?v=93');return {record:await s.getGameRecord(),matches:await s.getMatchHistory(),seen:[...await s.getSeen()]};});
  const wait=async(pred,msg)=>{const end=Date.now()+15000;while(Date.now()<end){const s=await read();if(pred(s))return s;await p.waitForTimeout(70);}throw new Error(msg+' '+JSON.stringify(await read()));};
  const drawer=()=>p.locator('.alias-review-drawer');
  const open=async()=>{const q=drawer().locator('summary');await q.scrollIntoViewIfNeeded();if(!await drawer().evaluate(e=>e.open))await q.tap();await p.waitForFunction(()=>document.querySelector('.alias-review-drawer')?.open);};
  const clickWord=async(text)=>{const q=p.locator('[data-action=set-completed-word][data-word='+JSON.stringify(text)+']');assert.equal(await q.count(),1,text+' is not editable');await q.scrollIntoViewIfNeeded();await q.tap();};
  try{
    await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
    if(fixture){
      await p.evaluate(async g=>{const s=await import('./storage.js?v=93');g._rev=(await s.getGameRecord()).revision;const saved=await s.saveGame(g,{replace:true});await s.saveSession({view:'game',gameRev:saved._rev,savedAt:Date.now()});},fixture);
      await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
      await drawer().waitFor();
    }
    await action({p,tap,select,read,wait,drawer,open,clickWord});
    assert.deepEqual(faults,[]);
  }finally{await c.close();}
}
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 await withPage(393,873,null,async({p,tap,select,read,wait,open,clickWord,drawer})=>{
   // Real hub entry, setup, turn actions, full round, edit, continue.
   await tap('open-alias');await tap('new-game');
   await p.locator('[data-action=setup-step][data-step="1"]').tap();
   await p.locator('[data-action=set-mode][data-value=custom]').tap();
   await p.locator('[data-action=set-score-mode][data-value=round]').tap();
   await p.locator('[data-action=set-skip-penalty][data-value="0"]').tap();
   await p.locator('[data-action=setup-step][data-step="2"]').tap();
   await tap('start-game');await tap('start-turn');await select('skip').waitFor();await p.waitForTimeout(220);
   const first=(await read()).record.game;
   const edited=first.word.text;
   await tap('skip');await wait(s=>s.record.game.actions?.length===1,'first skip');
   await tap('pause-timer');await wait(s=>s.record.game.timer?.paused,'paused');await tap('end-turn');
   await select('next-turn').waitFor();await tap('next-turn');await tap('start-turn');await select('correct').waitFor();await p.waitForTimeout(220);
   await tap('correct');await wait(s=>s.record.game.actions?.length===1,'second correct');
   await tap('pause-timer');await wait(s=>s.record.game.timer?.paused,'paused');await tap('end-turn');
   const before=await wait(s=>s.record.game.phase==='roundResult','round completed');await open();
   assert.ok(await p.locator('.completed-review-turn').count()>=2);
   await clickWord(edited);
   const after=await wait(s=>s.record.game.teams[first.activeTeam].score===before.record.game.teams[first.activeTeam].score+1,'round score changed');
   assert.equal(after.record.game.roundHistory.length,1);assert.deepEqual(after.record.game.matchWords,before.record.game.matchWords);
   assert.equal(await drawer().evaluate(e=>e.open),true);
   if(out){await p.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'));await p.screenshot({path:path.join(out,'round-real-edited.png'),animations:'disabled'});}
   await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await drawer().waitFor();await open();
   const reloaded=await read();assert.equal(reloaded.record.game.turnHistory[0].words.find(w=>w.text===edited).status,'guessed');
   await clickWord(edited);await wait(s=>s.record.game.teams[first.activeTeam].score===before.record.game.teams[first.activeTeam].score,'revert after reload');
   await tap('new-round');await select('start-turn').waitFor();
   const next=await wait(s=>s.record.game.phase==='handoff','next round');
   assert.equal(next.record.game.roundNumber,2);assert.equal(next.record.game.roundHistory.length,1);assert.deepEqual(next.record.game.teams.map(t=>t.score),next.record.game.teams.map(()=>0));
   assert.equal(await p.locator('[data-action=set-completed-word]').count(),0);
   console.log('PASS real hub→round edit→reload→next round');
 });
 for(const [w,h] of [[393,873],[320,568]]){
  await withPage(w,h,round,async({p,read,wait,open,clickWord,drawer})=>{
   await open();const before=await read();assert.equal(await p.locator('[data-action=set-completed-word]').count(),5);
   const q=p.locator('[data-action=set-completed-word][data-word="Рыбак"]');
   await q.scrollIntoViewIfNeeded();
   const geom=await q.evaluate(el=>{let b=el.getBoundingClientRect();return {w:b.width,h:b.height,hit:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),scroll:document.documentElement.scrollWidth,width:innerWidth};});
   assert.ok(geom.w>=47.5&&geom.h>=47.5&&geom.hit&&geom.scroll<=geom.width+1,JSON.stringify(geom));
   // Queue two identical desired-state clicks before the DOM can update.
   await q.evaluate(el=>{el.click();el.click();});
   const first=await wait(s=>s.record.game.teams[0].score===before.record.game.teams[0].score+2,'penalty edit');
   await p.waitForTimeout(250);assert.equal((await read()).record.revision,first.record.revision);
   assert.equal(first.record.game.roundHistory.length,1);
   await clickWord('Рыбак');await wait(s=>s.record.game.teams[0].score===before.record.game.teams[0].score,'revert penalty');
   await p.locator('[data-action=set-completed-last-word][data-index="-1"]').tap();
   await wait(s=>s.record.game.teams[0].score===before.record.game.teams[0].score-1,'last award');
   await p.locator('[data-action=set-completed-last-word][data-index="0"]').tap();
   await wait(s=>s.record.game.teams[0].score===before.record.game.teams[0].score,'restore last award');
   await p.locator('[data-action=open-definition][data-word="Рыбак"]').tap();await p.locator('#definition-dialog[open]').waitFor();await p.keyboard.press('Escape');
   assert.equal(await drawer().evaluate(e=>e.open),true);
   if(w===320){
    await p.evaluate(()=>{let es=[...document.querySelectorAll('.alias-results-layout :is(h1,h3,button,summary,span,strong,p)')];let fs=es.map(e=>parseFloat(getComputedStyle(e).fontSize));es.forEach((e,i)=>e.style.fontSize=2*fs[i]+'px');});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await q.scrollIntoViewIfNeeded();assert.ok((await q.boundingBox()).height>=47.5);
   }
   if(out){await p.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'));await p.screenshot({path:path.join(out,`round-fixture-${w}.png`),animations:'disabled'});}
   console.log('PASS actual penalty/last-word/definition and geometry',w,h);
  });
 }
 for(const penalty of [0,1]){
  const legacy=make(true,penalty);
  turn(legacy,[['Рыбак','skip'],['Берег','correct']]);
  turn(legacy,[['Мусор','correct']]);
  legacy.skipPenalty=String(penalty);
  await withPage(393,873,legacy,async({read,wait,open,clickWord,drawer})=>{
   const loaded=await read();
   assert.equal(loaded.record.game.skipPenalty,penalty);
   assert.deepEqual(loaded.record.game.teams.map(t=>t.score),legacy.teams.map(t=>t.score));
   assert.deepEqual(loaded.record.game.roundHistory,legacy.roundHistory);
   await open();await clickWord('Рыбак');
   await wait(s=>s.record.game.teams[0].score===legacy.teams[0].score+1+penalty,'legacy numerical correction');
   assert.equal(await drawer().evaluate(e=>e.open),true);
   await clickWord('Рыбак');
   await wait(s=>s.record.game.teams[0].score===legacy.teams[0].score,'legacy reverse correction');
   console.log('PASS saved legacy string penalty',penalty,'canonicalized without modifying scores');
  });
 }
 const malformed=structuredClone(round);malformed.skipPenalty='2';
 await withPage(393,873,malformed,async({p,read,open})=>{
   const loaded=await read();
   assert.equal(loaded.record.game.skipPenalty,'2');
   assert.deepEqual(loaded.record.game.roundHistory,malformed.roundHistory);
   await open();
   assert.equal(await p.locator('[data-action=set-completed-word],[data-action=set-completed-last-word]').count(),0);
   assert.ok(await p.locator('[data-action=open-definition][data-word="Рыбак"]').count());
   console.log('PASS malformed legacy penalty remains a safe readable review');
 });
 const ambiguous=make(true,1);
 turn(ambiguous,[['Рыбак','skip']]);turn(ambiguous,[['Мусор','skip'],['Берёза','correct']]);
 // A genuinely legacy record has no occurrence IDs. Fresh same-text rows
 // intentionally retain separate IDs and must remain safely editable.
 for(const row of [...ambiguous.actions,...ambiguous.turnWords,...ambiguous.lastSummary.words,...ambiguous.turnHistory.flatMap(t=>t.words)])delete row.occurrenceId;
 ambiguous.actions[1].word='Мусор';ambiguous.turnWords[1].text='Мусор';
 ambiguous.lastSummary.words[1].text='Мусор';ambiguous.turnHistory.at(-1).words[1].text='Мусор';
 await withPage(393,873,ambiguous,async({p,read,open})=>{
   const loaded=await read();
   assert.deepEqual(loaded.record.game.roundHistory,ambiguous.roundHistory);
   assert.deepEqual(loaded.record.game.teams.map(t=>t.score),ambiguous.teams.map(t=>t.score));
   await open();
   assert.equal(await p.locator('[data-action=set-completed-word],[data-action=set-completed-last-word]').count(),0);
   assert.ok(await p.locator('[data-action=open-definition][data-word="Мусор"]').count());
   console.log('PASS ambiguous legacy same-display-text occurrences remain safely read-only');
 });
 await withPage(393,873,last,async({p,read,wait,open,clickWord,drawer})=>{
   await open();assert.equal(await p.locator('[data-action=set-completed-word][data-word="Мост"]').count(),0);
   const before=await read();
   // Force the historic-result write to fail. The score + revision must not commit.
   await p.evaluate(()=>{const original=IDBObjectStore.prototype.put;window.__restorePut=()=>{IDBObjectStore.prototype.put=original;};IDBObjectStore.prototype.put=function(value,key){if(key==='match-history-v1')throw new Error('test-history-abort');return original.call(this,value,key);};});
   await clickWord('Гитара');await p.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('test-history-abort'));
   const unchanged=await read();assert.deepEqual(unchanged.record,before.record);assert.deepEqual(unchanged.matches,before.matches);
   await p.evaluate(()=>window.__restorePut());await open();await clickWord('Гитара');
   const win=await wait(s=>s.record.game.phase==='roundFinished'&&s.matches.length===1,'final win and history');
   assert.equal(win.matches[0].winnerIndex,win.record.game.roundHistory[0].winnerIndex);assert.equal(win.record.game.roundHistory.length,2);
   assert.equal(await drawer().evaluate(e=>e.open),true);
   if(out){await p.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'));await p.screenshot({path:path.join(out,'round-final-win.png'),animations:'disabled'});}
   await clickWord('Гитара');
   const tie=await wait(s=>s.record.game.phase==='roundTie'&&s.matches.length===0,'reopened tie, history removed');
   assert.deepEqual(tie.record.game.roundHistory,before.record.game.roundHistory);
   await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await drawer().waitFor();await open();
   await clickWord('Гитара');await wait(s=>s.record.game.phase==='roundFinished'&&s.matches.length===1,'final re-edit after tie reload');
   console.log('PASS final round correction and atomic abort/upsert/remove');
 });
 await withPage(393,873,point,async({p,read,wait,open,clickWord})=>{
   await open();await p.locator('[data-action=toggle-round-word][data-word="Костёр"]').tap();
   const win=await wait(s=>s.record.game.phase==='finished'&&s.matches.length===1,'points final from turn correction');
   assert.equal(win.record.game.teams[1].score,5);
   await open();await clickWord('Костёр');
   const opened=await wait(s=>s.record.game.phase==='round'&&s.matches.length===0,'points reopen and archive removal');
   assert.equal(opened.record.game.teams[1].score,3);
   await open();await p.locator('[data-action=toggle-round-word][data-word="Костёр"]').tap();
   await wait(s=>s.record.game.phase==='finished'&&s.matches.length===1,'points final again');
   console.log('PASS points threshold correction and archive consistency');
 });
 await withPage(393,873,pointTie,async({p,read,wait,open,clickWord})=>{
   await open();await clickWord('Сова');const win=await wait(s=>s.record.game.phase==='finished'&&s.matches.length===1,'point tie to winner');
   assert.equal(win.matches[0].winnerIndex,0);
   await clickWord('Сова');await wait(s=>s.record.game.phase==='gameTie'&&s.matches.length===0,'point winner to tie');
   console.log('PASS point tie→winner→tie');
 });
}finally{await browser?.close();server.closeAllConnections();server.close();}
