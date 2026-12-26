import { computeLibraryStats } from '../engine/match-stats.js?v=101';
import { PIXEL_SNOW_CAP, PX_CHART, PX_TRASH, PX_TROPHY, esc, aliasNameHtml, renderHeader } from './dom.js?v=101';

function formatMatchDate(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function pluralRounds(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n}\u00a0раунд`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n}\u00a0раунда`;
  return `${n}\u00a0раундов`;
}

function goalLabel(match) {
  const modeName = match.mode === 'classic' ? 'Классика' : 'Свои правила';
  const goal = match.scoreMode === 'round' ? pluralRounds(match.goalValue) : `до ${match.goalValue}`;
  return `${modeName} · ${goal}`;
}

function pluralWins(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n}\u00a0победа`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n}\u00a0победы`;
  return `${n}\u00a0побед`;
}

export function renderStatsView({ matchHistory = [] }) {
  const summary = computeLibraryStats(matchHistory);
  const showLeaders = matchHistory.length >= 2 && summary.leaders.length > 0;
  const leadersHtml = showLeaders
    ? `<div class="stats-leaders">
        <div class="stats-subhead">${PX_TROPHY}<span>Лидеры по победам</span></div>
        <div class="leader-list">${summary.leaders.map(item =>
          `<div class="leader-row" style="--team-color:${item.color || '#2e6b3e'}"><span class="leader-name"><i></i>${aliasNameHtml(item.name)}</span><strong class="leader-wins">${pluralWins(item.wins)}</strong></div>`
        ).join('')}</div>
      </div>`
    : '';

  const listHtml = matchHistory.length
    ? `<div class="stats-section-bar">
        <span>Сыгранные партии</span>
        <button class="stats-clear-btn" type="button" data-action="ask-clear-stats">${PX_TRASH}<span>Очистить</span></button>
      </div>
      <div class="match-list">${matchHistory.map(match => {
        const outcome = match.stoppedEarly
          ? 'Партия прервана'
          : match.isDraw
            ? 'Ничья'
            : match.winnerName ? `Победа: ${match.winnerName}` : 'Завершена';
        return `<article class="match-card">
          <div class="match-head">
            <span class="match-date">${esc(formatMatchDate(match.finishedAt))} · ${esc(goalLabel(match))}</span>
            <button class="match-del-btn" type="button" data-action="delete-match" data-id="${esc(match.gameId)}" aria-label="Удалить запись" title="Удалить запись">×</button>
          </div>
          <div class="match-winner">
            ${match.isDraw || match.stoppedEarly ? PX_CHART : PX_TROPHY}
            <strong>${!match.stoppedEarly && !match.isDraw && match.winnerName ? `Победа: ${aliasNameHtml(match.winnerName)}` : esc(outcome)}</strong>
            ${match.bestTurn ? `<span class="match-best">Ход: ${match.bestTurn.net}</span>` : ''}
          </div>
          <div class="match-teams">${(match.teams || []).map((team, idx) =>
            `<span class="match-team-pill ${!match.stoppedEarly && !match.isDraw && match.winnerIndex === idx ? 'is-win' : ''}" style="--team-color:${team.color || '#385c94'}"><i></i><span class="chip-label">${aliasNameHtml(team.name)}</span><b class="chip-num">${team.score}</b></span>`
          ).join('')}</div>
        </article>`;
      }).join('')}</div>`
    : `<div class="stats-empty">
        ${PX_TROPHY}
        <p>Здесь будут результаты ваших партий.</p>
        <button class="sd-btn green" type="button" data-action="new-game">Начать партию</button>
      </div>`;

  return `${renderHeader('stats', 'Статистика')}<main class="library-page">
    <section class="sd-panel library-panel">
      ${PIXEL_SNOW_CAP}
      <div class="library-scroll">
      <div class="stats-kpi-grid">
        <div class="stats-kpi"><strong>${summary.totalRecorded}</strong><span>Партий</span></div>
        <div class="stats-kpi"><strong>${summary.totalGuessed}</strong><span>Угадано</span></div>
        <div class="stats-kpi"><strong>${summary.bestTurn ? summary.bestTurn.net : '—'}</strong><span>Рекорд хода</span></div>
      </div>
      ${leadersHtml}
      ${listHtml}
      </div>
    </section>
  </main>
  <dialog class="sd-panel sheet-dialog" id="clear-stats-dialog" aria-labelledby="clear-stats-title">
    <h2 id="clear-stats-title">Очистить статистику партий?</h2>
    <p>Результаты партий будут удалены. Список угаданных слов сохранится.</p>
    <div class="dialog-actions">
      <button class="sd-btn red" type="button" data-action="confirm-clear-stats">Очистить</button>
      <button class="sd-btn parchment" type="button" data-action="close-dialog">Отмена</button>
    </div>
  </dialog>`;
}
