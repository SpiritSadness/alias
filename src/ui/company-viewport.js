// Device keyboard height is not a game setting. Pin the scene to its opening
// viewport while the native dialog is up; only the list yields space to the IME.
let session;
export function showCompanyDialog(dialog, {revealLast=false}={}) {
  if (!dialog) return;
  const document=dialog.ownerDocument, w=document?.defaultView;
  if (w?.matchMedia('(max-width: 600px), (pointer: coarse) and (max-width: 960px)').matches) {
    if (!session) {
      const root=document.documentElement;
      const base = {width:w.innerWidth,height:w.innerHeight};
      let revealFrame=0;
      const revealEditedRow=()=>{
        const input=document.activeElement, list=input?.closest?.('#company-dialog .unify-list-rows');
        if(list){ const a=input.getBoundingClientRect(),b=list.getBoundingClientRect();
          if(a.bottom>b.bottom-2) list.scrollTop+=a.bottom-b.bottom+2;
          else if(a.top<b.top+2) list.scrollTop-=b.top-a.top+2;
        }
      };
      const update=() => {
        if(w.innerWidth!==base.width){base.width=w.innerWidth;base.height=w.innerHeight;}
        const vv=w.visualViewport, visible=Math.min(w.innerHeight,vv?.height??w.innerHeight);
        root.style.setProperty('--roster-frame',base.height+'px');
        root.style.setProperty('--roster-art-focus',base.width>base.height?'27%':'12%');
        root.style.setProperty('--roster-visible',Math.floor(visible)+'px');
        root.style.setProperty('--roster-visible-top',(vv?.offsetTop??0)+'px');
        root.classList.toggle('roster-short',visible<400);
        cancelAnimationFrame(revealFrame);
        revealFrame=requestAnimationFrame(()=>{revealEditedRow();revealFrame=requestAnimationFrame(revealEditedRow);});
      };
      const queue=update; // do not defer IME geometry to the game animation clock
      const dispose=()=>{
        observer.disconnect();cancelAnimationFrame(revealFrame);
        w.removeEventListener('resize',queue);w.visualViewport?.removeEventListener('resize',queue);w.visualViewport?.removeEventListener('scroll',queue);
        root.classList.remove('roster-open','roster-short');for(const key of ['frame','art-focus','visible','visible-top'])root.style.removeProperty('--roster-'+key);
        session=undefined;w.dispatchEvent(new Event('roster-frame-end'));
      };
      const observer=new w.MutationObserver(()=>{if(!document.querySelector('#company-dialog[open]'))dispose()});
      root.classList.add('roster-open');update();
      observer.observe(document.getElementById('app'),{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
      w.addEventListener('resize',queue);w.visualViewport?.addEventListener('resize',queue);w.visualViewport?.addEventListener('scroll',queue);
      session={update};
    } else session.update();
  }
  dialog.showModal?.();
  dialog.querySelector?.('#company-title')?.focus?.({preventScroll:true});
  // Adding a seat is not a request to type. A deliberate tap opens the IME.
  const list=dialog.querySelector?.('.unify-list-rows');
  if(revealLast && list)list.scrollTop=list.scrollHeight;
}
