// Device-local group puzzle table. Only progress (IDs, hints, outcomes) persists;
// host confirmation and the answer are presentation state, never saved.
export const DANETKI_KEY = 'unify-danetki-v1';
export function createDanetki({cards,storage=null,random=Math.random}) {
  const ids = new Set(cards.map(c=>c.id)), byId = new Map(cards.map(c=>[c.id,c]));
  if (!ids.size || ids.size !== cards.length) throw Error('A nonempty deck of unique puzzle IDs is required');
  const empty=()=>({version:1,history:[],current:null,hints:0});
  let state=empty(), last=null, overlay='', storageOK=true, readOK=true, conflict=false;
  function decode(raw) {
    if (!raw) return empty();
    try {
      const o=JSON.parse(raw);
      if(o.version!==1 || !Array.isArray(o.history))return empty();
      const seen=new Set(),h=[];
      for(const row of o.history)if(row&&ids.has(row.id)&&!seen.has(row.id)&&['solved','skipped'].includes(row.outcome)){
        seen.add(row.id);h.push({id:row.id,outcome:row.outcome});
      }
      const current=ids.has(o.current)&&(!seen.has(o.current)||h.at(-1)?.id===o.current)?o.current:null;
      const hints=current&&Number.isInteger(o.hints)?Math.min(Math.max(0,o.hints),byId.get(current).hints.length):0;
      return {version:1,history:h,current,hints};
    } catch {return empty();}
  }
  function sync() {
    try {
      if(!storage){storageOK=false;readOK=true;return false;}
      const raw=storage.getItem(DANETKI_KEY);
      readOK=true;
      if(raw===last)return false;
      state=decode(raw);last=raw;overlay='';storageOK=true;return true;
    } catch {storageOK=false;readOK=false;return false;}
  }
  sync();
  function write() {
    const raw=JSON.stringify(state);
    try {
      if(!storage)throw Error();
      storage.setItem(DANETKI_KEY,raw);
      if(storage.getItem(DANETKI_KEY)!==raw)throw Error();
      last=raw;storageOK=true;
    } catch {storageOK=false;}
  }
  const done=()=>state.current!=null&&state.history.at(-1)?.id===state.current;
  const phase=()=>state.current?(done()?'complete':'playing'):state.history.length===ids.size?'exhausted':'intro';
  function draw(previous=null) {
    const seen=new Set(state.history.map(r=>r.id));
    const remaining=cards.filter(c=>!seen.has(c.id));
    if(remaining.length>1&&previous){const index=remaining.findIndex(c=>c.id===previous);if(index>=0)remaining.splice(index,1);}
    const card=remaining[Math.floor(random()*remaining.length)];
    state.current=card?.id??null;state.hints=0;overlay='';
  }
  // A decorative route may need the upcoming card's layout. Choose a
  // transient ID only; do not alter progress, save, or expose a host answer.
  // If another document changed progress before arrival, normal open wins.
  function previewOpen() {
    sync();const version=JSON.stringify(state),round={...get(),overlay:'',answer:''};
    if(round.phase!=='intro')return {version,id:null,round};
    const seen=new Set(state.history.map(r=>r.id));
    const remaining=cards.filter(c=>!seen.has(c.id));
    const c=remaining[Math.floor(random()*remaining.length)];
    if(!c)return {version,id:null,round};
    return {version,id:c.id,round:{...round,phase:'playing',card:{id:c.id,title:c.title,story:c.story,hints:c.hints.slice()}}};
  }
  function open(preview=null) {
    sync();overlay='';conflict=false;
    if(!readOK)return;
    if(phase()==='intro'){
      if(preview?.version===JSON.stringify(state)&&ids.has(preview.id)&&!state.history.some(row=>row.id===preview.id)){
        state.current=preview.id;state.hints=0;
      }else draw();
      write();
    }
  }
  function close(){overlay='';}
  function reset(){state=empty();last=null;overlay='';storageOK=true;readOK=true;conflict=false;}
  function act(action) {
    if(sync()){conflict=true;return;}
    // An unknown durable snapshot is not permission to overwrite it. A
    // subsequent successful read permits the next deliberate action.
    if(!readOK){overlay='';return;}
    conflict=false;
    const p=phase();
    if(action==='dan-close'){close();return;}
    if(action==='dan-rules'&&!overlay){overlay='rules';return;}
    if(action==='dan-host'&&p==='playing'&&!overlay){overlay='host-check';return;}
    if(action==='dan-reveal'&&p==='playing'&&overlay==='host-check'){overlay='answer';return;}
    if(action==='dan-skip'&&p==='playing'&&!overlay){overlay='skip';return;}
    if(action==='dan-confirm-skip'&&p==='playing'&&overlay==='skip'){state.history.push({id:state.current,outcome:'skipped'});close();write();return;}
    if(overlay)return;
    if(action==='dan-start'&&p==='intro'){draw();write();return;}
    if(action==='dan-next'&&p==='complete'){draw();write();return;}
    if(action==='dan-restart'&&p==='exhausted'){const previous=state.history.at(-1)?.id;state=empty();draw(previous);write();return;}
    if(p!=='playing')return;
    if(action==='dan-solved'){state.history.push({id:state.current,outcome:'solved'});write();}
    else if(action==='dan-hint'&&state.hints<byId.get(state.current).hints.length){state.hints++;write();}
  }
  function get() {
    const c=byId.get(state.current);
    const solved=state.history.filter(r=>r.outcome==='solved').length;
    return {phase:phase(),card:c?{id:c.id,title:c.title,story:c.story,hints:c.hints.slice()}:null,
      answer:overlay==='answer'&&c?c.answer:'',overlay,hintCount:state.hints,total:cards.length,
      outcome:done()?state.history.at(-1).outcome:null,solved,skipped:state.history.length-solved,storageOK,conflict};
  }
  // Identify the exact public state that owned a click, even if a repaint
  // replaced its DOM while a cross-tab Web Lock was queued.
  const stamp=()=>[phase(),state.current||'',state.hints,state.history.length,overlay].join('/');
  return {open,previewOpen,close,reset,sync,act,get,stamp};
}
