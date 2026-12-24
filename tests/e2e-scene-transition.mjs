import {strict as assert} from 'node:assert';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';

const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const dest=process.env.SCENE_EVIDENCE;
if(dest) await mkdir(dest,{recursive:true});
const routes=[
  ['open-alias','[data-action=new-game]','alias'],
  ['open-tod','[data-action=tod-start-table]','tod'],
  ['open-never','[data-action=never-start]','never'],
  ['open-danetki','.danetki-shell','danetki']
];
try{
 for(const [w,h,mode] of [[393,873,'normal'],[320,568,'normal'],[393,873,'calm'],[393,873,'reduce']]){
  const errors=[],external=[];
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:mode==='reduce'?'reduce':'no-preference',serviceWorkers:'block'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():(external.push(r.request().url()),r.abort()));
  await ctx.addInitScript(mode=>{
    localStorage.setItem('unify-offline-choice-v1','1');
    localStorage.setItem('unify-company-v1',JSON.stringify(['Ника','Макс','Аня'].map((name,slot)=>({name,slot,id:'seat-'+slot}))));
    localStorage.setItem('unify-company-prompted-v1','1');
    localStorage.setItem('unify-app-settings-v1',JSON.stringify({calmMotion:mode==='calm'}));
  },mode);
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
  await p.goto(url,{waitUntil:'domcontentloaded'});
  if(mode==='normal'){
    await p.waitForFunction(()=>document.documentElement.dataset.startup==='revealing');
    const box=await p.locator('[data-action=open-alias]').boundingBox();
    const covered=await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('#startup-curtain')!==null,{x:box.x+box.width/2,y:box.y+box.height/2});
    assert.ok(covered,'first touch must hit only the fading brand curtain');
    await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
    // A direct DOM click is also rejected during the same startup stage.
    await p.evaluate(()=>{if(document.documentElement.dataset.startup==='revealing')document.querySelector('[data-action=open-alias]').click();});
    assert.equal(await p.locator('body').evaluate(el=>el.classList.contains('scene-switching')),false);
  }
  await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
  assert.equal(await p.locator('#startup-curtain').evaluate(el=>getComputedStyle(el).opacity),'0');
  await p.locator('[data-action=open-alias]').waitFor();await p.evaluate(()=>document.fonts.ready);
  for(const [action,target,route] of routes){
   for(const [currentAction,nextSelector,direction] of [[action,target,'enter'],['back-unify','[data-action=open-alias]','return']]){
    await p.evaluate(()=>{
      window.sceneTrace=[];cancelAnimationFrame(window.sceneRaf);
      const body=document.body,root=document.querySelector('#app');
      let last=false;
      const sample=()=>{
        const active=body.classList.contains('scene-switching'),moving=body.classList.contains('scene-camera-moving');
        if(active||last){
          const overlay=document.querySelector('.scene-journey');
          sceneTrace.push({active,moving,inert:root.inert,route:body.dataset.sceneRoute,direction:body.dataset.sceneDirection,startupCover:Number(getComputedStyle(document.querySelector('#startup-curtain')).opacity),overlay:overlay?Number(getComputedStyle(overlay).opacity):0,shade:overlay?Number(getComputedStyle(overlay,'::after').opacity):0,time:performance.now()});
        }
        last=active;window.sceneRaf=requestAnimationFrame(sample);
      };
      window.sceneRaf=requestAnimationFrame(sample);
    });
    if(dest&&mode==='normal'&&w===393)await p.screenshot({path:dest+'/'+action+'-'+currentAction+'-0.png'});
    await p.locator('[data-action="'+currentAction+'"]:visible').first().click();
    if(mode==='normal'){
      await p.waitForFunction(()=>document.body.classList.contains('scene-camera-moving'));
      // Rapid/direct click and native hit testing cannot retarget active camera.
      assert.equal(await p.locator('#app').evaluate(el=>el.inert),true);
      await p.evaluate(()=>document.querySelector('#app [data-action=back-unify], #app [data-action=open-alias]')?.click());
      let samples=[];
      for(let i=1;i<=5;i++){
        await p.waitForTimeout(240);
        const frame=await p.evaluate(()=>{
          const root=document.querySelector('#app'),canvas=document.querySelector('#winter-canvas');
          const dan=root.querySelector('.dan-shell');
          return dan ? getComputedStyle(root).transform : canvas.toDataURL();
        });
        samples.push(frame);
        if(dest&&w===393)await p.screenshot({path:dest+'/'+action+'-'+currentAction+'-'+i+'.png'});
      }
      assert.ok(new Set(samples).size>=4,'Real scene camera/artwork must progress; no frozen loading slide');
    }
    await p.locator(nextSelector).waitFor();
    await p.waitForFunction(()=>!document.querySelector('#app').inert&&!document.body.classList.contains('scene-switching'));
    await p.waitForTimeout(32);
    if(dest&&mode==='normal'&&w===393)await p.screenshot({path:dest+'/'+action+'-'+currentAction+'-6.png'});
    const trace=await p.evaluate(()=>{cancelAnimationFrame(sceneRaf);return sceneTrace;});
    if(mode==='normal'){
      const frames=trace.filter(x=>x.moving);
      assert.ok(frames.length>45,JSON.stringify(trace));
      assert.ok(frames.every(x=>x.active&&x.inert&&x.route===route&&x.direction===direction&&x.startupCover===0),JSON.stringify(frames));
      // Hub image is allowed only at arrival/departure; at mid-flight the
      // complete viewport must show the live game world, not a curtain.
      const overlap=frames.filter(x=>x.overlay>.005&&x.overlay<.995&&x.shade<.995);
      assert.deepEqual(overlap,[],'Endpoint worlds must never crossfade through each other');
      const mid=frames.slice(Math.floor(frames.length*.4),Math.floor(frames.length*.6));
      assert.ok(mid.every(x=>x.overlay<.01),JSON.stringify(mid));
      assert.ok(trace.at(-1)&&!trace.at(-1).inert&&!trace.at(-1).active,JSON.stringify(trace.at(-1)));
      const duration=trace.at(-1).time-trace[0].time;
      assert.ok(duration>=2100&&duration<3000,'Flight duration outside 2100–3000ms: '+duration);
      assert.equal(await p.locator('.scene-journey').count(),0);
      console.log(currentAction+' '+direction+' '+frames.length+' live frames; duration '+Math.round(duration)+'ms');
    }else assert.ok(!trace.some(x=>x.active||x.inert),'Motion reduction should skip the scene camera');
   }
  }
  if(mode==='normal'){
    // A real storage event used to render the outgoing hub on top of the
    // mid-flight winter canvas, stopping the camera. Defer that repaint.
    await p.locator('[data-action=open-alias]').click();
    await p.waitForFunction(()=>document.body.classList.contains('scene-camera-moving'));
    await p.waitForTimeout(650);
    assert.equal(await p.locator('#hub-backdrop').evaluate(el=>el.hidden),true);
    await p.evaluate(()=>{
      const key='unify-company-v1',oldValue=localStorage.getItem(key),players=JSON.parse(oldValue);
      players[0].name='Ника обновлена';
      const newValue=JSON.stringify(players);
      localStorage.setItem(key,newValue);
      window.dispatchEvent(new StorageEvent('storage',{key,oldValue,newValue,storageArea:localStorage}));
    });
    assert.equal(await p.locator('#hub-backdrop').evaluate(el=>el.hidden),true,'Outgoing hub repainted during an active camera');
    await p.waitForFunction(()=>!document.body.classList.contains('scene-switching'));
    await p.locator('[data-action=back-unify]:visible').first().click();
    await p.waitForFunction(()=>!document.body.classList.contains('scene-switching'));
    assert.ok((await p.locator('#app').textContent()).includes('Ника обновлена'),'Updated roster must be consumed by the destination commit');
  }
  if(mode==='normal'){
    await p.evaluate(()=>{
      document.querySelector('[data-action=open-alias]').click();
      if(!document.body.classList.contains('scene-switching'))throw Error('Missing active transition');
      window.dispatchEvent(new Event('pagehide'));
    });
    await p.locator('[data-action=new-game]').waitFor();
    assert.equal(await p.locator('#app').evaluate(el=>el.inert),false);
    assert.equal(await p.locator('body').evaluate(el=>el.classList.contains('scene-switching')),false);
    await p.locator('[data-action=back-unify]:visible').first().click();
    await p.locator('[data-action=open-alias]').waitFor();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS '+[w,h,mode].join('/')+' eight camera directions; no external calls or errors');
  await ctx.close();
 }
}finally{await browser.close();server.closeAllConnections();server.close()}
