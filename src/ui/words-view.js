import { PACKS } from '../../words.js?v=41';
import { PIXEL_SNOW_CAP, PX_SCROLL, esc, packIcon, renderHeader } from './dom.js?v=44';

export function renderWordsView({ wordPool, wordsFilter = 'mixed' }) {
  const breakdown = wordPool.getBreakdown(PACKS, wordsFilter);
  const filters = [
    ['mixed', 'Все'],
    ['easy', 'Лёгкие'],
    ['medium', 'Средние'],
    ['hard', 'Сложные']
  ];

  return `${renderHeader('words', 'Словарь')}<main class="library-page">
    <section class="sd-panel library-panel">
      ${PIXEL_SNOW_CAP}
      <div class="panel-title">
        <span>Запас слов</span>
      </div>
      <div class="stats-kpi-grid">
        <div class="stats-kpi"><strong>${breakdown.freshPlayable.toLocaleString('ru')}</strong><span>Осталось</span></div>
        <div class="stats-kpi"><strong>${breakdown.usedPlayable.toLocaleString('ru')}</strong><span>Сыграно</span></div>
        <div class="stats-kpi"><strong>${breakdown.adultFresh.toLocaleString('ru')}</strong><span>Набор 18+</span></div>
      </div>

      <div class="segmented words-filter-bar" role="group" aria-label="Сложность">
        ${filters.map(([id, label]) =>
          `<button type="button" class="${wordsFilter === id ? 'active' : ''}" data-action="set-words-filter" data-value="${id}" aria-pressed="${wordsFilter === id}">${label}</button>`
        ).join('')}
      </div>

      <div class="pack-list">${breakdown.packs.map((pack, idx) => {
        const pct = pack.total ? Math.round((pack.fresh / pack.total) * 100) : 0;
        return `<div class="pack-row ${pack.optIn ? 'is-adult' : ''}">
          <div class="pack-head">
            <span class="pack-name">${pack.optIn ? '<span class="adult-tag">18+</span>' : packIcon(pack.id, idx)}<span>${esc(pack.name)}</span></span>
            <span class="pack-nums"><b>${pack.fresh.toLocaleString('ru')}</b></span>
          </div>
          <div class="word-gauge-track"><div class="word-gauge-fill" style="width:${Math.max(pack.fresh ? 3 : 0, pct)}%"></div></div>
        </div>`;
      }).join('')}</div>

      <details class="setup-more">
        <summary>${PX_SCROLL}<span>Перенос истории слов</span></summary>
        <p class="field-note">Сыгранные слова не повторяются в партиях. Историю можно перенести на другой телефон файлом JSON.</p>
        <div class="settings-tools">
          <button class="sd-btn parchment btn-sm" type="button" data-action="export-history">Скачать историю</button>
          <button class="sd-btn parchment btn-sm" type="button" data-action="import-history">Загрузить историю</button>
          <input type="file" id="history-file" accept="application/json,.json">
        </div>
        <p class="field-note"><a href="./word-data-notice.txt" target="_blank" rel="noopener noreferrer">Источник словаря и лицензия</a></p>
      </details>
    </section>
  </main>
  <dialog class="sd-panel sheet-dialog" id="history-import-dialog" aria-labelledby="history-import-title">
    <h2 id="history-import-title">Загрузить историю?</h2>
    <p id="history-import-description"></p>
    <div class="dialog-actions"><button class="sd-btn green" type="button" data-action="confirm-history-import">Добавить</button><button class="sd-btn parchment" type="button" data-action="close-dialog">Отмена</button></div>
  </dialog>`;
}
