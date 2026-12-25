// A deterministic slow winter flurry, in native scene coordinates. Every
// particle advances through its own clipped region, never teleports in glass.
const mod=(a,b)=>((a%b)+b)%b;
export function snowParticle(seconds,index,[left,top,width,height,count],seed=0){
  const near=(index+seed)%4===0,size=near?2:1,span=height+size+4;
  const speed=near?17+(index*7+seed)%7:10+(index*3+seed)%7;
  const fall=seconds*speed+(index*.61803398875+seed*.127)*span;
  const lap=Math.floor(fall/span),distance=mod(fall,span);
  const horizontalSpan=width+span*.09+5;
  const jitter=mod(index*97+lap*53+seed*11,9)-4;
  const lane=(index+.5)*horizontalSpan/count-span*.09-2+jitter*.5;
  const x=left+lane+distance*.09+Math.sin(seconds*.58+index*2.35)*1.3;
  return {x,y:top-2-size+distance,size,near};
}
export function paintSnowField(g,t,zones,{mask=null,seed=0}={}){
  const original=g.globalAlpha;
  zones.forEach((zone,j)=>{const [x,y,w,h,n]=zone;if(w<=0||h<=0||n<=0)return;
    for(let i=0;i<n;i++){
      const p=snowParticle(t,i,zone,seed+j*13);g.fillStyle=p.near?'#f4f1e7':'#cedee6';g.globalAlpha=(p.near?.65:.43);
      for(let dy=0;dy<p.size;dy++)for(let dx=0;dx<p.size;dx++){
        const xx=Math.floor(p.x)+dx,yy=Math.floor(p.y)+dy;
        if(xx>=x&&xx<x+w&&yy>=y&&yy<y+h&&(!mask||mask(xx,yy)))g.fillRect(xx,yy,1,1);
      }
    }
  });g.globalAlpha=original;
}
