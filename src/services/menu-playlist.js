// A single, lazy local media transport. It never synthesizes or fetches remote
// audio; callers supply a vetted, locally packaged public-domain recording list.
const localRecording = /^\.\/assets\/menu-music\/[a-z0-9-]+\.(?:ogg|mp3|m4a)$/;
const clamp = (v, fallback) => Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : fallback;
export function createMenuPlaylist({tracks = [], makeMedia, random = Math.random,
  now = () => performance.now(), frame = globalThis.requestAnimationFrame?.bind(globalThis), cancelFrame = globalThis.cancelAnimationFrame?.bind(globalThis)} = {}) {
  const list = tracks.filter(t => t && t.license === 'CC0-1.0' && localRecording.test(t.src));
  const unique = [...new Map(list.map(t => [t.src,t])).values()];
  const state = {menu:false,visible:true,enabled:true,sound:true,master:80,music:35};
  let media=null, current=null, last=null, bag=[], failed=new Set(), allowed=false, pending=null, blocked=false, fadeId=null;
  const wanted = () => Boolean(unique.length && allowed && state.menu && state.visible && state.enabled && state.sound && state.master && state.music);
  const volume = () => .65*(state.master/100)**2*(state.music/100);
  function cancelFade(){if(fadeId!==null)cancelFrame?.(fadeId);fadeId=null;}
  function fade(to,duration=160){
    if(!media)return;cancelFade();
    const from = media.volume,start=now();
    if(!frame||Math.abs(from-to)<.001){media.volume=to;return;}
    const step=()=>{fadeId=null;if(!wanted()||!media)return;const q=Math.min(1,Math.max(0,(now()-start)/duration));media.volume=from+(to-from)*q;if(q<1)fadeId=frame(step);};
    fadeId=frame(step);
  }
  function stop(){if(!media)return;cancelFade();media.volume=0;if(pending)pending.cancelled=true;if(!media.paused||pending)media.pause();}
  function take(){
    if(!bag.length){bag=unique.filter(t=>!failed.has(t.src));for(let i=bag.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[bag[i],bag[j]]=[bag[j],bag[i]];}
      if(bag.length>1&&bag[0].src===last){[bag[0],bag[1]]=[bag[1],bag[0]];}}
    return bag.shift()||null;
  }
  function advance(){if(current){last=current.src;current=null;}pending=null;stop();reconcile();}
  function error(){if(!current)return;failed.add(current.src);advance();}
  function ensureMedia(){
    if(media)return media;
    if(makeMedia)media=makeMedia();else if(typeof document!=='undefined'){
      media=document.createElement('audio');media.dataset.menuMusic='';media.setAttribute('aria-hidden','true');media.preload='none';media.hidden=true;document.body.appendChild(media);
    }
    if(!media)return null;
    media.volume=0;media.addEventListener('ended',advance);media.addEventListener('error',error);return media;
  }
  function reconcile(){
    if(!wanted()){stop();return;}
    if(blocked)return;
    if(!ensureMedia())return;
    if(!current){current=take();if(!current){stop();return;}media.src=current.src;}
    if(pending)return;
    if(!media.paused){fade(volume());return;}
    media.volume=0;
    let playing;
    try{playing=media.play();}catch(e){blocked=true;stop();return;}
    const attempt=pending={cancelled:false};
    Promise.resolve(playing).then(()=>{
      if(pending!==attempt)return;pending=null;
      if(!wanted()){stop();return;}
      if(attempt.cancelled&&media.paused){reconcile();return;}
      fade(volume(),300);
    }).catch(()=>{if(pending!==attempt)return;pending=null;if(attempt.cancelled){if(wanted())reconcile();return;}if(wanted())blocked=true;stop();});
  }
  return {
    set(next={}){
      for(const key of ['menu','visible','enabled','sound'])if(typeof next[key]==='boolean')state[key]=next[key];
      if(Object.hasOwn(next,'master'))state.master=clamp(next.master,state.master);
      if(Object.hasOwn(next,'music'))state.music=clamp(next.music,state.music);
      reconcile();
    },
    // Must be called from a real user gesture, never during startup.
    unlock(){allowed=true;blocked=false;if(failed.size===unique.length){failed.clear();bag=[];}reconcile();},
    get available(){return unique.length>0;},
    stop(){state.menu=false;stop();}
  };
}
