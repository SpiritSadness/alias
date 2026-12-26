import cards from '../../data/extra/five.js?v=101';
import {ids,int,label,validIds,validBag,draw,running,stopClock,clockLeft,validClock,btn,grid,note,face,stats,choices,clockFace,mark,rendered,scoreList,validScores} from './party-a-kit.js?v=97';
const TURN_MS=5000, rounds=[1,2,3], minPlayers=2;
function create(ctx){return {phase:'setup',step:'setup',ids:ids(ctx),rounds:2,turn:0,bag:[],card:null,last:null,scores:ids(ctx).map(()=>0),clock:null,success:null};}
function begin(s,ctx){const [card,bag]=draw(s.bag,s.last,cards.length,ctx);return {...s,phase:'play',step:'pass',card,bag,last:card,clock:null,success:null};}
function record(s,win){const scores=[...s.scores];scores[s.turn%s.ids.length]+=Number(win);return {...s,phase:'result',step:'result',clock:null,scores,success:win};}
function conceal(s,ctx){return s.step==='read'?{...s,step:'pass'}:stopClock(s,ctx);}
function reduce(s,a,ctx){
 if(a.type==='conceal')return conceal(s,ctx);
 if(s.phase==='setup'){
  if(['circles','rounds'].includes(a.type)&&rounds.includes(Number(a.value)))return {...s,rounds:Number(a.value)};
  if(a.type==='start'&&s.ids.length>=minPlayers)return begin(s,ctx);
 }
 if(s.phase==='play'){
  if(s.step==='pass'&&a.type==='peek')return {...s,step:'read'};
  if(s.step==='read'&&a.type==='go')return {...s,step:'countdown',clock:running(TURN_MS,ctx.now)};
  if(s.step==='countdown'){
   if(a.type==='pause')return stopClock(s,ctx);
   if(a.type==='answered'&&s.clock.deadline!==null&&clockLeft(s.clock,ctx.now)>0)return {...s,step:'judge',clock:null};
   if(a.type==='resume'&&s.clock.deadline===null)return s.clock.remainingMs>0?{...s,clock:running(s.clock.remainingMs,ctx.now)}:{...s,step:'judge',clock:null};
   if(a.type==='timeout'&&s.clock.deadline!==null&&clockLeft(s.clock,ctx.now)===0)return {...s,step:'judge',clock:null};
  }
  if(s.step==='judge'&&['yes','no'].includes(a.type))return record(s,a.type==='yes');
 }
 if(s.phase==='result'&&a.type==='next'){
  if(s.turn+1>=s.rounds*s.ids.length)return {...s,phase:'finished',step:'finished',card:null,success:null};
  return begin({...s,turn:s.turn+1},ctx);
 }
 if(s.phase==='finished'&&a.type==='again')return {...create(ctx),rounds:s.rounds,bag:s.bag,last:s.last};
 return s;
}
function validate(s,ctx){
 if(!s||!validIds(s.ids,ctx)||s.ids.length<minPlayers||!rounds.includes(s.rounds)||!int(s.turn,0,s.rounds*s.ids.length-1)||!validScores(s.scores,s.ids.length,s.rounds)||!validBag(s.bag,cards.length,s.card)||!(s.last===null||int(s.last,0,cards.length-1)))return false;
 if(s.phase==='setup')return s.step==='setup'&&s.turn===0&&s.card===null&&s.clock===null&&s.success===null&&s.scores.every(x=>x===0);
 if(s.phase==='finished')return s.step==='finished'&&s.card===null&&s.clock===null&&s.success===null;
 if(!int(s.card,0,cards.length-1)||s.card!==s.last)return false;
 if(s.phase==='result')return s.step==='result'&&s.clock===null&&typeof s.success==='boolean';
 if(s.phase!=='play'||s.success!==null)return false;
 return s.step==='countdown'?validClock(s.clock,TURN_MS):['pass','read','judge'].includes(s.step)&&s.clock===null;
}
function render(s,ctx){
 const reader=label(s.ids[(s.turn+1)%s.ids.length],ctx),player=label(s.ids[s.turn%s.ids.length],ctx);
 const progress=mark(s.turn+1,s.rounds*s.ids.length);
 if(s.phase==='setup')return rendered('5 секунд',note('Назови три примера за 5 секунд. Три верных примера вовремя — очко. Все играют поровну.')+note('Кругов по компании')+choices('circles',rounds.map(n=>[n,String(n)]),s.rounds),btn('start','Начать игру'),'setup');
 if(s.phase==='finished')return rendered('Итог игры',scoreList(s.scores,s.ids,ctx),btn('again','Сыграть ещё'),'finished');
 if(s.phase==='result')return rendered('Итог хода',progress+face(s.success?'Успели!':'Не засчитано')+stats([player,'Игрок'],[s.scores[s.turn%s.ids.length],'Очков']),btn('next',s.turn+1===s.rounds*s.ids.length?'Итоги игры':'Следующий ход'),'result');
 if(s.step==='pass')return rendered('Передайте телефон',progress+note('Читает: '+reader)+face('Отвечает: '+player)+note('Отвечающий не смотрит на карточку.'),btn('peek','Открыть вопрос'),'pass');
 if(s.step==='read')return rendered('Назови три',progress+face(cards[s.card])+note('Прочитайте карточку вслух, затем запустите таймер.'),btn('go','5 секунд'),'read');
 if(s.step==='judge')return rendered('Успели назвать три?',face(cards[s.card])+note('Засчитайте ответ, если игрок назвал три подходящих примера до сигнала.'),grid(btn('no','Нет','','danger'),btn('yes','Да')),'judge');
 return rendered('Назови три',face(cards[s.card])+clockFace,s.clock.deadline===null?btn('resume','Продолжить'):grid(btn('pause','Пауза','','secondary'),btn('answered','Ответили')),'countdown');
}
export default {id:'five',title:'5 секунд',subtitle:'Назови три вещи',minPlayers,rules:['Следующий игрок читает карточку вслух. Отвечающий не подглядывает.','Таймер начинается после чтения. Назови три подходящих примера за 5 секунд.','Компания решает, верны ли ответы; за успех — очко. После одинакового количества ходов побеждает игрок с большим счётом.'],create,reduce,render,validate,conceal};
