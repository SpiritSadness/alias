import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {EXTRA_META} from '../src/games/extra/meta.js';
const {server,url}=await startDistServer();
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,headless:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const evidence=process.env.SERVICE_RAIL_EVIDENCE;
if(evidence)await mkdir(evidence,{recursive:true});
const expectRail=process.env.SERVICE_RAIL_BASELINE!=='1';
const routes=[['alias','open-info','#info-dialog'],['tod','open-tod-info','#tod-info-dialog'],['never','open-never-info','#never-info-dialog'],['danetki','dan-rules','#dan-dialog'],...EXTRA_META.map(x=>[x.id,'open-extra-info','#extra-info-dialog'])];
try {
 for(const c of [{w:393,h:873,zoom:1,top:24,bottom:34,mobile:true},{w:320,h:568,zoom:2,top:24,bottom:20,mobile:true},{w:700,h:350,zoom:1,top:0,bottom:20,mobile:true},{w:1280,h:800,zoom:1,top:0,bottom:0,mobile:false}]){
  const {w,h,zoom,top,bottom,mobile}=c, context=await browser.newContext({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await context.addInitScript(()=>{localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-company-v1',JSON.stringify([{id:'qa-a',name:'А',slot:0},{id:'qa-b',name:'Б',slot:1},{id:'qa-c',name:'В',slot:2},{id:'qa-d',name:'Г',slot:3}]));localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('alias-sound','off');});
  const p=await context.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
  const cdp=await context.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,topMax:top,bottom,bottomMax:bottom}});
  const action=a=>p.locator(`[data-action="${a}"]:visible`).first();
  const ready=()=>p.waitForFunction(()=>document.documentElement.dataset.startup==='ready'&&!document.querySelector('#app').inert&&!document.body.classList.contains('scene-switching'));
  const measure=async selector=>p.locator(selector+'[open]').evaluate(d=>{
   const r=d.getBoundingClientRect();const b=[...d.querySelectorAll('button')].filter(e=>e.checkVisibility()).at(-1);const br=b?.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,scrollHeight:d.scrollHeight,clientHeight:d.clientHeight,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,cta:br&&[br.top,br.bottom,br.width,br.height],view:innerHeight};
  });
  const snap=async name=>{if(evidence) await p.screenshot({path:`${evidence}/${w}x${h}-${zoom}-${name}.png`});};
  const sameRail=(m,base)=>{assert.ok(Math.abs(m.bottom-base.bottom)<=1,JSON.stringify({m,base}));assert.ok(m.top>=top-1&&m.bottom<=h-bottom+1&&m.left>=-1&&m.right<=w+1&&m.scrollWidth<=m.clientWidth+1,JSON.stringify(m));};
  await p.goto(url);await ready();if(zoom===2)await p.addStyleTag({content:'html{font-size:200%!important}'});await p.evaluate(()=>document.fonts.ready);
  await action('open-unify-settings').click();const base=await measure('#unify-settings-dialog');await snap('settings');await p.locator('#unify-settings-dialog [data-action=close-dialog]').click();
  await action('open-unify-info').click();let about=await measure('#unify-info-dialog');await snap('about');
  if(expectRail){sameRail(about,base); assert.ok(Math.abs(about.cta[1]-base.cta[1])<=1,JSON.stringify({about,base}));assert.ok(Math.abs(about.left-base.left)<=1&&Math.abs(about.right-base.right)<=1,JSON.stringify({about,base}));}
  const details=p.locator('#unify-info-dialog .unify-about-offline>summary');await details.click();const expanded=await measure('#unify-info-dialog');if(expectRail){sameRail(expanded,base);assert.ok(Math.abs(about.cta[1]-expanded.cta[1])<=1,JSON.stringify({about,expanded}));assert.ok(expanded.cta[0]>=top&&expanded.cta[1]<=h-bottom&&expanded.cta[3]>=48,JSON.stringify(expanded));}await snap('about-expanded');
  if(expectRail){ const scroll=p.locator('#unify-info-dialog .unify-service-scroll');const policy=scroll.locator('.unify-privacy-link');await policy.scrollIntoViewIfNeeded();const g=await scroll.evaluate(n=>{const r=n.getBoundingClientRect(), l=n.querySelector('.unify-privacy-link').getBoundingClientRect();return {position:n.scrollTop,range:n.scrollHeight-n.clientHeight,w:n.clientWidth,scrollW:n.scrollWidth,link:l.top>=r.top-2&&l.bottom<=r.bottom+2};});assert.ok(g.link&&g.scrollW<=g.w+1,JSON.stringify(g));if(zoom===2)assert.ok(g.range>0&&g.position>0,JSON.stringify(g)); const scrolled=await measure('#unify-info-dialog');sameRail(scrolled,base);assert.ok(Math.abs(scrolled.cta[1]-base.cta[1])<=1); }
  if(expectRail){
   const link=p.locator('#unify-info-dialog .unify-privacy-link');await link.click();
   const policy=p.locator('#unify-privacy-dialog[open] .unify-privacy-content');await policy.locator('h2').first().waitFor();
   const privacy=await measure('#unify-privacy-dialog');sameRail(privacy,base);assert.ok(Math.abs(privacy.cta[1]-base.cta[1])<=1,JSON.stringify({privacy,base}));
   const scroll=await policy.evaluate(n=>{n.scrollTop=n.scrollHeight;return {range:n.scrollHeight-n.clientHeight,position:n.scrollTop,width:n.clientWidth,scrollWidth:n.scrollWidth,text:n.textContent};});assert.ok(scroll.range>0&&scroll.position>0&&scroll.scrollWidth<=scroll.width+1,JSON.stringify(scroll));
   const canonical=await p.evaluate(async()=>{const doc=new DOMParser().parseFromString(await (await fetch('./privacy.html')).text(),'text/html');return [...doc.querySelector('main').children].filter(n=>['H1','H2','H3','P','UL','OL','LI','STRONG','EM','CODE','HR','BR'].includes(n.tagName)).map(n=>n.textContent).join('');});assert.equal(scroll.text,canonical);
   sameRail(await measure('#unify-privacy-dialog'),base);await snap('privacy-scroll');await policy.evaluate(n=>n.scrollTop=0);await snap('privacy');
   await p.locator('#unify-privacy-dialog [data-action=close-dialog]').click();sameRail(await measure('#unify-info-dialog'),base);assert.ok(await link.evaluate(n=>n===document.activeElement));
  }
  if(expectRail){const installation=p.locator('#unify-info-dialog [data-action=install-open]');if(await installation.count()){await installation.click();sameRail(await measure('#install-dialog'),base);await p.locator('#install-dialog [data-action=install-close]').last().click();sameRail(await measure('#unify-info-dialog'),base);}}
  await p.locator('#unify-info-dialog [data-action=close-dialog]').click();assert.equal(await action('open-unify-info').evaluate(e=>e===document.activeElement),true);
  const measurements={w,h,zoom,base,about,expanded,games:[]};
  for(const [game,entry,selector] of routes){await action('open-'+game).click();await ready();await action(entry).click();let m=await measure(selector);if(expectRail) sameRail(m,base);if(['alias','tod','never','danetki','five'].includes(game))await snap(game);const dlg=p.locator(selector+'[open]');let close=dlg.locator(game==='danetki'?'[data-action=dan-close]':'[data-action=close-dialog]').last();await close.click();await action('back-unify').click();await ready();measurements.games.push({game,...m});}
  assert.deepEqual(errors,[]);console.log(JSON.stringify(measurements));await context.close();
 }
}finally{await browser.close();server.closeAllConnections();server.close();}
