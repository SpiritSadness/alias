import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';

const {server,url}=await startDistServer(process.env.HUB_MOTION_TEST_DIST || undefined);let browser;
try {
  browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  for(const [w,h,mode,zoom]of [[393,873,'failure',100],[320,568,'success',100],[393,873,'slow-font',100],[320,568,'failure',200],[844,390,'failure',100],[393,873,'reduce',100],[393,873,'calm',100]]){
    const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:mode==='reduce'?'reduce':'no-preference'});
    await c.route('**/*',async r=>{
      const u=new URL(r.request().url());if(u.origin!==new URL(url).origin)return r.abort();
      if(mode==='slow-font'&&u.pathname.endsWith('.woff2'))await new Promise(r=>setTimeout(r,450));
      await r.continue();
    });
    await c.addInitScript(({mode,zoom})=>{
      localStorage.setItem('unify-offline-choice-v1','0');localStorage.setItem('unify-family-choice-v1','0');
      localStorage.setItem('unify-company-v1','[{"id":"a","name":"А"},{"id":"b","name":"Б"}]');
      localStorage.setItem('unify-company-prompted-v1','1');
      if(mode==='calm')localStorage.setItem('unify-app-settings-v1','{"calmMotion":true}');
      if(zoom!==100)document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize=zoom+'%',{once:true});
      const native=fetch.bind(window);window.bootPings=[];
      window.fetch=(input,init)=>{
        const u=new URL(typeof input==='string'?input:input.url,location.href);
        if(u.origin!==location.origin&&u.pathname==='/v1/ping')return new Promise(resolve=>window.bootPings.push(()=>resolve(new Response(mode==='failure'||mode==='slow-font'?'{"ok":false}':'{"ok":true}',{status:200}))));
        return native(input,init);
      };
      window.bootFrames=[];let last=null,generation=0;
      const frame=()=>{
        const d=document.querySelector('.unify-hub-dock'),cover=document.querySelector('#startup-curtain');
        if(last!==d){last=d;generation++}
        if(d&&cover){
          const style=getComputedStyle(d),c=getComputedStyle(cover);
          window.bootFrames.push({
            phase:document.documentElement.dataset.startup,cover:Number(c.opacity),inert:document.querySelector('#app').inert,opacity:Number(style.opacity),
            transform:style.transform,animation:style.animationName,generation,fonts:document.fonts.status,
            boxes:[...d.querySelectorAll('.unify-launch-card')].map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})
          });
        }
        if(window.bootFrames.length<700)requestAnimationFrame(frame);
      };requestAnimationFrame(frame);
    },{mode,zoom});
    const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
    await p.waitForFunction(()=>window.bootPings.length>0);
    await p.waitForTimeout(300);
    const reserves=p.locator('.unify-caption-reserve,.unify-note-reserve');
    const reservedBefore = await reserves.count()===4 && await reserves.evaluateAll(es=>es.every(e=>getComputedStyle(e).visibility==='hidden'&&e.getAttribute('aria-hidden')==='true'));
    await p.evaluate(()=>window.bootPings[0]());
    if(mode==='failure'||mode==='slow-font'){
      await p.waitForFunction(()=>!document.querySelector('.unify-note-reserve')&&getComputedStyle(document.querySelector('.unify-offline-note')).visibility==='visible');
      assert.match(await p.locator('.unify-hub-panel').textContent(),/Офлайн · локальная база/);
    }
    await p.waitForTimeout(220);
    // App resume/passive refresh must actually rebuild the catalogue without
    // starting its former stage-entry opacity/scale/translation animation.
    await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await p.waitForTimeout(450);
    const frames=await p.evaluate(()=>window.bootFrames);
    const seen=frames.filter(f=>['revealing','ready'].includes(f.phase)&&f.cover<.999&&f.boxes.length===4);
    assert.ok(seen.length>=10&&new Set(seen.map(f=>f.generation)).size>=2,'must sample initial and rebuilt visible hub');
    assert.ok(seen.every(f=>f.opacity===1&&f.transform==='none'&&f.animation==='none'),'hub reveal or repaint must not move/fade the card panel');
    const base=seen[0].boxes;
    assert.ok(seen.every(f=>f.boxes.every((b,i)=>b.every((v,j)=>Math.abs(v-base[i][j])<=1))),JSON.stringify({mode,w,h,zoom,first:seen[0],last:seen.at(-1)}));
    assert.ok(seen.every(f=>f.boxes.every(b=>b[3]>=48)),'touch heights retained');
    assert.ok(reservedBefore,'online counts/status reserve geometry but are not visible or accessible');
    assert.equal(seen.at(-1).cover,0);
    assert.ok(seen.every(f=>f.cover<=.005 || f.inert),'no game input while the logo remains visible');
    assert.ok(seen.filter(f=>f.phase==='ready').every(f=>f.cover===0&&!f.inert),'ready requires fully gone logo and usable catalogue');
    for(let i=1;i<seen.length;i++)assert.ok(seen[i].cover<=seen[i-1].cover+.005,'one monotonic launch fade');
    if(mode==='reduce'||mode==='calm')assert.ok(seen.every(f=>f.cover===0),'calm/reduced motion skips reveal transition');
    if(mode==='slow-font')assert.ok(seen.every(f=>f.fonts==='loaded'),'local fonts should be ready before reveal on delayed but functioning load');
    if(w===393&&mode==='failure'){
      await p.locator('[data-action=open-alias]').click();
      await p.locator('[data-action=new-game]').waitFor();
      await p.locator('[data-action=back-unify]:visible').click();
      await p.locator('.unify-launch-card').first().waitFor();
      await p.waitForFunction(()=>!document.body.classList.contains('scene-switching')&&!document.querySelector('#app').inert);
      const ambient=p.locator('#hub-backdrop canvas.hub-ambient');
      await ambient.waitFor({state:'visible'});
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',w,h,mode,zoom,seen.length,'visible frames; unchanged card geometry/repaint opacity');
    await c.close();
  }
}finally{await browser?.close();server.closeAllConnections();server.close()}
