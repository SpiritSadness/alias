// Shared pure helpers for the four local party games. Never reads or writes global storage.
export function esc(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}
export const ids=ctx=>ctx.players.map(p=>p.id);
export const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
export const validIds=(list,ctx)=>Array.isArray(list)&&new Set(list).size===list.length&&list.length===ctx.players.length&&list.every(id=>typeof id==='string'&&ids(ctx).includes(id));
export function label(id,ctx){
  const at=ctx.players.findIndex(p=>p.id===id),p=ctx.players[at];
  if(!p)return 'Игрок';
  const base=(p.label||p.name||'').trim()||'Игрок '+(at+1);
  // Disambiguate identical names while keeping shared stable player IDs.
  const dupe=ctx.players.filter(x=>(x.label||x.name||'').trim()===base).length>1;
  return dupe?base+' · №'+((Number.isInteger(p.slot)?p.slot:at)+1):base;
}
const drawIndex=(size,ctx)=>Math.min(size-1,Math.max(0,Math.floor((ctx.random?.()??Math.random())*size)));
export function shuffled(n,ctx){const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=drawIndex(i+1,ctx);[a[i],a[j]]=[a[j],a[i]];}return a;}
export function draw(bag,last,n,ctx){
  let a=bag.length?bag:[...shuffled(n,ctx)];
  if(a.length>1&&a[0]===last){a=[...a];[a[0],a[1]]=[a[1],a[0]];}
  return [a[0],a.slice(1)];
}
export const validBag=(bag,n,card=null)=>Array.isArray(bag)&&bag.length<=n&&new Set(bag).size===bag.length&&bag.every(i=>int(i,0,n-1)&&i!==card);
export const clockLeft=(clock,now)=>Math.max(0,clock.deadline===null?clock.remainingMs:clock.deadline-now);
export const running=(ms,now)=>({deadline:now+ms,remainingMs:ms});
export const paused=clock=>({deadline:null,remainingMs:clock.remainingMs});
export function stopClock(s,ctx){return !s.clock||s.clock.deadline===null?s:{...s,clock:{deadline:null,remainingMs:clockLeft(s.clock,ctx.now)}};}
export function validClock(clock,max,runningAllowed=true){
  return clock&&Number.isFinite(clock.remainingMs)&&clock.remainingMs>=0&&clock.remainingMs<=max&&
   (clock.deadline===null||(runningAllowed&&Number.isFinite(clock.deadline)&&clock.deadline>=0));
}
export function btn(type,text,value='',style='primary',playerId=null){
 return '<button type="button" class="extra-'+style+'" data-action="extra-act" data-extra-type="'+esc(type)+'"'+(value!==''?' data-value="'+esc(value)+'"':'')+(playerId!==null?' data-player-id="'+esc(playerId)+'"':'')+'>'+esc(text)+'</button>';
}
export const grid=(...buttons)=>'<div class="extra-grid">'+buttons.join('')+'</div>';
export const note=t=>'<p class="extra-lead">'+esc(t)+'</p>';
export const face=t=>'<div class="extra-card"><h2 class="extra-card-title">'+esc(t)+'</h2></div>';
export const title=t=>'<h2>'+esc(t)+'</h2>';
export const stats=(...pairs)=>'<div class="extra-grid">'+pairs.map(([value,name])=>'<div class="extra-stat"><strong>'+esc(value)+'</strong><span>'+esc(name)+'</span></div>').join('')+'</div>';
export function choices(type,options,chosen){return grid(...options.map(([value,text])=>'<button type="button" class="extra-choice'+(value===chosen?' is-selected':'')+'" aria-pressed="'+(value===chosen)+'" data-action="extra-act" data-extra-type="'+esc(type)+'" data-value="'+esc(value)+'">'+esc(text)+'</button>'));}
export const clockFace='<div class="extra-stat extra-timer"><span data-extra-clock></span><span>Осталось</span></div>';
export const mark=(n,m)=>'<p class="extra-lead">Ход '+esc(n)+' из '+esc(m)+'</p>';
export const rendered=(title,body,footer,step)=>({title,body,footer,step});
export const scoreList=(scores,players,ctx)=>players.map((id,i)=>'<div class="extra-stat"><strong>'+esc(label(id,ctx))+'</strong><span>'+esc(scores[i])+'</span></div>').join('');
export const validScores=(scores,n,max)=>Array.isArray(scores)&&scores.length===n&&scores.every(x=>int(x,0,max));
