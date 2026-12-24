// Living pixel details in the original paintings' 180 × 380 design coordinates.
// No artwork is scaled independently, replaced or moved.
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
  // Above the baked steam, never across the cup or table.
  for (let i=0;i<2;i++) {
    const p=cycle(t,.24,i*.48);
    pixel(ctx,'#c7bac0',x+Math.round(Math.sin(p*4.5)*2),y-Math.floor(p*5),1,2,.34*fade(p));
  }
}
function warm(ctx,t,rects) {
  rects.forEach(([x,y,w,h],i) =>
    pixel(ctx,'#fff0ad',x,y,w,h,.10+.22*pulse(t,i*.96)));
}
const scenes = {
  cabin(ctx,t) {
    ripples(ctx,t,[[16,107,21],[49,110,23],[79,107,19]],'#b7d1cd');
    warm(ctx,t,[[150,56,10,1],[153,58,5,2]]);
    steam(ctx,t,36,128);
  },
  cafe(ctx,t) {
    // All rain remains on the exterior, away from the façade, lamp and bench.
    const zones=[[3,76,26,47],[44,76,37,43],[45,119,35,18],[101,73,71,2]];
    for(let i=0;i<12;i++){
      const [x,y,w,h]=zones[i%zones.length],p=cycle(t,.32+(i%3)*.035,i*.173);
      const xx=x+((i*17+3)%(w-3)), yy=y+Math.floor(p*h);
      pixel(ctx,'#9bb2c6',xx,yy,1,2,.42*fade(p));
      pixel(ctx,'#9bb2c6',xx-1,yy+2,1,1,.28*fade(p));
    }
    warm(ctx,t,[[36,96,3,3]]);
    ripples(ctx,t,[[115,154,12],[137,160,20],[151,169,18]],'#c8a9a0');
  },
  campfire(ctx,t) {
    ripples(ctx,t,[[35,117,25],[74,123,24],[120,120,18]],'#bcc4c4');
    warm(ctx,t,[[109,144,3,6],[106,150,6,2]]);
    for(let i=0;i<4;i++){
      const p=cycle(t,.28+i*.025,i*.237);
      pixel(ctx,i%2?'#e98b59':'#ffe19a',109+Math.round(Math.sin(p*4+i)*4),
        143-Math.floor(p*28),1,1,.62*fade(p));
    }
  },
  veranda(ctx,t) {
    const bulbs=[22,44,145,160].map(x=>[x,59+Math.round(10*Math.sin(Math.PI*(x-12)/157)),1,2]);
    warm(ctx,t,bulbs);
    ripples(ctx,t,[[66,122,16],[91,123,17]],'#dab9a2');
    steam(ctx,t,107,133);
  },
  winterVillage(ctx,t) {
    // Snow above rooftops, away from the wordmark and navigation.
    for(let i=0;i<9;i++){
      const p=cycle(t,.11+i%3*.013,i*.147);
      const x=(i%2?124:24)+((i*11)%25)+Math.round(Math.sin(p*5+i)*2);
      pixel(ctx,i%3?'#dce4f1':'#fff4d5',x,76+Math.floor(p*29),1,1,.57*fade(p));
    }
    warm(ctx,t,[[70,129,2,4],[73,129,1,4],[78,129,2,4],[81,129,1,4],
      [86,129,2,4],[89,129,1,4],[123,139,2,4],[126,139,1,4],[105,127,3,3]]);
  }
};
export function drawHubAmbient(ctx, scene, seconds) {
  ctx.clearRect(0,0,180,380);
  scenes[scene]?.(ctx,seconds);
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
  let timer=null,elapsed=0,last=0;
  const allowed=()=>root.dataset.startup==='ready' && !layer.hidden &&
    layer.dataset.artReady==='decoded' && !img.hidden && !!scenes[layer.dataset.scene] &&
    !doc.hidden && !media.matches && root.dataset.calmMotion!=='true';
  function stop(){
    if(timer!==null)win.clearTimeout(timer);
    timer=null;canvas.hidden=true;
  }
  function tick(){
    timer=null;
    if(!allowed()){stop();return;}
    const now=win.performance.now();
    elapsed+=Math.min(.2,Math.max(0,(now-last)/1000));
    last=now;
    drawHubAmbient(ctx,layer.dataset.scene,elapsed);
    timer=win.setTimeout(tick,84);
  }
  function sync(){
    if(!allowed()){stop();return;}
    if(timer!==null)return;
    canvas.hidden=false;last=win.performance.now();tick();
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
