import { esc } from '../../ui/dom.js?v=101';

// The three facts are spoken aloud. Only the hidden number and an aggregate
// count live in the current round; no personal stories or individual votes.
const players=ctx=>{
  const seen=new Set();
  return (ctx?.players||[]).filter(p=>typeof p?.id==='string'&&p.id&&!seen.has(p.id)&&seen.add(p.id));
};
const ids=ctx=>players(ctx).map(p=>p.id);
const label=(ctx,id)=>players(ctx).find(p=>p.id===id)?.label||'Игрок';
const fields=['phase','round','completed','speakerId','order','stage','lie','voterIndex','correct'];
const plain=s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===fields.length&&fields.every(k=>Object.hasOwn(s,k));
const number=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const option=v=>v==='1'||v===1?1:v==='2'||v===2?2:v==='3'||v===3?3:null;
const sameSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&a.every(x=>typeof x==='string'&&b.includes(x));
const base=(ctx,round=1,completed=0,speakerId=ids(ctx)[0]??null)=>({phase:'setup',round,completed,speakerId,order:[],stage:null,lie:null,voterIndex:0,correct:0});
function create(ctx){return base(ctx);}
function validate(s,ctx){
  if(!plain(s)||!number(s.round,1,100000)||!number(s.completed,0,s.round)||!Array.isArray(s.order))return false;
  const roster=ids(ctx),chosen=roster.includes(s.speakerId);
  if(s.phase==='setup')return s.completed===s.round-1&&(chosen||(!roster.length&&s.speakerId===null))&&s.order.length===0&&s.stage===null&&s.lie===null&&s.voterIndex===0&&s.correct===0;
  if(s.phase==='finished')return s.completed===s.round&&s.speakerId===null&&s.order.length===0&&s.stage===null&&s.lie===null&&s.voterIndex===0&&s.correct===0;
  if(!chosen||roster.length<2||!sameSet(s.order,roster)||!number(s.voterIndex,0,s.order.length-1)||!number(s.correct,0,s.voterIndex))return false;
  if(s.phase==='result')return s.completed===s.round&&['waiting-reveal','revealed'].includes(s.stage)&&number(s.lie,1,3)&&s.voterIndex===s.order.length-1;
  if(s.phase!=='play'||s.completed!==s.round-1)return false;
  if(['handoff','choose'].includes(s.stage))return s.lie===null&&s.voterIndex===0&&s.correct===0;
  if(s.stage==='tell')return number(s.lie,1,3)&&s.voterIndex===0&&s.correct===0;
  return ['voter-handoff','vote'].includes(s.stage)&&number(s.lie,1,3)&&s.voterIndex<s.order.length-1;
}
const voters=s=>s.order.filter(id=>id!==s.speakerId);
function conceal(s,ctx){
  if(!validate(s,ctx))return create(ctx);
  if(s.phase==='play'&&s.stage==='choose')return {...s,stage:'handoff'};
  if(s.phase==='play'&&s.stage==='vote')return {...s,stage:'voter-handoff'};
  if(s.phase==='result'&&s.stage==='revealed')return {...s,stage:'waiting-reveal'};
  return s;
}
function reduce(s,a={},ctx){
  if(!validate(s,ctx))return create(ctx);
  if(a.type==='conceal')return conceal(s,ctx);
  if(s.phase==='setup'){
    if(a.type==='speaker'&&ids(ctx).includes(a.playerId))return {...s,speakerId:a.playerId};
    if(a.type==='start'&&ids(ctx).length>=2&&s.speakerId)return {...s,phase:'play',stage:'handoff',order:ids(ctx)};
  }
  if(s.phase==='play'){
    if(s.stage==='handoff'&&a.type==='private-ready'&&a.playerId===s.speakerId)return {...s,stage:'choose'};
    if(s.stage==='choose'&&a.type==='lie'&&a.playerId===s.speakerId&&option(a.value)!==null)return {...s,stage:'tell',lie:option(a.value)};
    if(s.stage==='tell'&&a.type==='story-done')return {...s,stage:'voter-handoff'};
    const voter=voters(s)[s.voterIndex];
    if(s.stage==='voter-handoff'&&a.type==='voter-ready'&&a.playerId===voter)return {...s,stage:'vote'};
    if(s.stage==='vote'&&a.type==='vote'&&a.playerId===voter&&option(a.value)!==null){
      const voterIndex=s.voterIndex+1,correct=s.correct+(option(a.value)===s.lie?1:0);
      if(voterIndex===voters(s).length)return {...s,phase:'result',stage:'waiting-reveal',voterIndex,correct,completed:s.round};
      return {...s,stage:'voter-handoff',voterIndex,correct};
    }
  }
  if(s.phase==='result'){
    if(a.type==='reveal'&&s.stage==='waiting-reveal')return {...s,stage:'revealed'};
    if(a.type==='next'&&s.stage==='revealed'&&s.round<100000){
      const i=s.order.indexOf(s.speakerId);
      return base(ctx,s.round+1,s.completed,s.order[(i+1)%s.order.length]);
    }
    if(a.type==='finish')return {...base(ctx,s.round,s.completed,null),phase:'finished'};
  }
  if(s.phase==='finished'&&a.type==='restart')return create(ctx);
  return s;
}
const btn=(type,text,css='extra-secondary',{value,playerId,disabled=false,pressed}={})=>
  '<button type="button" class="'+css+'" data-action="extra-act" data-extra-type="'+esc(type)+'"'+
  (value!==undefined?' data-value="'+esc(value)+'"':'')+(playerId!==undefined?' data-player-id="'+esc(playerId)+'"':'')+
  (pressed!==undefined?' aria-pressed="'+pressed+'"':'')+(disabled?' disabled':'')+'>'+esc(text)+'</button>';
const numberChoices=(type,who)=>'<div class="extra-grid">'+[1,2,3].map(n=>btn(type,'Факт '+n,'extra-choice',{value:n,playerId:who})).join('')+'</div>';
function view(s,ctx){
  const who=esc(label(ctx,s.speakerId));
  if(s.phase==='setup'){
    const roster=players(ctx);
    return {title:'Две правды и ложь',
      body:'<p class="extra-lead">Расскажи два правдивых факта о себе и один выдуманный. Остальные угадают ложь.</p>'+
      '<h3>Кто рассказывает?</h3><div class="extra-grid">'+roster.map(p=>btn('speaker',p.label||'Игрок','extra-choice',{playerId:p.id,pressed:p.id===s.speakerId})).join('')+'</div>'+
      (roster.length<2?'<p role="status">Нужно хотя бы 2 игрока.</p>':''),
      footer:btn('start',s.completed?'Начать раунд '+s.round:'Начать','extra-primary',{disabled:roster.length<2})};
  }
  if(s.phase==='play'){
    if(s.stage==='handoff')return {title:'Секрет рассказчика',body:'<p class="extra-lead">Передайте телефон игроку</p><div class="extra-card">'+who+'</div><p>Остальные не смотрят.</p>',footer:btn('private-ready','Я готов(а)','extra-primary',{playerId:s.speakerId})};
    if(s.stage==='choose')return {title:'Только рассказчик',body:'<p class="extra-lead">Какой из трёх фактов будет ложью?</p>'+numberChoices('lie',s.speakerId),footer:''};
    if(s.stage==='tell')return {title:'Расскажи три факта',body:'<div class="extra-card">'+who+'</div><p class="extra-lead">Озвучь все три факта по порядку, не раскрывая ложь.</p>',footer:btn('story-done','Рассказал(а)','extra-primary')};
    const voter=voters(s)[s.voterIndex],name=esc(label(ctx,voter));
    if(s.stage==='voter-handoff')return {title:'Кто угадывает?',body:'<p class="extra-stat">'+(s.voterIndex+1)+' / '+voters(s).length+'</p><div class="extra-card">'+name+'</div><p>Передайте телефон этому игроку.</p>',footer:btn('voter-ready','Выбрать ложь','extra-primary',{playerId:voter})};
    return {title:'Какой факт — ложь?',body:'<p class="extra-stat">'+(s.voterIndex+1)+' / '+voters(s).length+'</p><div class="extra-card">'+name+'</div>'+numberChoices('vote',voter),footer:''};
  }
  if(s.phase==='result'){
    if(s.stage==='waiting-reveal')return {title:'Все выбрали',body:'<p class="extra-lead">Ответы готовы. Теперь можно раскрыть ложь.</p>',footer:btn('reveal','Показать результат','extra-primary')+btn('finish','Закончить')};
    return {title:'Итог раунда',body:'<p class="extra-lead">Ложь</p><div class="extra-card" data-extra-secret>Факт '+s.lie+'</div><p class="extra-stat">Угадали: '+s.correct+' из '+voters(s).length+'</p>',footer:btn('next','Следующий рассказчик','extra-primary',{disabled:s.round===100000})+btn('finish','Закончить')};
  }
  return {title:'Игра окончена',body:'<div class="extra-card">Раундов: '+s.completed+'</div><p>Секреты и ответы очищены.</p>',footer:btn('restart','Сыграть снова','extra-primary')};
}
function render(state,ctx){const s=validate(state,ctx)?state:create(ctx);return {step:s.stage||s.phase,...view(s,ctx)};}
export default {id:'truths',title:'Две правды и ложь',subtitle:'Угадай выдуманный факт',minPlayers:2,rules:['Рассказчик придумывает два правдивых факта о себе и один выдуманный.','Он выбирает номер лжи на телефоне и рассказывает все три факта по порядку.','Остальные по очереди выбирают ложь. После всех ответов откройте результат.'],create,reduce,render,validate,conceal};
