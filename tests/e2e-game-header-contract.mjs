// The same usable right-side action slots in all four real game views.
// Verify actual actions, guard, enlarged type and safe areas, not source selectors alone.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { findChromeExecutable, startDistServer } from './e2e-smoke.mjs';

const {server,url}=await startDistServer();
const proof=process.env.GAME_HEADER_PROOF,rows=[];
if(proof) await fs.mkdir(proof,{recursive:true});
let browser;
try {
  browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
  for(const [w,h,zoom,top,bottom] of [[393,873,100,0,0],[320,568,100,0,0],[393,873,200,24,34],[320,568,200,24,34]]) {
    let contract=null, company=null;
    for(const game of ['alias','tod','never','danetki']) {
      const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
      await ctx.addInitScript(()=>{
        localStorage.setItem('unify-company-v1',JSON.stringify(['Ира','Лев','Маша'].map(name=>({name}))));
        localStorage.setItem('unify-company-prompted-v1','1');
        localStorage.setItem('unify-offline-choice-v1','1');
        localStorage.setItem('unify-app-settings-v1','{"guardExit":true}');
      });
      const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));
      const a=(key,filter='')=>p.locator('[data-action="'+key+'"]'+filter+':visible').first();
      const hit=async (key,filter='')=>a(key,filter).tap();
      const info=game==='alias'?'open-info':game==='danetki'?'dan-rules':'open-'+game+'-info';
      const header=p.locator('header.game-nav');
      await p.goto(url);await a('open-'+game).waitFor();
      const cdp=await ctx.newCDPSession(p);
      if(top||bottom)await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,topMax:top,bottom,bottomMax:bottom}});
      if(zoom!==100) await p.addStyleTag({content:'html{font-size:200%!important}'});
      await p.evaluate(()=>document.fonts.ready);
      await hit('open-'+game);
      async function sample(stage, compareCompany=true) {
        await header.waitFor();await p.evaluate(async()=>{
          await document.fonts.ready;window.scrollTo(0,0);
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        });
        const g=await header.evaluate(e=> {
          const box=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)};
          const buttons=[...e.querySelectorAll('button')].filter(n=>n.checkVisibility()).map(n=>{
            const b=box(n),lines=[...n.querySelectorAll('span,small')].filter(t=>t.checkVisibility()).flatMap(t=>{const r=document.createRange();r.selectNodeContents(t);return [...r.getClientRects()].filter(x=>x.width&&x.height).map(x=>[x.left,x.top,x.right,x.bottom]);});
            return {action:n.dataset.action,box:b,label:n.getAttribute('aria-label'),lines};
          });
          return {header:box(e),buttons,documentWidth:document.documentElement.scrollWidth,topInset:parseFloat(getComputedStyle(e).paddingTop)||0};
        });
        const tag=[w,h,zoom,game,stage].join('/');
        rows.push({w,h,zoom,top,bottom,game,stage,...g});
        assert.equal(g.buttons.length,4,tag+' exactly four existing actions');
        const [back,second,third,sound]=g.buttons;
        assert.match(back.action,/^(back|back-unify|tod-back-setup|never-back-setup)$/);
        assert.equal(second.action,game==='alias'?'toggle-theme':'open-company');
        assert.equal(third.action,info);
        assert.equal(sound.action,'toggle-sound');
        for(const t of g.buttons){
          const [x,y,bw,bh]=t.box;
          assert.ok(t.label&&bw>=47.9&&bh>=47.9&&x>=0&&x+bw<=w+.2&&y>=top-.2,tag+' '+JSON.stringify(t));
          assert.ok(t.lines.every(([l,t,r,b])=>l>=x-2&&r<=x+bw+2&&t>=y-2&&b<=y+bh+2),tag+' text clipping '+JSON.stringify(t));
        }
        assert.ok(g.documentWidth<=w+1,tag+' horizontal overflow');
        const slots=[back.box.slice(0,2),third.box,sound.box];
        if(!contract)contract=slots;
        assert.deepEqual(slots,contract,tag+' shared Back / info / sound positions');
        assert.equal(third.box[2],48);assert.equal(third.box[3],48);
        assert.equal(sound.box[2],48);assert.equal(sound.box[3],48);
        if(game!=='alias'&&compareCompany){
          const position=second.box.slice(0,2);
          if(!company)company=position;
          assert.deepEqual(position,company,tag+' shared Company position');
        }
        if(proof&&stage==='start'){
          const suffix=[w,zoom,game].join('-');
          await header.screenshot({path:proof+'/header-'+suffix+'.png',animations:'disabled'});
          await p.screenshot({path:proof+'/screen-'+suffix+'.png',animations:'disabled'});
        }
      }
      await sample('start');
      const snd=a('toggle-sound');const original=await snd.getAttribute('aria-pressed');
      await hit('toggle-sound');assert.equal(await snd.getAttribute('aria-pressed'),String(original!=='true'));
      await hit('toggle-sound');assert.equal(await snd.getAttribute('aria-pressed'),original);
      await hit(info);const rule=p.locator(game==='alias'?'#info-dialog[open]':game==='danetki'?'#dan-dialog[open]':'#'+game+'-info-dialog[open]');await rule.waitFor();await p.keyboard.press('Escape');await rule.waitFor({state:'hidden'});
      if(game==='alias'){
        const before=await p.locator('html').getAttribute('data-theme');
        await hit('toggle-theme');assert.notEqual(await p.locator('html').getAttribute('data-theme'),before);
        await hit('toggle-theme');assert.equal(await p.locator('html').getAttribute('data-theme'),before);
        await sample('theme-back');
        await hit('new-game');await sample('setup');await hit('back');await a('new-game').waitFor();
        await hit('new-game');await hit('setup-step','[data-step="2"]');await hit('start-game');await hit('start-turn');await a('pause-timer').waitFor();await sample('play');
        await hit('pause-timer');await a('resume-timer').waitFor();await sample('pause');
        await hit('end-turn');await a('next-turn').waitFor();await sample('turn-result');
      }else{
        await hit('open-company');const dlg=p.locator('#company-dialog[open]');await dlg.waitFor();await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
        if(game==='tod'||game==='never'){
          await hit(game==='tod'?'tod-start-table':'never-start');await a(game+'-back-setup').waitFor();await sample('play');
          if(game==='tod'){
            await hit('tod-skip-spin');await hit('tod-pick','[data-kind="truth"]');
            await p.locator('.tod-prompt-text').waitFor();const before=await p.locator('.tod-prompt-text').innerText();
            await hit('tod-back-setup');const guard=p.locator('#unfinished-task-dialog[open]');await guard.waitFor();
            await guard.getByRole('button',{name:'Остаться',exact:true}).tap();await guard.waitFor({state:'hidden'});assert.equal(await p.locator('.tod-prompt-text').innerText(),before);
            await hit('tod-back-setup');await guard.waitFor();await guard.getByRole('button',{name:'Выйти',exact:true}).tap();
          }else {
            await hit('never-back-setup');await p.locator('#unfinished-task-dialog[open] [value=leave]').tap();
          }
          await a(game==='tod'?'tod-start-table':'never-start').waitFor();await sample('back-setup');await hit('back-unify');await a('open-'+game).waitFor();
        }else{
          await p.locator('#dan-case-title').waitFor();
          await hit('dan-hint');await p.locator('.dan-hints li').nth(0).waitFor();
          await hit('dan-hint');await p.locator('.dan-hints li').nth(1).waitFor();await sample('two-hints');
          for(const key of ['dan-skip','dan-solved']){
            await a(key).scrollIntoViewIfNeeded();const box=await a(key).boundingBox();
            assert.ok(box.width>=48&&box.height>=48&&box.y>=top-.2&&box.y+box.height<=h-bottom+1,'Danetki action reachable above safe area: '+key+' '+JSON.stringify(box));
            await hit(key);
            if(key==='dan-skip'){
              const confirm=p.locator('#dan-dialog[open]');await confirm.waitFor();await hit('dan-close');await confirm.waitFor({state:'hidden'});
            }
          }
          await p.locator('.dan-ending').waitFor();await sample('result');await hit('back-unify');await a('open-danetki').waitFor();
        }
      }
      assert.deepEqual(errors,[]);await ctx.close();
    }
    console.log('PASS',w,h,zoom,'safe',top,bottom,'Back/Company/Rules/Sound, Alias theme, all four live views');
  }
} finally {
  if(proof)await fs.writeFile(proof+'/header-geometry.json',JSON.stringify(rows,null,2));
  await browser?.close();server.closeAllConnections();server.close();
}
