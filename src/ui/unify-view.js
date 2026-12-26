import { MENU_MUSIC_TRACKS } from '../services/menu-music-tracks.js?v=93';
import { renderGameGuide } from './game-guides.js?v=101';
import { FEATURE_PAGES, featurePanels } from './settings-features.js?v=95';
import { DEFAULT_APP_SETTINGS } from '../services/app-settings.js?v=101';
import { PARTY_TIMER_SECONDS, partyTimerLabel, partyTimerAccessibleLabel } from '../services/party-timer.js?v=82';
import { esc } from './dom.js?v=101';
import { buildCompanySeats, formatCompanySummary } from '../services/company-roster.js?v=82';

const ICONS = {
  back: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8 10 12.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  users: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6" cy="5.5" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M2 13c.4-2.2 2-3.4 4-3.4s3.6 1.2 4 3.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="11.5" cy="6.2" r="1.7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.8 10c1.6.2 2.9 1.2 3.2 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  info: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 7.3v3.5M8 4.9v.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  snowflake: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="7" y="1" width="2" height="14" fill="#a8e0ff"/><rect x="1" y="7" width="14" height="2" fill="#a8e0ff"/><rect x="3" y="3" width="3" height="3" fill="#ffffff"/><rect x="10" y="3" width="3" height="3" fill="#ffffff"/><rect x="3" y="10" width="3" height="3" fill="#ffffff"/><rect x="10" y="10" width="3" height="3" fill="#ffffff"/></svg>',
  flame: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8.5 1.5C11 4.2 13 6.6 13 9.5A5 5 0 0 1 3 9.5c0-2 1.1-3.8 2.4-5 .1 1.4.8 2.1 1.7 2.2-.3-1.8.2-3.7 1.4-5.2z" fill="#ff9447"/><path d="M8 7c1.4 1.5 2 2.8 2 4a2 2 0 1 1-4 0c0-1 .5-2.1 2-4z" fill="#ffe47a"/></svg>',
  hand: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 8V3.2a.9.9 0 0 1 1.8 0V7m0-4.4a.9.9 0 0 1 1.8 0V7m0-3.8a.9.9 0 0 1 1.8 0V7.6m0-2.8a.9.9 0 0 1 1.8 0V10c0 2.5-1.6 4.2-4.2 4.2H7.1c-2.2 0-3.6-1.4-3.6-3.7V7.3a.9.9 0 0 1 1.5-.7z" fill="#82eab8" stroke="#183d2c" stroke-width="1"/></svg>',
  candle: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="7" y="2" width="2" height="3" fill="#ffd966"/><rect x="5" y="6" width="6" height="8" rx="1" fill="#f5e3ba"/><rect x="4" y="13" width="8" height="2" fill="#b87b42"/></svg>',
  spark: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1l1.8 4.6L14.5 7l-4.7 1.6L8 13.5 6.2 8.6 1.5 7l4.7-1.4z" fill="#ff667a"/></svg>',
  wheel: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 2v12M2.8 5l10.4 6M13.2 5L2.8 11" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/></svg>',
  circle: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M13.5 2.5v3.2h-3.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  swap: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5.5h9.5m-2.5-2.5l2.5 2.5-2.5 2.5M13.5 10.5H4m2.5 2.5L4 10.5 6.5 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dice: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="5.2" cy="5.2" r="1" fill="currentColor"/><circle cx="10.8" cy="5.2" r="1" fill="currentColor"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="5.2" cy="10.8" r="1" fill="currentColor"/><circle cx="10.8" cy="10.8" r="1" fill="currentColor"/></svg>',
  gear: '<svg class="unify-btn-icon gear-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 2.5L13.7 2.5L14.25 5L15.7 5.6L17.9 4.25L19.75 6.1L18.4 8.3L19 9.75L21.5 10.3L21.5 13.7L19 14.25L18.4 15.7L19.75 17.9L17.9 19.75L15.7 18.4L14.25 19L13.7 21.5L10.3 21.5L9.75 19L8.3 18.4L6.1 19.75L4.25 17.9L5.6 15.7L5 14.25L2.5 13.7L2.5 10.3L5 9.75L5.6 8.3L4.25 6.1L6.1 4.25L8.3 5.6L9.75 5L10.3 2.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
};

const soundSvg = enabled => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/>${enabled ? '<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>' : '<path d="m16 9 5 6m0-6-5 6"/>'}</svg>`;

export function renderSoundMiniBtn(soundEnabled, cls = 'unify-mini-btn is-icon-only unify-sound-btn') {
  return `<button class="${cls}" type="button" data-action="toggle-sound" data-unify-sound="1" aria-label="${soundEnabled ? 'Выключить звуки' : 'Включить звуки'}" aria-pressed="${soundEnabled}" title="${soundEnabled ? 'Звук включён' : 'Звук выключен'}">${soundSvg(soundEnabled)}</button>`;
}

function renderPartyHeader({ game, playing, companyPlayers, soundEnabled }) {
  const backAction = playing ? `${game}-back-setup` : 'back-unify';
  return `<header class="unify-header party-header game-nav">
    <div class="game-nav-left">
    <button class="unify-mini-btn party-back" type="button" data-action="${backAction}" aria-label="${playing ? 'Назад к настройкам игры' : 'К играм: вернуться в главное меню'}" title="${playing ? 'Настройки игры' : 'К играм'}">${ICONS.back}<span>${playing ? 'Назад' : 'К играм'}</span></button>
    <button class="unify-mini-btn party-company" type="button" data-action="open-company" aria-label="Компания: ${companyPlayers.length || 'игроки'}" title="Общая компания игроков">${ICONS.users}<span>Компания</span>${companyPlayers.length ? `<small aria-hidden="true">${companyPlayers.length}</small>` : ''}</button>
    </div>
    <button class="unify-mini-btn is-icon-only party-info" type="button" data-action="open-${game}-info" aria-label="Правила игры" title="Правила игры">${ICONS.info}</button>
    ${renderSoundMiniBtn(soundEnabled)}
  </header>`;
}

function pluralWordsRu(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${Number(n).toLocaleString('ru')} слово`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${Number(n).toLocaleString('ru')} слова`;
  return `${Number(n).toLocaleString('ru')} слов`;
}

function pluralCardsRu(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} карта`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} карты`;
  return `${n} карт`;
}

export function buildTodWheelSvg({ players, chosenIdx = 0, spinning = false, wheelAngle = 0 }) {
  const n = Math.max(1, players.length);
  const step = 360 / n;
  const fontSize = n <= 4 ? 13 : n <= 6 ? 10.5 : 9.5;
  const labelRadius = n <= 4 ? 52 : 56;
  const wedges = players.map((p, idx) => {
    const a0 = ((idx * step - step / 2 - 90) * Math.PI) / 180;
    const a1 = ((idx * step + step / 2 - 90) * Math.PI) / 180;
    const x1 = 100 + Math.cos(a0) * 86;
    const y1 = 100 + Math.sin(a0) * 86;
    const x2 = 100 + Math.cos(a1) * 86;
    const y2 = 100 + Math.sin(a1) * 86;
    const largeArc = step > 180 ? 1 : 0;
    const labelText = p.label.length > 9 ? `${p.label.slice(0, 8)}…` : p.label;
    const isSel = idx === (chosenIdx % n) && !spinning;
    const centerDeg = idx * step;
    const worldDeg = ((centerDeg + wheelAngle) % 360 + 360) % 360;
    const textRot = worldDeg > 90 && worldDeg < 270 ? centerDeg + 180 : centerDeg;
    const tx = 100 + Math.sin((centerDeg * Math.PI) / 180) * labelRadius;
    const ty = 100 - Math.cos((centerDeg * Math.PI) / 180) * labelRadius;
    // A legacy company can contain a single actual person. An SVG arc
    // whose endpoints coincide cannot describe their full turn.
    const shape = n === 1
      ? `<circle cx="100" cy="100" r="86" fill="${isSel ? p.sliceHi : p.slice}" stroke="#2b120b" stroke-width="2.6"/>`
      : `<path d="M100 100 L${x1.toFixed(1)} ${y1.toFixed(1)} A86 86 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${isSel ? p.sliceHi : p.slice}" stroke="#2b120b" stroke-width="2.6"/>`;
    return `${shape}
      <text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" fill="#fff5de" font-family="Play, Rubik, sans-serif" font-size="${fontSize}" font-weight="700" text-anchor="middle" transform="rotate(${textRot.toFixed(1)}, ${tx.toFixed(1)}, ${ty.toFixed(1)})">${esc(labelText)}</text>`;
  }).join('');

  return `<svg class="tod-wheel-svg" viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="93" fill="#5e3214" stroke="#f0c365" stroke-width="3"/>
    ${wedges}
    <circle cx="100" cy="100" r="20" fill="#2d130d" stroke="#f0c365" stroke-width="3"/>
    <circle cx="100" cy="100" r="7" fill="#ffe17d"/>
  </svg>`;
}

export function renderCompanyModal(customPlayers = [], { onboarding = false, aliasImport = false } = {}) {
  const palette = buildCompanySeats(customPlayers);
  const rows = customPlayers.length
    ? customPlayers.map((p, idx) => `<div class="unify-edit-row">
        <span class="unify-player-dot" style="background:${palette[idx]?.color || '#f0b840'}"></span>
        <input class="unify-input" type="text" data-company-idx="${idx}" data-company-id="${esc(palette[idx].id)}" maxlength="18" value="${esc(p.name)}" placeholder="Игрок ${palette[idx].slot + 1}" aria-label="Имя участника ${idx + 1}">
        <button class="unify-del-btn" type="button" data-action="company-remove-player" data-idx="${idx}" data-company-id="${esc(palette[idx].id)}" aria-label="Удалить">×</button>
      </div>`).join('')
    : '<p class="unify-list-empty">Имена пустые — в играх будут «Игрок 1–3».</p>';
  const filledCount = customPlayers.length;
  const heading = onboarding
    ? 'Кто сегодня играет?'
    : `Кто сегодня играет?${filledCount ? ` (${filledCount})` : ''}`;
  const actionsHtml = onboarding
    ? `<button class="tod-mode-pill" type="button" data-action="company-add-player" ${customPlayers.length >= 10 ? 'disabled' : ''}>+ Игрок</button>
       <button class="tod-mode-pill is-quiet" type="button" data-action="company-skip">Пропустить</button>
       <button class="tod-mode-pill is-selected" type="button" data-action="company-done">Играть</button>`
    : `<button class="tod-mode-pill" type="button" data-action="company-add-player" ${customPlayers.length >= 10 ? 'disabled' : ''}>+ Игрок</button>
       <button class="tod-mode-pill is-selected" type="button" data-action="company-done">Готово</button>`;
  return `<dialog class="unify-dialog" id="company-dialog" aria-labelledby="company-title">
    <h3 id="company-title" tabindex="-1" autofocus style="margin:0 0 4px;font-family:var(--font-display)">${heading}</h3>
    <p class="unify-company-lead">Можно играть без имён. Список игроков общий для всех игр.</p>
    <div class="unify-list-rows">${rows}</div>
    ${aliasImport ? '<button class="tod-mode-pill" type="button" data-action="company-use-alias">Заменить состав Alias</button>' : ''}
    <div class="tod-modal-actions">${actionsHtml}</div>
  </dialog>`;
}

function renderCustomDeckTransferTools({ prefix, totalCustomCount = 0, shareCode = '', importOpen = false, retry = null }) {
  return `<div class="unify-share-bar">
      <button type="button" class="tod-chip-btn ${totalCustomCount ? 'is-on' : ''}" data-action="${prefix}-share-custom">Скопировать код</button>
      <button type="button" class="tod-chip-btn ${importOpen ? 'is-on' : ''}" data-action="${prefix}-toggle-import">Ввести код</button>
    </div>
    <div class="unify-edit-row custom-deck-share-field" ${shareCode ? '' : 'hidden'} style="margin-bottom:8px"><input class="unify-input unify-share-code-input" type="text" readonly value="${esc(shareCode)}" aria-label="Код для обмена колодой"></div>
    <div class="unify-edit-row custom-deck-import-field" ${importOpen ? '' : 'hidden'} style="margin-bottom:8px"><input class="unify-input" id="${prefix}-import-input" aria-label="Код колоды для импорта" value="${esc(retry?.field === 'import' ? retry.text : '')}" type="text" placeholder="Вставьте код колоды"><button class="tod-mode-pill is-selected" style="height:32px;padding:0 10px" type="button" data-action="${prefix}-import-custom" aria-label="Добавить карточки по коду">Добавить</button></div>`;
}

export function renderTodCustomModal({ heat = 'party', customCards = [], draftKind = 'truth', shareCode = '', importOpen = false, retry = null } = {}) {
  const heatNames = { chill: 'Разогрев', party: 'Весело', hot: 'Жарко 18+' };
  const list = customCards.filter(c => c.heat === heat);
  const rows = list.length
    ? list.map(c => `<div class="unify-edit-row">
        <span class="tod-custom-tag ${c.kind === 'dare' ? 'is-dare' : 'is-truth'}">${c.kind === 'dare' ? 'Д' : 'П'}</span>
        <span class="tod-custom-item-text">${esc(c.text)}</span>
        <button class="unify-del-btn" type="button" data-action="tod-del-custom" data-id="${esc(c.id)}" aria-label="Удалить карточку">×</button>
      </div>`).join('')
    : `<p class="unify-list-empty">Здесь пока нет своих карточек.</p>`;

  return `<dialog class="unify-dialog custom-deck-dialog" id="tod-custom-dialog" aria-labelledby="tod-custom-title">
    <h3 id="tod-custom-title" tabindex="-1" autofocus style="margin:0 0 4px;font-family:var(--font-display)">Свои карточки: ${esc(heatNames[heat] || 'Весело')}</h3>
    <p class="custom-deck-lead" style="margin:0 0 8px;font-size:12px;color:#dfb88d">Ваши карточки появятся вместе с готовыми.</p>
    <div class="custom-deck-scroll">
    <div class="tod-mode-pills" style="margin-bottom:8px">
      <button type="button" class="tod-mode-pill ${draftKind !== 'dare' ? 'is-selected' : ''}" data-action="tod-custom-kind" data-kind="truth">Правда</button>
      <button type="button" class="tod-mode-pill ${draftKind === 'dare' ? 'is-selected' : ''}" data-action="tod-custom-kind" data-kind="dare">Действие</button>
    </div>
    <div class="unify-edit-row">
      <input class="unify-input" id="tod-custom-input" aria-label="Текст своего вопроса или задания" value="${esc(retry?.field === 'custom' ? retry.text : '')}" type="text" maxlength="140" placeholder="Вопрос или задание (от 4 символов)">
      <button class="tod-mode-pill is-selected" style="height:32px;padding:0 10px" type="button" data-action="tod-add-custom" aria-label="Добавить карточку">+</button>
    </div>
    <div class="unify-list-rows">${rows}</div>
    ${renderCustomDeckTransferTools({ prefix: 'tod', totalCustomCount: customCards.length, shareCode, importOpen, retry })}
    </div>
    <div class="custom-deck-footer"><p class="custom-deck-status" role="status" aria-live="polite"></p>
    <button class="tod-mode-pill is-selected" style="width:100%" type="button" data-action="close-dialog">Закрыть</button></div>
  </dialog>`;
}

export function renderUnifyInfoDialog(installHtml = '', native = Boolean(globalThis.window?.Capacitor?.isNativePlatform?.())) {
  return `<dialog class="unify-dialog" id="unify-info-dialog" aria-labelledby="unify-info-title">
    <h3 id="unify-info-title" tabindex="-1" autofocus style="margin:0 0 8px;font-family:var(--font-display);color:#ffe49c">Об Игролампе</h3>
    <div class="unify-service-scroll">
    <div class="unify-about-list">
      <div class="unify-about-letter">
        <p>Привет! Игролампа — мой небольшой инди-проект, который я создаю для тёплых вечеров в хорошей компании.</p>
        <p>Здесь собраны разные игры, для которых достаточно одного телефона, друзей и немного свободного времени. Без регистрации и даже без интернета.</p>
        <p>Проект постепенно растёт, и впереди ещё много интересного.</p>
        <p>Спасибо, что играете. Хорошего вам вечера! 💛</p>
      </div>
      ${native ? '' : '<p>Для игры без сети сначала откройте Игролампу с интернетом и дождитесь загрузки.</p>'}
      <details class="unify-about-offline">
        <summary>Как играть без интернета</summary>
        <p>12 игр для компании на одном телефоне. Имена можно ввести один раз для всех игр.</p>
        <p>Встроенные игры работают без интернета. Выберите игру как обычно.</p>
        <p>Чтобы загрузить дополнительные карточки в «Правде или действии» и «Я никогда не…», нужен интернет.</p>
      </details>
      <p class="unify-privacy-row"><a class="unify-privacy-link" href="./privacy.html" data-action="open-privacy">Политика приватности</a></p>
    </div>
    <div id="unify-install-panel">${installHtml}</div>
    </div>
    <button class="tod-mode-pill is-selected" style="width:100%;margin-top:8px" type="button" data-action="close-dialog">Закрыть</button>
  </dialog>
  <dialog class="unify-dialog unify-service-dialog" id="unify-privacy-dialog" aria-labelledby="unify-privacy-title">
    <h3 id="unify-privacy-title" tabindex="-1" autofocus>О данных</h3>
    <article class="unify-privacy-content unify-service-scroll" aria-live="polite"></article>
    <button class="tod-mode-pill is-selected" style="width:100%;margin-top:8px" type="button" data-action="close-dialog">Назад</button>
  </dialog>`;
}

export function renderTodInfoDialog() {
  return `<dialog class="unify-dialog" id="tod-info-dialog" aria-labelledby="tod-info-title">
    <p class="guide-kicker">Правда или действие</p>
    <h3 id="tod-info-title" class="guide-title" tabindex="-1" autofocus>Как играть</h3>
    ${renderGameGuide('tod')}
    <button class="tod-mode-pill is-selected" style="width:100%;margin-top:4px" type="button" data-action="close-dialog">Понятно</button>
  </dialog>`;
}

export function renderNeverInfoDialog() {
  return `<dialog class="unify-dialog" id="never-info-dialog" aria-labelledby="never-info-title">
    <p class="guide-kicker">Я никогда не…</p>
    <h3 id="never-info-title" class="guide-title" tabindex="-1" autofocus>Как играть</h3>
    ${renderGameGuide('never')}
    <button class="tod-mode-pill is-selected" style="width:100%;margin-top:4px" type="button" data-action="close-dialog">Понятно</button>
  </dialog>`;
}

// Navigation order and controls share this schema. Within each section, show
// switches first, adjustable values next, and secondary destinations/actions last.
// Non-persistent commands do not introduce preference keys.
export const SETTINGS_SECTIONS = Object.freeze([
  { id:'game', title:'Игра', controls:[
    { type:'toggle', key:'hideAdult', title:'Скрывать темы 18+' },
    { type:'toggle', key:'offlineOnly', title:'Без загрузки карточек', hint:'Только карточки с устройства' },
    { type:'detail', key:'guardExit', page:'exit', title:'Подтверждать выход' }
  ]},
  { id:'audio', title:'Звук', controls:[
    ...(MENU_MUSIC_TRACKS.length ? [{ type:'toggle', key:'musicEnabled', title:'Фоновая музыка' }] : []),
    { type:'volume', key:'masterVolume', title:'Общая громкость' },
    { type:'volume', key:'effectsVolume', title:'Игра и таймер' },
    { type:'volume', key:'buttonVolume', title:'Нажатия' },
    ...(MENU_MUSIC_TRACKS.length ? [{ type:'volume', key:'musicVolume', title:'Громкость музыки' }] : []),
    { type:'signal' }
  ]},
  { id:'device', title:'Устройство', controls:[
    { type:'toggle', key:'keepAwake', title:'Не гасить экран', hint:'Во время раунда, если поддерживается' },
    { type:'toggle', key:'hapticsEnabled', title:'Вибрация', hint:'Если поддерживается устройством' },
    { type:'detail', key:'largeCards', page:'type', title:'Размер текста карточек' },
    { type:'detail', key:'calmMotion', page:'motion', title:'Фоновые эффекты' }
  ]},
  { id:'more', title:'Данные', controls:[{ type:'reset' }]}
]);
export const SETTINGS_TITLES = Object.freeze({home:'Настройки',...Object.fromEntries(Object.entries(FEATURE_PAGES).map(([id,f])=>[id,f.title])),...Object.fromEntries(SETTINGS_SECTIONS.map(s => [s.id,s.title]))});

export function renderUnifySettingsDialog({ settings = {}, resetDataConfirm = false } = {}) {
  const row = (key, title, hint = '') => {
    const on = Boolean(settings[key]);
    return `<button type="button" class="unify-setting-row ${on ? 'is-on' : ''}" data-action="toggle-app-setting" data-setting="${key}" aria-pressed="${on}">
      <span class="unify-setting-copy"><strong>${title}</strong>${hint ? `<small>${hint}</small>` : ''}</span>
      <span class="unify-setting-switch" aria-hidden="true">${on ? 'Вкл' : 'Выкл'}</span></button>`;
  };
  const volume = (key,title) => {
    const value = settings[key] ?? DEFAULT_APP_SETTINGS[key];
    return `<label class="unify-volume-row"><span><strong>${title}</strong><output data-volume-output="${key}">${value}%</output></span><input type="range" min="0" max="100" step="1" data-volume="${key}" value="${value}" aria-label="${title}"></label>`;
  };
  const signalHtml = '<div class="settings-signal-row"><button type="button" class="signal-preview" data-action="settings-signal" aria-label="Проверить сигнал таймера"><svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2h2v1h2v2h2v1h2v2h2v1h-2v2h-2v1H8v2H6v1H4z"/></svg><span>Проверить сигнал таймера</span></button><span class="signal-status" role="status" aria-live="polite"></span></div>';
  const resetHtml = resetDataConfirm
    ? `<div class="unify-reset-confirm" role="alert">
        <p><strong>Удалить данные игры?</strong> Исчезнут имена, партии, результаты, история слов, прогресс, свои и загруженные дополнительные карточки.</p>
        <p>Настройки вернутся к исходным: фильтр 18+ и запрет загрузки карточек отключатся. Приложение и встроенные игры останутся.</p>
        <p>Отменить сброс после подтверждения нельзя.</p>
        <div class="tod-modal-actions">
          <button type="button" class="unify-danger-btn" data-action="confirm-reset-app-data">Да, сбросить</button>
          <button type="button" class="tod-mode-pill" data-action="cancel-reset-app-data">Отмена</button>
        </div>
      </div>`
    : `<p class="setting-explain">Прогресс, имена и свои карточки хранятся на устройстве.</p><button type="button" class="unify-danger-btn is-subtle" data-action="ask-reset-app-data">Сбросить данные и настройки</button>`;
  function control({type,key,title,hint,page}) {
    if(type==='detail')return `<button type="button" class="unify-setting-row" data-action="settings-section" data-section="${page}"><strong>${title}</strong><span aria-hidden="true">›</span></button>`;
    if (type === 'toggle') return row(key,title,key === 'offlineOnly' && settings.offlineOnlyLocal
      ? 'Выбор не сохранён. Здесь карточки не загружаются. После перезапуска проверьте настройку.' : hint);
    if (type === 'volume') return volume(key,title);
    if (type === 'signal') return signalHtml;
    if (type === 'reset') return resetHtml;
    throw new Error('Unknown settings control: ' + type);
  }
  const icons = {"game": "M5 4h10v2h2v3h2v8h-4v-2h-2v-2H7v2H5v2H1V9h2V6h2zM5 8v1H4v2h1v1h2v-1h1V9H7V8zM13 8v2h2V8zM11 10v2h2v-2z", "audio": "M2 8h4V6h2V4h3v12H8v-2H6v-2H2zM13 6h2v2h2v4h-2v2h-2v-3h2V9h-2z", "device": "M2 3h16v11H2zM4 5v7h12V5zM8 16h4v1h3v2H5v-2h3z", "more": "M2 3h6l2 2h8v2H2zM2 8h16v8H2z", "sliders": "M2 4h5V2h3v2h8v2h-8v2H7V6H2zM2 13h9v-2h3v2h4v2h-4v2h-3v-2H2z"};
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" shape-rendering="crispEdges"><path fill-rule="evenodd" d="${icons[key]}"/></svg>`;
  return `<dialog class="unify-dialog settings-tiles-dialog" id="unify-settings-dialog" aria-labelledby="unify-settings-title" data-page="home">
    <div class="settings-frame">
      <header class="settings-heading"><span data-settings-home-mark class="settings-mark">${icon('sliders')}</span><div class="settings-title-group"><small class="settings-trail" hidden></small><h2 tabindex="-1" id="unify-settings-title">Настройки</h2></div></header>
      <div class="settings-scroll">
        <section data-settings-panel="home" class="settings-home"><div class="settings-art" aria-hidden="true"><svg viewBox="0 0 124 72" shape-rendering="crispEdges" aria-hidden="true"><path fill="#a27855" opacity=".4" d="M12 59h102v1H12zM23 63h77v1H23z"/><path fill="#271c23" stroke="#99745c" stroke-width="2" d="M27 21l28-9 12 37-28 9z"/><path fill="#3f3334" stroke="#ab866a" stroke-width="2" d="M38 13l31-5 6 40-31 5z"/><path fill="#4a3931" stroke="#d3ac75" stroke-width="2" d="M48 13h31v40H48z"/><path fill="none" stroke="#8b6a48" d="M51 16h25v34H51z"/><path fill="#efcb86" d="M62 22h3v5h5v3h4v3h-4v3h-5v5h-3v-5h-5v-3h-4v-3h4v-3h5z"/><path fill="#211d23" stroke="#ab866a" stroke-width="2" d="M73 40l12-6 14 6-1 14-13 6-12-7z"/><path fill="#6a5246" d="M74 41l11 5 12-5-12-5z"/><path fill="#e1bb7e" d="M81 40h3v2h-3zM87 39h3v2h-3zM75 45h2v3h-2zM81 51h2v3h-2zM89 47h2v3h-2zM94 46h2v3h-2zM91 52h2v3h-2z"/><path fill="#b79162" d="M21 27h2v3h3v2h-3v3h-2v-3h-3v-2h3zM91 13h2v3h3v2h-3v3h-2v-3h-3v-2h3z"/></svg></div><div class="settings-tiles">${SETTINGS_SECTIONS.map(({id:key,title}) => `<button type="button" class="settings-tile" data-action="settings-section" data-section="${key}"><span class="settings-glyph">${icon(key)}</span><strong>${title}</strong><span class="settings-arrow" aria-hidden="true">›</span></button>`).join('')}</div></section>
        ${SETTINGS_SECTIONS.map(({id,title,controls}) => `<section data-settings-panel="${id}" aria-label="${title}" hidden>${controls.map(control).join('')}</section>`).join('')}
        ${featurePanels(settings,row)}
      </div>
      <footer class="settings-footer"><button type="button" class="settings-back" data-action="settings-back" aria-label="Назад к разделам" hidden><svg aria-hidden="true" viewBox="0 0 16 16" width="22" height="22" fill="currentColor"><path d="M10 2h3v2h-2v2H9v2H7v1h2v2h2v2h2v2h-3v-2H8v-2H6V9H4V7h2V5h2V3h2z"/></svg><span>Назад</span></button><button type="button" class="settings-done" data-action="close-dialog">Готово</button></footer>
    </div>
  </dialog>`;
}

const HUB_GAME_ICONS = Object.freeze({
  "alias": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\" shape-rendering=\"crispEdges\"><path d=\"M2 1H14V2H15V11H14V13H7L3 17V13H2V12H1V2H2Z\" fill=\"#18324d\"/><path d=\"M2 2H14V11H13V12H6L4 14V12H2Z\" fill=\"#f3f5e9\"/><path d=\"M6 4H9V5H10V10H8V8H6V10H4V5H6ZM6 5V7H8V5Z\" fill=\"#35628a\" fill-rule=\"evenodd\"/><path d=\"M11 9H21V10H23V21H22V22H21V23L18 22H11V21H10V10H11Z\" fill=\"#18324d\"/><path d=\"M11 10H21V11H22V20H21V21H19L20 22L17 21H11Z\" fill=\"#9cdbfc\"/><path d=\"M15 12H19V13H20V15H18V16H16V17H15V15H17V14H18V13H16V14H14V13H15ZM15 18H17V20H15Z\" fill=\"#255171\"/></svg>",
  "tod": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" aria-hidden=\"true\" focusable=\"false\" shape-rendering=\"crispEdges\" ><path d=\"M8 1H9V3H10V5H12V7H13V9H14V12H13V14H11V15H5V14H3V12H2V9H3V7H4V5H5V8H6V6H7V3H8Z\" fill=\"#ff9850\"/><path d=\"M8 7H9V9H10V10H11V13H10V14H6V13H5V11H6V10H7V9H8Z\" fill=\"#ffe47a\"/><path d=\"M7 12H9V14H7Z\" fill=\"#fff1bc\"/></svg>",
  "never": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" aria-hidden=\"true\" focusable=\"false\" shape-rendering=\"crispEdges\" ><path d=\"M2 2H14V3H15V11H14V12H7V13H6V14H4V12H2V11H1V3H2Z\" fill=\"#91ebbd\"/><path d=\"M3 3H13V4H3Z\" fill=\"#d1f6d5\"/><path d=\"M3 6H5V8H3ZM7 6H9V8H7ZM11 6H13V8H11Z\" fill=\"#245742\"/></svg>",
  "danetki": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" aria-hidden=\"true\" focusable=\"false\" shape-rendering=\"crispEdges\" ><path fill-rule=\"evenodd\" d=\"M4 1H9V2H11V4H12V9H11V10L15 14L13 16L9 12H4V11H2V9H1V4H2V2H4ZM4 4V5H3V8H4V9H8V8H10V5H9V4Z\" fill=\"#f6d5a0\"/><path d=\"M4 2H8V3H4ZM2 4H3V7H2Z\" fill=\"#fff0c4\"/><path d=\"M12 12L14 14L13 15L11 13Z\" fill=\"#dca56d\"/></svg>"
});

import {EXTRA_META} from '../games/extra/meta.js?v=97';
export function renderUnifyHubView({ aliasWordsCount = 4164, todCardsTotal = 164, neverCardsTotal = 150, companyPlayers = [], onboarding = false, soundEnabled = true, isOnline = false, settings = {}, plusCatalog = [], resetDataConfirm = false, installHtml = '', transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const company = formatCompanySummary(companyPlayers);
  // Preserve the measured line box when asynchronous health checks switch
  // between the online catalogue and local counts. Reserved text is invisible,
  // excluded from accessibility, and never presented as an online card count.
  const caption = (label, count) => {
    const offline = `${label} · ${count}`;
    return `<span class="unify-launch-caption"><span>${isOnline ? label : offline}</span>${isOnline ? `<span class="unify-caption-reserve" aria-hidden="true">${offline}</span>` : ''}</span>`;
  };
  return `<div class="unify-shell${trCls}">
    <button class="unify-hero" type="button" data-action="celebrate-unify" aria-label="Игролампа">
      <img class="unify-crest" src="./icon.svg?v=87" width="44" height="44" alt="" aria-hidden="true">
      <span class="unify-wordmark">Игролампа</span>
    </button>
    <div class="unify-sky-window is-hub-sky" aria-hidden="true"></div>
    <section class="unify-hub-dock">
      <div class="unify-hub-panel">
        <span class="sign-nail n-tl" aria-hidden="true"></span>
        <span class="sign-nail n-tr" aria-hidden="true"></span>
        <span class="sign-nail n-bl" aria-hidden="true"></span>
        <span class="sign-nail n-br" aria-hidden="true"></span>
        <div class="unify-hub-head">
          <button class="unify-dock-icon" type="button" data-action="open-unify-info" aria-label="Об Игролампе и установке" title="Об Игролампе">${ICONS.info}</button>
          <p class="unify-hub-heading">Выбери игру</p>
          <div class="unify-dock-tools">
            <button class="unify-dock-icon" type="button" data-action="open-unify-settings" aria-label="Настройки" title="Настройки">${ICONS.gear}</button>
            ${renderSoundMiniBtn(soundEnabled, 'unify-dock-icon unify-sound-btn')}
          </div>
        </div>
        <div class="unify-game-cards">
          <button class="unify-launch-card is-alias" type="button" data-action="open-alias">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${HUB_GAME_ICONS.alias}</span>
              <div class="unify-launch-info">
                <strong>Alias</strong>
                ${caption('Команды, пары', pluralWordsRu(aliasWordsCount))}
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
          <button class="unify-launch-card is-tod" type="button" data-action="open-tod">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${HUB_GAME_ICONS.tod}</span>
              <div class="unify-launch-info">
                <strong>Правда или действие</strong>
                ${caption('От 2 игроков', pluralCardsRu(todCardsTotal))}
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
          <button class="unify-launch-card is-never" type="button" data-action="open-never">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${HUB_GAME_ICONS.never}</span>
              <div class="unify-launch-info">
                <strong>Я никогда не…</strong>
                ${caption('Для компании', pluralCardsRu(neverCardsTotal))}
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
          <button class="unify-launch-card is-danetki" type="button" data-action="open-danetki">
            <span class="unify-launch-left"><span class="unify-game-emblem" aria-hidden="true">${HUB_GAME_ICONS.danetki}</span>
            <span class="unify-launch-info"><strong>Данетки</strong><span>Загадки для компании</span></span></span>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span></button>
          ${EXTRA_META.map(meta=>`<button class="unify-launch-card extra-launch-card" type="button" data-action="${meta.openAction}" style="--extra-wood:${meta.wood}"><span class="unify-launch-left"><span class="unify-game-emblem" aria-hidden="true"><img src="${meta.icon}" alt=""/></span><span class="unify-launch-info"><strong>${esc(meta.title)}</strong><span>${esc(meta.subtitle)}</span></span></span><span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span></button>`).join('')}
        </div>
        <button class="unify-company-bar" type="button" data-action="open-company" title="Настроить общую компанию друзей для всех игр">
          <span class="unify-company-left">
            ${ICONS.users}
            <span class="unify-company-copy">
              <strong>${esc(company.title)}</strong>
              <span>${esc(company.subtitle)}</span>
            </span>
          </span>
          <span class="unify-company-arrow" aria-hidden="true">${ICONS.next}</span>
        </button>
        <p class="unify-offline-note${isOnline ? ' unify-note-reserve' : ''}"${isOnline ? ' aria-hidden="true"' : ''}>Встроенные карточки</p>
      </div>
    </section>
    ${renderCompanyModal(companyPlayers, { onboarding })}
    ${renderUnifyInfoDialog(installHtml)}
    ${renderUnifySettingsDialog({ settings, resetDataConfirm })}
  </div>`;
}

export function renderTodSetupView({ tod, todStats = null, customCards = [], companyPlayers = [], soundEnabled = true, isOnline = false, hideAdult = false, transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const tierStats = todStats?.[tod.heat];
  const canResetTier = tierStats && tierStats.fresh < tierStats.total;
  const tierCustomCount = tierStats?.custom || 0;
  return `<div class="unify-shell is-tod-setup is-tod-mood-${esc(tod.heat)}${trCls}">
    ${renderPartyHeader({ game: 'tod', playing: false, companyPlayers, soundEnabled })}
    <div class="unify-sky-window" aria-hidden="true"></div>
    <section class="tod-setup-panel unify-stage-content">
      <span class="sign-nail n-tl" aria-hidden="true"></span>
      <span class="sign-nail n-tr" aria-hidden="true"></span>
      <span class="sign-nail n-bl" aria-hidden="true"></span>
      <span class="sign-nail n-br" aria-hidden="true"></span>
      <div class="tod-title-row">
        <p class="tod-section-title">Колода</p>
        <div class="tod-inline-tools">
          <button type="button" class="tod-chip-btn" data-action="tod-open-custom">+ Свои${tierCustomCount ? ` (${tierCustomCount})` : ''}</button>
          ${!isOnline && tierStats ? `<span class="tod-deck-pill">${tierStats.fresh} / ${tierStats.total}${canResetTier ? ` <button type="button" class="tod-deck-reset" data-action="tod-reset-deck" aria-label="Заново: снова играть со всеми карточками этой темы">Заново</button>` : ''}</span>` : ''}
        </div>
      </div>
      <div class="tod-heat-grid${hideAdult ? ' is-family' : ''}">
        <button type="button" class="tod-heat-card ${tod.heat === 'chill' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="chill" aria-pressed="${tod.heat === 'chill'}">
          ${ICONS.candle}<strong>Разогрев</strong><span>Для знакомства</span>
        </button>
        <button type="button" class="tod-heat-card ${tod.heat === 'party' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="party" aria-pressed="${tod.heat === 'party'}">
          ${ICONS.flame}<strong>Весело</strong><span>Для активной игры</span>
        </button>
        ${hideAdult ? '' : `<button type="button" class="tod-heat-card ${tod.heat === 'hot' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="hot" aria-pressed="${tod.heat === 'hot'}">
          ${ICONS.spark}<strong>Жарко 18+</strong><span>Для взрослых</span>
        </button>`}
      </div>
      <p class="tod-section-title">Как выбрать игрока</p>
      <div class="tod-mode-pills">
        <button type="button" class="tod-mode-pill ${tod.turnMode === 'wheel' ? 'is-selected' : ''}" data-action="tod-set-turn-mode" data-mode="wheel" aria-pressed="${tod.turnMode === 'wheel'}">${ICONS.wheel}<span>Колесо</span></button>
        <button type="button" class="tod-mode-pill ${tod.turnMode === 'circle' ? 'is-selected' : ''}" data-action="tod-set-turn-mode" data-mode="circle" aria-pressed="${tod.turnMode === 'circle'}">${ICONS.circle}<span>По кругу</span></button>
      </div>
      <button class="tod-ember-cta" type="button" data-action="tod-start-table"><span>Начать</span>${ICONS.next}</button>
    </section>
    ${renderCompanyModal(companyPlayers, { onboarding: false })}
    ${renderTodCustomModal({ heat: tod.heat, customCards, draftKind: tod.customDraftKind, shareCode: tod.shareCode, importOpen: tod.importOpen, retry: tod.failedEdit?.category === tod.heat ? tod.failedEdit : null })}
    ${renderTodInfoDialog()}
  </div>`;
}

export function renderTodPlayView({ tod, companyPlayers = [], soundEnabled = true, transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const seats = buildCompanySeats(companyPlayers);
  const safeIdx = tod.chosenIdx % seats.length;
  const activePlayer = seats[safeIdx];
  const promptTitle = tod.promptKind === 'truth' ? 'Правда' : tod.promptKind === 'dare' ? 'Действие' : 'Штрафной фант';
  const showTimerChip = ['truth', 'dare', 'fant'].includes(tod.promptKind);
  const timerChipLabel = partyTimerLabel(tod.timerLeftSec ?? PARTY_TIMER_SECONDS, tod.timerRunning);
  const showChoiceSpotlight = !tod.promptKind && (tod.turnMode === 'circle' || Boolean(tod.wheelLanded));
  const spinBusy = Boolean(tod.spinning || tod.revealing);
  const spinLabel = tod.spinning
    ? 'Крутим колесо…'
    : tod.revealing
      ? `Ходит ${activePlayer.label}`
      : 'Крутить колесо';

  return `<div class="unify-shell is-party-play is-tod-mood-${esc(tod.heat)}${trCls}">
    ${renderPartyHeader({ game: 'tod', playing: true, companyPlayers, soundEnabled })}
    <section class="tod-table-stage unify-stage-content">
      ${tod.promptKind
        ? `<article class="tod-prompt-card is-${tod.promptKind}">
             <div class="tod-prompt-top">
               <span class="tod-prompt-badge">${promptTitle}</span><strong class="tod-current-player">${esc(activePlayer.label)}</strong>
               ${showTimerChip ? `<button type="button" class="tod-timer-chip ${tod.timerRunning ? 'is-running' : ''} ${tod.timerLeftSec <= 0 ? 'is-done' : ''}" id="tod-timer-chip" aria-label="${partyTimerAccessibleLabel(tod.timerLeftSec ?? PARTY_TIMER_SECONDS, tod.timerRunning)}" data-action="tod-toggle-action-timer" title="Нажмите, чтобы запустить или поставить на паузу обратный отсчёт">${timerChipLabel}</button>` : ''}
             </div>
             <p class="tod-prompt-text" data-reading-text><span class="reading-copy">${esc(tod.promptText)}</span></p>
             ${tod.promptKind === 'fant'
               ? `<div class="tod-outcome-row">
                    <button class="tod-done-btn" type="button" data-action="tod-next-player">Фант выполнен</button>
                    <button class="tod-fant-btn" type="button" data-action="tod-skip-fant">Пропустить</button>
                  </div>
                  <button class="tod-swap-btn" type="button" data-action="tod-swap">${ICONS.swap}<span>Другой фант</span></button>`
               : `<div class="tod-outcome-row">
                    <button class="tod-done-btn" type="button" data-action="tod-complete">Выполнено</button>
                    <button class="tod-fant-btn" type="button" data-action="tod-fant">Штрафной фант</button>
                  </div>
                  <button class="tod-swap-btn" type="button" data-action="tod-swap">${ICONS.swap}<span>Другая карта</span></button>`}
           </article>`
        : showChoiceSpotlight
          ? `             <div class="tod-choice-spotlight ${tod.turnMode === 'wheel' ? 'is-wheel-reveal' : 'is-circle-turn'}" style="--seat-color:${activePlayer.color}">
               <h2 class="tod-choice-heading" aria-label="Выбирает ${esc(activePlayer.label)}"><strong>${esc(activePlayer.label)}</strong></h2>
               <div class="tod-choice-split">
                 <button class="tod-seal-btn is-truth" type="button" data-action="tod-pick" data-kind="truth">
                   <strong>Правда</strong>
                 </button>
                 <button class="tod-seal-btn is-dare" type="button" data-action="tod-pick" data-kind="dare">
                   <strong>Действие</strong>
                 </button>
               </div>
               ${tod.turnMode === 'wheel'
                 ? `<button class="tod-swap-btn" type="button" data-action="tod-respin">${ICONS.wheel}<span>Крутить ещё</span></button>`
                 : ''}
             </div>`
          : `<div class="tod-wheel-wrap">
               <div class="tod-wheel-clapper" id="tod-wheel-clapper" aria-hidden="true">▼</div>
               <button class="tod-wheel-disc ${tod.revealing ? 'is-landed' : ''}" id="tod-wheel-disc" type="button" data-action="tod-spin" ${spinBusy ? 'disabled' : ''} aria-label="Крутить колесо" style="transform:rotate(${tod.wheelAngle.toFixed(1)}deg)">
                 ${buildTodWheelSvg({ players: seats, chosenIdx: safeIdx, spinning: tod.spinning, wheelAngle: tod.wheelAngle })}
               </button>
             </div>
             <button class="tod-ember-cta" type="button" data-action="tod-spin" ${spinBusy ? 'disabled' : ''}>${ICONS.wheel}<span>${esc(spinLabel)}</span></button>
             <button class="tod-quiet-link" type="button" data-action="tod-skip-spin" ${spinBusy ? 'disabled' : ''}>Ходит ${esc(activePlayer.label)}</button>`}
    </section>
    <div class="party-scene-space" data-party-scene="tod" aria-hidden="true"></div>
    ${renderCompanyModal(companyPlayers, { onboarding: false })}
    ${renderTodInfoDialog()}
  </div>`;
}

export function renderNeverCustomModal({ vibe = 'company', customCards = [], shareCode = '', importOpen = false, retry = null } = {}) {
  const vibeLabels = { company: 'Компания', life: 'Жизненно', spicy: '18+', all: 'Все темы' };
  const list = vibe === 'all' ? customCards : customCards.filter(c => c.vibe === vibe || c.vibe === 'all');
  const rows = list.length
    ? list.map(c => `<div class="unify-edit-row">
        <span class="tod-custom-item-text">…${esc(c.text)}</span>
        <button class="unify-del-btn" type="button" data-action="never-del-custom" data-id="${esc(c.id)}" aria-label="Удалить карточку">×</button>
      </div>`).join('')
    : `<p class="unify-list-empty">Здесь пока нет своих карточек.</p>`;

  return `<dialog class="unify-dialog custom-deck-dialog" id="never-custom-dialog" aria-labelledby="never-custom-title">
    <h3 id="never-custom-title" tabindex="-1" autofocus style="margin:0 0 4px;font-family:var(--font-display)">Свои карточки: ${esc(vibeLabels[vibe] || 'Компания')}</h3>
    <p class="custom-deck-lead" style="margin:0 0 8px;font-size:12px;color:#dfb88d">Закончите фразу «Я никогда не…».</p>
    <div class="custom-deck-scroll">
    <div class="unify-edit-row">
      <input class="unify-input" id="never-custom-input" aria-label="Текст своей карточки" value="${esc(retry?.field === 'custom' ? retry.text : '')}" type="text" maxlength="140" placeholder="Например: пел в лифте">
      <button class="tod-mode-pill is-selected" style="height:32px;padding:0 10px" type="button" data-action="never-add-custom" aria-label="Добавить карточку">+</button>
    </div>
    <div class="unify-list-rows">${rows}</div>
    ${renderCustomDeckTransferTools({ prefix: 'never', totalCustomCount: customCards.length, shareCode, importOpen, retry })}
    </div>
    <div class="custom-deck-footer"><p class="custom-deck-status" role="status" aria-live="polite"></p>
    <button class="tod-mode-pill is-selected" style="width:100%" type="button" data-action="close-dialog">Закрыть</button></div>
  </dialog>`;
}

export function renderNeverSetupView({ never, neverStats = null, customCards = [], companyPlayers = [], soundEnabled = true, isOnline = false, hideAdult = false, transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const vibeStats = neverStats?.[never.vibe];
  const canReset = vibeStats && vibeStats.fresh < vibeStats.total;
  const vibeCustomCount = vibeStats?.custom || 0;
  const vibes = [
    ['company', 'Компания', 'Случаи с друзьями'],
    ['life', 'Жизненно', 'Работа и быт'],
    ['spicy', '18+', 'Свидания и смелое'],
    ['all', 'Все темы', 'Общая колода']
  ].filter(([id]) => !hideAdult || id !== 'spicy');
  return `<div class="unify-shell is-never-mood is-never-vibe-${esc(never.vibe)}${trCls}">
    ${renderPartyHeader({ game: 'never', playing: false, companyPlayers, soundEnabled })}
    <div class="unify-sky-window is-lake-sky" aria-hidden="true"></div>
    <section class="tod-setup-panel unify-stage-content">
      <span class="sign-nail n-tl" aria-hidden="true"></span>
      <span class="sign-nail n-tr" aria-hidden="true"></span>
      <span class="sign-nail n-bl" aria-hidden="true"></span>
      <span class="sign-nail n-br" aria-hidden="true"></span>
      <div class="tod-title-row">
        <p class="tod-section-title">Темы карт</p>
        <div class="tod-inline-tools">
          <button type="button" class="tod-chip-btn" data-action="never-open-custom">+ Свои${vibeCustomCount ? ` (${vibeCustomCount})` : ''}</button>
          ${!isOnline && vibeStats ? `<span class="tod-deck-pill">${vibeStats.fresh} / ${vibeStats.total}${canReset ? ` <button type="button" class="tod-deck-reset" data-action="never-reset-deck" aria-label="Заново: снова играть со всеми карточками этой темы">Заново</button>` : ''}</span>` : ''}
        </div>
      </div>
      <div class="never-vibe-grid${hideAdult ? ' is-family' : ''}">
        ${vibes.map(([id, title, sub]) => `<button type="button" class="tod-heat-card is-never-tile ${never.vibe === id ? 'is-selected' : ''}" data-action="never-set-vibe" data-vibe="${id}" aria-pressed="${never.vibe === id}">
          <strong>${title}</strong><span>${sub}</span>
        </button>`).join('')}
      </div>
      <button class="tod-ember-cta" type="button" data-action="never-start"><span>Начать</span>${ICONS.next}</button>
    </section>
    ${renderCompanyModal(companyPlayers, { onboarding: false })}
    ${renderNeverCustomModal({ vibe: never.vibe, customCards, shareCode: never.shareCode, importOpen: never.importOpen, retry: never.failedEdit?.category === never.vibe ? never.failedEdit : null })}
    ${renderNeverInfoDialog()}
  </div>`;
}

function renderNeverNarratorDialog(seats) {
  return `<dialog class="unify-dialog never-narrator-dialog" id="never-narrator-dialog" aria-labelledby="never-narrator-title" aria-describedby="never-narrator-help">
    <h3 id="never-narrator-title" tabindex="-1" autofocus>Кто поднял руку?</h3>
    <p id="never-narrator-help">Отметьте тех, кто делал это и готов рассказать.</p>
    <div class="never-narrator-grid" role="group" aria-label="Участники, готовые рассказать">
      ${seats.map(seat => `<button type="button" class="never-narrator-seat" data-action="never-narrator-toggle" data-seat-id="${esc(seat.id)}" aria-label="${esc(seat.label)}, место ${seat.slot + 1}" aria-pressed="false" style="--seat-color:${seat.color}"><span class="never-narrator-seat-badge" aria-hidden="true">${seat.slot + 1}</span><span class="never-narrator-seat-label">${esc(seat.label)}</span><span class="never-narrator-seat-tick" aria-hidden="true">✓</span></button>`).join('')}
    </div>
    <output id="never-narrator-count" role="status" aria-live="polite">Отмечено: 0</output>
    <div class="never-narrator-actions"><button class="tod-mode-pill" type="button" data-action="never-narrator-cancel">Отмена</button><button class="tod-mode-pill is-selected" type="button" data-action="never-narrator-confirm" disabled>Выбрать</button></div>
  </dialog>`;
}

export function renderNeverPlayView({ never, companyPlayers = [], soundEnabled = true, transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const seats = buildCompanySeats(companyPlayers);
  const hasPlayers = seats.length > 0;
  const narrator = seats.find(seat => seat.id === never.victimId);
  const narratorColor = narrator?.color || '#dab473';
  return `<div class="unify-shell is-party-play is-never-mood is-never-vibe-${esc(never.vibe)}${trCls}">
    ${renderPartyHeader({ game: 'never', playing: true, companyPlayers, soundEnabled })}
    <section class="tod-table-stage unify-stage-content">
      <article class="tod-prompt-card is-never">
        <div class="tod-prompt-top">
          <span class="tod-prompt-badge">Я НИКОГДА НЕ…</span>
        </div>
        <p class="tod-prompt-text" data-reading-text><span class="reading-copy">${esc(never.text)}</span></p>
        <div class="never-counter-bar">
          <span class="never-counter-label" id="hands-label">Сколько рук подняли?</span>
          <div class="never-stepper" role="group" aria-labelledby="hands-label">
            <button type="button" class="never-step-btn" data-action="never-hands-dec" aria-label="Убрать одну поднятую руку">−</button>
            <strong id="never-hands-val" aria-live="polite">${never.handsCount}</strong>
            <button type="button" class="never-step-btn" data-action="never-hands-inc" aria-label="Добавить одну поднятую руку">+</button>
          </div>
        </div>
        <div class="never-narrator">
          ${hasPlayers ? `<button type="button" class="tod-chip-btn is-on" data-action="never-pick-victim" aria-label="Кто расскажет? Выбрать рассказчика" ${never.handsCount > 0 ? '' : 'disabled'}>${ICONS.dice}<span>Кто расскажет?</span></button><output id="never-narrator-result" class="never-narrator-result" style="--narrator-color:${narratorColor}" role="status" aria-live="polite" aria-atomic="true">${narrator ? `<span class="sr-only">Рассказчик: </span><span data-narrator-name>${esc(narrator.label)}</span>` : ''}</output>` : ''}
        </div>
        <button class="tod-ember-cta" type="button" data-action="never-next"><span>Следующая карта</span></button>
      </article>
    </section>
    <div class="party-scene-space" data-party-scene="never" aria-hidden="true"></div>
    ${renderCompanyModal(companyPlayers, { onboarding: false })}
    ${renderNeverNarratorDialog(seats)}
    ${renderNeverInfoDialog()}
  </div>`;
}

// Keep the native top-layer dialog, editable DOM, and existing card rows alive.
// A delete/add/import is a data edit, not a new navigation or keyboard session.
export function patchCustomDeckDialog(dialog, html, { clearField = null, fieldValue = null } = {}) {
  if (!dialog?.open || !dialog.isConnected) return;
  const template = dialog.ownerDocument.createElement('template');
  template.innerHTML = html;
  const next = template.content.firstElementChild;
  const scroll = dialog.querySelector('.custom-deck-scroll');
  const savedTop = scroll.scrollTop;
  const focused = dialog.ownerDocument.activeElement;
  const list = dialog.querySelector('.unify-list-rows'), desired = next.querySelector('.unify-list-rows');
  const key = row => row.querySelector('[data-id]')?.dataset.id || '';
  const previous = new Map([...list.children].map(row => [key(row), row]));
  let position = list.firstElementChild;
  for (const fresh of [...desired.children]) {
    const old = previous.get(key(fresh));
    const row = old?.isEqualNode(fresh) ? old : fresh;
    if (row !== position) list.insertBefore(row, position);
    previous.delete(key(row));
    if (old && old !== row) old.remove();
    position = row.nextElementSibling;
  }
  for (const row of previous.values()) row.remove();
  for (const button of next.querySelectorAll('.tod-mode-pills button, .unify-share-bar button')) {
    const match = [...dialog.querySelectorAll('[data-action]')].find(x => x.dataset.action === button.dataset.action && x.dataset.kind === button.dataset.kind);
    if (match) match.className = button.className;
  }
  for (const selector of ['.custom-deck-share-field', '.custom-deck-import-field']) {
    const old = dialog.querySelector(selector), fresh = next.querySelector(selector);
    old.hidden = fresh.hidden;
    if (selector === '.custom-deck-share-field' && old.querySelector('input').value !== fresh.querySelector('input').value) old.querySelector('input').value = fresh.querySelector('input').value;
  }
  const consumed = clearField && dialog.querySelector(clearField);
  if (consumed && consumed.value === fieldValue) consumed.value = '';
  scroll.scrollTop = savedTop;
  if (focused && !focused.isConnected) {
    // Keyboard deletion must not leave the focus on an inert page.
    list.querySelector('[data-id]')?.focus({preventScroll:true});
    if (!list.querySelector('[data-id]')) dialog.querySelector('h3')?.focus({preventScroll:true});
  }
  if (consumed && consumed.id.endsWith('-custom-input') && dialog.classList.contains('custom-deck-short')) {
    const sc = scroll.getBoundingClientRect(), field = consumed.getBoundingClientRect();
    const first = list.firstElementChild?.getBoundingClientRect();
    // Let the first new row appear just below the focused editor on short IME
    // viewports. On repeated adds the same input stays at the same coordinate.
    if (first && first.bottom > sc.bottom && field.top > sc.top + 2) scroll.scrollTop += field.top - sc.top - 2;
  }
}

export function showCustomDeckDialog(dialog) {
  if (!dialog || dialog.open) return;
  const d = dialog.ownerDocument, w = d.defaultView, vv = w.visualViewport;
  const reveal = field => {
    const body = field?.closest('.custom-deck-scroll');
    if (!body) return;
    const a = field.getBoundingClientRect(), b = body.getBoundingClientRect();
    if (a.bottom > b.bottom) body.scrollTop += a.bottom - b.bottom + 2;
    else if (a.top < b.top) body.scrollTop -= b.top - a.top + 2;
  };
  let raf = 0;
  const update = () => {
    const unzoomed = vv && Math.abs((vv.scale || 1) - 1) < .02;
    const height = unzoomed ? Math.min(w.innerHeight, vv.height) : w.innerHeight;
    const top = unzoomed ? Math.max(0, vv.offsetTop) : 0;
    dialog.style.setProperty('--custom-visible', Math.floor(height) + 'px');
    dialog.style.setProperty('--custom-visible-top', Math.floor(top) + 'px');
    dialog.classList.toggle('custom-deck-short', height < 460);
    w.cancelAnimationFrame(raf);
    raf = w.requestAnimationFrame(() => { reveal(d.activeElement); raf = w.requestAnimationFrame(() => reveal(d.activeElement)); });
  };
  const focusIn = event => reveal(event.target);
  // Clicking an editor tool while typing must not detach or blur the input.
  const keepTyping = event => {
    const button = event.target.closest('button[data-action]');
    if (button && button.dataset.action !== 'close-dialog' && dialog.contains(d.activeElement) && d.activeElement.matches('input:not([readonly])')) event.preventDefault();
  };
  const observer = new w.MutationObserver(() => { if (!dialog.open || !dialog.isConnected) dispose(); });
  const dispose = () => {
    observer.disconnect(); w.cancelAnimationFrame(raf);
    w.removeEventListener('resize', update); vv?.removeEventListener('resize', update); vv?.removeEventListener('scroll', update);
    dialog.removeEventListener('focusin', focusIn); dialog.removeEventListener('pointerdown', keepTyping);
    dialog.removeEventListener('close', dispose);
  };
  const count = dialog.querySelectorAll('.unify-list-rows [data-id]').length;
  const preferred = Math.min(540, (dialog.id === 'tod-custom-dialog' ? 400 : 350) + Math.min(count,4)*48);
  dialog.style.setProperty('--custom-preferred',preferred+'px');
  update(); dialog.showModal();
  dialog.querySelector('h3')?.focus({preventScroll:true});
  dialog.querySelector('.custom-deck-scroll').scrollTop = 0;
  w.addEventListener('resize', update); vv?.addEventListener('resize', update); vv?.addEventListener('scroll', update);
  dialog.addEventListener('focusin', focusIn); dialog.addEventListener('pointerdown', keepTyping); dialog.addEventListener('close', dispose);
  observer.observe(d.getElementById('app'), {childList:true, subtree:true, attributes:true, attributeFilter:['open']});
}
