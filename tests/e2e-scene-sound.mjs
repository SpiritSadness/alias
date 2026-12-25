import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startDistServer,findChromeExecutable} from './e2e-smoke.mjs';
import {fileURLToPath} from 'node:url';
const {server,url}=await startDistServer(process.env.SCENE_TEST_DIR || fileURLToPath(new URL('../dist',import.meta.url)));
const baseline=process.env.SCENE_BASELINE==='1';
const browser=await chromium.launch({executablePath:findChromeExecutable(),chromiumSandbox:true});
try {
const c=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,deviceScaleFactor:3,serviceWorkers:'block'});
await c.addInitScript(()=>{
  localStorage.setItem('unify-offline-choice-v1','1');
  localStorage.setItem('unify-company-v1',JSON.stringify(['Ника','Макс','Аня','Лев','Саша','Коля'].map((name,slot)=>({name,slot,id:'seat-'+slot}))));
  localStorage.setItem('unify-company-prompted-v1','1');
  localStorage.setItem('unify-app-settings-v1',JSON.stringify({ambientEnabled:false,calmMotion:false,buttonVolume:0,effectsVolume:60,masterVolume:80}));
  window.__notes=[];window.__hits=[];
  const edges=new WeakMap(),connect=AudioNode.prototype.connect,start=OscillatorNode.prototype.start;
  AudioNode.prototype.connect=function(node,...args){if(node instanceof AudioNode)edges.set(this,node);return connect.call(this,node,...args);};
  OscillatorNode.prototype.start=function(...args){
    const channel=edges.get(edges.get(this)),master=edges.get(channel);window.__masterParam=master?.gain;
    window.__notes.push({bus:channel?.gain?.value,master:master?.gain?.value,state:this.context.state,at:this.context.currentTime});
    return start.apply(this,args);
  };
});
await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==new URL(url).origin)return r.abort();
  if(!['/src/ui/ambient-canvas.js','/src/ui/unify-scene.js'].includes(u.pathname))return r.continue();
  const response=await r.fetch();let body=await response.text();
  if(u.pathname.endsWith('ambient-canvas.js')){
    const oldRoom="hitFrame = { alias: false, zoom: 1 };", cameraRoom="hitFrame = cinematicKind ? null : { alias: false, zoom: 1 };";
    const oldAlias="hitFrame = { alias: true, zoom: cam.zoom };", cameraAlias="hitFrame = aliasFlight ? null : { alias: true, zoom: cam.zoom };";
    const routeRoom="hitFrame = sceneRoute ? null : { alias: false, zoom: 1 };",routeAlias="hitFrame = sceneRoute?null:{ alias: true, zoom: cam.zoom };";
    const room=body.includes(routeRoom)?routeRoom:body.includes(cameraRoom)?cameraRoom:oldRoom, alias=body.includes(routeAlias)?routeAlias:body.includes(cameraAlias)?cameraAlias:oldAlias;
    assert.ok(body.includes(room)&&body.includes(alias)&&body.includes('return id;'),'Scene hit instrumentation must match the runtime');
    body=body.replace(room,room+" window.__frame=hitFrame?{vW,vH,z:1,alias:false,rect:canvas.getBoundingClientRect().toJSON()}:null;")
    .replace(alias,alias+" window.__frame=hitFrame?{vW,vH,z:cam.zoom,alias:true,rect:canvas.getBoundingClientRect().toJSON()}:null; if(hitFrame)window.__alias=structuredClone(hitZones);")
    .replace('return id;','window.__hits.push(id);return id;');
  } else body=body.replace("const hitboxes = [];","const hitboxes = [];window.__zones=hitboxes;").replace('return hb.id;','window.__hits.push(hb.id);return hb.id;');
  await r.fulfill({response,body});
});
const p=await c.newPage(),errors=[];p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(String(e)));
const tap=async a=>{await p.locator('[data-action="'+a+'"]:visible').first().tap();await p.waitForFunction(()=>!document.body.classList.contains('scene-switching')&&!document.querySelector('#app').inert);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
const reset=()=>p.evaluate(()=>{window.__notes=[];window.__hits=[];});
const observed=()=>p.evaluate(()=>({notes:window.__notes,hits:window.__hits}));
const positions=()=>p.evaluate(()=>{
  const f=window.__frame;if(!f)return {};
  const zones=f.alias?Object.entries(window.__alias||{}).map(([id,z])=>({id,...z})):window.__zones||[];
  const result={};
  for(const z of zones)for(const part of z.parts||[z])for(const fraction of [.5,.25,.75]){
    if(!(part.w>0 && part.h>0))continue;
    const x=f.rect.left+(f.vW/2+(part.x+part.w*fraction-f.vW/2)*f.z)/f.vW*f.rect.width;
    const y=f.rect.top+(f.vH/2+(part.y+part.h*.5-f.vH/2)*f.z)/f.vH*f.rect.height;
    const el=document.elementFromPoint(x,y);
    if(!el||(!(el.closest('#app')||el===document.body||el===document.documentElement))||el.closest('button,a,input,select,dialog,summary,details,.sd-panel,.wood-sign,.unify-hub-panel,.tod-setup-panel,.tod-prompt-card,.tod-choice-spotlight,.unify-hero,.unify-mini-btn'))continue;
    (result[z.id]||=[]).push({x,y});
  }
  return result;
});
const check=async(id,audible=true)=>{
  for(const pos of (await positions())[id]||[]){
    await reset();await p.touchscreen.tap(pos.x,pos.y);await p.waitForTimeout(140);
    const v=await observed();if(v.hits[0]!==id)continue;
    assert.deepEqual(v.hits,[id],id+' one hit');
    if(audible){
      assert.ok(v.notes.length>=2,id+' audio graph');
      if(!baseline){const expectCount={cat:2,snowman:2,cabin:3,owl:3,tree:3,gifts:5,clock:3,window:3,hearth:2,sky:3,water:3,radio:3,campfire:2};assert.equal(v.notes.length,expectCount[id]??2,id+' exactly one cue');}
      const gain=v.notes[0].bus;
      if(baseline)console.log('BEFORE',id,gain,v.notes.length);
      else assert.ok(v.notes.every(n=>Math.abs(n.bus-.36)<.005&&n.master>1.5&&n.state==='running'),id+' effects channel: '+JSON.stringify(v.notes));
    }else assert.equal(v.notes.length,0,id+' muted regardless of button setting');
    return true;
  }
  return false;
};
await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.startup==='ready');
await tap('open-alias');
assert.ok(await check('cat')); // first real scene hit after cold launch
for(const id of ['cabin','tree','snowman','owl'])assert.ok(await check(id),'reachable '+id);
assert.ok(await check('cat'),'repeat cat');
await tap('back-unify');await tap('open-tod');await tap('tod-start-table');await tap('tod-skip-spin');
for(const id of ['window','tree','gifts','clock','hearth','cat','player-0','player-1','player-2'])assert.ok(await check(id),'reachable '+id);
await tap('tod-back-setup');await tap('back-unify');await tap('open-never');
for(const id of ['sky','water','radio','campfire'])assert.ok(await check(id),'reachable '+id);
await tap('never-start');for(const id of ['player-0','player-1','player-2'])assert.ok(await check(id),'reachable '+id);
if(!baseline){
  await tap('toggle-sound');await p.waitForFunction(()=>window.__masterParam?.value===0);assert.ok(await check('player-0',false));
  await tap('toggle-sound');await p.waitForFunction(()=>Math.abs(window.__masterParam?.value-2.4*.8**2)<.005);assert.ok(await check('player-0'));
  await tap('never-back-setup');await tap('back-unify');
  const configure=async (master,effects)=>{
    await tap('open-unify-settings');await p.locator('[data-section=audio]').tap();
    const d=p.locator('#unify-settings-dialog');
    for(const [k,v] of [['masterVolume',master],['effectsVolume',effects],['buttonVolume','65']])await d.locator('[data-volume='+k+']').fill(v);
    await d.locator('[data-action=close-dialog]').tap();await tap('open-alias');
  };
  await configure('80','0');assert.ok(await check('cat',false));assert.ok(await check('tree',false));await tap('back-unify');
  await configure('0','60');assert.ok(await check('cat',false));await tap('back-unify');
  await configure('80','60');assert.ok(await check('cat')); await p.setViewportSize({width:873,height:393});await p.waitForTimeout(500);assert.ok(await check('cat'),'landscape cat');
}
assert.deepEqual(errors,[]);await c.close();console.log(baseline?'BASELINE VERIFIED':'PASS actual scene taps, mixer, cold startup, transitions, repeat, mute and restore, resize');
}finally{await browser.close();server.closeAllConnections();server.close();}
