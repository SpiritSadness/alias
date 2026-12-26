import cards from '../../data/extra/who.js?v=101';
import {ids,int,label,validIds,validBag,draw,esc,btn,grid,note,face,stats,choices,mark,rendered,validScores} from './party-a-kit.js?v=97';
const minPlayers=3,numbers=[4,6,8];
function create(ctx){return {phase:'setup',step:'setup',ids:ids(ctx),rounds:6,turn:0,bag:[],last:null,card:null,seat:0,counts:ids(ctx).map(()=>0),abstained:0};}
function begin(s,ctx){const [card,bag]=draw(s.bag,s.last,cards.length,ctx);return {...s,phase:'play',step:'question',card,bag,last:card,seat:0,counts:s.ids.map(()=>0),abstained:0};}
function conceal(s){return s.step==='vote'?{...s,step:'pass'}:s;}
function reduce(s,a,ctx){
 if(a.type==='conceal')return conceal(s);
 if(s.phase==='setup'){
  if(['rounds','questions'].includes(a.type)&&numbers.includes(Number(a.value)))return {...s,rounds:Number(a.value)};
  if(a.type==='start'&&s.ids.length>=minPlayers)return begin(s,ctx);
 }
 if(s.phase==='play'){
  if(s.step==='question'){
   if(a.type==='skip')return begin(s,ctx);
   if(a.type==='poll')return {...s,step:'pass'};
  }
  if(s.step==='pass'&&a.type==='ballot')return {...s,step:'vote'};
  if(s.step==='vote'&&(a.type==='abstain'||a.type==='cast'&&s.ids.includes(a.playerId))){
   const counts=[...s.counts],seat=s.seat+1,done=seat===s.ids.length;
   if(a.type==='cast')counts[s.ids.indexOf(a.playerId)]++;
   return {...s,seat,counts,abstained:s.abstained+Number(a.type==='abstain'),phase:done?'result':'play',step:done?'result':'pass'};
  }
 }
 if(s.phase==='result'&&a.type==='next'){
  if(s.turn+1>=s.rounds)return {...s,phase:'finished',step:'finished',card:null,seat:0,counts:s.ids.map(()=>0),abstained:0};
  return begin({...s,turn:s.turn+1},ctx);
 }
 if(s.phase==='finished'&&a.type==='again')return {...create(ctx),bag:s.bag,last:s.last,rounds:s.rounds};
 return s;
}
function validate(s,ctx){
 if(!s||!validIds(s.ids,ctx)||s.ids.length<minPlayers||!numbers.includes(s.rounds)||!int(s.turn,0,s.rounds-1)||!validBag(s.bag,cards.length,s.card)||!(s.last===null||int(s.last,0,cards.length-1))||
 !int(s.seat,0,s.ids.length)||!int(s.abstained,0,s.seat)||!validScores(s.counts,s.ids.length,s.seat)||s.counts.reduce((a,b)=>a+b,s.abstained)!==s.seat)return false;
 if(s.phase==='setup'||s.phase==='finished')return s.step===s.phase&&s.card===null&&s.seat===0&&(s.phase==='finished'||s.turn===0);
 if(!int(s.card,0,cards.length-1)||s.card!==s.last)return false;
 if(s.phase==='result')return s.step==='result'&&s.seat===s.ids.length;
 if(s.phase!=='play')return false;
 if(s.step==='question')return s.seat===0;
 return ['pass','vote'].includes(s.step)&&s.seat<s.ids.length;
}
function render(s,ctx){
 const progress=mark(s.turn+1,s.rounds);
 if(s.phase==='setup')return rendered('Кто из нас?',note('Узнайте, насколько по-разному вы видите вашу компанию. Каждый голосует тайно, а в конце видны только общие результаты.')+note('Вопросов')+choices('questions',numbers.map(n=>[n,String(n)]),s.rounds),btn('start','Начать игру'),'setup');
 if(s.phase==='finished')return rendered('Спасибо за игру!',face('Вот и познакомились ещё лучше')+note('Никто не видит историю индивидуальных голосов.'),btn('again','Сыграть ещё'),'finished');
 if(s.phase==='result'){
   const max=Math.max(...s.counts),leaders=s.ids.filter((id,i)=>s.counts[i]===max);
   const headline=max?(leaders.length===1?label(leaders[0],ctx):leaders.map(id=>label(id,ctx)).join(' и ')):'Все воздержались';
   const scores=s.ids.map((id,i)=>'<div class="extra-stat"><strong>'+esc(label(id,ctx))+'</strong><span>'+s.counts[i]+'</span></div>').join('');
   return rendered('Результат',progress+note(cards[s.card])+face(headline)+scores+(s.abstained?note('Воздержались: '+s.abstained):''),
     btn('next',s.turn+1===s.rounds?'Завершить':'Следующий вопрос'),'result');
 }
 if(s.step==='question')return rendered('Кто из нас?',progress+face(cards[s.card]),grid(btn('skip','Другой вопрос','','secondary'),btn('poll','Голосовать')),'question');
 if(s.step==='pass')return rendered('Передайте телефон',progress+note('Смотрит: '+label(s.ids[s.seat],ctx))+face('Остальные отводят взгляд'),btn('ballot','Открыть мой голос'),'pass');
 // No intermediate counts or previously selected player in the DOM.
 return rendered('Твой выбор',note(cards[s.card])+grid(...s.ids.map(id=>btn('cast',label(id,ctx),'','choice',id))),btn('abstain','Воздержаться','','secondary'),'vote');
}
export default {id:'who',title:'Кто из нас?',subtitle:'Познайте компанию',minPlayers,rules:['Прочитайте вопрос всей компанией. Если он не подходит, возьмите другой.','Каждый по очереди передаёт телефон и голосует тайно за любого игрока, включая себя, или воздерживается.','В конце показываются только суммарные голоса. Ничья — обычный исход. Цель не победа, а веселое обсуждение.'],create,reduce,render,validate,conceal};
