import { PACKS } from '../../words.js?v=82';
import { PIXEL_SNOW_CAP, PX_SCROLL, PX_TRASH, PX_UNDO, esc, packIcon, renderHeader } from './dom.js?v=93';

export function renderWordsView({ wordPool, wordsFilter = 'mixed', hideAdult = false, isOnline = false }) {
  const breakdown = wordPool.getBreakdown(PACKS, wordsFilter);
  const filters = [
    ['mixed', 'Все'],
    ['easy', 'Лёгкие'],
    ['medium', 'Средние'],
    ['hard', 'Сложные']
  ];
  const visiblePacks = hideAdult ? breakdown.packs.filter(pack => !pack.optIn) : breakdown.packs;
  const anyUsed = breakdown.usedPlayable + (hideAdult ? 0 : breakdown.adultUsed) > 0;

  return `${renderHeader('words', 'Темы слов')}<main class="library-page">
    <section class="sd-panel library-panel">
      ${PIXEL_SNOW_CAP}
      <div class="library-scroll">
      <div class="panel-title">
        <span>${isOnline ? 'Список тем' : 'Сколько слов осталось'}</span>
      </div>
      ${isOnline ? '' : `<div class="stats-kpi-grid">
        <div class="stats-kpi"><strong>${breakdown.freshPlayable.toLocaleString('ru')}</strong><span>Осталось</span></div>
        <div class="stats-kpi"><strong>${breakdown.usedPlayable.toLocaleString('ru')}</strong><span>Угадано</span></div>
        ${hideAdult
          ? '<div class="stats-kpi"><strong>Без 18+</strong><span>Семейный</span></div>'
          : `<div class="stats-kpi"><strong>${breakdown.adultFresh.toLocaleString('ru')}</strong><span>Набор 18+</span></div>`}
      </div>`}

      ${isOnline ? '' : `<div class="segmented words-filter-bar" role="group" aria-label="Сложность">
        ${filters.map(([id, label]) =>
          `<button type="button" class="${wordsFilter === id ? 'active' : ''}" data-action="set-words-filter" data-value="${id}" aria-pressed="${wordsFilter === id}">${label}</button>`
        ).join('')}
      </div>`}

      <div class="pack-list">${visiblePacks.map((pack, idx) => {
        const pct = pack.total ? Math.round((pack.fresh / pack.total) * 100) : 0;
        const resetBtn = !isOnline && pack.used > 0
          ? `<button class="pack-reset-btn" type="button" data-action="ask-reset-pack" data-pack="${esc(pack.id)}" data-pack-name="${esc(pack.name)}" aria-label="Снова играть со словами темы «${esc(pack.name)}»" title="Повторить слова темы">${PX_UNDO}<span>Заново</span></button>`
          : '';
        return `<div class="pack-row ${pack.optIn ? 'is-adult' : ''}">
          <div class="pack-head">
            <span class="pack-name">${pack.optIn ? '<span class="adult-tag">18+</span>' : packIcon(pack.id, idx)}<span>${esc(pack.name)}</span></span>
            <span class="pack-right">${resetBtn}${isOnline ? '' : `<span class="pack-nums"><b>${pack.fresh.toLocaleString('ru')}</b></span>`}</span>
          </div>
          ${isOnline ? '' : `<div class="word-gauge-track"><div class="word-gauge-fill" style="width:${Math.max(pack.fresh ? 3 : 0, pct)}%"></div></div>`}
        </div>`;
      }).join('')}</div>

      ${isOnline ? '' : `<details class="setup-more">
        <summary>${PX_SCROLL}<span>История угаданных слов</span></summary>
        <p class="field-note">Здесь отмечены слова, которые вы угадали в играх без повторов. Пропущенные слова остаются в игре.</p>
        <div class="settings-tools">
          <button class="sd-btn parchment btn-sm" type="button" data-action="export-history">Сохранить в файл</button>
          <button class="sd-btn parchment btn-sm" type="button" data-action="import-history">Добавить из файла</button>
          <input type="file" id="history-file" accept="application/json,.json">
          ${anyUsed ? `<button class="stats-clear-btn" type="button" data-action="ask-reset-all-words">${PX_TRASH}<span>Очистить историю</span></button>` : ''}
        </div>
        <p class="field-note"><a href="./word-data-notice.txt" target="_blank" rel="noopener noreferrer">Источник словаря и лицензия</a></p>
      </details>`}
      </div>
    </section>
  </main>
  <dialog class="sd-panel sheet-dialog" id="history-import-dialog" aria-labelledby="history-import-title">
    <h2 id="history-import-title">Добавить историю из файла?</h2>
    <p id="history-import-description"></p>
    <div class="dialog-actions"><button class="sd-btn green" type="button" data-action="confirm-history-import">Добавить</button><button class="sd-btn parchment" type="button" data-action="close-dialog">Отмена</button></div>
  </dialog>
  <dialog class="sd-panel sheet-dialog" id="reset-words-dialog" aria-labelledby="reset-words-title">
    <h2 id="reset-words-title">Очистить историю угаданных слов?</h2>
    <p id="reset-words-description"></p>
    <div class="dialog-actions"><button class="sd-btn red" type="button" data-action="confirm-reset-words">Начать заново</button><button class="sd-btn parchment" type="button" data-action="close-dialog">Отмена</button></div>
  </dialog>`;
}
