import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialDraft, createNewGame } from '../src/engine/game-state.js';
import {
  prepareTurnState,attachWordState,applyAnswerState,applyTimeoutState,applyLastWordState,finishTurnState,
  completedReviewTurns,applyCompletedWordState,applyCompletedLastWordState,
  applyNewRoundState,applyStartTiebreakState,applyFinishDrawState,applyToggleRoundWordState,migrateGameOnLoad,countRoundWins
} from '../src/engine/turn-engine.js';
import { summarizeCompletedMatch } from '../src/engine/match-stats.js';
import { isValidGame } from '../session.js';
let counter=0;
function make({round=true,penalty=0,style='versus',target=5,roundCount=2,classic=false}={}) {
  const d=createInitialDraft();
  Object.assign(d,{mode:classic?'classic':'custom',playStyle:style,scoreMode:round?'round':'target',
    roundCount,targetScore:target,skipPenalty:penalty,tieMode:'round'});
  return createNewGame({draft:d,random:()=>0,uuid:()=>`review-game-${++counter}`});
}
function word(text){return {text,family:text.toLowerCase(),category:'nature'};}
function turn(g,answers,{last=null}={}){
  prepareTurnState(g,1000);
  const team=g.activeTeam;
  for(const [text,status] of answers){
    attachWordState(g,word(text),{now:1001});
    assert.equal(applyAnswerState(g,status==='guessed'?'correct':'skip',1002).status,'ok');
  }
  if(last){
    attachWordState(g,word(last.text),{now:1003});
    assert.ok(applyTimeoutState(g,999999));
    assert.ok(applyLastWordState(g,last.index));
  }
  assert.ok(finishTurnState(g));
  return team;
}
function request(g,text,status,turnIndex=null){
  const found=g.turnHistory.findIndex((t,i)=>(turnIndex==null||turnIndex===i)&&t.words.some(w=>w.text===text));
  return {gameId:g.gameId,roundNumber:g.roundNumber,turnIndex:found,
    wordIndex:g.turnHistory[found].words.findIndex(w=>w.text===text),text,status};
}
function lastRequest(g,text,teamIndex){
  return {...request(g,text,'guessed'),teamIndex};
}
function checkRound(g){
  assert.deepEqual(g.roundHistory.at(-1).scores,g.teams.map(t=>t.score));
  const scores=g.roundHistory.at(-1).scores,best=Math.max(...scores),leaders=scores.flatMap((s,i)=>s===best?[i]:[]);
  assert.equal(g.roundHistory.at(-1).winnerIndex,leaders.length===1?leaders[0]:null);
}
for (const penalty of [0,1]) {
 test(`completed round corrections update exact score and attribution (penalty ${penalty})`,()=>{
  let g=make({penalty});
  const first=turn(g,[['Рыбак','skipped'],['Кусочек','guessed']],{last:{text:'Мост',index:0}});
  const second=turn(g,[['Берег','skipped'],['Берёза','guessed'],['Мусор','guessed']]);
  assert.equal(g.phase,'roundResult'); assert.equal(completedReviewTurns(g).length,2);
  const before=structuredClone(g), oldScore=g.teams[first].score, req=request(g,'Рыбак','guessed');
  assert.ok(applyCompletedWordState(g,req));checkRound(g);
  assert.equal(g.teams[first].score,oldScore+penalty+1);
  assert.equal(g.teams[second].score,before.teams[second].score);
  assert.equal(g.turnHistory[0].words[0].status,'guessed');
  assert.equal(g.turnHistory[0].correct,before.turnHistory[0].correct+1);
  assert.equal(g.turnHistory[0].skipped,before.turnHistory[0].skipped-1);
  assert.deepEqual(g.matchWords,before.matchWords);
  const once=JSON.stringify(g);assert.equal(applyCompletedWordState(g,req),false);assert.equal(JSON.stringify(g),once);
  g=JSON.parse(once);assert.equal(migrateGameOnLoad(g).changed,false);
  assert.equal(completedReviewTurns(g).length,2);
  // Latest-turn correction must retain the rebased earlier score.
  assert.ok(applyCompletedWordState(g,request(g,'Мусор','skipped')));
  assert.equal(g.teams[first].score,oldScore+penalty+1);
  assert.equal(g.teams[second].score,before.teams[second].score-penalty-1);checkRound(g);
  assert.ok(applyCompletedWordState(g,request(g,'Мусор','guessed')));
  assert.ok(applyCompletedWordState(g,request(g,'Рыбак','skipped')));
  assert.deepEqual(g,before);
  assert.ok(applyCompletedLastWordState(g,lastRequest(g,'Мост',-1)));
  assert.equal(g.teams[0].score,before.teams[0].score-1);checkRound(g);
  assert.ok(applyCompletedLastWordState(g,lastRequest(g,'Мост',0)));
  assert.deepEqual(g,before);
  assert.ok(applyNewRoundState(g,1000));
  const next=structuredClone(g);assert.equal(applyCompletedWordState(g,req),false);assert.deepEqual(g,next);
 });
}
test('earlier word does not mutate prior rounds; final-round win can become tie and back without another round win',()=>{
 const g=make({penalty:0});
 turn(g,[['А','guessed'],['Б','guessed']]);turn(g,[['В','skipped']]);
 const firstWinner=g.roundHistory[0].winnerIndex, prior=structuredClone(g.roundHistory[0]);
 assert.ok(applyNewRoundState(g,1000));
 // starter rotates; winning the second round for the other team ties overall.
 const starter=g.activeTeam;
 turn(g,[['Г','guessed']]);turn(g,[['Д','skipped']]);
 assert.notEqual(starter,firstWinner);assert.equal(g.phase,'roundTie');
 const old=request(g,'А','skipped');assert.equal(applyCompletedWordState(g,old),false);
 assert.ok(applyCompletedWordState(g,request(g,'Г','skipped')));
 assert.equal(g.phase,'roundFinished');assert.equal(g.roundHistory.length,2);
 assert.deepEqual(g.roundHistory[0],prior);assert.equal(countRoundWins(g)[firstWinner],1);
 assert.equal(summarizeCompletedMatch(g).winnerIndex,firstWinner);
 assert.ok(applyCompletedWordState(g,request(g,'Г','guessed')));
 assert.equal(g.phase,'roundTie');assert.deepEqual(countRoundWins(g),[1,1]);
 assert.ok(applyNewRoundState(g,1000));
 turn(g,[['Е','guessed']]);turn(g,[['Ж','skipped']]);
 assert.equal(g.phase,'roundFinished');
 assert.ok(applyCompletedWordState(g,request(g,'Е','skipped')));assert.equal(g.phase,'roundTie');
 assert.ok(applyFinishDrawState(g));assert.equal(completedReviewTurns(g).length,0);
});
test('tiebreak started or accepted draw freezes finished review; wrong identities/status/last recipients no-op',()=>{
 const g=make({style:'teams'});
 turn(g,[['А','guessed']]);turn(g,[['Б','skipped']]);applyNewRoundState(g,1000);
 turn(g,[['В','guessed']]);turn(g,[['Г','skipped']]);
 assert.equal(g.phase,'roundTie');
 const r=request(g,'В','skipped'), snapshot=structuredClone(g);
 for(const bad of [{...r,gameId:'wrong'},{...r,roundNumber:99},{...r,status:'unanswered'},{...r,wordIndex:-1},{...r,text:'не это'}]) {
  assert.equal(applyCompletedWordState(g,bad),false);assert.deepEqual(g,snapshot);
 }
 assert.equal(applyStartTiebreakState(g).status,'ok');assert.equal(applyCompletedWordState(g,r),false);
});
test('point-mode ending supports latest regular turn correction, can reopen, and later reach the threshold again',()=>{
 const g=make({round:false,target:5,penalty:0});
 turn(g,[['Один','skipped']]);
 const team=turn(g,[['Два','guessed'],['Три','guessed'],['Четыре','guessed'],['Пять','guessed'],['Шесть','guessed']]);
 assert.equal(g.phase,'finished');assert.equal(completedReviewTurns(g).length,1);
 assert.equal(applyCompletedWordState(g,request(g,'Один','guessed')),false);
 assert.ok(applyCompletedWordState(g,request(g,'Шесть','skipped')));
 assert.equal(g.teams[team].score,4);assert.equal(g.phase,'round');
 assert.ok(applyToggleRoundWordState(g,'Шесть'));assert.equal(g.teams[team].score,5);assert.equal(g.phase,'finished');
});
test('point-mode tie correction changes winner; classic penalty remains symmetric',()=>{
 const g=make({round:false,target:5,classic:true});
 turn(g,[['А1','guessed'],['А2','guessed'],['А3','guessed'],['А4','guessed'],['А5','guessed']]);
 const team=turn(g,[['Б1','guessed'],['Б2','guessed'],['Б3','guessed'],['Б4','guessed'],['Б5','guessed']]);
 assert.equal(g.phase,'gameTie');
 assert.ok(applyCompletedWordState(g,request(g,'Б5','skipped')));
 assert.equal(g.teams[team].score,3);assert.equal(g.phase,'finished');
 assert.ok(applyCompletedWordState(g,request(g,'Б5','guessed')));
 assert.equal(g.teams[team].score,5);assert.equal(g.phase,'gameTie');
});
test('same word text in different turns is disambiguated by occurrence; unsupported legacy score records are not editable',()=>{
 const g=make();
 const first=turn(g,[['Лампа','skipped']]);
 turn(g,[['Лампа','guessed']]);
 assert.equal(completedReviewTurns(g).length,2);
 assert.ok(applyCompletedWordState(g,request(g,'Лампа','guessed',0)));
 assert.equal(g.teams[first].score,1);assert.equal(g.turnHistory[1].words[0].status,'guessed');
 assert.ok(applyCompletedWordState(g,request(g,'Лампа','skipped',1)));
 assert.equal(g.teams[first].score,1);assert.equal(g.turnHistory[0].words[0].status,'guessed');
 delete g.turnHistory[0].allocations;
 const malformed=structuredClone(g);
 assert.equal(completedReviewTurns(g).length,0);
 assert.equal(applyCompletedWordState(g,request(g,'Лампа','skipped',0)),false);
 assert.deepEqual(g,malformed);
});
test('pairs use the original recipient and eligible guessers, not the team on the next handoff',()=>{
 const g=make({style:'pairs',penalty:1});
 let first;
 for(let i=0;i<6;i++){
   const explainer=g.pairSchedule[g.pairIndex][0],receiver=g.activeTeam;
   if(i===0)first={receiver,explainer};
   turn(g,[[`Пара${i}`,'skipped']],i===0?{last:{text:'Роща',index:receiver}}:{});
 }
 assert.equal(g.phase,'roundResult');assert.equal(completedReviewTurns(g).length,6);
 const before=structuredClone(g);
 assert.equal(applyCompletedLastWordState(g,lastRequest(g,'Роща',first.explainer)),false);
 assert.ok(applyCompletedWordState(g,request(g,'Пара0','guessed')));
 assert.equal(g.teams[first.receiver].score,before.teams[first.receiver].score+2);
 assert.ok(applyCompletedLastWordState(g,lastRequest(g,'Роща',-1)));
 assert.equal(g.teams[first.receiver].score,before.teams[first.receiver].score+1);
 assert.ok(applyCompletedLastWordState(g,lastRequest(g,'Роща',first.receiver)));
 assert.ok(applyCompletedWordState(g,request(g,'Пара0','skipped')));
 assert.deepEqual(g,before);
});

for (const penalty of [0,1]) {
 test(`legacy string penalty "${penalty}" is numeric in older-turn correction and migration preserves the game`,()=>{
  const game=make({penalty});
  const first=turn(game,[['Снег','skipped'],['Лампа','guessed']],{last:{text:'Мост',index:0}});
  turn(game,[['Лист','guessed'],['Лес','skipped']]);
  game.skipPenalty=String(penalty);
  assert.equal(isValidGame(game),true);
  assert.equal(completedReviewTurns(game).length,2);
  const original=structuredClone(game);
  assert.ok(applyCompletedWordState(game,request(game,'Снег','guessed')));
  assert.equal(game.teams[first].score,original.teams[first].score+1+penalty);
  checkRound(game);
  assert.equal(completedReviewTurns(game).length,2);
  assert.ok(applyCompletedWordState(game,request(game,'Снег','skipped')));
  assert.deepEqual(game,original);
  const restored=JSON.parse(JSON.stringify(original));
  assert.equal(migrateGameOnLoad(restored).changed,true);
  assert.deepEqual(restored,{...original,skipPenalty:penalty});
  assert.equal(migrateGameOnLoad(restored).changed,false);
  assert.ok(applyCompletedWordState(restored,request(restored,'Снег','guessed')));
  assert.equal(restored.teams[first].score,original.teams[first].score+1+penalty);
  assert.ok(applyCompletedWordState(restored,request(restored,'Снег','skipped')));
  assert.deepEqual(restored,{...original,skipPenalty:penalty});
 });
}
test('malformed legacy custom penalties remain readable, but completed review refuses all mutations',()=>{
 const round=make({penalty:1});
 turn(round,[['А','skipped']],{last:{text:'Мост',index:0}});
 turn(round,[['Б','guessed']]);
 for (const invalid of [-1,2,0.5,'2','1.0','01','foo',true,false,null,undefined,{},[]]){
   const game=structuredClone(round);game.skipPenalty=invalid;
   assert.equal(isValidGame(game),true);
   const original=structuredClone(game);
   assert.equal(migrateGameOnLoad(game).changed,false);
   assert.equal(completedReviewTurns(game).length,0);
   assert.equal(applyCompletedWordState(game,request(game,'А','guessed')),false);
   assert.equal(applyCompletedLastWordState(game,lastRequest(game,'Мост',-1)),false);
   assert.deepEqual(game,original);
 }
});

test('legacy ambiguous same-display-text words inside a turn cannot mutate any completed score',()=>{
 const game=make({penalty:1});
 turn(game,[['Рыбак','skipped']]);
 turn(game,[['Мусор','skipped'],['Берёза','guessed']]);
 assert.equal(completedReviewTurns(game).length,2);
 // Simulate records produced before occurrence IDs existed, rather than a
 // fresh, unambiguous duplicate whose two IDs intentionally differ.
 for(const row of [...game.actions,...game.turnWords,...game.lastSummary.words,...game.turnHistory.flatMap(t=>t.words)])delete row.occurrenceId;
 game.actions[1].word='Мусор';
 game.turnWords[1].text='Мусор';
 game.lastSummary.words[1].text='Мусор';
 game.turnHistory.at(-1).words[1].text='Мусор';
 assert.notEqual(game.turnWords[0].family,game.turnWords[1].family);
 assert.equal(isValidGame(game),true);
 assert.equal(completedReviewTurns(game).length,0);
 const snapshot=structuredClone(game);
 const requestFirst=request(game,'Мусор','guessed',1);
 assert.equal(applyCompletedWordState(game,requestFirst),false);
 assert.equal(applyCompletedWordState(game,{...requestFirst,wordIndex:1,status:'skipped'}),false);
 assert.deepEqual(game,snapshot);
});
