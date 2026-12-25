import { PACKS } from '../../words.js?v=82';
import { selectedCategories, teamColor } from '../../game-rules.js?v=82';
import { PLAY_STYLES, playStyle, entrants } from '../../play-modes.js?v=82';
import { SETUP_STEPS } from '../engine/game-state.js?v=93';
import { normalizePartyMode } from '../engine/party-challenges.js?v=82';
import { HOLLY_SVG, PIXEL_SNOW_CAP, PX_DICE, esc, packIcon, renderHeader, teamIcon } from './dom.js?v=93';
import { renderCompanyModal } from './unify-view.js?v=95';

export function categoryLabel(draft) {
  const selected = selectedCategories(draft);
  if (!selected.length) return 'Все, кроме 18+';
  if (selected.length > 2) return `Выбрано тем: ${selected.length}`;
  return selected.map(id => PACKS.find(pack => pack.id === id)?.name || id).join(', ');
}

function teamFields(draft) {
  if (playStyle(draft) === 'pairs') {
    return draft.participants.map((person, index) => `
      <div class="team-slot participant-slot">
        <div class="slot-left">
          <span class="badge-px" style="background:${teamColor(person, index)}">${teamIcon(index)}</span>
          <input class="player-input" aria-label="Участник ${index + 1}" data-field="participant-name" data-index="${index}" value="${esc(person.name)}" maxlength="24" placeholder="Имя">
        </div>
        <button class="sd-icon-btn sd-icon-sm" type="button" data-action="remove-participant" data-index="${index}" aria-label="Удалить участника ${index + 1}" ${draft.participants.length <= 3 ? 'disabled' : ''}>×</button>
      </div>`).join('');
  }

  return entrants(draft).map((team, teamIndex) => `
    <div class="team-slot team-card" style="--team-color:${teamColor(team, teamIndex)}">
      <div class="team-top">
        <button class="badge-px color-trigger" type="button" data-action="open-colors" data-team="${teamIndex}" style="background:${teamColor(team, teamIndex)}" aria-label="Цвет команды ${teamIndex + 1}" title="Выбрать цвет">
          ${teamIcon(teamIndex)}
        </button>
        <input class="team-name" aria-label="Название команды ${teamIndex + 1}" data-field="team-name" data-team="${teamIndex}" value="${esc(team.name)}" maxlength="30" placeholder="Название">
        ${playStyle(draft) === 'teams' && draft.teams.length > 2 ? `<button class="sd-icon-btn sd-icon-sm" type="button" data-action="remove-team" data-team="${teamIndex}" aria-label="Удалить команду">×</button>` : ''}
      </div>
      <div class="players">${team.players.map((player, playerIndex) => `
        <div class="player-row">
          <input class="player-input" aria-label="Игрок ${playerIndex + 1} команды ${teamIndex + 1}" data-field="player" data-team="${teamIndex}" data-player="${playerIndex}" value="${esc(player)}" maxlength="24" placeholder="Имя игрока">
          <button class="sd-icon-btn sd-icon-xs" type="button" data-action="remove-player" data-team="${teamIndex}" data-player="${playerIndex}" aria-label="Удалить игрока" ${team.players.length <= (playStyle(draft) === 'versus' ? 1 : 2) ? 'disabled' : ''}>×</button>
        </div>`).join('')}
      </div>
      <button class="add-inline-btn" type="button" data-action="add-player" data-team="${teamIndex}" ${team.players.length >= 10 ? 'disabled' : ''}>+ Игрок</button>
    </div>`).join('');
}

function visiblePacks(hideAdult = false) {
  return hideAdult ? PACKS.filter(pack => !pack.optIn) : PACKS;
}

function setupDialogs(draft, { hideAdult = false } = {}) {
  const selected = selectedCategories(draft);
  const list = visiblePacks(hideAdult);
  return `<dialog class="sd-panel sheet-dialog" id="categories-dialog" aria-labelledby="categories-title">
      ${PIXEL_SNOW_CAP}
      <div class="sheet-heading"><h2 id="categories-title">Темы слов</h2><button class="sd-icon-btn sd-icon-sm" type="button" data-action="close-dialog" aria-label="Закрыть выбор тем">×</button></div>
      <button class="category-all ${!selected.length ? 'selected' : ''}" type="button" data-action="categories-all" aria-pressed="${!selected.length}">Все обычные темы</button>
      <div class="category-options">${list.map((pack, idx) => `<label class="${pack.optIn ? 'adult-category' : ''}"><input type="checkbox" data-field="category-multi" value="${pack.id}" ${selected.includes(pack.id) ? 'checked' : ''}><span class="cat-badge">${pack.optIn ? '<span class="adult-tag">18+</span>' : packIcon(pack.id, idx)}</span><span>${esc(pack.name)}${pack.optIn ? '<small>Для взрослой компании</small>' : ''}</span></label>`).join('')}</div>
      <div class="sheet-footer"><span id="category-selection">${esc(categoryLabel(draft))}</span><button class="sd-btn green" style="padding:9px 16px;font-size:15px" type="button" data-action="close-dialog">Готово</button></div>
    </dialog>
    <dialog class="sd-panel sheet-dialog" id="colors-dialog" aria-labelledby="colors-title">
      ${PIXEL_SNOW_CAP}
      <div class="sheet-heading"><h2 id="colors-title">Цвет команды</h2><button class="sd-icon-btn sd-icon-sm" type="button" data-action="close-dialog" aria-label="Закрыть выбор цвета">×</button></div>
      <div id="color-options" class="color-options"></div>
    </dialog>
    <dialog class="sd-panel sheet-dialog" id="new-game-dialog" aria-labelledby="new-game-title">
      <h2 id="new-game-title">Начать новую партию?</h2>
      <p>Текущая незаконченная игра будет сброшена. История слов сохранится.</p>
      <div class="dialog-actions"><button class="sd-btn" type="button" data-action="resume-game">Продолжить старую</button><button class="sd-btn green" type="button" data-action="confirm-start">Начать новую</button><button class="sd-btn parchment" type="button" data-action="close-dialog">Отмена</button></div>
    </dialog>`;
}

export function setupSummaryDetails(draft) {
  return esc(categoryLabel(draft));
}

function quickChips(field, currentVal, options, suffix = '') {
  return `<div class="preset-chips">${options.map(val =>
    `<button type="button" class="preset-chip ${Number(currentVal) === val ? 'active' : ''}" data-action="set-number-preset" data-field="${field}" data-value="${val}">${val}${suffix}</button>`
  ).join('')}</div>`;
}

function setupPlayStyleBar(draft) {
  const activeStyle = playStyle(draft);
  return `<div class="segmented play-style-bar" role="group" aria-label="Формат игры">
      ${PLAY_STYLES.map(s => `<button type="button" class="${activeStyle === s.id ? 'active' : ''}" data-action="set-play-style" data-value="${s.id}" aria-pressed="${activeStyle === s.id}">${s.name}</button>`).join('')}
    </div>`;
}

function setupPlayersTab(draft, unifyPlayers = []) {
  const activeStyle = playStyle(draft);
  const hints = { teams: 'Объясняете своей команде', pairs: 'Каждый каждому по очереди', versus: 'Угадывает другая команда' };
  const addBtn = activeStyle === 'pairs'
    ? `<button class="add-inline-btn" type="button" data-action="add-participant" ${draft.participants.length >= 12 ? 'disabled' : ''}>+ Игрок</button>`
    : activeStyle === 'teams'
      ? `<button class="add-inline-btn" type="button" data-action="add-team" ${draft.teams.length >= 6 ? 'disabled' : ''}>+ Команда</button>`
      : '';
  const totalTeamPlayers = (draft.teams || []).reduce((sum, t) => sum + (t?.players?.length || 0), 0);
  const canShuffle = activeStyle !== 'pairs' && totalTeamPlayers >= 3;
  const filledCompany = Array.isArray(unifyPlayers) ? unifyPlayers.length : 0;

  return `<div class="setup-subbar">
      <span class="tab-hint">${hints[activeStyle]}</span>
      <div class="setup-subbar-tools">
        <button class="dice-btn" type="button" data-action="open-company" title="Редактировать общий список друзей"><span>Компания${filledCompany ? ` (${filledCompany})` : ''}</span></button>
        ${canShuffle ? `<button class="dice-btn" type="button" data-action="shuffle-teams" title="Перемешать игроков по командам">${PX_DICE}<span>Перемешать</span></button>` : ''}
        ${activeStyle !== 'pairs' ? `<button class="dice-btn" type="button" data-action="randomize-teams" title="Случайные названия команд">${PX_DICE}<span>Названия</span></button>` : ''}
      </div>
    </div>
    <div class="team-grid">${teamFields(draft)}</div>
    ${addBtn}`;
}

function setupRulesModeBar(draft) {
  const custom = draft.mode === 'custom';
  const classicSubtitle = playStyle(draft) === 'teams'
    ? '60\u00a0сек · −1\u00a0пропуск · перехваты'
    : '60\u00a0сек · −1\u00a0пропуск · до\u00a030\u00a0оч.';
  return `<div class="mode-grid" role="group" aria-label="Правила игры">
      <button class="mode-card ${!custom ? 'active' : ''}" type="button" data-action="set-mode" data-value="classic" aria-pressed="${!custom}">
        <strong>Классика</strong><small>${classicSubtitle}</small>
      </button>
      <button class="mode-card ${custom ? 'active' : ''}" type="button" data-action="set-mode" data-value="custom" aria-pressed="${custom}">
        <strong>Свои правила</strong><small>Время, очки и штраф</small>
      </button>
    </div>`;
}

function setupRulesTab(draft) {
  const custom = draft.mode === 'custom';
  const timerField = draft.timerMode === 'round' ? 'round-seconds' : 'word-seconds';
  const timerValue = draft.timerMode === 'round' ? draft.roundSeconds : draft.wordSeconds;
  const timerPresets = draft.timerMode === 'round' ? [45, 60, 90, 120] : [15, 30, 45, 60];

  const style = playStyle(draft);
  const partyCadence = custom ? normalizePartyMode(draft.partyMode) : 'off';
  const showStealToggle = custom && style === 'teams' && draft.scoreMode === 'target';

  return `
    ${custom ? `<div class="wizard-option"><span class="field-label">Таймер</span><div class="segmented"><button type="button" class="${draft.timerMode === 'round' ? 'active' : ''}" data-action="set-timer-mode" data-value="round" aria-pressed="${draft.timerMode === 'round'}">На ход</button><button type="button" class="${draft.timerMode === 'word' ? 'active' : ''}" data-action="set-timer-mode" data-value="word" aria-pressed="${draft.timerMode === 'word'}">На слово</button></div></div>
      <div class="wizard-option"><span class="field-label">Победа</span><div class="segmented"><button type="button" class="${draft.scoreMode === 'round' ? 'active' : ''}" data-action="set-score-mode" data-value="round" aria-pressed="${draft.scoreMode === 'round'}">По раундам</button><button type="button" class="${draft.scoreMode === 'target' ? 'active' : ''}" data-action="set-score-mode" data-value="target" aria-pressed="${draft.scoreMode === 'target'}">До очков</button></div></div>` : ''}
    <div class="field-grid">
      ${!custom || draft.scoreMode === 'target'
        ? `<label class="field"><span>Сколько очков до победы</span><div class="num-inline">${quickChips('target-score', draft.targetScore, [20, 30, 50, 75])}<input class="num-compact" type="number" min="5" max="200" step="1" inputmode="numeric" data-field="target-score" value="${draft.targetScore}"></div></label>`
        : `<label class="field"><span>Сколько раундов</span><div class="num-inline">${quickChips('round-count', draft.roundCount, [2, 3, 5, 7])}<input class="num-compact" type="number" min="2" max="20" step="1" inputmode="numeric" data-field="round-count" value="${draft.roundCount}"></div></label>`}
      ${custom
        ? `<label class="field"><span>Секунд ${draft.timerMode === 'round' ? 'на ход' : 'на слово'}</span><div class="num-inline">${quickChips(timerField, timerValue, timerPresets, 'с')}<input class="num-compact" type="number" min="10" max="600" step="1" inputmode="numeric" data-field="${timerField}" value="${timerValue}"></div></label>`
        : ''}
    </div>
    ${custom ? `<div class="wizard-option" style="margin-top:10px"><span class="field-label">При пропуске</span><div class="segmented"><button type="button" class="${!draft.skipPenalty ? 'active' : ''}" data-action="set-skip-penalty" data-value="0" aria-pressed="${!draft.skipPenalty}">Без штрафа</button><button type="button" class="${draft.skipPenalty === 1 ? 'active' : ''}" data-action="set-skip-penalty" data-value="1" aria-pressed="${draft.skipPenalty === 1}">Отнимать очко</button></div></div>
      <div class="wizard-option"><span class="field-label">Если ничья</span><div class="segmented"><button type="button" class="${draft.tieMode !== 'sudden' ? 'active' : ''}" data-action="set-tie-mode" data-value="round">Ещё круг</button><button type="button" class="${draft.tieMode === 'sudden' ? 'active' : ''}" data-action="set-tie-mode" data-value="sudden">Одно слово</button></div></div>
      ${showStealToggle ? `<div class="wizard-option"><span class="field-label">Общий перехват</span><div class="segmented"><button type="button" class="${!draft.stealEnabled ? 'active' : ''}" data-action="set-steal-enabled" data-value="0" aria-pressed="${!draft.stealEnabled}">Выкл</button><button type="button" class="${draft.stealEnabled ? 'active' : ''}" data-action="set-steal-enabled" data-value="1" aria-pressed="${Boolean(draft.stealEnabled)}">Вкл</button></div></div>` : ''}
      <div class="wizard-option"><span class="field-label">Задания на ход</span><div class="segmented"><button type="button" class="${partyCadence === 'off' ? 'active' : ''}" data-action="set-party-mode" data-value="off" aria-pressed="${partyCadence === 'off'}">Выкл</button><button type="button" class="${partyCadence === 'sometimes' ? 'active' : ''}" data-action="set-party-mode" data-value="sometimes" aria-pressed="${partyCadence === 'sometimes'}">Через ход</button><button type="button" class="${partyCadence === 'always' ? 'active' : ''}" data-action="set-party-mode" data-value="always" aria-pressed="${partyCadence === 'always'}">Всегда</button></div></div>` : ''}`;
}

function setupWordsTab(draft, wordPool, { isOnline = false } = {}) {
  const breakdown = wordPool.getBreakdown(PACKS, draft.mode === 'custom' ? draft.difficulty : 'mixed');
  const poolBase = selectedCategories(draft).length
    ? wordPool.getPool(draft).length
    : breakdown.totalPlayable;
  const fresh = wordPool.countFresh(draft);
  const pct = Math.min(100, Math.max(fresh ? 4 : 0, Math.round((fresh / Math.max(1, poolBase)) * 100)));
  return `<div class="field"><span>Темы слов</span>
      <button class="category-select" type="button" data-action="open-categories" aria-haspopup="dialog" aria-controls="categories-dialog">
        <span id="category-button-label">${esc(categoryLabel(draft))}</span>
        <span class="cat-chev">Выбрать ›</span>
      </button>
    </div>
    ${draft.mode === 'custom' ? `<div class="wizard-option" style="margin-top:10px"><span class="field-label">Сложность</span><div class="segmented">${[['mixed', 'Любая'], ['easy', 'Лёгко'], ['medium', 'Средне'], ['hard', 'Сложно']].map(([id, name]) => `<button type="button" class="${draft.difficulty === id ? 'active' : ''}" data-action="set-difficulty" data-value="${id}" aria-pressed="${draft.difficulty === id}">${name}</button>`).join('')}</div></div>` : ''}
    <div class="wizard-option" style="margin-top:10px">
      <span class="field-label">Слова, угаданные раньше</span>
      <div class="segmented" role="group" aria-label="Слова, угаданные раньше">
        <button type="button" class="${!draft.allowRepeats ? 'active' : ''}" data-action="set-allow-repeats" data-value="0" aria-pressed="${!draft.allowRepeats}">Не брать</button>
        <button type="button" class="${draft.allowRepeats ? 'active' : ''}" data-action="set-allow-repeats" data-value="1" aria-pressed="${Boolean(draft.allowRepeats)}">Можно брать</button>
      </div>
    </div>
    ${isOnline ? '' : `<div class="word-gauge">
      <div class="word-gauge-head"><span>Подходящих слов</span><strong id="setup-word-count">${fresh.toLocaleString('ru')}</strong></div>
      <div class="word-gauge-track"><div class="word-gauge-fill" style="width:${pct}%"></div></div>
    </div>`}
    <p class="field-note">${draft.allowRepeats ? 'В этой партии слова не повторяются. Игра не запомнит, какие вы угадали.' : 'Пропущенные слова могут вернуться в другой партии.'}</p>`;
}

export function renderSetupView({ draft, wordPool, unifyPlayers = [], companyPlayers = [], hideAdult = false, isOnline = false }) {
  const step = Math.min(2, Math.max(0, Number(draft.setupStep) || 0));
  const content = step === 0
    ? setupPlayersTab(draft, unifyPlayers)
    : step === 1
      ? setupRulesTab(draft)
      : setupWordsTab(draft, wordPool, { isOnline });

  return `${renderHeader('setup', 'Новая игра')}<main class="setup-wizard">
    <div class="board-wrap${step === 0 ? ' is-participants' : step === 1 ? ' is-rules' : ''}">
      <section class="sd-panel wizard-panel">
        ${PIXEL_SNOW_CAP}
        <div class="holly-tr">${HOLLY_SVG}</div>
        ${step === 0 ? `<div class="participants-format-rail">
          <h2 class="setup-section-title">${SETUP_STEPS[step]}<small aria-hidden="true">${step + 1}&nbsp;/&nbsp;${SETUP_STEPS.length}</small></h2>
          ${setupPlayStyleBar(draft)}
        </div>` : step === 1 ? `<div class="rules-mode-rail">
          <h2 class="setup-section-title">${SETUP_STEPS[step]}<small aria-hidden="true">${step + 1}&nbsp;/&nbsp;${SETUP_STEPS.length}</small></h2>
          ${setupRulesModeBar(draft)}
        </div>` : ''}
        <div class="wizard-scroll">
          ${step === 2 ? `<h2 class="setup-section-title">${SETUP_STEPS[step]}<small aria-hidden="true">${step + 1}&nbsp;/&nbsp;${SETUP_STEPS.length}</small></h2>` : ''}
          <div class="wizard-content">${content}</div>
          <div id="setup-error" tabindex="-1"></div>
        </div>
        <nav class="stardew-tabs" aria-label="Разделы настройки">
          ${SETUP_STEPS.map((name, idx) => `<button type="button" class="tab-item ${idx === step ? 'on' : ''}" data-action="setup-step" data-step="${idx}" ${idx === step ? 'aria-current="page"' : ''}>${name}</button>`).join('')}
        </nav>
        <div class="setup-foot">
          <div class="setup-foot-row"><button class="sd-btn green button-grow" type="button" data-action="start-game">Начать игру</button>${step < 2 ? '<button class="sd-btn parchment setup-step-secondary" type="button" data-action="setup-next"><span>Далее</span><span class="setup-step-arrow" aria-hidden="true">›</span></button>' : '<button class="sd-btn parchment setup-step-secondary" type="button" data-action="setup-back-step"><span class="setup-step-arrow" aria-hidden="true">‹</span><span>Назад</span></button>'}</div>
        </div>
      </section>
    </div>
  </main>${setupDialogs(draft, { hideAdult })}${renderCompanyModal(companyPlayers, { onboarding: false })}`;
}

export function refreshCategorySetupUi(root, draft, wordPool) {
  const selected = selectedCategories(draft);
  for (const input of root.querySelectorAll('[data-field="category-multi"]')) input.checked = selected.includes(input.value);
  const all = root.querySelector('[data-action="categories-all"]');
  all?.classList.toggle('selected', !selected.length);
  all?.setAttribute('aria-pressed', String(!selected.length));
  for (const node of root.querySelectorAll('#category-selection, #category-button-label')) {
    node.textContent = categoryLabel(draft);
  }
  const fresh = wordPool.countFresh(draft);
  const count = root.querySelector('#setup-word-count');
  if (count) count.textContent = fresh.toLocaleString('ru');
  const fill = root.querySelector('.word-gauge-fill');
  if (fill) {
    const breakdown = wordPool.getBreakdown(PACKS, draft.mode === 'custom' ? draft.difficulty : 'mixed');
    const poolBase = selected.length ? wordPool.getPool(draft).length : breakdown.totalPlayable;
    const pct = Math.min(100, Math.max(fresh ? 4 : 0, Math.round((fresh / Math.max(1, poolBase)) * 100)));
    fill.style.width = `${pct}%`;
  }
}
