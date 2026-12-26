import {naturalTextHtml} from './game-guides.js?v=101';
import {esc} from './dom.js?v=101';
import {renderCompanyModal,renderSoundMiniBtn,renderUnifySettingsDialog} from './unify-view.js?v=101';
import {extraMeta} from '../games/extra/meta.js?v=97';
const backIcon='<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 2h3v2H8v2H5v4h3v2h3v2H8v-2H5v-2H2V6h3V4h3z"/></svg>';
const peopleIcon='<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M6 2h4v4H6zm-4 3h3v4H2zm9 0h3v4h-3zM4 8h8v6H4zM0 10h3v4H0zm13 0h3v4h-3z"/></svg>';
const infoIcon='<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 1h12v2h2v10h-2v2H2v-2H0V3h2z"/><path fill="#3a2a23" d="M7 3h2v2H7zm0 4h2v6H7z"/></svg>';
const button=(action,label,cls='extra-primary')=>`<button type="button" class="${cls}" data-action="${action}">${label}</button>`;
const dialog=(id,title,body,foot)=>`<dialog class="unify-dialog extra-dialog" id="${id}" aria-labelledby="${id}-title"><h3 id="${id}-title" tabindex="-1" autofocus>${title}</h3>${body}<div class="extra-dialog-footer">${foot}</div></dialog>`;
export function renderExtraView({table,companyPlayers=[],soundEnabled=true,settings={},resetDataConfirm=false,transitioning=false}){
 const {game,state,blocked,context,insufficient,durable,revision}=table;const meta=extraMeta(game.id);let shown;
 const phase=blocked?'blocked':insufficient?'insufficient':state?.phase||'setup';
 if(blocked)shown={title:'Компания изменилась',body:'<p class="extra-lead">Эта партия сохранена для другой компании. Верните прежний состав или начните новую.</p>'+(insufficient?`<p>Для новой игры нужно не менее ${game.minPlayers} участников.</p>`:''),footer:button('open-company',insufficient?'Настроить компанию':'Компания',insufficient?'extra-primary':'extra-secondary')+(insufficient?'':button('extra-reset','Начать заново')),step:'blocked'};
 else if(insufficient||!state)shown={title:meta.title,body:`<p class="extra-lead">Для игры нужно не менее ${game.minPlayers} участников.</p>`,footer:button('open-company','Настроить компанию'),step:'insufficient'};
 else shown=game.render(state,context);
 const step=String(shown.step||state?.stage||state?.step||phase).replace(/[^a-z0-9-]/gi,'').slice(0,40)||phase;
 // During a running/paused timer the timer, input and actions are essential,
 // not part of the scrollable explanation. The generated view is trusted local
 // markup; move its existing nodes, preserving action names and accessibility.
 const timed=(['five','croc'].includes(meta.id)&&step==='countdown')||(meta.id==='assoc'&&['writing','paused'].includes(step));
 const count=blocked?companyPlayers.length:context.players.length||companyPlayers.length;
 const reset=(phase!=='setup'||Number(state?.completed)>0)&&phase!=='insufficient'&&!blocked?`<button type="button" class="extra-reset-link" data-action="extra-reset">Новая игра</button>`:'';
 return `<div class="unify-shell extra-shell${transitioning?' is-transitioning':''}" data-extra-game="${meta.id}" data-extra-phase="${phase}" data-extra-step="${esc(step)}"${timed?' data-extra-timed="true"':''} data-extra-revision="${revision}" style="--extra-tone:${meta.color};--extra-accent:${meta.color};--extra-wood:${meta.wood}">

  <header class="unify-header party-header game-nav extra-nav"><div class="game-nav-left"><button type="button" data-action="back-unify" class="unify-mini-btn party-back" aria-label="К играм">${backIcon}<span>К играм</span></button><button type="button" data-action="open-company" class="unify-mini-btn party-company" aria-label="Компания: ${count}">${peopleIcon}<span>Компания</span><small>${count}</small></button></div><button type="button" data-action="open-extra-info" class="unify-mini-btn is-icon-only party-info" aria-label="Правила игры">${infoIcon}</button>${renderSoundMiniBtn(soundEnabled)}</header>
  <div class="extra-stage"><main class="extra-panel unify-stage-content"><span class="extra-nail n-tl" aria-hidden="true"></span><span class="extra-nail n-tr" aria-hidden="true"></span><span class="extra-nail n-bl" aria-hidden="true"></span><span class="extra-nail n-br" aria-hidden="true"></span><div class="extra-panel-heading"><img src="${meta.icon}" alt="" width="32" height="32"><div>${shown.title===meta.title?'':`<span class="extra-kicker">${esc(meta.title)}</span>`}<h1>${esc(shown.title)}</h1></div>${reset}</div><div class="extra-body">${shown.body||''}${durable?'':'<p class="extra-lead" role="status">Ход не удалось сохранить.</p>'}</div><footer class="extra-footer">${shown.footer||''}</footer></main></div>
  ${renderCompanyModal(companyPlayers)}
  ${dialog('extra-info-dialog',naturalTextHtml(meta.title),`<div class="extra-rules"><ol>${game.rules.map(r=>`<li>${naturalTextHtml(r)}</li>`).join('')}</ol><p>Все игры работают офлайн.</p></div>`,button('open-unify-settings','Настройки','extra-secondary')+button('close-dialog','Готово'))}
  ${dialog('extra-reset-dialog','Начать новую игру?','<p>Текущий ход и счёт этой игры будут сброшены. Остальные игры и компания сохранятся.</p>',button('close-dialog','Продолжить','extra-secondary')+button('extra-confirm-reset','Начать заново','extra-danger'))}
  ${renderUnifySettingsDialog({settings,resetDataConfirm})}
 </div>`;
}
export function collectExtraFields(root){return Object.fromEntries([...root.querySelectorAll('[data-extra-field]')].map(e=>[e.dataset.extraField,String(e.value||'')]));}
export function restoreExtraFields(root,fields){for(const e of root.querySelectorAll('[data-extra-field]'))if(Object.hasOwn(fields,e.dataset.extraField))e.value=fields[e.dataset.extraField];}
export function updateExtraClock(root,ms){const n=Math.max(0,Math.ceil(ms/1000)),text=`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;for(const e of root.querySelectorAll('[data-extra-clock]'))if(e.textContent!==text)e.textContent=text;}
function structureTimedPanel(root){
 const shell=root.querySelector('.extra-shell[data-extra-timed="true"]');
 if(!shell)return;
 const body=shell.querySelector('.extra-body'),footer=shell.querySelector('.extra-footer');
 if(body.querySelector('.extra-timed-context'))return;
 const heading=shell.querySelector('.extra-panel-heading');
 const timer=body.querySelector('[data-extra-clock]')?.closest('.extra-stat');
 const field=body.querySelector('[data-extra-field="word"]')?.closest('.extra-field');
 const pause=body.querySelector('button[data-extra-type="pause"],button[data-extra-type="resume"]');
 if(!timer)return;
 const context=document.createElement('div');context.className='extra-timed-context';
 const essential=document.createElement('div');essential.className='extra-timed-essential';
 const clock=timer.querySelector('[data-extra-clock]');
 clock.setAttribute('role','timer');clock.setAttribute('aria-label','Осталось');
 // The association timer contains a text label directly in the container.
 // Give it a span so compact layouts can show the clock on its own line.
 if(timer.firstChild?.nodeType===Node.TEXT_NODE){const text=timer.firstChild,label=document.createElement('span');label.className='extra-timed-clock-label';label.textContent=text.textContent;text.replaceWith(label);}
 essential.append(timer);
 if(field){
   const input=field.querySelector('input');
   input.placeholder='Слово';
   // Preserve the full documented input label; the compact presentation may
   // show only the placeholder, without altering the input's accessible name.
   const text=field.firstChild;if(text?.nodeType===Node.TEXT_NODE){const label=document.createElement('span');label.className='extra-timed-field-label';label.textContent=text.textContent;text.replaceWith(label);}
   essential.append(field);
 }
 if(pause)footer.prepend(pause);
 // Status messages belong next to the input, not behind the timer rail.
 for(const status of body.querySelectorAll('[role="status"]'))context.append(status);
 while(body.firstChild)context.append(body.firstChild);
 context.prepend(heading);body.append(context,essential);
}
export function bindExtraViewport(root){structureTimedPanel(root);const vv=window.visualViewport;let frame=0;const reveal=()=>{const f=document.activeElement,stage=f?.closest?.('.extra-stage'),body=f?.closest?.('.extra-body'),sc=root.classList.contains('extra-large-narrow')&&(!f?.closest?.('[data-extra-timed]')||root.classList.contains('extra-very-short'))?stage:body;if(!sc||!f.matches('input,textarea,select'))return;const a=f.getBoundingClientRect(),b=sc.getBoundingClientRect();if(a.bottom>b.bottom-4)sc.scrollTop+=a.bottom-b.bottom+4;else if(a.top<b.top+4)sc.scrollTop-=b.top-a.top+4;};const update=()=>{const h=Math.floor(vv&&Math.abs(vv.scale-1)<.02?Math.min(innerHeight,vv.height):innerHeight);root.style.setProperty('--extra-view-height',h+'px');root.classList.toggle('extra-very-short',h<390);const rem=Number.parseFloat(getComputedStyle(document.documentElement).fontSize)||16;root.classList.toggle('extra-large-narrow',root.clientWidth/rem<11.5);cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{reveal();frame=requestAnimationFrame(reveal);});};update();window.addEventListener('resize',update);vv?.addEventListener('resize',update);root.addEventListener('focusin',update);return ()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',update);vv?.removeEventListener('resize',update);root.removeEventListener('focusin',update);// Same-view repaint preserves the effective layout; only clear after leaving.
if(!root.querySelector('.extra-shell')){root.classList.remove('extra-very-short','extra-large-narrow');root.style.removeProperty('--extra-view-height');}};}
