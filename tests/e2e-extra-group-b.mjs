// Real touch journeys from the hub on small/large mobile layouts, local restore,
// privacy handoff gestures, and an emulated short keyboard viewport.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const games=['truths','twenty','assoc','choice'],viewports=[[320,568],[393,873]],evidence=process.env.E2E_ARTIFACTS;
if(evidence)await mkdir(evidence,{recursive:true});
const {server,url}=await startDistServer(process.env.E2E_WEB_ROOT||undefined),origin=new URL(url).origin;
let browser;
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),headless:true,chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--mute-audio']});
 for(const [w,h] of viewports)for(const game of games){
  const errors=[],outside=[];const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'});
  await c.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();outside.push(r.request().url());return r.abort()});
  await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1',JSON.stringify([{id:'qa-a',name:'Очень длинное тестовое имя',slot:0},{id:'qa-b',name:'Игрок 2',slot:3},{id:'qa-c',name:'Игрок 2',slot:8}]));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-family-choice-v1','1');localStorage.setItem('unify-app-settings-v1',JSON.stringify({masterVolume:0,musicEnabled:false,calmMotion:true,offlineOnly:true,hideAdult:true}));}});
  const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(String(e)));
  const shell=p.locator('.extra-shell[data-extra-game="'+game+'"]');
  const act=(type,value)=>shell.locator('[data-action=extra-act][data-extra-type="'+type+'"]'+(value===undefined?'':'[data-value="'+value+'"]')+':visible').first();
  const tap=async(type,value)=>{await p.waitForTimeout(300);await act(type,value).tap();},deliberate=async(type,value)=>{await p.waitForTimeout(440);await tap(type,value)};
  const geometry=async(name)=>{const q=await shell.evaluate(e=>{const panel=e.querySelector('.extra-panel'),body=e.querySelector('.extra-body'),footer=e.querySelector('.extra-footer');const P=panel.getBoundingClientRect(),F=footer.getBoundingClientRect();return {width:innerWidth,height:innerHeight,doc:document.documentElement.scrollWidth,body:[body.clientWidth,body.scrollWidth],panel:{left:P.left,right:P.right,top:P.top,bottom:P.bottom},footer:{height:F.height,bottom:F.bottom}}});assert.ok(q.doc<=w+1&&q.body[1]<=q.body[0]+1,name+' horizontal overflow '+JSON.stringify(q));assert.ok(q.panel.left>=0&&q.panel.right<=w+1&&q.panel.bottom<=h+1,name+' panel outside viewport '+JSON.stringify(q));if(q.footer.height>0)assert.ok(q.footer.bottom<=h+1,name+' footer offscreen');};
  const step=async(expected)=>{await shell.locator(':scope[data-extra-step="'+expected+'"]').waitFor();await geometry(expected)};
  const shot=async label=>{if(evidence){await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:join(evidence,'b-'+w+'-'+game+'-'+label+'.png')})}};
  const saved=()=>p.evaluate(g=>JSON.parse(localStorage.getItem('unify-extra-game-v1:'+g)||'null')?.state,game);
  const secret=()=>shell.locator('[data-extra-secret]').count();
  // Reproduce the actual lifecycle signal: merely blurring a visible page
  // can be an IME interaction and does not mean Android was backgrounded.
  const background=async()=>{await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});};
  const foreground=async()=>{await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});};
  const hidden=async value=>{assert.equal(await secret(),0);if(value){assert.ok(!(await shell.innerText()).includes(value));assert.ok(!(await shell.ariaSnapshot()).includes(value));}};
  const rapidHandoff=async()=>{
   const start=act('start');await start.scrollIntoViewIfNeeded();const b=await start.boundingBox();assert.ok(b);const x=Math.round(b.x+b.width/2),y=Math.round(b.y+b.height/2);
   await p.touchscreen.tap(x,y);await shell.locator(':scope[data-extra-step=handoff]').waitFor();const t=await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('[data-extra-type]')?.dataset.extraType,[x,y]);
   if(t==='private-ready')await p.touchscreen.tap(x,y);else await act('private-ready').press('Enter');
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert.equal(await shell.getAttribute('data-extra-step'),'handoff','rapid second gesture must not expose the private turn');await hidden();await geometry('guarded handoff');
  };
  try{
   await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
   await p.locator('[data-action=open-'+game+']:visible').first().tap();await step('setup');await shot('setup');
   if(game==='truths'){
    await rapidHandoff();await deliberate('private-ready');await step('choose');await p.reload();await step('handoff');await hidden();await deliberate('private-ready');await step('choose');await tap('lie','2');await step('tell');await hidden();await tap('story-done');await step('voter-handoff');
    for(let i=0;i<2;i++){await deliberate('voter-ready');await step('vote');await tap('vote',i===0?'2':'3');await step(i===0?'voter-handoff':'waiting-reveal');}
    await hidden();await deliberate('reveal');await step('revealed');assert.equal(await secret(),1);await shot('result');assert.match(await shell.textContent(),/Угадали: 1 из 2/);await background();await step('waiting-reveal');await hidden('Факт 2');await foreground();await p.reload();await step('waiting-reveal');await hidden('Факт 2');await deliberate('reveal');await step('revealed');await tap('next');await step('setup');assert.equal((await saved()).lie,null);
   }else if(game==='twenty'){
    await rapidHandoff();await deliberate('private-ready');await step('host-secret');const target=await shell.locator('[data-extra-secret]').textContent();assert.ok(target);await shot('private');await p.reload();await step('handoff');await hidden(target);await deliberate('private-ready');await step('host-secret');assert.equal(await shell.locator('[data-extra-secret]').textContent(),target);await tap('ready');await step('questions');await hidden(target);
    for(let i=0;i<20;i++){await tap('answer-yes',String(i));if(i<19)await p.waitForFunction(n=>document.querySelector('.extra-body')?.textContent.includes('Вопросы: '+n+' / 20'),i+1)}
    await step('answer-hidden');await hidden(target);await tap('undo');await step('questions');await tap('answer-no','19');await step('answer-hidden');await deliberate('reveal');await step('revealed');assert.equal(await shell.locator('[data-extra-secret]').textContent(),target);await shot('result');await background();await step('answer-hidden');await hidden(target);await foreground();await tap('finish');await step('finished');assert.equal((await saved()).targetId,null);
   }else if(game==='assoc'){
    await tap('duration','30');await tap('seed-mode','own');await shell.locator('[data-extra-field=seed]').fill('Сосна');await tap('start');await step('ready');await tap('ready');await step('writing');const word=shell.locator('[data-extra-field=word]');await word.fill('Ёлка');await tap('add','1');await step('ready');await tap('ready');await step('writing');assert.equal(await word.evaluate(n=>document.activeElement===n),false,'keyboard must only open on user input');await word.tap();
    // Emulated Android IME geometry and real CDP composition, not a physical phone.
    const keyboardHeight=Math.round(h*.58);await p.evaluate(v=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>v});visualViewport.dispatchEvent(new Event('resize'));},keyboardHeight);
    await p.waitForFunction(()=>{const f=document.activeElement,b=document.querySelector('.extra-body')?.getBoundingClientRect(),r=f?.getBoundingClientRect(),footer=document.querySelector('.extra-footer')?.getBoundingClientRect();return f?.matches('[data-extra-field=word]')&&b&&r&&footer&&r.top>=b.top-1&&r.bottom<=b.bottom+1&&footer.bottom<=visualViewport.height+1;});
    const client=await c.newCDPSession(p);await client.send('Input.imeSetComposition',{text:'елка',selectionStart:4,selectionEnd:4});await client.send('Input.insertText',{text:'елка'});assert.equal(await word.inputValue(),'елка');await word.press('Enter');await p.getByText('Это слово уже было. Попробуй другое.').waitFor();assert.equal(await word.inputValue(),'елка');assert.equal(await word.evaluate(n=>document.activeElement===n),true);await shot('duplicate');await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});await word.fill('Кора');await word.press('Enter');await step('ready');await client.detach();await tap('ready');await step('writing');await tap('pause');await step('paused');await p.reload();await step('paused');await tap('resume');await step('writing');await tap('stop');await step('result');assert.match(await shell.textContent(),/Слов в цепочке: 3/);await shot('result');await tap('finish');await step('finished');assert.deepEqual((await saved()).chain,[]);
   }else{
    await tap('category','fantasy');await tap('start');await step('play');const card=(await saved()).cardId;await shot('dilemma');await tap('pick','a');await shell.locator('[data-extra-type=pick][data-value=a][aria-pressed=true]').waitFor();await background();await shell.locator('[data-extra-type=pick][data-value=a][aria-pressed=false]').waitFor();await foreground();await tap('next');await p.waitForFunction(([g,id])=>{const s=JSON.parse(localStorage.getItem('unify-extra-game-v1:'+g)||'null')?.state;return !!s?.cardId&&s.cardId!==id},[game,card]);await step('play');assert.notEqual((await saved()).cardId,card);
    if(w===393){
     const seen=new Set([card,(await saved()).cardId]);
     while(seen.size<40){const previous=(await saved()).cardId;await tap('next');await p.waitForFunction(([g,id])=>{const s=JSON.parse(localStorage.getItem('unify-extra-game-v1:'+g)||'null')?.state;return s?.phase==='play'&&s.cardId!==id},[game,previous]);const next=(await saved()).cardId;assert.ok(!seen.has(next),'theme must offer forty distinct cards before restart');seen.add(next);}
     const last=(await saved()).cardId;await tap('next');await step('cycle');await p.reload();await step('cycle');await tap('new-cycle');await step('play');assert.notEqual((await saved()).cardId,last);assert.equal((await saved()).used.length,1);
    }
    await tap('finish');await step('finished');assert.equal((await saved()).cardId,null);assert.equal((await saved()).selected,null);
   }
   await c.setOffline(true);await p.reload();await shell.waitFor();await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await geometry('offline reload');await c.setOffline(false);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('PASS',game,w+'×'+h);
  }catch(error){await shot('failure').catch(()=>{});throw error}finally{await c.close()}
 }
}finally{await browser?.close();server.closeAllConnections();server.close()}
