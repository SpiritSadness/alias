// Living pixel details in the original paintings' 180 × 380 design coordinates.
// No artwork is scaled independently, replaced or moved.
import {WINTER_EDITION} from '../services/season.js?v=97';
import {paintSnowField} from './snow-field.js?v=97';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const cycle = (t, speed, offset = 0) => (t * speed + offset) % 1;
const pulse = (t, phase = 0) => (Math.sin(t * 1.35 + phase) + 1) / 2;
const fade = p => Math.sin(Math.PI * p);
function pixel(ctx, color, x, y, w = 1, h = 1, a = 1) {
  ctx.globalAlpha = clamp(a, 0, 1);
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
function ripples(ctx, t, spans, tint) {
  spans.forEach(([x, y, w], i) => {
    const p = cycle(t, .105 + i * .013, i * .31);
    const len = 2 + Math.floor(3 * fade(p));
    pixel(ctx, tint, x + Math.floor((w - len) * p), y, len, 1, .18 + .28 * fade(p));
  });
}
function steam(ctx, t, x, y) {
  // The cup is on the plate; vapour starts at the rim and rises independently.
  for (let i=0;i<2;i++) {
    const p=cycle(t,.38,i*.49);
    pixel(ctx,'#c7bac0',x+Math.round(Math.sin(p*5+i)*1.5),y-1-Math.floor(p*9),1,2,.56*fade(p));
  }
}
function warm(ctx,t,rects) {
  rects.forEach(([x,y,w,h],i) =>
    pixel(ctx,'#fff0ad',x,y,w,h,.10+.22*pulse(t,i*.96)));
}
// All rain falls along one wind vector. The slope of the two-pixel-wide
// pixel-art streak agrees with this trajectory (one horizontal pixel per
// four vertical pixels), rather than moving almost vertically while tilted.
const rainWind=.25, rainTop=-8;
export const cafeRainCount=24;
export function cafeRainParticle(t,i) {
  const near=i%3===0, length=near?6:4;
  const ground=near?154+(i*11)%8:146+(i*11)%5;
  const speed=near?50+(i*5)%9:42+(i*7)%8;
  const span=ground-rainTop;
  const travel=t*speed+i*.61803398875*span;
  const lap=Math.floor(travel/span), distance=travel%span;
  // The domain extends past the right edge to replenish rain moving left.
  // The tiny lane offset changes only between falls, while above the screen.
  const jitter=(((i*97+lap*53)%11)-5)*.5;
  const xStart=(i+.5)*230/cafeRainCount-4+jitter;
  return {x:xStart-distance*rainWind,y:rainTop+distance,lap,speed,ground,length,
    opacity:near?.46:.34};
}
function cafeRain(ctx,t) {
  for(let i=0;i<cafeRainCount;i++){
    const drop=cafeRainParticle(t,i), x=Math.round(drop.x), y=Math.floor(drop.y);
    // A distant four-pixel streak needs no extra horizontal pixel; the
    // longer near streak steps left once after four rows, matching the
    // wind at native resolution. Clip at
    // the frame and the wet pavement, like a drop actually hitting the
    // ground. No visible respawn, alpha pulsing, or lateral teleport.
    const segment=(color,xx,yy,h,a)=>{
      const top=Math.max(0,yy), bottom=Math.min(drop.ground,yy+h);
      if(xx>=0&&xx<180&&bottom>top)pixel(ctx,color,xx,top,1,bottom-top,a);
    };
    segment('#adbbcc',x,y,4,drop.opacity);
    if(drop.length>4)segment('#a6b6c8',x-1,y+4,drop.length-4,drop.opacity*.7);
  }
}
const scenes = {
  cabin(ctx,t,winter) {
    if(!winter)ripples(ctx,t,[[16,107,21],[49,110,23],[79,107,19]],'#b7d1cd');
    warm(ctx,t,[[150,56,10,1],[153,58,5,2]]);
    steam(ctx,t,36,132);
  },
  cafe(ctx,t,winter) {
    if(!winter)cafeRain(ctx,t);
    warm(ctx,t,[[36,96,3,3]]);
    if(!winter)ripples(ctx,t,[[115,154,12],[137,160,20],[151,169,18]],'#c8a9a0');
  },
  campfire(ctx,t,winter) {
    if(!winter)ripples(ctx,t,[[35,117,25],[74,123,24],[120,120,18]],'#bcc4c4');
    warm(ctx,t,[[109,144,3,6],[106,150,6,2]]);
    for(let i=0;i<4;i++){
      const p=cycle(t,.28+i*.025,i*.237);
      pixel(ctx,i%2?'#e98b59':'#ffe19a',109+Math.round(Math.sin(p*4+i)*4),
        143-Math.floor(p*28),1,1,.62*fade(p));
    }
  },
  veranda(ctx,t,winter) {
    const bulbs=[22,44,145,160].map(x=>[x,59+Math.round(10*Math.sin(Math.PI*(x-12)/157)),1,2]);
    warm(ctx,t,bulbs);
    if(!winter)ripples(ctx,t,[[66,122,16],[91,123,17]],'#dab9a2');
    steam(ctx,t,107,137);
  },
  winterVillage(ctx,t,winter) {
    // Classic village flakes are replaced by the seasonal full field.
    if(!winter)for(let i=0;i<9;i++){
      const p=cycle(t,.11+i%3*.013,i*.147);
      const x=(i%2?124:24)+((i*11)%25)+Math.round(Math.sin(p*5+i)*2);
      pixel(ctx,i%3?'#dce4f1':'#fff4d5',x,76+Math.floor(p*29),1,1,.57*fade(p));
    }
    warm(ctx,t,[[70,129,2,4],[73,129,1,4],[78,129,2,4],[81,129,1,4],
      [86,129,2,4],[89,129,1,4],[123,139,2,4],[126,139,1,4],[105,127,3,3]]);
  }
};
export function drawHubAmbient(ctx, scene, seconds,{winter=WINTER_EDITION}={}) {
  ctx.clearRect(0,0,180,380);
  scenes[scene]?.(ctx,seconds,winter);
  if(winter){const zones={cabin:[[14,57,87,54,10]],cafe:[[0,0,180,158,24]],campfire:[[0,0,180,162,20]],veranda:[[20,68,135,58,13]],winterVillage:[[0,0,180,163,25]]};const mask=scene==='cabin'?(x,y)=>!(x>=44&&x<47)&&!(x>=74&&x<77)&&!(y>=81&&y<83):null;paintSnowField(ctx,seconds,zones[scene]||[],{seed:7,mask});}
  ctx.globalAlpha=1;
}
export function createHubAmbient(layer) {
  const img=layer?.querySelector('img');
  if(!img) return;
  const doc=layer.ownerDocument, win=doc.defaultView, root=doc.documentElement;
  const media=win.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=doc.createElement('canvas');
  canvas.className='hub-ambient';
  canvas.width=180;canvas.height=380;canvas.hidden=true;
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',pointerEvents:'none'});
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  layer.append(canvas);
  let timer=null,frameScheduled=false,elapsed=0,last=0;
  const allowed=()=>root.dataset.startup==='ready' && !layer.hidden &&
    layer.dataset.artReady==='decoded' && !img.hidden && !!scenes[layer.dataset.scene] &&
    !doc.hidden && !media.matches && root.dataset.calmMotion!=='true';
  function stop(){
    if(timer!==null){
      if(frameScheduled)win.cancelAnimationFrame(timer);
      else win.clearTimeout(timer);
    }
    timer=null;canvas.hidden=true;
  }
  function schedule(){
    frameScheduled=WINTER_EDITION||layer.dataset.scene==='cafe';
    timer=frameScheduled?win.requestAnimationFrame(()=>tick()):win.setTimeout(()=>tick(),84);
  }
  function tick(force=false){
    timer=null;
    if(!allowed()){stop();return;}
    const now=win.performance.now();
    // Match the rain to display refresh (about 60Hz on a 60Hz screen;
    // skip excess frames on fast displays). A logical pixel moves about
    // one step per frame instead of making a two/three-pixel jump at 25Hz.
    // Other paintings retain their original 84ms timer.
    if(!force&&(WINTER_EDITION||layer.dataset.scene==='cafe')&&now-last<14){schedule();return;}
    elapsed+=Math.min(.2,Math.max(0,(now-last)/1000));
    last=now;
    drawHubAmbient(ctx,layer.dataset.scene,elapsed);
    schedule();
  }
  function sync(){
    if(!allowed()){stop();return;}
    if(timer!==null)return;
    canvas.hidden=false;last=win.performance.now();tick(true);
  }
  const observer=new win.MutationObserver(sync);
  observer.observe(layer,{attributes:true,attributeFilter:['hidden','data-scene','data-art-ready']});
  observer.observe(img,{attributes:true,attributeFilter:['hidden']});
  observer.observe(root,{attributes:true,attributeFilter:['data-startup','data-calm-motion']});
  doc.addEventListener('visibilitychange',sync);
  media.addEventListener('change',sync);
  sync();
  return ()=>{ stop();observer.disconnect();doc.removeEventListener('visibilitychange',sync);media.removeEventListener('change',sync);canvas.remove(); };
}
