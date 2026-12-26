import { renderGameGuide,naturalTextHtml } from './game-guides.js?v=101';
import { esc } from './dom.js?v=101';
import {WINTER_EDITION} from '../services/season.js?v=97';
import { renderCompanyModal, renderSoundMiniBtn } from './unify-view.js?v=101';

// A decorative 248×112 pixel office. The case and all clues are real HTML below.
// Keep all artwork local: no raster downloads, hidden answer text, or SVG scripts.
const STUDIO = `<svg class="dan-painting" viewBox="0 0 248 112" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" shape-rendering="crispEdges">
  <defs><clipPath id="dan-window"><rect x="7" y="12" width="70" height="66"/></clipPath></defs>
  <rect width="248" height="112" fill="#192d30"/><path fill="#21373a" d="M0 0h248v4H0zM1 7h3v74H1zM82 7h3v74h-3zM175 7h3v74h-3zM239 7h3v74h-3z"/>
  <path fill="#112429" d="M0 76h248v9H0zM3 9h78v72H3z"/><path fill="#715b48" d="M4 8h76v72H4z"/><path fill="#a0835b" d="M4 8h76v2H4zM4 9h2v68H4z"/>
  <rect x="7" y="12" width="70" height="66" fill="#344754"/><g clip-path="url(#dan-window)">
   <path fill="#344b5a" d="M6 38h74v41H6z"/><path fill="#435764" d="M6 57h74v23H6z"/>
   <path fill="#a4b9ae" d="M49 19h8v2h2v6h-2v3h-7v-2h-3v-6h2z"/><path fill="#344754" d="M54 17h8v10h-5v-2h-3z"/>
   <path fill="#233a46" d="M5 55h7v-9h7v5h5v-6h9v-6h4v11h10v5h9v-7h4v-5h7v9h11v28H5z"/>
   <path fill="#c6a271" d="M13 54h2v3h-2zM26 50h2v2h-2zM32 52h2v2h-2zM61 49h2v3h-2zM68 57h2v2h-2z"/>
   <path fill="#1c3038" d="M3 68h5v-8h8v5h5v3h8v-6h10v4h9v-7h7v8h24v13H3z"/>
   <g class="dan-rain" fill="#97afaf" opacity=".6"><path d="M12 19h1v5h-1zm18 4h1v4h-1zm15 10h1v5h-1zm24-10h1v4h-1zM19 48h1v5h-1zm40 1h1v4h-1z"/></g></g>
  <path fill="#543f34" d="M38 12h4v65h-4zM6 43h70v3H6zM0 78h85v3H0z"/>
  <path fill="#152829" d="M88 13h78v60H88z"/><path fill="#806646" d="M86 10h79v60H86z"/><path fill="#c2975d" d="M86 10h79v2H86zM86 11h2v58h-2z"/><rect x="90" y="14" width="71" height="52" fill="#66563e"/>
  <g stroke="#c78263" fill="none" stroke-width="1"><path d="m101 24 30 24 16-23-44 17"/></g>
  <path fill="#ded4aa" d="M95 19h17v18H95zM137 19h15v14h-15zM121 46h24v14h-24z"/><path fill="#394959" d="M97 21h13v10H97zM139 21h11v8h-11z"/><path fill="#75918c" d="m98 29 4-5 3 3 4-2v5H98zM139 27l5-3 6 3v1h-11z"/><path fill="#9d8b63" d="M98 33h10v1H98zM124 50h14v1h-14zM124 53h10v1h-10zM124 56h15v1h-15z"/><path fill="#a45b47" d="M101 18h3v3h-3zM143 17h3v3h-3zM130 44h3v3h-3z"/>
  <path fill="#493b30" d="M185 15h52v5h-52zM184 49h54v4h-54z"/><path fill="#ab8653" d="M184 14h54v2h-54zM184 48h54v2h-54z"/><path fill="#635748" d="M189 27h6v21h-6zM197 25h5v23h-5z"/><path fill="#84634d" d="M204 29h7v19h-7zM224 5h9v9h-9z"/><path fill="#46675f" d="M212 26h6v22h-6zM220 29h5v19h-5z"/><path fill="#c6a165" d="M189 31h6v2h-6zM204 34h7v2h-7zM212 32h6v2h-6z"/>
  <path fill="#483a31" d="M0 83h248v29H0z"/><path fill="#8a6544" d="M0 81h248v9H0z"/><path fill="#b38b58" d="M0 81h248v2H0z"/><path fill="#2a2b27" d="M0 91h248v3H0zM7 95h42v17H7zM174 95h63v17h-63z"/><path fill="#604b39" d="M10 97h36v12H10zM176 97h58v11h-58z"/><path fill="#ae8959" d="M25 100h6v2h-6zM200 100h8v2h-8z"/>
  <g class="dan-light"><path fill="#dec483" opacity=".1" d="M147 57h31l18 25h-65z"/><path fill="#e1c287" opacity=".14" d="M143 80h47v3h-47z"/></g>
  <path fill="#273c37" d="M148 55h32v6h-32zM162 59h4v17h-4zM156 76h16v3h-16z"/><path fill="#c39b61" d="M163 56h2v19h-2zM158 75h11v2h-11zM154 78h19v3h-19z"/>
  <path fill="#476e5f" d="M152 48h23v2h3v3h3v5h-34v-4h2v-3h3z"/><path fill="#83a184" d="M153 48h21v2h-21zM150 51h8v2h-8z"/><path fill="#e2bf7c" d="M148 57h32v2h-32z"/>
  <path fill="#34483e" d="M88 77h28v6H88z"/><path fill="#b79b71" d="M90 73h22v3h6v4H90z"/><path fill="#e4d8b5" d="M95 72h17v5H95z"/><path fill="#8c826c" d="M97 74h10v1H97z"/>
  <path fill="#36443e" d="M116 81h11l7 5-2 2-8-5h-8z"/><path fill="#bc9b67" d="M115 74h8v1h2v2h2v4h-2v2h-2v1h-8v-1h-2v-2h-2v-4h2v-2h2z"/><path fill="#799996" d="M115 76h8v1h2v4h-2v1h-8v-1h-2v-4h2z"/><path fill="#bed2c8" d="M116 77h4v1h-3v2h-2v-2h1z"/>
  <path fill="#34413a" d="M55 74h12v8H55z"/><path fill="#bb9268" d="M54 72h10v8h-2v2h-6v-2h-2zM64 73h4v5h-4v-2h2v-2h-2z"/><path class="dan-steam" fill="#d2cdaf" d="M57 69h1v-3h1v-2h1v3h-1v3h-2zM62 65h1v-4h1v-2h1v3h-1v4h-2z"/>
  <path fill="#77573c" d="M11 76h25v5H11zM13 73h22v3H13z"/><path fill="#baa57a" d="M14 74h20v1H14zM12 77h22v2H12z"/>
</svg>`;
const WINTER_STUDIO = `<svg class="dan-painting" data-season="winter" viewBox="0 0 248 112" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" shape-rendering="crispEdges">
  <defs><clipPath id="dan-window"><rect x="7" y="12" width="70" height="66"/></clipPath></defs>
  <rect width="248" height="112" fill="#192d30"/><path fill="#21373a" d="M0 0h248v4H0zM1 7h3v74H1zM82 7h3v74h-3zM175 7h3v74h-3zM239 7h3v74h-3z"/>
  <path fill="#112429" d="M0 76h248v9H0zM3 9h78v72H3z"/><path fill="#715b48" d="M4 8h76v72H4z"/><path fill="#a0835b" d="M4 8h76v2H4zM4 9h2v68H4z"/>
  <rect x="7" y="12" width="70" height="66" fill="#344754"/><g clip-path="url(#dan-window)">
   <path fill="#344b5a" d="M6 38h74v41H6z"/><path fill="#435764" d="M6 57h74v23H6z"/>
   <path fill="#a4b9ae" d="M49 19h8v2h2v6h-2v3h-7v-2h-3v-6h2z"/><path fill="#344754" d="M54 17h8v10h-5v-2h-3z"/>
   <path fill="#233a46" d="M5 55h7v-9h7v5h5v-6h9v-6h4v11h10v5h9v-7h4v-5h7v9h11v28H5z"/>
   <path fill="#a8becb" d="M12 46h7v1h-7zM24 45h9v1h-9zM33 39h4v1h-4zM56 48h4v1h-4zM60 43h7v1h-7zM67 52h11v1h-11z"/>
   <path fill="#c6a271" d="M13 54h2v3h-2zM26 50h2v2h-2zM32 52h2v2h-2zM61 49h2v3h-2zM68 57h2v2h-2z"/>
   <path fill="#1c3038" d="M3 68h5v-8h8v5h5v3h8v-6h10v4h9v-7h7v8h24v13H3z"/>
   <path fill="#c0d0d6" d="M8 60h8v2H8zM21 65h8v1h-8zM29 62h10v2H29zM48 59h7v2h-7zM55 67h24v2H55z"/><path fill="#91abb8" d="M7 12h8v1H7zM7 12h1v5H7zM71 12h6v1h-6zM76 12h1v4h-1zM7 77h70v1H7z"/>
   <g class="dan-snow snow-far" fill="#a8c0ce" opacity=".56"><path d="M13 18h1v1h-1zM25 29h1v2h-1zM34 14h1v1h-1zM45 37h1v1h-1zM54 23h1v1h-1zM67 19h1v2h-1zM73 40h1v1h-1zM17 49h1v1h-1zM29 62h1v1h-1zM37 54h1v1h-1zM50 72h1v1h-1zM64 60h1v1h-1zM11 70h1v1h-1zM72 74h1v1h-1z"/><path transform="translate(0 -66)" d="M13 18h1v1h-1zM25 29h1v2h-1zM34 14h1v1h-1zM45 37h1v1h-1zM54 23h1v1h-1zM67 19h1v2h-1zM73 40h1v1h-1zM17 49h1v1h-1zM29 62h1v1h-1zM37 54h1v1h-1zM50 72h1v1h-1zM64 60h1v1h-1zM11 70h1v1h-1zM72 74h1v1h-1z"/></g>
   <g class="dan-snow snow-near" fill="#d4e4ec" opacity=".8"><path d="M10 28h2v1h-2zM21 16h1v2h-1zM31 43h2v1h-2zM44 21h2v2h-2zM50 52h1v2h-1zM62 31h2v1h-2zM70 54h1v2h-1zM14 58h2v1h-2zM26 73h1v2h-1zM39 69h2v1h-2zM59 75h1v1h-1zM75 26h1v1h-1z"/><path transform="translate(0 -66)" d="M10 28h2v1h-2zM21 16h1v2h-1zM31 43h2v1h-2zM44 21h2v2h-2zM50 52h1v2h-1zM62 31h2v1h-2zM70 54h1v2h-1zM14 58h2v1h-2zM26 73h1v2h-1zM39 69h2v1h-2zM59 75h1v1h-1zM75 26h1v1h-1z"/></g>
   </g>
  <path fill="#543f34" d="M38 12h4v65h-4zM6 43h70v3H6zM0 78h85v3H0z"/>
  <path fill="#152829" d="M88 13h78v60H88z"/><path fill="#806646" d="M86 10h79v60H86z"/><path fill="#c2975d" d="M86 10h79v2H86zM86 11h2v58h-2z"/><rect x="90" y="14" width="71" height="52" fill="#66563e"/>
  <g stroke="#c78263" fill="none" stroke-width="1"><path d="m101 24 30 24 16-23-44 17"/></g>
  <path fill="#ded4aa" d="M95 19h17v18H95zM137 19h15v14h-15zM121 46h24v14h-24z"/><path fill="#394959" d="M97 21h13v10H97zM139 21h11v8h-11z"/><path fill="#75918c" d="m98 29 4-5 3 3 4-2v5H98zM139 27l5-3 6 3v1h-11z"/><path fill="#9d8b63" d="M98 33h10v1H98zM124 50h14v1h-14zM124 53h10v1h-10zM124 56h15v1h-15z"/><path fill="#a45b47" d="M101 18h3v3h-3zM143 17h3v3h-3zM130 44h3v3h-3z"/>
  <path fill="#493b30" d="M185 15h52v5h-52zM184 49h54v4h-54z"/><path fill="#ab8653" d="M184 14h54v2h-54zM184 48h54v2h-54z"/><path fill="#635748" d="M189 27h6v21h-6zM197 25h5v23h-5z"/><path fill="#84634d" d="M204 29h7v19h-7zM224 5h9v9h-9z"/><path fill="#46675f" d="M212 26h6v22h-6zM220 29h5v19h-5z"/><path fill="#c6a165" d="M189 31h6v2h-6zM204 34h7v2h-7zM212 32h6v2h-6z"/>
  <path fill="#483a31" d="M0 83h248v29H0z"/><path fill="#8a6544" d="M0 81h248v9H0z"/><path fill="#b38b58" d="M0 81h248v2H0z"/><path fill="#2a2b27" d="M0 91h248v3H0zM7 95h42v17H7zM174 95h63v17h-63z"/><path fill="#604b39" d="M10 97h36v12H10zM176 97h58v11h-58z"/><path fill="#ae8959" d="M25 100h6v2h-6zM200 100h8v2h-8z"/>
  <g class="dan-light"><path fill="#dec483" opacity=".1" d="M147 57h31l18 25h-65z"/><path fill="#e1c287" opacity=".14" d="M143 80h47v3h-47z"/></g>
  <path fill="#273c37" d="M148 55h32v6h-32zM162 59h4v17h-4zM156 76h16v3h-16z"/><path fill="#c39b61" d="M163 56h2v19h-2zM158 75h11v2h-11zM154 78h19v3h-19z"/>
  <path fill="#476e5f" d="M152 48h23v2h3v3h3v5h-34v-4h2v-3h3z"/><path fill="#83a184" d="M153 48h21v2h-21zM150 51h8v2h-8z"/><path fill="#e2bf7c" d="M148 57h32v2h-32z"/>
  <path fill="#34483e" d="M88 77h28v6H88z"/><path fill="#b79b71" d="M90 73h22v3h6v4H90z"/><path fill="#e4d8b5" d="M95 72h17v5H95z"/><path fill="#8c826c" d="M97 74h10v1H97z"/>
  <path fill="#36443e" d="M116 81h11l7 5-2 2-8-5h-8z"/><path fill="#bc9b67" d="M115 74h8v1h2v2h2v4h-2v2h-2v1h-8v-1h-2v-2h-2v-4h2v-2h2z"/><path fill="#799996" d="M115 76h8v1h2v4h-2v1h-8v-1h-2v-4h2z"/><path fill="#bed2c8" d="M116 77h4v1h-3v2h-2v-2h1z"/>
  <path fill="#34413a" d="M55 74h12v8H55z"/><path fill="#bb9268" d="M54 72h10v8h-2v2h-6v-2h-2zM64 73h4v5h-4v-2h2v-2h-2z"/>
  <path class="dan-steam" fill="#d2cdaf" d="M57 69h1v-3h1v-2h1v3h-1v3h-2zM62 65h1v-4h1v-2h1v3h-1v4h-2z"/>
  <path fill="#77573c" d="M11 76h25v5H11zM13 73h22v3H13z"/><path fill="#baa57a" d="M14 74h20v1H14zM12 77h22v2H12z"/>
</svg>`;


const ICONS = {
  back: 'M12 2h3v3h-3v3H9v2H6v1h3v2h3v3h3v3h-3v-2H9v-3H6v-2H3V9h3V7h3V4h3z',
  people:'M5 3h4v5H5zM3 9h8v2h2v6H1v-6h2zM12 4h3v4h-3zM14 10h3v2h2v5h-4v-6h-1z',
  info:'M3 2h14v2h2v12h-2v2H3v-2H1V4h2zm1 3v10h12V5zM9 6h2v2H9zm0 3h2v5H9z',
  clue:'M7 2h6v2h3v6h-2v2h-2v3H8v-3H6v-2H4V4h3zm1 14h4v2H8z',
  lock:'M6 1h8v2h2v5h2v9H2V8h2V3h2zm1 3v4h6V4zm2 6v4h2v-4z',
  check:'M2 9h3v3h3V9h3V6h3V3h3v5h-3v3h-3v3H8v3H5v-3H2z',
  archive:'M2 4h6V2h5v2h5v2H2zM1 7h18v10H1z'
};
const px = key => `<svg class="dan-glyph" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="${ICONS[key]}"/></svg>`;
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
const button = (action, text, tone='quiet', icon='', attrs='') => `<button type="button" class="dan-button dan-${tone}" data-action="${action}" ${attrs}>${icon ? px(icon) : ''}<span>${text}</span></button>`;

function renderCase(round) {
 const card=round.card, n=Math.min(count(round.solved)+count(round.skipped)+1,Math.max(1,count(round.total))), hints=Array.isArray(card.hints)?card.hints:[], used=Math.min(count(round.hintCount),hints.length);
 return `<div class="dan-filetab"><span>Данетки</span><span>Дело № ${String(n).padStart(2,'0')}</span></div>
  <article class="dan-paper" aria-labelledby="dan-case-title"><div class="dan-fold" aria-hidden="true"></div>
   <h1 id="dan-case-title">${naturalTextHtml(card.title)}</h1><p class="dan-story" data-reading-text><span class="reading-copy">${naturalTextHtml(card.story)}</span></p>
   ${used ? `<ol class="dan-hints" aria-label="Открытые подсказки">${hints.slice(0,used).map((h,i)=>`<li><b>Улика ${i+1}</b><span data-reading-text><span class="reading-copy">${naturalTextHtml(h)}</span></span></li>`).join('')}</ol>` : ''}
  </article>
  <p class="dan-playline">Ведущий отвечает: да, нет или неважно.</p>
  <div class="dan-tools">${button('dan-hint','Подсказка'+(hints.length?` ${used}/${hints.length}`:''),'quiet','clue',used>=hints.length?'disabled':'')}${button('dan-host','Разгадка','quiet','lock')}</div>
  ${button('dan-solved','Разгадали','primary','check')}${button('dan-skip','Пропустить','link')}
 `;
}
function box(round) {
 const key=round.overlay;if(!['rules','host-check','answer','skip'].includes(key))return '';
 let title='',content='',actions='';
 if(key==='rules'){
   title='Как играть';content=renderGameGuide('danetki');actions=button('dan-close','К делу','primary');
 }else if(key==='host-check'){
   title='Телефон у ведущего?';content='<p>Ответ только для ведущего. Не показывайте экран игрокам.</p>';actions=button('dan-close','Назад к делу')+button('dan-reveal','Показать разгадку','primary','lock');
 }else if(key==='answer'){
   title='Разгадка';content=`<p class="dan-private" data-reading-text><span class="reading-copy">${naturalTextHtml(round.answer)}</span></p>`;actions=button('dan-close','Скрыть разгадку','primary','lock');
 }else{
   title='Пропустить дело?';content='<p>Это дело не повторится в этой колоде.</p>';actions=button('dan-close','Остаться')+button('dan-confirm-skip','Пропустить','warm');
 }
 return `<dialog id="dan-dialog" class="dan-dialog" aria-labelledby="dan-dialog-title"><div class="dan-dialog-card"><p class="dan-dialog-tag">${key==='host-check'||key==='answer'?'Только ведущему':'Данетки'}</p><h2 id="dan-dialog-title" tabindex="-1">${title}</h2>${content}<div class="dan-dialog-actions">${actions}</div></div></dialog>`;
}
export function renderDanetkiView({round,companyPlayers=[],soundEnabled=false,transitioning=false}) {
 const r=round||{}, completed=r.phase==='complete',empty=r.phase==='exhausted';
 let body;
 if(r.phase==='playing'&&r.card)body=renderCase(r);
 else if(completed||empty){
   const closed=r.outcome==='skipped'?'Дело пропущено':'Дело раскрыто';
   body=`<div class="dan-filetab"><span>Данетки</span><span>Архив</span></div><article class="dan-paper dan-ending">${px(empty?'archive':'check')}<h1>${empty?'Колода пройдена':closed}</h1>${!empty&&r.card?.title?`<p>${esc(r.card.title)}</p>`:''}<div class="dan-ledger"><span>Разгадано <b>${count(r.solved)}</b></span><span>Пропущено <b>${count(r.skipped)}</b></span></div></article>${button(empty?'dan-restart':'dan-next',empty?'Начать новую колоду':'Следующее дело','primary')}${button('back-unify','К играм','link')}`;
 }else{
   body=`<div class="dan-filetab"><span>Данетки</span><span>Бюро загадок</span></div><article class="dan-paper"><h1>Открыть первое дело</h1><p class="dan-story">Ведущий читает историю. Остальные задают вопросы. Ответы ведущего: «да», «нет» или «неважно».</p></article>${button('dan-start','Начать','primary')}`;
 }
 return `<section class="danetki-shell dan-shell${transitioning?' is-transitioning':''}" aria-label="Данетки">
  <header class="dan-nav game-nav"><div class="game-nav-left"><button type="button" class="dan-navbtn party-back" data-action="back-unify" aria-label="К играм: вернуться в главное меню">${px('back')}<span>К играм</span></button>
   <button type="button" class="dan-navbtn party-company" data-action="open-company" aria-label="Компания: ${companyPlayers.length || 'игроки'}">${px('people')}<span>Компания</span>${companyPlayers.length ? `<small aria-hidden="true">${companyPlayers.length}</small>` : ''}</button></div>
   <button type="button" class="dan-navbtn dan-icon-only" data-action="dan-rules" aria-label="Правила игры" title="Правила игры">${px('info')}</button>
   ${renderSoundMiniBtn(soundEnabled,'dan-navbtn dan-icon-only unify-sound-btn')}</header>
  <div class="dan-studio" aria-hidden="true">${WINTER_EDITION?WINTER_STUDIO:STUDIO}</div>
  <div class="dan-dossier">${body}${r.storageOK===false?'<p role="status" class="dan-storage">Ход не сохранён на устройстве.</p>':''}</div>
  ${box(r)}${renderCompanyModal(companyPlayers)}
 </section>`;
}
