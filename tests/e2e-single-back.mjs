// A physical Android install remains a separate release check. Supply just the
// Capacitor App callback; run the real navigation/controller and real DOM.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startDistServer,findChromeExecutable } from './e2e-smoke.mjs';

const before=process.env.NAV_BEFORE==='1', dir=process.env.NAV_EVIDENCE;
if(dir) await fs.mkdir(dir,{recursive:true});
const {server,url}=await startDistServer(process.env.NAV_DIST);
let browser;
try {
  browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
  for(const [width,height] of [[393,873],[320,568]]) {
    const ctx=await browser.newContext({viewport:{width,height},locale:'ru-RU',isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
    await ctx.addInitScript(()=>{
      localStorage.setItem('unify-company-v1',JSON.stringify(['Ира','Лев','Маша'].map(name=>({name}))));
      localStorage.setItem('unify-offline-choice-v1','1');
      localStorage.setItem('unify-app-settings-v1',JSON.stringify({guardExit:true}));
      window.Capacitor={Plugins:{App:{
        addListener(type,listener) { if(type==='backButton')window.nativeBack=()=>listener({canGoBack:false});return Promise.resolve({remove:async()=>{}}); },
        minimizeApp(){window.minimized=true;}
      }}};
    });
    const page=await ctx.newPage(),errors=[];
    page.setDefaultTimeout(7500);page.on('pageerror',e=>errors.push(e.message));
    const a=act=>page.locator('[data-action="'+act+'"]:visible').first(),tap=act=>a(act).tap();
    const back=()=>page.evaluate(()=>window.nativeBack());
    async function header(game,phase) {
      const expected=[phase==='setup'?'back-unify':game+'-back-setup','open-company','open-'+game+'-info','toggle-sound'];
      if(before)expected.push('back-unify');
      const buttons=page.locator('.party-header button');
      assert.deepEqual(await buttons.evaluateAll(list=>list.map(b=>b.dataset.action)),expected);
      if(!before){
        for(const box of await buttons.evaluateAll(list=>list.map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height,b.right]}))){
          assert.ok(box[0]>=0&&box[2]>=47.5&&box[3]>=47.5&&box[4]<=width+.5,'tap target: '+box);
        }
        assert.equal(await page.locator('.party-home').count(),0);
      }
      if(dir&&width===393){
        await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
        await page.screenshot({path:path.join(dir,game+'-'+phase+'-'+(before?'before':'after')+'.png'),animations:'disabled'});
      }
    }
    await page.goto(url);await page.waitForFunction(()=>typeof window.nativeBack==='function'&&document.documentElement.dataset.startup==='ready');
    for(const [game,start] of [['never','never-start'],['tod','tod-start-table']]){
      await tap('open-'+game);await a(start).waitFor();await header(game,'setup');
      await tap(start);await a(game+'-back-setup').waitFor();await header(game,'play');
      if(!before){
        await tap('open-company');await page.locator('#company-dialog[open]').waitFor();await back();
        await page.locator('#company-dialog[open]').waitFor({state:'hidden'});await a(game+'-back-setup').waitFor();
        await tap('open-'+game+'-info');await page.locator('#'+game+'-info-dialog[open]').waitFor();await back();
        await page.locator('#'+game+'-info-dialog[open]').waitFor({state:'hidden'});
      }
      if(!before&&game==='tod'){
        await tap('tod-skip-spin');await page.locator('[data-action=tod-pick][data-kind=truth]').tap();
        const text=await page.locator('.tod-prompt-text').innerText();await back();
        const guard=page.locator('#unfinished-task-dialog[open]');await guard.waitFor();
        await back();await guard.waitFor({state:'hidden'});assert.equal(await page.locator('.tod-prompt-text').innerText(),text);
        await tap('tod-back-setup');await guard.waitFor();await guard.getByRole('button',{name:'Выйти'}).tap();
      }else if(before)await tap(game+'-back-setup');
      else {
        const card=await page.locator('.tod-prompt-text').innerText();await tap('never-hands-inc');await back();
        const guard=page.locator('#unfinished-task-dialog[open]');await guard.waitFor();await back();await guard.waitFor({state:'hidden'});
        assert.equal(await page.locator('.tod-prompt-text').innerText(),card);assert.equal(await page.locator('#never-hands-val').innerText(),'1');
        await back();await guard.getByRole('button',{name:'Выйти'}).tap();
      }
      await a(start).waitFor();if(before)await tap('back-unify');else await back();
      await a('open-'+game).waitFor();
    }
    if(!before){
      await tap('open-alias');await tap('new-game');await page.locator('[data-action=setup-step][data-step="2"]').tap();
      await tap('open-categories');await page.locator('#categories-dialog[open]').waitFor();await back();
      await page.locator('#categories-dialog[open]').waitFor({state:'hidden'});await a('open-categories').waitFor();
      await back();await a('new-game').waitFor();await back();await a('open-alias').waitFor();
      await tap('open-danetki');await tap('dan-host');await page.locator('#dan-dialog[open]').waitFor();
      await back();await page.locator('#dan-dialog[open]').waitFor({state:'hidden'});await back();await a('open-danetki').waitFor();
      await tap('open-danetki');await a('dan-host').waitFor();await tap('back-unify');await a('open-danetki').waitFor();await back();
      assert.equal(await page.evaluate(()=>window.minimized),true,'Root back still minimizes');
      assert.deepEqual(errors,[]);
    }
    await ctx.close();console.log((before?'BEFORE':'PASS')+' '+width+'×'+height+' navigation');
  }
} finally {await browser?.close();server.closeAllConnections();server.close();}
