// Lay out every existing card in the actual game screen: a random card per
// run can miss a long sentence at the exact wrap threshold on a 320px phone.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {NEVER_PROMPTS} from '../src/data/never-prompts.js';
const {server,url}=await startDistServer(process.env.CARDS_DIST);let b;
try{
 b=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 const c=await b.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
 await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
 await c.addInitScript(()=>{localStorage.setItem('unify-company-v1',JSON.stringify(['Екатерина-Виктория','Владислав-Алексей'].map(name=>({name}))));localStorage.setItem('unify-offline-choice-v1','1')});
 const p=await c.newPage();await p.goto(url);const tap=k=>p.locator('[data-action='+k+']:visible').first().tap();await tap('open-never');await tap('never-start');await tap('never-hands-inc');await tap('never-pick-victim');
 const rows=await p.evaluate(async cards=>{await document.fonts.ready;const t=document.querySelector('.tod-prompt-text .reading-copy'),next=document.querySelector('[data-action=never-next]');return cards.map(({id,text})=>{t.textContent='…'+text;const r=next.getBoundingClientRect();return {id,y:Math.round(r.y+scrollY+r.height/2),bottom:Math.round(r.bottom+scrollY)};});},Object.values(NEVER_PROMPTS).flat());
 const failed=rows.filter(r=>r.y>568*.91||r.bottom>568);
 console.log('cards',rows.length,'centres',Math.min(...rows.map(r=>r.y)),Math.max(...rows.map(r=>r.y)),'below thumb zone',failed.length);
 assert.deepEqual(failed,[],'Every built-in card must leave the next action on screen, not shift it past the bottom thumb zone.');
 await c.close();
}finally{await b?.close();server.closeAllConnections();server.close();}
