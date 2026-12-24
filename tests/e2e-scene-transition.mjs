import {strict as assert} from 'node:assert';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';

const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const dest=process.env.SCENE_EVIDENCE;
if(dest) await mkdir(dest,{recursive:true});
const routes=[
  ['open-alias','[data-action=new-game]','alias','left','right'],
  ['open-tod','[data-action=tod-start-table]','tod','right','left'],
  ['open-never','[data-action=never-start]','never','down','up'],
  ['open-danetki','.danetki-shell','danetki','up','down']
];
try {
 for(const [w,h,mode] of [[393,873,'normal'],[320,568,'normal'],[393,873,'calm'],[393,873,'reduce']]){
  const errors=[], external=[];
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:mode==='reduce'?'reduce':'no-preference',serviceWorkers:'block'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():(external.push(r.request().url()),r.abort()));
  await ctx.addInitScript(mode=>{
    localStorage.setItem('unify-offline-choice-v1','1');
    localStorage.setItem('unify-company-v1',JSON.stringify(['Ника','Макс','Аня'].map((name,slot)=>({name,slot,id:'seat-'+slot}))));
    localStorage.setItem('unify-company-prompted-v1','1');
    localStorage.setItem('unify-app-settings-v1',JSON.stringify({calmMotion:mode==='calm'}));
  },mode);
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
  await p.goto(url);await p.locator('[data-action=open-alias]').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  for(const [action,target,world,direction,reverse] of routes){
    for(const [currentAction,nextSelector,nextWorld,nextDirection] of [[action,target,world,direction],['back-unify','[data-action=open-alias]','hub',reverse]]){
      await p.evaluate(()=>{
        window.sceneTrace=[];
        const body=document.body,root=document.querySelector('#app');
        window.sceneObserver?.disconnect();
        window.sceneObserver = new MutationObserver(()=>{const j=document.querySelector('.scene-journey'); sceneTrace.push({covered:body.classList.contains('scene-covered'),switching:body.classList.contains('scene-switching'),inert:root.inert,world:j?.dataset.world,direction:j?.dataset.direction,transform:j?getComputedStyle(j).transform:null,entry:root.querySelector('[data-action=open-alias]')!==null,time:performance.now()});});
        sceneObserver.observe(body,{attributes:true,attributeFilter:['class']});
        sceneObserver.observe(root,{attributes:true,childList:true});
      });
      const hit=p.locator('[data-action="'+currentAction+'"]:visible').first();
      await hit.click();
      if(dest&&mode==='normal'&&w===393){
        const samples=[];
        // Real compositor frames, including a full-coverage swap.
        for(const [i,delay] of [130,250,265,280,280].entries()){
          await p.waitForTimeout(delay);
          const desc=await p.evaluate(()=>{const j=document.querySelector('.scene-journey');return {transform:j?getComputedStyle(j).transform:null,phase:j?.className,inert:document.querySelector('#app').inert};});
          samples.push(desc);
          await p.screenshot({path:dest+'/'+action+'-'+currentAction+'-'+i+'.png'});
        }
        console.log(currentAction+' frame sequence '+JSON.stringify(samples));
      }
      await p.locator(nextSelector).waitFor();
      await p.waitForFunction(()=>!document.querySelector('#app').inert&&!document.body.classList.contains('scene-switching'));
      const trace=await p.evaluate(()=>{sceneObserver.disconnect();return sceneTrace;});
      if(mode==='normal'){
        assert.ok(trace.some(x=>x.inert&&x.covered&&x.switching),JSON.stringify(trace));
        assert.ok(trace.some(x=>x.inert&&!x.covered&&x.switching),JSON.stringify(trace));
        assert.ok(trace.at(-1)&&!trace.at(-1).inert&&!trace.at(-1).switching,JSON.stringify(trace));
        const first=trace.find(x=>x.switching);
        const covered=trace.find(x=>x.covered);
        assert.equal(covered.transform,'matrix(1, 0, 0, 1, 0, 0)');
        assert.equal(covered.world,nextWorld);
        assert.equal(covered.direction,nextDirection);
        assert.equal(covered.entry,nextWorld==='hub');
        assert.ok(trace.at(-1).time-first.time>=1200&&trace.at(-1).time-first.time<1900,'Journey duration outside 1200–1900ms');
        assert.equal(await p.locator('.scene-journey').count(),0);
      }else assert.ok(!trace.some(x=>x.switching||x.inert),'Motion reduction should skip the scene curtain');
    }
  }
  if(mode==='normal'){
    // Danetki's real backdrop is inline DOM artwork, not the ambient canvas.
    // It must slide with the world while only navigation/dossier fade away.
    await p.locator('[data-action=open-danetki]').click();
    await p.waitForFunction(()=>{
      const body=document.body,root=document.querySelector('#app'),nav=root.querySelector('.dan-nav');
      return body.classList.contains('scene-arriving')&&nav&&
        Number(getComputedStyle(nav).opacity)<.02&&
        Number(getComputedStyle(root).opacity)===1&&
        getComputedStyle(root).transform!=='none';
    });
    await p.waitForFunction(()=>!document.querySelector('.scene-journey'));
    await p.locator('[data-action=back-unify]:visible').click();
    await p.waitForFunction(()=>{
      const body=document.body,root=document.querySelector('#app'),nav=root.querySelector('.dan-nav');
      return body.classList.contains('scene-departing')&&nav&&
        Number(getComputedStyle(nav).opacity)<.02&&
        Number(getComputedStyle(root).opacity)===1&&
        getComputedStyle(root).transform!=='none';
    });
    await p.waitForFunction(()=>!document.querySelector('.scene-journey'));
  }
  if(mode==='normal'){
    // Simulate an interruption after the tap but before the destination paints.
    await p.evaluate(()=>{
      document.querySelector('[data-action=open-alias]').click();
      if(!document.body.classList.contains('scene-switching'))throw Error('Missing active transition');
      window.dispatchEvent(new Event('pagehide'));
    });
    await p.locator('[data-action=new-game]').waitFor();
    assert.equal(await p.locator('#app').evaluate(el=>el.inert),false);
    assert.equal(await p.locator('body').evaluate(el=>el.classList.contains('scene-switching')),false);
    await p.locator('[data-action=back-unify]:visible').click();
    await p.locator('[data-action=open-alias]').waitFor();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS '+[w,h,mode].join('/')+' eight scene directions; curtain cleared; no external calls or errors');
  await ctx.close();
 }
} finally {await browser.close();server.closeAllConnections();server.close()}
