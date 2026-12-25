import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {createDanetki,DANETKI_KEY} from '../src/services/danetki.js';
import {DANETKI_CARDS} from '../src/data/danetki-cards.js';
test('office route preview reads layout without writes or answer; arrival consumes exact selected card',()=>{
 let raw=null,writes=0;const storage={getItem:k=>raw,setItem:(k,v)=>{assert.equal(k,DANETKI_KEY);raw=v;writes++;}};
 const g=createDanetki({cards:DANETKI_CARDS,storage,random:()=>.37});
 const before=g.stamp(),preview=g.previewOpen();assert.equal(writes,0);assert.equal(g.stamp(),before);assert.equal(preview.round.phase,'playing');assert.equal(preview.round.answer,'');assert.equal(g.get().card,null);
 g.open(preview);assert.equal(writes,1);assert.equal(g.get().card.id,preview.id);assert.equal(g.get().answer,'');
 const p2=g.previewOpen();assert.equal(p2.round.card.id,g.get().card.id);assert.equal(writes,1);
});
test('office route plate matches all settled decor except the two particles animated by canvas',async()=>{
 const view=await readFile(new URL('../src/ui/danetki-view.js',import.meta.url),'utf8');const asset=await readFile(new URL('../assets/danetki-office-route.svg',import.meta.url),'utf8');
 const svg=view.match(/const STUDIO = `([\s\S]*?)`;/)?.[1];assert.ok(svg);const plate=svg.replace(/<g class="dan-rain"[^>]*><path [^>]*\/><\/g>/,'').replace(/<path class="dan-steam"[^>]*\/>/,'');
 assert.notEqual(plate,svg);assert.doesNotMatch(asset,/class="dan-(rain|steam)"/);
 assert.equal(asset.trim(),plate.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));
});
