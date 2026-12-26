import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialDraft,createNewGame} from '../src/engine/game-state.js';
import * as E from '../src/engine/turn-engine.js';
import {reviewWords} from '../review.js';
import {summarizeCompletedMatch,computeLibraryStats} from '../src/engine/match-stats.js';
import {renderGameView} from '../src/ui/game-view.js';
import {createWordPool} from '../src/services/word-pool.js';
import {WORDS} from '../words.js';
import {createNeverDeck} from '../src/services/never-deck.js';
import {createDanetki,DANETKI_KEY} from '../src/services/danetki.js';
import {DANETKI_CARDS} from '../src/data/danetki-cards.js';
const memory=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
let seq=0;const word=text=>({text,family:text.toLowerCase(),difficulty:'easy',category:'life'});
function game({round=true,penalty=1,n=2,style='versus',mode='custom'}={}) {const d=createInitialDraft();Object.assign(d,{playStyle:style,mode,scoreMode:round?'round':'target',roundCount:2,targetScore:5,skipPenalty:penalty,tieMode:'round'});d.teams=Array.from({length:n},(_,i)=>({id:'c'+i,name:'Команда '+i,players:['Имя '+i+'А','Имя '+i+'Б']}));return createNewGame({draft:d,random:()=>0,uuid:()=>`core-regression-${++seq}`});}
function start(g){if(g.phase==='round')E.advanceToHandoffState(g);E.prepareTurnState(g,1000);}
function answer(g,w,type){E.attachWordState(g,w,{now:1000});assert.equal(E.applyAnswerState(g,type,1001).status,'ok');}
function turn(g,types){start(g);for(const [w,type] of types)answer(g,word(w),type);assert.ok(E.finishTurnState(g));}
function repeat(g,w){E.attachWordState(g,null,{now:1003});assert.equal(g.phase,'depleted');assert.ok(E.applyRestartPoolState(g,[w.family]));E.attachWordState(g,w,{now:1004});assert.ok(E.applyResumeTimerState(g,1005));}
test('CORE-A01 legitimate pool restart yields independent occurrence IDs, survives JSON reload, and preserves counts in completed round editor',()=>{
 const g=game(),w=word('Лампа');start(g);answer(g,w,'correct');repeat(g,w);assert.equal(E.applyAnswerState(g,'skip',1006).status,'ok');
 const first=g.turnWords[0].occurrenceId,second=g.turnWords[1].occurrenceId;assert.ok(first&&second&&first!==second);assert.equal(g.actions[0].occurrenceId,first);assert.equal(g.actions[1].occurrenceId,second);
 assert.ok(E.finishTurnState(g));assert.deepEqual(reviewWords(g,'turn').map(w=>w.occurrenceId).sort(),[first,second].sort());
 assert.equal(E.applyToggleRoundWordState(g,w.text),false,'ambiguous text-only edit fails closed');assert.ok(E.applyToggleRoundWordState(g,w.text,{occurrenceId:second,expectedStatus:'skipped'}));assert.equal(g.lastSummary.correct,2);assert.equal(E.applyToggleRoundWordState(g,w.text,{occurrenceId:second,expectedStatus:'skipped'}),false,'stale duplicate click ignored');assert.ok(E.applyToggleRoundWordState(g,w.text,{occurrenceId:second,expectedStatus:'guessed'}));
 turn(g,[['Чай','correct']]);assert.equal(g.phase,'roundResult');const saved=JSON.parse(JSON.stringify(g));assert.equal(E.migrateGameOnLoad(saved).changed,false);assert.equal(E.completedReviewTurns(saved).length,2);
 const req={gameId:saved.gameId,roundNumber:1,turnIndex:0,wordIndex:1,text:w.text,occurrenceId:second,status:'guessed'};assert.ok(E.applyCompletedWordState(saved,req));assert.equal(saved.turnHistory[0].correct,2);assert.equal(saved.turnHistory[0].words[0].occurrenceId,first);assert.equal(saved.teams[0].score,2);assert.equal(E.applyCompletedWordState(saved,req),false);assert.equal(saved.turnHistory[1].correct,1);
});
test('CORE-A01 final repeated word and undo are separate occurrences; last award does not rewrite regular guess',()=>{
 const g=game(),w=word('Лампа');start(g);answer(g,w,'correct');repeat(g,w);assert.equal(E.applyAnswerState(g,'skip',1006).status,'ok');const undoId=g.turnWords[1].occurrenceId;assert.equal(E.applyUndoState(g).occurrenceId,undoId);assert.equal(g.turnWords[0].status,'guessed');assert.equal(g.turnWords[1].status,'unanswered');E.attachWordState(g,null,{now:1007});E.applyRestartPoolState(g,[w.family]);E.attachWordState(g,w,{now:1008});E.applyResumeTimerState(g,1009);assert.ok(E.applyTimeoutState(g,999999));assert.ok(E.applyLastWordState(g,-1));const lastId=g.lastWordResult.occurrenceId;assert.ok(E.finishTurnState(g));assert.deepEqual(g.lastSummary.words.map(w=>w.status),['guessed','unanswered']);assert.equal(g.lastSummary.lastWord.occurrenceId,lastId);assert.ok(E.applyUpdateLastWordRoundState(g,0));assert.deepEqual(g.lastSummary.words.map(w=>w.status),['guessed','guessed']);assert.ok(E.applyToggleRoundWordState(g,w.text,{occurrenceId:g.lastSummary.words[0].occurrenceId,expectedStatus:'guessed'}));assert.deepEqual(g.lastSummary.words.map(w=>w.status),['skipped','guessed']);assert.ok(E.applyUpdateLastWordRoundState(g,-1));assert.deepEqual(g.lastSummary.words.map(w=>w.status),['skipped','unanswered']);
});
test('CORE-A04 deciding guesses and skips belong to stored match stats; zero and negative turns can be personal best',()=>{
 const g=game({round:false,style:'teams',mode:'classic'});for(let t=0;t<2;t++)turn(g,Array.from({length:5},(_,i)=>['Слово '+t+' '+i,'correct']));assert.equal(g.phase,'gameTie');assert.equal(E.applyStartTiebreakState(g).status,'ok');E.prepareSuddenWordState(g);E.attachWordState(g,word('Лампа'),{sudden:true});E.prepareSuddenWordState(g);E.attachWordState(g,word('Лампа'),{sudden:true});assert.ok(E.applySuddenAnswerState(g,g.suddenContenders[0]));const m=summarizeCompletedMatch(g);assert.equal(m.totalGuessed,11);assert.equal(m.totalWords,12);assert.equal(g.decidingWords.length,2);assert.notEqual(g.decidingWords[0].occurrenceId,g.decidingWords[1].occurrenceId);
 const z=game();for(let i=0;i<2;i++){turn(z,[['Слово А','skip']]);turn(z,[['Слово Б','skip']]);if(i===0)E.applyNewRoundState(z,1000);}assert.ok(E.applyFinishDrawState(z));const mz=summarizeCompletedMatch(z);assert.equal(mz.bestTurn.net,-1);assert.equal(computeLibraryStats([mz]).bestTurn.net,-1);const html=renderGameView({game:z,wordPool:createWordPool(WORDS)});assert.match(html,/win-kicker[^>]*>НИЧЬЯ</);assert.doesNotMatch(html,/win-kicker[^>]*>[^<]*ПОБЕДА/);
});
test('CORE-A05 additional full round copy describes all teams actually playing',()=>{
 const g=game({n:3,style:'teams',penalty:0});for(let r=0;r<2;r++){for(let t=0;t<3;t++){start(g);answer(g,word(`w${r}${t}`),g.activeTeam===r?'correct':'skip');E.finishTurnState(g);}if(r===0)E.applyNewRoundState(g,1000);}assert.equal(g.phase,'roundTie');assert.deepEqual(E.countRoundWins(g),[1,1,0]);const html=renderGameView({game:g,wordPool:createWordPool(WORDS)});assert.match(html,/Все команды сыграют ещё один полный круг/);assert.doesNotMatch(html,/Дополнительный круг для команд с равным счётом/);
});
test('CORE-N01/N02/N03 internal punctuation, All custom counts and family reset does not clear hidden history',()=>{
 const storage=memory(),d=createNeverDeck({storage,random:()=>0});const own=d.addCustomCard({vibe:'all',text:'Я никогда не опаздывал… даже нарочно'});assert.equal(own.text,'опаздывал… даже нарочно');assert.equal(d.getStats().company.custom,1);assert.equal(d.getStats().life.custom,1);assert.equal(d.getStats().spicy.custom,1);const secret=d.draw({vibe:'spicy'}).card;const safe=d.draw({vibe:'company'}).card;d.reset('all',{hideAdult:true});assert.ok(d.getSeenIds().includes(secret.id));assert.ok(!d.getSeenIds().includes(safe.id));d.reset('all',{hideAdult:false});assert.ok(!d.getSeenIds().includes(secret.id));
});
test('CORE-D01 failed authoritative read must not overwrite progress from another window',()=>{
 const storage=memory();let failures=0;const proxy={...storage,getItem:k=>{if(failures>0){failures--;throw Error('transient read failure');}return storage.getItem(k);}};const a=createDanetki({cards:DANETKI_CARDS,storage:proxy,random:()=>0});a.open();a.act('dan-hint');const b=createDanetki({cards:DANETKI_CARDS,storage,random:()=>0});b.open();b.act('dan-hint');assert.equal(b.get().hintCount,2);const before=storage.getItem(DANETKI_KEY);failures=3;a.sync();a.sync();a.act('dan-solved');assert.equal(a.get().storageOK,false);assert.equal(storage.getItem(DANETKI_KEY),before);a.act('dan-solved');assert.equal(a.get().conflict,true);assert.equal(a.get().hintCount,2);assert.equal(a.get().solved,0);a.act('dan-solved');assert.equal(a.get().solved,1);assert.equal(JSON.parse(storage.getItem(DANETKI_KEY)).hints,2);
});
