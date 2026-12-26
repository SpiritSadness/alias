// Synchronous and side-effect free. Only the editable setup draft is repaired;
// authoritative games, history, names in other stores and storage errors are untouched.
import { createInitialDraft, settingsSnapshot } from '../engine/game-state.js?v=101';
import { teamColor } from '../../game-rules.js?v=101';
import { normalizePartyMode } from '../engine/party-challenges.js?v=82';

const object = x => x !== null && typeof x === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(x));
const text = x => typeof x === 'string';
const enums = {playStyle:['teams','pairs','versus'],mode:['classic','custom'],timerMode:['round','word'],
  scoreMode:['target','round'],tieMode:['round','sudden'],difficulty:['mixed','easy','medium','hard']};
const ranges = {setupStep:[0,2],targetScore:[5,200],roundCount:[2,20],roundSeconds:[10,600],wordSeconds:[10,600],skipPenalty:[0,1]};

export function restoreDraft(input, {alternate=null, game=null, hasCategory=()=>true}={}) {
  const clean=createInitialDraft(), issues=new Set();
  function apply(src, base, note) {
    if (!object(src)) { if(src!=null) note('draft'); return base; }
    const out={...base};
    for (const [k,values] of Object.entries(enums)) if (k in src) {
      if(values.includes(src[k]))out[k]=src[k];else note(k);
    }
    for (const [k,[min,max]] of Object.entries(ranges)) if (k in src) {
      const raw=src[k],n=typeof raw==='number'||(text(raw)&&raw.trim())?Number(raw):NaN;
      if(Number.isFinite(n))out[k]=Math.min(max,Math.max(min,Math.round(n)));else note(k);
    }
    for (const k of ['allowRepeats','stealEnabled','rulesExpanded']) if(k in src) {
      if(typeof src[k]==='boolean')out[k]=src[k];else note(k);
    }
    if('partyMode' in src)out.partyMode=normalizePartyMode(src.partyMode);
    if('lastStarter' in src){if(text(src.lastStarter))out.lastStarter=src.lastStarter;else note('lastStarter');}
    if('category' in src){if(text(src.category)&&(src.category==='all'||hasCategory(src.category)))out.category=src.category;else note('category');}
    if('categories' in src){
      if(Array.isArray(src.categories)){
        out.categories=[...new Set(src.categories.filter(x=>text(x)&&x!=='all'&&hasCategory(x)))];
        if(src.categories.some(x=>!text(x)))note('categories');
      }else note('categories');
    }else if('category' in src){out.categories=out.category==='all'?[]:[out.category];}
    for(const [k,min,max] of [['teams',2,6],['participants',3,12]]) if(k in src){
      const team=k==='teams',raw=src[k];
      if(!Array.isArray(raw)){note(k);continue;}
      const n=Math.max(min,Math.min(max,raw.length));if(raw.length!==n)note(k);
      out[k]=Array.from({length:n},(_,i)=>{
        const x=raw[i];
        const same=object(x)&&text(x.id)?base[k].find(b=>b.id===x.id):null;
        const old=same||base[k][i]||(team?{id:'team-'+(i+1),name:'',players:['','']}:{id:'person-'+(i+1),name:''});
        if(!object(x)){note(k);return structuredClone(old);}
        const row={id:text(x.id)&&x.id?x.id:old.id,name:text(x.name)?x.name:old.name};
        if(!text(x.name))note(k);
        if(team){
          row.color=teamColor({color:x.color||old.color},i);
          if(!Array.isArray(x.players)){note(k);row.players=[...old.players];}
          else {
            const len=Math.max(out.playStyle==='versus'?1:2,Math.min(10,x.players.length));
            if(len!==x.players.length)note(k);
            row.players=Array.from({length:len},(_,j)=>{if(text(x.players[j]))return x.players[j];note(k);return old.players[j]||'';});
          }
        } else if(text(x.color)||text(old.color)){row.color=teamColor({color:x.color||old.color},i);}
        return row;
      });
    }
    return out;
  }
  // Existing game names are a last resort for broken roster slots; a valid
  // primary draft or an alternate checkpoint takes priority, including empty inputs.
  let fallback=clean;
  if (input!=null && Array.isArray(game?.teams)) {
    const roster=game.playStyle==='pairs'?{participants:game.teams}:{teams:game.teams};
    fallback=apply(roster,clean,()=>{});
  }
  fallback=apply(alternate,fallback,()=>{});
  const draft=apply(input,fallback,k=>issues.add(k));
  draft.setupFurthest=2;
  const previous=input?.previousSettings??alternate?.previousSettings;
  if(previous!=null){
    if(object(previous))draft.previousSettings=settingsSnapshot(apply(previous,draft,k=>issues.add('previousSettings.'+k)));
    else issues.add('previousSettings');
  }
  return {draft,issues:[...issues]};
}
