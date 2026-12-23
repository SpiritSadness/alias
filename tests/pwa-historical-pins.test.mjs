import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Shipped v62 and v67 did not retain a self-describing cache. These are
// historical facts, independent of the file graph of any new candidate.
test('a new release never rewrites either original predecessor manifest',async()=>{
  const text=await readFile(new URL('../sw.js',import.meta.url),'utf8');
  const tables=JSON.parse(text.match(/^const SHIPPED_PREDECESSORS = (.*);$/m)[1]);
  const facts={
    62:[79,'89c43006e30393a70fcb6d0d80555164ece35d5c5fc3b13222c6003b597057de'],
    67:[81,'53207e74d72186ccb84f3f904b2da25d9f66c03c42beaf8aa2a66edac02142ae']
  };
  for (const [ver,[count,sha]] of Object.entries(facts)){
    const map=tables[ver];assert.equal(Object.keys(map).length,count);
    const canonical=JSON.stringify(Object.fromEntries(Object.keys(map).sort().map(k=>[k,map[k]])));
    assert.equal(createHash('sha256').update(canonical).digest('hex'),sha,'historical FILES and digests '+ver);
  }
});
