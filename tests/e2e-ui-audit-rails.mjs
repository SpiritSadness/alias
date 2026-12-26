// Repro for UI-01/02/03/04/05/06. Live installed-web entry point; no external traffic.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
const {url,server}=await startDistServer(process.env.UI_AUDIT_DIST),proof=process.env.UI_AUDIT_PROOF;
if(proof)await fs.mkdir(proof,{recursive:true});
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
const profiles=[[393,873,1,24,34],[320,568,1,24,20],[320,568,2,24,20],[700,350,1,0,20],[1280,800,1,0,0]];
const observe=[];
try{for(const [w,h,zoom,top,bottom] of profiles){
 const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:w<900,hasTouch:w<900,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
 const errors=[],external=[];await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():(external.push(r.request().url()),r.abort()));
 await ctx.addInitScript(()=>{localStorage.setItem('unify-company-v1',JSON.stringify([{id:'one',slot:0,name:'Александра-Вероник'},{id:'two',slot:1,name:'Владислав-Алексей'},{id:'three',slot:2,name:'Аня'}]));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-family-choice-v1','1');localStorage.setItem('alias-sound','off');window.Capacitor={isNativePlatform:()=>true};});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));const cd=await ctx.newCDPSession(p);await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,topMax:top,bottom,bottomMax:bottom}});
 const a=(key,q='')=>p.locator('[data-action='+JSON.stringify(key)+']'+q+':visible').first(),click=async(key,q)=>{if(key==='extra-act')await p.waitForTimeout(360);await a(key,q).click();};
 const tick=()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
 const live=()=>p.waitForFunction(()=>document.documentElement.dataset.startup==='ready'&&!document.querySelector('#app').inert&&!document.body.classList.contains('scene-switching'));
 async function home(){if(await a('back-unify').count())await click('back-unify');else await p.goto(url);await live();if(zoom===2)await p.addStyleTag({content:'html{font-size:200%!important}'});await a('open-alias').waitFor();await tick();}
 const label=[w,h,zoom].join('-');
 const shot=async(id)=>{if(proof)await p.screenshot({path:proof+'/'+label+'-'+id+'.png',animations:'disabled'})};
 async function visibleNow(locator,name,min=0){const r=await locator.evaluate(e=>{let b=e.getBoundingClientRect(),at=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {name:e.innerText,box:[b.x,b.y,b.right,b.bottom],w:b.width,h:b.height,hit:e.contains(at),scroll:[e.scrollWidth,e.clientWidth],doc:document.documentElement.scrollWidth}});assert.ok(r.hit&&r.box[1]>=0&&r.box[3]<=h-bottom+1&&r.w>=min-.5&&r.h>=min-.5&&r.scroll[0]<=r.scroll[1]+3&&r.doc<=w+1,name+' not on first frame '+JSON.stringify(r));observe.push({label,name,...r});return r}
 async function timed(game){await home();await click('open-'+game);await live();if(game==='assoc'){await click('extra-act','[data-extra-type=seed-mode][data-value=own]');await p.locator('[data-extra-field=seed]').fill('Снежинка');await click('extra-act','[data-extra-type=start]');await click('extra-act','[data-extra-type=ready]');}
  else{await click('extra-act','[data-extra-type=start]');await p.waitForTimeout(360);await click('extra-act','[data-extra-type=peek]');await click('extra-act','[data-extra-type=go]');}
  await p.locator('.extra-shell[data-extra-timed]').waitFor();await tick();await visibleNow(p.locator('[data-extra-clock]'),game+' clock');
  const footer=p.locator('.extra-footer button');for(let i=0;i<await footer.count();i++)await visibleNow(footer.nth(i),game+' action '+i,48);
  if(game==='assoc'){await visibleNow(p.locator('[data-extra-field=word]'),game+' input',48);await visibleNow(p.locator('.extra-timed-context .extra-card'),game+' word');}
  await shot(game+'-active');await click('extra-act','[data-extra-type=pause]');await click('back-unify');await a('open-alias').waitFor();
 }
 for(const game of ['five','croc','assoc'])await timed(game);
 await home();await click('open-alias');await live();await click('open-info');await tick();const close=p.locator('#info-dialog>button[data-action=close-dialog]');const initial=await visibleNow(close,'Alias close');await p.locator('#info-dialog .guide-extra summary').click();await p.locator('#info-dialog .alias-guide-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);await tick();const after=await visibleNow(close,'Alias close after reading');assert.ok(Math.abs(initial.box[3]-after.box[3])<=1);await shot('alias-expanded');await close.click();await click('back-unify');
 await home();await click('open-unify-info');await p.locator('.unify-privacy-link').click();await p.locator('.unify-privacy-content h2').first().waitFor();await tick();const policy=await p.evaluate(async()=>{const doc=new DOMParser().parseFromString(await(await fetch('./privacy.html')).text(),'text/html');const actual=[...document.querySelector('.unify-privacy-content').children].map(e=>e.textContent);const expected=[...doc.querySelector('main').children].filter(e=>['H1','H2','H3','P','UL','OL','LI','STRONG','EM','CODE','HR','BR'].includes(e.tagName)).map(e=>e.textContent);return {actual,expected}});assert.deepEqual(policy.actual,policy.expected);await shot('privacy');await p.locator('#unify-privacy-dialog>button[data-action=close-dialog]').click();await p.locator('#unify-info-dialog>button[data-action=close-dialog]').click();
 for(const game of ['tod','never']){await home();await click('open-'+game);await live();const selectors=game==='tod'?['tod-set-heat','tod-set-turn-mode']:['never-set-vibe'];for(const key of selectors){const options=p.locator('[data-action='+JSON.stringify(key)+']');assert.equal(await p.locator('[data-action='+JSON.stringify(key)+'][aria-pressed=true]').count(),1);await p.locator('[data-action='+JSON.stringify(key)+'][aria-pressed=false]').first().click();assert.equal(await p.locator('[data-action='+JSON.stringify(key)+'][aria-pressed=true]').count(),1);assert.equal(await p.locator('[data-action='+JSON.stringify(key)+'].is-selected[aria-pressed=true]').count(),1);}await shot(game+'-selected');await click('back-unify');}
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await ctx.close();console.log('PASS',label,'timed controls, Alias sticky close, canonical privacy, selected state');
 }}finally{await browser.close();server.closeAllConnections();server.close();if(proof)await fs.writeFile(proof+'/measurements.json',JSON.stringify(observe,null,2));}
