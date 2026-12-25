import { esc } from '../../ui/dom.js?v=93';
import seeds from '../../data/extra/assoc.js?v=97';
const durations=[10,15,30],modes=['random','own'],MAX=200;
const players=ctx=>{const seen=new Set();return (ctx?.players||[]).filter(p=>typeof p?.id==='string'&&p.id&&!seen.has(p.id)&&seen.add(p.id));};
const ids=ctx=>players(ctx).map(p=>p.id);
const label=(ctx,id)=>players(ctx).find(p=>p.id===id)?.label||'Игрок';
const fields=['phase','stage','duration','seedMode','order','turn','chain','clock','error','reason','total'];
const plain=s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===fields.length&&fields.every(k=>Object.hasOwn(s,k));
const number=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const sameSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&a.every(x=>typeof x==='string'&&b.includes(x));
const now=ctx=>Number.isFinite(ctx?.now)?Math.max(0,ctx.now):0;
function parseWord(value){
  if(typeof value!=='string')return null;
  const text=value.normalize('NFKC').trim();
  if(text.length<1||text.length>40||!/^\p{L}[\p{L}\p{M}]*(?:[-'’]\p{L}[\p{L}\p{M}]*){0,3}$/u.test(text))return null;
  return {text,key:text.toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/’/g,"'")};
}
const base=(duration=15,seedMode='random')=>({phase:'setup',stage:null,duration,seedMode,order:[],turn:0,chain:[],clock:null,error:null,reason:null,total:0});
function create(ctx){return base();}
const clockOk=(c,max)=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===2&&Object.hasOwn(c,'deadline')&&Object.hasOwn(c,'remainingMs')&&Number.isFinite(c.remainingMs)&&c.remainingMs>0&&c.remainingMs<=max&&(c.deadline===null||Number.isFinite(c.deadline)&&c.deadline>=0);
function validate(s,ctx){
  if(!plain(s)||!durations.includes(s.duration)||!modes.includes(s.seedMode)||!Array.isArray(s.chain)||s.chain.length>MAX+1||!Array.isArray(s.order)||!number(s.turn,0,Math.max(0,s.order.length-1))||!number(s.total,0,MAX))return false;
  const parsed=s.chain.map(w=>typeof w==='string'?parseWord(w):null);
  if(parsed.some((x,i)=>!x||x.text!==s.chain[i])||new Set(parsed.map(x=>x.key)).size!==parsed.length)return false;
  if(s.phase==='setup')return s.stage===null&&s.order.length===0&&s.turn===0&&s.chain.length===0&&s.clock===null&&[null,'seed'].includes(s.error)&&s.reason===null&&s.total===0;
  if(s.phase==='finished')return s.stage===null&&s.order.length===0&&s.turn===0&&s.chain.length===0&&s.clock===null&&s.error===null&&s.reason===null;
  const roster=ids(ctx);
  if(roster.length<2||!sameSet(s.order,roster)||s.chain.length<1||s.total!==s.chain.length-1||s.turn!==s.total%s.order.length)return false;
  if(s.phase==='play')return ['ready','writing','paused'].includes(s.stage)&&clockOk(s.clock,s.duration*1000)&&
    (s.stage==='ready'?s.clock.deadline===null&&s.clock.remainingMs===s.duration*1000&&s.error===null:
      s.stage==='paused'?s.clock.deadline===null&&s.error===null:
        s.clock.deadline!==null&&[null,'invalid','repeat'].includes(s.error))&&s.reason===null&&s.total<MAX;
  if(s.phase==='result')return s.stage===null&&s.clock===null&&s.error===null&&['time','stop','limit'].includes(s.reason)&&(s.reason==='limit')===(s.total===MAX);
  return false;
}
const current=s=>s.order[s.turn];
const remaining=(s,ctx)=>s.clock.deadline===null?s.clock.remainingMs:Math.min(s.clock.remainingMs,Math.max(0,s.clock.deadline-now(ctx)));
const complete=(s,reason)=>({...s,phase:'result',stage:null,clock:null,error:null,reason});
const begin=(s,ctx,ms)=>({...s,stage:'writing',error:null,clock:{deadline:now(ctx)+ms,remainingMs:ms}});
function conceal(s,ctx){
  if(!validate(s,ctx))return create(ctx);
  if(s.phase==='play'&&s.stage==='writing'){
    const left=remaining(s,ctx);
    return left<=0?complete(s,'time'):{...s,stage:'paused',error:null,clock:{deadline:null,remainingMs:left}};
  }
  return s;
}
function reduce(s,a={},ctx){
  if(!validate(s,ctx))return create(ctx);
  if(a.type==='conceal')return conceal(s,ctx);
  if(s.phase==='setup'){
    if(a.type==='duration'&&durations.includes(Number(a.value)))return {...s,duration:Number(a.value)};
    if(a.type==='seed-mode'&&modes.includes(a.value))return {...s,seedMode:a.value,error:null};
    if(a.type==='start'&&ids(ctx).length>=2){
      const raw=ctx?.random?.(),n=Number.isFinite(raw)?Math.max(0,Math.min(0.999999999,raw)):0;
      const word=s.seedMode==='own'?parseWord(a.fields?.seed):parseWord(seeds[Math.floor(n*seeds.length)]);
      if(!word)return {...s,error:'seed'};
      return {...s,phase:'play',stage:'ready',order:ids(ctx),chain:[word.text],clock:{deadline:null,remainingMs:s.duration*1000},error:null};
    }
  }
  if(s.phase==='play'){
    if(s.stage==='writing'&&remaining(s,ctx)<=0)return complete(s,'time');
    if(a.type==='timeout')return s;
    if(a.type==='stop')return complete(s,'stop');
    if(s.stage==='ready'&&a.type==='ready'&&a.playerId===current(s))return begin(s,ctx,s.duration*1000);
    if(s.stage==='paused'&&a.type==='resume'&&a.playerId===current(s))return begin(s,ctx,s.clock.remainingMs);
    if(s.stage==='writing'&&a.type==='pause')return conceal(s,ctx);
    if(s.stage==='writing'&&a.type==='add'&&a.playerId===current(s)&&String(a.value)===String(s.chain.length)){
      const word=parseWord(a.fields?.word);
      if(!word)return {...s,error:'invalid'};
      if(s.chain.some(x=>parseWord(x).key===word.key))return {...s,error:'repeat'};
      const chain=[...s.chain,word.text],total=s.total+1,turn=(s.turn+1)%s.order.length;
      const next={...s,chain,total,turn,error:null};
      return total===MAX?complete(next,'limit'):{...next,stage:'ready',clock:{deadline:null,remainingMs:s.duration*1000}};
    }
  }
  if(s.phase==='result'){
    if(a.type==='retry')return base(s.duration,s.seedMode);
    if(a.type==='finish')return {...base(s.duration,s.seedMode),phase:'finished',total:s.total};
  }
  if(s.phase==='finished'&&a.type==='restart')return base(s.duration,s.seedMode);
  return s;
}
const btn=(type,text,css='extra-secondary',{value,playerId,disabled=false,pressed}={})=>
  '<button type="button" class="'+css+'" data-action="extra-act" data-extra-type="'+esc(type)+'"'+
  (value!==undefined?' data-value="'+esc(value)+'"':'')+(playerId!==undefined?' data-player-id="'+esc(playerId)+'"':'')+
  (pressed!==undefined?' aria-pressed="'+pressed+'"':'')+(disabled?' disabled':'')+'>'+esc(text)+'</button>';
const input=(name,text)=>'<label class="extra-field">'+esc(text)+'<input type="text" data-extra-field="'+esc(name)+'" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="'+esc(text)+'"></label>';
const timer=(s,ctx)=>'<span data-extra-clock>'+Math.ceil(remaining(s,ctx)/1000)+'</span>';
function view(s,ctx){
  if(s.phase==='setup'){
    return {title:'Ассоциации',body:'<p class="extra-lead">Назовите слово, связанное с предыдущим. Повторяться нельзя.</p><h3>Время на слово</h3><div class="extra-grid">'+durations.map(n=>btn('duration',n+' с','extra-choice',{value:n,pressed:s.duration===n})).join('')+'</div><h3>Первое слово</h3><div class="extra-grid">'+btn('seed-mode','Случайное','extra-choice',{value:'random',pressed:s.seedMode==='random'})+btn('seed-mode','Своё','extra-choice',{value:'own',pressed:s.seedMode==='own'})+'</div>'+
      (s.seedMode==='own'?input('seed','Первое слово'):'')+(s.error==='seed'?'<p role="status">Введите одно слово без цифр и пробелов.</p>':'')+(ids(ctx).length<2?'<p role="status">Нужно хотя бы 2 игрока.</p>':''),
      footer:btn('start','Начать','extra-primary',{disabled:ids(ctx).length<2})};
  }
  if(s.phase==='play'){
    const who=current(s),stats='<p class="extra-stat">В цепочке: '+s.chain.length+'</p>',head=stats+'<p class="extra-lead">'+esc(label(ctx,who))+'</p><div class="extra-card">'+esc(s.chain.at(-1))+'</div>';
    if(s.stage==='ready')return {title:'Твой ход',body:head+'<p>Придумай ассоциацию к слову.</p>',footer:btn('ready','Начать ход','extra-primary',{playerId:who})+btn('stop','Закончить')};
    if(s.stage==='paused')return {title:'Пауза',body:head+'<p class="extra-stat">Осталось: '+timer(s,ctx)+' с</p>',footer:btn('resume','Продолжить','extra-primary',{playerId:who})+btn('stop','Закончить')};
    return {title:'Назови ассоциацию',body:head+'<p class="extra-stat">Осталось: '+timer(s,ctx)+' с</p>'+input('word','Следующее слово')+
      (s.error?'<p role="status">'+(s.error==='repeat'?'Это слово уже было. Попробуй другое.':'Введите одно слово без цифр и пробелов.')+'</p>':''),
      footer:btn('add','Добавить слово','extra-primary',{playerId:who,value:s.chain.length})+btn('pause','Пауза')+btn('stop','Не знаю')};
  }
  if(s.phase==='result'){
    const recent=s.chain.slice(-6).map(esc).join(' → ');
    const msg=s.reason==='time'?'Время вышло':s.reason==='limit'?'Отличная цепочка!':'Цепочка завершена';
    return {title:'Итог игры',body:'<p class="extra-lead">'+msg+'</p><div class="extra-card">Слов в цепочке: '+s.chain.length+'</div><p>'+ (s.chain.length>6?'… → ':'')+recent+'</p>',footer:btn('retry','Новая цепочка','extra-primary')+btn('finish','Закончить')};
  }
  return {title:'Игра окончена',body:'<div class="extra-card">Слов в цепочке: '+(s.total+1)+'</div>',footer:btn('restart','Сыграть снова','extra-primary')};
}
function render(state,ctx){const s=validate(state,ctx)?state:create(ctx);return {step:s.stage||s.phase,...view(s,ctx)};}
export default {id:'assoc',title:'Ассоциации',subtitle:'Продолжайте цепочку слов',minPlayers:2,rules:['Выберите время на ход и первое слово.','Передайте телефон по кругу. Каждый вводит одно слово, связанное с предыдущим. Повторять слова нельзя.','Цепочка заканчивается, если время вышло или игрок не придумал ассоциацию.'],create,reduce,render,validate,conceal};
