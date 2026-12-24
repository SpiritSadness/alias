import {strict as assert} from 'node:assert';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';

const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const dest=process.env.SCENE_EVIDENCE;
if(dest) await mkdir(dest,{recursive:true});
const routes=[
  ['open-alias','[data-action=new-game]'],
  ['open-tod','[data-action=tod-start-table]'],
  ['open-never','[data-action=never-start]'],
  ['open-danetki','.danetki-shell']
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
  for(const [action,target] of routes){
    for(const [currentAction,nextSelector] of [[action,target],['back-unify','[data-action=open-alias]']]){
      await p.evaluate(()=>{
        window.sceneTrace=[];
        const body=document.body,root=document.querySelector('#app');
        window.sceneObserver?.disconnect();
        window.sceneObserver = new MutationObserver(()=>sceneTrace.push({covered:body.classList.contains('scene-covered'),switching:body.classList.contains('scene-switching'),inert:root.inert,opacity:Number(getComputedStyle(body,'::after').opacity),time:performance.now()}));
        sceneObserver.observe(body,{attributes:true,attributeFilter:['class']});
        sceneObserver.observe(root,{attributes:true,childList:true});
      });
      const hit=p.locator('[data-action="'+currentAction+'"]:visible').first();
      await hit.click();
      if(dest&&mode==='normal'&&w===393){
        const samples=[];
        // Capture visible frame sequence (not a synthetic renderer).
        await p.waitForTimeout(45);
        for(let i=0;i<3;i++){
          const desc=await p.evaluate(()=>({opacity:Number(getComputedStyle(document.body,'::after').opacity),inert:document.querySelector('#app').inert}));
          samples.push(desc);
          await p.screenshot({path:dest+'/'+action+'-'+currentAction+'-'+i+'.png'});
          await p.waitForTimeout(30);
        }
        console.log(currentAction+' frame opacity '+JSON.stringify(samples));
      }
      await p.locator(nextSelector).waitFor();
      await p.waitForFunction(()=>!document.querySelector('#app').inert&&!document.body.classList.contains('scene-switching'));
      const trace=await p.evaluate(()=>{sceneObserver.disconnect();return sceneTrace;});
      if(mode==='normal'){
        assert.ok(trace.some(x=>x.inert&&x.covered&&x.switching),JSON.stringify(trace));
        assert.ok(trace.some(x=>x.inert&&!x.covered&&x.switching),JSON.stringify(trace));
        assert.ok(trace.at(-1)&&!trace.at(-1).inert&&!trace.at(-1).switching,JSON.stringify(trace));
        const first=trace.find(x=>x.covered);
        assert.ok(trace.at(-1).time-first.time<1200,'Scene curtain remains active too long');
      }else assert.ok(!trace.some(x=>x.switching||x.inert),'Motion reduction should skip the scene curtain');
    }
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
