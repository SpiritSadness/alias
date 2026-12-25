// Real UI screenshots, freshly generated from a reviewed candidate. Never use
// production profiles, personal names, private votes or the live card API.
import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';import {strict as assert} from 'node:assert';import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';import {startDistServer,findChromeExecutable} from '../tests/e2e-smoke.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),dist=path.join(root,'dist');
const output=path.resolve(process.env.SHOWCASE_DIR||path.join(root,'release-kit','showcase'));await fs.mkdir(output,{recursive:true});
const source=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),tree=execFileSync('git',['rev-parse','HEAD^{tree}'],{cwd:root,encoding:'utf8'}).trim();
const sw=await fs.readFile(path.join(dist,'sw.js'),'utf8'),version=sw.match(/const CACHE = ['"]unify-static-v(\d+)/)?.[1];assert.ok(version);
const android=await fs.readFile(path.join(root,'android/app/build.gradle'),'utf8'),appVersion=android.match(/versionName\s+["']([^"']+)["']/)?.[1],code=android.match(/versionCode\s+(\d+)/)?.[1];assert.ok(appVersion&&code);
const season=(await fs.readFile(path.join(dist,'src/services/season.js'),'utf8')).match(/const SEASON\s*=\s*['"]([^'"]+)['"]/);assert.ok(season);
const {server,url}=await startDistServer(dist),viewport={width:393,height:873};
const routes=[['01-hub','hub'],['03-alias','alias'],['04-truth-or-dare','tod'],['05-never-have-i-ever','never'],['06-danetki','danetki'],['07-five','five'],['08-spy','spy'],['09-croc','croc'],['10-who','who'],['11-truths','truths'],['12-twenty','twenty'],['13-assoc','assoc'],['14-choice','choice']],records=[];
let browser;
try {
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,headless:true,args:['--mute-audio','--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for(const [scene,route] of routes){
  const context=await browser.newContext({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce'}),errors=[],network=[];
  const base=new URL(url).origin;await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===base)return r.continue();network.push(u.pathname);return r.abort()});
  const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(game=>{
   // Reproducible test-profile draw order; the real reducers still choose and render each card.
   let seed=Array.from(game).reduce((n,c)=>((n*33)^c.charCodeAt(0))>>>0,917);Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   localStorage.setItem('unify-app-settings-v1',JSON.stringify({hideAdult:true,masterVolume:0,musicEnabled:false,calmMotion:true,offlineOnly:true}));localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-family-choice-v1','1');localStorage.setItem('unify-company-prompted-v1','1');localStorage.setItem('unify-hub-scene-v1',JSON.stringify({scene:'cabin',opens:0,day:null}));if(game!=='hub')localStorage.setItem('unify-company-v1',JSON.stringify(Array.from({length:4},(_,i)=>({id:'showcase-'+(i+1),name:'Игрок '+(i+1),slot:i}))));},route);
  const click=a=>page.locator('[data-action="'+a+'"]:visible').first().tap();const shell=page.locator('.extra-shell[data-extra-game="'+route+'"]');
  const action=(type,value)=>shell.locator('[data-action=extra-act][data-extra-type="'+type+'"]'+(value===undefined?'':'[data-value="'+value+'"]')+':visible').first(),act=(type,value)=>action(type,value).tap();
  const step=async(expected)=>{await shell.locator(':scope[data-extra-step="'+expected+'"]').waitFor();};
  const deliberate=async(type,value)=>{await page.waitForTimeout(440);await act(type,value)};
  const concealed=async(value=null)=>{assert.equal(await shell.locator('[data-extra-secret]').count(),0);if(value){assert.ok(!(await shell.innerText()).includes(value));assert.ok(!(await shell.ariaSnapshot()).includes(value));}};
  const capture=async (name,stage)=>{
   await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});await page.waitForTimeout(350);
   const layout=await page.evaluate(()=>({width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth}));
   assert.equal(layout.width,viewport.width);assert.ok(layout.documentWidth<=layout.width+1,scene+' overflows: '+JSON.stringify(layout));assert.deepEqual(errors,[]);assert.deepEqual(network,[],scene+' must not attempt external content');
   const file=name+'.png',bytes=await page.screenshot({path:path.join(output,file)});
   records.push({file,scene:route,stage,sha256:createHash('sha256').update(bytes).digest('hex'),width:786,height:1746,externalRequests:network.length});console.log(name,stage,layout,'external requests',network.length);
  };
  try{
   await page.goto(url,{waitUntil:'domcontentloaded'});await page.locator('.unify-launch-card').first().waitFor();await page.waitForFunction(()=>document.documentElement.dataset.startup==='ready');await page.waitForFunction(()=>!!navigator.serviceWorker.controller);assert.equal(await page.locator('.unify-launch-card').count(),12,'exact storefront catalogue');
   if(route==='hub'){await capture(scene,'catalogue-top');const shelf=page.locator('.unify-game-cards');await shelf.evaluate(e=>{e.scrollTop=e.scrollHeight});await page.locator('[data-action=open-choice]').scrollIntoViewIfNeeded();await capture('02-hub-more','catalogue-bottom');continue;}
   await click('open-'+route);
   if(route==='alias'){
    const company=page.locator('#company-dialog[open]');if(await company.count())await click('company-done');await click('new-game');await click('start-game');await click('start-turn');await page.locator('#word-card .w-main:visible').waitFor();await page.locator('[data-action="correct"]:visible').waitFor();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('alias-session-v4')||'null')?.game?.phase==='playing');await capture(scene,'playing');
   }else if(route==='tod'){
    await click('tod-start-table');await click('tod-skip-spin');await page.locator('[data-action="tod-pick"][data-kind="truth"]:visible').tap();await page.locator('#tod-timer-chip:visible').waitFor();await capture(scene,'truth');
   }else if(route==='never'){
    await click('never-start');await page.locator('[data-action="never-hands-inc"]:visible').waitFor();await capture(scene,'card');
   }else if(route==='danetki'){
    await page.locator('.danetki-shell:visible #dan-case-title').waitFor();assert.equal(await page.locator('#dan-dialog[open]').count(),0);await capture(scene,'case');
   }else if(route==='five'){
    await step('setup');await act('start');await step('pass');await deliberate('peek');await step('read');await capture(scene,'read');
   }else if(route==='spy'){
    await step('setup');await act('start');await step('places');await act('deal');await step('pass');for(let i=0;i<4;i++){await deliberate('peek');await step('role');await act('hide');await step(i<3?'pass':'talk');}
    // The six possible locations are public by rule; none is identified as the secret.
    assert.ok(!(await shell.locator('.extra-body').innerText()).includes('Ты шпион'));await concealed();await capture(scene,'talk');
   }else if(route==='croc'){
    await step('setup');await act('start');await step('pass');await deliberate('peek');await step('secret');const secret=await shell.locator('.extra-card-title').first().innerText();await act('go');await step('countdown');await concealed(secret);await capture(scene,'countdown');
   }else if(route==='who'){
    await step('setup');await act('start');await step('question');await capture(scene,'question');
   }else if(route==='truths'){
    await step('setup');await act('start');await step('handoff');await deliberate('private-ready');await step('choose');await act('lie','2');await step('tell');await concealed();await capture(scene,'tell');
   }else if(route==='twenty'){
    await step('setup');await act('start');await step('handoff');await deliberate('private-ready');await step('host-secret');const secret=await shell.locator('[data-extra-secret]').innerText();await act('ready');await step('questions');await concealed(secret);await act('answer-yes','0');await act('answer-no','1');await act('answer-irrelevant','2');await page.getByText('Вопросы: 3 / 20',{exact:true}).waitFor();await capture(scene,'questions');
   }else if(route==='assoc'){
    await step('setup');await act('seed-mode','own');await shell.locator('[data-extra-field=seed]').fill('Лес');await act('start');await step('ready');await act('ready');await step('writing');await shell.locator('[data-extra-field=word]').fill('Ёлка');await act('add','1');await step('ready');await act('ready');await step('writing');await capture(scene,'writing');
   }else if(route==='choice'){
    await step('setup');await act('category','fantasy');await act('start');await step('play');await capture(scene,'play');
   }
  }finally{await context.close();}
 }
 assert.equal(records.length,14);
 const runtime=[];let runtimeBytes=0;
 async function walk(dir,base='dist'){for(const ent of await fs.readdir(dir,{withFileTypes:true})){const rel=base+'/'+ent.name,file=path.join(dir,ent.name);if(ent.isDirectory())await walk(file,rel);else if(ent.isFile()){const bytes=await fs.readFile(file);runtimeBytes+=bytes.length;runtime.push([rel,createHash('sha256').update(bytes).digest('hex')]);}}}
 await walk(dist);runtime.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 const runtimeManifest={files:runtime.length,bytes:runtimeBytes,sha256:createHash('sha256').update(runtime.map(([rel,hash])=>hash+'  '+rel+'\n').join('')).digest('hex'),format:'Sorted relative dist/ paths, lowercase SHA-256, two spaces, path, LF'};
 const manifest={source,tree,appVersion,versionCode:Number(code),webGeneration:Number(version),season:season[1],viewportCss:viewport,deviceScaleFactor:2,runtimeManifest,data:'Fresh profiles, generic player labels, seeded sample draw order; offline built-in cards, zero external requests; reduced-motion capture; private roles, hidden answers and personal votes not displayed. Reconstructed candidate, not the lost original tree.',images:records};await fs.writeFile(path.join(output,'capture.json'),JSON.stringify(manifest,null,2)+'\n');
}finally{await browser?.close();server.closeAllConnections();server.close();}
