import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {findChromeExecutable,startDistServer} from './e2e-smoke.mjs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';import {createHash} from 'node:crypto';
const scenes=['cabin','cafe','campfire','veranda','winterVillage'];
const root=resolve(process.env.E2E_WEB_ROOT||'dist'),evidence=process.env.E2E_ARTIFACTS;
if(evidence)await mkdir(evidence,{recursive:true});
const {url,server}=await startDistServer(root);const origin=new URL(url).origin;
let browser;const rows=[];
try{
 browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 for(const [w,h]of [[393,873],[320,568],[700,350]])for(const id of scenes){
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'}),outside=[],errors=[];
  try{
   await c.route('**/*',r=>{if(new URL(r.request().url()).origin!==origin){outside.push(r.request().url());return r.abort()}return r.continue()});
   await c.addInitScript(id=>{localStorage.setItem('unify-hub-scene-v1',JSON.stringify({scene:id,opens:0,day:null}));localStorage.setItem('unify-offline-choice-v1','1');localStorage.setItem('unify-company-v1',JSON.stringify([{id:'qa-a',name:'',slot:0},{id:'qa-b',name:'',slot:1},{id:'qa-c',name:'',slot:2}]));localStorage.setItem('unify-company-prompted-v1','1')},id);
   const p=await c.newPage();p.on('pageerror',err=>errors.push(String(err)));const target='assets/hub-winter/'+id+'.webp',response=p.waitForResponse(r=>r.url().endsWith(target),{timeout:8000});
   await p.goto(url);const res=await response;assert.equal(res.status(),200);
   const body=createHash('sha256').update(await res.body()).digest('hex'),expected=createHash('sha256').update(await readFile(join(root,target))).digest('hex');assert.equal(body,expected);
   await p.waitForFunction(()=>document.querySelector('#hub-backdrop')?.dataset.artReady==='decoded'&&document.querySelectorAll('.unify-launch-card').length>=12);await p.evaluate(()=>document.fonts.ready);
   await p.waitForTimeout(100);
   const state=await p.evaluate(()=>{const l=document.querySelector('#hub-backdrop'),img=l.querySelector('img'),bounds=img.getBoundingClientRect();return {scene:l.dataset.scene,path:new URL(img.src).pathname,width:img.naturalWidth,height:img.naturalHeight,viewport:[innerWidth,innerHeight],layout:[document.body.scrollWidth,document.documentElement.scrollWidth,bounds.width,bounds.height],position:getComputedStyle(img).objectPosition,fit:getComputedStyle(img).objectFit,cards:document.querySelectorAll('.unify-launch-card').length,visible:!l.hidden&&!img.hidden}});
   assert.deepEqual([state.scene,state.fit,state.position,state.width,state.height,state.visible],[id,'cover',w>h?'50% 27%':'50% 12%',360,760,true]);assert.ok(state.layout[0]<=w+1&&state.layout[1]<=w+1);assert.deepEqual(state.viewport,[w,h]);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
   if(evidence)await p.screenshot({path:join(evidence,w+'-'+id+'.png')});
   rows.push({...state,sha256:body,errors:0,external:0});console.log('PASS',id,w,h,state.cards);
  }finally{await c.close();}
 }
 if(evidence)await writeFile(join(evidence,'web-report.json'),JSON.stringify(rows,null,2));
}finally{await browser?.close();server.closeAllConnections();server.close()}
