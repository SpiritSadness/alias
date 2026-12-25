import {test} from 'node:test';import assert from 'node:assert/strict';import game from '../src/games/extra/truths.js';
const ctx={players:[{id:'a',label:'Одинаковое имя'},{id:'b',label:'Одинаковое имя'},{id:'c',label:'<Игрок>'}],now:0,random:()=>0,settings:{hideAdult:true}};
const next=(s,type,action={})=>{const n=game.reduce(s,{type,...action},ctx);assert.ok(game.validate(n,ctx));return n};
test('oral facts, stable ID votes and aggregate result; concealed on reload',()=>{
 let s=game.create(ctx);assert.ok(game.validate(s,ctx));assert.match(game.render(s,ctx).body,/&lt;Игрок&gt;/);
 s=next(s,'start');assert.equal(s.stage,'handoff');assert.equal(next(s,'private-ready',{playerId:'b'}),s);s=next(s,'private-ready',{playerId:'a'});assert.equal(game.conceal(s,ctx).stage,'handoff');s=next(s,'lie',{playerId:'a',value:'2',fields:{personal:'private'}});assert.ok(!JSON.stringify(s).includes('private'));assert.ok(!game.render(s,ctx).body.includes('data-extra-secret'));
 s=next(s,'story-done');s=next(s,'voter-ready',{playerId:'b'});assert.equal(game.conceal(s,ctx).stage,'voter-handoff');s=next(s,'vote',{playerId:'b',value:'2'});assert.equal(next(s,'vote',{playerId:'b',value:'2'}),s);s=next(s,'voter-ready',{playerId:'c'});s=next(s,'vote',{playerId:'c',value:'1'});assert.equal(s.stage,'waiting-reveal');assert.ok(!game.render(s,ctx).body.includes('data-extra-secret'));
 s=next(s,'reveal');assert.match(game.render(s,ctx).body,/Угадали: 1 из 2/);assert.match(game.render(s,ctx).body,/data-extra-secret>Факт 2/);s=game.conceal(s,ctx);assert.equal(s.stage,'waiting-reveal');s=next(s,'reveal');s=next(s,'next');assert.equal(s.speakerId,'b');assert.equal(s.lie,null);
});
test('reject corrupt saves and changed roster; finish clears hidden data',()=>{
 let s=next(game.create(ctx),'start');s=next(s,'private-ready',{playerId:'a'});s=next(s,'lie',{playerId:'a',value:1});s=next(s,'story-done');for(const id of ['b','c']){s=next(s,'voter-ready',{playerId:id});s=next(s,'vote',{playerId:id,value:1})}
 assert.equal(game.validate({...s,lie:4},ctx),false);assert.equal(game.validate(s,{...ctx,players:ctx.players.slice(1)}),false);s=next(s,'finish');assert.equal(s.phase,'finished');assert.equal(s.lie,null);assert.deepEqual(s.order,[]);assert.equal(s.correct,0);assert.equal(next(s,'restart').phase,'setup');
});
