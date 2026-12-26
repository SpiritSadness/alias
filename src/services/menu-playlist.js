// One local scene mixer, at most two lazy decoders during a crossfade. Only
// owner-approved local recordings are accepted; no remote playback.
const localRecording = /^\.\/assets\/menu-music\/[a-z0-9-]+\.(?:ogg|mp3|m4a)$/;
const clamp = (v, fallback) => Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : fallback;
export function createMenuPlaylist({tracks = [], makeMedia, random = Math.random,
  now = () => performance.now(), frame = globalThis.requestAnimationFrame?.bind(globalThis),
  cancelFrame = globalThis.cancelAnimationFrame?.bind(globalThis), crossfadeMs = 1450} = {}) {
  const unique = [...new Map(tracks.filter(t => t && t.license === 'CC0-1.0' && localRecording.test(t.src)).map(t=>[t.src,t])).values()];
  const state = {scene:null,visible:true,enabled:true,sound:true,master:70,music:40,quiet:false};
  const slots=[], sceneTracks=new Map(), positions=new Map(), failed=new Set();
  let bag=[], last=null, previousScene=null, allowed=false, blocked=false, fade=null,suspended=false;
  const wanted = () => Boolean(!suspended && unique.length && allowed && state.scene && state.visible && state.enabled && state.sound && state.master && state.music);
  const volume = () => .65*(state.master/100)**2*(state.music/100)*(state.quiet ? .40 : state.scene==='hub' ? 1 : .72);
  const running = s => s && !s.pending && !s.media.paused;
  function cancelFade(){if(fade?.id!=null)cancelFrame?.(fade.id);fade=null;}
  function savePosition(s){
    const t=s.media.currentTime;
    if(s.track && Number.isFinite(t) && t>=0 && !s.media.ended)positions.set(s.track.src,t);
  }
  function silence(s){
    savePosition(s);s.media.volume=0;
    if(s.pending)s.pending.cancelled=true;
    if(!s.media.paused||s.pending)s.media.pause();
  }
  function silenceAll(){cancelFade();slots.forEach(silence);}
  function exclusions(){
    // Prefer a distinct recording on a world boundary, particularly the
    // stable hub ↔ game journey, even when the previous shuffle bag ended
    // long ago. With only one healthy track, continuity beats silence.
    const healthy=unique.filter(t=>!failed.has(t.src));
    const hub=sceneTracks.get('hub')?.src,prior=sceneTracks.get(previousScene)?.src;
    const preferred=new Set([...(state.scene==='hub'?[]:[hub]),prior].filter(Boolean));
    if(healthy.some(t=>!preferred.has(t.src)))return preferred;
    if(state.scene!=='hub'&&healthy.some(t=>t.src!==hub))return new Set([hub].filter(Boolean));
    if(healthy.some(t=>t.src!==prior))return new Set([prior].filter(Boolean));
    return new Set();
  }
  function take(avoid=new Set()){
    bag=bag.filter(t=>!failed.has(t.src));
    if(!bag.some(t=>!avoid.has(t.src))){
      bag=unique.filter(t=>!failed.has(t.src));
      for(let i=bag.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[bag[i],bag[j]]=[bag[j],bag[i]];}
    }
    const candidates=bag.map((t,i)=>!avoid.has(t.src)?i:-1).filter(i=>i>=0);
    const index=candidates.find(i=>bag[i].src!==last)??candidates[0];
    const t=index===undefined?null:bag.splice(index,1)[0];if(t)last=t.src;return t;
  }
  function desired(){
    if(!state.scene)return null;
    const avoid=exclusions();let track=sceneTracks.get(state.scene);
    if(!track||failed.has(track.src)||avoid.has(track.src)){track=take(avoid);if(track)sceneTracks.set(state.scene,track);}
    return track||null;
  }
  function retire(s, isError=false){
    // Browser ended/error events can outlive a source. Ignore obsolete events.
    if(!s.track || (!isError&&s.media.ended===false) || (isError&&s.media.error===null))return;
    const t=s.track; const wasDesired=sceneTracks.get(state.scene)?.src===t.src;
    if(isError)failed.add(t.src);
    if(s.pending){s.pending.cancelled=true;}
    silence(s);positions.delete(t.src);s.retired=true;
    if(wasDesired)sceneTracks.delete(state.scene);
    if(fade?.target===s)cancelFade();
    if(!s.pending){s.track=null;s.retired=false;}
    reconcile();
  }
  function createSlot(){
    let media;
    if(makeMedia)media=makeMedia();
    else if(typeof document!=='undefined'){
      media=document.createElement('audio');media.dataset.menuMusic='';media.setAttribute('aria-hidden','true');media.preload='none';media.hidden=true;document.body.appendChild(media);
    }
    if(!media||slots.some(s=>s.media===media))return null;
    const s={media,track:null,pending:null,retired:false};
    media.volume=0;slots.push(s);
    media.addEventListener('ended',()=>retire(s));
    media.addEventListener('error',()=>retire(s,true));
    return s;
  }
  function mix(target, gain, duration){
    if(fade?.target===target&&Math.abs(fade.gain-gain)<.00001)return;
    cancelFade();
    const from=slots.map(s=>s.media.volume);
    const targets=slots.map(s=>s===target?gain:0);
    const item={target,gain,id:null};fade=item;
    const finish=()=>{
      if(fade!==item)return;
      fade=null;
      for(const s of slots){if(s!==target)silence(s);}
      target.media.volume=gain;
      // A third scene requested mid-transition waits for one slot to be freed,
      // rather than spawning a third decoder or cutting the audible source.
      if(wanted()&&desired()?.src!==target.track?.src)reconcile();
    };
    if(!frame||duration<=0||from.every((n,i)=>Math.abs(n-targets[i])<.00001)){finish();return;}
    const start=now();
    const step=()=>{
      item.id=null;
      if(fade!==item||!wanted())return;
      const q=Math.min(1,Math.max(0,(now()-start)/duration));
      slots.forEach((s,i)=>s.media.volume=(from[i]||0)+((targets[i]||0)-(from[i]||0))*q);
      if(q<1)item.id=frame(step);else finish();
    };
    item.id=frame(step);
  }
  function start(s,t){
    if(s.pending)return;
    const media=s.media;
    if(s.track?.src!==t.src||s.retired){
      silence(s);s.track=t;s.retired=false;
      media.src=t.src;
      const time=positions.get(t.src)||0;
      if(time>0)try{media.currentTime=time;}catch{/* Metadata may not yet be ready. */}
    } else if(media.ended)try{media.currentTime=0;}catch{}
    media.volume=0;
    const attempt={cancelled:false,track:t};s.pending=attempt;
    let playing;
    try{playing=media.play();}catch(e){s.pending=null;blocked=true;silence(s);return;}
    Promise.resolve(playing).then(()=>{
      if(s.pending!==attempt)return;
      s.pending=null;
      s.softStart=true;
      if(attempt.cancelled||!wanted()||desired()?.src!==t.src){
        silence(s);
        if(s.retired){s.track=null;s.retired=false;}
        reconcile();return;
      }
      reconcile();
    }).catch(()=>{
      if(s.pending!==attempt)return;
      s.pending=null;silence(s);
      if(s.retired){s.track=null;s.retired=false;}
      if(attempt.cancelled||!wanted()||desired()?.src!==t.src){reconcile();return;}
      // Retry an OS autoplay denial only at a subsequent real gesture. The
      // previous audible recording can remain until a successor actually plays.
      blocked=true;
    });
  }
  function reconcile(){
    if(!wanted()){silenceAll();return;}
    const track=desired();if(!track){silenceAll();return;}
    for(const s of slots)if(s.pending&&s.pending.track.src!==track.src)silence(s);
    const existing=slots.find(s=>!s.retired&&s.track?.src===track.src);
    if(existing&&running(existing)){
      const two=slots.some(s=>s!==existing&&running(s)&&s.media.volume>0);
      const duration=two?crossfadeMs:(existing.softStart?650:300);existing.softStart=false;
      mix(existing,volume(),duration);return;
    }
    if(blocked)return;
    if(existing?.pending)return;
    // Do not change the source of a decoder with a pending play or one which
    // remains audible during the outgoing crossfade.
    let slot=existing||slots.find(s=>!s.pending&&s.media.paused&&s.media.volume===0);
    if(!slot&&slots.length<2)slot=createSlot();
    if(slot)start(slot,track);
    // If both slots are still occupied, the current ramp settles and invokes
    // reconcile for the latest destination (no intermediate queued worlds).
  }
  return {
    set(next={}){
      let changed=false;
      const set=(key,v)=>{if(state[key]!==v){state[key]=v;changed=true;}};
      const destination=Object.hasOwn(next,'scene')?(typeof next.scene==='string'&&next.scene?next.scene:null):typeof next.menu==='boolean'?(next.menu?'hub':null):state.scene;
      if(destination!==state.scene){previousScene=state.scene;set('scene',destination);}
      for(const key of ['visible','enabled','sound','quiet'])if(typeof next[key]==='boolean')set(key,next[key]);
      for(const key of ['master','music'])if(Object.hasOwn(next,key))set(key,clamp(next[key],state[key]));
      if(changed)reconcile();
    },
    // Must be called from a real user gesture, never during startup.
    unlock(){allowed=true;blocked=false;if(failed.size===unique.length){failed.clear();bag=[];}reconcile();},
    // Pausing alone keeps media fetches/decoders owned by the incumbent
    // service worker. Explicitly unload both sources before skipWaiting;
    // otherwise a paused Alias update can wait forever for that worker.
    // This is temporary only: saved position, scene, settings and gesture
    // permission remain intact; a refused update softly restores playback.
    suspendForUpdate(flag){
      if(suspended===flag)return;suspended=flag;
      if(!flag){reconcile();return;}
      cancelFade();
      for(const s of slots){
        silence(s);s.pending=null;s.track=null;s.retired=false;
        s.media.removeAttribute?.('src');s.media.load?.();
      }
    },
    get available(){return unique.length>0;},
    stop(){state.scene=null;silenceAll();}
  };
}
