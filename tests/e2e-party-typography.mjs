// Actual Russian text ranges in the product view and modal layout,
// including built-in card data and an exceptional user-generated string.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {NEVER_PROMPTS} from '../src/data/never-prompts.js';
import {TOD_PROMPTS} from '../src/data/tod-prompts.js';
const {server,url}=await startDistServer(process.env.TYPOGRAPHY_DIST),proof=process.env.TYPOGRAPHY_PROOF,probe=process.env.TYPOGRAPHY_PROBE==='1';
if(proof) await fs.mkdir(proof,{recursive:true});
const rows=[],cards=[],failures=[];
let browser;
function measure(root){
  const words=[],overflows=[],targets=[];
  const block=n=>{
    let e=n.parentElement;
    while(e!==root&&['inline','contents'].includes(getComputedStyle(e).display))e=e.parentElement;
    return e;
  };
  const names=e=>e.id||e.dataset.action||String(e.className).split(' ')[0]||e.tagName;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let n=walker.nextNode();n;n=walker.nextNode()){
    const p=n.parentElement;
    if(!p||!p.checkVisibility()||p.closest('[aria-hidden=true],.sr-only,svg,style,script')||!n.textContent.trim())continue;
    const e=block(n),box=e.getBoundingClientRect(),cs=getComputedStyle(e);
    const available=(e.clientWidth||box.width)-parseFloat(cs.paddingLeft||0)-parseFloat(cs.paddingRight||0);
    for(const m of n.textContent.matchAll(/[А-Яа-яЁё]{4,}/g)){
      const range=document.createRange();range.setStart(n,m.index);range.setEnd(n,m.index+m[0].length);
      const rects=[...range.getClientRects()].filter(r=>r.width&&r.height);
      if(!rects.length)continue;
      if(rects.some(r=>r.left<box.left-2||r.right>box.right+2||r.left<-.5||r.right>innerWidth+.5))overflows.push({text:m[0],at:names(e),available:Math.round(available),range:rects.map(r=>[Math.round(r.left),Math.round(r.right)]),box:[Math.round(box.left),Math.round(box.right)]});
      const lines=new Map();
      for(let i=0;i<m[0].length;i++){
        range.setStart(n,m.index+i);range.setEnd(n,m.index+i+1);
        const r=range.getBoundingClientRect(),y=Math.round(r.top*2)/2;
        if(!lines.has(y))lines.set(y,'');lines.set(y,lines.get(y)+m[0][i]);
      }
      if(lines.size>1){
        const advance=rects.reduce((sum,r)=>sum+r.width,0);
        const natural=e.classList.contains('natural-token')&&cs.display==='inline-block'&&cs.hyphens==='auto'&&advance>available+1&&[...lines.values()].every(t=>t.length>=2);
        words.push({text:m[0],at:names(e),parts:[...lines.values()],available:Math.round(available),advance:Math.round(advance),avoid:advance<=available+1,one:[...lines.values()].some(t=>t.length===1),natural});
      }
    }
  }
  for(const b of root.querySelectorAll('button,summary')){
    if(!b.checkVisibility()||!b.getClientRects().length)continue;
    const r=b.getBoundingClientRect();
    if(r.width<47.9||r.height<47.9)targets.push({action:b.dataset.action||b.innerText,w:Math.round(r.width),h:Math.round(r.height)});
  }
  return {words,overflows,targets,documentWidth:document.documentElement.scrollWidth};
}
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
 for(const [w,h,zoom]of [[320,568,100],[393,873,100],[320,568,200],[393,873,200],[844,390,100],[844,390,200]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  // Keep the real deck picker, but leave exactly one fresh card so the
  // long-token path cannot be skipped by a lucky random draw.
  const longToken='Сверхдлинноепользовательскоесловобезпробеловкотороенепомещается';
  await ctx.addInitScript(({card,longToken,seen})=>{
    localStorage.setItem('unify-never-seen-v1',JSON.stringify(seen));
    localStorage.setItem('unify-company-v1',JSON.stringify(['Александра','Екатерина-Виктория','Владислав-Алексей'].map(name=>({name}))));
    localStorage.setItem('unify-company-prompted-v1','1');
    localStorage.setItem('unify-offline-choice-v1','1');
    localStorage.setItem('unify-app-settings-v1','{"guardExit":true}');
    localStorage.setItem('unify-never-custom-v1',JSON.stringify([{id:'typo-n1',vibe:'company',text:'переслушивал голосовое сообщение, чтобы восстановить последовательность событий'},{id:'typo-n2',vibe:'company',text:longToken}]));
    localStorage.setItem('unify-custom-tod-v1',JSON.stringify([{id:'typo-t1',heat:'party',kind:'truth',text:'Вспомни необыкновенное приключение, которое навсегда запомнилось друзьям.'}]));
    localStorage.setItem('unify-danetki-v1',JSON.stringify({version:1,history:[],current:card,hints:0}));
  },{card:w===320&&zoom===200?'dan-clay-line':'dan-last-to-win',longToken,
      seen:[...Object.values(NEVER_PROMPTS).flat().map(x=>x.id),'typo-n1']});
  const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));
  const a=(key,f='')=>p.locator('[data-action="'+key+'"]'+f+':visible').first(),hit=async (key,f='')=>a(key,f).tap();
  const close=async()=>{await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'hidden'});};
  const wait=async()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
  const tag=[w,h,zoom].join('-');
  async function sample(label,selector){
    await wait();const host=p.locator(selector).first();await host.waitFor({state:'visible'});
    const found=await host.evaluate(measure);
    rows.push({tag,label,...found});
    if(proof&&((w===320&&zoom===200)||(w===393&&zoom===100)))await p.screenshot({path:proof+'/'+tag+'-'+label+'.png',animations:'disabled'});
    if(found.documentWidth>w+1)failures.push({tag,label,overflow:found.documentWidth});
    if(found.overflows.length)failures.push({tag,label,overflows:found.overflows});
    if(found.targets.length)failures.push({tag,label,targets:found.targets});
    // An unusually long user token, or an oversized title that is wider than
    // the entire useful portrait display, has a truthful emergency wrap.
    const unjustified=found.words.filter(x=>
      !x.text.startsWith('Сверхдлинноепользовательское')&&
      !x.natural&&
      !(label.startsWith('dan-')&&x.at==='dan-case-title'&&x.advance>w-32&&!x.avoid));
    if(unjustified.length)failures.push({tag,label,unjustified});
  }
  await p.goto(url);await a('open-tod').waitFor();
  if(zoom!==100) await p.addStyleTag({content:'html{font-size:200%!important}'});
  await sample('hub','.unify-hub-panel');
  await hit('open-unify-info');await sample('about','#unify-info-dialog[open]');await close();
  await hit('open-unify-settings');
  await sample('settings-home','#unify-settings-dialog[open]');
  for(const section of ['game','audio','device','more']){
    await hit('settings-section','[data-section="'+section+'"]');await sample('settings-'+section,'#unify-settings-dialog[open]');
    if(section==='game'){
      await a('settings-section','[data-section="exit"]').scrollIntoViewIfNeeded();await sample('settings-exit-entry','#unify-settings-dialog[open]');
      await hit('settings-section','[data-section="exit"]');await sample('settings-exit','#unify-settings-dialog[open]');await hit('settings-back');
    }else if(section==='device'){
      for(const detail of ['type','motion']){await hit('settings-section','[data-section="'+detail+'"]');await sample('settings-'+detail,'#unify-settings-dialog[open]');await hit('settings-back');}
    }else if(section==='more'){
      await hit('ask-reset-app-data');await sample('settings-reset','#unify-settings-dialog[open]');await hit('cancel-reset-app-data');
    }
    await hit('settings-back');
  }
  await hit('close-dialog');
  await hit('open-tod');await sample('tod-setup','.unify-shell');
  await hit('open-tod-info');await p.locator('#tod-info-dialog details summary').tap();await sample('tod-rules','#tod-info-dialog[open]');await close();
  await hit('open-company');await sample('company','#company-dialog[open]');await close();
  await hit('tod-open-custom');await sample('tod-custom','#tod-custom-dialog[open]');await close();
  await hit('tod-start-table');await hit('tod-skip-spin');await sample('tod-choice','.unify-shell');
  await hit('tod-pick','[data-kind="truth"]');await sample('tod-reading','.unify-shell');
  // Exercise the real card container with every built-in card, preserving card
  // content verbatim; this is a layout sweep, not a synthetic renderer.
  const todText=Object.values(TOD_PROMPTS).flatMap(item=>Array.isArray(item)?item:[...item.truth,...item.dare]).filter(x=>x?.text).map(x=>x.text);
  const neverText=Object.values(NEVER_PROMPTS).flat().map(x=>'…'+x.text);
  async function matrix(game,strings){
    const sweep=await p.evaluate(({strings,source})=>{
      const measure=Function('return ('+source+')')(),node=document.querySelector('.tod-prompt-text .reading-copy'),original=node.textContent;
      const reading=node.closest('.tod-prompt-text'),result=[];
      for(const text of strings){node.textContent=text;const r=measure(reading);if(r.words.length||r.overflows.length)result.push({text,...r});}
      node.textContent=original;return result;
    },{strings,source:measure.toString()});
    cards.push({tag,game,total:strings.length,results:sweep});
    for(const x of sweep)if(x.overflows.length||x.words.some(v=>v.avoid))failures.push({tag,game,text:x.text,overflows:x.overflows,avoidable:x.words.filter(v=>v.avoid)});
  }
  // Custom Truth or Dare prompts use the same centered grid.
  await matrix('tod',[...todText,longToken]);
  await hit('tod-back-setup');await p.locator('#unfinished-task-dialog[open]').waitFor();await p.locator('#unfinished-task-dialog button[value=leave]').tap();await a('tod-start-table').waitFor();await hit('back-unify');
  await hit('open-never');await sample('never-setup','.unify-shell');
  await hit('open-never-info');await p.locator('#never-info-dialog details summary').tap();await sample('never-rules','#never-info-dialog[open]');await close();
  await hit('never-open-custom');await sample('never-custom','#never-custom-dialog[open]');await close();
  await hit('never-start');
  const activePrompt=p.locator('.is-never .reading-copy');
  async function checkLongPrompt(state){
    assert.equal(await activePrompt.textContent(),'…'+longToken,state+': the real deck must show the long custom card');
    await sample(state,'.unify-shell');
    const box=await activePrompt.evaluate(copy=>{
      const text=copy.getBoundingClientRect(),line=copy.parentElement.getBoundingClientRect();
      return {text:[text.left,text.right],line:[line.left,line.right]};
    });
    assert.ok(box.text[0]>=box.line[0]-1&&box.text[1]<=box.line[1]+1,
      state+': keep the full prompt inside its card '+JSON.stringify(box));
  }
  await checkLongPrompt('never-reading');await matrix('never',neverText);
  await hit('never-hands-inc');await hit('never-pick-victim');await sample('never-narrator','#never-narrator-dialog[open]');await hit('never-narrator-toggle');await hit('never-narrator-confirm');
  await checkLongPrompt('never-result');await hit('never-back-setup');await p.locator('#unfinished-task-dialog[open] [value=leave]').tap();await hit('back-unify');
  await hit('open-danetki');await p.locator('#dan-case-title').waitFor();
  await sample('dan-reading','.dan-shell');await hit('dan-hint');await p.locator('.dan-hints li').nth(0).waitFor();await hit('dan-hint');await p.locator('.dan-hints li').nth(1).waitFor();await sample('dan-hints','.dan-shell');
  await hit('dan-rules');await p.locator('#dan-dialog details summary').tap();await sample('dan-rules','#dan-dialog[open]');await close();
  await hit('dan-host');await p.locator('#dan-dialog[open]').waitFor();await sample('dan-gate','#dan-dialog[open]');await hit('dan-reveal');await p.locator('.dan-private').waitFor();await sample('dan-answer','#dan-dialog[open]');await hit('dan-close');await p.locator('#dan-dialog[open]').waitFor({state:'hidden'});
  await a('dan-solved').scrollIntoViewIfNeeded();await sample('dan-actions','.dan-shell');
  await hit('dan-skip');await p.locator('#dan-dialog[open]').waitFor();await sample('dan-skip-confirm','#dan-dialog[open]');await hit('dan-close');await p.locator('#dan-dialog[open]').waitFor({state:'hidden'});
  await hit('dan-solved');await p.locator('.dan-ending').waitFor();await sample('dan-result','.dan-shell');
  assert.deepEqual(errors,[]);await ctx.close();
  console.log('Checked',tag,'states',rows.filter(r=>r.tag===tag).length,'word splits',rows.filter(r=>r.tag===tag).flatMap(r=>r.words).length);
 }
 if(!probe)assert.deepEqual(failures,[],'Ordinary words may wrap only when they cannot fit on a line; no horizontal clipping.');
}finally{
 if(proof)await fs.writeFile(proof+'/typography-geometry.json',JSON.stringify({rows,cards,failures},null,2));
 await browser?.close();server.closeAllConnections();server.close();
}
