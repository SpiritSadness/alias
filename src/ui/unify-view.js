import { esc } from './dom.js?v=46';
import { buildTodPlayers } from '../services/tod-deck.js?v=46';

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
  dice: '<svg class="unify-btn-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="5.2" cy="5.2" r="1" fill="currentColor"/><circle cx="10.8" cy="5.2" r="1" fill="currentColor"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="5.2" cy="10.8" r="1" fill="currentColor"/><circle cx="10.8" cy="10.8" r="1" fill="currentColor"/></svg>'
};

const soundSvg = enabled => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/>${enabled ? '<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>' : '<path d="m16 9 5 6m0-6-5 6"/>'}</svg>`;

function renderSoundMiniBtn(soundEnabled, cls = 'unify-mini-btn is-icon-only unify-sound-btn') {
  return `<button class="${cls}" type="button" data-action="toggle-sound" data-unify-sound="1" aria-label="${soundEnabled ? 'Выключить звуки' : 'Включить звуки'}" aria-pressed="${soundEnabled}" title="${soundEnabled ? 'Звук включён' : 'Звук выключен'}">${soundSvg(soundEnabled)}</button>`;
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
  const n = Math.max(2, players.length);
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
    return `<path d="M100 100 L${x1.toFixed(1)} ${y1.toFixed(1)} A86 86 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${isSel ? p.sliceHi : p.slice}" stroke="#2b120b" stroke-width="2.6"/>
      <text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" fill="#fff5de" font-family="Play, Rubik, sans-serif" font-size="${fontSize}" font-weight="700" text-anchor="middle" transform="rotate(${textRot.toFixed(1)}, ${tx.toFixed(1)}, ${ty.toFixed(1)})">${esc(labelText)}</text>`;
  }).join('');

  return `<svg class="tod-wheel-svg" viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="93" fill="#5e3214" stroke="#f0c365" stroke-width="3"/>
    ${wedges}
    <circle cx="100" cy="100" r="20" fill="#2d130d" stroke="#f0c365" stroke-width="3"/>
    <circle cx="100" cy="100" r="7" fill="#ffe17d"/>
  </svg>`;
}

export function renderTodPlayersModal(customPlayers = [], { aliasNames = [] } = {}) {
  const palette = buildTodPlayers(customPlayers);
  const rows = customPlayers.length
    ? customPlayers.map((p, idx) => `<div class="mq-player-edit-row">
        <span class="mq-player-dot" style="background:${palette[idx]?.color || '#f0b840'}"></span>
        <input class="mq-player-input" type="text" data-tod-player-idx="${idx}" maxlength="18" value="${esc(p.name)}" placeholder="Игрок ${idx + 1}" aria-label="Имя участника ${idx + 1}">
        <button class="mq-player-del" type="button" data-action="tod-remove-player" data-idx="${idx}" aria-label="Удалить">×</button>
      </div>`).join('')
    : '<p class="mq-company-empty">Пока имена не заданы — в игре будут «Игрок 1–3». Нажмите «+ Игрок», чтобы вписать друзей.</p>';
  const canImportAlias = Array.isArray(aliasNames) && aliasNames.length >= 2;
  return `<dialog class="mq-dialog" id="tod-players-dialog" aria-labelledby="tod-players-title">
    <h3 id="tod-players-title" style="margin:0 0 4px;font-family:var(--font-display)">Игроки${customPlayers.length ? ` (${customPlayers.length}/10)` : ''}</h3>
    <p style="margin:0;font-size:12px;color:#dfb88d">Общий список для колеса, «По кругу» и ролей.</p>
    <div class="mq-player-rows">${rows}</div>
    <div class="tod-modal-actions">
      <button class="tod-mode-pill" type="button" data-action="tod-add-player" ${customPlayers.length >= 10 ? 'disabled' : ''}>+ Игрок</button>
      ${canImportAlias ? '<button class="tod-mode-pill" type="button" data-action="tod-import-alias" title="Взять имена из настроек Alias">Из Alias</button>' : ''}
      <button class="tod-mode-pill is-selected" type="button" data-action="close-dialog">Готово</button>
    </div>
  </dialog>`;
}

export function renderTodCustomModal({ heat = 'party', customCards = [], draftKind = 'truth' } = {}) {
  const heatNames = { chill: 'Разогрев', party: 'Весело', hot: 'Жарко 18+' };
  const list = customCards.filter(c => c.heat === heat);
  const rows = list.length
    ? list.map(c => `<div class="mq-player-edit-row">
        <span class="tod-custom-tag ${c.kind === 'dare' ? 'is-dare' : 'is-truth'}">${c.kind === 'dare' ? 'Д' : 'П'}</span>
        <span class="tod-custom-item-text">${esc(c.text)}</span>
        <button class="mq-player-del" type="button" data-action="tod-del-custom" data-id="${esc(c.id)}" aria-label="Удалить карточку">×</button>
      </div>`).join('')
    : `<p class="mq-company-empty">В разделе «${heatNames[heat] || 'Весело'}» пока нет своих карточек.</p>`;

  return `<dialog class="mq-dialog" id="tod-custom-dialog" aria-labelledby="tod-custom-title">
    <h3 id="tod-custom-title" style="margin:0 0 4px;font-family:var(--font-display)">Свои карточки (${esc(heatNames[heat] || 'Весело')})</h3>
    <p style="margin:0 0 8px;font-size:12px;color:#dfb88d">Мешаются в общую колоду без повторов.</p>
    <div class="tod-mode-pills" style="margin-bottom:8px">
      <button type="button" class="tod-mode-pill ${draftKind !== 'dare' ? 'is-selected' : ''}" data-action="tod-custom-kind" data-kind="truth">Правда</button>
      <button type="button" class="tod-mode-pill ${draftKind === 'dare' ? 'is-selected' : ''}" data-action="tod-custom-kind" data-kind="dare">Действие</button>
    </div>
    <div class="mq-player-edit-row">
      <input class="mq-player-input" id="tod-custom-input" type="text" maxlength="140" placeholder="Вопрос или задание (от 4 символов)…">
      <button class="tod-mode-pill is-selected" style="height:32px;padding:0 10px" type="button" data-action="tod-add-custom">+</button>
    </div>
    <div class="mq-player-rows">${rows}</div>
    <button class="tod-mode-pill is-selected" style="width:100%" type="button" data-action="close-dialog">Готово</button>
  </dialog>`;
}

export function renderUnifyInfoDialog(installHtml = '') {
  return `<dialog class="mq-dialog" id="unify-info-dialog" aria-labelledby="unify-info-title">
    <h3 id="unify-info-title" style="margin:0 0 6px;font-family:var(--font-display);color:#ffe49c">Unify</h3>
    <div class="unify-about-list">
      <p><strong>Alias</strong> — объяснение слов командами, парами или в дуэли.</p>
      <p><strong>Правда или действие</strong> — колесо, 3 уровня, свои карты и таймер.</p>
      <p><strong>Я никогда не…</strong> — короткие раунды для любой компании.</p>
      <p class="unify-about-note">Работает офлайн на телефоне. Компанию игроков можно переносить между играми.</p>
    </div>
    <div id="unify-install-panel">${installHtml}</div>
    <button class="tod-mode-pill is-selected" style="width:100%;margin-top:8px" type="button" data-action="close-dialog">Понятно</button>
  </dialog>`;
}

export function renderUnifyHubView({ aliasWordsCount = 5431, todCardsTotal = 150, neverCardsTotal = 75, soundEnabled = true, installHtml = '', transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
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
          <button class="unify-dock-icon" type="button" data-action="open-unify-info" aria-label="О приложении и установке" title="О приложении">${ICONS.info}</button>
          <p class="unify-hub-heading">Выбери игру</p>
          ${renderSoundMiniBtn(soundEnabled, 'unify-dock-icon unify-sound-btn')}
        </div>
        <div class="unify-game-cards">
          <button class="unify-launch-card is-alias" type="button" data-action="open-alias">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${ICONS.snowflake}</span>
              <div class="unify-launch-info">
                <strong>Alias</strong>
                <span>Команды, пары · ${pluralWordsRu(aliasWordsCount)}</span>
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
          <button class="unify-launch-card is-tod" type="button" data-action="open-tod">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${ICONS.flame}</span>
              <div class="unify-launch-info">
                <strong>Правда или действие</strong>
                <span>От 2 игроков · ${pluralCardsRu(todCardsTotal)}</span>
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
          <button class="unify-launch-card is-never" type="button" data-action="open-never">
            <div class="unify-launch-left">
              <span class="unify-game-emblem">${ICONS.hand}</span>
              <div class="unify-launch-info">
                <strong>Я никогда не…</strong>
                <span>Для компании · ${pluralCardsRu(neverCardsTotal)}</span>
              </div>
            </div>
            <span class="unify-launch-arrow" aria-hidden="true">${ICONS.next}</span>
          </button>
        </div>
      </div>
    </section>
    ${renderUnifyInfoDialog(installHtml)}
  </div>`;
}

export function renderTodSetupView({ tod, todStats = null, customCards = [], aliasNames = [], soundEnabled = true, transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const tierStats = todStats?.[tod.heat];
  const canResetTier = tierStats && tierStats.fresh < tierStats.total;
  const tierCustomCount = tierStats?.custom || 0;
  return `<div class="unify-shell is-tod-mood-${esc(tod.heat)}${trCls}">
    <header class="unify-header">
      <button class="unify-mini-btn" type="button" data-action="back-unify">${ICONS.back}<span>Unify</span></button>
      <div class="unify-header-actions">
        <button class="unify-mini-btn" type="button" data-action="tod-open-players">${ICONS.users}<span>Игроки${tod.players.length ? ` (${tod.players.length})` : ''}</span></button>
        ${renderSoundMiniBtn(soundEnabled)}
      </div>
    </header>
    <div class="unify-sky-window" style="min-height:150px" aria-hidden="true"></div>
    <section class="tod-setup-panel unify-stage-content">
      <span class="sign-nail n-tl" aria-hidden="true"></span>
      <span class="sign-nail n-tr" aria-hidden="true"></span>
      <span class="sign-nail n-bl" aria-hidden="true"></span>
      <span class="sign-nail n-br" aria-hidden="true"></span>
      <div class="tod-title-row">
        <p class="tod-section-title">Градус вечера</p>
        <div class="tod-inline-tools">
          <button type="button" class="tod-chip-btn" data-action="tod-open-custom">+ Свои${tierCustomCount ? ` (${tierCustomCount})` : ''}</button>
          ${tierStats ? `<span class="tod-deck-pill">${tierStats.fresh} / ${tierStats.total}${canResetTier ? ` <button type="button" class="tod-deck-reset" data-action="tod-reset-deck">Сброс</button>` : ''}</span>` : ''}
        </div>
      </div>
      <div class="tod-heat-grid">
        <button type="button" class="tod-heat-card ${tod.heat === 'chill' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="chill">
          ${ICONS.candle}<strong>Разогрев</strong><span>Лёгкий</span>
        </button>
        <button type="button" class="tod-heat-card ${tod.heat === 'party' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="party">
          ${ICONS.flame}<strong>Весело</strong><span>С движем</span>
        </button>
        <button type="button" class="tod-heat-card ${tod.heat === 'hot' ? 'is-selected' : ''}" data-action="tod-set-heat" data-heat="hot">
          ${ICONS.spark}<strong>Жарко 18+</strong><span>Смелый</span>
        </button>
      </div>
      <div class="tod-title-row" style="margin-bottom:6px">
        <p class="tod-section-title">Кто ходит</p>
        <button type="button" class="tod-chip-btn ${tod.timerEnabled ? 'is-on' : ''}" data-action="tod-toggle-timer" aria-pressed="${Boolean(tod.timerEnabled)}">⏱ 30с: ${tod.timerEnabled ? 'Вкл' : 'Выкл'}</button>
      </div>
      <div class="tod-mode-pills">
        <button type="button" class="tod-mode-pill ${tod.turnMode === 'wheel' ? 'is-selected' : ''}" data-action="tod-set-turn-mode" data-mode="wheel">${ICONS.wheel}<span>Колесо</span></button>
        <button type="button" class="tod-mode-pill ${tod.turnMode === 'circle' ? 'is-selected' : ''}" data-action="tod-set-turn-mode" data-mode="circle">${ICONS.circle}<span>По кругу</span></button>
      </div>
      <button class="tod-ember-cta" type="button" data-action="tod-start-table"><span>Начать</span>${ICONS.next}</button>
    </section>
    ${renderTodPlayersModal(tod.players, { aliasNames })}
    ${renderTodCustomModal({ heat: tod.heat, customCards, draftKind: tod.customDraftKind })}
  </div>`;
}

export function renderTodPlayView({ tod, aliasNames = [], soundEnabled = true, transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const seats = buildTodPlayers(tod.players);
  const safeIdx = tod.chosenIdx % seats.length;
  const activePlayer = seats[safeIdx];
  const promptTitle = tod.promptKind === 'truth' ? 'Правда' : tod.promptKind === 'dare' ? 'Действие' : 'Штрафной фант';
  const showTimerChip = Boolean(tod.timerEnabled && ['dare', 'fant'].includes(tod.promptKind));
  return `<div class="unify-shell is-tod-mood-${esc(tod.heat)}${trCls}">
    <header class="unify-header">
      <button class="unify-mini-btn" type="button" data-action="tod-back-setup">${ICONS.back}<span>Настройки</span></button>
      <div class="unify-header-actions">
        <button class="unify-mini-btn" type="button" data-action="tod-open-players">${ICONS.users}<span>Игроки${tod.players.length ? ` (${tod.players.length})` : ''}</span></button>
        ${renderSoundMiniBtn(soundEnabled)}
        <button class="unify-mini-btn is-icon-only" type="button" data-action="back-unify" aria-label="В хаб Unify" title="В хаб Unify">${ICONS.home}</button>
      </div>
    </header>
    <div class="unify-sky-window" style="min-height:112px" aria-hidden="true"></div>
    <section class="tod-table-stage unify-stage-content">
      ${!tod.promptKind
        ? (tod.turnMode === 'wheel'
          ? `<div class="tod-wheel-wrap">
               <div class="tod-wheel-clapper" id="tod-wheel-clapper" aria-hidden="true">▼</div>
               <div class="tod-wheel-disc" id="tod-wheel-disc" style="transform:rotate(${tod.wheelAngle.toFixed(1)}deg)">
                 ${buildTodWheelSvg({ players: seats, chosenIdx: safeIdx, spinning: tod.spinning, wheelAngle: tod.wheelAngle })}
               </div>
             </div>`
          : `<div class="tod-circle-strip">
               ${seats.map((p, idx) => `<span class="tod-circle-pill ${idx === safeIdx ? 'is-active' : ''}" style="--seat-color:${p.color}">${esc(p.label)}</span>`).join('')}
             </div>`)
        : ''}
      ${tod.promptKind
        ? `<article class="tod-prompt-card is-${tod.promptKind}">
             <div class="tod-prompt-top">
               <span class="tod-prompt-badge">${promptTitle} — ${esc(activePlayer.label)}</span>
               ${showTimerChip ? `<button type="button" class="tod-timer-chip ${tod.timerRunning ? 'is-running' : ''} ${tod.timerLeftSec <= 0 ? 'is-done' : ''}" id="tod-timer-chip" data-action="tod-toggle-action-timer">${tod.timerLeftSec > 0 ? `⏱ ${tod.timerLeftSec}с` : 'Время!'}</button>` : ''}
             </div>
             <p class="tod-prompt-text">${esc(tod.promptText)}</p>
             ${tod.promptKind === 'fant'
               ? `<button class="tod-done-btn" style="width:100%" type="button" data-action="tod-next-player"><span>Фант выполнен</span>${ICONS.next}</button>`
               : `<div class="tod-outcome-row">
                    <button class="tod-done-btn" type="button" data-action="tod-complete">Выполнено</button>
                    <button class="tod-fant-btn" type="button" data-action="tod-fant">Штрафной фант</button>
                  </div>
                  <button class="tod-swap-btn" type="button" data-action="tod-swap">${ICONS.swap}<span>Другая карта</span></button>`}
           </article>`
        : `${tod.turnMode === 'wheel'
             ? `<button class="tod-ember-cta" type="button" data-action="tod-spin" ${tod.spinning ? 'disabled' : ''}>${ICONS.wheel}<span>${tod.spinning ? 'Крутим колесо…' : 'Крутить колесо'}</span></button>`
             : ''}
           <div class="tod-choice-split">
             <button class="tod-seal-btn is-truth" type="button" data-action="tod-pick" data-kind="truth" ${tod.spinning ? 'disabled' : ''}>
               <strong>ПРАВДА</strong><span>${esc(activePlayer.label)} отвечает</span>
             </button>
             <button class="tod-seal-btn is-dare" type="button" data-action="tod-pick" data-kind="dare" ${tod.spinning ? 'disabled' : ''}>
               <strong>ДЕЙСТВИЕ</strong><span>${esc(activePlayer.label)} делает</span>
             </button>
           </div>`}
    </section>
    ${renderTodPlayersModal(tod.players, { aliasNames })}
  </div>`;
}

export function renderNeverCustomModal({ vibe = 'company', customCards = [] } = {}) {
  const vibeLabels = { company: 'Компания', life: 'Жизненно', spicy: '18+', all: 'Все темы' };
  const list = vibe === 'all' ? customCards : customCards.filter(c => c.vibe === vibe || c.vibe === 'all');
  const rows = list.length
    ? list.map(c => `<div class="mq-player-edit-row">
        <span class="tod-custom-item-text">…${esc(c.text)}</span>
        <button class="mq-player-del" type="button" data-action="never-del-custom" data-id="${esc(c.id)}" aria-label="Удалить карточку">×</button>
      </div>`).join('')
    : `<p class="mq-company-empty">В теме «${vibeLabels[vibe] || 'Компания'}» пока нет своих карточек.</p>`;

  return `<dialog class="mq-dialog" id="never-custom-dialog" aria-labelledby="never-custom-title">
    <h3 id="never-custom-title" style="margin:0 0 4px;font-family:var(--font-display)">Свои карточки (${esc(vibeLabels[vibe] || 'Компания')})</h3>
    <p style="margin:0 0 8px;font-size:12px;color:#dfb88d">Продолжают фразу «Я никогда не…» и не повторяются.</p>
    <div class="mq-player-edit-row">
      <input class="mq-player-input" id="never-custom-input" type="text" maxlength="140" placeholder="Например: не пел(а) в лифте…">
      <button class="tod-mode-pill is-selected" style="height:32px;padding:0 10px" type="button" data-action="never-add-custom">+</button>
    </div>
    <div class="mq-player-rows">${rows}</div>
    <button class="tod-mode-pill is-selected" style="width:100%" type="button" data-action="close-dialog">Готово</button>
  </dialog>`;
}

export function renderNeverSetupView({ never, neverStats = null, customCards = [], todPlayers = [], aliasNames = [], soundEnabled = true, transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const vibeStats = neverStats?.[never.vibe];
  const canReset = vibeStats && vibeStats.fresh < vibeStats.total;
  const vibeCustomCount = vibeStats?.custom || 0;
  const vibes = [
    ['company', 'Компания', 'Случаи с друзьями'],
    ['life', 'Жизненно', 'Работа и быт'],
    ['spicy', '18+', 'Свидания и смелое'],
    ['all', 'Все темы', 'Общая колода']
  ];
  return `<div class="unify-shell is-never-mood is-never-vibe-${esc(never.vibe)}${trCls}">
    <header class="unify-header">
      <button class="unify-mini-btn" type="button" data-action="back-unify">${ICONS.back}<span>Unify</span></button>
      <div class="unify-header-actions">
        <button class="unify-mini-btn" type="button" data-action="tod-open-players">${ICONS.users}<span>Игроки${todPlayers.length ? ` (${todPlayers.length})` : ''}</span></button>
        ${renderSoundMiniBtn(soundEnabled)}
      </div>
    </header>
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
          ${vibeStats ? `<span class="tod-deck-pill">${vibeStats.fresh} / ${vibeStats.total}${canReset ? ` <button type="button" class="tod-deck-reset" data-action="never-reset-deck">Сброс</button>` : ''}</span>` : ''}
        </div>
      </div>
      <div class="never-vibe-grid">
        ${vibes.map(([id, title, sub]) => `<button type="button" class="tod-heat-card is-never-tile ${never.vibe === id ? 'is-selected' : ''}" data-action="never-set-vibe" data-vibe="${id}">
          <strong>${title}</strong><span>${sub}</span>
        </button>`).join('')}
      </div>
      <button class="tod-ember-cta" type="button" data-action="never-start"><span>Начать</span>${ICONS.next}</button>
    </section>
    ${renderTodPlayersModal(todPlayers, { aliasNames })}
    ${renderNeverCustomModal({ vibe: never.vibe, customCards })}
  </div>`;
}

export function renderNeverPlayView({ never, todPlayers = [], aliasNames = [], soundEnabled = true, transitioning = false } = {}) {
  const trCls = transitioning ? ' is-transitioning' : '';
  const hasPlayers = buildTodPlayers(todPlayers).length >= 2;
  return `<div class="unify-shell is-never-mood is-never-vibe-${esc(never.vibe)}${trCls}">
    <header class="unify-header">
      <button class="unify-mini-btn" type="button" data-action="never-back-setup">${ICONS.back}<span>Темы</span></button>
      <div class="unify-header-actions">
        <button class="unify-mini-btn" type="button" data-action="tod-open-players">${ICONS.users}<span>Игроки${todPlayers.length ? ` (${todPlayers.length})` : ''}</span></button>
        ${renderSoundMiniBtn(soundEnabled)}
        <button class="unify-mini-btn is-icon-only" type="button" data-action="back-unify" aria-label="В хаб Unify" title="В хаб Unify">${ICONS.home}</button>
      </div>
    </header>
    <div class="unify-sky-window is-lake-sky" aria-hidden="true"></div>
    <section class="tod-table-stage unify-stage-content">
      <article class="tod-prompt-card is-never">
        <div class="tod-prompt-top">
          <span class="tod-prompt-badge">Я НИКОГДА НЕ…</span>
        </div>
        <p class="tod-prompt-text">${esc(never.text)}</p>
        <p class="never-rule-cue">Поднимают руку те, кто так делал</p>
        <div class="never-counter-bar">
          <span class="never-counter-label">Делали так:</span>
          <div class="never-stepper">
            <button type="button" class="never-step-btn" data-action="never-hands-dec" aria-label="Меньше">−</button>
            <strong id="never-hands-val">${never.handsCount}</strong>
            <button type="button" class="never-step-btn" data-action="never-hands-inc" aria-label="Больше">+</button>
          </div>
          ${hasPlayers ? `<button type="button" class="tod-chip-btn is-on" data-action="never-pick-victim" title="Выбрать, кто расскажет историю">${ICONS.dice}<span>Кто пояснит?</span></button>` : ''}
        </div>
        ${never.victim ? `<p class="never-victim-note">Историю рассказывает: <strong>${esc(never.victim)}</strong></p>` : ''}
        <button class="tod-ember-cta" type="button" data-action="never-next"><span>Следующая карта</span>${ICONS.next}</button>
      </article>
    </section>
    ${renderTodPlayersModal(todPlayers, { aliasNames })}
  </div>`;
}
