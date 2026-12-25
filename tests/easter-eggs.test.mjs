import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createUnifySceneEngine} from '../src/ui/unify-scene.js';
const fakeCtx = () => ({save(){},restore(){},beginPath(){},rect(){},clip(){},fillRect(){},createRadialGradient(){return{addColorStop(){}}}});
const roster = Array.from({length:6},(_,i)=>({id:'id'+i,slot:i,color:'#5685aa'}));
for (const [w,h] of [[192,426],[192,384],[420,320]]) {
  for (const [name,target,required] of [
    ['hearth',1,['tree','gifts','clock','window','cat','hearth','player-0','player-1','player-2']],
    ['lake',2,['sky','water','radio','campfire','player-0','player-1','player-2']]
  ]) test(name+' '+w+'x'+h,()=>{
    const hits = new Map(), fx=[];
    const eng=createUnifySceneEngine({spawnParticles:(...v)=>fx.push(['p',...v]),spawnBubble:(...v)=>fx.push(['b',...v])});
    eng.transitionTo(target);
    eng.setTodState({screen:name==='hearth'?'tod-play':'never-play',players:roster,chosenIdx:2,victimId:'id2',promptKind:'truth'});
    eng.drawWorld(fakeCtx(),w,h,0.016,0.8,false,false);
    for(let y=0;y<h;y+=2) for(let x=0;x<w;x+=2){
       fx.length=0; const id=eng.interactAtVirtual(x,y,w,h);
       if(id){if(!hits.has(id))hits.set(id,[]);hits.get(id).push([x,y,...fx]);
        assert.equal(fx.filter(v=>v[0]==='p').length,1,id+' particles once');
        assert.ok(fx.filter(v=>v[0]==='b').length<=1,id+' bubble once');
        for(const v of fx){assert.ok(Number.isFinite(v[1])&&Number.isFinite(v[2])); if(id.startsWith('player-')) {assert.ok(Math.abs(v[1]-x)<=7);assert.ok(Math.abs(v[2]-y)<=21);}}
      }else assert.equal(fx.length,0);
    }
    for (const id of required) assert.ok(hits.has(id),'missing '+id+' ; found '+[...hits.keys()]);
    assert.ok(!eng.interactAtVirtual(w-1,1,w,h),'blank corner');
    eng.transitionTo(0,1000); assert.equal(eng.interactAtVirtual(...hits.values().next().value[0].slice(0,2),w,h),null);
  });
}
import {createWinterCanvas} from '../src/ui/ambient-canvas.js';
test('Alias visible painted sprite coordinates at normal/zoom/resize and static scenes',()=>{
  let next, resizeCb, width=393,height=873, now=performance.now(), rects=[];
  const transform={a:1,d:1,e:0,f:0}; const stack=[];
  const canvas={width:192,height:426,getBoundingClientRect:()=>({left:11,top:17,right:11+width,bottom:17+height,width,height}),getContext:()=>context};
  const context={
    save(){stack.push({...transform});},restore(){Object.assign(transform,stack.pop());},
    setTransform(a,b,c,d,e,f){Object.assign(transform,{a,d,e,f});},
    translate(x,y){transform.e+=transform.a*x;transform.f+=transform.d*y;},
    scale(x,y){transform.a*=x;transform.d*=y;},
    fillRect(x,y,w,h){rects.push({x:transform.a*(x+w/2)+transform.e,y:transform.d*(y+h/2)+transform.f,color:this.fillStyle});}
  };
  const doc={hidden:false,createElement(tag){assert.equal(tag,'canvas');return {width:300,height:150,getContext(type){assert.equal(type,'2d');return {imageSmoothingEnabled:false,drawImage(){}};}};},documentElement:{dataset:{theme:'dark'},style:{getPropertyValue:()=>''}},addEventListener(){},removeEventListener(){}};
  globalThis.document=doc;
  globalThis.window={innerWidth:width,innerHeight:height,document:doc,matchMedia:()=>({matches:false}),addEventListener(type,fn){if(type==='resize')resizeCb=fn;},removeEventListener(){}};
  globalThis.requestAnimationFrame=fn=>{next=fn;return 1;};globalThis.cancelAnimationFrame=()=>{};
  const winter=createWinterCanvas(canvas); winter.setWorldPos(-1);
  const frame=()=>{rects=[];now+=50;next(now);};
  const center=(r)=>[11+r.x/canvas.width*width,17+r.y/canvas.height*height];
  const check=(color,id)=>{const r=rects.find(r=>r.color===color);assert.ok(r,'painted '+id);assert.equal(winter.interactAt(...center(r)),id);};
  try {
    for(const dims of [[393,873],[320,640],[873,393]]){
      [width,height]=dims;window.innerWidth=width;window.innerHeight=height;resizeCb();
      for(const scene of ['home','setup','playing']){
        winter.setScene(scene);for(let i=0;i<35;i++)frame();
        check('#e27f32','cat');check('#f2f7fc','snowman');check('#f5f9ff','owl');check('#a45d2e','cabin');check('#fff9d6','tree');
        assert.equal(winter.interactAt(12,18),null);
        assert.equal(winter.interactAt(10,18),null);
      }
    }
    winter.setStaticBackdrop(true); assert.equal(winter.interactAt(100,300),null);
    winter.setStaticBackdrop(false);winter.setWorldPos(0);assert.equal(winter.interactAt(100,300),null);
  } finally {winter.destroy();delete globalThis.window;delete globalThis.document;delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame;}
});
