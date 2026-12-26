import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
const {server,url}=await startDistServer();let b;
try{
 b=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 const c=await b.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'no-preference'});
 // Observe winter weather scheduling without changing any frame, timing or game state.
 await c.addInitScript(()=>{
   const clear=CanvasRenderingContext2D.prototype.clearRect;
   window.__rainDrawTimes=[];
   CanvasRenderingContext2D.prototype.clearRect=function(...args){
     if(this.canvas.classList.contains('hub-ambient')&&this.canvas.parentElement?.dataset.scene==='cafe')window.__rainDrawTimes.push(performance.now());
     return clear.apply(this,args);
   };
 });
 const p=await c.newPage();p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
 await p.evaluate(async()=>{await navigator.serviceWorker.ready;localStorage.setItem('unify-company-v1','[{"name":"А"},{"name":"Б"}]');localStorage.setItem('unify-company-prompted-v1','1')});
 await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await c.setOffline(true);
 const selector='#hub-backdrop canvas.hub-ambient';
 const visible=()=>p.waitForFunction(sel=>{const el=document.querySelector(sel);return el&&!el.hidden},selector);
 const pixels=()=>p.locator(selector).evaluate(el=>el.toDataURL());
 const sizes=()=>p.locator('#hub-backdrop').evaluate(e=>Array.from(e.children).map(el=>[el.offsetWidth,el.offsetHeight,getComputedStyle(el).objectPosition,getComputedStyle(el).objectFit]));
 for(const scene of ['cabin','cafe','campfire','veranda','winterVillage']){
  await p.evaluate(s=>{sessionStorage.removeItem('unify-hub-session-v1');localStorage.setItem('unify-hub-scene-v1',JSON.stringify({scene:s,opens:0,day:null}))},scene);
  await p.reload();await visible();
  assert.equal(await p.locator('#hub-backdrop').getAttribute('data-scene'),scene);
  // The actual offline plate matters: previously the live canvas animated
  // correctly but the shipped café WebP still painted 30 stationary streaks.
  // These spot-colours are unique to the former baked particles on each plate.
  const inks={cafe:[0x85798c],campfire:[0xe6a365],cabin:[0xc7a69d,0x947c8c],veranda:[0xc7a69d,0x947c8c]};
  if(inks[scene]){
    const count=await p.locator('#hub-backdrop img').evaluate((im,inks)=>{
      const copy=document.createElement('canvas');copy.width=im.naturalWidth;copy.height=im.naturalHeight;
      const ctx=copy.getContext('2d');ctx.drawImage(im,0,0);
      const rgba=ctx.getImageData(0,0,copy.width,copy.height).data;
      let count=0;
      for(let j=0;j<rgba.length;j+=4) if(inks.includes(rgba[j]*65536+rgba[j+1]*256+rgba[j+2]))count++;
      return count;
    },inks[scene]);
    assert.equal(count,0,'Stationary atmospheric pixels embedded in '+scene+' plate');
  }
  const a=await pixels();await p.waitForTimeout(600);assert.notEqual(await pixels(),a,scene);
  if(scene==='cafe'){
    // Observe the shipped animation through the actual offline app for more
    // than one complete fall, not just its pure drawing function. All of the
    // sky and street air (3 heights x 12 columns) must get visible droplets.
    const coverage=await p.locator(selector).evaluate(async el=>{
      const hits=Array.from({length:3},()=>Array(12).fill(0));
      const ctx=el.getContext('2d');
      for(let sample=0;sample<72;sample++){
        const rgba=ctx.getImageData(0,0,180,144).data;
        for(let y=0;y<144;y++)for(let x=0;x<180;x++){
          const i=4*(y*180+x),r=rgba[i],g=rgba[i+1],b=rgba[i+2],a=rgba[i+3];
          if(a>=36&&r>=160&&g>=180&&b>=180&&Math.abs(b-r)<40)hits[Math.floor(y/48)][Math.floor(x/15)]++;
        }
        await new Promise(r=>setTimeout(r,90));
      }
      return hits;
    });
    for(const row of coverage){
      const mean=row.reduce((a,b)=>a+b)/row.length;
      assert.ok(mean>12&&Math.min(...row)>0,'Empty snow column in the live canvas: '+row.join(','));
    }
    console.log('cafe rain coverage across the full sky and street',coverage);
    const cadence=await p.evaluate(()=>{
      const times=window.__rainDrawTimes,intervals=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
      return {draws:times.length,median:intervals[Math.floor(intervals.length/2)],min:intervals[0],
        p95:intervals[Math.floor(intervals.length*.95)],hz:1000*(times.length-1)/(times.at(-1)-times[0])};
    });
    assert.ok(cadence.draws>25&&cadence.min>=12,'Rain scheduler stalled or ignored the display-rate cap: '+JSON.stringify(cadence));
    console.log('cafe rain actual draw cadence',cadence);

  }

  const [img,canvas]=await sizes();assert.deepEqual(canvas,img,scene);
  await p.emulateMedia({reducedMotion:'reduce'});await p.locator(selector+'[hidden]').waitFor({state:'attached'});
  const still=await pixels(),draws=await p.evaluate(()=>window.__rainDrawTimes.length);
  await p.waitForTimeout(350);assert.equal(await pixels(),still);
  if(scene==='cafe')assert.equal(await p.evaluate(()=>window.__rainDrawTimes.length),draws,'Hidden rain is still rendering');
  await p.emulateMedia({reducedMotion:'no-preference'});await visible();
  console.log(scene, 'moving offline, reduced motion stops, equal cover geometry');
 }
 const hit=a=>p.locator('[data-action="'+a+'"]:visible').first().click();
 await hit('open-company');await p.locator('#company-dialog[open] input').first().click();
 const geometry=await sizes();
 for(const h of [506,300]){await p.setViewportSize({width:393,height:h});await p.waitForFunction(h=>innerHeight===h,h);assert.deepEqual(await sizes(),geometry);}
 await p.setViewportSize({width:393,height:873});await hit('company-done');
 await p.setViewportSize({width:700,height:350});await p.waitForFunction(()=>matchMedia('(orientation:landscape)').matches);
 const [img,canvas]=await sizes();assert.deepEqual(canvas,img);
 await p.setViewportSize({width:393,height:873});await hit('open-danetki');await p.locator('#hub-backdrop[hidden]').waitFor({state:'attached'});
 await p.locator(selector+'[hidden]').waitFor({state:'attached'});const stopped=await pixels();await p.waitForTimeout(500);assert.equal(await pixels(),stopped);
 await hit('back-unify');await p.waitForFunction(()=>!document.querySelector('#app').inert&&!document.body.classList.contains('scene-switching'));await visible();
 await hit('open-unify-settings');const dlg=p.locator('#unify-settings-dialog');await dlg.locator('[data-section=device]').click();await dlg.locator('[data-section=motion]').click();
 await dlg.locator('[data-setting=calmMotion]').click();await dlg.locator('[data-action=close-dialog]').click();
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('unify-app-settings-v1')).calmMotion),true);
 await p.locator('html[data-calm-motion=true]').waitFor({state:'attached'});await p.locator(selector+'[hidden]').waitFor({state:'attached'});
 const frozen=await pixels();await p.waitForTimeout(500);assert.equal(await pixels(),frozen);
 assert.deepEqual(errors,[]);console.log('PASS geometry, lifecycle, all five local animated scenes');
}finally{await b?.close();server.closeAllConnections();server.close();}
