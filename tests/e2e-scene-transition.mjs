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
    const animated=mode==='normal';
    await p.evaluate(()=>{
      window.sceneTrace=[];cancelAnimationFrame(window.sceneRaf);
      const body=document.body,root=document.querySelector('#app');
      let last=false;
      const sample=()=>{
        const active=body.classList.contains('scene-switching'),moving=body.classList.contains('scene-camera-moving'),arriving=root.classList.contains('is-scene-arriving');
        if(active||arriving||last){
          const overlay=document.querySelector('.scene-journey');
          sceneTrace.push({active,moving,arriving,inert:root.inert,route:body.dataset.sceneRoute,direction:body.dataset.sceneDirection,startupCover:Number(getComputedStyle(document.querySelector('#startup-curtain')).opacity),overlay:overlay?Number(getComputedStyle(overlay).opacity):0,hubHidden:document.querySelector('#hub-backdrop').hidden,amount:Number(body.dataset.sceneAmount),time:performance.now()});
        }
        last=active||arriving;window.sceneRaf=requestAnimationFrame(sample);
      };
      window.sceneRaf=requestAnimationFrame(sample);
    });
    if(dest&&mode==='normal'&&w===393)await p.screenshot({path:dest+'/'+action+'-'+currentAction+'-0.png'});
    await p.locator('[data-action="'+currentAction+'"]:visible').first().click();
    if(animated){
      await p.waitForFunction(()=>document.body.classList.contains('scene-camera-moving'));
      // Rapid/direct click and native hit testing cannot retarget active camera.
      assert.equal(await p.locator('#app').evaluate(el=>el.inert),true);
      await p.evaluate(()=>document.querySelector('#app [data-action=back-unify], #app [data-action=open-alias]')?.click());
      let samples=[];
      for(let i=1;i<=5;i++){
        await p.waitForTimeout(175);
        const frame=await p.evaluate(()=>{
          const root=document.querySelector('#app'),canvas=document.querySelector('#winter-canvas');
          return canvas.toDataURL();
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
    if(mode!=='normal'&&direction==='enter'&&route==='tod'){
      // A stopped decorative clock must not continue ticking after arrival
      // while the actual game's timer remains independent of visual settings.
      await p.waitForTimeout(300);
      const sample=()=>p.locator('#winter-canvas').evaluate(canvas=>canvas.toDataURL());
      const still=await sample();
      for(let j=0;j<3;j++){await p.waitForTimeout(330);assert.equal((await sample())===still,true,'Decorative clock moved in '+mode);}
    }
    if(animated&&direction==='enter'&&['tod','never'].includes(route)){
      // Regression: ending parent fade used to restart the nested CSS
      // entrance, exposing the game background again after controls arrived.
      const stage=p.locator('.unify-stage-content').first();
      assert.equal(await stage.getAttribute('data-scene-arrived'),'true');
      for(let j=0;j<5;j++){
        const style=await stage.evaluate(el=>({opacity:Number(getComputedStyle(el).opacity),name:getComputedStyle(el).animationName}));
        assert.equal(style.name,'none','Nested entrance must not restart after arrival');
        assert.equal(style.opacity,1,'Visible stage must not disappear again');
        await p.waitForTimeout(60);
      }
    }
    const trace=await p.evaluate(()=>{cancelAnimationFrame(sceneRaf);return sceneTrace;});
    assert.equal(await p.locator('#hub-backdrop').evaluate(el=>el.hidden),direction==='enter');
    if(animated){
      const frames=trace.filter(x=>x.moving);
      assert.ok(frames.length>30,JSON.stringify(trace));
      assert.ok(frames.every(x=>x.active&&x.inert&&x.route===route&&x.direction===direction&&x.startupCover===0),JSON.stringify(frames));
      // No inserted endpoint artwork, shadow curtain, or copied scene.
      assert.ok(frames.every(x=>x.overlay===0));
      assert.ok(frames.filter(x=>x.amount>.012&&x.amount<.99).every(x=>x.hubHidden),'The actual hub is painted inside the world canvas during motion');
      assert.ok(trace.at(-1)&&!trace.at(-1).inert&&!trace.at(-1).active,JSON.stringify(trace.at(-1)));
      const arrival=trace.filter(x=>x.arriving);assert.ok(arrival.length>=3&&arrival.every(x=>x.inert&&!x.active),'arrival is opacity-only and inaccessible until visible');
      const duration=frames.at(-1).time-frames[0].time;
      assert.ok(duration>=1150&&duration<1900,'Classic duration outside 1150–1900ms: '+duration);
      if(route==='alias'&&direction==='return'){
        const firstHub=trace.find(f=>!f.hubHidden);
        const firstReady=trace.find(f=>!f.active&&!f.inert);
        assert.ok(firstHub&&firstReady,'Returning hub and real controls were presented');
        assert.ok(firstReady.time-firstHub.time<=165,'No empty visible hub waiting for buttons: '+(firstReady.time-firstHub.time));
      }
      assert.equal(await p.locator('.scene-journey').count(),0);
      console.log(currentAction+' '+direction+' '+frames.length+' live frames; duration '+Math.round(duration)+'ms');
    }else assert.ok(!trace.some(x=>x.active||x.inert||x.arriving),'Reduced/calm must skip all scene routes');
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
    await p.waitForFunction(()=>!document.body.classList.contains('scene-switching')&&!document.querySelector('#app').inert);
    await p.locator('[data-action=back-unify]:visible').first().click();
    await p.waitForFunction(()=>!document.body.classList.contains('scene-switching')&&!document.querySelector('#app').inert);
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
