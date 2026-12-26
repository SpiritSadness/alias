import { renderGameGuide } from './game-guides.js?v=101';
import { renderPreferences } from '../../preferences.js?v=101';

export const PX_STAR = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="5" y="1" width="2" height="10" fill="#ffe16b"/><rect x="1" y="5" width="10" height="2" fill="#ffe16b"/><rect x="3" y="3" width="6" height="6" fill="#ffbf36"/><rect x="5" y="4" width="2" height="4" fill="#fff8cf"/></svg>';
export const PX_PINE = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="5" y="1" width="2" height="2" fill="#8be082"/><rect x="3" y="3" width="6" height="3" fill="#4da653"/><rect x="2" y="6" width="8" height="3" fill="#2f7d38"/><rect x="5" y="9" width="2" height="2" fill="#5c3018"/></svg>';
export const PX_SCROLL = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1" width="8" height="10" fill="#fff3d1"/><rect x="1" y="2" width="2" height="8" fill="#c88d4b"/><rect x="9" y="2" width="2" height="8" fill="#c88d4b"/><rect x="4" y="4" width="4" height="1" fill="#7a421a"/><rect x="4" y="6" width="4" height="1" fill="#7a421a"/><rect x="4" y="8" width="3" height="1" fill="#7a421a"/></svg>';
export const PX_CLOCK = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="1" width="6" height="10" fill="#f7e6bf"/><rect x="2" y="3" width="8" height="6" fill="#fff5d8"/><rect x="5" y="3" width="1" height="4" fill="#4b220c"/><rect x="5" y="6" width="3" height="1" fill="#b93232"/></svg>';
export const PX_BOLT = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="6" y="1" width="3" height="2" fill="#ffe16b"/><rect x="4" y="3" width="4" height="2" fill="#ffe16b"/><rect x="3" y="5" width="6" height="2" fill="#ffbf36"/><rect x="4" y="7" width="3" height="2" fill="#ffe16b"/><rect x="3" y="9" width="2" height="2" fill="#fff8cf"/></svg>';
export const PX_UNDO = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="4" width="2" height="2" fill="currentColor"/><rect x="4" y="2" width="2" height="2" fill="currentColor"/><rect x="4" y="6" width="2" height="2" fill="currentColor"/><rect x="4" y="4" width="6" height="2" fill="currentColor"/><rect x="8" y="6" width="2" height="3" fill="currentColor"/><rect x="5" y="8" width="5" height="2" fill="currentColor"/></svg>';
export const PX_FLAG = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1" width="2" height="10" fill="currentColor"/><rect x="4" y="2" width="6" height="5" fill="#e5534b"/><rect x="4" y="3" width="4" height="2" fill="#ff9494"/></svg>';
export const PX_PAUSE = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="2" width="2" height="8" fill="currentColor"/><rect x="7" y="2" width="2" height="8" fill="currentColor"/></svg>';
export const PX_PLAY = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="2" width="2" height="8" fill="currentColor"/><rect x="5" y="3" width="2" height="6" fill="currentColor"/><rect x="7" y="4" width="2" height="4" fill="currentColor"/><rect x="9" y="5" width="1" height="2" fill="currentColor"/></svg>';
export const PX_CHECK = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="9" y="3" width="2" height="2" fill="currentColor"/><rect x="7" y="5" width="2" height="2" fill="currentColor"/><rect x="5" y="7" width="2" height="2" fill="currentColor"/><rect x="3" y="5" width="2" height="2" fill="currentColor"/><rect x="1" y="4" width="2" height="2" fill="currentColor"/></svg>';
export const PX_CROSS = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="2" width="2" height="2" fill="currentColor"/><rect x="8" y="2" width="2" height="2" fill="currentColor"/><rect x="4" y="4" width="4" height="4" fill="currentColor"/><rect x="2" y="8" width="2" height="2" fill="currentColor"/><rect x="8" y="8" width="2" height="2" fill="currentColor"/></svg>';
export const PX_DICE = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="1" y="1" width="10" height="10" fill="#fff3d1"/><rect x="2" y="2" width="8" height="8" fill="#f2d699"/><rect x="3" y="3" width="2" height="2" fill="#4b220c"/><rect x="7" y="3" width="2" height="2" fill="#4b220c"/><rect x="5" y="5" width="2" height="2" fill="#4b220c"/><rect x="3" y="7" width="2" height="2" fill="#4b220c"/><rect x="7" y="7" width="2" height="2" fill="#4b220c"/></svg>';
export const PX_TRASH = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="4" y="1" width="4" height="1" fill="currentColor"/><rect x="2" y="2" width="8" height="2" fill="currentColor"/><rect x="3" y="4" width="6" height="7" fill="currentColor"/><rect x="4" y="5" width="1" height="5" fill="#fff5d8"/><rect x="7" y="5" width="1" height="5" fill="#fff5d8"/></svg>';
export const PX_CHART = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="1" y="6" width="2" height="5" fill="#5bc0eb"/><rect x="5" y="2" width="2" height="9" fill="#ffe16b"/><rect x="9" y="4" width="2" height="7" fill="#6dc468"/></svg>';
export const PX_TROPHY = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="2" width="6" height="5" fill="#ffe16b"/><rect x="2" y="3" width="1" height="2" fill="#eba84c"/><rect x="9" y="3" width="1" height="2" fill="#eba84c"/><rect x="5" y="7" width="2" height="2" fill="#eba84c"/><rect x="3" y="9" width="6" height="2" fill="#d98a2b"/><rect x="4" y="3" width="2" height="2" fill="#fff8cf"/></svg>';

// Additional rich 12x12 Stardew-style pixel icons for categories and teams
export const PX_HOUSE = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="5" y="1" width="2" height="2" fill="#c93838"/><rect x="3" y="3" width="6" height="2" fill="#b53c34"/><rect x="1" y="5" width="10" height="1" fill="#eef5fc"/><rect x="2" y="6" width="8" height="5" fill="#a45d2e"/><rect x="3" y="7" width="3" height="2" fill="#ffe16b"/><rect x="7" y="7" width="2" height="4" fill="#4b220c"/></svg>';
export const PX_ORANGE = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="6" y="1" width="3" height="2" fill="#4da653"/><rect x="5" y="2" width="1" height="2" fill="#5c3018"/><rect x="3" y="3" width="6" height="7" fill="#f28b30"/><rect x="2" y="4" width="8" height="5" fill="#f28b30"/><rect x="4" y="4" width="2" height="2" fill="#ffe16b"/></svg>';
export const PX_COMPASS = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="1" width="6" height="10" fill="#8c5324"/><rect x="1" y="3" width="10" height="6" fill="#8c5324"/><rect x="3" y="3" width="6" height="6" fill="#fff5d8"/><rect x="5" y="3" width="2" height="3" fill="#d93838"/><rect x="5" y="6" width="2" height="3" fill="#385c94"/></svg>';
export const PX_NOTE = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="4" y="2" width="6" height="2" fill="#754782"/><rect x="4" y="4" width="1" height="5" fill="#754782"/><rect x="9" y="4" width="1" height="4" fill="#754782"/><rect x="2" y="8" width="3" height="2" fill="#b84266"/><rect x="7" y="7" width="3" height="2" fill="#b84266"/></svg>';
export const PX_FLASK = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="4" y="1" width="4" height="1" fill="#8c5324"/><rect x="5" y="2" width="2" height="3" fill="#b8e2f8"/><rect x="3" y="5" width="6" height="5" fill="#4d8ba6"/><rect x="2" y="7" width="8" height="3" fill="#35857e"/><rect x="4" y="8" width="4" height="2" fill="#7ce8d0"/><rect x="6" y="6" width="1" height="1" fill="#fff8cf"/></svg>';
export const PX_SMILE = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="2" width="6" height="8" fill="#ffd199"/><rect x="2" y="3" width="8" height="6" fill="#ffd199"/><rect x="3" y="1" width="6" height="2" fill="#8c4b2b"/><rect x="4" y="5" width="1" height="1" fill="#3f1b08"/><rect x="7" y="5" width="1" height="1" fill="#3f1b08"/><rect x="3" y="6" width="1" height="1" fill="#e87a70"/><rect x="8" y="6" width="1" height="1" fill="#e87a70"/><rect x="4" y="8" width="4" height="1" fill="#8c4b2b"/></svg>';
export const PX_CITY = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="3" width="4" height="8" fill="#525e70"/><rect x="6" y="1" width="4" height="10" fill="#385c94"/><rect x="3" y="5" width="1" height="1" fill="#ffe16b"/><rect x="3" y="7" width="1" height="1" fill="#ffe16b"/><rect x="7" y="3" width="2" height="1" fill="#ffe16b"/><rect x="7" y="5" width="2" height="1" fill="#ffe16b"/><rect x="7" y="7" width="2" height="1" fill="#ffe16b"/></svg>';
export const PX_HEART = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="3" width="3" height="3" fill="#d93838"/><rect x="7" y="3" width="3" height="3" fill="#d93838"/><rect x="1" y="4" width="10" height="3" fill="#d93838"/><rect x="3" y="7" width="6" height="2" fill="#d93838"/><rect x="5" y="9" width="2" height="2" fill="#d93838"/><rect x="3" y="4" width="1" height="1" fill="#ff9494"/></svg>';
export const PX_GIFT = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="2" width="2" height="1" fill="#ffe16b"/><rect x="7" y="2" width="2" height="1" fill="#ffe16b"/><rect x="2" y="3" width="8" height="8" fill="#c93838"/><rect x="5" y="3" width="2" height="8" fill="#ffe16b"/><rect x="2" y="6" width="8" height="2" fill="#ffe16b"/></svg>';
export const PX_BULB = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="4" y="1" width="4" height="6" fill="#ffe16b"/><rect x="3" y="2" width="6" height="4" fill="#ffe16b"/><rect x="5" y="2" width="2" height="3" fill="#fffbe6"/><rect x="4" y="7" width="4" height="2" fill="#8c5324"/><rect x="5" y="9" width="2" height="1" fill="#5c3018"/></svg>';
export const PX_SNOWFLAKE = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="5" y="1" width="2" height="10" fill="#aee4ff"/><rect x="1" y="5" width="10" height="2" fill="#aee4ff"/><rect x="3" y="3" width="2" height="2" fill="#ffffff"/><rect x="7" y="3" width="2" height="2" fill="#ffffff"/><rect x="3" y="7" width="2" height="2" fill="#ffffff"/><rect x="7" y="7" width="2" height="2" fill="#ffffff"/></svg>';
export const PX_PARTY = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="7" width="3" height="3" fill="#ffd86b"/><rect x="3" y="5" width="3" height="3" fill="#e65353"/><rect x="5" y="3" width="3" height="3" fill="#6bd3ff"/><rect x="8" y="2" width="2" height="2" fill="#ffd86b"/><rect x="2" y="2" width="2" height="2" fill="#ff7db5"/><rect x="8" y="8" width="2" height="2" fill="#82e37d"/></svg>';
export const PX_CLAPPER = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="5" width="8" height="5" fill="#2d3448"/><rect x="2" y="2" width="8" height="2" fill="#4b5675"/><rect x="3" y="2" width="2" height="2" fill="#f7f1e3"/><rect x="7" y="2" width="2" height="2" fill="#f7f1e3"/><rect x="5" y="6" width="2" height="3" fill="#ffd86b"/></svg>';
export const PX_ROCKET = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="5" y="1" width="2" height="2" fill="#e65353"/><rect x="4" y="3" width="4" height="5" fill="#f7f1e3"/><rect x="5" y="4" width="2" height="2" fill="#6bd3ff"/><rect x="2" y="6" width="2" height="3" fill="#e65353"/><rect x="8" y="6" width="2" height="3" fill="#e65353"/><rect x="5" y="8" width="2" height="3" fill="#ff9f2d"/></svg>';
export const PX_CRYSTAL = '<svg class="px-icon" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="2" width="6" height="6" fill="#9a6bff"/><rect x="2" y="3" width="8" height="4" fill="#b794ff"/><rect x="4" y="3" width="2" height="2" fill="#ffffff"/><rect x="3" y="8" width="6" height="2" fill="#8a5223"/></svg>';

const PACK_ICONS = {
  party: PX_PARTY,
  cinema: PX_CLAPPER,
  food: PX_ORANGE,
  travel: PX_COMPASS,
  tech: PX_ROCKET,
  nature: PX_PINE,
  life: PX_HOUSE,
  magic: PX_CRYSTAL
};

export function packIcon(packId, fallbackIdx = 0) {
  return PACK_ICONS[packId] || (fallbackIdx % 2 === 0 ? PX_STAR : PX_PINE);
}

const TEAM_EMBLEMS = [PX_STAR, PX_SNOWFLAKE, PX_GIFT, PX_PINE, PX_TROPHY, PX_HEART];
export function teamIcon(index = 0) {
  return TEAM_EMBLEMS[Math.abs(Number(index) || 0) % TEAM_EMBLEMS.length];
}

export const PIXEL_SNOW_CAP = `<svg class="snow-cap" viewBox="0 0 360 14" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0,10 L0,4 L24,4 L24,2 L68,2 L68,4 L104,4 L104,6 L144,6 L144,2 L212,2 L212,5 L260,5 L260,3 L316,3 L316,5 L360,5 L360,10 L340,10 L340,13 L326,13 L326,9 L280,9 L280,12 L268,12 L268,9 L190,9 L190,13 L176,13 L176,9 L115,9 L115,12 L102,12 L102,9 L44,9 L44,13 L30,13 L30,9 Z" fill="#f0f6fc"/>
  <rect x="30" y="9" width="14" height="3" fill="#b4c7d9"/>
  <rect x="176" y="9" width="14" height="3" fill="#b4c7d9"/>
  <rect x="326" y="9" width="14" height="3" fill="#b4c7d9"/>
</svg>`;

export const HOLLY_SVG = `<svg class="holly-svg" viewBox="0 0 16 16" aria-hidden="true">
  <rect x="1" y="4" width="6" height="5" fill="#2e6b3e"/><rect x="2" y="3" width="4" height="2" fill="#469956"/>
  <rect x="5" y="1" width="6" height="5" fill="#2e6b3e"/><rect x="6" y="2" width="4" height="2" fill="#469956"/>
  <rect x="4" y="4" width="3" height="3" fill="#d93838"/><rect x="4" y="4" width="1" height="1" fill="#ff9494"/>
  <rect x="7" y="5" width="3" height="3" fill="#c42b2b"/><rect x="7" y="5" width="1" height="1" fill="#ff9494"/>
  <rect x="5" y="7" width="3" height="3" fill="#e54848"/>
</svg>`;

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

// Only generated-looking, exact short roster labels get a nonbreaking
// space in their *display* copy. Never transform user data, inputs or aria.
export function aliasNameText(value) {
  const name = String(value ?? '');
  return /^(?:Команда (?:[А-ЯЁA-Z]|[1-9])|Игрок [1-9]\d?)$/u.test(name)
    ? name.replace(' ', '\u00a0') : name;
}
export function aliasNameHtml(value) { return esc(aliasNameText(value)); }
export function aliasDirectionHtml(from, to) {
  return `${aliasNameHtml(from)} →&nbsp;${aliasNameHtml(to)}`;
}
export function aliasTurnTitle(value) {
  const title = String(value ?? '');
  return /^(?:Ход|Раунд|Доп\. раунд) \d+(?: \/ \d+)?$/u.test(title)
    ? title.replaceAll(' ', '\u00a0') : title;
}

export function formatTime(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function roundName(game, number = game?.roundNumber || 1) {
  return game?.roundCount && number > game.roundCount
    ? `Доп. раунд ${number - game.roundCount}`
    : `Раунд ${number}`;
}

export function renderHeader(view, centerTitle = '') {
  const left = view === 'home'
    ? '<button class="sd-icon-btn unify-back-pill" type="button" data-action="back-unify" aria-label="К играм: вернуться в главное меню">‹ К играм</button>'
    : '<button class="sd-icon-btn" type="button" data-action="back" aria-label="Назад">←</button>';
  const center = centerTitle
    ? `<div class="sd-wood top-plaque">${esc(aliasTurnTitle(centerTitle))}</div>`
    : (view !== 'home' ? '<a class="sd-wood top-plaque" href="#home" data-action="home"><span>Alias</span></a>' : '');
  return `<header class="topbar game-nav alias-game-nav">
    <div class="top-left">${left}</div>
    ${center}
    <div class="top-actions">
      <div class="preference-buttons" data-preference-slot="theme">${renderPreferences('theme')}</div>
      <button class="sd-icon-btn" type="button" data-action="open-info" aria-label="Правила игры" title="Правила игры">${PX_SCROLL}</button>
      <div class="preference-buttons" data-preference-slot="sound">${renderPreferences('sound')}</div>
    </div>
  </header>`;
}

export function renderDefinitionDialogShell() {
  return `<dialog class="sd-panel sheet-dialog definition-dialog" id="definition-dialog" aria-labelledby="definition-title">
    <div class="sheet-heading"><h2 id="definition-title" tabindex="-1" autofocus></h2><button class="sd-icon-btn sd-icon-sm" type="button" data-action="close-dialog" aria-label="Закрыть значение слова">×</button></div>
    <div id="definition-body"></div>
    <button class="sd-btn button-full" type="button" data-action="close-dialog">Понятно</button>
  </dialog>`;
}

export function renderInfoDialogShell(installHtml = '', totalWords = 5431) {
  return `<dialog class="sd-panel sheet-dialog info-dialog" id="info-dialog" aria-labelledby="info-title">
    ${PIXEL_SNOW_CAP}
    <div class="sheet-heading">
      <h2 id="info-title" tabindex="-1" autofocus>Как играть в Alias</h2>
      <button class="sd-icon-btn sd-icon-sm" type="button" data-action="close-dialog" aria-label="Закрыть правила">×</button>
    </div>
    <div class="alias-guide-scroll">${renderGameGuide('alias')}
    ${installHtml?.trim() ? `<details class="guide-install"><summary>Установка на телефон</summary><div id="install-panel">${installHtml}</div></details>` : ''}</div>
    <button class="sd-btn button-full" type="button" data-action="close-dialog">Закрыть</button>
  </dialog>`;
}
