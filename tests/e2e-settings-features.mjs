// Device-shaped, isolated browser profiles. Actual Hubs and card views, no remote game API.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const {server,url}=await startDistServer(),origin=new URL(url).origin;
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const dir=process.env.UNIFY_SETTINGS_EVIDENCE;if(dir) await mkdir(dir,{recursive:true});
try {
  for(const [w,h,scale,theme] of [[393,873,1,'dark'],[320,640,2,'light']]){
    const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'no-preference'});
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await ctx.addInitScript(theme=>{
      localStorage.setItem('unify-offline-choice-v1','1');
      localStorage.setItem('alias-theme',theme);
      localStorage.setItem('unify-company-v1',JSON.stringify(['Ира','Лев','Маша'].map(name=>({name}))));
      window.osc=[];
      const f=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){window.osc.push(this.type);return f.apply(this,args)};
    },theme);
    const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',err=>errors.push(String(err)));
    const act=(k)=>p.locator('[data-action='+k+']:visible').first(),click=k=>act(k).click();
    const d=p.locator('#unify-settings-dialog'),open=()=>click('open-unify-settings'),done=()=>d.locator('[data-action=close-dialog]').click(),back=()=>d.locator('.settings-back').click();
    const page=(k)=>d.locator('[data-section='+k+']').click(),toggle=k=>d.locator('[data-setting='+k+']').click();
    const pause=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
    const snap=async k=>{await p.evaluate(()=>document.fonts.ready);if(dir) await p.screenshot({path:dir+'/features-'+w+'-'+theme+'-'+k+'.png'});};
    const geom=async()=>{const v=await d.evaluate(n=>{const s=n.querySelector('.settings-scroll'),b=n.querySelector('.settings-done').getBoundingClientRect();return [s.scrollWidth-s.clientWidth,b.height,b.bottom,innerHeight]});assert.ok(v[0]<=1&&v[1]>=48&&v[2]<=v[3]+1,JSON.stringify(v))};
    const font=(s)=>p.locator(s).first().evaluate(n=>parseFloat(getComputedStyle(n).fontSize));
    async function applyScale(){if(scale!==1)await p.addStyleTag({content:'html{font-size:200%!important}'});}
    await p.goto(url);await applyScale();
    await open();await page('device');await page('type');await toggle('largeCards');await geom();await snap('type');await back();await page('motion');await toggle('calmMotion');await geom();await snap('motion');
    await toggle('calmMotion');await p.emulateMedia({reducedMotion:'reduce'});await d.locator('.sample-motion-calm.is-picked').waitFor();
    assert.equal(await d.locator('.system-motion-note').isVisible(),true);await toggle('calmMotion');await back();await back();
    await page('game');await page('exit');
    const exitPanel=d.locator('[data-settings-panel=exit]'),help=exitPanel.locator('details');
    assert.equal(await exitPanel.locator('[data-setting=guardExit]').getAttribute('aria-pressed'),'false');
    assert.match(await exitPanel.locator('.setting-explain').textContent(),/без вопроса/);
    assert.equal(await help.getAttribute('open'),null);
    assert.equal(await help.locator('p').isVisible(),false);
    assert.equal(await exitPanel.locator('.exit-sample').count(),0);
    await geom();await snap('exit-off');await help.locator('summary').click();
    assert.equal(await help.locator('p').isVisible(),true);assert.match(await help.locator('p').textContent(),/можно вернуться к тому же ходу/);
    await help.locator('summary').click();
    await toggle('guardExit');assert.match(await exitPanel.locator('.setting-explain').textContent(),/Игра спросит/);
    assert.equal(await help.getAttribute('open'),null);await geom();await snap('exit');await back();await back();
    await page('audio');const signal=()=>click('settings-signal'),out=d.locator('.signal-status');
    for(const [k,v] of [['masterVolume','40'],['effectsVolume','70']]){await d.locator('[data-volume='+k+']').fill(v);}
    const before=await p.evaluate(()=>window.osc.length);await signal();await out.getByText('Сигнал таймера проигран.').waitFor();assert.deepEqual(await p.evaluate(n=>window.osc.slice(n),before),['triangle','triangle','triangle','sine']);
    await geom();await snap('signal');await d.locator('[data-volume=effectsVolume]').fill('0');const n=await p.evaluate(()=>window.osc.length);await signal();assert.equal(await out.textContent(),'Громкость на нуле.');assert.equal(await p.evaluate(()=>window.osc.length),n);
    await d.locator('[data-volume=effectsVolume]').fill('70');await done();await click('toggle-sound');await open();await page('audio');const mutedCount=await p.evaluate(()=>window.osc.length);await signal();assert.equal(await out.textContent(),'Звук выключен.');assert.equal(await p.evaluate(()=>window.osc.length),mutedCount);await done();
    await p.reload();await applyScale();await p.locator('html[data-large-cards=true][data-calm-motion=true]').waitFor();await open();await page('game');await page('exit');assert.equal(await d.locator('[data-setting=guardExit]').getAttribute('aria-pressed'),'true');await done();
    await click('open-tod');await click('tod-start-table');await click('tod-back-setup');await act('tod-start-table').waitFor();assert.equal(await p.locator('#unfinished-task-dialog').count(),0);
    await click('tod-start-table');await click('tod-skip-spin');await p.locator('[data-action=tod-pick][data-kind=truth]').click();
    const sizes=[await font('.tod-prompt-text .reading-copy'),await font('.tod-prompt-text'),await font('[data-action=tod-swap]')];assert.ok(sizes[0]/sizes[1]>1.2);
    const prompt=await p.locator('.tod-prompt-text').textContent();await click('tod-toggle-action-timer');await click('tod-back-setup');
    const guard=p.locator('#unfinished-task-dialog[open]');await guard.waitFor();await snap('guard');await guard.getByText('Остаться').click();await pause(1100);assert.equal(await p.locator('.tod-prompt-text').textContent(),prompt);assert.match(await p.locator('#tod-timer-chip').getAttribute('aria-label'),/Приостановить/);
    await p.evaluate(()=>history.back());await guard.waitFor();await p.keyboard.press('Escape');await guard.waitFor({state:'hidden'});assert.equal(await p.locator('.tod-prompt-text').textContent(),prompt);
    await p.evaluate(()=>history.back());await guard.waitFor();await guard.getByText('Выйти').click();await act('tod-start-table').waitFor();
    await p.evaluate(()=>history.forward());await act('tod-skip-spin').waitFor();assert.equal(await p.locator('#tod-timer-chip').count(),0,'Forward cannot restore a discarded prompt or running timer');await click('tod-back-setup');
    await click('back-unify');await act('open-never').waitFor();
    await click('open-never');await click('never-start');assert.ok(await font('.reading-copy')>await font('.tod-prompt-text'));await click('never-hands-inc');
    const card=await p.locator('.tod-prompt-text').innerText();await click('never-pick-victim');await click('never-narrator-toggle');await click('never-narrator-confirm');
    const narrator=await p.locator('#never-narrator-result').innerText();assert.ok(narrator.trim());
    await click('never-back-setup');await guard.waitFor();await guard.getByText('Остаться').click();
    assert.equal(await p.locator('.tod-prompt-text').innerText(),card);assert.equal(await p.locator('#never-hands-val').innerText(),'1');assert.equal(await p.locator('#never-narrator-result').innerText(),narrator);
    await p.evaluate(()=>history.back());await guard.waitFor();await guard.getByText('Выйти').click();await act('never-start').waitFor();
    await click('never-start');assert.equal(await p.locator('#never-hands-val').innerText(),'0');assert.equal((await p.locator('#never-narrator-result').innerText()).trim(),'');
    await click('never-back-setup');await guard.getByText('Выйти').click();await click('back-unify');await act('open-alias').waitFor();assert.equal(await p.locator('#unfinished-task-dialog').count(),0);
    if(w===393) {
      await click('open-alias');await click('new-game');await p.locator('[data-action=setup-step][data-step="2"]').click();await click('start-game');await click('start-turn');
      await act('correct').waitFor({timeout:15000});assert.ok(await font('.w-main .reading-copy')>await font('.w-main'));
      const old=await p.locator('.w-main').textContent();await pause(350);await click('correct');await p.waitForFunction(old=>document.querySelector('.w-main')?.textContent!==old,old);
      assert.ok(await font('.w-main .reading-copy')>await font('.w-main'),'Alias live word replacement retains the enlargement');
      const currentWord=await p.locator('.w-main').innerText();
      await p.evaluate(()=>history.back());await act('start-game').waitFor();assert.equal(await p.locator('#unfinished-task-dialog').count(),0);
      // Starting a replacement is destructive; its independent prompt must remain.
      await click('start-game');const replace=p.locator('#new-game-dialog[open]');await replace.waitFor();await p.keyboard.press('Escape');
      await click('back');await click('resume-game');await act('resume-timer').waitFor();await click('resume-timer');await act('correct').waitFor();assert.equal(await p.locator('.w-main').innerText(),currentWord);
      await click('back');await act('resume-game').waitFor();await click('back-unify');await act('open-alias').waitFor();
    }
    await open();await page('device');await page('type');await toggle('largeCards');await back();await back();await page('game');await page('exit');await toggle('guardExit');await done();await click('open-tod');await click('tod-start-table');await click('tod-skip-spin');await p.locator('[data-action=tod-pick][data-kind=truth]').click();assert.ok(await font('.reading-copy')<sizes[0]);assert.equal(await font('[data-action=tod-swap]'),sizes[2]);
    await click('tod-back-setup');await act('tod-start-table').waitFor();await click('back-unify');await click('open-never');await click('never-start');await click('never-hands-inc');
    await p.evaluate(()=>history.back());await act('never-start').waitFor();assert.equal(await guard.count(),0,'Off: immediate exit from both real cards');
    assert.deepEqual(errors,[]);await ctx.close();console.log('PASS '+[w,h,scale,theme].join('/')+' real signal/mute/zero, storage, ToD back/setup/history, reading-only text, system motion and geometry');
  }
  {
    const c=await browser.newContext({viewport:{width:393,height:873},reducedMotion:'reduce'});
    await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await c.addInitScript(()=>{if(localStorage.getItem('unify-offline-choice-v1')===null)localStorage.setItem('unify-offline-choice-v1','1');});
    const p=await c.newPage();await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    const tap=k=>p.locator('[data-action='+k+']:visible').first().click(),sect=k=>p.locator('[data-section='+k+']:visible').click();
    await tap('open-unify-settings');await sect('device');await sect('type');await p.locator('[data-setting=largeCards]').click();
    await c.setOffline(true);await p.close();const cold=await c.newPage();await cold.goto(url);
    await cold.locator('html[data-large-cards=true]').waitFor();await cold.locator('[data-action=open-unify-settings]').click();
    await cold.locator('[data-section=device]').click();await cold.locator('[data-section=type]').click();
    assert.equal(await cold.locator('[data-setting=largeCards]').getAttribute('aria-pressed'),'true');
    await c.close();console.log('PASS actual installed service worker: offline cold Hub opens with stored setting and detail view.');
  }
} finally {await browser.close();server.closeAllConnections();server.close();}
