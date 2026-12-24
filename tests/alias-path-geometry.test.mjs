import test from 'node:test';
import assert from 'node:assert/strict';
import {paintAliasPath} from '../src/ui/unify-scene.js';

test('Alias has one foreground path geometry: continuous edges and stable cobbles', () => {
  for (const [w,h] of [[196,436],[160,284],[393,873]]) {
    const ground=Math.round(h*.56);
    const render=()=>{
      const rows=[];
      const ctx={fillStyle:'',fillRect(x,y,width,height){rows.push([this.fillStyle,x,y,width,height]);}};
      paintAliasPath(ctx,w,h,ground);
      return rows;
    };
    const a=render(),b=render();
    assert.deepEqual(a,b);
    const edges=a.filter(row=>row[0]==='#b5c6da');
    assert.equal(edges[0][2],ground+22);
    assert.ok(edges.at(-1)[2]+edges.at(-1)[4]>=h);
    for(let i=1;i<edges.length;i++){
      const [,x,y,width,height]=edges[i], [,prevX,prevY,prevWidth,prevHeight]=edges[i-1];
      assert.ok(y<=prevY+prevHeight,'no horizontal gaps between rows');
      assert.ok(Math.abs((x+width/2)-(prevX+prevWidth/2))<=2,'gentle continuous centerline');
      assert.ok(width>=prevWidth,'perspective expands towards foreground');
    }
    assert.ok(a.some(row=>row[0]==='#92a6bf'));
  }
});
