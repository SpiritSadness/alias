// Local checkpoint controller. The live table and its durable checkpoint are
// separate; saved private faces and running clocks are always concealed.
import {CONTENT_RESET_KEY} from '../../services/content-provider.js?v=101';
export const EXTRA_STORAGE_PREFIX='unify-extra-game-v1:';
export const extraStorageKey=id=>EXTRA_STORAGE_PREFIX+id;
const MAX_RECORD=180000;
const ids=players=>players.map(p=>String(p.id));
const draftSetup=state=>state?.phase==='setup'&&!(Number(state.completed)>0);
const sameRoster=(a,b)=>a.length===b.length&&a.every((id,i)=>id===b[i]);
const clone=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function clockLeft(state,now=Date.now()){
 const clock=state?.clock;if(!clock)return 0;
 return Math.max(0,Number(clock.deadline==null?clock.remainingMs:clock.deadline-now)||0);
}
export function createExtraRuntime({modules,storage=window.localStorage,getPlayers,getSettings=()=>({}),now=Date.now,random=Math.random,isSandbox=()=>false,onNotice=()=>{}}){
 const games=new Map(modules.map(g=>[g.id,g])),records=new Map();let sandboxMode=false;
 function fence(){if(sandboxMode||!storage)return null;try{return storage.getItem(CONTENT_RESET_KEY);}catch{return undefined;}}
 function resetPending(){return String(fence()||'').startsWith('pending:');}
 function syncMode(){const next=Boolean(isSandbox());if(next!==sandboxMode){records.clear();sandboxMode=next;}}
 function rawRead(id){if(sandboxMode||!storage)return {raw:null,ok:true};try{return {raw:storage.getItem(extraStorageKey(id)),ok:true};}catch{return {raw:null,ok:false};}}
 function ctx(record){const fresh=getPlayers();const map=new Map(fresh.map(p=>[String(p.id),p]));return {players:record.roster.map(id=>map.get(id)).filter(Boolean),now:now(),random,settings:getSettings()};}
 function valid(game,state,context){if(!state||!['setup','play','result','finished'].includes(state.phase))return false;try{return game.validate(state,context)===true&&JSON.stringify(state).length<=MAX_RECORD;}catch{return false;}}
 function concealed(game,state,context){const next=game.conceal(clone(state),context);if(next?.clock?.deadline!=null){next.clock.remainingMs=clockLeft(next,context.now);next.clock.deadline=null;}return next;}
 function blank(game,raw,ok=true){const roster=ids(getPlayers()),record={id:game.id,roster,raw,fence:fence(),durable:ok,revision:0,blocked:false,state:null,lastCheckpoint:now()};if(roster.length>=game.minPlayers){try{const next=game.create(ctx(record));if(valid(game,next,ctx(record)))record.state=next;}catch{record.error=true;}}return record;}
 function load(id,read=rawRead(id)){const game=games.get(id);if(!game)return null;let record=blank(game,read.raw,read.ok);
  if(read.raw&&read.raw.length<=MAX_RECORD+2000){try{const saved=JSON.parse(read.raw);if(saved.version===1&&saved.id===id&&Array.isArray(saved.roster)&&saved.roster.length<=10&&new Set(saved.roster).size===saved.roster.length&&saved.roster.every(x=>typeof x==='string')){
    const matched=sameRoster(saved.roster,ids(getPlayers()));if(!matched&&!draftSetup(saved.state))record={...record,roster:saved.roster,state:null,blocked:true};else{record.roster=matched?saved.roster:ids(getPlayers());const c=ctx(record),safe=valid(game,saved.state,c)?concealed(game,saved.state,c):null;if(valid(game,safe,c))record.state=safe;}
  }}catch{} }
  records.set(id,record);return record;
 }
 function get(id){syncMode();const game=games.get(id);if(!game)return null;let r=records.get(id)||load(id);if(r.fence!==fence()){const revision=r.revision+1;records.delete(id);r=load(id);r.revision=revision;}if(resetPending()){r.blocked=true;return r;}if(!sameRoster(r.roster,ids(getPlayers()))){if(draftSetup(r.state)){r.roster=ids(getPlayers());r.revision++;if(!valid(game,r.state,ctx(r))){r=blank(game,r.raw,r.durable);records.set(id,r);}}else if(!r.raw&&!r.state){r=blank(game,r.raw,r.durable);records.set(id,r);}else r.blocked=true;}else if(r.blocked)r=load(id);if(!r.blocked&&!r.state&&getPlayers().length>=game.minPlayers){r=blank(game,r.raw,r.durable);records.set(id,r);}return r;}
 // A failed authoritative read is not evidence that the cached revision is current.
 // Never write on that basis; leave the action available for a verified retry.
 function save(r,game,state){if(sandboxMode||!storage)return true;if(resetPending()||r.fence!==fence()){records.delete(game.id);onNotice('Игровые данные сбрасываются. Вернитесь к списку игр.');return false;}const read=rawRead(game.id);if(!read.ok){if(!r.readUnverified)onNotice('Не удалось проверить сохранённую партию. Ход не изменён. Повторите действие.');r.readUnverified=true;return false;}r.readUnverified=false;if(read.raw!==r.raw){load(game.id,read);onNotice('Партия изменилась в другом окне. Проверьте ход.');return false;}const context=ctx(r);let safe;try{safe=concealed(game,state,context);}catch{return false;}if(!valid(game,safe,context))return false;const raw=JSON.stringify({version:1,id:game.id,roster:r.roster,state:safe});try{storage.setItem(extraStorageKey(game.id),raw);if(storage.getItem(extraStorageKey(game.id))!==raw)throw Error('not confirmed');if(r.fence!==fence()||resetPending()){if(storage.getItem(extraStorageKey(game.id))===raw)storage.removeItem(extraStorageKey(game.id));records.delete(game.id);return false;}r.raw=raw;r.durable=true;r.lastCheckpoint=context.now;}catch{r.durable=false;onNotice('Не удалось сохранить ход. Игра продолжится, но может не восстановиться после закрытия.');}return true;}
 function dispatch(type,id,action={}){let r=get(id);const game=games.get(id);if(!r||!game||resetPending())return false;if(type==='reset-roster'){if(getPlayers().length<game.minPlayers){onNotice('Для игры нужно не менее '+game.minPlayers+' участников.');return false;}const raw=r.raw;const revision=r.revision;r=blank(game,raw,r.durable);r.revision=revision;if(!r.state||!save(r,game,r.state))return false;records.set(id,r);r.revision++;return true;}if(r.blocked||!r.state)return false;const c=ctx(r),state=r.state;if(type==='timeout'&&(state.clock?.deadline==null||clockLeft(state,c.now)>0))return false;if(!['timeout','conceal'].includes(type)&&state.clock?.deadline!=null&&clockLeft(state,c.now)<=0)type='timeout';let next;try{next=type==='conceal'?concealed(game,state,c):game.reduce(clone(state),{...action,type},c);}catch{onNotice('Не удалось выполнить ход. Попробуйте ещё раз.');return false;}if(!valid(game,next,c)){if(type==='conceal'){r.state=null;r.blocked=true;r.revision++;return true;}onNotice('Не удалось выполнить ход. Попробуйте ещё раз.');return false;}if(same(next,state))return false;if(!save(r,game,next)){if(type==='conceal'&&records.get(id)===r){r.state=next;r.revision++;r.durable=false;return true;}return records.get(id)!==r;}r.state=next;r.revision++;return true;}
 function refresh(id){const r=get(id);if(!r||sandboxMode)return false;const read=rawRead(id);if(!read.ok)return false;r.readUnverified=false;if(read.raw===r.raw)return false;const next=load(id,read);next.revision=r.revision+1;return true;}
 function visible(id){const game=games.get(id),r=get(id);if(!game||!r)return null;return {game,state:r.blocked?null:r.state,blocked:r.blocked,durable:r.durable,insufficient:getPlayers().length<game.minPlayers,context:ctx(r),revision:r.revision};}
 function expired(id){const r=get(id);return Boolean(r?.state?.clock?.deadline!=null&&clockLeft(r.state,now())<=0&&!r.blocked);}
 function checkpoint(id){const r=get(id),game=games.get(id),at=now();if(!r||!game||r.blocked||!r.durable||sandboxMode||r.state?.clock?.deadline==null||clockLeft(r.state,at)<=0||at-r.lastCheckpoint<1000)return false;r.lastCheckpoint=at;return !save(r,game,r.state)&&records.get(id)!==r;}
 return {visible,dispatch,refresh,expired,checkpoint,reset:()=>records.clear(),has:id=>games.has(id),conceal:id=>dispatch('conceal',id),clock:id=>clockLeft(get(id)?.state,now())};
}
