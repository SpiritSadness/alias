import { MENU_MUSIC_TRACKS } from '../src/services/menu-music-tracks.js?v=93';
// Device-shaped, isolated fixture. Uses product controls from the Hub, never
// a shipping backend or an owner's data. Optional PNGs are for human review.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { findChromeExecutable, startDistServer } from './e2e-smoke.mjs';

const {server,url}=await startDistServer();
const dir=process.env.UNIFY_SETTINGS_EVIDENCE;
if(dir) await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
try {
  for(const [w,h,scale,theme,inset] of [[393,873,1,'dark',0],[320,568,1,'dark',34],[320,568,2,'light',34],[700,350,1,'dark',34]]) {
    const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
    await ctx.addInitScript(theme=>{if(!sessionStorage.getItem('seeded')){
      localStorage.setItem('alias-theme',theme);localStorage.setItem('alias-sound','off');
      localStorage.setItem('unify-app-settings-v1',JSON.stringify({ambientEnabled:true,ambientVolume:65}));
      sessionStorage.setItem('seeded','1');
    }window.pulses=[];Object.defineProperty(navigator,'vibrate',{value:p=>{window.pulses.push(p);return true}});
    },theme);
    const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
    const cdp=await ctx.newCDPSession(p);
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom:inset,bottomMax:inset}});
    const applyScale=async()=>{if(scale!==1)await p.addStyleTag({content:'html{font-size:200%!important}'});};
    await p.goto(url);await applyScale();
    const hub=p.locator('[data-action=open-unify-settings]');
    const dialog=p.locator('#unify-settings-dialog'),done=dialog.locator('[data-action=close-dialog]'),back=dialog.locator('[data-action=settings-back]');
    const tile=k=>dialog.locator('[data-section='+k+']'),sw=k=>dialog.locator('[data-setting='+k+']');
    let fixedDone=null,fixedBack=null;
    const checkRail=async()=>{
      await p.evaluate(()=>document.fonts.ready);
      // A system motion change can atomically replace the dialog between
      // Playwright's locator resolution and evaluate. Inspect the *live*
      // modal and both buttons in one browser turn; never accept a hidden rail.
      const m=await p.evaluate(inset=>{
        const d=document.getElementById('unify-settings-dialog');
        if(!d?.open)throw new Error('Settings dialog is not open');
        const get=s=>{
          const el=d.querySelector(s),r=el.getBoundingClientRect();
          if(!el.checkVisibility())return null;
          const range=new Range();range.selectNodeContents(el.querySelector('span')||el);
          const text=[...range.getClientRects()];
          return {rect:[r.x,r.y,r.width,r.height],textLines:text.length,inside:text.every(t=>t.left>=r.left-1&&t.right<=r.right+1&&t.top>=r.top-1&&t.bottom<=r.bottom+1),
            hit:r.top>=0&&r.bottom<=innerHeight-inset+1&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+2))&&el.contains(document.elementFromPoint(r.left+r.width/2,r.bottom-2))};
        };
        return {page:d.dataset.page,back:get('.settings-back'),done:get('.settings-done')};
      },inset);
      const same=(baseline,current)=>baseline.every((v,i)=>Math.abs(v-current[i])<=1);
      const valid=b=>b?.hit&&b.inside&&b.textLines===1&&b.rect[2]>=48&&b.rect[3]>=48;
      assert.ok(valid(m.done),JSON.stringify(m));
      fixedDone ||= m.done.rect;
      assert.ok(same(fixedDone,m.done.rect),'Done moved: '+JSON.stringify(m));
      if(m.page==='home')assert.equal(m.back,null);
      else {
        assert.ok(valid(m.back),JSON.stringify(m));
        fixedBack ||= m.back.rect;
        assert.ok(same(fixedBack,m.back.rect),'Back moved: '+JSON.stringify(m));
      }
    };
    const pageIs=async k=>{assert.equal(await dialog.getAttribute('data-page'),k);await checkRail();};
    const focusIs=async selector=>assert.equal(await p.evaluate(s=>{
      const e=document.activeElement,sc=e?.closest('.settings-scroll');
      if(!e?.matches(s))return false;
      if(s.includes('data-section')&&sc){
        const r=e.getBoundingClientRect(),p=sc.getBoundingClientRect();
        return r.top>=p.top-1&&r.bottom<=p.bottom+1;
      }
      return true;
    },selector),true,selector);
    const snap=async k=>{if(dir){await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:dir+'/'+w+'-'+theme+'-'+k+'.png'});}};
    const checkGeom=async()=>{const g=await dialog.evaluate(d=>{const b=x=>x.getBoundingClientRect();const frame=b(d),cta=b(d.querySelector('.settings-done')),sc=d.querySelector('.settings-scroll');return {top:frame.top,bottom:frame.bottom,cta:cta.bottom,ctah:cta.height,width:d.clientWidth,scrollWidth:d.scrollWidth,inner:sc.clientWidth,innerScroll:sc.scrollWidth,h:innerHeight}});assert.ok(g.top>=0&&g.bottom<=g.h+1&&g.cta<=g.h-2&&g.ctah>=48&&g.scrollWidth<=g.width+1&&g.innerScroll<=g.inner+1,JSON.stringify(g));};
    // Check the actual DOM and visual reading order, not a CSS-only reorder.
    const checkOrder=async (key,expected)=>{
      const rows=await dialog.locator('[data-settings-panel='+key+']').evaluate(panel=>Array.from(panel.children).filter(node=>node.matches('button,label,.settings-signal-row,details')).map(node=>{
        const target=node.matches('label')?node.querySelector('input'):node.querySelector('button, summary')||node;
        const id=node.dataset.setting||node.dataset.section||node.querySelector('[data-volume]')?.dataset.volume||
          (node.matches('.settings-signal-row')?'signal':node.matches('details')?'catalog':node.dataset.action);
        const box=node.getBoundingClientRect();
        return {id,top:box.top,bottom:box.bottom,target:target.getBoundingClientRect().height};
      }));
      assert.deepEqual(rows.map(row=>row.id),expected);
      assert.ok(rows.every((row,i)=>row.target>=48&&(!i||row.top>=rows[i-1].bottom-1)),JSON.stringify(rows));
    };
    await hub.click();await pageIs('home');assert.equal(await dialog.locator('input:visible').count(),0);
    assert.ok(await p.evaluate(()=>window.pulses.length>0),'clean muted profile calls haptics before the first settings write');
    assert.deepEqual(await dialog.locator('.settings-tile strong').allTextContents(),['Игра','Звук','Устройство','Данные']);
    await checkGeom();
    const placement=async()=>dialog.evaluate(d=>{
      const b=d.getBoundingClientRect(), footer=d.querySelector('.settings-done').getBoundingClientRect(), tile=d.querySelector('.settings-tile').getBoundingClientRect(), heading=d.querySelector('.settings-heading').getBoundingClientRect();
      return {height:b.height,footer:footer.bottom,tileGap:tile.top-heading.bottom,background:getComputedStyle(d).backgroundImage,h:innerHeight};
    });
    const homePlacement=await placement();
    if(w===393) {
      assert.ok(homePlacement.height<=470 && homePlacement.tileGap<=105,JSON.stringify(homePlacement));
      assert.ok(!homePlacement.background.includes('rgba('),'dialog is opaque');
    }
    const visibleLabels=await dialog.evaluate(d=>{
      const pane=d.querySelector('.settings-scroll').getBoundingClientRect();
      return Array.from(d.querySelectorAll('.settings-tile strong')).filter(n=>{const b=n.getBoundingClientRect();return b.top>=pane.top-1 && b.bottom<=pane.bottom+1}).length;
    });
    assert.ok(visibleLabels >= (w===320?2:4),w+' first-paint readable tile labels: '+visibleLabels);
    await snap('home');
    await tile('audio').click();await pageIs('audio');await snap('audio');await checkGeom();
    await checkOrder('audio',[...(MENU_MUSIC_TRACKS.length?['musicEnabled']:[]),'masterVolume','effectsVolume','buttonVolume',...(MENU_MUSIC_TRACKS.length?['musicVolume']:[]),'signal']);
    const preview=dialog.getByRole('button',{name:'Проверить сигнал таймера',exact:true});
    const positioning=await preview.evaluate(b=>{
      const a=b.getBoundingClientRect(), panel=b.closest('[data-settings-panel]'), sliders=[...panel.querySelectorAll('input[type=range]')].map(e=>e.getBoundingClientRect());
      const icon=b.querySelector('svg').getBoundingClientRect();
      return {width:a.width,height:a.height,top:a.top,last:sliders.at(-1).bottom,sliderWidth:sliders[0].width,spread:Math.max(...sliders.map(r=>r.width))-Math.min(...sliders.map(r=>r.width)),icon:icon.width};
    });
    assert.ok(positioning.width>=positioning.sliderWidth&&positioning.height>=48&&positioning.top>=positioning.last&&positioning.spread<=1&&positioning.icon<=18,JSON.stringify(positioning));
    assert.ok(Math.abs((await placement()).footer-homePlacement.footer)<=2,'consistent settings action rail');
    for(const [key,val] of [['masterVolume',38],['buttonVolume',71],['effectsVolume',70],...(MENU_MUSIC_TRACKS.length?[['musicVolume',53]]:[])]) {
      const field=dialog.locator('[data-volume='+key+']');
      await field.fill(String(val));await field.dispatchEvent('input');
      assert.equal(await dialog.locator('[data-volume-output='+key+']').textContent(),val+'%');
      await checkRail();
    }
    const retired=dialog.locator('[data-setting=ambientEnabled],[data-volume=ambientVolume]');
    assert.equal(await retired.count(),0,'Retired noise controls are absent');
    const persisted=await p.evaluate(()=>JSON.parse(localStorage.getItem('unify-app-settings-v1')));
    assert.equal(Object.hasOwn(persisted,'ambientEnabled'),false);
    assert.equal(Object.hasOwn(persisted,'ambientVolume'),false);
    if(scale===2){
      const sc=dialog.locator('.settings-scroll');
      assert.ok(await sc.evaluate(n=>n.scrollTop>0),'Long audio page scrolls inside the dialog');
      // Keep reading further down even if a background repaint occurs while
      // an earlier control is still focused (e.g. system motion changes).
      const master=dialog.locator('[data-volume=masterVolume]');
      await master.focus();
      const last=await p.evaluate(()=>{const n=document.querySelector('#unify-settings-dialog[open] .settings-scroll');n.scrollTop=n.scrollHeight;return n.scrollTop;});
      await p.evaluate(()=>{window.motionChanges=0;matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>window.motionChanges++);});
      const switchMotion=async value=>{
        const before=await p.evaluate(()=>window.motionChanges);
        await p.emulateMedia({reducedMotion:value});
        await p.waitForFunction(({before,reduced})=>window.motionChanges>before&&matchMedia('(prefers-reduced-motion: reduce)').matches===reduced,{before,reduced:value==='reduce'});
        await pageIs('audio');
        const liveScroll=await p.evaluate(()=>document.querySelector('#unify-settings-dialog[open] .settings-scroll').scrollTop);
        assert.ok(Math.abs(liveScroll-last)<=1,'Live reading position moved: '+liveScroll+' vs '+last);
      };
      await switchMotion('no-preference');await switchMotion('reduce');
    }
    if(MENU_MUSIC_TRACKS.length) {
      await sw('musicEnabled').click();await pageIs('audio');
      assert.equal(await sw('musicEnabled').getAttribute('aria-pressed'),'false');
      assert.equal(await dialog.locator('[data-volume=musicVolume]').inputValue(),'53');
    }
    await back.click();await pageIs('home');await focusIs('[data-section=audio]');
    await tile('device').click();await snap('device');await checkGeom();
    await checkOrder('device',['keepAwake','hapticsEnabled','type','motion']);
    assert.equal(await sw('hapticsEnabled').getAttribute('aria-pressed'),'true');
    assert.ok(await p.evaluate(()=>window.pulses.length>0),'clean muted profile still calls haptics');
    await sw('hapticsEnabled').click();const count=await p.evaluate(()=>window.pulses.length);
    await sw('keepAwake').click();assert.equal(await p.evaluate(()=>window.pulses.length),count);await pageIs('device');
    await tile('type').click();await pageIs('type');await sw('largeCards').click();await checkRail();await snap('type');await sw('largeCards').click();
    await back.click();await pageIs('device');await focusIs('[data-section=type]');
    await tile('motion').click();await pageIs('motion');await sw('calmMotion').click();await checkRail();await snap('motion');await sw('calmMotion').click();
    await back.click();await pageIs('device');await focusIs('[data-section=motion]');
    await p.keyboard.press('Escape');await pageIs('home');await focusIs('[data-section=device]');
    await tile('game').click();await checkOrder('game',['hideAdult','offlineOnly','exit']);await sw('hideAdult').click();await sw('offlineOnly').click();await pageIs('game');await snap('game');await checkGeom();assert.ok(Math.abs((await placement()).footer-homePlacement.footer)<=2,'consistent game action rail');
    assert.equal(await sw('hideAdult').getAttribute('aria-pressed'),'true');assert.equal(await sw('offlineOnly').getAttribute('aria-pressed'),'true');
    await tile('exit').click();await pageIs('exit');
    if(scale===2)assert.equal(await sw('guardExit').locator('strong').evaluate(e=>{
      const r=new Range();r.setStart(e.firstChild,0);r.setEnd(e.firstChild,e.textContent.indexOf(' '));
      return r.getClientRects().length;
    }),1,'Large-text setting name should wrap by words, not letters');
    await dialog.locator('.settings-feature-help summary').click();await checkRail();
    await sw('guardExit').click();await checkRail();assert.ok(await dialog.locator('.settings-feature-help').evaluate(e=>e.open),'Open help survives a settings repaint');await snap('exit');
    await sw('guardExit').click();await checkRail();await back.click();await pageIs('game');await focusIs('[data-section=exit]');
    await done.click();assert.equal(await dialog.isVisible(),false);await focusIs('[data-action=open-unify-settings]');
    await hub.click();await pageIs('home');await tile('more').click();await pageIs('more');await snap('more');await checkGeom();
    await checkOrder('more',['ask-reset-app-data']);
    const dataPanel=dialog.locator('[data-settings-panel=more]');
    assert.equal(await dialog.locator('.unify-plus-box').count(),0);
    assert.equal(await dataPanel.getByText('Сбросить данные и настройки',{exact:true}).isVisible(),true);
    await dialog.locator('[data-action=ask-reset-app-data]').click();await pageIs('more');await focusIs('[data-action=cancel-reset-app-data]');
    const confirm=dataPanel.locator('.unify-reset-confirm'),warning=await confirm.innerText();
    assert.match(warning,/Исчезнут имена, партии, результаты, история слов, прогресс, свои и загруженные дополнительные карточки/);
    assert.match(warning,/Настройки вернутся к исходным: фильтр 18\+ и запрет загрузки карточек отключатся.*Приложение и встроенные игры останутся/);
    assert.match(warning,/Отменить сброс после подтверждения нельзя/);
    assert.ok(await confirm.locator('p').first().evaluate(n=>parseFloat(getComputedStyle(n).fontSize))>=14*scale);
    await checkGeom();await snap('more-confirm');
    await dialog.locator('[data-action=cancel-reset-app-data]').click();
    assert.equal(await confirm.count(),0);await pageIs('more');await focusIs('[data-action=ask-reset-app-data]');
    await back.click();await pageIs('home');await focusIs('[data-section=more]');
    await done.click();await p.reload();await applyScale();await hub.click();await pageIs('home');
    await tile('audio').click();await pageIs('audio');assert.equal(await dialog.locator('[data-volume=masterVolume]').inputValue(),'38');if(MENU_MUSIC_TRACKS.length){assert.equal(await sw('musicEnabled').getAttribute('aria-pressed'),'false');assert.equal(await dialog.locator('[data-volume=musicVolume]').inputValue(),'53');}assert.equal(await retired.count(),0);
    await back.click();await pageIs('home');await tile('more').click();await pageIs('more');await dialog.locator('[data-action=ask-reset-app-data]').click();await pageIs('more');await dialog.locator('[data-action=confirm-reset-app-data]').click();
    await dialog.waitFor({state:'hidden'});const sound=p.locator('[data-unify-sound]').first();assert.equal(await sound.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
    await p.reload();await sound.waitFor();assert.equal(await sound.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
    assert.deepEqual(errors,[]);await ctx.close();console.log('PASS '+[w,h,scale,theme].join(' / ')+' settings fixed Back/Done X/Y, visibility, focus, values, reset');
  }
} finally {await browser.close();server.closeAllConnections();server.close();}
