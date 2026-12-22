// Device-inset emulation on the real ToD setup screen, including an actual
// touch on the last row of the button. A working centre tap alone is not enough.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
const {server,url}=await startDistServer(process.env.UNIFY_SETUP_DIST);
let browser;
const violations=[];
try {
  browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,
    args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  for(const [width,height] of [[320,568],[844,390]]) for(const scale of [1,2]) for(const inset of [0,34]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
    try {
      await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
      await context.addInitScript(()=>{if(location.protocol==='http:'){
        localStorage.setItem('unify-company-v1',JSON.stringify([{name:'Ника'},{name:'Лев'},{name:'Ира'}]));
        localStorage.setItem('unify-offline-choice-v1','1');
      }});
      const p=await context.newPage();p.setDefaultTimeout(7500);
      const cdp=await context.newCDPSession(p);
      await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom:inset,bottomMax:inset}});
      await p.goto(url);await p.locator('[data-action=open-tod]').tap();
      const start=p.getByRole('button',{name:'Начать',exact:true});await start.waitFor();
      await p.evaluate(async scale=>{
        await document.fonts.ready;
        if(scale===2){
          const els=[...document.querySelectorAll('#app :is(button,strong,p,span,small,h2)')].filter(e=>e.checkVisibility());
          const sizes=els.map(e=>parseFloat(getComputedStyle(e).fontSize));els.forEach((e,i)=>e.style.fontSize=2*sizes[i]+'px');
        }
        await Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().iterations)).map(a=>a.finished.catch(()=>{})));
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        scrollTo({top:document.scrollingElement.scrollHeight,behavior:'instant'});
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      },scale);
      const m=await start.evaluate((e,inset)=>{
        const r=e.getBoundingClientRect(),v=visualViewport,limit=v.offsetTop+v.height-inset;
        const x=Math.floor(r.left+r.width/2),top=Math.ceil(r.top)+1,foot=Math.ceil(r.bottom)-1;
        return {height:r.height,visible:Math.min(r.bottom,limit)-Math.max(r.top,v.offsetTop),clearance:limit-r.bottom,
          whole:r.bottom<=limit&&r.top>=v.offsetTop,hit:e.contains(document.elementFromPoint(x,top))&&e.contains(document.elementFromPoint(x,foot)),
          noSideScroll:document.documentElement.scrollWidth===innerWidth,x,foot};
      },inset);
      const label=width+'x'+height+' '+scale+'x inset='+inset;
      console.log(label,JSON.stringify(m));
      if(process.env.UNIFY_INSET_PROOF&&scale===1&&inset===34)
        await p.screenshot({path:process.env.UNIFY_INSET_PROOF+'/'+width+'x'+height+'-inset34.png',animations:'disabled'});
      if(!(m.height>=48&&m.visible>=48&&m.whole&&m.hit&&m.noSideScroll)){violations.push(label);continue;}
      // No Playwright auto-scroll; touch the element at the measured lower edge.
      await p.touchscreen.tap(m.x,m.foot);await p.locator('#tod-wheel-disc').waitFor();
    } finally {await context.close();}
  }
  assert.deepEqual(violations,[],'the entire button must be above the system area after ordinary scrolling');
  console.log('PASS 8 ToD setup lower-edge touches, with zero and 34px insets, default and doubled text');
} finally {await browser?.close();server.closeAllConnections();server.close();}
