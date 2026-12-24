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
  for(const [w,h,scale,theme] of [[393,873,1,'dark'],[320,640,2,'light'],[700,350,1,'dark']]) {
    const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
    await ctx.addInitScript(theme=>{if(!sessionStorage.getItem('seeded')){
      localStorage.setItem('alias-theme',theme);localStorage.setItem('alias-sound','off');sessionStorage.setItem('seeded','1');
    }window.pulses=[];Object.defineProperty(navigator,'vibrate',{value:p=>{window.pulses.push(p);return true}});
    },theme);
    const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
    await p.goto(url);
    if(scale!==1)await p.addStyleTag({content:'html{font-size:200%!important}'});
    const hub=p.locator('[data-action=open-unify-settings]');
    const dialog=p.locator('#unify-settings-dialog'),done=dialog.locator('[data-action=close-dialog]'),back=dialog.locator('[data-action=settings-back]');
    const tile=k=>dialog.locator('[data-section='+k+']'),sw=k=>dialog.locator('[data-setting='+k+']');
    const pageIs=async k=>assert.equal(await dialog.getAttribute('data-page'),k);
    const focusIs=async selector=>assert.equal(await p.evaluate(s=>document.activeElement?.matches(s),selector),true,selector);
    const snap=async k=>{if(dir){await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:dir+'/'+w+'-'+theme+'-'+k+'.png'});}};
    const checkGeom=async()=>{const g=await dialog.evaluate(d=>{const b=x=>x.getBoundingClientRect();const frame=b(d),cta=b(d.querySelector('.settings-done')),sc=d.querySelector('.settings-scroll');return {top:frame.top,bottom:frame.bottom,cta:cta.bottom,ctah:cta.height,width:d.clientWidth,scrollWidth:d.scrollWidth,inner:sc.clientWidth,innerScroll:sc.scrollWidth,h:innerHeight}});assert.ok(g.top>=0&&g.bottom<=g.h+1&&g.cta<=g.h-2&&g.ctah>=48&&g.scrollWidth<=g.width+1&&g.innerScroll<=g.inner+1,JSON.stringify(g));};
    await hub.click();await pageIs('home');assert.equal(await dialog.locator('input:visible').count(),0);
    assert.ok(await p.evaluate(()=>window.pulses.length>0),'clean muted profile calls haptics before the first settings write');
    assert.deepEqual(await dialog.locator('.settings-tile strong').allTextContents(),['Игра','Звук','Устройство','Ещё']);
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
    const preview=dialog.getByRole('button',{name:'Проверить сигнал таймера',exact:true});
    const positioning=await preview.evaluate(b=>{
      const a=b.getBoundingClientRect(), row=b.closest('.settings-signal-controls').querySelector('[data-volume=effectsVolume]').closest('label').getBoundingClientRect();
      return {width:a.width,height:a.height,x:a.left,rowRight:row.right,y:a.top,rowTop:row.top,rowBottom:row.bottom};
    });
    assert.ok(positioning.width>=48&&positioning.height>=48&&positioning.x>=positioning.rowRight&&positioning.y>=positioning.rowTop-1&&positioning.y+positioning.height<=positioning.rowBottom+1,JSON.stringify(positioning));
    assert.ok(Math.abs((await placement()).footer-homePlacement.footer)<=2,'consistent settings action rail');
    for(const [key,val] of [['masterVolume',38],['buttonVolume',71],['effectsVolume',70],['ambientVolume',65]]) {
      const field=dialog.locator('[data-volume='+key+']');
      await field.fill(String(val));await field.dispatchEvent('input');
      assert.equal(await dialog.locator('[data-volume-output='+key+']').textContent(),val+'%');
    }
    await sw('ambientEnabled').click();await pageIs('audio');assert.equal(await dialog.locator('[data-volume=ambientVolume]').inputValue(),'65');
    await back.click();await pageIs('home');await focusIs('[data-section=audio]');
    await tile('device').click();await snap('device');await checkGeom();
    assert.equal(await sw('hapticsEnabled').getAttribute('aria-pressed'),'true');
    assert.ok(await p.evaluate(()=>window.pulses.length>0),'clean muted profile still calls haptics');
    await sw('hapticsEnabled').click();const count=await p.evaluate(()=>window.pulses.length);
    await sw('keepAwake').click();assert.equal(await p.evaluate(()=>window.pulses.length),count);
    await p.keyboard.press('Escape');await pageIs('home');await focusIs('[data-section=device]');
    await tile('game').click();await sw('hideAdult').click();await sw('offlineOnly').click();await pageIs('game');await snap('game');await checkGeom();assert.ok(Math.abs((await placement()).footer-homePlacement.footer)<=2,'consistent game action rail');
    assert.equal(await sw('hideAdult').getAttribute('aria-pressed'),'true');assert.equal(await sw('offlineOnly').getAttribute('aria-pressed'),'true');
    await done.click();assert.equal(await dialog.isVisible(),false);await focusIs('[data-action=open-unify-settings]');
    await hub.click();await tile('more').click();await snap('more');await checkGeom();
    await dialog.locator('summary').click();assert.ok(await dialog.getByText('В планах').first().isVisible());
    const sizes=await dialog.evaluate(d=>Object.fromEntries(['.unify-plus-row','.unify-plus-row em','.unify-about-note'].map(s=>[s,parseFloat(getComputedStyle(d.querySelector(s)).fontSize)])));
    assert.ok(sizes['.unify-plus-row']>=14*scale && sizes['.unify-plus-row em']>=12*scale && sizes['.unify-about-note']>=14*scale,JSON.stringify(sizes));
    await checkGeom();await snap('more-expanded');
    await dialog.locator('[data-action=ask-reset-app-data]').click();await focusIs('[data-action=cancel-reset-app-data]');
    assert.ok(await dialog.locator('.unify-reset-confirm p').evaluate(n=>parseFloat(getComputedStyle(n).fontSize))>=14*scale);
    await checkGeom();await snap('more-confirm');
    await dialog.locator('[data-action=cancel-reset-app-data]').click();assert.ok(await dialog.locator('details[open]').isVisible());
    await done.click();await p.reload();await hub.click();await pageIs('home');
    await tile('audio').click();assert.equal(await dialog.locator('[data-volume=masterVolume]').inputValue(),'38');assert.equal(await sw('ambientEnabled').getAttribute('aria-pressed'),'true');
    await back.click();await tile('more').click();await dialog.locator('[data-action=ask-reset-app-data]').click();await dialog.locator('[data-action=confirm-reset-app-data]').click();
    await dialog.waitFor({state:'hidden'});const sound=p.locator('[data-unify-sound]').first();assert.equal(await sound.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
    await p.reload();await sound.waitFor();assert.equal(await sound.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
    assert.deepEqual(errors,[]);await ctx.close();console.log('PASS '+[w,h,scale,theme].join(' / ')+' settings tile flows, visibility, focus, values, reset');
  }
} finally {await browser.close();server.closeAllConnections();server.close();}
