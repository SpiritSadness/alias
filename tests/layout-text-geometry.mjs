// Runs in the page: document scrollWidth cannot detect text painted across an
// adjacent button. Measure each rendered HTML text fragment and peer icon.
// The wheel's SVG scene is a drawing; its accessible button is still tested.
export function measureTextTargets(){
 const app=document.querySelector('#app'),visible=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 const buttons=[...app.querySelectorAll('button')].filter(e=>visible(e)&&e.getClientRects().length);
 const box=r=>({x:r.left,y:r.top,right:r.right,bottom:r.bottom});
 const diff=(a,b)=>Math.max(b.x-a.x,a.right-b.right,b.y-a.y,a.bottom-b.bottom);
 const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.x,b.x)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>2;
 const issues=[],fragments=[];const owner=b=>[b.dataset.action,b.dataset.kind].filter(Boolean).join(':')||b.id||b.textContent.trim().slice(0,20);
 for(const b of buttons){
  const bb=box(b.getBoundingClientRect());const label=owner(b);
  if(bb.right-bb.x<47.5||bb.bottom-bb.y<47.5)issues.push([label,'touch<48']);
  const walk=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let t;
  while(t=walk.nextNode()){
   const el=t.parentElement,name=t.textContent.trim();if(!name||!el||el.closest('svg')||!visible(el))continue;
   const range=document.createRange();range.selectNodeContents(t);
   for(const r of range.getClientRects()){
    if(r.width<1||r.height<1)continue;
    const rect=box(r);fragments.push({b,label,rect,name});
    if(diff(rect,bb)>2)issues.push([label,name,'outside-button',Number(diff(rect,bb).toFixed(1))]);
    for(let n=el;n&&b.contains(n);n=n.parentElement){
     const css=getComputedStyle(n),clipX=['hidden','clip','auto','scroll'].includes(css.overflowX),clipY=['hidden','clip','auto','scroll'].includes(css.overflowY);
     if(!clipX&&!clipY)continue;
     const clip=box(n.getBoundingClientRect());
     if((clipX&&(rect.x<clip.x-2||rect.right>clip.right+2))||(clipY&&(rect.y<clip.y-2||rect.bottom>clip.bottom+2))){issues.push([label,name,'clipped',n.className]);break;}
    }
   }
  }
 }
 for(const f of fragments){
  for(const other of buttons)if(other!==f.b&&overlap(f.rect,box(other.getBoundingClientRect())))issues.push([f.label,f.name,'crosses-button',owner(other)]);
  for(const icon of f.b.querySelectorAll('svg'))if(visible(icon)&&overlap(f.rect,box(icon.getBoundingClientRect())))issues.push([f.label,f.name,'overlaps-own-icon']);
 }
 return {checks:fragments.length,minTarget:Math.min(...buttons.map(b=>Math.min(b.getBoundingClientRect().width,b.getBoundingClientRect().height))),issues,width:document.documentElement.scrollWidth,
  menuRows:[...app.querySelectorAll('.home-actions-row button')].map(e=>Math.round(e.getBoundingClientRect().top)),
  choiceRows:[...app.querySelectorAll('.tod-choice-split button')].map(e=>Math.round(e.getBoundingClientRect().top))};
}
