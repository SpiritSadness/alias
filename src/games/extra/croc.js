import cards from '../../data/extra/croc.js?v=101';
import {ids,int,label,validIds,draw,validBag,running,stopClock,clockLeft,validClock,btn,grid,face,note,stats,choices,clockFace,mark,rendered} from './party-a-kit.js?v=97';
const minPlayers=2, times=[30,60,90], rounds=[1,2,3];
function create(ctx){return {phase:'setup',step:'setup',ids:ids(ctx),seconds:60,rounds:2,turn:0,bag:[],last:null,card:null,swapped:false,clock:null,score:0,success:null};}
function begin(s,ctx){const [card,bag]=draw(s.bag,s.last,cards.length,ctx);return {...s,phase:'play',step:'pass',card,bag,last:card,swapped:false,clock:null,success:null};}
function finish(s,success){return {...s,phase:'result',step:'result',clock:null,score:s.score+Number(success),success};}
function conceal(s,ctx){
 if(s.step==='secret')return {...s,step:'pass'};
 if(s.step==='reveal')return {...s,step:'result'};
 return stopClock(s,ctx);
}
function reduce(s,a,ctx){
 if(a.type==='conceal')return conceal(s,ctx);
 if(s.phase==='setup'){
  if(a.type==='seconds'&&times.includes(Number(a.value)))return {...s,seconds:Number(a.value)};
  if(['circles','rounds'].includes(a.type)&&rounds.includes(Number(a.value)))return {...s,rounds:Number(a.value)};
  if(a.type==='start'&&s.ids.length>=minPlayers)return begin(s,ctx);
 }
 if(s.phase==='play'){
  if(s.step==='pass'&&a.type==='peek')return {...s,step:'secret'};
  if(s.step==='secret'){
   if(a.type==='swap'&&!s.swapped){const [card,bag]=draw(s.bag,s.last,cards.length,ctx);return {...s,card,bag,last:card,swapped:true};}
   if(a.type==='go')return {...s,step:'countdown',clock:running(s.seconds*1000,ctx.now)};
  }
  if(s.step==='countdown'){
   if(a.type==='pause')return stopClock(s,ctx);
   if(a.type==='resume'&&s.clock.deadline===null)return s.clock.remainingMs>0?{...s,clock:running(s.clock.remainingMs,ctx.now)}:{...s,step:'judge',clock:null};
   if(a.type==='timeout'&&s.clock.deadline!==null&&clockLeft(s.clock,ctx.now)===0)return {...s,step:'judge',clock:null};
   if(a.type==='guess')return clockLeft(s.clock,ctx.now)>0?finish(s,true):{...s,step:'judge',clock:null};
   if(['skip','pass'].includes(a.type))return finish(s,false);
  }
  if(s.step==='judge'&&['yes','no'].includes(a.type))return finish(s,a.type==='yes');
 }
 if(s.phase==='result'){
  if(a.type==='reveal'&&s.step==='result')return {...s,step:'reveal'};
  if(a.type==='hide'&&s.step==='reveal')return {...s,step:'result'};
  if(a.type==='next'){
   if(s.turn+1>=s.rounds*s.ids.length)return {...s,phase:'finished',step:'finished',card:null,success:null};
   return begin({...s,turn:s.turn+1},ctx);
  }
 }
 if(s.phase==='finished'&&a.type==='again')return {...create(ctx),bag:s.bag,last:s.last,seconds:s.seconds,rounds:s.rounds};
 return s;
}
function validate(s,ctx){
 if(!s||!validIds(s.ids,ctx)||s.ids.length<minPlayers||!times.includes(s.seconds)||!rounds.includes(s.rounds)||!int(s.turn,0,s.rounds*s.ids.length-1)||!int(s.score,0,s.turn+1)||!validBag(s.bag,cards.length,s.card)||!(s.last===null||int(s.last,0,cards.length-1))||typeof s.swapped!=='boolean')return false;
 if(s.phase==='setup'||s.phase==='finished')return s.step===s.phase&&s.card===null&&s.clock===null&&s.success===null&&(s.phase==='finished'||s.turn===0&&s.score===0);
 if(!int(s.card,0,cards.length-1)||s.card!==s.last)return false;
 if(s.phase==='result')return ['result','reveal'].includes(s.step)&&s.clock===null&&typeof s.success==='boolean';
 if(s.phase!=='play'||s.success!==null)return false;
 return s.step==='countdown'?validClock(s.clock,s.seconds*1000):['pass','secret','judge'].includes(s.step)&&s.clock===null;
}
function render(s,ctx){
 const player=label(s.ids[s.turn%s.ids.length],ctx),progress=mark(s.turn+1,s.rounds*s.ids.length);
 if(s.phase==='setup')return rendered('Крокодил',note('Показывай без слов. Остальные угадывают. У компании общий счёт.')+note('Секунд на показ')+choices('seconds',times.map(n=>[n,n+' с']),s.seconds)+note('Кругов по компании')+choices('circles',rounds.map(n=>[n,String(n)]),s.rounds),btn('start','Начать игру'),'setup');
 if(s.phase==='finished')return rendered('Итог игры',face(s.score+' из '+(s.rounds*s.ids.length))+note('Столько сцен вы угадали вместе.'),btn('again','Сыграть ещё'),'finished');
 if(s.phase==='result')return rendered('Итог хода',progress+face(s.success?'Угадали!':'Не угадали')+stats([s.score,'Общий счёт'])+(s.step==='reveal'?face(cards[s.card])+btn('hide','Скрыть карточку','','secondary'):btn('reveal','Показать карточку','','secondary')),btn('next',s.turn+1===s.rounds*s.ids.length?'Итоги игры':'Следующий ход'),s.step);
 if(s.step==='pass')return rendered('Передайте телефон',progress+face('Показывает: '+player)+note('Остальные не смотрят на карточку.'),btn('peek','Открыть карточку'),'pass');
 if(s.step==='secret')return rendered('Только для тебя',progress+face(cards[s.card])+note('Не произноси слова и звуки. Засчитывается угаданный смысл всей сцены.'),grid(...(s.swapped?[]:[btn('swap','Заменить один раз','','secondary')]),btn('go','Начать показ')),'secret');
 if(s.step==='judge')return rendered('Успели угадать?',progress+face('Время вышло')+note('Если смысл угадали до сигнала, засчитайте ответ.'),grid(btn('no','Нет','','danger'),btn('yes','Да')),'judge');
 return rendered('Покажи без слов',progress+face(player)+clockFace+btn(s.clock.deadline===null?'resume':'pause',s.clock.deadline===null?'Продолжить':'Пауза','','secondary'),grid(btn('pass','Пропустить','','danger'),btn('guess','Угадали')),'countdown');
}
export default {id:'croc',title:'Крокодил',subtitle:'Покажи сцену без слов',minPlayers,rules:['Передай телефон показывающему. Он читает карточку, затем убирает её с экрана и запускает таймер.','Покажи сцену жестами и мимикой, без слов и звуков. Остальные угадывают. Точную формулировку повторять не нужно.','За верно угаданный смысл начисляется одно очко всей компании. После одинакового количества ходов посмотрите общий итог.'],create,reduce,render,validate,conceal};
