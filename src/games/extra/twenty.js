import { esc } from '../../ui/dom.js?v=101';
import targets from '../../data/extra/twenty.js?v=101';
const targetIds=targets.map(x=>x.id),targetById=new Map(targets.map(x=>[x.id,x.text]));
const players=ctx=>{const seen=new Set();return (ctx?.players||[]).filter(p=>typeof p?.id==='string'&&p.id&&!seen.has(p.id)&&seen.add(p.id));};
const ids=ctx=>players(ctx).map(p=>p.id);
const label=(ctx,id)=>players(ctx).find(p=>p.id===id)?.label||'Игрок';
const opts=['yes','no','irrelevant'];
const modes=['random','own'];
const fields=['phase','round','completed','hostId','order','mode','stage','targetId','used','answers','outcome'];
const plain=s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===fields.length&&fields.every(k=>Object.hasOwn(s,k));
const number=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const sameSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&a.every(x=>typeof x==='string'&&b.includes(x));
function base(ctx,round=1,completed=0,hostId=ids(ctx)[0]??null,mode='random',used=[]){
  return {phase:'setup',round,completed,hostId,order:[],mode,stage:null,targetId:null,used,answers:[],outcome:null};
}
function create(ctx){return base(ctx);}
function validate(s,ctx){
  if(!plain(s)||!number(s.round,1,100000)||!number(s.completed,0,s.round)||!modes.includes(s.mode)||!Array.isArray(s.used)||s.used.length>targetIds.length||new Set(s.used).size!==s.used.length||!s.used.every(x=>targetById.has(x))||!Array.isArray(s.answers)||s.answers.length>20||!s.answers.every(x=>opts.includes(x))||!Array.isArray(s.order))return false;
  const roster=ids(ctx),chosen=roster.includes(s.hostId);
  if(s.phase==='setup')return s.completed===s.round-1&&(chosen||(!roster.length&&s.hostId===null))&&s.order.length===0&&s.stage===null&&s.targetId===null&&s.answers.length===0&&s.outcome===null;
  if(s.phase==='finished')return s.completed===s.round&&s.hostId===null&&s.order.length===0&&s.stage===null&&s.targetId===null&&s.used.length===0&&s.answers.length===0&&s.outcome===null;
  if(!chosen||roster.length<2||!sameSet(s.order,roster)||!(s.mode==='own'?s.targetId===null:targetById.has(s.targetId)&&s.used.includes(s.targetId)))return false;
  if(s.phase==='play')return s.completed===s.round-1&&['handoff','host-secret','questions'].includes(s.stage)&&s.answers.length<20&&s.outcome===null;
  if(s.phase==='result')return s.completed===s.round&&['answer-hidden','revealed'].includes(s.stage)&&(s.outcome==='solved'||s.outcome==='gaveup'&&s.answers.length<20||s.outcome==='limit'&&s.answers.length===20);
  return false;
}
function pick(used,ctx,exclude=null){
  let history=used;
  let candidates=targetIds.filter(x=>x!==exclude&&!history.includes(x));
  if(!candidates.length){history=[];candidates=targetIds.filter(x=>x!==exclude);}
  const raw=ctx?.random?.(),n=Number.isFinite(raw)?Math.max(0,Math.min(0.999999999,raw)):0;
  const targetId=candidates[Math.floor(n*candidates.length)];
  return {targetId,used:[...history,targetId]};
}
function result(s,outcome){return {...s,phase:'result',stage:'answer-hidden',outcome,completed:s.round};}
function conceal(s,ctx){
  if(!validate(s,ctx))return create(ctx);
  if(s.phase==='play'&&s.stage==='host-secret')return {...s,stage:'handoff'};
  if(s.phase==='result'&&s.stage==='revealed')return {...s,stage:'answer-hidden'};
  return s;
}
function reduce(s,a={},ctx){
  if(!validate(s,ctx))return create(ctx);
  if(a.type==='conceal')return conceal(s,ctx);
  if(s.phase==='setup'){
    if(a.type==='host'&&ids(ctx).includes(a.playerId))return {...s,hostId:a.playerId};
    if(a.type==='mode'&&modes.includes(a.value))return {...s,mode:a.value};
    if(a.type==='start'&&ids(ctx).length>=2&&s.hostId)return {...s,phase:'play',stage:'handoff',order:ids(ctx),...(s.mode==='random'?pick(s.used,ctx):{})};
  }
  if(s.phase==='play'){
    if(s.stage==='handoff'&&a.type==='private-ready'&&a.playerId===s.hostId)return {...s,stage:'host-secret'};
    if(s.stage==='host-secret'&&a.type==='change-target'&&s.mode==='random'&&s.answers.length===0&&a.playerId===s.hostId)return {...s,...pick(s.used,ctx,s.targetId)};
    if(s.stage==='host-secret'&&a.type==='ready'&&a.playerId===s.hostId)return {...s,stage:'questions'};
    if(s.stage==='questions'){
      if(a.type==='recall'&&s.mode==='random')return {...s,stage:'handoff'};
      if(a.type==='undo'&&s.answers.length)return {...s,answers:s.answers.slice(0,-1)};
      if(a.type==='solved'||a.type==='giveup')return result(s,a.type==='solved'?'solved':'gaveup');
      const answer=typeof a.type==='string'&&a.type.startsWith('answer-')?a.type.slice(7):'';
      if(opts.includes(answer)&&String(a.value)===String(s.answers.length)){
        const next={...s,answers:[...s.answers,answer]};
        return next.answers.length===20?result(next,'limit'):next;
      }
    }
  }
  if(s.phase==='result'){
    if(a.type==='solved'&&s.outcome==='limit'&&s.stage==='answer-hidden')return {...s,outcome:'solved'};
    if(a.type==='undo'&&s.outcome==='limit'&&s.stage==='answer-hidden')return {...s,phase:'play',stage:'questions',answers:s.answers.slice(0,-1),outcome:null,completed:s.round-1};
    if(a.type==='reveal'&&s.stage==='answer-hidden')return {...s,stage:'revealed'};
    if(a.type==='next'&&s.stage==='revealed'&&s.round<100000){
      return base(ctx,s.round+1,s.completed,s.order[(s.order.indexOf(s.hostId)+1)%s.order.length],s.mode,s.used);
    }
    if(a.type==='finish')return {...base(ctx,s.round,s.completed,null,s.mode,[]),phase:'finished'};
  }
  if(s.phase==='finished'&&a.type==='restart')return create(ctx);
  return s;
}
const btn=(type,text,css='extra-secondary',{value,playerId,disabled=false,pressed}={})=>
  '<button type="button" class="'+css+'" data-action="extra-act" data-extra-type="'+esc(type)+'"'+
  (value!==undefined?' data-value="'+esc(value)+'"':'')+(playerId!==undefined?' data-player-id="'+esc(playerId)+'"':'')+
  (pressed!==undefined?' aria-pressed="'+pressed+'"':'')+(disabled?' disabled':'')+'>'+esc(text)+'</button>';
const answerLabel={yes:'Да',no:'Нет',irrelevant:'Неважно'};
function view(s,ctx){
  const who=esc(label(ctx,s.hostId));
  if(s.phase==='setup'){
    const roster=players(ctx);
    return {title:'20 вопросов',body:'<p class="extra-lead">Угадайте, что загадал ведущий, за 20 вопросов.</p><h3>Ведущий</h3><div class="extra-grid">'+roster.map(p=>btn('host',p.label||'Игрок','extra-choice',{playerId:p.id,pressed:p.id===s.hostId})).join('')+'</div><h3>Загадка</h3><div class="extra-grid">'+btn('mode','Случайная','extra-choice',{value:'random',pressed:s.mode==='random'})+btn('mode','Своя','extra-choice',{value:'own',pressed:s.mode==='own'})+'</div>'+
      (roster.length<2?'<p role="status">Нужно хотя бы 2 игрока.</p>':''),
      footer:btn('start',s.completed?'Начать раунд '+s.round:'Начать','extra-primary',{disabled:roster.length<2})};
  }
  if(s.phase==='play'){
    if(s.stage==='handoff')return {title:'Только ведущий',body:'<p class="extra-lead">Передайте телефон игроку</p><div class="extra-card">'+who+'</div><p>Остальные не смотрят.</p>',footer:btn('private-ready','Я готов(а)','extra-primary',{playerId:s.hostId})};
    if(s.stage==='host-secret')return {title:'Загадка ведущего',
      body:s.mode==='random'?'<div class="extra-card" data-extra-secret>'+esc(targetById.get(s.targetId))+'</div><p>Запомни слово. Не показывай остальным.</p>':'<p class="extra-lead">Придумай предмет или живое существо. Не нужно записывать ответ.</p>',
      footer:btn('ready','Готово','extra-primary',{playerId:s.hostId})+(s.mode==='random'&&s.answers.length===0?btn('change-target','Другая загадка','extra-secondary',{playerId:s.hostId}):'')};
    const last=s.answers.at(-1);
    return {title:'Задавайте вопросы',body:'<p class="extra-stat">Вопросы: '+s.answers.length+' / 20</p><p class="extra-lead">'+who+' отвечает на каждый вопрос.</p><div class="extra-grid">'+opts.map(o=>btn('answer-'+o,answerLabel[o],'extra-choice',{value:s.answers.length})).join('')+'</div>'+
      (last?'<p role="status">Последний ответ: '+answerLabel[last]+'</p>':'')+'<div class="extra-grid">'+btn('undo','Отменить ответ','extra-secondary',{disabled:!last})+(s.mode==='random'?btn('recall','Напомнить ведущему'):'')+'</div>',
      footer:btn('solved','Угадали','extra-primary')+btn('giveup','Сдаться')};
  }
  if(s.phase==='result'){
    const message=s.outcome==='solved'?'Угадали!':s.outcome==='limit'?'Вопросы закончились':'Не угадали';
    let body='<p class="extra-lead">'+message+'</p><p class="extra-stat">Вопросов: '+s.answers.length+' / 20</p>';
    if(s.outcome==='limit'&&s.stage==='answer-hidden')body+='<p>Угадали на последнем вопросе?</p>';
    if(s.stage==='revealed')body+=s.mode==='random'?'<div class="extra-card" data-extra-secret>'+esc(targetById.get(s.targetId))+'</div>':'<div class="extra-card">Ведущий, назови разгадку.</div>';
    return {title:'Итог раунда',body,footer:s.stage==='answer-hidden'?
      (s.outcome==='limit'?btn('solved','Угадали','extra-primary')+btn('undo','Отменить последний ответ'):'')+btn('reveal',s.mode==='random'?'Показать разгадку':'Назвать разгадку',s.outcome==='limit'?'extra-secondary':'extra-primary')+btn('finish','Закончить'):
      btn('next','Следующий ведущий','extra-primary',{disabled:s.round===100000})+btn('finish','Закончить')};
  }
  return {title:'Игра окончена',body:'<div class="extra-card">Раундов: '+s.completed+'</div>',footer:btn('restart','Сыграть снова','extra-primary')};
}
function render(state,ctx){const s=validate(state,ctx)?state:create(ctx);return {step:s.stage||s.phase,...view(s,ctx)};}
export default {id:'twenty',title:'20 вопросов',subtitle:'Угадай загаданный предмет',minPlayers:2,rules:['Ведущий загадывает предмет или живое существо либо получает случайное слово.','Остальные задают вопросы. Ведущий отвечает только «да», «нет» или «неважно».','Угадайте загадку за 20 вопросов. Ведущий подтверждает правильный ответ.'],create,reduce,render,validate,conceal};
