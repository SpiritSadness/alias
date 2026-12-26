// Device-shaped, isolated sandbox fixtures plus real Alias navigation.
// Measure rendered word groups and hit targets, not source strings alone.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';

globalThis.document ||= {documentElement:{dataset:{}},body:{classList:{toggle(){},remove(){}}}};
globalThis.localStorage ||= {getItem:()=>null,setItem(){}};
const {createInitialDraft,createNewGame}=await import('../src/engine/game-state.js');
const {beginCountdownState,prepareTurnState,attachWordState}=await import('../src/engine/turn-engine.js');
const {aliasNameText,aliasNameHtml}=await import('../src/ui/dom.js');
const baseline=process.env.ALIAS_TYPO_BASELINE==='1',out=process.env.ALIAS_TYPO_OUT;
if(!baseline){
  assert.equal(aliasNameText('Команда Б'),'Команда\u00a0Б');
  assert.equal(aliasNameText('Игрок 1'),'Игрок\u00a01');
  assert.equal(aliasNameText('Игрок 1 и друзья'),'Игрок 1 и друзья');
  assert.equal(aliasNameText('Команда Биг Бэн'),'Команда Биг Бэн');
  assert.equal(aliasNameHtml('<А&Б>'),'&lt;А&amp;Б&gt;');
}
const {server,url}=await startDistServer(process.env.ALIAS_TYPO_DIST);
if(out)await fs.mkdir(out,{recursive:true});
const rows=[],defects=[];
const word={id:'geometry-word',text:'непрерывнооченьдлинноесловобезпробелов',family:'длинноеслово',category:'nature',categoryName:'Природа',difficulty:'hard',difficultyName:'Сложное'};
function scenario(style='versus',long=false){
  const draft=createInitialDraft();draft.playStyle=style;draft.mode='custom';draft.skipPenalty=0;
  if(long)draft.teams=[{...draft.teams[0],name:'НевероятнодлиннаяКомандаБезПробела<&>'},{...draft.teams[1],name:'Команда с очень длинным названием'}];
  return {draft,game:createNewGame({draft,random:()=>0})};
}
let browser;
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 for(const [w,h,scale] of [[320,568,1],[320,568,2],[393,873,1],[393,873,2],[844,390,2]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await ctx.addInitScript(()=>{window.__ALIAS_DEV_BRIDGE_ENABLED__=true;window.Capacitor={isNativePlatform:()=>true,Plugins:{App:{addListener:async()=>({remove:async()=>{}})}}};localStorage.setItem('unify-company-v1',JSON.stringify(['Игрок 1','Игрок 2','Игрок 3','Игрок 4'].map(name=>({name}))));localStorage.setItem('unify-offline-choice-v1','1');});
  const p=await ctx.newPage();p.setDefaultTimeout(7500);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const a=(key,extra='')=>p.locator('[data-action='+JSON.stringify(key)+']'+extra+':visible').first();
  const tap=async(key,extra)=>a(key,extra).click();
  const settle=()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  const show=async s=>{await p.evaluate(s=>window.__aliasDevBridge.applySandboxScenario(s),s);await settle();};
  const capture=async (label,selectors,cta)=>{
    await settle();
    const m=await p.evaluate(({selectors,cta})=>{
      const rect=e=>{const r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]};
      const items=selectors.flatMap(s=>[...document.querySelectorAll(s)].filter(e=>e.checkVisibility()).map(e=>{
        const owner=e.matches('.game-guide .guide-steps strong')&&getComputedStyle(e).display==='inline'?e.closest('li'):e;
        const r=owner.getBoundingClientRect(),range=new Range();range.selectNodeContents(e);
        const lines=[...range.getClientRects()].filter(t=>t.width>0&&t.height>0).map(t=>({x:t.x,y:t.y,right:t.right,bottom:t.bottom}));
        return {selector:s,text:e.textContent.trim(),rect:rect(e),lines:new Set(lines.map(t=>Math.round(t.y))).size,inside:lines.every(t=>t.x>=r.x-2&&t.right<=r.right+2&&t.y>=r.y-2&&t.bottom<=r.bottom+2)};
      }));
      const groups=[];
      for(const e of document.querySelectorAll('.countdown-who,.handoff-note,.handoff-target,.hud-role-name strong')){
        if(!e.checkVisibility())continue;
        const walk=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;
        while(n=walk.nextNode())for(const match of n.textContent.matchAll(/(?:Команда[ \u00a0][А-ЯЁA-Z](?![А-Яа-яЁёA-Za-z])|Игрок[ \u00a0][1-9]\d?)(?!\d)/gu)){
          const range=new Range();range.setStart(n,match.index);range.setEnd(n,match.index+match[0].length);
          groups.push({text:match[0],lines:new Set([...range.getClientRects()].filter(t=>t.width>0).map(t=>Math.round(t.y))).size});
        }
      }
      const arrow=document.querySelector('.hud-verb'),recipient=document.querySelector('.hud-guessers strong');
      const ar=arrow?.getBoundingClientRect(),rr=recipient?.getBoundingClientRect();
      return {items,groups,docWidth:document.documentElement.scrollWidth,innerWidth,cta:cta?rect([...document.querySelectorAll('[data-action="'+cta+'"]')].find(e=>e.checkVisibility())):null,arrowGrouped:ar&&rr? Math.abs((ar.y+ar.height/2)-(rr.y+rr.height/2))<Math.max(ar.height,rr.height)/2+1:null,
        aria:document.querySelector('.hud-role-flow')?.getAttribute('aria-label')||null};
    },{selectors,cta});
    rows.push({w,h,scale,label,...m});
    const fail=(why,item)=>defects.push({w,h,scale,label,why,item});
    if(m.docWidth>w+1)fail('horizontal overflow',m.docWidth);
    for(const t of m.items){
      if(!t.inside)fail('text outside owner',t);
      if(t.selector.includes('tab-item')&&t.lines!==1)fail('tab word split',t);
      if(/^(?:Команда [А-ЯЁA-Z]|Игрок [1-9]\d?)$/.test(t.text.replace(/\u00a0/g,' '))&&t.lines!==1)fail('standard name split',t);
    }
    for(const group of m.groups||[])if(group.lines!==1)fail('short name group split',group);
    if(m.arrowGrouped===false)fail('arrow separated from recipient',m);
    if(out&&scale===2&&w<=393)await p.screenshot({path:out+'/'+w+'-'+label+'.png',animations:'disabled'});
    if(cta){const e=a(cta);await e.scrollIntoViewIfNeeded();const hit=await e.evaluate(n=>{const r=n.getBoundingClientRect();return {w:r.width,h:r.height,hit:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}});if(!hit.hit||Math.min(hit.w,hit.h)<47.5)fail('CTA unreachable',hit);}
    return m;
  };
  await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  if(scale===2)await p.addStyleTag({content:'html{font-size:200%!important}'});
  const {draft}=scenario();draft.setupStep=0;draft.setupFurthest=2;
  await show({view:'setup',draft});
  let first=null;
  for(const [step,label] of [[0,'participants'],[1,'rules'],[2,'words']]){
    if(step)await tap('setup-step','[data-step="'+step+'"]');
    const m=await capture('setup-'+label,['.stardew-tabs .tab-item','.setup-section-title small'],'start-game');
    if(first)assert.ok(Math.abs(m.cta[1]-first.cta[1])<=1,'setup CTA moved between tabs '+JSON.stringify([first.cta,m.cta]));
    first ||= m;
    if(step===0 && w<h && !baseline){
      const editor=p.locator('.team-name').first(),sc=p.locator('.wizard-scroll');
      await editor.scrollIntoViewIfNeeded();
      const hit=await editor.evaluate(e=>{const r=e.getBoundingClientRect(),pane=e.closest('.wizard-scroll').getBoundingClientRect();return {room:pane.height,hit:e===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)};});
      assert.ok(hit.room>=48&&hit.hit,'A real roster input remains accessible above the tab rail: '+JSON.stringify(hit));
    }
  }
  await tap('open-categories');await capture('categories',['#categories-title'],'close-dialog');await p.locator('#categories-dialog [data-action=close-dialog]').last().click();
  await show({view:'home'});await tap('open-info');await capture('rules-guide',['#info-title','.game-guide .guide-steps strong'],'close-dialog');await p.locator('#info-dialog [data-action=close-dialog]').last().click();
  await tap('open-words');await capture('library',['.pack-name>span:last-child'],'back');
  for(const [style,long] of [['versus',false],['pairs',false],['versus',true]]){
    const {game}=scenario(style,long);const name=style+(long?'-long':'');
    await show({view:'game',game});
    if(scale===2)await p.evaluate(()=>{for(const e of document.querySelectorAll('.score-name'))e.style.fontSize=2*parseFloat(getComputedStyle(e).fontSize)+'px';});
    await capture('handoff-'+name,['.score-name','.team-crest>span'],'start-turn');
    beginCountdownState(game);game.countdownEndsAt=Date.now()+60000;await show({view:'game',game});
    if(scale===2)await p.evaluate(()=>{const e=document.querySelector('.countdown-who');e.style.fontSize=2*parseFloat(getComputedStyle(e).fontSize)+'px';});
    await capture('countdown-'+name,['.countdown-who'],null);
    prepareTurnState(game);attachWordState(game,word);await show({view:'game',game});
    // Test actual enlarged HUD text as well as root accessibility text.
    if(scale===2)await p.evaluate(()=>{for(const e of document.querySelectorAll('.hud-team strong,.hud-verb'))e.style.fontSize=2*parseFloat(getComputedStyle(e).fontSize)+'px';});
    const m=await capture('hud-'+name,['.hud-role-name strong'],'correct');
    assert.ok(m.aria&&m.aria.includes('Объясняет:')&&m.aria.includes('Угадывает:')&&!m.aria.includes('\u00a0'));
    if(long)assert.ok(m.items.some(t=>t.text.includes('<&>')),'user text preserved, escaped and rendered');
  }
  assert.deepEqual(errors,[]);await ctx.close();
 }
 if(out)await fs.writeFile(out+'/metrics.json',JSON.stringify({rows,defects},null,2));
 if(baseline)console.log('BASELINE',JSON.stringify(defects.map(d=>[d.w,d.scale,d.label,d.why,d.item?.text||''])));
 else assert.deepEqual(defects,[],'visible typography and reachable actions');
 console.log('PASS/MEASURED',rows.length,'Alias states at normal and large text');
}finally{await browser?.close();server.closeAllConnections();server.close();}
