import { FEATURE_PAGES, featurePanels } from './settings-features.js?v=86';
import { DEFAULT_APP_SETTINGS } from '../services/app-settings.js?v=86';
import { PARTY_TIMER_SECONDS, partyTimerLabel, partyTimerAccessibleLabel } from '../services/party-timer.js?v=82';
import { esc } from './dom.js?v=86';
import { buildCompanySeats, formatCompanySummary } from '../services/company-roster.js?v=82';

const ICONS = {
  back: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8 10 12.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  home: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 7.5L8 2.8l5.5 4.7v5.5a.8.8 0 0 1-.8.8H9.8V9.6H6.2v4.2H3.3a.8.8 0 0 1-.8-.8V7.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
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
  gear: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1.8v1.5M8 12.7v1.5M1.8 8h1.5M12.7 8h1.5M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
};

const soundSvg = enabled => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/>${enabled ? '<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>' : '<path d="m16 9 5 6m0-6-5 6"/>'}</svg>`;

export function renderSoundMiniBtn(soundEnabled, cls = 'unify-mini-btn is-icon-only unify-sound-btn') {
  return `<button class="${cls}" type="button" data-action="toggle-sound" data-unify-sound="1" aria-label="${soundEnabled ? 'Выключить звуки' : 'Включить звуки'}" aria-pressed="${soundEnabled}" title="${soundEnabled ? 'Звук включён' : 'Звук выключен'}">${soundSvg(soundEnabled)}</button>`;
}

function renderPartyHeader({ game, playing, companyPlayers, soundEnabled }) {
  const backAction = playing ? `${game}-back-setup` : 'back-unify';
  return `<header class="unify-header party-header">
    <button class="unify-mini-btn party-back" type="button" data-action="${backAction}" aria-label="${playing ? 'Назад к настройкам игры' : 'Вернуться в Unify'}" title="${playing ? 'Настройки игры' : 'Unify'}">${ICONS.back}<span>${playing ? 'Назад' : 'Unify'}</span></button>
    <button class="unify-mini-btn party-company" type="button" data-action="open-company" aria-label="Компания: ${companyPlayers.length || 'игроки'}" title="Общая компания Unify">${ICONS.users}<span>Компания</span>${companyPlayers.length ? `<small aria-hidden="true">${companyPlayers.length}</small>` : ''}</button>
    <button class="unify-mini-btn is-icon-only party-info" type="button" data-action="open-${game}-info" aria-label="Правила игры" title="Правила игры">${ICONS.info}</button>
    ${renderSoundMiniBtn(soundEnabled)}
    <button class="unify-mini-btn is-icon-only party-home" type="button" data-action="back-unify" aria-label="В хаб Unify" title="В хаб Unify">${ICONS.home}</button>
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

export function unifyCrestSvg() {
  return `<svg class="unify-crest" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M24 3l18 11v20L24 45 6 34V14z" fill="rgba(22, 16, 40, 0.78)" stroke="#e6ba65" stroke-width="2"/>
    <path d="M24 7L10 15.5v17L24 41z" fill="#3a6ba6" opacity="0.9"/>
    <path d="M24 7l14 8.5v17L24 41z" fill="#cf5746" opacity="0.9"/>
    <path d="M24 11l-9 5.5v15L24 37z" fill="#7fc6ff" opacity="0.48"/>
    <path d="M24 11l9 5.5v15L24 37z" fill="#ffb863" opacity="0.48"/>
    <path d="M24 12l3.4 8.6L36 24l-8.6 3.4L24 36l-3.4-8.6L12 24l8.6-3.4z" fill="#fff6d4" stroke="#2c193d" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="24" cy="24" r="2.2" fill="#ffe078"/>
  </svg>`;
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

export function renderCompanyModal(customPlayers = [], { onboarding = false } = {}) {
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
    ? `<button class="tod-mode-pill" type="button" data-action="company-add-player" ${customPlayers.length >= 10 ? 'disabled' : ''}>+ Ещё</button>
       <button class="tod-mode-pill is-quiet" type="button" data-action="company-skip">Пропустить</button>
       <button class="tod-mode-pill is-selected" type="button" data-action="company-done">Играть →</button>`
    : `<button class="tod-mode-pill" type="button" data-action="company-add-player" ${customPlayers.length >= 10 ? 'disabled' : ''}>+ Игрок</button>
       <button class="tod-mode-pill is-selected" type="button" data-action="company-done">Готово</button>`;
  return `<dialog class="unify-dialog" id="company-dialog" aria-labelledby="company-title">
    <h3 id="company-title" style="margin:0 0 4px;font-family:var(--font-display)">${heading}</h3>
    <p class="unify-company-lead">Имена необязательны. Состав общий для всех игр.</p>
    <div class="unify-list-rows">${rows}</div>
    <div class="tod-modal-actions">${actionsHtml}</div>
  </dialog>`;
}

function renderCustomDeckTransferTools({ prefix, totalCustomCount = 0, shareCode = '', importOpen = false, retry = null }) {
  return `<div class="unify-share-bar">
      <button type="button" class="tod-chip-btn ${totalCustomCount ? 'is-on' : ''}" data-action="${prefix}-share-custom">Поделиться кодом</button>
      <button type="button" class="tod-chip-btn ${importOpen ? 'is-on' : ''}" data-action="${prefix}-toggle-import">Загрузить код</button>
    </div>
    ${shareCode ? `<div class="unify-edit-row" style="margin-bottom:8px"><input class="unify-input unify-share-code-input" type="text" readonly value="${esc(shareCode)}" aria-label="Код для обмена колодой"></div>` : ''}
    ${importOpen ? `<div class="unify-edit-row" style="margin-bottom:8px"><input class="unify-input" id="${prefix}-import-input" aria-label="Код колоды для импорта" value="${esc(retry?.field === 'import' ? retry.text : '')}" type="text" placeholder="Вставьте UNIFY1:…"><button class="tod-mode-pill is-selected" style="height:32px;padding:0 10px" type="button" data-action="${prefix}-import-custom">Ок</button></div>` : ''}`;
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
    : `<p class="unify-list-empty">В разделе «${heatNames[heat] || 'Весело'}» пока нет своих карточек.</p>`;

  return `<dialog class="unify-dialog" id="tod-custom-dialog" aria-labelledby="tod-custom-title">
    <h3 id="tod-custom-title" style="margin:0 0 4px;font-family:var(--font-display)">Свои карточки (${esc(heatNames[heat] || 'Весело')})</h3>
    <p style="margin:0 0 8px;font-size:12px;color:#dfb88d">Мешаются в общую колоду без повторов.</p>
    <div class="tod-mode-pills" style="margin-bottom:8px">
      <button type="button" class="tod-mode-pill ${draftKind !== 'dare' ? 'is-selected' : ''}" data-action="tod-custom-kind" data-kind="truth">Правда</button>
      <button type="button" class="tod-mode-pill ${draftKind === 'dare' ? 'is-selected' : ''}" data-action="tod-custom-kind" data-kind="dare">Действие</button>
    </div>
    <div class="unify-edit-row">
      <input class="unify-input" id="tod-custom-input" aria-label="Текст своего вопроса или задания" value="${esc(retry?.field === 'custom' ? retry.text : '')}" type="text" maxlength="140" placeholder="Вопрос или задание (от 4 символов)…">
      <button class="tod-mode-pill is-selected" style="height:32px;padding:0 10px" type="button" data-action="tod-add-custom" aria-label="Добавить карточку">+</button>
    </div>
    <div class="unify-list-rows">${rows}</div>
    ${renderCustomDeckTransferTools({ prefix: 'tod', totalCustomCount: customCards.length, shareCode, importOpen, retry })}
    <button class="tod-mode-pill is-selected" style="width:100%" type="button" data-action="close-dialog">Готово</button>
  </dialog>`;
}

export function renderUnifyInfoDialog(installHtml = '') {
  return `<dialog class="unify-dialog" id="unify-info-dialog" aria-labelledby="unify-info-title">
    <h3 id="unify-info-title" style="margin:0 0 8px;font-family:var(--font-display);color:#ffe49c">О проекте Unify</h3>
    <div class="unify-about-list">
      <p><strong>Игровой хаб для живой компании.</strong> Unify создаётся как самостоятельный сборник любимых игр для вечеринок и поездок — без рекламы, назойливых подписок и обязательной регистрации.</p>
      <p><strong>Одна компания на весь вечер.</strong> Соберите друзей один раз в «Компании» и свободно переключайтесь между играми по ходу вечера, не вбивая имена заново.</p>
      <p><strong>Честный офлайн и полный контроль.</strong> Все данные хранятся на вашем телефоне, экран не гаснет в разгар раунда, в ⚙ можно скрыть темы 18+, а своими колодами — делиться по коду.</p>
      <p><strong>Как играть без интернета.</strong> В Alias используется встроенный словарь. В «Данетках» все ситуации встроены: игре не нужен сервер. В «Правде или действии» и «Я никогда не…» есть встроенные колоды, интернет нужен для загрузки дополнительных карточек. В браузере перед первой игрой без сети откройте Unify с интернетом и дождитесь загрузки файлов для офлайн-игры.</p>
      <p class="unify-about-note">Впереди новые игры, свежие паки карт и онлайн-комнаты по коду. Подробные правила каждой игры — по кнопке «i» внутри неё.</p>
      <p class="unify-privacy-row"><a class="unify-privacy-link" href="./privacy.html" target="_blank" rel="noopener noreferrer">Политика конфиденциальности</a></p>
    </div>
    <div id="unify-install-panel">${installHtml}</div>
    <button class="tod-mode-pill is-selected" style="width:100%;margin-top:8px" type="button" data-action="close-dialog">Понятно</button>
  </dialog>`;
}

export function renderTodInfoDialog() {
  return `<dialog class="unify-dialog" id="tod-info-dialog" aria-labelledby="tod-info-title">
    <h3 id="tod-info-title" style="margin:0 0 8px;font-family:var(--font-display);color:#ffe49c">Правила «Правда или действие»</h3>
    <div class="unify-about-list">
      <p><strong>Ход игры:</strong> крутите <em>Колесо</em> (или идите <em>По кругу</em>). Сразу после рулетки откроется выбор для выпавшего игрока — <strong>Правда</strong> или <strong>Действие</strong>.</p>
      <p><strong>Отказ и замена:</strong> если выполнять карту не хочется — жмите <strong>Штрафной фант</strong>, выпадет короткий штраф. Неподходящую карту можно заменить кнопкой <strong>Другая карта</strong>.</p>
      <p><strong>Таймер и градус:</strong> на каждой карточке (Правда, Действие или Фант) есть <strong>таймер на 5 минут</strong> — он не стартует сам, пока вы читаете карту, а запускается по нажатию (ещё раз — пауза). Три уровня меняют колоду и атмосферу.</p>
      <p class="unify-about-note">Через кнопку «Компания» вверху задаются от 2 до 10 общих игроков Unify, а через «+ Свои» можно добавить личные карты и поделиться кодом.</p>
    </div>
    <button class="tod-mode-pill is-selected" style="width:100%;margin-top:4px" type="button" data-action="close-dialog">Понятно</button>
  </dialog>`;
}

export function renderNeverInfoDialog() {
  return `<dialog class="unify-dialog" id="never-info-dialog" aria-labelledby="never-info-title">
    <h3 id="never-info-title" style="margin:0 0 8px;font-family:var(--font-display);color:#ffe49c">Правила «Я никогда не…»</h3>
    <div class="unify-about-list">
      <p><strong>Как читать карту:</strong> один игрок зачитывает фразу после <em>«Я никогда не…»</em> — например: <em>«не забывал имя через 5 секунд»</em>.</p>
      <p><strong>Кто реагирует:</strong> если вы действительно <strong>никогда этого не делали</strong> — молчите. Если <strong>такое с вами было</strong> — поднимайте руку, загибайте палец или честно признавайтесь.</p>
      <p><strong>Счётчик и истории:</strong> кнопками <strong>− / +</strong> отмечайте, сколько человек так делали — персонажи на причале поднимут руки. Кнопка <strong>Кто пояснит?</strong> выберет рассказчика из общей «Компании».</p>
      <p class="unify-about-note">Доступны темы «Компания», «Жизненно», «18+» и «Все темы», плюс кнопка «+ Свои» для своих фраз. Карты не повторяются до сброса колоды.</p>
    </div>
    <button class="tod-mode-pill is-selected" style="width:100%;margin-top:4px" type="button" data-action="close-dialog">Понятно</button>
  </dialog>`;
}

// Navigation order and controls share this schema. key is the owning service's
// setting; non-persistent commands do not introduce preference keys.
export const SETTINGS_SECTIONS = Object.freeze([
  { id:'game', title:'Игра', controls:[
    { type:'toggle', key:'hideAdult', title:'Скрывать темы 18+', hint:'Для всей компании' },
    { type:'detail', key:'guardExit', page:'exit', title:'Защита выхода' },
    { type:'toggle', key:'offlineOnly', title:'Только офлайн', hint:'Карточки с устройства, даже когда есть сеть' }
  ]},
  { id:'audio', title:'Звук', controls:[
    { type:'volume', key:'masterVolume', title:'Общая громкость' },
    { type:'volume', key:'effectsVolume', title:'Игра и таймер' },
    { type:'signal' },
    { type:'volume', key:'buttonVolume', title:'Нажатия' },
    { type:'toggle', key:'ambientEnabled', title:'Звуки фона' },
    { type:'volume', key:'ambientVolume', title:'Громкость фона' }
  ]},
  { id:'device', title:'Устройство', controls:[
    { type:'detail', key:'largeCards', page:'type', title:'Размер текста карточек' },
    { type:'detail', key:'calmMotion', page:'motion', title:'Фоновые эффекты' },
    { type:'toggle', key:'keepAwake', title:'Не гасить экран', hint:'Во время раунда, если поддерживается' },
    { type:'toggle', key:'hapticsEnabled', title:'Вибрация', hint:'Отклик при игре, если поддерживается' }
  ]},
  { id:'more', title:'Ещё', controls:[{ type:'catalog' },{ type:'reset' }]}
]);
export const SETTINGS_TITLES = Object.freeze({home:'Настройки',...Object.fromEntries(Object.entries(FEATURE_PAGES).map(([id,f])=>[id,f.title])),...Object.fromEntries(SETTINGS_SECTIONS.map(s => [s.id,s.title]))});

export function renderUnifySettingsDialog({ settings = {}, plusCatalog = [], resetDataConfirm = false } = {}) {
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
  const catalogHtml = plusCatalog.length
    ? `<details class="unify-plus-box">
        <summary><span>Коллекция Unify+</span><span aria-hidden="true">⌄</span></summary>
        <div class="unify-plus-list">
          ${plusCatalog.map(item => `<div class="unify-plus-row ${item.unlockedInV1 ? 'is-unlocked' : ''}">
            <span>${esc(item.title)}</span>
            <em>${esc(item.unlockedInV1 ? 'Доступно' : 'В планах')}</em>
          </div>`).join('')}
        </div>
        <p class="unify-about-note" style="margin-top:6px">Все игры, имена и колоды хранятся локально на устройстве без рекламы и слежки.</p>
      </details>`
    : '';
  const resetHtml = resetDataConfirm
    ? `<div class="unify-reset-confirm" role="alert">
        <p>Удалить все партии, историю слов, имена и свои карточки с устройства?</p>
        <div class="tod-modal-actions">
          <button type="button" class="unify-danger-btn" data-action="confirm-reset-app-data">Да, очистить всё</button>
          <button type="button" class="tod-mode-pill" data-action="cancel-reset-app-data">Отмена</button>
        </div>
      </div>`
    : `<button type="button" class="unify-danger-btn is-subtle" data-action="ask-reset-app-data">Сбросить все данные</button>`;
  function control({type,key,title,hint,page}) {
    if(type==='detail')return `<button type="button" class="unify-setting-row" data-action="settings-section" data-section="${page}"><strong>${title}</strong><span aria-hidden="true">›</span></button>`;
    if(type==='signal')return '<button type="button" class="signal-preview" data-action="settings-signal"><span aria-hidden="true">▷</span> Проверить сигнал</button><span class="signal-status" role="status">Как в конце раунда.</span>';
    if (type === 'toggle') return row(key,title,key === 'offlineOnly' && settings.offlineOnlyLocal
      ? 'Выбор не сохранён. Только в этой вкладке запросы отключены; после повторного открытия проверьте настройку.' : hint);
    if (type === 'volume') return volume(key,title);
    if (type === 'catalog') return catalogHtml;
    if (type === 'reset') return resetHtml;
    throw new Error('Unknown settings control: ' + type);
  }
  const icons = {"game": "M5 4h10v2h2v3h2v8h-4v-2h-2v-2H7v2H5v2H1V9h2V6h2zM5 8v1H4v2h1v1h2v-1h1V9H7V8zM13 8v2h2V8zM11 10v2h2v-2z", "audio": "M2 8h4V6h2V4h3v12H8v-2H6v-2H2zM13 6h2v2h2v4h-2v2h-2v-3h2V9h-2z", "device": "M2 3h16v11H2zM4 5v7h12V5zM8 16h4v1h3v2H5v-2h3z", "more": "M2 3h6l2 2h8v2H2zM2 8h16v8H2z", "sliders": "M2 4h5V2h3v2h8v2h-8v2H7V6H2zM2 13h9v-2h3v2h4v2h-4v2h-3v-2H2z"};
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" shape-rendering="crispEdges"><path fill-rule="evenodd" d="${icons[key]}"/></svg>`;
  return `<dialog class="unify-dialog settings-tiles-dialog" id="unify-settings-dialog" aria-labelledby="unify-settings-title" data-page="home">
    <div class="settings-frame">
      <header class="settings-heading"><span data-settings-home-mark class="settings-mark">${icon('sliders')}</span><button type="button" class="settings-back" data-action="settings-back" aria-label="Назад к разделам" hidden><svg aria-hidden="true" viewBox="0 0 16 16" width="22" height="22" fill="currentColor"><path d="M10 2h3v2h-2v2H9v2H7v1h2v2h2v2h2v2h-3v-2H8v-2H6V9H4V7h2V5h2V3h2z"/></svg></button><div class="settings-title-group"><small class="settings-trail" hidden></small><h2 tabindex="-1" id="unify-settings-title">Настройки</h2></div></header>
      <div class="settings-scroll">
        <section data-settings-panel="home" class="settings-home"><div class="settings-art" aria-hidden="true"><svg viewBox="0 0 124 72" shape-rendering="crispEdges" aria-hidden="true"><path fill="#a27855" opacity=".4" d="M12 59h102v1H12zM23 63h77v1H23z"/><path fill="#271c23" stroke="#99745c" stroke-width="2" d="M27 21l28-9 12 37-28 9z"/><path fill="#3f3334" stroke="#ab866a" stroke-width="2" d="M38 13l31-5 6 40-31 5z"/><path fill="#4a3931" stroke="#d3ac75" stroke-width="2" d="M48 13h31v40H48z"/><path fill="none" stroke="#8b6a48" d="M51 16h25v34H51z"/><path fill="#efcb86" d="M62 22h3v5h5v3h4v3h-4v3h-5v5h-3v-5h-5v-3h-4v-3h4v-3h5z"/><path fill="#211d23" stroke="#ab866a" stroke-width="2" d="M73 40l12-6 14 6-1 14-13 6-12-7z"/><path fill="#6a5246" d="M74 41l11 5 12-5-12-5z"/><path fill="#e1bb7e" d="M81 40h3v2h-3zM87 39h3v2h-3zM75 45h2v3h-2zM81 51h2v3h-2zM89 47h2v3h-2zM94 46h2v3h-2zM91 52h2v3h-2z"/><path fill="#b79162" d="M21 27h2v3h3v2h-3v3h-2v-3h-3v-2h3zM91 13h2v3h3v2h-3v3h-2v-3h-3v-2h3z"/></svg></div><div class="settings-tiles">${SETTINGS_SECTIONS.map(({id:key,title}) => `<button type="button" class="settings-tile" data-action="settings-section" data-section="${key}"><span class="settings-glyph">${icon(key)}</span><strong>${title}</strong><span class="settings-arrow" aria-hidden="true">›</span></button>`).join('')}</div></section>
        ${SETTINGS_SECTIONS.map(({id,title,controls}) => `<section data-settings-panel="${id}" aria-label="${title}" hidden>${controls.map(control).join('')}</section>`).join('')}
        ${featurePanels(settings,row)}
      </div>
      <footer class="settings-footer"><button type="button" class="settings-done" data-action="close-dialog">Готово</button></footer>
    </div>
  </dialog>`;
}

export function renderUnifyHubView({ aliasWordsCount = 4164, todCardsTotal = 164, neverCardsTotal = 150, companyPlayers = [], onboarding = false, soundEnabled = true, isOnline = false, settings = {}, plusCatalog = [], resetDataConfirm = false, installHtml = '', transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const company = formatCompanySummary(companyPlayers);
  const aliasSub = isOnline ? 'Команды, пары' : `Команды, пары · ${pluralWordsRu(aliasWordsCount)}`;
  const todSub = isOnline ? 'От 2 игроков' : `От 2 игроков · ${pluralCardsRu(todCardsTotal)}`;
  const neverSub = isOnline ? 'Для компании' : `Для компании · ${pluralCardsRu(neverCardsTotal)}`;
  return `<div class="unify-shell${trCls}">
    <button class="unify-hero" type="button" data-action="celebrate-unify" aria-label="Unify">
      ${unifyCrestSvg()}
      <span class="unify-wordmark">UNIFY</span>
    </button>
    <div class="unify-sky-window is-hub-sky" aria-hidden="true"></div>
    <section class="unify-hub-dock unify-stage-content">
      <div class="unify-hub-panel">
        <span class="sign-nail n-tl" aria-hidden="true"></span>
        <span class="sign-nail n-tr" aria-hidden="true"></span>
        <span class="sign-nail n-bl" aria-hidden="true"></span>
        <span class="sign-nail n-br" aria-hidden="true"></span>
        <div class="unify-hub-head">
          <button class="unify-dock-icon" type="button" data-action="open-unify-info" aria-label="О проекте Unify и установке" title="О проекте Unify">${ICONS.info}</button>
          <p class="unify-hub-heading">Выбери игру</p>
          <div class="unify-dock-tools">
            <button class="unify-dock-icon" type="button" data-action="open-unify-settings" aria-label="Настройки приложения" title="Настройки Unify">${ICONS.gear}</button>
            ${renderSoundMiniBtn(soundEnabled, 'unify-dock-icon unify-sound-btn')}
          </div>
        </div>
        <div class="unify-game-cards">
          <button class="unify-launch-card is-alias" type="button" data-action="open-alias">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${ICONS.snowflake}</span>
              <div class="unify-launch-info">
                <strong>Alias</strong>
                <span>${aliasSub}</span>
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
          <button class="unify-launch-card is-tod" type="button" data-action="open-tod">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${ICONS.flame}</span>
              <div class="unify-launch-info">
                <strong>Правда или действие</strong>
                <span>${todSub}</span>
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
          <button class="unify-launch-card is-never" type="button" data-action="open-never">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${ICONS.hand}</span>
              <div class="unify-launch-info">
                <strong>Я никогда не…</strong>
                <span>${neverSub}</span>
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
          <button class="unify-launch-card is-danetki" type="button" data-action="open-danetki">
            <span class="unify-launch-left"><span class="unify-game-emblem" aria-hidden="true"><svg viewBox="0 0 16 16" fill="currentColor"><path fill-rule="evenodd" d="M3 1h6v1h2v2h1v5h-1v1l4 4-2 2-4-5H4v-1H2V8H1V4h1V2h1zm1 3v1H3v2h1v2h4V8h2V5H9V4z"/></svg></span>
            <span class="unify-launch-info"><strong>Данетки</strong><span>Загадки для компании</span></span></span>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span></button>
        </div>
        <button class="unify-company-bar" type="button" data-action="open-company" title="Настроить общую компанию друзей для всех игр Unify">
          <span class="unify-company-left">
            ${ICONS.users}
            <span class="unify-company-copy">
              <strong>${esc(company.title)}</strong>
              <span>${esc(company.subtitle)}</span>
            </span>
          </span>
          <span class="unify-company-arrow" aria-hidden="true">${ICONS.next}</span>
        </button>
        ${isOnline ? '' : '<p class="unify-offline-note">Офлайн · локальная база</p>'}
      </div>
    </section>
    ${renderCompanyModal(companyPlayers, { onboarding })}
    ${renderUnifyInfoDialog(installHtml)}
    ${renderUnifySettingsDialog({ settings, plusCatalog, resetDataConfirm })}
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
        <p class="tod-section-title">Градус вечера</p>
        <div class="tod-inline-tools">
          <button type="button" class="tod-chip-btn" data-action="tod-open-custom">+ Свои${tierCustomCount ? ` (${tierCustomCount})` : ''}</button>
          ${!isOnline && tierStats ? `<span class="tod-deck-pill">${tierStats.fresh} / ${tierStats.total}${canResetTier ? ` <button type="button" class="tod-deck-reset" data-action="tod-reset-deck">Сброс</button>` : ''}</span>` : ''}
        </div>
      </div>
      <div class="tod-heat-grid${hideAdult ? ' is-family' : ''}">
        <button type="button" class="tod-heat-card ${tod.heat === 'chill' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="chill">
          ${ICONS.candle}<strong>Разогрев</strong><span>Лёгкий</span>
        </button>
        <button type="button" class="tod-heat-card ${tod.heat === 'party' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="party">
          ${ICONS.flame}<strong>Весело</strong><span>С движем</span>
        </button>
        ${hideAdult ? '' : `<button type="button" class="tod-heat-card ${tod.heat === 'hot' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="hot">
          ${ICONS.spark}<strong>Жарко 18+</strong><span>Смелый</span>
        </button>`}
      </div>
      <p class="tod-section-title">Кто ходит</p>
      <div class="tod-mode-pills">
        <button type="button" class="tod-mode-pill ${tod.turnMode === 'wheel' ? 'is-selected' : ''}" data-action="tod-set-turn-mode" data-mode="wheel">${ICONS.wheel}<span>Колесо</span></button>
        <button type="button" class="tod-mode-pill ${tod.turnMode === 'circle' ? 'is-selected' : ''}" data-action="tod-set-turn-mode" data-mode="circle">${ICONS.circle}<span>По кругу</span></button>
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
      ? `Выпал(а): ${activePlayer.label}!`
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
               ? `<button class="tod-done-btn" style="width:100%" type="button" data-action="tod-next-player"><span>Фант выполнен</span>${ICONS.next}</button>`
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
             <button class="tod-quiet-link" type="button" data-action="tod-skip-spin" ${spinBusy ? 'disabled' : ''}>Без рулетки: ${esc(activePlayer.label)}</button>`}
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
    : `<p class="unify-list-empty">В теме «${vibeLabels[vibe] || 'Компания'}» пока нет своих карточек.</p>`;

  return `<dialog class="unify-dialog" id="never-custom-dialog" aria-labelledby="never-custom-title">
    <h3 id="never-custom-title" style="margin:0 0 4px;font-family:var(--font-display)">Свои карточки (${esc(vibeLabels[vibe] || 'Компания')})</h3>
    <p style="margin:0 0 8px;font-size:12px;color:#dfb88d">Продолжают фразу «Я никогда не…» и не повторяются.</p>
    <div class="unify-edit-row">
      <input class="unify-input" id="never-custom-input" aria-label="Текст своей карточки" value="${esc(retry?.field === 'custom' ? retry.text : '')}" type="text" maxlength="140" placeholder="Например: не пел(а) в лифте…">
      <button class="tod-mode-pill is-selected" style="height:32px;padding:0 10px" type="button" data-action="never-add-custom" aria-label="Добавить карточку">+</button>
    </div>
    <div class="unify-list-rows">${rows}</div>
    ${renderCustomDeckTransferTools({ prefix: 'never', totalCustomCount: customCards.length, shareCode, importOpen, retry })}
    <button class="tod-mode-pill is-selected" style="width:100%" type="button" data-action="close-dialog">Готово</button>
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
          ${!isOnline && vibeStats ? `<span class="tod-deck-pill">${vibeStats.fresh} / ${vibeStats.total}${canReset ? ` <button type="button" class="tod-deck-reset" data-action="never-reset-deck">Сброс</button>` : ''}</span>` : ''}
        </div>
      </div>
      <div class="never-vibe-grid${hideAdult ? ' is-family' : ''}">
        ${vibes.map(([id, title, sub]) => `<button type="button" class="tod-heat-card is-never-tile ${never.vibe === id ? 'is-selected' : ''}" data-action="never-set-vibe" data-vibe="${id}">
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
          <span class="never-counter-label" id="hands-label">Делали так</span>
          <div class="never-stepper" role="group" aria-labelledby="hands-label">
            <button type="button" class="never-step-btn" data-action="never-hands-dec" aria-label="Убрать одну поднятую руку">−</button>
            <strong id="never-hands-val" aria-live="polite">${never.handsCount}</strong>
            <button type="button" class="never-step-btn" data-action="never-hands-inc" aria-label="Добавить одну поднятую руку">+</button>
          </div>
        </div>
        <div class="never-narrator">
          ${hasPlayers ? `<button type="button" class="tod-chip-btn is-on" data-action="never-pick-victim" aria-label="Кто пояснит? Выбрать или сменить рассказчика">${ICONS.dice}<span>Кто пояснит?</span></button><output id="never-narrator-result" class="never-narrator-result" style="--narrator-color:${narratorColor}" role="status" aria-live="polite" aria-atomic="true">${narrator ? `<span class="sr-only">Рассказчик: </span><span data-narrator-name>${esc(narrator.label)}</span>` : ''}</output>` : ''}
        </div>
        <button class="tod-ember-cta" type="button" data-action="never-next"><span>Следующая карта</span>${ICONS.next}</button>
      </article>
    </section>
    <div class="party-scene-space" data-party-scene="never" aria-hidden="true"></div>
    ${renderCompanyModal(companyPlayers, { onboarding: false })}
    ${renderNeverInfoDialog()}
  </div>`;
}
