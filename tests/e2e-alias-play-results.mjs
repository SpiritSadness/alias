// Real hub → Alias → start → answer → pause → review/edit/definition/next,
// plus engine-built fixtures for the less common legitimate endings.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {findChromeExecutable, startDistServer} from './e2e-smoke.mjs';
globalThis.document ||= {documentElement:{dataset:{}},body:{classList:{toggle(){},remove(){}}}};
globalThis.localStorage ||= {getItem:()=>null,setItem(){}};
const {createInitialDraft,createNewGame}=await import('../src/engine/game-state.js');
const {beginCountdownState,prepareTurnState,attachWordState,applyAnswerState,applyTimeoutState,applyLastWordState,finishTurnState,applyNewRoundState,applyStartTiebreakState,prepareSuddenWordState,applyFinishDrawState}=await import('../src/engine/turn-engine.js');
const {server,url}=await startDistServer(process.env.UNIFY_ALIAS_PLAY_DIST);
const out=process.env.UNIFY_ALIAS_PLAY_OUT;
if(out)await fs.mkdir(out,{recursive:true});
const dpr=Number(process.env.UNIFY_ALIAS_PLAY_DPR||1);
let seq=0;
const demoWords=['Костёр','Зонт','Снежинка','Кружка','Лампа','Гитара','Подарок','Шарф'];
let demoIndex=0;
function draft(style='versus',long=false,round=true){
 const d=createInitialDraft();
 d.mode='custom'; d.playStyle=style; d.scoreMode=round?'round':'target'; d.roundCount=2;d.targetScore=5;d.skipPenalty=0;d.tieMode='round';d.roundSeconds=60;
 d.teams=[{id:'p',name:long?'Очень длинное название команды Пушистики с хвостиками':'Пушистики',players:['Маша','Паша']},{id:'b',name:long?'Бенгальские котики невероятно длинное имя':'Бенгалы',players:['Вася','Саша']}];
 d.participants=Array.from({length:long?10:3},(_,i)=>({id:'person-'+i,name:long?'Участник номер '+i+' с длинным именем': ['Аня','Борис','Вера'][i]}));
 return d;
}
function word(text='Слово '+(++seq)){return {id:'w-'+(++seq),text,family:text.toLowerCase(),category:'nature',categoryName:'Природа',difficulty:'easy',difficultyName:'Лёгкое'};}
function make(style='versus',long=false,round=true){return createNewGame({draft:draft(style,long,round),random:()=>0});}
function begin(game){beginCountdownState(game);prepareTurnState(game);attachWordState(game,word('Лесная тропинка')); return game;}
function answer(game,kind='correct',n=1){for(let i=0;i<n;i++){attachWordState(game,word(demoWords[demoIndex++]));assert.equal(applyAnswerState(game,kind).status,'ok');}}
function turn(game,n=3,skip=0,last=false){game.phase='handoff';begin(game);answer(game,'correct',n);answer(game,'skip',skip);if(last){attachWordState(game,word('Последнее слово '+seq));assert.equal(applyTimeoutState(game,Date.now()+999999),true);assert.equal(applyLastWordState(game,game.activeTeam),true);}assert.equal(finishTurnState(game),true);return game;}
const g=make();turn(g,4);const turnResult=structuredClone(g);turn(g,2);const roundResult=structuredClone(g);assert.equal(g.phase,'roundResult');assert.equal(applyNewRoundState(g,1000),true);turn(g,5);turn(g,3);assert.equal(g.phase,'roundTie');const roundTie=structuredClone(g);const draw=structuredClone(g);assert.equal(applyFinishDrawState(draw),true);assert.equal(applyNewRoundState(g,1000),true);turn(g,6);turn(g,2);const roundFinished=structuredClone(g);
const target=make('versus',false,false);turn(target,5);turn(target,5);assert.equal(target.phase,'gameTie');const gameTie=structuredClone(target);const drawFinished=structuredClone(target);applyFinishDrawState(drawFinished);
const win=make('versus',false,false);turn(win,6);turn(win,2);const finished=structuredClone(win);assert.equal(finished.phase,'finished');
const last=begin(make('teams'));answer(last);attachWordState(last,word('Бесконечное невероятное приключение'));assert.equal(applyTimeoutState(last,Date.now()+999999),true);
const sudden=make('teams',true,false);sudden.mode='classic';sudden.phase='gameTie';sudden.teams.forEach(t=>t.score=5);const suddenStatus=applyStartTiebreakState(sudden);assert.equal(suddenStatus.status,'ok'); // Engine supplies legitimate contenders.
let suddenHandoff=structuredClone(sudden);let suddenWord=null;
if(sudden.phase==='suddenHandoff'){prepareSuddenWordState(sudden);attachWordState(sudden,word('Решающее слово'),{sudden:true});suddenWord=structuredClone(sudden);}
const many=make('pairs',true);turn(many,35,3,true);assert.equal(many.phase,'round');
const stopped=structuredClone(finished);stopped.phase='stopped';
const depleted=structuredClone(turnResult);depleted.phase='depleted';
const tieEmpty=structuredClone(gameTie);tieEmpty.phase='tieEmpty';
const fixtures=[['last-word',last,'last-word'],['round-result',roundResult,'new-round'],['round-tie',roundTie,'new-round'],['round-finished',roundFinished,'new-game'],['game-tie',gameTie,'extra-target'],['finished',finished,'new-game'],['draw-finished',drawFinished,'new-game'],['round-draw',draw,'new-game'],['tie-empty',tieEmpty,'finish-draw'],['depleted',depleted,'stop-depleted'],['stopped',stopped,'new-game']];
if(suddenHandoff.phase==='suddenHandoff')fixtures.push(['sudden-handoff',suddenHandoff,'start-sudden']);
assert.equal(suddenWord?.phase,'suddenWord');fixtures.push(['sudden-word',suddenWord,'sudden-answer']);
let b;const metrics=[];
try{
 b=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for(const [width,height] of [[393,873],[320,568],[844,390]]){
  const c=await b.newContext({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:true,isMobile:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  const errs=[];await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await c.addInitScript(()=>{window.__ALIAS_DEV_BRIDGE_ENABLED__=true;window.Capacitor={isNativePlatform:()=>true,Plugins:{App:{addListener:async(evt,fn)=>{if(evt==='backButton')window.__testNativeBack=fn;return{remove:async()=>{}}}}}};localStorage.setItem('unify-company-v1',JSON.stringify(['Маша','Паша','Вася','Саша'].map(name=>({name}))));localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-family-choice-v1','1');});
  const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));const sel=(a)=>p.locator('[data-action='+JSON.stringify(a)+']:visible').first();
  const tap=async a=>sel(a).tap();
  async function settle(){await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});}
  const shot=async n=>{await p.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'));if(out&&width===393)await p.screenshot({path:path.join(out,n+'.png'),animations:'disabled'});};
  async function measure(id,action,expectVisible=false){
    await settle();const primary=sel(action);assert.ok(await primary.count(),id+' primary missing');
    const before=await primary.boundingBox();
    if(expectVisible)assert.ok(before&&before.y>=0&&before.y+before.height<=height+1,JSON.stringify({id,width,before}));
    await primary.scrollIntoViewIfNeeded();
    const m=await p.evaluate(([id,action])=>{const r=e=>{if(!e)return null;const a=e.getBoundingClientRect();return {x:a.x,y:a.y,w:a.width,h:a.height};};const actionEl=[...document.querySelectorAll('[data-action="'+action+'"]')].find(e=>e.checkVisibility());const box=r(actionEl);return {id,width:innerWidth,height:innerHeight,w:document.documentElement.scrollWidth,primary:box,stage:r(document.querySelector('.alias-result-stage .turn-card')||document.querySelector('.alias-result-stack')),drawer:r(document.querySelector('.alias-review-drawer>summary')),hud:r(document.querySelector('.hud-card')),scrollY, minTargets:[...document.querySelectorAll('#app :is(button,summary)')].filter(e=>e.checkVisibility()&&!e.closest('dialog:not([open])')).map(e=>{let b=e.getBoundingClientRect();return Math.min(b.width,b.height)}),hit:box&&actionEl.contains(document.elementFromPoint(box.x+box.w/2,box.y+box.h/2))};},[id,action]);
    assert.ok(m.w<=width+1,id+' horizontal overflow '+JSON.stringify(m));
    assert.ok(m.primary.w>=47.5&&m.primary.h>=47.5&&m.hit,id+' unreachable '+JSON.stringify(m));
    if(width<height)assert.ok(m.minTargets.every(v=>v>=47.5),id+' target '+JSON.stringify(m));
    metrics.push(m);return m;
  }
  async function enlarge(){await p.evaluate(()=>{let es=[...document.querySelectorAll('.alias-results-layout :is(h1,button,summary,span,strong,p)')];let sizes=es.map(e=>parseFloat(getComputedStyle(e).fontSize));es.forEach((e,i)=>e.style.fontSize=2*sizes[i]+'px');});}
  async function setFixture(game){await p.evaluate(g=>window.__aliasDevBridge.applySandboxScenario({view:'game',game:g}),game);await settle();}
  await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  await tap('open-alias');await tap('new-game');// Select the explicit Words tab below.
  await p.locator('[data-action=setup-step][data-step="2"]').tap();await tap('start-game');await tap('start-turn');await sel('correct').waitFor();
  await tap('correct');await tap('correct');await tap('skip');await tap('pause-timer');
  assert.equal(await p.locator('.paused-word .w-main').isVisible(),false);await measure('pause-real','resume-timer',width<height);
  await tap('resume-timer');await tap('pause-timer');await tap('end-turn');
  await p.locator('.alias-turn-results').waitFor();await settle();
  const d=p.locator('.alias-review-drawer'),summary=d.locator('summary'),stage=p.locator('.alias-result-stage .turn-card');
  assert.equal(await summary.getAttribute('aria-expanded'),'false');assert.match((await summary.innerText()).trim(),/^Слова хода \(\d+\)$/);
  assert.equal(await d.evaluate(e=>e.open),false);const center=await stage.boundingBox();
  assert.equal(await d.evaluate(e=>e.closest('.sd-panel')===document.querySelector('.alias-result-stage .turn-card')),true);
  const closed=await p.evaluate(()=>{let b=document.querySelector('[data-action=next-turn]').getBoundingClientRect(),q=document.querySelector('.alias-review-drawer>summary').getBoundingClientRect();return q.top-b.bottom;});assert.ok(closed>=0&&closed<30,'same card, no detached gap: '+closed);
  let m=await measure('turn-real','next-turn',width<height);if(width<height)assert.ok(m.stage.y+m.stage.h/2>height*.33&&m.stage.y+m.stage.h/2<height*.72,JSON.stringify(m));
  await summary.tap();await p.locator('.alias-review-content').waitFor();assert.equal(await stage.isVisible(),true);
  await settle();
  assert.equal(await summary.getAttribute('aria-expanded'),'true');
  assert.equal((await summary.innerText()).trim(),'Скрыть слова');
  assert.equal(await summary.locator('svg').count(),1);
  assert.equal(await d.locator('.alias-review-note,.field-note,.review-cue').count(),0);
  assert.equal(await summary.evaluate(el=>el.clientWidth>=el.scrollWidth),true);
  const expanded=await stage.boundingBox();
  if(width===393)assert.ok(Math.abs((expanded.y+expanded.height/2)-(center.y+center.height/2))<8,JSON.stringify({center,expanded}));
  const contained=await p.evaluate(()=>{const card=document.querySelector('.alias-result-stage .turn-card').getBoundingClientRect(),list=document.querySelector('.alias-review-content').getBoundingClientRect(),close=document.querySelector('.alias-review-drawer>summary').getBoundingClientRect();return Math.min(list.top,close.top)>=card.top&&Math.max(list.bottom,close.bottom)<=card.bottom&&(list.bottom<=close.top+1||close.bottom<=list.top+1);});
  assert.equal(contained,true,'review and close are inside the same border');
  let t=p.locator('[data-action=toggle-round-word]:visible').first();const label=await t.getAttribute('data-word');const n=t.locator('..');const old=await n.getAttribute('class');let scores=await p.locator('.score-item strong').allTextContents();
  await t.tap();await p.waitForFunction(([w,old])=>[...document.querySelectorAll('[data-action=toggle-round-word]')].find(e=>e.dataset.word===w)?.parentElement.className!==old,[label,old]);
  assert.equal(await d.evaluate(e=>e.open),true);assert.notDeepEqual(await p.locator('.score-item strong').allTextContents(),scores);
  await p.locator('[data-action=open-definition]:visible').first().tap();await p.locator('#definition-dialog[open]').waitFor();await p.keyboard.press('Escape');assert.equal(await d.evaluate(e=>e.open),true);
  await p.keyboard.press('Escape');assert.equal(await d.evaluate(e=>e.open),false);
  await summary.tap();await p.evaluate(()=>window.__testNativeBack({canGoBack:true}));await p.waitForFunction(()=>!document.querySelector('.alias-review-drawer').open);
  assert.equal(await p.locator('.alias-turn-results').count(),1);
  await summary.tap();await tap('back');await p.waitForFunction(()=>!document.querySelector('.alias-review-drawer').open);
  await summary.tap();await p.evaluate(()=>history.back());await p.waitForFunction(()=>!document.querySelector('.alias-review-drawer').open);
  assert.equal(await p.locator('.alias-turn-results').count(),1);
  await settle();const restored=await stage.boundingBox();if(width<height)assert.ok(Math.abs((restored.y+restored.height/2)-(center.y+center.height/2))<35);
  await tap('next-turn');await sel('start-turn').waitFor();
  // Same real renderer, controlled synthetic teams and outcomes for rare phases.
  await setFixture(begin(make('versus')));await measure('playing-versus','correct',width<height);
  assert.equal(await p.locator('#hud-goal-text').isVisible(),false);const flow=p.locator('.hud-role-flow');const labels=await flow.locator('.hud-role-name strong').allTextContents();
  assert.equal(labels.length,2);assert.equal((await flow.innerText()).replace(/\s/g,''),labels.map(s=>s.replace(/\s/g,'')).join('→'));
  assert.equal(await flow.getAttribute('aria-label'),`Объясняет: ${labels[0]}. Угадывает: ${labels[1]}.`);assert.equal(await flow.getAttribute('title'),await flow.getAttribute('aria-label'));await shot('alias-playing');
  await setFixture(turnResult);await measure('turn-closed','next-turn',width<height);await shot('alias-turn-result');await p.locator('.alias-review-drawer>summary').tap();await shot('alias-turn-words');
  for(const [id,fixture,action] of fixtures){await setFixture(fixture);await measure(id,action,width===393);if(id==='round-result'||id==='round-finished')await shot('alias-'+id);if(width<height){await enlarge();await measure(id+'-2x',action);}}
  await setFixture(begin(make('teams')));await measure('playing-team','correct',width<height);assert.equal(await p.locator('.hud-team').innerText(),await p.locator('.hud-team strong').innerText());await setFixture(begin(make('pairs',true)));await measure('playing-pairs-long','correct');
  await setFixture(many);await measure('turn-many','next-turn');await p.locator('.alias-review-drawer>summary').scrollIntoViewIfNeeded();await p.locator('.alias-review-drawer>summary').tap();
  await p.waitForFunction(()=>{const q=document.querySelector('.alias-review-drawer[open]>summary');if(!q || q.getAttribute('aria-expanded')!=='true')return false;const b=q.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight+1;});
  const sw=p.locator('[data-action=set-round-last-word][data-index="-1"]');assert.equal(await sw.count(),1);await sw.scrollIntoViewIfNeeded();const scoreBefore=await p.locator('.score-item strong').allTextContents();await sw.tap();await p.waitForFunction(()=>document.querySelector('[data-action=set-round-last-word][data-index="-1"]')?.classList.contains('active'));assert.notDeepEqual(await p.locator('.score-item strong').allTextContents(),scoreBefore);
  const sc=p.locator('.alias-review-content');await sc.evaluate(e=>e.scrollTop=e.scrollHeight);assert.ok(await sc.evaluate(e=>e.scrollTop)>0);await p.locator('.alias-review-drawer>summary').scrollIntoViewIfNeeded();await shot('alias-turn-long-review');
  const edit=p.locator('[data-action=toggle-round-word]:visible').last();await edit.scrollIntoViewIfNeeded();const top=await sc.evaluate(e=>e.scrollTop);await edit.tap();assert.equal(await p.locator('.alias-review-drawer').evaluate(e=>e.open),true);assert.ok((await sc.evaluate(e=>e.scrollTop))>Math.max(0,top-100));
  await p.locator('.alias-review-drawer>summary').tap();await settle();
  // Deliberately double rendered text, while preserving actual clickability.
  await enlarge();
  await measure('turn-2x-long','next-turn');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.deepEqual(errs,[]);await c.close();console.log('PASS',width,height,'actual entry/edit/review, results, ties, long names and text');
 }
} finally {await b?.close();server.closeAllConnections();server.close();if(out)await fs.writeFile(path.join(out,'measurements.json'),JSON.stringify(metrics,null,2));}
