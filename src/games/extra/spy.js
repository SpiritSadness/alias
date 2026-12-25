import places from '../../data/extra/spy.js?v=97';
import {ids,int,label,validIds,validBag,draw,shuffled,btn,grid,note,face,stats,choices,rendered,validScores} from './party-a-kit.js?v=97';
const minPlayers=3, rounds=[1,3,5];
function create(ctx){return {phase:'setup',step:'setup',ids:ids(ctx),rounds:1,round:0,bag:[],last:null,card:null,options:[],spy:null,seat:0,nominee:null,guess:null,outcome:null,wins:[0,0,0]};}
function start(s,ctx){
 const [card,bag]=draw(s.bag,s.last,places.length,ctx);
 const candidates=shuffled(places.length,ctx).filter(i=>i!==card).slice(0,5).concat(card);
 const options=shuffled(candidates.length,ctx).map(i=>candidates[i]);
 return {...s,phase:'play',step:'places',bag,card,last:card,options,spy:s.ids[shuffled(s.ids.length,ctx)[0]],seat:0,nominee:null,guess:null,outcome:null};
}
function finish(s,outcome){
 const wins=[...s.wins];wins[['town','spy','draw'].indexOf(outcome)]++;
 return {...s,phase:'result',step:'result',outcome,wins};
}
function conceal(s){return s.step==='role'?{...s,step:'pass'}:s;}
function reduce(s,a,ctx){
 if(a.type==='conceal')return conceal(s);
 if(s.phase==='setup'){
  if(a.type==='rounds'&&rounds.includes(Number(a.value)))return {...s,rounds:Number(a.value)};
  if(a.type==='start'&&s.ids.length>=minPlayers)return start(s,ctx);
 }
 if(s.phase==='result'&&a.type==='next'){
  if(s.round+1<s.rounds)return start({...s,round:s.round+1},ctx);
  return {...s,phase:'finished',step:'finished',card:null,options:[],spy:null,seat:0,nominee:null,guess:null,outcome:null};
 }
 if(s.phase==='finished'&&a.type==='again')return {...create(ctx),bag:s.bag,last:s.last,rounds:s.rounds};
 if(s.phase!=='play')return s;
 switch(s.step){
 case 'places':if(a.type==='deal')return {...s,step:'pass'};break;
 case 'pass':if(a.type==='peek')return {...s,step:'role'};break;
 case 'role':if(a.type==='hide'){const seat=s.seat+1;return {...s,seat,step:seat===s.ids.length?'talk':'pass'};}break;
 case 'talk':
  if(a.type==='discuss')return {...s,step:'vote'};
  if(a.type==='draw')return {...s,step:'tie'};
  break;
 case 'vote':
  if(a.type==='back')return {...s,step:'talk'};
  if(a.type==='accuse'&&s.ids.includes(a.playerId))return {...s,step:'verify',nominee:a.playerId};
  break;
 case 'verify':
  if(a.type==='back')return {...s,step:'vote',nominee:null};
  if(a.type==='confirm')return s.nominee===s.spy?{...s,step:'guess-place'}:finish(s,'spy');
  break;
 case 'tie':
  if(a.type==='back')return {...s,step:'talk'};
  if(a.type==='confirmDraw')return finish(s,'draw');
  break;
 case 'guess-place':
  if(a.type==='choose'&&a.value!==''&&s.options.includes(Number(a.value)))return {...s,step:'lock-guess',guess:Number(a.value)};
  break;
 case 'lock-guess':
  if(a.type==='back')return {...s,step:'guess-place',guess:null};
  if(['confirmGuess','guess'].includes(a.type))return finish(s,s.guess===s.card?'spy':'town');
  break;
 }
 return s;
}
function validate(s,ctx){
 if(!s||!validIds(s.ids,ctx)||s.ids.length<minPlayers||!rounds.includes(s.rounds)||!int(s.round,0,s.rounds-1)||!validBag(s.bag,places.length,s.card)||!(s.last===null||int(s.last,0,places.length-1))||
 !validScores(s.wins,3,s.rounds)||s.wins.reduce((a,b)=>a+b,0)!==(s.phase==='result'||s.phase==='finished'?s.round+1:s.round)||!int(s.seat,0,s.ids.length)||!Array.isArray(s.options))return false;
 if(s.phase==='setup'||s.phase==='finished')return s.step===s.phase&&s.card===null&&s.spy===null&&s.seat===0&&s.options.length===0&&s.nominee===null&&s.guess===null&&s.outcome===null;
 if(!int(s.card,0,places.length-1)||s.card!==s.last||s.options.length!==6||new Set(s.options).size!==6||!s.options.includes(s.card)||!s.options.every(i=>int(i,0,places.length-1))||!s.ids.includes(s.spy))return false;
 if(s.phase==='result')return s.step==='result'&&['town','spy','draw'].includes(s.outcome)&&s.seat===s.ids.length;
 if(s.phase!=='play'||s.outcome!==null)return false;
 if(['places','pass','role'].includes(s.step))return s.seat<s.ids.length&&s.nominee===null&&s.guess===null;
 if(s.seat!==s.ids.length)return false;
 if(['talk','vote','tie'].includes(s.step))return s.nominee===null&&s.guess===null;
 if(s.step==='verify')return s.ids.includes(s.nominee)&&s.guess===null;
 if(s.step==='guess-place')return s.nominee===s.spy&&s.guess===null;
 return s.step==='lock-guess'&&s.nominee===s.spy&&s.options.includes(s.guess);
}
function optionsList(s){return grid(...s.options.map(i=>'<div class="extra-stat">'+places[i]+'</div>'));}
function render(s,ctx){
 const mark='Расследование '+(s.round+1)+' из '+s.rounds;
 if(s.phase==='setup')return rendered('Шпион',note('Одно место — и один игрок его не знает. Задавайте вопросы, прислушивайтесь к ответам, найдите шпиона.')+stats([s.ids.length,'Игроков'],[1,'Шпион'])+note('Расследований')+choices('rounds',rounds.map(n=>[n,String(n)]),s.rounds),btn('start','Начать игру'),'setup');
 if(s.phase==='finished')return rendered('Итог игры',stats([s.wins[0],'Знатоки'],[s.wins[1],'Шпион'],[s.wins[2],'Ничья']),btn('again','Сыграть ещё'),'finished');
 if(s.phase==='result')return rendered('Итог расследования',face({town:'Знатоки победили',spy:'Шпион победил',draw:'Ничья'}[s.outcome])+note('Шпион: '+label(s.spy,ctx))+note('Место: '+places[s.card]),btn('next',s.round+1<s.rounds?'Следующее расследование':'Итоги игры'),'result');
 if(s.step==='places')return rendered('Шесть возможных мест',note(mark)+note('Одно из них станет секретным. Ознакомьтесь со списком все вместе.')+optionsList(s),btn('deal','Раздать роли'),'places');
 if(s.step==='pass')return rendered('Передайте телефон',note(mark+' · Смотрит: '+label(s.ids[s.seat],ctx))+face('Остальные отводят взгляд'),btn('peek','Открыть мою роль'),'pass');
 if(s.step==='role'){
  const secret=s.ids[s.seat]===s.spy;
  return rendered('Только для тебя',face(secret?'Ты шпион':places[s.card])+note(secret?'Попробуй понять место по ответам остальных. Не выдавай себя.':'Ты знаешь место. Отвечай с намёком, но не называй его.'),btn('hide','Спрятать роль'),'role');
 }
 if(s.step==='talk')return rendered('Расследование',optionsList(s)+note('Задавайте друг другу вопросы. Не называйте место вслух.'),grid(btn('draw','Ничья','','secondary'),btn('discuss','Кто шпион?')),'talk');
 if(s.step==='vote')return rendered('Кого подозреваете?',note('Обсудите и выберите одного игрока.')+grid(...s.ids.map(id=>btn('accuse',label(id,ctx),'','choice',id))),btn('back','Назад к вопросам','','secondary'),'vote');
 if(s.step==='verify')return rendered('Уверены?',face(label(s.nominee,ctx)),grid(btn('back','Назад','','secondary'),btn('confirm','Подтвердить')),'verify');
 if(s.step==='tie')return rendered('Зафиксировать ничью?',note('Можете задать ещё один вопрос или закончить эту партию.'),grid(btn('back','Ещё вопрос','','secondary'),btn('confirmDraw','Ничья')),'tie');
 if(s.step==='guess-place')return rendered('Последний шанс шпиона',note('Выбери одно место.'),grid(...s.options.map(i=>btn('choose',places[i],i,'choice'))),'guess-place');
 return rendered('Это ваше решение?',face(places[s.guess]),grid(btn('back','Изменить','','secondary'),btn('guess','Окончательный ответ')),'lock-guess');
}
export default {id:'spy',title:'Шпион',subtitle:'Найди того, кто не знает место',minPlayers,rules:['Все видят шесть возможных мест. Передавайте телефон по очереди: участники узнают одно и то же место, а шпион видит только свою роль. Спрячьте её перед передачей.','Расспрашивайте друг друга, не называя место. Затем проголосуйте вслух. При равных голосах задайте ещё вопрос или зафиксируйте ничью.','Назвали не того — шпион победил. Угадали шпиона — у него последняя попытка назвать место. Ошибка приносит победу знатокам.'],create,reduce,render,validate,conceal};
