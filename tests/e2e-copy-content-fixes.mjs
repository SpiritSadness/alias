import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {createInitialDraft,createNewGame} from '../src/engine/game-state.js';
import {prepareTurnState,attachWordState,applyAnswerState,finishTurnState} from '../src/engine/turn-engine.js';
import {WORDS} from '../words.js';
const {server,url}=await startDistServer(process.env.COPY_CONTENT_DIST);
let browser;
const familyWords=['магнит','пластилин','кочегар','вышка','мох','чернила','шило','пацан','мясорубка'];
const draft={...createInitialDraft(),mode:'custom',playStyle:'versus',scoreMode:'round',roundCount:2,skipPenalty:0,teams:[{id:'a',name:'А',players:['Аня','Вера']},{id:'b',name:'Б',players:['Борис','Дима']}]};
const review=createNewGame({draft,random:()=>0,uuid:()=> 'copy-family-regression'});
for (const list of [familyWords.slice(0,5),familyWords.slice(5)]) {
 prepareTurnState(review,1000);
 for (const word of list) {attachWordState(review,WORDS.find(w=>w.text===word),{now:1001});assert.equal(applyAnswerState(review,'correct',1002).status,'ok');}
 assert.ok(finishTurnState(review));
}
assert.equal(review.phase,'roundResult');
async function profile({native=false,online=false,family=true},fn){
 const c=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[],unmocked=[];
 await c.route('**/*',r=>{if(new URL(r.request().url()).origin===new URL(url).origin)return r.continue();unmocked.push(r.request().url());return r.abort();});
 await c.addInitScript(({native,online,family})=>{
  const real=window.fetch.bind(window);window.mockPings=0;
  window.fetch=(input,init)=>{
   const u=new URL(typeof input==='string'?input:input.url,location.href);
   if(u.origin!==location.origin&&/^\/v1\/(ping|cards)$/.test(u.pathname)&&init?.method==='POST'){
    if(u.pathname.endsWith('/ping'))window.mockPings++;
    return Promise.resolve(new Response(JSON.stringify(online?{ok:true,cards:[]}:{ok:false}),{status:online?200:503,headers:{'Content-Type':'application/json'}}));
   }
   return real(input,init);
  };
  if(native)window.Capacitor={isNativePlatform:()=>true,Plugins:{App:{addListener:async()=>({remove:async()=>{}})}}};
  if(!localStorage.getItem('unify-company-v1')){
   localStorage.setItem('unify-company-v1',JSON.stringify([{name:'Аня'},{name:'Борис'},{name:'Вера'},{name:'Дима'}]));
   localStorage.setItem('unify-company-prompted-v1','1');
   localStorage.setItem('unify-offline-choice-v1',online?'0':'1');
   localStorage.setItem('unify-family-choice-v1',family?'1':'0');
  }
 },{native,online,family});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 const act=(a,s='')=>p.locator('[data-action='+JSON.stringify(a)+']'+s+':visible').first();
 const tap=async(a,s='')=>{let q=act(a,s);await q.scrollIntoViewIfNeeded();await q.tap();};
 try{await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await fn({p,act,tap});assert.deepEqual(errors,[]);assert.deepEqual(unmocked,[]);}finally{await c.close();}
}
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 await profile({online:true},async({p,act,tap})=>{
  await p.waitForFunction(()=>window.mockPings>0&&document.querySelector('.unify-caption-reserve'));
  await tap('open-alias');await tap('open-words');
  assert.ok(await p.locator('.stats-kpi-grid').isVisible());
  await tap('set-words-filter','[data-value=easy]');
  assert.equal(await act('set-words-filter','[data-value=easy]').getAttribute('aria-pressed'),'true');
  await p.locator('.setup-more summary').tap();await act('export-history').scrollIntoViewIfNeeded();
  assert.ok(await act('export-history').isVisible());assert.ok(await act('import-history').isVisible());
  assert.ok(await p.locator('a[href="./word-data-notice.txt"]').isVisible());
  await tap('back');await tap('open-info');assert.ok(await p.locator('#info-dialog .guide-install').isVisible());await p.locator('#info-dialog [data-action=close-dialog]').last().tap();
  await tap('new-game');await tap('set-play-style','[data-value=versus]');await tap('setup-step','[data-step="1"]');
  async function preset(field,value,prop){
   await tap('set-number-preset','[data-field='+JSON.stringify(field)+'][data-value='+JSON.stringify(String(value))+']');
   await p.waitForFunction(([f,v])=>document.querySelector('input[data-field='+JSON.stringify(f)+']')?.value===String(v),[field,value]);
   const active=p.locator('[data-action=set-number-preset][data-field='+JSON.stringify(field)+'].active');
   assert.equal(await active.count(),1,field);assert.equal(await active.getAttribute('data-value'),String(value),field);
   await p.waitForFunction(async ([k,v])=>{let s=await import('./storage.js?v=93');return (await s.getSession())?.draft?.[k]===v;},[prop,value]);
  }
  await preset('target-score',75,'targetScore');
  assert.doesNotMatch(await p.locator('.mode-card.active small').innerText(),/30/);
  await tap('set-mode','[data-value=custom]');await tap('set-score-mode','[data-value=round]');
  await preset('round-count',5,'roundCount');await preset('round-seconds',90,'roundSeconds');
  await tap('set-timer-mode','[data-value=word]');await preset('word-seconds',45,'wordSeconds');
  await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  await tap('open-alias');await tap('new-game');await tap('setup-step','[data-step="1"]');
  await p.locator('input[data-field=word-seconds]').waitFor();
  assert.equal(await p.locator('input[data-field=word-seconds]').inputValue(),'45');
  assert.equal(await p.locator('[data-field=word-seconds].active').getAttribute('data-value'),'45');
  await tap('setup-step','[data-step="2"]');assert.ok(await p.locator('#setup-word-count').isVisible());
  console.log('PASS online Alias local controls, web disclosure and current classic goal');
 });
 await profile({native:true,online:false},async({p,act,tap})=>{
  await tap('open-tod');await tap('tod-set-turn-mode','[data-mode=circle]');await tap('tod-start-table');
  await tap('tod-pick','[data-kind=truth]');const initial=await p.locator('.tod-current-player').innerText();await tap('tod-fant');
  await act('tod-skip-fant').waitFor();
  const first=await p.locator('.tod-prompt-text').innerText();assert.ok(await act('tod-skip-fant').isVisible());
  await tap('tod-swap');await p.waitForFunction(text=>document.querySelector('.tod-prompt-text')?.textContent?.trim()!==text,first.trim());assert.notEqual(await p.locator('.tod-prompt-text').innerText(),first);
  await tap('tod-toggle-action-timer');await tap('tod-skip-fant');
  await act('tod-pick','[data-kind=truth]').waitFor();assert.ok(await act('tod-pick','[data-kind=truth]').isVisible());assert.notEqual(await p.locator('.tod-choice-heading strong').innerText(),initial);
  await tap('tod-back-setup');await tap('back-unify');await tap('open-alias');await tap('open-info');
  assert.equal(await p.locator('#info-dialog .guide-install').count(),0);assert.equal(await act('open-info').getAttribute('aria-label'),'Правила игры');
  console.log('PASS real fant swap/skip + native bridge truthful guide');
 });
 for (const family of [true,false]) await profile({native:true,family},async({p,act,tap})=>{
  await p.evaluate(async g=>{const s=await import('./storage.js?v=93');g._rev=(await s.getGameRecord()).revision;const saved=await s.saveGame(g,{replace:true});await s.saveSession({view:'game',gameRev:saved._rev,savedAt:Date.now()});},review);
  await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  const drawer=p.locator('.alias-review-drawer');await drawer.waitFor();await drawer.locator('summary').tap();
  for(const word of familyWords){const button=p.locator('[data-action=open-definition][data-word='+JSON.stringify(word)+']');await button.scrollIntoViewIfNeeded();await button.tap();await p.waitForFunction(()=>!document.querySelector('#definition-body')?.textContent.includes('Загружаем'));
   const meanings=p.locator('#definition-body > p:not(.definition-source)');assert.equal(await meanings.count(),family?1:2,word);
   if(family)assert.doesNotMatch(await meanings.innerText(),/Крим\. жарг\.|Жарг\. нарк\.|кровопролитная бойня|низкокачественное вино|Алкогольный напиток, разведённый спирт/iu);
   await p.keyboard.press('Escape');await p.locator('#definition-dialog[open]').waitFor({state:'hidden'});
  }
  console.log('PASS actual Alias review definitions '+(family?'family: 9 neutral meanings':'ordinary mode: both original senses for 9 words'));
 });
} finally {await browser?.close();server.closeAllConnections();server.close();}
