import {esc} from '../../ui/dom.js?v=101';
import cards from '../../data/extra/choice.js?v=101';
const cardById=new Map(cards.map(c=>[c.id,c]));
const topics={all:'Все темы',funny:'С улыбкой',adventure:'Приключения',fantasy:'Фантазия'};
const categories=Object.keys(topics),options=['a','b'];
const ids=ctx=>[...new Set((ctx?.players||[]).map(p=>p?.id).filter(x=>typeof x==='string'&&x))];
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&a.every(id=>b.includes(id));
const fields=['phase','category','order','cardId','used','selected','total'];
const plain=s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===fields.length&&fields.every(k=>Object.hasOwn(s,k));
const scoped=cat=>cards.filter(c=>cat==='all'||c.category===cat).map(c=>c.id);
const base=category=>({phase:'setup',category,order:[],cardId:null,used:[],selected:null,total:0});
function create(){return base('all')}
function validate(s,ctx){
 if(!plain(s)||!categories.includes(s.category)||!Number.isInteger(s.total)||s.total<0||s.total>100000||!Array.isArray(s.used)||!Array.isArray(s.order))return false;
 const pool=scoped(s.category);
 if(s.used.length>pool.length||new Set(s.used).size!==s.used.length||s.used.some(id=>!pool.includes(id)))return false;
 if(s.phase==='setup')return s.total===0&&s.order.length===0&&s.cardId===null&&s.used.length===0&&s.selected===null;
 if(s.phase==='finished')return s.total>0&&s.order.length===0&&s.cardId===null&&s.used.length===0&&s.selected===null;
 const active=s.total>=1&&ids(ctx).length>=2&&same(s.order,ids(ctx))&&pool.includes(s.cardId)&&s.used.includes(s.cardId);
 if(s.phase==='result')return active&&s.selected===null&&s.used.length===pool.length;
 return s.phase==='play'&&active&&(s.selected===null||options.includes(s.selected));
}
function draw(s,ctx){
 const pool=scoped(s.category);let used=s.used,candidates=pool.filter(x=>!used.includes(x)&&x!==s.cardId);
 if(!candidates.length){used=[];candidates=pool.filter(x=>x!==s.cardId);}
 const raw=ctx?.random?.(),n=Number.isFinite(raw)?Math.max(0,Math.min(.999999999,raw)):0;
 const cardId=candidates[Math.floor(n*candidates.length)];
 return {...s,phase:'play',cardId,used:[...used,cardId],selected:null,total:s.total+1};
}
function conceal(s,ctx){if(!validate(s,ctx))return create(ctx);return s.phase==='play'&&s.selected!==null?{...s,selected:null}:s;}
function reduce(s,a={},ctx){
 if(!validate(s,ctx))return create(ctx);
 if(a.type==='conceal')return conceal(s,ctx);
 if(s.phase==='setup'){
  if(a.type==='category'&&categories.includes(a.value))return base(a.value);
  if(a.type==='start'&&ids(ctx).length>=2)return draw({...s,order:ids(ctx)},ctx);
 }
 if(s.phase==='play'){
  if(a.type==='pick'&&options.includes(a.value))return {...s,selected:s.selected===a.value?null:a.value};
  if(a.type==='next'&&s.total<100000&&String(a.value??s.cardId)===s.cardId){
   if(s.used.length===scoped(s.category).length)return {...s,phase:'result',selected:null};
   return draw(s,ctx);
  }
  if(a.type==='finish')return {...base(s.category),phase:'finished',total:s.total};
 }
 if(s.phase==='result'){
  if(a.type==='new-cycle'&&s.total<100000)return draw({...s,used:[]},ctx);
  if(a.type==='finish')return {...base(s.category),phase:'finished',total:s.total};
 }
 if(s.phase==='finished'&&a.type==='restart')return base(s.category);
 return s;
}
const btn=(type,text,css='extra-secondary',{value,disabled=false,pressed}={})=>
 '<button type="button" class="'+css+'" data-action="extra-act" data-extra-type="'+esc(type)+'"'+(value!==undefined?' data-value="'+esc(value)+'"':'')+(pressed!==undefined?' aria-pressed="'+pressed+'"':'')+(disabled?' disabled':'')+'>'+esc(text)+'</button>';
function view(s,ctx){
 if(s.phase==='setup')return {title:'Что бы ты выбрал?',body:'<p class="extra-lead">Два необычных варианта. Выберите свой и объясните друзьям почему.</p><h3>Темы</h3><div class="extra-grid">'+categories.map(c=>btn('category',topics[c],'extra-choice',{value:c,pressed:c===s.category})).join('')+'</div>'+(ids(ctx).length<2?'<p role="status">Нужно хотя бы 2 игрока.</p>':''),footer:btn('start','Начать','extra-primary',{disabled:ids(ctx).length<2})};
 if(s.phase==='play'){
  const card=cardById.get(s.cardId);
  return {title:'Что бы ты выбрал?',body:'<p class="extra-stat">Карточка '+s.total+'</p><div class="extra-grid" style="grid-template-columns:minmax(0,1fr)">'+btn('pick',card.a,'extra-choice extra-card',{value:'a',pressed:s.selected==='a'})+'<p class="extra-stat">или</p>'+btn('pick',card.b,'extra-choice extra-card',{value:'b',pressed:s.selected==='b'})+'</div>',footer:'<div class="extra-grid">'+btn('next','Следующий вопрос','extra-primary',{value:s.cardId,disabled:s.total===100000})+btn('finish','Закончить')+'</div>'};
 }
 if(s.phase==='result')return {title:'Все карточки сыграны',body:'<p class="extra-lead">В этой теме больше нет новых вопросов.</p><div class="extra-card">Карточек: '+s.total+'</div><p>В новом цикле прежние вопросы могут встретиться снова.</p>',footer:btn('new-cycle','Новый цикл','extra-primary',{disabled:s.total===100000})+btn('finish','Закончить')};
 return {title:'Итог игры',body:'<div class="extra-card">Карточек: '+s.total+'</div><p>Здесь нет правильных и неправильных ответов.</p>',footer:btn('restart','Сыграть снова','extra-primary')};
}
function render(state,ctx){const s=validate(state,ctx)?state:create(ctx);return {step:s.phase==='result'?'cycle':s.phase,...view(s,ctx)};}
export default {id:'choice',title:'Что бы ты выбрал?',subtitle:'Два необычных варианта',minPlayers:2,rules:['Прочитайте оба необычных варианта вслух. Каждый выбирает, какой предпочёл бы, и объясняет свой ответ.','На телефоне можно отметить вариант, но это не голосование и очки не начисляются.','Когда обсудите, переходите к следующему вопросу или закончите.'],create,reduce,render,validate,conceal};
