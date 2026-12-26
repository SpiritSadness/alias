// Recovered game A tests, actual hub routes and touch, not a developer bridge.
// Default uses dist. E2E_WEB_ROOT may point at a local integrated source tree.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';

const {url,server}=await startDistServer(process.env.E2E_WEB_ROOT||undefined);
const offline=process.env.E2E_OFFLINE!=='0';
let browser;
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for(const [id,width,height]of [['five',393,873],['spy',320,640],['croc',640,360],['who',360,800],['spy',393,873],['spy',700,350]]){
  const c=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:offline?'allow':'block'}),outside=[],errors=[];
  try{
   await c.route('**/*',r=>{if(new URL(r.request().url()).origin!==new URL(url).origin){outside.push(r.request().url());return r.abort()}return r.continue()});
   await c.addInitScript(()=>{if(!sessionStorage.getItem('prepared')){localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-company-v1',JSON.stringify([{id:'qa-a',name:'Александра-Ярослава',slot:0},{id:'qa-b',name:'Александра-Ярослава',slot:3},{id:'qa-c',name:'',slot:8}]));sessionStorage.setItem('prepared','1');}});
   const p=await c.newPage();p.on('pageerror',err=>errors.push(String(err)));p.setDefaultTimeout(7500);
   const shell=p.locator('[data-extra-game="'+id+'"]'),entry=p.locator('[data-action="open-'+id+'"]:visible').first();
   const button=(type,attr='')=>shell.locator('[data-action=extra-act][data-extra-type="'+type+'"]'+attr).first();
   const tap=async(type,attr)=>{await p.waitForTimeout(300);await button(type,attr).tap();},deliberate=async type=>{await p.waitForTimeout(475);await tap(type);};
   const open=async()=>{await entry.tap();await shell.waitFor();};
   const without=async secret=>{assert.ok(!(await shell.innerText()).includes(secret),id+' leaks '+secret);assert.ok(!(await shell.ariaSnapshot()).includes(secret),id+' accessibility leaks '+secret);};
   const inspect=async()=>{
    assert.ok(await shell.isVisible());
    const geometry=await (await p.waitForFunction(id=>{const n=document.querySelector('[data-extra-game="'+id+'"]'),r=n?.querySelector('.extra-body')?.getBoundingClientRect();return r&&r.height>0&&n.clientWidth>0?[innerWidth,document.body.scrollWidth,n.clientWidth,n.scrollWidth]:null;},id)).jsonValue();
    assert.ok(geometry[1]<=geometry[0]+1&&geometry[3]<=geometry[2]+1,JSON.stringify(geometry));
   };
   const reload=async next=>{await p.reload();await Promise.race([shell.waitFor(),entry.waitFor()]);if(!(await shell.isVisible()))await open();await button(next).waitFor();};
   const samePointGuard=async()=>{
     await p.waitForTimeout(380);
     const hide=button('hide');await hide.scrollIntoViewIfNeeded();const box=await hide.boundingBox();assert.ok(box);
     const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
     await p.touchscreen.tap(x,y);await button('peek').waitFor();
     const under=await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('[data-extra-type]')?.dataset.extraType,[x,y]);
     if(under==='peek'){await p.touchscreen.tap(x,y);await p.waitForTimeout(100);}
     else await p.touchscreen.tap(x,y);
     await button('peek').waitFor();
     assert.equal(await shell.getAttribute('data-extra-step'),'pass','same physical double tap must not reveal next role');
   };
   await p.goto(url);
   if(offline){
    await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
    await p.waitForFunction(()=>navigator.serviceWorker.controller,{},{timeout:25000});
    await c.setOffline(true);
    const cached=await p.reload({waitUntil:'domcontentloaded'});
    assert.ok(cached.fromServiceWorker(),'the actual hub document must load from the service worker');
   }
   await open();await inspect();
   if(id==='spy')await tap('rounds','[data-value="'+(width===393?3:1)+'"]');
   if(id==='croc')await tap('seconds','[data-value="30"]');
   await tap('start');
   if(id==='five'){
    await deliberate('peek');await inspect();await tap('go');await tap('pause');await tap('resume');
    await button('yes').waitFor({timeout:8500});await tap('yes');await tap('next');await button('peek').waitFor();
    await deliberate('peek');await tap('go');await button('answered').waitFor();await tap('answered');await button('yes').waitFor();await tap('yes');await button('next').waitFor();
   }else if(id==='spy'){
    await tap('deal');
    for(let i=0;i<3;i++){
     await deliberate('peek');await button('hide').waitFor();const secret=await shell.locator('h2').first().innerText();
     await reload('peek');await without(secret);await deliberate('peek');await button('hide').waitFor();
     if(i===0)await samePointGuard();
     else{await tap('hide');await button(i<2?'peek':'discuss').waitFor();}
     // Public discussion contains the original candidate list; a secret phrase is never singled out here.
     if(i<2)await without(secret);
    }
    await tap('discuss');await tap('accuse','[data-player-id="qa-b"]');await tap('back');await tap('back');await tap('draw');await tap('confirmDraw');
    await button('next').waitFor();await inspect();await tap('next');
    if(width===393){
      for(let round=1;round<3;round++){
       await button('deal').waitFor();await tap('deal');
       for(let i=0;i<3;i++){await deliberate('peek');await tap('hide');await button(i<2?'peek':'discuss').waitFor();}
       await tap('draw');await tap('confirmDraw');await button('next').waitFor();await tap('next');
      }
    }
    await button('again').waitFor();
   }else if(id==='croc'){
    await deliberate('peek');await tap('swap');await button('swap').waitFor({state:'detached'});
    const secret=await shell.locator('h2').first().innerText();
    await reload('peek');await without(secret);await deliberate('peek');await button('go').waitFor();
    assert.equal(await shell.locator('h2').first().innerText(),secret);
    await tap('go');await button('guess').waitFor();await without(secret);await tap('pause');await tap('resume');
    await tap('guess');await button('reveal').waitFor();await without(secret);await deliberate('reveal');await button('hide').waitFor();
    assert.ok((await shell.innerText()).includes(secret));await tap('hide');await button('reveal').waitFor();await without(secret);
    await tap('next');await button('peek').waitFor();
    await deliberate('peek');await tap('go');
    await button('yes').waitFor({timeout:35000});await tap('yes');await button('next').waitFor();
   }else if(id==='who'){
    await tap('skip');await tap('poll');for(let i=0;i<3;i++){
     await deliberate('ballot');if(i===0){await reload('ballot');await deliberate('ballot');}
     await tap('cast','[data-player-id="'+(i===0?'qa-a':'qa-b')+'"]');
    }
    await button('next').waitFor();assert.ok((await shell.innerText()).includes('№4'));await inspect();await tap('next');await button('poll').waitFor();
   }
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('PASS',id,width+'x'+height);
  }finally{await c.close();}
 }
}finally{await browser?.close();server.closeAllConnections();server.close();}
