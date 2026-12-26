// Real touchscreen regression for the combined short phone, safe-area and
// 200% text setting. A visually collapsed body is a failure even if its tiny
// clipped centre happens to receive a click. The one scrollable table must
// stay readable at every sampled RAF, not only after animation settles.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';

const {server,url}=await startDistServer(process.env.EXTRA_EXTREME_DIST);
const players=[{id:'seat-1',name:'Ира'},{id:'seat-2',name:'Ира'},{id:'seat-3',name:''},{id:'seat-4',name:'Длинное имя для проверки'}];
const actions={
 five:[['circles',1],['start'],['peek'],['go'],['pause'],['resume'],['answered'],['yes'],['next']],
 spy:[['rounds',1],['start'],['deal'],['peek'],['hide'],['peek'],['hide']],
 croc:[['seconds',30],['start'],['peek'],['go'],['pause'],['resume'],['guess'],['next']],
 who:[['start'],['poll'],['ballot'],['cast',undefined,0],['ballot'],['abstain']],
 truths:[['speaker',undefined,1],['start'],['private-ready',undefined,1],['lie',2,1],['story-done'],['voter-ready',undefined,0],['vote',2,0]],
 twenty:[['host',undefined,1],['start'],['private-ready',undefined,1],['ready',undefined,1],['answer-yes',0],['undo']],
 assoc:[['duration',30],['start'],['ready',undefined,0],['fill-word'],['add',1,0],['ready',undefined,1],['pause'],['resume',undefined,1],['stop']],
 choice:[['category','funny'],['start'],['pick','a'],['next']]
};
let browser,frames=0,stages=0;
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 async function session(safe){
  const ctx=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[],external=[];ctx.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))external.push(r.url().split('?')[0])});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await ctx.addInitScript(players=>{localStorage.setItem('unify-company-v1',JSON.stringify(players));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-family-choice-v1','1');localStorage.setItem('unify-offline-choice-v1','1');},players);
  const p=await ctx.newPage(),cd=await ctx.newCDPSession(p);p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
  await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  if(safe)await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:24,topMax:24,bottom:20,bottomMax:20}});
  await p.addStyleTag({content:'html{font-size:200%!important}'});await stable(p);
  return {ctx,p,cd,errors,external};
 }
 async function stable(p){await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});}
 function a(p,k,qual=''){return p.locator('[data-action='+JSON.stringify(k)+']'+qual+':visible').first()}
 function action(p,k,v,idx){let q='[data-extra-type='+JSON.stringify(k)+']';if(v!==undefined)q+='[data-value='+JSON.stringify(String(v))+']';if(idx!==undefined)q+='[data-player-id='+JSON.stringify(players[idx].id)+']';return a(p,'extra-act',q)}
 async function target(el){await el.waitFor();await el.scrollIntoViewIfNeeded();const q=await el.evaluate(e=>{let b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return {x,y,w:b.width,h:b.height,top:b.top,bottom:b.bottom,hit:e.contains(document.elementFromPoint(x,y)),disabled:e.disabled,docY:scrollY,text:e.innerText,tag:e.tagName}});assert.ok(q.hit&&!q.disabled&&q.y>=0&&q.y<568&&q.docY===0,'Control unreachable '+JSON.stringify(q));if(q.tag==='BUTTON')assert.ok(q.w>=47.5&&q.h>=47.5,'Small button '+JSON.stringify(q));return q;}
 async function tap(p,el){await p.waitForTimeout(300);const g=await target(el);await p.touchscreen.tap(g.x,g.y);await stable(p)}
 async function swipe(p,cd,sel){const box=await p.locator(sel).boundingBox(),initial=await p.locator(sel).evaluate(e=>e.scrollTop);assert.ok(box.height>100);const x=Math.round(box.x+box.width*.55),start=Math.round(box.y+box.height-35),end=Math.round(box.y+35);await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:start}]});for(let i=1;i<=7;i++){await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(start+(end-start)*i/7)}]});await p.waitForTimeout(15);}await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(250);const q=await p.locator(sel).evaluate(e=>({top:e.scrollTop,documentY:scrollY}));assert.ok(q.top>initial+4&&q.documentY===0,'Touch swipe must scroll table, not document '+JSON.stringify(q));}
 async function startTrace(p){await p.evaluate(()=>{window.__extremeTrace=[];cancelAnimationFrame(window.__extremeRaf);function frame(t){let app=document.querySelector('#app'),body=app.querySelector('.extra-body'),stage=app.querySelector('.extra-stage'),panel=app.querySelector('.extra-panel'),nav=app.querySelector('.extra-nav'),shell=app.querySelector('.extra-shell');let g=body.getBoundingClientRect(),st=getComputedStyle(body),nr=nav.getBoundingClientRect(),sr=stage.getBoundingClientRect(),timed=shell.hasAttribute('data-extra-timed');let essential=timed?[...shell.querySelectorAll('.extra-timed-essential [data-extra-clock],.extra-timed-essential input,.extra-footer button')].map(e=>{let b=e.getBoundingClientRect();return {w:b.width,h:b.height,visible:b.top>=sr.top-1&&b.bottom<=sr.bottom+1,hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),tag:e.tagName}}):[];window.__extremeTrace.push({t,timed,essential,step:shell.dataset.extraStep,phase:shell.dataset.extraPhase,cls:app.classList.contains('extra-large-narrow'),body:g.height,client:body.clientHeight,scroll:body.scrollHeight,overflow:st.overflowY,panel:panel.getBoundingClientRect().height,nav:[nr.x,nr.y,nr.width,nr.height],stage:[sr.y,sr.bottom,sr.height],documentY:scrollY,documentH:document.documentElement.scrollHeight});window.__extremeRaf=requestAnimationFrame(frame)}window.__extremeRaf=requestAnimationFrame(frame)});}
 async function checkTrace(p,id,k){await p.waitForTimeout(150);let rows=await p.evaluate(()=>{cancelAnimationFrame(window.__extremeRaf);return window.__extremeTrace});assert.ok(rows.length>=2,'No actual frame samples '+id+' '+k);const n=rows[0].nav;for(const x of rows)assert.ok(x.cls&&x.body>=112&&x.scroll<=x.client+2&&(x.timed?(x.overflow==='hidden'&&x.essential.length>=2&&x.essential.every(e=>e.visible&&e.hit&&(e.tag!=='BUTTON'||e.h>=47.5&&e.w>=47.5))):x.overflow==='visible')&&x.stage[0]>=n[1]+n[3]-.5&&x.stage[1]<=568&&x.stage[2]>100&&x.documentY===0&&x.documentH<=569&&x.nav.every((v,i)=>Math.abs(v-n[i])<1),id+' '+k+' transient collapsed table '+JSON.stringify(x));frames+=rows.length;stages++}
 const S=await session(true);try{const {p,cd}=S;for(let [id,list] of Object.entries(actions)){
  await tap(p,a(p,'open-'+id));await p.locator('.extra-shell[data-extra-game='+id+']').waitFor();await p.waitForFunction(()=>document.querySelector('#app').classList.contains('extra-large-narrow'));
  if(id==='five'){await swipe(p,cd,'.extra-stage');await p.locator('.extra-stage').evaluate(e=>e.scrollTop=0);}
  for(let [k,v,idx] of list){if(['peek','ballot','private-ready','voter-ready','reveal'].includes(k))await p.waitForTimeout(380);await startTrace(p);
   if(k==='fill-word'){const field=p.locator('[data-extra-field=word]');await target(field);await field.fill('Проверка');await field.focus();await p.setViewportSize({width:320,height:308});await p.waitForTimeout(100);await field.scrollIntoViewIfNeeded();const hit=await field.evaluate(e=>{let b=e.getBoundingClientRect();return b.bottom<=visualViewport.height+1&&e===document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)&&e.value==='Проверка'});assert.ok(hit,'Typing with shortened viewport');await p.setViewportSize({width:320,height:568});await stable(p);await p.evaluate(()=>{cancelAnimationFrame(window.__extremeRaf);window.__extremeTrace=[]});await startTrace(p);}
   else await tap(p,action(p,k,v,idx));await checkTrace(p,id,k);
  }
  await tap(p,a(p,'back-unify'));await a(p,'open-alias').waitFor();
 }
 assert.deepEqual(S.errors,[]);assert.deepEqual(S.external,[])
 }finally{await S.ctx.close()}
 for(const safe of [false,true]){const L=await session(safe);try{const {p,cd}=L;await tap(p,a(p,'open-alias'));await tap(p,a(p,'new-game'));await p.locator('.wizard-panel').waitFor();assert.equal(await p.locator('#app').evaluate(e=>e.classList.contains('setup-safe-large')),safe,'Safe-area fallback must be scoped');if(safe){await swipe(p,cd,'.setup-wizard');await p.locator('.setup-wizard').evaluate(e=>e.scrollTop=0);}
 for(let step of [0,1,2]){await tap(p,a(p,'setup-step','[data-step='+JSON.stringify(String(step))+']'));const body=p.locator('.wizard-scroll');assert.ok(await body.evaluate(e=>e.clientHeight>=48),'Alias setup body collapsed '+safe+' '+step);const element=step===0?p.locator('.team-name:visible').first():step===1?p.locator('.wizard-scroll button:visible').first():a(p,'open-categories');const hit=await target(element);assert.ok(hit.top>=0&&hit.bottom<=568,'Alias field clipped '+JSON.stringify(hit));if(step===0){await element.fill('Команда проверка');assert.equal(await element.inputValue(),'Команда проверка');await element.press('Tab');}if(step===2){await tap(p,element);await p.locator('#categories-dialog[open]').waitFor();await tap(p,p.locator('#categories-dialog[open] [data-action=close-dialog]:visible').last());}await target(a(p,'start-game'));}
 assert.deepEqual(L.errors,[]);assert.deepEqual(L.external,[])
 }finally{await L.ctx.close()}}
 console.log('PASS combined narrow/200%/safe: all eight games,',stages,'live actions,',frames,'RAF samples; three Alias tabs with and without safe area');
}finally{await browser?.close();server.closeAllConnections();server.close()}
