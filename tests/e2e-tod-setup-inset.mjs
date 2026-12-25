// Device-inset emulation on the real ToD setup screen, including an actual
// touch on the last row of the button. A working centre tap alone is not enough.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
import {TOD_PROMPTS} from '../src/data/tod-prompts.js';
const {server,url}=await startDistServer(process.env.UNIFY_SETUP_DIST);
let browser;
const violations=[];
try {
  browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,
    args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  const scenarios=[];
  for(const [width,height] of [[320,568],[844,390]]) for(const scale of [1,2]) for(const inset of [0,34])scenarios.push([width,height,scale,inset,'clean']);
  // The added cases target the actual small-screen regression rather than
  // multiplying already-covered landscape and ordinary phone combinations.
  scenarios.push([320,568,1,34,'used'],[320,568,1,34,'family'],[320,568,1,34,'used-family'],[320,568,2,34,'used-family'],[393,873,1,0,'clean']);
  for(const [width,height,scale,inset,profile] of scenarios){
    const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
    try {
      await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
      await context.addInitScript(({profile,seenId})=>{if(location.protocol==='http:'){
        localStorage.setItem('unify-company-v1',JSON.stringify([{name:'Александра-Вероника'},{name:'Лев'},{name:'Екатерина-Виктория'}]));
        localStorage.setItem('unify-offline-choice-v1','1');
        if(profile.includes('family'))localStorage.setItem('unify-family-choice-v1','1');
        if(profile.includes('used'))localStorage.setItem('unify-tod-seen-v1',JSON.stringify([seenId]));
      }},{profile,seenId:TOD_PROMPTS.party.truth[0].id});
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
      },scale);
      const cards=await p.locator('.tod-heat-card').evaluateAll(elements=>elements.map(e=>{
        const r=e.getBoundingClientRect(),labels=[...e.querySelectorAll('strong,span')].map(n=>{
          const range=new Range();range.selectNodeContents(n);
          return {text:n.textContent,inside:[...range.getClientRects()].every(t=>t.left>=r.left-1&&t.right<=r.right+1&&t.top>=r.top-1&&t.bottom<=r.bottom+1)};
        });
        return {height:r.height,width:r.width,labels};
      }));
      assert.deepEqual(cards.map(c=>c.labels.map(l=>l.text)),profile.includes('family')
        ? [['Разогрев','Для знакомства'],['Весело','Для активной игры']]
        : [['Разогрев','Для знакомства'],['Весело','Для активной игры'],['Жарко 18+','Для взрослых']]);
      assert.ok(cards.every(c=>c.height>=48&&c.width>=48&&c.labels.every(l=>l.inside)),JSON.stringify(cards));
      const first=await start.evaluate((e,inset)=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2;return {y:r.y,foot:r.bottom,scrollY,hit:e.contains(document.elementFromPoint(x,r.top+2))&&e.contains(document.elementFromPoint(x,r.bottom-2)),visible:r.top>=0&&r.bottom<=innerHeight-inset};},inset);
      if(width===320&&scale===1)assert.ok(first.scrollY===0&&first.visible&&first.hit,'Ordinary narrow screen starts without scrolling: '+profile+' '+JSON.stringify(first));
      if(width===393&&scale===1&&inset===0)assert.ok(Math.abs(first.y-721)<=1&&Math.abs(first.foot-769)<=1,'Ordinary 393px rail unchanged: '+JSON.stringify(first));
      // Only a genuinely oversized layout needs scrolling. Tap the original
      // lower edge without scrolling on ordinary narrow screens.
      if(width!==320||scale!==1)await p.evaluate(async()=>{scrollTo({top:document.scrollingElement.scrollHeight,behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
      const m=await start.evaluate((e,inset)=>{
        const r=e.getBoundingClientRect(),v=visualViewport,limit=v.offsetTop+v.height-inset;
        const x=Math.floor(r.left+r.width/2),top=Math.ceil(r.top)+1,foot=Math.ceil(r.bottom)-1;
        return {height:r.height,visible:Math.min(r.bottom,limit)-Math.max(r.top,v.offsetTop),clearance:limit-r.bottom,
          whole:r.bottom<=limit&&r.top>=v.offsetTop,hit:e.contains(document.elementFromPoint(x,top))&&e.contains(document.elementFromPoint(x,foot)),
          noSideScroll:document.documentElement.scrollWidth===innerWidth,x,foot};
      },inset);
      const label=width+'x'+height+' '+scale+'x inset='+inset+' '+profile;
      console.log(label,JSON.stringify({first,...m}));
      if(process.env.UNIFY_INSET_PROOF&&scale===1&&inset===34)
        await p.screenshot({path:process.env.UNIFY_INSET_PROOF+'/'+width+'x'+height+'-inset34-'+profile+'.png',animations:'disabled'});
      if(!(m.height>=48&&m.visible>=48&&m.whole&&m.hit&&m.noSideScroll)){violations.push(label);continue;}
      // No Playwright auto-scroll; touch the element at the measured lower edge.
      await p.touchscreen.tap(m.x,m.foot);await p.locator('#tod-wheel-disc').waitFor();
    } finally {await context.close();}
  }
  assert.deepEqual(violations,[],'the entire button must be above the system area after ordinary scrolling');
  console.log('PASS ToD setup: first-screen narrow default, unchanged 393, family/used decks, real lower-edge taps, zero/34px inset and doubled text');
} finally {await browser?.close();server.closeAllConnections();server.close();}
