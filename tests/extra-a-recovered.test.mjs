import {test} from 'node:test';
import assert from 'node:assert/strict';
import five from '../src/games/extra/five.js';
import spy from '../src/games/extra/spy.js';
import croc from '../src/games/extra/croc.js';
import who from '../src/games/extra/who.js';
import fiveCards from '../src/data/extra/five.js';
import spyCards from '../src/data/extra/spy.js';
import crocCards from '../src/data/extra/croc.js';
import whoCards from '../src/data/extra/who.js';
const fresh=()=>{let seed=13;return {now:10000,random:()=>((seed=(seed*48271)%2147483647)/2147483647),
  players:[{id:'p-a',label:'<Александра>',slot:0},{id:'p-b',label:'<Александра>',slot:3},{id:'p-c',label:'',slot:8}],settings:{hideAdult:true}};};
function action(game,s,ctx,type,fields={}){
 const before=JSON.stringify(s),next=game.reduce(s,{type,...fields},ctx);
 assert.equal(JSON.stringify(s),before,'immutable reducer');
 assert.ok(game.validate(next,ctx),game.id+': '+type+' '+JSON.stringify(next));
 return next;
}
function setup(g,ctx){let s=g.create(ctx); assert.ok(g.validate(s,ctx)); return s;}
test('exact original reconstructed card counts; no duplicates or blanks',()=>{
 for(const [cards,n] of [[fiveCards,60],[spyCards,36],[crocCards,60],[whoCards,48]]) {
  assert.equal(cards.length,n);assert.equal(new Set(cards.map(s=>s.trim().toLowerCase())).size,n);
  assert.ok(cards.every(s=>typeof s==='string'&&s.trim().length>4));
 }
});
test('five: all participants get identical number of turns, clock/pause/deadline adjudication',()=>{
 const c=fresh();let s=setup(five,c);s=action(five,s,c,'rounds',{value:'1'});s=action(five,s,c,'start');
 const used=new Set();
 for(let seat=0;seat<3;seat++){
  assert.ok(!used.has(s.card));used.add(s.card);assert.equal(s.step,'pass');
  assert.ok(!five.render(s,c).body.includes(fiveCards[s.card]));
  s=action(five,s,c,'peek');assert.ok(five.render(s,c).body.includes(fiveCards[s.card]));
  const hidden=five.conceal(s,c);assert.equal(hidden.step,'pass');assert.ok(!five.render(hidden,c).body.includes(fiveCards[s.card]));
  s=action(five,s,c,'go');const before=s.clock.deadline;c.now+=1123;
  s=action(five,s,c,'pause');assert.equal(s.clock.remainingMs,3877);
  c.now+=25000;s=action(five,s,c,'resume');assert.equal(s.clock.deadline,c.now+3877);
  assert.equal(five.reduce(s,{type:'timeout'},c),s,'early signal ignored');
  c.now+=3877;s=action(five,s,c,'timeout');assert.equal(s.step,'judge');
  s=action(five,s,c,seat===1?'no':'yes');assert.equal(s.phase,'result');s=action(five,s,c,'next');
 }
 assert.equal(s.phase,'finished');assert.deepEqual(s.scores,[1,0,1]);assert.equal(s.card,null);
 const last=s.last;s=action(five,s,c,'again');s=action(five,s,c,'start');assert.notEqual(s.card,last);
});
test('five: paused on deadline can finish rather than deadlocking',()=>{
 const c=fresh();let s=setup(five,c);for(const type of ['start','peek','go'])s=action(five,s,c,type);c.now+=5100;s=five.conceal(s,c);
 assert.equal(s.clock.remainingMs,0);s=action(five,s,c,'resume');assert.equal(s.step,'judge');
});
test('spy: private handoff + restore never exposes next role in pass; options distinct',()=>{
 const c=fresh();let s=setup(spy,c);s=action(spy,s,c,'start');assert.equal(s.options.length,6);assert.equal(new Set(s.options).size,6);
 assert.ok(s.options.includes(s.card));s=action(spy,s,c,'deal');
 for(let seat=0;seat<3;seat++){
  const secret=s.ids[seat]===s.spy?'Ты шпион':spyCards[s.card];
  assert.ok(!spy.render(s,c).body.includes(secret));
  s=action(spy,s,c,'peek');assert.ok(spy.render(s,c).body.includes(secret));
  const saved=JSON.parse(JSON.stringify(s));const restored=spy.conceal(saved,c);assert.equal(restored.step,'pass');assert.equal(restored.seat,seat);
  assert.ok(!spy.render(restored,c).body.includes(secret));s=action(spy,restored,c,'peek');s=action(spy,s,c,'hide');
 }
 assert.equal(s.step,'talk');
 s=action(spy,s,c,'discuss');const bad=spy.reduce(s,{type:'accuse',playerId:'missing'},c);assert.equal(bad,s);
 s=action(spy,s,c,'accuse',{playerId:s.spy});s=action(spy,s,c,'back');s=action(spy,s,c,'accuse',{playerId:s.spy});s=action(spy,s,c,'confirm');
 assert.equal(s.step,'guess-place');s=action(spy,s,c,'choose',{value:String(s.card)});s=action(spy,s,c,'back');
 const wrong=s.options.find(i=>i!==s.card);s=action(spy,s,c,'choose',{value:String(wrong)});s=action(spy,s,c,'confirmGuess');assert.equal(s.outcome,'town');
 s=action(spy,s,c,'next');assert.equal(s.spy,null);assert.equal(s.card,null);assert.deepEqual(s.options,[]);
 const last=s.last;s=action(spy,s,c,'again');s=action(spy,s,c,'start');assert.notEqual(s.card,last);
});
test('spy: wrong accusation wins for spy, right guess wins for spy, draw has explicit confirmation',()=>{
 for(const which of ['accuse','guess','draw']){
  const c=fresh();let s=setup(spy,c);for(const type of ['start','deal','peek','hide','peek','hide','peek','hide'])s=action(spy,s,c,type);
  if(which==='draw'){
   s=action(spy,s,c,'draw');s=action(spy,s,c,'back');s=action(spy,s,c,'draw');s=action(spy,s,c,'confirmDraw');assert.equal(s.outcome,'draw');
  }else{
   s=action(spy,s,c,'discuss');s=action(spy,s,c,'accuse',{playerId:which==='guess'?s.spy:s.ids.find(id=>id!==s.spy)});s=action(spy,s,c,'confirm');
   if(which==='guess'){s=action(spy,s,c,'choose',{value:String(s.card)});s=action(spy,s,c,'confirmGuess');}
   assert.equal(s.outcome,'spy');
  }
 }
});
test('croc: one redraw and hidden secret restore; clock stops; no secret on result until explicit reveal',()=>{
 const c=fresh();let s=setup(croc,c);s=action(croc,s,c,'seconds',{value:'30'});
 for(const type of ['start','peek'])s=action(croc,s,c,type);
 const first=s.card;s=action(croc,s,c,'swap');assert.notEqual(first,s.card);assert.equal(croc.reduce(s,{type:'swap'},c),s);const secret=crocCards[s.card];
 s=croc.conceal(s,c);assert.equal(s.step,'pass');assert.ok(!croc.render(s,c).body.includes(secret));
 s=action(croc,s,c,'peek');assert.ok(croc.render(s,c).body.includes(secret));s=action(croc,s,c,'go');assert.ok(!croc.render(s,c).body.includes(secret));
 c.now+=13200;s=croc.conceal(s,c);assert.equal(s.clock.remainingMs,16800);assert.equal(s.clock.deadline,null);
 c.now+=20000;s=action(croc,s,c,'resume');assert.equal(s.clock.deadline,c.now+16800);
 s=action(croc,s,c,'guess');assert.equal(s.score,1);assert.ok(!croc.render(s,c).body.includes(secret));
 s=action(croc,s,c,'reveal');assert.ok(croc.render(s,c).body.includes(secret));s=croc.conceal(s,c);
 assert.ok(!croc.render(s,c).body.includes(secret));s=action(croc,s,c,'next');assert.equal(s.step,'pass');assert.equal(s.turn,1);assert.notEqual(s.card,first);
});
test('croc: all rounds and timeout, rematch with fresh score',()=>{
 const c=fresh();let s=setup(croc,c);s=action(croc,s,c,'rounds',{value:'1'});s=action(croc,s,c,'start');
 for(let n=0;n<3;n++){
  s=action(croc,s,c,'peek');s=action(croc,s,c,'go');
  c.now+=60000;if(n===0){c.now-=1000;s=action(croc,s,c,'guess');}else{s=action(croc,s,c,'timeout');assert.equal(s.step,'judge');s=action(croc,s,c,'no');}
  s=action(croc,s,c,'next');
 }
 assert.equal(s.phase,'finished');assert.equal(s.score,1);assert.equal(s.card,null);s=action(croc,s,c,'again');assert.equal(s.score,0);
});
test('who: private voting, ties, stable IDs, no individual ballots or persisted result after next',()=>{
 const c=fresh();let s=setup(who,c);s=action(who,s,c,'questions',{value:'4'});s=action(who,s,c,'start');const old=s.card;
 s=action(who,s,c,'skip');assert.notEqual(s.card,old);s=action(who,s,c,'poll');
 for(const [i,id] of ['p-a','p-b',null].entries()){
  s=action(who,s,c,'ballot');const html=who.render(s,c).body;
  assert.ok(html.includes('data-player-id="p-a"'));assert.ok(html.includes('data-player-id="p-b"'));assert.ok(html.includes('&lt;Александра&gt;'));assert.ok(!html.includes('<Александра>'));
  s=who.conceal(s,c);assert.equal(s.step,'pass');assert.equal(s.seat,i);assert.ok(!who.render(s,c).body.includes('data-player-id='));
  s=action(who,s,c,'ballot');s=action(who,s,c,id?'cast':'abstain',id?{playerId:id}:{});
 }
 assert.equal(s.phase,'result');assert.deepEqual(s.counts,[1,1,0]);assert.equal(s.abstained,1);
 assert.ok(who.render(s,c).body.includes('№1'));assert.ok(who.render(s,c).body.includes('№4'));
 assert.equal(s.votes,undefined);s=action(who,s,c,'next');assert.deepEqual(s.counts,[0,0,0]);assert.equal(s.abstained,0);
});
test('all four refuse malformed IDs, illegal card indices and invalid phases',()=>{
 const c=fresh();for(const game of [five,spy,croc,who]){
  let s=setup(game,c);assert.ok(!game.validate({...s,ids:['p-a','p-a','p-c']},c));assert.ok(!game.validate({...s,phase:'script'},c));
  s=action(game,s,c,'start');assert.ok(!game.validate({...s,card:999},c));
  assert.ok(!game.validate(s,{...c,players:c.players.slice(1)}));
  assert.equal(game.reduce(s,{type:'invalid'},c),s);
 }
});

test('five early answer freezes clock and requires a single company verdict',()=>{
 const c=fresh();let s=setup(five,c);s=action(five,s,c,'circles',{value:'1'});
 for(const type of ['start','peek','go'])s=action(five,s,c,type);c.now+=1200;
 s=action(five,s,c,'answered');assert.equal(s.step,'judge');assert.equal(s.clock,null);assert.equal(s.scores[0],0);assert.equal(five.reduce(s,{type:'answered'},c),s);s=action(five,s,c,'yes');assert.equal(s.success,true);assert.equal(s.scores[0],1);assert.equal(five.reduce(s,{type:'yes'},c),s);s=action(five,s,c,'next');for(const type of ['peek','go','answered','no'])s=action(five,s,c,type);assert.equal(s.success,false);assert.equal(s.scores[1],0);
});
test('spy selectable multi-round round progress, unique locations and cleared rematch',()=>{
 const c=fresh();let s=setup(spy,c);s=action(spy,s,c,'rounds',{value:'5'});s=action(spy,s,c,'start');const used=new Set();
 for(let i=0;i<5;i++){
  assert.equal(s.round,i);assert.equal(s.step,'places');assert.ok(!used.has(s.card));used.add(s.card);
  for(const type of ['deal','peek','hide','peek','hide','peek','hide','draw','confirmDraw','next'])s=action(spy,s,c,type);
 }
 assert.equal(s.phase,'finished');assert.deepEqual(s.wins,[0,0,5]);assert.equal(s.spy,null);
 s=action(spy,s,c,'again');assert.deepEqual(s.wins,[0,0,0]);assert.equal(s.rounds,5);
});
test('croc timeout verdict grants fair grace after signal, no hidden prompt leak',()=>{
 const c=fresh();let s=setup(croc,c);s=action(croc,s,c,'seconds',{value:'30'});
 for(const type of ['start','peek','go'])s=action(croc,s,c,type);c.now+=31000;s=croc.conceal(s,c);s=action(croc,s,c,'resume');assert.equal(s.step,'judge');
 assert.ok(!croc.render(s,c).body.includes(crocCards[s.card]));s=action(croc,s,c,'yes');assert.equal(s.score,1);assert.equal(s.success,true);
});
