import { buildTurnSummary, teamColor, additionalTurnChanges } from '../../game-rules.js?v=101';
import { playStyle, turnRoles, lastGuessers } from '../../play-modes.js?v=82';
import { sameWordOccurrence, reviewWords } from '../../review.js?v=101';
import { cycleSize, needsFullCircle, nextStealMilestone, stealsEnabled, willTriggerStealThisTurn } from '../engine/game-state.js?v=101';
import { completedReviewTurns, countRoundWins, timerLeft } from '../engine/turn-engine.js?v=101';
import {
  HOLLY_SVG,
  PIXEL_SNOW_CAP,
  PX_BOLT,
  PX_CHECK,
  PX_CLOCK,
  PX_CROSS,
  PX_FLAG,
  PX_PAUSE,
  PX_PINE,
  PX_PLAY,
  PX_SCROLL,
  PX_STAR,
  PX_TROPHY,
  PX_UNDO,
  esc, aliasNameHtml, aliasDirectionHtml, aliasTurnTitle,
  formatTime,
  roundName,
  renderHeader,
  teamIcon
} from './dom.js?v=101';

export function currentStreak(game) {
  const actions = game?.actions;
  if (!Array.isArray(actions) || !actions.length) return 0;
  let streak = 0;
  for (let i = actions.length - 1; i >= 0; i--) {
    if (actions[i]?.type === 'correct') streak++;
    else break;
  }
  return streak;
}

function bestTurnSummary(game) {
  const turns = game?.turnHistory;
  if (!Array.isArray(turns) || !turns.length) return null;
  let best = null;
  for (const turn of turns) {
    if (!turn || turn.special || !Number.isFinite(turn.net)) continue;
    const net = turn.net || 0;
    const bestNet = best?.net || 0;
    if (!best || net > bestNet || (net === bestNet && (turn.correct || 0) > (best.correct || 0))) {
      best = turn;
    }
  }
  return best;
}

function renderBestTurnBadge(game) {
  const best = bestTurnSummary(game);
  if (!best) return '';
  const netText = best.net > 0 ? `+${best.net}` : String(best.net);
  const detail = best.net !== best.correct
    ? `${netText} (${best.correct} угадано)`
    : `${best.correct} угадано`;
  return `<div class="best-turn-badge">${PX_STAR}<div><span>Лучший ход партии</span><strong>${aliasNameHtml(best.teamName)} · ${detail}</strong></div></div>`;
}

function renderScores(game) {
  const roundMode = game.mode === 'custom' && game.scoreMode === 'round';
  const roundWins = roundMode ? countRoundWins(game) : null;
  return `<div class="score-strip" aria-label="Счёт">${game.teams.map((team, index) => `
    <div class="score-item ${index === game.activeTeam ? 'active' : ''}" style="--team-color:${teamColor(team, index)}">
      <span class="score-dot">${teamIcon(index)}</span>
      <span class="score-name">${aliasNameHtml(team.name)}</span>
      <strong>${team.score}</strong>
      ${roundWins ? `<small title="Победы в раундах">${PX_TROPHY} ${roundWins[index]}</small>` : ''}
    </div>`).join('')}</div>`;
}

function gameHeader(game, customTitle = '') {
  const roundScoring = game.mode === 'custom' && game.scoreMode === 'round';
  const title = customTitle || (roundScoring
    ? `${roundName(game)}${game.roundCount && game.roundNumber <= game.roundCount ? ` / ${game.roundCount}` : ''}`
    : `Ход ${(game.teams[game.activeTeam]?.turns || 0) + 1}`);
  return `${renderHeader('game', title)}`;
}

function renderHudGoal(game) {
  if (game.mode === 'custom' && game.scoreMode === 'round' && !game.special) return '';
  if (game.special) return `цель\u00a0${game.targetScore}`;
  if (willTriggerStealThisTurn(game)) return `цель\u00a0${game.targetScore}, дальше перехват`;
  const nextSteal = nextStealMilestone(game);
  if (nextSteal != null) return `цель\u00a0${game.targetScore} · перехват на\u00a0${nextSteal}`;
  return `цель\u00a0${game.targetScore}`;
}

function renderHudBanner(game) {
  const team = game.teams[game.activeTeam];
  const goalText = renderHudGoal(game);
  const style = playStyle(game);
  const roles = turnRoles(game);
  const explainer = style === 'versus' ? game.teams[roles.explainerIndex]?.name : roles.explainers;
  const receiver = style === 'versus' ? team.name : roles.guessers;
  const direction = esc(`Объясняет: ${explainer}. Угадывает: ${style === 'teams' ? team.name : receiver}.`);
  const titleHtml = game.special
    ? '<div class="hud-team">Общий перехват</div>'
    : style === 'teams'
      ? `<div class="hud-team" role="group" aria-label="${direction}" title="${direction}"><i class="team-dot" aria-hidden="true"></i><strong>${aliasNameHtml(team.name)}</strong></div>`
      : `<div class="hud-team hud-role-flow" role="group" aria-label="${direction}" title="${direction}"><span class="hud-role-name" aria-hidden="true" style="--role-color:${teamColor(game.teams[roles.explainerIndex], roles.explainerIndex)}"><i aria-hidden="true"></i><strong>${aliasNameHtml(explainer)}</strong></span><span class="hud-recipient-flow" aria-hidden="true"><span class="hud-verb">→</span><span class="hud-role-name hud-guessers" aria-hidden="true" style="--role-color:${teamColor(team, game.activeTeam)}"><i aria-hidden="true"></i><strong>${aliasNameHtml(receiver)}</strong></span></span></div>`;
  const clockText = game.special
    ? `${game.specialPlayed}/5`
    : formatTime(timerLeft(game));

  const miniScores = game.teams.map((t, i) =>
    `<span class="hud-mini-chip ${i === game.activeTeam ? 'is-active' : ''}" style="--team-color:${teamColor(t, i)}" title="${esc(t.name)}" aria-label="${esc(t.name)}: ${t.score}"><i aria-hidden="true"></i><b>${t.score}</b></span>`
  ).join('');

  return `<div class="sd-panel hud-card" style="--team-color:${teamColor(team, game.activeTeam)}">
    <div class="hud-left">
      ${titleHtml}
      <div class="hud-score" id="hud-score-anchor">${miniScores}<span class="hud-goal" id="hud-goal-text" ${goalText ? '' : 'hidden'}>${goalText}</span></div>
    </div>
    <div class="timer-pill" id="${game.special ? 'special-counter' : 'timer-value'}">${clockText}</div>
  </div>
  ${game.special ? '' : '<div class="energy-wrap"><div class="energy-fill" id="timer-fill"></div></div>'}`;
}

function renderHandoff(game) {
  const team = game.teams[game.activeTeam];
  const color = teamColor(team, game.activeTeam);
  const roles = turnRoles(game);
  const style = playStyle(game);
  const special = stealsEnabled(game) && team.stealNext;
  const explainerTeamName = game.teams[roles.explainerIndex]?.name || roles.explainers;
  const crestLabel = style === 'pairs'
    ? `Пара\u00a0${game.pairIndex + 1} из\u00a0${game.pairSchedule.length}`
    : style === 'versus'
      ? 'Дуэль'
      : team.name;
  const mainHeading = special
    ? 'Общий перехват'
    : style === 'teams'
      ? `Объясняет ${aliasNameHtml(roles.explainers)}`
      : style === 'versus'
        ? `Объясняет: ${aliasNameHtml(explainerTeamName)}`
        : `${aliasNameHtml(roles.explainers)} загадывает`;
  const targetBadge = !special && style !== 'teams'
    ? `<div class="handoff-target" style="--team-color:${color}"><i class="team-dot" aria-hidden="true"></i><span>Отгадыва${style === 'versus' ? 'ют' : 'ет'}: <strong>${aliasNameHtml(team.name)}</strong></span></div>`
    : '';
  const challengeBanner = !special && game.turnChallenge
    ? `<div class="challenge-banner"><strong>Задание на ход: ${esc(game.turnChallenge.title)}</strong><span>${esc(game.turnChallenge.hint)}</span></div>`
    : '';
  const subNote = special
    ? '5\u00a0карточек без таймера — слово отгадывают все команды сразу'
    : style === 'pairs'
      ? 'Передайте телефон загадывающему'
      : style === 'versus'
        ? `${game.teams[roles.explainerIndex].players.map(aliasNameHtml).join(', ')} →&nbsp;${team.players.map(aliasNameHtml).join(', ')}`
        : 'Передайте телефон и нажмите кнопку';
  return `${gameHeader(game)}<main class="game-frame handoff-screen">
    ${renderScores(game)}
    <section class="sd-panel turn-card center has-team-crest ${special ? 'is-special-card' : ''}" style="--team-color:${color}">
      ${PIXEL_SNOW_CAP}<div class="holly-tl">${HOLLY_SVG}</div><div class="holly-tr">${HOLLY_SVG}</div>
      <div class="team-crest">${special ? PX_BOLT : teamIcon(game.activeTeam)}<span>${aliasNameHtml(crestLabel)}</span></div>
      <h1>${mainHeading}</h1>
      ${targetBadge}
      ${challengeBanner}
      <p class="handoff-note">${subNote}</p>
      <button class="sd-btn green button-full" type="button" data-action="start-turn">Начать ход</button>
    </section>
  </main>`;
}

export const COUNTDOWN_RING_CIRCUMFERENCE = 490.1;

export function countdownCue(step) {
  switch (Number(step) || 0) {
    case 3: return 'На старт';
    case 2: return 'Внимание';
    case 1: return 'Почти!';
    default: return 'Поехали!';
  }
}

function renderCountdown(game) {
  const team = game.teams[game.activeTeam];
  const roles = turnRoles(game);
  const style = playStyle(game);
  const heading = game.countdownNext === 'sudden'
    ? 'Общее слово для финалистов'
    : style === 'teams'
      ? aliasNameHtml(team.name)
      : style === 'versus'
        ? aliasDirectionHtml(game.teams[roles.explainerIndex]?.name || roles.explainers, team.name)
        : aliasDirectionHtml(roles.explainers, roles.guessers);
  const challengeNote = game.countdownNext !== 'sudden' && !game.special && game.turnChallenge
    ? `<p class="countdown-challenge">Задание: ${esc(game.turnChallenge.title)}</p>`
    : '';
  const step = game.countdownValue ?? 3;
  const accent = teamColor(game.activeTeam);
  const bulbs = Array.from({ length: 12 }, (_, index) => `<span class="cd-bulb" style="--i:${index}" aria-hidden="true"></span>`).join('');
  return `${gameHeader(game, 'Приготовьтесь')}<main class="game-frame countdown-screen">
    <section class="countdown-stage center" aria-label="Обратный отсчёт" data-cd-step="${step}" style="--cd-accent:${accent}">
      <p class="countdown-who">${heading}</p>
      ${challengeNote}
      <div class="countdown-orb-stage is-pulsing" id="countdown-orb-stage">
        <div class="countdown-aura" aria-hidden="true"></div>
        <span class="countdown-ripple" aria-hidden="true"></span>
        <span class="countdown-ripple delay" aria-hidden="true"></span>
        <div class="countdown-garland" aria-hidden="true">${bulbs}</div>
        <div class="countdown-orb countdown-medallion">
          <div class="countdown-crest" aria-hidden="true">${HOLLY_SVG}</div>
          <svg class="countdown-ring-svg" viewBox="0 0 180 180" aria-hidden="true">
            <circle class="countdown-ring-track" cx="90" cy="90" r="78" />
            <circle class="countdown-ring-fill" id="countdown-ring" cx="90" cy="90" r="78" style="stroke-dasharray:${COUNTDOWN_RING_CIRCUMFERENCE};stroke-dashoffset:0" />
          </svg>
          <div class="countdown-core">
            <div class="countdown-value countdown-pop${step === 0 ? ' go' : ''}" id="countdown-value" role="status" aria-live="polite">${step || 'Вперёд!'}</div>
          </div>
        </div>
      </div>
      <p class="countdown-cue" id="countdown-cue">${countdownCue(step)}</p>
    </section>
  </main>`;
}

function renderWordMeta(word) {
  return `${esc(word.categoryName)} · ${esc(word.difficultyName)}`;
}

function wordSizeClass(text) {
  const len = String(text || '').trim().length;
  if (len >= 26) return ' is-xl';
  if (len >= 17) return ' is-long';
  return '';
}

function renderCardFooterHint(game, streak) {
  if (game.special) return 'Кто ответил первым?';
  if (streak >= 3) return `<span class="streak-pill">${PX_BOLT} Серия&nbsp;${streak}</span>`;
  const played = (game.turnStats?.correct || 0) + (game.turnStats?.skipped || 0);
  if (played < 2) return 'Свайп влево / вправо';
  return '';
}

function renderPlaying(game) {
  const word = game.word;
  if (!word) return renderEmpty(game, false);
  const lastAction = game.actions.at(-1);
  const paused = Boolean(game.timer?.paused);
  const streak = currentStreak(game);

  const challengeStrip = !game.special && game.turnChallenge
    ? `<div class="challenge-strip" id="challenge-strip" title="${esc(game.turnChallenge.hint)}"><span class="role-pill">Задание</span><strong>${esc(game.turnChallenge.title)}</strong></div>`
    : '';

  return `${gameHeader(game)}<main class="game-frame playing-layout ${paused ? 'is-paused' : ''}">
    ${renderHudBanner(game)}
    ${challengeStrip}
    <div class="deck-area">
      <div class="deck-under-2" aria-hidden="true"></div>
      <div class="deck-under" aria-hidden="true"></div>
      <div class="sd-panel word-scroll word-card ${paused ? 'paused-word' : ''} ${streak >= 3 ? 'is-streak' : ''}" id="word-card">
        ${PIXEL_SNOW_CAP}<div class="holly-tl">${HOLLY_SVG}</div><div class="holly-tr">${HOLLY_SVG}</div>
        <span class="swipe-stamp stamp-correct" aria-hidden="true">${PX_CHECK}<span>Угадали</span></span>
        <span class="swipe-stamp stamp-skip" aria-hidden="true">${PX_CROSS}<span>Пропуск</span></span>
        ${paused ? `<div class="pause-shield" role="status">${PX_PAUSE}<span>ПАУЗА</span></div>` : ''}
        <span class="w-badge word-meta" ${paused ? 'hidden' : ''}>${renderWordMeta(word)}</span>
        <strong class="w-main${wordSizeClass(word.text)}" ${paused ? 'hidden' : ''}><span class="reading-copy">${esc(word.text)}</span></strong>
        <span class="w-hint" id="word-footer" ${paused ? 'hidden' : ''}>${renderCardFooterHint(game, streak)}</span>
      </div>
    </div>
    <div class="play-foot">
      ${paused
        ? `<div class="pause-actions"><button class="sd-btn green button-full" type="button" data-action="resume-timer">${PX_PLAY}<span>Продолжить ход</span></button><button class="sd-btn parchment button-full" type="button" data-action="end-turn">${PX_FLAG}<span>Завершить ход досрочно</span></button></div>`
        : game.special
          ? `<div class="winner-grid">${game.teams.map((item, index) => `<button class="sd-btn green" type="button" data-action="special-answer" data-index="${index}">${PX_CHECK}<span>${aliasNameHtml(item.name)}</span></button>`).join('')}<button class="sd-btn parchment winner-none" type="button" data-action="special-answer" data-index="-1">Никто</button></div>`
          : `<div class="play-actions"><button class="sd-btn red" type="button" data-action="skip">${PX_CROSS}<span>Пропуск</span></button><button class="sd-btn green" type="button" data-action="correct">${PX_CHECK}<span>Угадали</span></button></div>`}
      <div class="mini-utils">
        ${paused ? '' : `<button class="mini-pill" type="button" data-action="${game.timer ? 'pause-timer' : 'end-turn'}">${game.timer ? `${PX_PAUSE}<span>Пауза</span>` : `${PX_FLAG}<span>Завершить</span>`}</button>`}
        <button class="mini-pill" type="button" data-action="undo" ${lastAction ? '' : 'disabled'}>${PX_UNDO}<span>Отменить</span></button>
      </div>
    </div>
  </main>`;
}

function renderLastWord(game) {
  const guessers = lastGuessers(game);
  const style = playStyle(game);
  const prompt = style === 'versus'
    ? `Успели договорить? Засчитать команде «${aliasNameHtml(game.teams[game.activeTeam].name)}»?`
    : style === 'pairs'
      ? 'Успели договорить? Кто первым назвал слово?'
      : 'Начатое объяснение можно закончить. Кто угадал?';
  return `${gameHeader(game, 'Время вышло')}<main class="game-frame alias-results-layout alias-choice-layout">
    ${renderScores(game)}
    <div class="alias-result-stage"><section class="sd-panel turn-card center">
      ${PIXEL_SNOW_CAP}
      <div class="phase-emblem">${PX_CLOCK}</div>
      <h1>Последнее слово</h1>
      <p>${prompt}</p>
      <div class="last-word-card"><span class="w-badge">Слово</span><strong class="w-main${wordSizeClass(game.word?.text)}"><span class="reading-copy">${esc(game.word?.text || '—')}</span></strong></div>
      <div class="winner-grid ${guessers.length === 1 ? 'is-single' : ''}">
        ${game.teams.flatMap((team, index) => guessers.includes(index) ? [`<button class="sd-btn green" type="button" data-action="last-word" data-index="${index}">${PX_CHECK}<span>${aliasNameHtml(team.name)}</span></button>`] : []).join('')}
        <button class="sd-btn parchment winner-none" type="button" data-action="last-word" data-index="-1">Никто не угадал</button>
      </div>
    </section></div>
  </main>`;
}

function renderCompletedReview(game, scope) {
  const turns=completedReviewTurns(game);
  if (!turns.length) return '';
  const reviewAttrs=(turnIndex)=>`data-game-id="${esc(game.gameId)}" data-round-number="${game.roundNumber}" data-turn-index="${turnIndex}"`;
  const editable=turns.map(({turn,turnIndex})=>{
    const words=turn.words.map((word,wordIndex)=>{
      if(sameWordOccurrence(word,turn.lastWord) || !['guessed','skipped'].includes(word.status))return '';
      const guessed=word.status==='guessed', mark=guessed?PX_CHECK:PX_CROSS;
      return `<div class="word-review-group ${guessed?'is-guessed':'is-skipped'}"><button class="word-review-chip" type="button" data-action="open-definition" aria-label="Значение слова: ${esc(word.text)}" data-word="${esc(word.text)}"><span>${esc(word.text)}</span></button><button class="chip-toggle" type="button" data-action="set-completed-word" ${reviewAttrs(turnIndex)} data-word-index="${wordIndex}" data-occurrence-id="${esc(word.occurrenceId||'')}" data-word="${esc(word.text)}" data-status="${guessed?'skipped':'guessed'}" title="Изменить ответ" aria-label="${guessed?'Отметить пропущенным':'Отметить угаданным'}: ${esc(word.text)}">${mark}</button></div>`;
    }).join('');
    const last=turn.lastWord;
    const eligible=Array.isArray(turn.eligibleLastGuessers)?turn.eligibleLastGuessers.filter(index=>Number.isInteger(index)&&game.teams[index]):[];
    const lastAward=last?.word?`<div class="last-word-award"><button type="button" class="word-review-chip" data-action="open-definition" data-word="${esc(last.word)}" aria-label="Значение слова: ${esc(last.word)}">Последнее слово: «${esc(last.word)}»</button>${eligible.length?`<div class="last-word-switcher" role="group" aria-label="Кто угадал последнее слово">${[...eligible,-1].map(index=>`<button type="button" class="lw-pill ${(last.teamIndex??-1)===index?'active':''} ${index<0?'is-none':''}" data-action="set-completed-last-word" ${reviewAttrs(turnIndex)} data-occurrence-id="${esc(last.occurrenceId||'')}" data-word="${esc(last.word)}" data-index="${index}" aria-pressed="${(last.teamIndex??-1)===index}">${index<0?'Никто':aliasNameHtml(game.teams[index]?.name||'')}</button>`).join('')}</div>`:`<strong>${last.teamName?aliasNameHtml(last.teamName):'Никто не угадал'}</strong>`}</div>`:'';
    if(!words && !lastAward)return '';
    return `<section class="completed-review-turn" aria-label="Ход ${esc(turn.teamName)}"><h3>${playStyle(game)==='pairs'&&turn.explainerName?aliasDirectionHtml(turn.explainerName,turn.teamName):aliasNameHtml(turn.teamName)}</h3>${words?`<div class="word-review-list">${words}</div>`:''}${lastAward}</section>`;
  }).join('');
  if(!editable)return '';
  const selected=new Set(turns.map(t=>t.turnIndex));
  const earlier=scope==='all'?(game.turnHistory||[]).filter((_,index)=>!selected.has(index)):[];
  const past=earlier.length?reviewWords({...game,turnHistory:earlier,lastSummary:null},'all'):[];
  const oldList=past.length?`<section class="completed-review-turn"><h3>Предыдущие ходы</h3><div class="word-review-list">${past.map(word=>`<button class="word-review-chip ${word.status==='guessed'?'is-guessed':'is-skipped'}" type="button" data-action="open-definition" aria-label="Значение слова: ${esc(word.text)}" data-word="${esc(word.text)}"><span>${esc(word.text)}</span><span class="chip-mark">${word.status==='guessed'?PX_CHECK:PX_CROSS}</span></button>`).join('')}</div></section>`:'';
  const label=scope==='round'?'Слова раунда':'Слова партии';
  const count=turns.reduce((sum,{turn})=>sum+turn.words.length,0)+past.length;
  return `<details class="review-box alias-review-drawer"><summary aria-expanded="false">${PX_SCROLL}<span class="review-open-label">${label} (${count})</span><span class="review-close-label">Скрыть слова</span></summary><div class="alias-review-content completed-review-content">${editable}${oldList}</div></details>`;
}

function renderWordReview(game, scope = 'all', { drawer = false, extra = '', lastWordCount = 0 } = {}) {
  if (drawer && scope !== 'turn') {
    const completed=renderCompletedReview(game,scope);
    if(completed)return completed;
  }
  const rawWords = reviewWords(game, scope);
  const editable = scope === 'turn' && game.phase === 'round' && !game.lastSummary?.special && Array.isArray(game.actions);
  const lastWord = game.lastSummary?.lastWord;
  const words = editable
    ? rawWords.filter(word => !sameWordOccurrence(word,lastWord) && (word.status === 'guessed' || word.status === 'skipped'))
    : rawWords;
  if (!words.length && !extra) return '';
  const list = words.map(word => {
    const guessed = word.status === 'guessed';
    const tone = guessed ? 'is-guessed' : 'is-skipped';
    const markIcon = guessed ? PX_CHECK : PX_CROSS;
    if (editable && (word.occurrenceId || words.filter(w=>!w.occurrenceId&&w.text===word.text).length===1)) {
      return `<div class="word-review-group ${tone}"><button class="word-review-chip" type="button" data-action="open-definition" aria-label="Значение слова: ${esc(word.text)}" data-word="${esc(word.text)}"><span>${esc(word.text)}</span></button><button class="chip-toggle" type="button" data-action="toggle-round-word" data-occurrence-id="${esc(word.occurrenceId||'')}" data-status="${word.status}" data-word="${esc(word.text)}" title="Изменить ответ" aria-label="Изменить ответ для слова ${esc(word.text)}">${markIcon}</button></div>`;
    }
    return `<button class="word-review-chip ${tone}" type="button" data-action="open-definition" aria-label="Значение слова: ${esc(word.text)}" data-word="${esc(word.text)}"><span>${esc(word.text)}</span><span class="chip-mark">${markIcon}</span></button>`;
  }).join('');

  const label = scope === 'turn' ? 'Слова хода' : scope === 'round' ? 'Слова раунда' : 'Слова партии';
  const review = words.length ? `<div class="word-review-list">${list}</div>` : '';
  return drawer
    ? `<details class="review-box alias-review-drawer"><summary aria-expanded="false">${PX_SCROLL}<span class="review-open-label">${label} (${words.length + lastWordCount})</span><span class="review-close-label">Скрыть слова</span></summary><div class="alias-review-content">${extra}${review}</div></details>`
    : `<details class="review-box"><summary>${PX_SCROLL}<span>${label} (${words.length})</span></summary>${review}</details>`;

}

function renderLastWordAward(summary, game = null) {
  if (!summary?.lastWord?.word) return '';
  const winner = summary.lastWord.recipients?.length ? summary.lastWord.recipients.map(aliasNameHtml).join(' и ') : aliasNameHtml(summary.lastWord.teamName);
  const editableLast = Boolean(game && game.phase === 'round' && !summary.special && Array.isArray(game.actions));
  const eligible = Array.isArray(summary.eligibleLastGuessers) ? new Set(summary.eligibleLastGuessers) : null;
  const switcher = editableLast
    ? `<div class="last-word-switcher" role="group" aria-label="Кто угадал последнее слово">${game.teams.flatMap((team, index) => (!eligible || eligible.has(index)) ? [`<button type="button" class="lw-pill ${summary.lastWord.teamIndex === index ? 'active' : ''}" data-action="set-round-last-word" data-index="${index}">${aliasNameHtml(team.name)}</button>`] : []).join('')}<button type="button" class="lw-pill ${summary.lastWord.teamIndex == null ? 'active is-none' : ''}" data-action="set-round-last-word" data-index="-1">Никто</button></div>`
    : '';
  const style = game ? playStyle(game) : 'teams';
  const awardLabel = style === 'teams' && !summary.lastWord.recipients?.length ? 'Угадала' : 'Засчитано';
  return `<div class="last-word-award"><span>Последнее слово: «${esc(summary.lastWord.word)}»</span><strong>${winner ? `${awardLabel}: ${winner}` : 'Никто не угадал'}</strong>${switcher}</div>`;
}

function renderLastWordsHistory(game, currentRound = false) {
  const list = (game.turnHistory || []).filter(turn => (!currentRound || (turn.roundNumber || 1) === (game.roundNumber || 1)) && turn.lastWord?.word);
  if (!list.length) return '';
  return `<details class="last-history"><summary>Решения по последним словам (${list.length})</summary><div class="last-history-list">${list.map(turn => `<div class="history-row"><span class="history-word">«${esc(turn.lastWord.word)}» · ${turn.explainerName ? `${aliasNameHtml(turn.explainerName)} →&nbsp;` : ''}${aliasNameHtml(turn.teamName)}</span><strong class="history-badge ${turn.lastWord.teamName ? 'is-win' : ''}">${turn.lastWord.teamName ? aliasNameHtml(turn.lastWord.teamName) : 'Никто'}</strong></div>`).join('')}</div></details>`;
}

function renderAdditionalTurnChanges(summary) {
  const changes = additionalTurnChanges(summary);
  if (!changes.length) return '';
  return `<p class="fine-print">Дополнительные очки за ход: ${changes.map(item => `${aliasNameHtml(item.teamName)} ${item.delta > 0 ? `+${item.delta}` : item.delta}${item.excludingLastWord ? ' (кроме последнего слова)' : ''}`).join(', ')}.</p>`;
}

function renderStandingsBars(game, roundWinsMode = false) {
  const vals = roundWinsMode ? countRoundWins(game) : game.teams.map(t => t.score);
  const minVal = roundWinsMode ? 0 : Math.min(0, ...vals);
  const maxVal = Math.max(roundWinsMode ? 1 : 0, ...vals);
  const span = Math.max(1, maxVal - minVal);
  return `<div class="ledger-list">${game.teams.map((team, idx) => {
    const val = vals[idx];
    const pct = val <= 0 && minVal === 0 ? 6 : Math.max(6, Math.round(((val - minVal) / span) * 100));
    return `<div class="row-win">
      <div class="row-top"><span class="row-name">${teamIcon(idx)}<span>${aliasNameHtml(team.name)}</span></span><span class="num-mono">${val}</span></div>
      <div class="bar-t"><div class="bar-f" style="width:${pct}%;background:${teamColor(team, idx)}"></div></div>
    </div>`;
  }).join('')}</div>`;
}

function renderRound(game) {
  const summary = game.lastSummary || buildTurnSummary(game);
  const style = playStyle(game);
  const hasPenalty = !summary.special && (game.mode === 'classic' || Number(game.skipPenalty) > 0);
  const showNetTile = !summary.special && ((hasPenalty && summary.skipped > 0) || summary.net !== summary.correct);
  const turnNum = summary.teamTurn || Math.max(1, game.teams[summary.teamIndex]?.turns || 1);
  const phaseLabel = summary.special ? 'Общий перехват' : game.mode === 'custom' && game.scoreMode === 'round'
    ? roundName(game, summary.roundNumber || game.roundNumber || 1) : `Ход ${turnNum}`;
  const nextTeam = game.teams[game.activeTeam];
  const nextRoles = turnRoles(game);
  const nextExplainer = style === 'versus' ? game.teams[nextRoles.explainerIndex]?.name : nextRoles.explainers;
  const nextReceiver = style === 'versus' ? nextTeam.name : nextRoles.guessers;
  const nextLabel = style === 'teams' ? aliasNameHtml(nextTeam.name) : aliasDirectionHtml(nextExplainer, nextReceiver);
  const nextHelp = style === 'teams' ? `Следующий ход: ${nextTeam.name}` : `Следующий ход. Объясняет: ${nextExplainer}. Угадывает: ${nextReceiver}.`;
  const roleSubtitle = style === 'pairs' && summary.explainerName && !summary.special
    ? `<p class="handoff-note turn-role-note">Объяснял(а): ${aliasNameHtml(summary.explainerName)}</p>`
    : '';
  return `${gameHeader(game, 'Итог хода')}<main class="game-frame alias-results-layout alias-turn-results">
    ${renderScores(game)}
    <div class="alias-result-stage"><section class="sd-panel turn-card center">
      ${PIXEL_SNOW_CAP}
      <div class="eyebrow">${aliasTurnTitle(phaseLabel)}</div>
      <h1>${aliasNameHtml(summary.teamName)}</h1>
      ${roleSubtitle}
      <div class="turn-stats ${showNetTile ? '' : 'is-two'}">
        <div><strong>${summary.correct}</strong><span>Угадано</span></div>
        <div><strong>${summary.skipped}</strong><span>${summary.special ? 'Без ответа' : hasPenalty && summary.skipped > 0 ? 'Пропуск (−1)' : 'Пропущено'}</span></div>
        ${showNetTile ? `<div><strong>${summary.net > 0 ? `+${summary.net}` : summary.net}</strong><span>В счёт</span></div>` : ''}
      </div>
      ${renderAdditionalTurnChanges(summary)}
      <button class="sd-btn green button-full alias-next-turn" type="button" data-action="next-turn" aria-label="${esc(nextHelp)}" title="${esc(nextHelp)}"><span>Следующий ход</span><strong>${nextLabel}</strong></button>
      ${renderWordReview(game, 'turn', {drawer:true, extra:renderLastWordAward(summary, game), lastWordCount:summary.lastWord?.word ? 1 : 0})}
    </section></div>
  </main>`;
}

function renderRoundResult(game) {
  const best = Math.max(...game.teams.map(team => team.score));
  const winners = game.teams.filter(team => team.score === best);
  const wins = countRoundWins(game);
  return `${gameHeader(game, 'Итоги раунда')}<main class="game-frame alias-results-layout alias-final-results">
    <div class="alias-result-stage"><div class="alias-result-stack">
    <div class="win-banner">
      <button class="sd-wood win-plaque" type="button" data-action="celebrate-burst" title="Запустить салют">
        ${PIXEL_SNOW_CAP}<div class="holly-tl">${HOLLY_SVG}</div><div class="holly-tr">${HOLLY_SVG}</div>
        <span class="win-kicker">РАУНД ${game.roundNumber || 1} ЗАВЕРШЁН</span>
        <strong class="win-name">${winners.length === 1 ? aliasNameHtml(winners[0].name) : 'Ничья в раунде'}</strong>
      </button>
    </div>
    <section class="sd-panel ledger">
      ${renderStandingsBars(game, false)}
      ${game.roundCount ? `<p class="fine-print">Побед в раундах: ${game.teams.map((team, index) => `${aliasNameHtml(team.name)} — ${wins[index]}`).join(' · ')}. Очки обнулятся.</p>` : ''}
      ${completedReviewTurns(game).length?'':renderLastWordAward(game.lastSummary)+renderLastWordsHistory(game, true)}
      <div class="game-actions">
      <button class="sd-btn button-full" type="button" data-action="new-round">Следующий раунд${game.roundCount ? ` (${(game.roundNumber || 1) + 1} из ${game.roundCount})` : ''}</button>
      <button class="sd-btn parchment button-full" type="button" data-action="new-game">Новая игра</button>
    </div>
      ${renderWordReview(game, 'round', {drawer:true})}
    </section></div></div>
  </main>`;
}

function renderTiebreakResult(game) {
  return game.tiebreak
    ? `<div class="last-word-award"><span>Решающее слово: «${esc(game.tiebreak.word)}»</span><strong>Первой ответила: ${aliasNameHtml(game.teams[game.tiebreak.winnerIndex].name)}</strong></div>`
    : '';
}

function renderRoundFinished(game, wordPool) {
  const history = game.roundHistory || [];
  const wins = countRoundWins(game);
  const best = Math.max(...wins);
  const winnerIndex = game.tiebreak?.winnerIndex ?? wins.indexOf(best);
  const tied = !game.tiebreak && wins.filter(value => value === best).length > 1;
  const needsDecision = game.phase === 'roundTie';
  const sudden = game.tieMode === 'sudden' && !needsFullCircle(game);
  const canContinue = needsDecision && wordPool.countFresh(game) >= (sudden ? 1 : cycleSize(game));
  const played = history.length;
  const extraRounds = Math.max(0, played - game.roundCount);

  return `${gameHeader(game, 'Итоги')}<main class="game-frame alias-results-layout alias-final-results">
    <div class="alias-result-stage"><div class="alias-result-stack">
    <div class="win-banner">
      <button class="sd-wood win-plaque" type="button" data-action="celebrate-burst" title="Запустить салют">
        ${PIXEL_SNOW_CAP}<div class="holly-tl">${HOLLY_SVG}</div><div class="holly-tr">${HOLLY_SVG}</div>
        <span class="win-kicker">${needsDecision ? 'НИЧЬЯ ПО РАУНДАМ' : tied ? 'НИЧЬЯ' : `${PX_TROPHY} ПОБЕДА`}</span>
        <strong class="win-name">${tied ? 'Ничья' : aliasNameHtml(game.teams[winnerIndex].name)}</strong>
      </button>
    </div>
    <section class="sd-panel ledger">
      ${renderStandingsBars(game, true)}
      ${!needsDecision ? renderBestTurnBadge(game) : ''}
      ${extraRounds ? `<p class="fine-print">Основные раунды: ${game.roundCount}, дополнительные: ${extraRounds}</p>` : ''}
      ${needsDecision ? `<p class="fine-print">${canContinue ? sudden ? 'Решающее слово определит победителя партии.' : 'Все команды сыграют ещё один полный круг.' : 'Не хватает свежих слов. Можно завершить вничью.'}</p>` : ''}
      <details class="round-history"><summary>Результаты раундов (${history.length})</summary><div class="round-history-list">${history.map((round, index) => `<div class="history-row"><span>${roundName(game, index + 1)}</span><strong>${round.scores.map((score, teamIndex) => `${aliasNameHtml(game.teams[teamIndex].name)} ${score}`).join(' · ')}</strong></div>`).join('')}</div></details>
      ${renderTiebreakResult(game)}${renderLastWordAward(game.lastSummary)}${renderLastWordsHistory(game)}
      <div class="game-actions">
      ${needsDecision
        ? `${canContinue ? `<button class="sd-btn button-full" type="button" data-action="${sudden ? 'start-tiebreak' : 'new-round'}">${sudden ? 'Решающее слово' : 'Дополнительный раунд'}</button>` : ''}<button class="sd-btn parchment button-full" type="button" data-action="finish-draw">Закончить вничью</button>`
        : '<button class="sd-btn button-full" type="button" data-action="new-game">Сыграть ещё</button><button class="sd-btn parchment button-full" type="button" data-action="home">На главную</button>'}
    </div>
      ${renderWordReview(game, 'all', {drawer:true})}
    </section></div></div>
  </main>`;
}

function renderGameTie(game) {
  const sudden = (game.mode === 'classic' || game.tieMode === 'sudden') && !needsFullCircle(game);
  return `${gameHeader(game, 'Ничья')}<main class="game-frame alias-results-layout alias-choice-layout">
    ${renderScores(game)}
    <div class="alias-result-stage"><section class="sd-panel turn-card center">
      ${PIXEL_SNOW_CAP}
      <div class="eyebrow">Равный счёт на финише</div>
      <h1>Ничья</h1>
      <p>${sudden ? 'Победителя определит одно слово: кто ответит первым.' : 'Команды сыграют ещё один полный круг.'}</p>
      <div class="game-actions">
        <button class="sd-btn button-full" type="button" data-action="${sudden ? 'start-tiebreak' : 'extra-target'}">${sudden ? 'Решающее слово' : 'Ещё полный круг'}</button>
        <button class="sd-btn parchment button-full" type="button" data-action="finish-draw">Закончить вничью</button>
      </div>
      ${renderWordReview(game, 'all', {drawer:true})}
    </section></div>
  </main>`;
}

function renderSuddenHandoff(game) {
  const contenders = game.suddenContenders || [];
  return `${gameHeader(game, 'Финал')}<main class="game-frame handoff-screen">
    <section class="sd-panel turn-card center">
      ${PIXEL_SNOW_CAP}
      <div class="eyebrow">Финал</div>
      <h1>Решающее слово</h1>
      <p>${game.suddenHost != null ? `Ведущий — ${aliasNameHtml(game.teams[game.suddenHost].name)}.` : 'Передайте телефон ведущему, который не угадывает.'} Он объясняет слово всем финалистам.</p>
      <div class="finalists">${contenders.map(index => `<span style="--team-color:${teamColor(game.teams[index], index)}">${aliasNameHtml(game.teams[index].name)}</span>`).join('')}</div>
      <button class="sd-btn green button-full" type="button" data-action="start-sudden">Начать отсчёт</button>
    </section>
  </main>`;
}

function renderSuddenWord(game) {
  return `${gameHeader(game, 'Финал')}<main class="game-frame alias-results-layout alias-choice-layout">
    <div class="alias-result-stage"><section class="sd-panel turn-card center">
      ${PIXEL_SNOW_CAP}
      <div class="eyebrow">Решающее слово</div>
      <div class="last-word-card"><span class="w-badge">Для всех финалистов</span><strong class="w-main${wordSizeClass(game.word?.text)}"><span class="reading-copy">${esc(game.word.text)}</span></strong></div>
      <p class="field-note">Кто ответил первым?</p>
      <div class="winner-grid">${game.suddenContenders.map(index => `<button class="sd-btn green" type="button" data-action="sudden-answer" data-index="${index}">${aliasNameHtml(game.teams[index].name)}</button>`).join('')}</div>
      <button class="sd-btn parchment button-full" style="margin-top:8px" type="button" data-action="skip-sudden">Другое слово</button>
    </section></div>
  </main>`;
}

function renderTieEmpty(game, canRestart) {
  return `${gameHeader(game, 'Итоги')}<main class="game-frame alias-results-layout alias-choice-layout">
    <div class="alias-result-stage"><section class="sd-panel turn-card center">
      <h1>Новые слова закончились</h1>
      <p>${canRestart ? 'Для решающего слова можно снова взять слово из этого набора.' : 'Для решающего слова не осталось слов в выбранных темах.'}</p>
      <div class="game-actions">
        ${canRestart ? '<button class="sd-btn green button-full" type="button" data-action="restart-pool">Повторить слова набора</button>' : ''}
        <button class="sd-btn ${canRestart ? 'parchment ' : ''}button-full" type="button" data-action="finish-draw">Завершить вничью</button>
      </div>
      ${renderWordReview(game, 'all', {drawer:true})}
    </section></div>
  </main>`;
}

function renderDrawFinished(game) {
  return `${gameHeader(game, 'Итоги')}<main class="game-frame alias-results-layout alias-final-results">
    <div class="alias-result-stage"><div class="alias-result-stack">
    <div class="win-banner">
      <div class="sd-wood win-plaque">
        ${PIXEL_SNOW_CAP}
        <span class="win-kicker">ПАРТИЯ ЗАВЕРШЕНА</span>
        <strong class="win-name">Ничья</strong>
      </div>
    </div>
    <section class="sd-panel ledger">${renderStandingsBars(game, false)}${renderLastWordsHistory(game)}
      <div class="game-actions">
      <button class="sd-btn button-full" type="button" data-action="new-game">Сыграть ещё</button>
      <button class="sd-btn parchment button-full" type="button" data-action="home">На главную</button>
    </div>
      ${renderWordReview(game, 'all', {drawer:true})}
    </section></div></div>
  </main>`;
}

function renderFinished(game) {
  const winner = game.teams.reduce((best, team) => team.score > best.score ? team : best, game.teams[0]);
  return `${gameHeader(game, 'Итоги')}<main class="game-frame alias-results-layout alias-final-results">
    <div class="alias-result-stage"><div class="alias-result-stack">
    <div class="win-banner">
      <button class="sd-wood win-plaque" type="button" data-action="celebrate-burst" title="Запустить салют">
        ${PIXEL_SNOW_CAP}<div class="holly-tl">${HOLLY_SVG}</div><div class="holly-tr">${HOLLY_SVG}</div>
        <span class="win-kicker">${PX_TROPHY} ПОБЕДА</span>
        <strong class="win-name">${aliasNameHtml(winner.name)}</strong>
      </button>
    </div>
    <section class="sd-panel ledger">
      ${renderStandingsBars(game, false)}
      ${renderBestTurnBadge(game)}
      ${renderTiebreakResult(game)}${renderLastWordAward(game.lastSummary)}${renderLastWordsHistory(game)}
      <div class="game-actions">
      <button class="sd-btn button-full" type="button" data-action="new-game">Сыграть ещё</button>
      <button class="sd-btn parchment button-full" type="button" data-action="home">На главную</button>
    </div>
      ${renderWordReview(game, 'all', {drawer:true})}
    </section></div></div>
  </main>`;
}

function renderEmpty(game, { canExpand, canRestart }) {
  const stopped = game.phase === 'stopped';
  return `${gameHeader(game, 'Пауза')}<main class="game-frame alias-results-layout alias-choice-layout">
    <div class="alias-result-stage"><section class="sd-panel turn-card center">
      ${PIXEL_SNOW_CAP}
      <h1>${stopped ? 'Партия остановлена' : 'Новые слова закончились'}</h1>
      <p>${stopped
        ? 'Набранные очки и разбор слов сохранены.'
        : 'Слова в выбранных темах закончились.'}</p>
      <div class="game-actions">
        ${stopped
          ? '<button class="sd-btn button-full" type="button" data-action="new-game">Новая партия</button>'
          : `${canExpand ? '<button class="sd-btn green button-full" type="button" data-action="expand-pool">Добавить темы без 18+</button>' : ''}${canRestart ? `<button class="sd-btn ${canExpand ? 'parchment' : 'green'} button-full" type="button" data-action="restart-pool">Повторить слова набора</button>` : ''}<button class="sd-btn parchment button-full" type="button" data-action="stop-depleted">Завершить без победителя</button>`}
      </div>
      ${renderWordReview(game, 'all', {drawer:true})}
    </section></div>
  </main>`;
}

export function renderStaleView() {
  return `${renderHeader('game', 'Обновление')}<main class="game-frame">
    <section class="sd-panel turn-card center">
      <h1>Партия открыта в другом окне</h1>
      <p>Обновите экран, чтобы загрузить актуальное сохранение.</p>
      <button class="sd-btn button-full" type="button" data-action="sync-game">Открыть партию</button>
    </section>
  </main>`;
}

export function renderGameView({ game, wordPool }) {
  switch (game.phase) {
    case 'handoff': return renderHandoff(game);
    case 'countdown': return renderCountdown(game);
    case 'playing': return renderPlaying(game);
    case 'lastWord': return renderLastWord(game);
    case 'round': return renderRound(game);
    case 'roundResult': return renderRoundResult(game);
    case 'roundTie':
    case 'roundFinished': return renderRoundFinished(game, wordPool);
    case 'gameTie': return renderGameTie(game);
    case 'suddenHandoff': return renderSuddenHandoff(game);
    case 'suddenWord': return renderSuddenWord(game);
    case 'tieEmpty': return renderTieEmpty(game, wordPool.getPool(game).length > 0);
    case 'drawFinished': return renderDrawFinished(game);
    case 'finished': return renderFinished(game);
    default: return renderEmpty(game, {
      canExpand: wordPool.hasExpandableFresh(game),
      canRestart: wordPool.getPool(game).length > 0
    });
  }
}

export function updateTimerDom(root, game) {
  if (!game || game.phase !== 'playing' || !game.timer) {
    document.body.classList.remove('is-urgent');
    return;
  }
  const remaining = timerLeft(game);
  const urgent = !game.timer.paused && remaining > 0 && remaining < 10000;
  document.body.classList.toggle('is-urgent', urgent);
  const value = root.querySelector('#timer-value');
  const fill = root.querySelector('#timer-fill');
  if (value) value.textContent = formatTime(remaining);
  if (fill) {
    fill.style.width = `${Math.min(100, Math.max(0, (remaining / game.timer.durationMs) * 100))}%`;
    fill.classList.toggle('urgent', remaining < 10000);
  }
}

export function getRenderSignature(view, game, staleWindow, setupStep) {
  if (staleWindow) return 'stale';
  if (view !== 'game' || !game) return `${view}:${setupStep || 0}`;
  return `game:${game.phase}:${Boolean(game.special)}:${Boolean(game.timer?.paused)}:${Boolean(game.word)}:${game.turnChallenge?.id || ''}`;
}

export function patchPlayingDom(root, game) {
  if (!game || game.phase !== 'playing' || !game.word) return false;
  const wordCard = root.querySelector('#word-card');
  if (!wordCard) return false;

  const hudChips = root.querySelectorAll('#hud-score-anchor .hud-mini-chip b');
  if (hudChips.length === game.teams.length) {
    game.teams.forEach((t, i) => { hudChips[i].textContent = String(t.score); hudChips[i].parentElement?.setAttribute('aria-label', `${t.name}: ${t.score}`); });
  }
  const goalEl = root.querySelector('#hud-goal-text');
  if (goalEl) { goalEl.textContent = renderHudGoal(game); goalEl.hidden = !goalEl.textContent; }

  const streak = currentStreak(game);
  wordCard.classList.toggle('is-streak', streak >= 3);

  const wordText = wordCard.querySelector('.w-main');
  const wordMeta = wordCard.querySelector('.word-meta');
  const wordFooter = wordCard.querySelector('#word-footer');
  if (wordText) {
    (wordText.querySelector?.('.reading-copy') || wordText).textContent = game.word.text;
    const len = String(game.word.text || '').trim().length;
    wordText.classList.toggle('is-long', len >= 17 && len < 26);
    wordText.classList.toggle('is-xl', len >= 26);
  }
  if (wordMeta) wordMeta.textContent = renderWordMeta(game.word);
  if (wordFooter) wordFooter.innerHTML = renderCardFooterHint(game, streak);

  const undoBtn = root.querySelector('[data-action="undo"]');
  if (undoBtn) undoBtn.disabled = !game.actions?.length;

  const staticScore = root.querySelector('.static-pill');
  if (staticScore) {
    staticScore.textContent = `Очков: ${game.teams[game.activeTeam]?.score ?? 0}`;
  }

  if (game.special) {
    const specialCounter = root.querySelector('#special-counter');
    if (specialCounter) specialCounter.textContent = `${game.specialPlayed}/5`;
  } else {
    updateTimerDom(root, game);
  }
  return true;
}
