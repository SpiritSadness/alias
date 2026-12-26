import {EXTRA_META,extraMeta} from '../games/extra/meta.js?v=97';
import {WINTER_EDITION} from '../services/season.js?v=97';
import {paintSnowField} from './snow-field.js?v=97';

// A separate painter for the eight new places. The accepted four world
// painters are not changed. Every plate has the same 180x380 logical grid.
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const W=360,H=760;
// The accepted Alias route uses a 1750ms scenic world clock, with a
// stationary horizon, a source weight that recedes from .10 to .43, and
// grouped geometry that resolves before the controls arrive. The eight new
// routes use that same family: no black curtain, no universal intermediate
// picture and no full-frame pan or zoom. Only destination landmarks move.
export const EXTRA_ROUTE_DURATION=1750;
const phase=(a,b,q)=>smooth((q-a)/(b-a));
const PLANES=['base','far','mid','near'];
const intervals=[[0,1],[.12,.65],[.23,.82],[.33,.93]];
export function extraRouteFrame(progress,returning=false,profile=null){
  const p=clamp(progress,0,1),q=returning?1-p:p;
  const ranges=profile?.motion?.map(m=>m.range)||intervals,hubRange=profile?.hubRange||[.10,.43];
  const [hubStart,hubEnd]=hubRange;
  // While the actual source is receding, expose only this destination's
  // broad sky/floor palette. Recognizable source and destination structures
  // must not overlap. The source has <4% weight before the scenery emerges.
  const threshold=hubEnd-(hubEnd-hubStart)*.115;
  const schedules=ranges.map(([a,b],i)=>{if(i===0)return [0,1];const start=Math.max(a,threshold);return [start,Math.min(.94,Math.max(b,start+.28))];});
  return {q,hub:1-phase(hubStart,hubEnd,q),base:phase(threshold,hubEnd+.095,q),
    arrival:PLANES.map((_,i)=>i===0?1:phase(schedules[i][0]+.045,schedules[i][1],q)),
    // Opacity resolves early on each plane: already opaque lamps, houses or
    // curtains then continue their slower individual travel, so this is not
    // merely a scene crossfade. Each world supplies its own choreography.
    opacity:PLANES.map((_,i)=>i===0?1:phase(schedules[i][0],Math.min(schedules[i][1],schedules[i][0]+.12),q)),
    // Art becomes pixel-exact before the last frames and DOM handoff.
    exact:q>=.96,weather:phase(.82,.96,q),outdoorSnow:phase(threshold-.055,threshold+.06,q)};
}
const validRange=(r,min,max)=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)&&r[0]>=min&&r[1]<=max&&r[1]-r[0]>=.08;
function validateRoute(id,spec){
  const record=spec?.[id],raw=record?.layers,hubRange=record?.hubRange||[.10,.43],palette=record?.palette;
  if(!Array.isArray(raw)||raw.length!==PLANES.length||!validRange(hubRange,.05,.5)||!Array.isArray(palette)||palette.length<2||palette.length>16||palette[0]?.[0]!==0||palette.at(-1)?.[0]!==1||!palette.every((stop,i)=>Array.isArray(stop)&&stop.length===2&&Number.isFinite(stop[0])&&stop[0]>=0&&stop[0]<=1&&(!i||stop[0]>palette[i-1][0])&&typeof stop[1]==='string'&&/^#[0-9a-f]{6}$/i.test(stop[1])))return null;
  const motion=[];
  for(let i=0;i<raw.length;i++){
    const {name,dx,dy,scale=1,pivot=[90,190],range=intervals[i]}=raw[i]||{};
    if(name!==PLANES[i]||!Array.isArray(pivot)||pivot.length!==2||![dx,dy,scale,...pivot].every(Number.isFinite)||Math.abs(dx)>24||Math.abs(dy)>18||scale<.88||scale>1.12||pivot[0]<0||pivot[0]>180||pivot[1]<0||pivot[1]>380||(i===0&&(dx!==0||dy!==0||scale!==1))||(i>0&&!validRange(range,.05,.94)))return null;
    motion.push({name,dx,dy,scale,pivot,range});
  }
  return {motion,hubRange,palette};
}
// Planes are coherent alpha groups, not per-object alpha. There is only one
// full opaque base. All landmark shapes converge to unmodified native pixels.
function drawRoutePlane(g,image,motion,arrival,opacity){
  const remain=1-arrival,scale=1+(motion.scale-1)*remain;
  const [px,py]=motion.pivot.map(n=>n*2);
  const x=Math.round(motion.dx*2*remain+px*(1-scale));
  const y=Math.round(motion.dy*2*remain+py*(1-scale));
  const w=Math.round(W*scale),h=Math.round(H*scale);
  g.globalAlpha=opacity;g.drawImage(image,x,y,w,h);g.globalAlpha=1;
}
function imageJob(win,url){
  const image=new win.Image();const record={image,ready:false,failed:false};image.alt='';image.draggable=false;image.hidden=true;image.src=url;
  record.promise=image.decode().then(()=>{record.ready=Boolean(image.naturalWidth);record.failed=!record.ready;return record.ready;},()=>{record.failed=true;return false;});
  return record;
}
function pixel(g,color,x,y,w=1,h=1,alpha=1){g.globalAlpha=clamp(alpha,0,1);g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h);}
export function paintExtraDetails(g,anchors,t){
  g.clearRect(0,0,180,380);
  anchors.forEach(([x,y,kind],i)=>{
    const p=(t*.21+i*.37)%1,a=.5+.5*Math.sin(t*1.6+i*2);
    if(kind==='steam'){
      for(let j=0;j<2;j++){
        const q=(p+j*.5)%1;pixel(g,'#e4d7b6',x+Math.round(Math.sin(q*5+i)*2),y-Math.floor(q*11),1,2,.52*Math.sin(Math.PI*q));
      }
    }else if(kind==='ember'){
      for(let j=0;j<3;j++){
        const q=(p+j/3)%1;pixel(g,j%2?'#e7a168':'#ffe6a1',x+Math.round(Math.sin(q*5+i+j)*4),y-Math.floor(q*19),1,1,.62*Math.sin(Math.PI*q));
      }
    }else if(kind==='water')pixel(g,'#c6c7ad',x+Math.floor(p*8),y,3+Math.floor(a*2),1,.23+.24*a);
    else if(kind==='star')pixel(g,'#fff0c8',x,y,1,1,.16+.55*a);
    else pixel(g,'#ffe7a2',x,y,2,2,.09+.23*a);
  });
  g.globalAlpha=1;
}
export function createExtraWorld({doc=document,hubLayer}){
  const win=doc.defaultView,root=doc.documentElement,media=win.matchMedia('(prefers-reduced-motion: reduce)');
  const layer=doc.createElement('div'),ambient=doc.createElement('canvas'),route=doc.createElement('canvas');
  let image=doc.createElement('img');
  layer.id='extra-backdrop';layer.dataset.edition=WINTER_EDITION?'winter':'classic';layer.hidden=true;layer.setAttribute('aria-hidden','true');image.alt='';image.draggable=false;image.hidden=true;
  ambient.width=180;ambient.height=380;ambient.hidden=true;ambient.setAttribute('aria-hidden','true');layer.append(image,ambient);
  route.id='extra-route-canvas';route.width=W;route.height=H;route.hidden=true;route.setAttribute('aria-hidden','true');
  hubLayer.after(layer,route);
  const context=ambient.getContext('2d'),g=route.getContext('2d',{alpha:false});
  if(g)g.imageSmoothingEnabled=false;
  const jobs=new Map(EXTRA_META.map(meta=>[meta.id,imageJob(win,meta.scene)]));
  // Preload only the scene's actual route planes when requested. A failed
  // optional journey must not expose stale art or prevent the decoded game.
  const routeJobs=new Map();
  const routeDefinitions=fetch('./assets/extra/routes/route-layers.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():{}).then(value=>value,()=>({}));
  function paletteFor(colors){
    // Use the art author's original sky/floor gradient, not horizontal
    // averages of the finished picture (which smear window sills into bands).
    const palette=doc.createElement('canvas');palette.width=1;palette.height=H;
    const painter=palette.getContext('2d',{alpha:false}),gradient=painter.createLinearGradient(0,0,0,H);
    for(const [offset,color] of colors)gradient.addColorStop(offset,color);
    painter.fillStyle=gradient;painter.fillRect(0,0,1,H);return palette;
  }
  function prepareRoute(id){
    let entry=routeJobs.get(id);
    if(entry&&!entry.failed){routeJobs.delete(id);routeJobs.set(id,entry);return entry;}
    const parts=PLANES.map(name=>imageJob(win,`./assets/extra/routes/${id}-${name}.svg`));
    entry={parts,ready:false,failed:false,profile:null};routeJobs.set(id,entry);
    entry.promise=Promise.all([routeDefinitions,...parts.map(j=>j.promise)]).then(([spec,...ok])=>{
      entry.profile=validateRoute(id,spec);entry.ready=Boolean(entry.profile&&ok.every(Boolean));if(entry.ready)entry.palette=paletteFor(entry.profile.palette);entry.failed=!entry.ready;return entry.ready;
    },()=>{entry.failed=true;return false;});
    // At most the current and two recently visited sets remain strongly held;
    // their 360×760 layers are decoded locally, never fetched from a service.
    while(routeJobs.size>3){const key=[...routeJobs.keys()].find(k=>k!==id&&k!==current);if(!key)break;routeJobs.delete(key);}
    return entry;
  }
  let anchors={},snowZones={};fetch('./assets/extra/scene-anchors.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():{}).then(value=>{
    for(const {id} of EXTRA_META)anchors[id]=(Array.isArray(value[id])?value[id]:[]).filter(a=>Array.isArray(a)&&a.length===3&&Number.isFinite(a[0])&&Number.isFinite(a[1])&&a[0]>=0&&a[0]<180&&a[1]>=0&&a[1]<380&&['light','star','steam','ember','water'].includes(a[2])).slice(0,8);
    sync();
  }).catch(()=>{});
  if(WINTER_EDITION)fetch('./assets/extra/scene-snow-zones.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():{}).then(value=>{
    for(const id of EXTRA_META.map(meta=>meta.id))snowZones[id]=(Array.isArray(value[id])?value[id]:[]).filter(a=>Array.isArray(a)&&a.length===5&&a.every(Number.isFinite)&&a[0]>=0&&a[1]>=0&&a[2]>0&&a[3]>0&&a[0]+a[2]<=180&&a[1]+a[3]<=380&&Number.isInteger(a[4])&&a[4]>0&&a[4]<=40).slice(0,8);
    sync();
  }).catch(()=>{});
  const weather=doc.createElement('canvas');weather.width=180;weather.height=380;const weatherContext=weather.getContext('2d');
  let current=null,timer=null,elapsed=0,last=0,raf=null,trip=null;
  function allowed(){return current&&!layer.hidden&&!image.hidden&&!doc.hidden&&!media.matches&&root.dataset.calmMotion!=='true'&&root.dataset.startup==='ready'&&!trip;}
  function stopDetails(){if(timer!==null)win.clearTimeout(timer);timer=null;ambient.hidden=true;}
  function tick(){timer=null;if(!allowed()){stopDetails();return;}const now=win.performance.now();elapsed+=clamp((now-last)/1000,0,.2);last=now;
    if(context){paintExtraDetails(context,anchors[current]||[],elapsed);if(WINTER_EDITION)paintSnowField(context,elapsed,snowZones[current]||[],{seed:9});}
    timer=win.setTimeout(tick,WINTER_EDITION&&snowZones[current]?.length?34:84);
  }
  function sync(){if(!allowed()){stopDetails();return;}if(timer!==null)return;ambient.hidden=false;last=win.performance.now();tick();}
  const observer=new win.MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:['data-startup','data-calm-motion']});
  doc.addEventListener('visibilitychange',sync);media.addEventListener('change',sync);
  function show(id){
    const meta=extraMeta(id),job=jobs.get(id);
    if(!meta||!job){current=null;layer.hidden=true;stopDetails();return true;}
    // Do not assign a new src to the displayed img: Chromium can retain
    // its previous decoded texture for a paint. Mount the actual already
    // decoded node, which also supplies the last transition canvas frame.
    current=id;layer.dataset.scene=id;layer.style.background=`linear-gradient(${meta.wood},#1c2028)`;
    if(!job.ready){
      // Solid, game-themed fallback, never the previous world's texture.
      // Keep the game interactive. A late successful decode may replace the
      // fallback only while this very scene and request are still current.
      image.hidden=true;layer.hidden=false;layer.dataset.artReady='fallback';stopDetails();
      if(!job.failed&&!job.fallbackWatch){job.fallbackWatch=true;void job.promise.then(ok=>{
        if(ok&&current===id&&jobs.get(id)===job&&!layer.hidden&&layer.dataset.artReady==='fallback')show(id);
      });}
      return false;
    }
    if(image!==job.image){const next=job.image;image.replaceWith(next);image=next;}
    image.hidden=false;layer.hidden=false;layer.dataset.artReady='decoded';sync();return true;
  }
  function ready(id,{withJourney=false,timeout=2400}={}){
    const meta=extraMeta(id);if(!meta)return Promise.resolve(false);
    let target=jobs.get(id);
    if(target?.failed){target=imageJob(win,meta.scene);jobs.set(id,target);}
    const wants=withJourney?Promise.all([target.promise,prepareRoute(id).promise]):target.promise;
    let timer;return Promise.race([wants,new Promise(resolve=>{timer=win.setTimeout(()=>resolve(false),timeout);})])
      .then(()=>{win.clearTimeout(timer);return Boolean(target.ready);},()=>{win.clearTimeout(timer);return false;});
  }
  function capture(source){
    const canvas=doc.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d',{alpha:false});ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#19282b';ctx.fillRect(0,0,W,H);
    const picture=source?.querySelector('img');if(picture?.naturalWidth&&!picture.hidden)ctx.drawImage(picture,0,0,W,H);
    for(const overlay of source?.querySelectorAll('canvas:not([hidden])')||[])ctx.drawImage(overlay,0,0,W,H);
    return canvas;
  }
  function targetPicture(id){
    if(id){const job=jobs.get(id);return job?.ready?job.image:null;}
    const picture=hubLayer.querySelector('img');return picture?.naturalWidth&&!picture.hidden?picture:null;
  }
  function stopRoute(){if(raf!==null)win.cancelAnimationFrame(raf);raf=null;trip=null;route.hidden=true;sync();}
  function travel({fromId,toId,returning=false,duration=EXTRA_ROUTE_DURATION,onProgress,onDone}){
    const id=toId||fromId,planes=routeJobs.get(id),destination=targetPicture(id);
    if(!g||!planes?.ready||(!fromId&&hubLayer.querySelector('img')?.hidden)||(fromId&&(current!==fromId||image!==jobs.get(fromId)?.image||image.hidden))||!destination||!targetPicture(null))return false;
    // Snapshot the actually chosen winter hub, never the retired procedural
    // room. These source and exact destination pixels are shared forward and
    // backward. The stationary composition is cropped exactly like the DOM.
    const hub=capture(hubLayer),actualStart=returning?capture(layer):hub;
    stopDetails();
    const start=win.performance.now(),t0=elapsed;trip={hub,destination,planes};route.hidden=false;
    function draw(now){
      if(!trip)return;const p=clamp((now-start)/duration,0,1),frame=extraRouteFrame(p,returning,planes.profile);
      g.globalAlpha=1;
      if(p===0)g.drawImage(actualStart,0,0,W,H);
      else if(frame.hub>=1)g.drawImage(hub,0,0,W,H);
      else{
        if(frame.exact)g.drawImage(destination,0,0,W,H);
        else{
          if(frame.base<1){g.imageSmoothingEnabled=true;g.drawImage(planes.palette,0,0,W,H);g.imageSmoothingEnabled=false;}
          if(frame.base>0){g.globalAlpha=frame.base;g.drawImage(planes.parts[0].image,0,0,W,H);g.globalAlpha=1;}
          for(let i=1;i<planes.parts.length;i++)if(frame.opacity[i]>0)drawRoutePlane(g,planes.parts[i].image,planes.profile.motion[i],frame.arrival[i],frame.opacity[i]);
        }
        // Snow belongs to the actual winter scene (outside, or in windows
        // only). Animate it once those window planes reach their geometry.
        if(weatherContext){
          const outdoor=['five','who','assoc','choice'].includes(id),snowAlpha=outdoor?frame.outdoorSnow:frame.weather;
          if(WINTER_EDITION&&snowAlpha>0){weatherContext.clearRect(0,0,180,380);paintSnowField(weatherContext,t0+p*duration/1000,snowZones[id]||[],{seed:9});g.globalAlpha=snowAlpha;g.drawImage(weather,0,0,W,H);g.globalAlpha=1;}
          if(frame.weather>0){paintExtraDetails(weatherContext,anchors[id]||[],t0+p*duration/1000);g.globalAlpha=frame.weather;g.drawImage(weather,0,0,W,H);g.globalAlpha=1;}
        }
        if(frame.hub>0){g.globalAlpha=frame.hub;g.drawImage(hub,0,0,W,H);g.globalAlpha=1;}
      }
      onProgress?.(p);
      if(p>=1){elapsed=t0+duration/1000;raf=null;onDone?.();return;}raf=win.requestAnimationFrame(draw);
    }
    draw(start);return true;
  }

  return {show,hide:()=>show(null),sync,travel,stopRoute,ready,isReady:(id,withJourney=false)=>Boolean(jobs.get(id)?.ready&&(!withJourney||prepareRoute(id).ready)),layer,route};
}
