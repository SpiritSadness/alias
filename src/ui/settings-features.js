// Details live one level below the existing four tiles, keeping first paint quiet.
export const FEATURE_PAGES = Object.freeze({
  type: { title: 'Читаемость', parent: 'device' },
  motion: { title: 'Анимация', parent: 'device' },
  exit: { title: 'Защита раунда', parent: 'game' }
});

function panel(label,content,selected,extra='') {
  return `<div class="setting-sample ${selected?'is-picked':''} ${extra}"><strong class="sample-label">${label}</strong>${content}${selected?'<span class="sr-only">Выбрано</span>':''}</div>`;
}
function scene(calm) { return '<svg viewBox="0 0 120 29" class="scene '+(calm?'calm':'normal')+'" shape-rendering="crispEdges"><rect width="120" height="29" fill="#222b47"/><path fill="#d2c298" d="M92 3h7v7h-7z"/><path fill="#222b47" d="M95 2h5v6h-5z"/><path fill="#354159" d="M0 19L16 7l13 11L43 9l20 12 13-9 13 8 15-10 16 8v7H0z"/><path fill="#213b3d" d="M0 22l16-9 13 9 23-5 19 5 20-8 29 8v5H0z"/><path fill="#142c2c" d="M0 23h120v6H0z"/><path fill="#a16b42" d="M29 24h52v2H29z"/><path fill="#9d6c48" d="M32 25h2v4h-2zM75 25h2v4h-2z"/><path fill="#e69d55" class="fire" d="M60 18h2v-3h2v5h2v4h-7v-4h1z"/><path fill="#ffdb83" class="fire" d="M61 21h2v-2h1v4h-3z"/><path class="glow" fill="#ebc47c" d="M42 13h1v1h-1zM56 12h1v1h-1zM65 15h1v1h-1zM75 16h1v1h-1z"/><path class="glow g2" fill="#d9b469" d="M37 18h1v1h-1zM49 10h1v1h-1zM69 10h1v1h-1z"/></svg>'; }

export function featurePanels(settings,row) {
  const block=(id,body)=>`<section data-settings-panel="${id}" aria-label="${FEATURE_PAGES[id].title}" hidden>${body}</section>`;
  const line=t=>`<p class="setting-explain">${t}</p>`;
  const word='…забывал(а), зачем зашёл(ла) в комнату.';
  const words=(big)=>`<p class="sample-card-copy ${big?'big':''}">${word}</p>`;
  const large=!!settings.largeCards,calm=!!settings.calmMotion || Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  return block('type',row('largeCards','Увеличить текст карточек')+
    line('Только слова и вопросы. Кнопки не меняются.')+
    '<span class="setting-stamp">Я никогда не…</span>'+
    panel('Обычный',words(false),!large)+panel('Крупный',words(true),large))+
    block('motion',row('calmMotion','Убрать фоновые эффекты')+
    line('Без искр и мерцания. Таймер не изменится.')+
    '<p class="system-motion-note">Сейчас действует настройка движения устройства.</p><span class="setting-stamp">У костра</span>'+
    panel('С эффектами',scene(false),!calm,'sample-motion-normal')+
    panel('Без эффектов',scene(true),calm,'sample-motion-calm'))+
    block('exit',row('guardExit','Подтверждать выход')+
    line('Только если выход прервёт текущее задание.')+
    '<span class="setting-stamp">Пример · Правда или действие</span>'+
    '<div class="setting-sample exit-sample"><span class="sample-label">Действие · 1:42</span><p class="sample-card-copy">Покажи сову без слов.</p></div>'+
    (settings.guardExit?'<div class="setting-sample exit-state"><strong>Прервать ход?</strong><p>Таймер остановится.</p><span>Остаться</span><span>Выйти</span></div>':line('При выходе ход прервётся без вопроса.')));
}

// Native dialog supplies focus trapping, Escape and screen-reader semantics.
// A permission to leave is valid for this navigation only, never for a future card.
export function askBeforeLeave(root,onLeave,running) {
  if(root.querySelector('#unfinished-task-dialog[open]')) return true;
  const dialog=document.createElement('dialog');
  dialog.className='unify-dialog unfinished-task';dialog.id='unfinished-task-dialog';
  dialog.setAttribute('aria-labelledby','unfinished-task-title');
  dialog.innerHTML='<h2 id="unfinished-task-title">Прервать ход?</h2><p>'+
    (running?'Таймер остановится, задание закроется.':'Текущее задание закроется.')+
    '</p><form method="dialog"><button class="settings-done" value="stay" autofocus>Остаться</button><button class="tod-mode-pill" value="leave">Выйти</button></form>';
  dialog.addEventListener('close',()=>{dialog.remove();if(dialog.returnValue==='leave')onLeave();},{once:true});
  root.append(dialog);dialog.showModal();return true;
}
