import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCompany,buildCompanySeats,addCompanySeat } from '../src/services/company-roster.js';
import { createPartyGamesController, COMPANY_PLAYERS_STORAGE_KEY as KEY } from '../src/controllers/party-games-controller.js';
import { applyCompanyToAliasDraft, shuffleAliasTeams, handleSetupAction } from '../src/controllers/setup-actions.js';
import { createInitialDraft,validateRoster } from '../src/engine/game-state.js';

const old=[{name:''},{name:'Валесия'},{name:'Да'},{name:'Да'},{name:''}];
function store(raw=JSON.stringify(old)) {
  const values = new Map(raw ? [[KEY,raw]] : []);
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
}
test('legacy migration preserves all five rows, palette, ids and order on reload; adding is not a recycled identity',()=>{
  const storage=store(), first=createPartyGamesController({storage}).getRenderState().companyPlayers;
  const second=createPartyGamesController({storage}).getRenderState().companyPlayers;
  assert.deepEqual(first,second); assert.deepEqual(first.map(p=>p.name),old.map(p=>p.name));
  const rows=first.slice(1), plus=addCompanySeat(rows);
  assert.equal(plus.at(-1).slot,0); assert.notEqual(plus.at(-1).id,first[0].id);
  assert.equal(buildCompanySeats(rows)[0].color,buildCompanySeats(first)[1].color);
  assert.deepEqual(buildCompanySeats(second).map(p=>p.label),['Игрок 1','Валесия','Да','Да','Игрок 5']);
});
test('partial legacy rows do not steal an existing id or slot; re-normalizing is idempotent',()=>{
  const p=normalizeCompany([{name:'1'},{slot:0,id:'seat-2'},{slot:0,id:'seat-2'},{slot:9,id:'other'}]);
  assert.equal(p[1].slot,0); assert.equal(p[1].id,'seat-2'); assert.equal(p[3].slot,9);
  assert.equal(new Set(p.map(n=>n.id)).size,4); assert.equal(new Set(p.map(n=>n.slot)).size,4); assert.deepEqual(normalizeCompany(p),p);
});
test('Alias keeps distinct participants, numbers only colliding names, retains valid team scoring',()=>{
  for(const style of ['teams','pairs','versus']) {
    const draft=createInitialDraft();draft.playStyle=style;
    const rows=normalizeCompany([...old,{name:'Да №3'},{name:'игрок 1'}]);
    assert.ok(applyCompanyToAliasDraft(draft,rows));
    assert.deepEqual(draft.participants.map(p=>p.id),rows.map(p=>p.id));
    assert.equal(new Set(draft.participants.map(p=>p.name.toLowerCase())).size,7);
    assert.equal(validateRoster(draft),null);
    assert.equal(rows[2].name,'Да');
    if (style === 'versus') {
      const target=draft.participants.map(p=>p.name).sort();
      assert.deepEqual(draft.teams.flatMap(t=>t.players).sort(),target);
      assert.ok(shuffleAliasTeams(draft,{random:()=>0}));
      assert.deepEqual(draft.teams.flatMap(t=>t.players).sort(),target);
    }
  }
});
test('failed or silently dropped write does not mark onboarding complete or claim Done',async()=>{
  for(const fail of [()=>{},()=>{throw Error('quota')}]) {
    const storage=store(null),calls=[],notices=[];
    const c=createPartyGamesController({storage,onCompanyChanged:p=>calls.push(p),showToast:t=>notices.push(t)});
    await c.handleAction({action:'open-company'}); c.handleInput({dataset:{companyIdx:'1'},value:'До'});
    storage.setItem=fail; c.handleInput({dataset:{companyIdx:'1'},value:'После'});
    await c.handleAction({action:'company-done'});
    assert.equal(notices.length,1); assert.equal(calls.length,0); assert.equal(storage.getItem('unify-company-prompted-v1'),null);
    assert.equal(JSON.parse(storage.getItem(KEY))[1].name,'До'); assert.equal(c.getRenderState().companyPlayers[1].name,'После');
  }
});
test('actual Never canvas emits exactly one marker for either namesake, including seats 7–10, then zero after clear',async()=>{
  const {createUnifySceneEngine}=await import('../src/ui/unify-scene.js');
  const engine=createUnifySceneEngine({spawnParticles:()=>{},spawnBubble:()=>{}});
  const seats=buildCompanySeats(Array.from({length:10},()=>({name:'Да'})));
  engine.transitionTo({x:0,y:1},0);
  let markers=0;
  const ctx={fillStyle:'',globalAlpha:1,save(){},restore(){},fillRect(){
    if(this.fillStyle==='rgba(255, 224, 128, 0.14)') markers++;
  },createRadialGradient(){return {addColorStop(){}};}};
  for (const id of [...seats.map(s=>s.id),'']) {
    markers=0;
    engine.setTodState({screen:'never-play',players:seats,handsCount:0,victimId:id,neverVibe:'company'});
    engine.advanceTimers(.05,false);engine.drawWorld(ctx,240,420,.016,1.5,false,false);
    assert.equal(markers,id?1:0,'wrong number of actual highlight rectangles: '+id);
  }
});
test('a one-person legacy company does not invent a player or leave the roulette half empty',async()=>{
  const { buildTodWheelSvg }=await import('../src/ui/unify-view.js');
  const svg=buildTodWheelSvg({players:buildCompanySeats([{name:'Валесия'}])});
  assert.match(svg,/<circle cx="100" cy="100" r="86" fill="#b8393c"/);
  assert.match(svg,/>Валесия<\/text>/);assert.doesNotMatch(svg,/Игрок 2/);
});

test('Alias team-mode switching retains the shared company without replacing hand-edited team names or members',()=>{
  const roster=normalizeCompany(old),d=createInitialDraft();
  d.teams.push({id:'c',name:'Третья',players:['Прежний','Резерв']});
  applyCompanyToAliasDraft(d,roster);
  const values=()=>d.teams.slice(0,2).flatMap(t=>t.players).sort();
  const select=value=>handleSetupAction({action:'set-play-style',button:{dataset:{value}},draft:d,unifyPlayers:roster,render:()=>{}});
  select('versus');
  assert.deepEqual(values(), d.participants.map(p=>p.name).sort());
  select('teams'); assert.equal(d.teams.length,3); assert.equal(validateRoster(d),null);
  d.teams[0].players[0]='Имя только в Alias'; select('versus'); assert.ok(values().includes('Имя только в Alias'));
  applyCompanyToAliasDraft(d,roster); d.participants[0].name='Моя пара'; select('pairs'); assert.equal(d.participants[0].name,'Моя пара');
});
