import { teamColor } from '../../game-rules.js?v=41';
import { isGameResumable } from '../engine/game-state.js?v=46';
import { HOLLY_SVG, PIXEL_SNOW_CAP, PX_CHART, PX_SCROLL, PX_STAR, PX_TRASH, esc, roundName, renderHeader } from './dom.js?v=46';

export const HERO_PREVIEW_WORDS = [
  'Alias',
  'Снежинка',
  'Мандарин',
  'Хлопушка',
  'Горизонт',
  'Метель'
];

function pluralGames(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} партия`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} партии`;
  return `${n} партий`;
}

export function renderHomeView({ game, matchHistory = [], freshWords = 0, isOnline = false }) {
  const resume = isGameResumable(game);
  const scorePreview = resume && game?.teams?.length
    ? game.teams.slice(0, 4).map((team, idx) =>
        `<span class="resume-chip-inline" style="--team-color:${teamColor(team, idx)}"><i></i><span>${esc(team.name)}</span> <b>${team.score}</b></span>`
      ).join('') + (game.teams.length > 4 ? `<span class="resume-chip-inline">+${game.teams.length - 4}</span>` : '')
    : '';
  const resumeMeta = resume && game
    ? (game.mode === 'custom' && game.scoreMode === 'round'
      ? roundName(game)
      : `Ход ${(game.teams[game.activeTeam]?.turns || 0) + 1} · цель ${game.targetScore}`)
    : '';
  const statsCap = matchHistory.length ? pluralGames(matchHistory.length) : 'История игр';
  const wordsCap = isOnline ? 'Темы и правила' : `Осталось ${freshWords.toLocaleString('ru')}`;

  return `${renderHeader('home')}<main class="home-stage">
    <section class="sign-wrap" aria-label="Заголовок Alias">
      ${PIXEL_SNOW_CAP}
      <div class="holly-tl">${HOLLY_SVG}</div>
      <div class="holly-tr">${HOLLY_SVG}</div>
      <button type="button" class="wood-sign" data-action="celebrate-sign" aria-label="Alias — игра в слова">
        <span class="sign-nail n-tl" aria-hidden="true"></span>
        <span class="sign-nail n-tr" aria-hidden="true"></span>
        <span class="sign-nail n-bl" aria-hidden="true"></span>
        <span class="sign-nail n-br" aria-hidden="true"></span>
        <span class="sign-logo">ALIAS</span>
        <span class="sign-sub">ИГРА В СЛОВА</span>
      </button>
    </section>

    <div class="home-sky-spacer" aria-hidden="true"></div>

    <section class="home-dock">
      ${resume ? `
        <div class="resume-ticket">
          <button class="sd-btn resume-main" type="button" data-action="resume-game">
            <span class="resume-title-row">${PX_STAR}<span>Продолжить</span><span class="resume-pill-meta">${esc(resumeMeta)}</span></span>
            <span class="resume-chips-row">${scorePreview}</span>
          </button>
          <button class="sd-icon-btn resume-discard" type="button" data-action="ask-discard-game" aria-label="Закрыть незавершённую партию" title="Сбросить незавершённую партию">${PX_TRASH}</button>
        </div>
        <div class="home-actions-row">
          <button class="sd-btn parchment btn-mini" type="button" data-action="new-game">
            <span>Новая игра</span>
            <span class="btn-cap">Начать с нуля</span>
          </button>
          <button class="sd-btn parchment btn-mini" type="button" data-action="open-stats">
            <span>${PX_CHART}<span>Статистика</span></span>
            <span class="btn-cap">${esc(statsCap)}</span>
          </button>
          <button class="sd-btn parchment btn-mini" type="button" data-action="open-words">
            <span>${PX_SCROLL}<span>Словарь</span></span>
            <span class="btn-cap">${esc(wordsCap)}</span>
          </button>
        </div>
      ` : `
        <button class="sd-btn button-full" type="button" data-action="new-game">${PX_STAR}<span>Новая игра</span></button>
        <div class="sub-grid">
          <button class="sd-btn parchment btn-sub" type="button" data-action="open-stats">
            <span class="btn-inline">${PX_CHART}<span>Статистика</span></span>
            <span class="btn-cap">${esc(statsCap)}</span>
          </button>
          <button class="sd-btn parchment btn-sub" type="button" data-action="open-words">
            <span class="btn-inline">${PX_SCROLL}<span>Словарь</span></span>
            <span class="btn-cap">${esc(wordsCap)}</span>
          </button>
        </div>
      `}
    </section>
  </main>
  <dialog class="sd-panel sheet-dialog" id="discard-game-dialog" aria-labelledby="discard-game-title">
    <h2 id="discard-game-title">Убрать незавершённую партию?</h2>
    <p>Текущий счёт будет удалён с главного экрана. Сыгранные слова останутся в истории.</p>
    <div class="dialog-actions">
      <button class="sd-btn red" type="button" data-action="confirm-discard-game">Убрать</button>
      <button class="sd-btn parchment" type="button" data-action="close-dialog">Оставить</button>
    </div>
  </dialog>`;
}
