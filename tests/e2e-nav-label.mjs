// Verify the user-facing accessibility tree, not just an aria-label string.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer(process.env.UNIFY_LABEL_DIST);let browser;const failures=[],rows=[];
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 const c=await browser.newContext({viewport:{width:393,height:873},locale:'ru-RU',isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
 await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
 await c.addInitScript(()=>{if(!localStorage.getItem('unify-company-v1')){localStorage.setItem('unify-company-v1',JSON.stringify([{name:'Ирина'},{name:'Андрей'}]));localStorage.setItem('unify-offline-choice-v1','1');}});
 const p=await c.newPage();await p.goto(url);const build=await p.locator('meta[name=unify-build]').getAttribute('content');
 if(process.env.UNIFY_EXPECT_BUILD)assert.equal(build,process.env.UNIFY_EXPECT_BUILD);
 const action=a=>p.locator('[data-action="'+a+'"]:visible').first();
 const normalize=s=>s.toLocaleLowerCase('ru').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 async function scan(scene){
  // Literal letters/digits, not non-linguistic +/−/× or a decorative wheel illustration.
  const labelled=await p.locator('#app button[aria-label]:visible').evaluateAll(bs=>bs.map(b=>{
   const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let n;const words=[];
   while(n=w.nextNode())if(n.parentElement.checkVisibility()&&!n.parentElement.closest('svg')&&n.textContent.trim())words.push(n.textContent.trim());
   return {name:b.getAttribute('aria-label'),visible:words.join(' '),action:b.dataset.action};
  }));
  for(const b of labelled){const text=normalize(b.visible);if(text&&!normalize(b.name).includes(text))failures.push([scene,b]);}
 }
 await scan('hub');
 for(const [game,start] of [['tod','tod-start-table'],['never','never-start']]){
  await action('open-'+game).click();await action(start).waitFor();await scan(game+'-setup');
  for(const input of ['keyboard','touch']){
   await action(start).click();const physical=action(game+'-back-setup');await physical.waitFor();
   const visible=(await physical.innerText()).trim();
   const byName=p.getByRole('button',{name:/^Назад(?:\s|$)/i});const count=await byName.count();
   rows.push({build,game,input,visible,roleMatches:count,computedTree:(await physical.ariaSnapshot()).trim()});await scan(game+'-play');
   if(count!==1||visible!=='Назад'){failures.push([game,input,visible,count]);await physical.click();await action(start).waitFor();continue;}
   assert.equal(await byName.getAttribute('data-action'),game+'-back-setup');
   if(input==='keyboard'){
     let focused=false;for(let i=0;i<32&&!focused;i++){await p.keyboard.press('Tab');focused=await byName.evaluate(e=>document.activeElement===e);}
     assert.ok(focused,'Back reachable by normal Tab');await p.keyboard.press('Enter');
   }else{await byName.tap();}
   await action(start).waitFor();assert.equal(await p.getByRole('button',{name:/^Назад(?:\s|$)/i}).count(),0);
   assert.equal(await p.locator('header.party-header button').count(),4);
  }
  assert.equal(await p.getByRole('button',{name:'Главное меню',exact:true}).count(),0);
  await p.getByRole('button',{name:/^К играм/}).click();
  await action('open-'+game).waitFor();
 }
 await action('open-alias').click();await action('new-game').waitFor();await scan('alias-menu');await action('open-words').click();await scan('alias-dictionary');
 console.log(JSON.stringify({build,rows,failures}));assert.deepEqual(failures,[],'Visible words must be present in the accessible name; Back must resolve by the spoken visible label.');console.log('PASS 4 real role-based actions: ToD and Never, keyboard Tab+Enter and touch.');
}finally{await browser?.close();server.closeAllConnections();server.close();}
