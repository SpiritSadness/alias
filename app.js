import { readHistoryFile } from './history.js?v=41';
import { PACKS, WORDS } from './words.js?v=41';
import {
  getSeen, saveGameAndReserveWord, getGameRecord, saveGame as storeGame,
  getSession, saveSession,
  exportSeen, importSeen, markSeenBatch, clearSeenFamilies,
  requestPersistentStorage, subscribeExternalRevision,
  removeGame, getMatchHistory, saveMatchHistoryEntry, deleteMatchHistoryEntry,
  clearMatchHistory, clearAllDatabaseData
} from './storage.js?v=49';
import { renderInstallHint, handleInstallAction, initPwa } from './pwa.js?v=47';
import {
  togglePreference, unlockAudio, playSound, isSoundEnabled,
  setAmbientEnabled, syncAudioVisibility
} from './preferences.js?v=47';
import { TEAM_COLORS, teamColor, selectedCategories } from './game-rules.js?v=41';
import {
  pauseGame, readCheckpoint, restoreGame, normaliseSettings, gameIdentity
} from './session.js?v=43';
import { createNavigation } from './navigation.js?v=46';
import { canReview, reviewWords } from './review.js?v=41';
import { playStyle } from './play-modes.js?v=43';
import {
  createInitialDraft, settingsSnapshot, clampInt,
  validateDraft, validateRoster, validateRules, validateWords,
  createNewGame, starterKey, isGameResumable, isGameFinished
} from './src/engine/game-state.js?v=46';
import { normalizePartyMode } from './src/engine/party-challenges.js?v=41';
import {
  timerLeft, beginCountdownState, tickCountdownState, prepareTurnState,
  prepareSuddenWordState, attachWordState, guessedTurnFamilies, applyAnswerState,
  applySpecialAnswerState, applyUndoState, applyTimeoutState,
  applyLastWordState, finishTurnState, advanceToHandoffState,
  applyToggleRoundWordState, applyUpdateLastWordRoundState, applyPauseTimerState,
  applyResumeTimerState, applyStopDepletedState, applyExpandPoolState, applyRestartPoolState,
  applyStartTiebreakState, applySuddenAnswerState, applyExtraTargetState,
  applyNewRoundState, applyFinishDrawState, migrateGameOnLoad
} from './src/engine/turn-engine.js?v=45';
import { summarizeCompletedMatch, removeMatchRecord } from './src/engine/match-stats.js?v=45';
import { createWordPool } from './src/services/word-pool.js?v=45';
import { createAppSettings } from './src/services/app-settings.js?v=47';
import { createEntitlementService } from './src/services/entitlements.js?v=47';
import { createWakeLockManager } from './src/services/wake-lock.js?v=47';
import { bindNativeBackButton } from './src/services/native-bridge.js?v=49';
import { extractAliasRosterNames } from './src/services/tod-deck.js?v=47';
import { createPartyGamesController } from './src/controllers/party-games-controller.js?v=47';
import { createActionRunner } from './src/services/action-queue.js?v=41';
import { installGlobalDiagnostics, recordDiagnostic } from './src/services/diagnostics.js?v=41';
import { createGameStore } from './src/services/game-store.js?v=49';
import { handleSetupAction, handleSetupInput, handleSetupChange } from './src/controllers/setup-actions.js?v=47';
import { esc, renderDefinitionDialogShell, renderInfoDialogShell } from './src/ui/dom.js?v=46';
import { renderHomeView } from './src/ui/home-view.js?v=45';
import { renderStatsView } from './src/ui/stats-view.js?v=45';
import { renderWordsView } from './src/ui/words-view.js?v=47';
import { renderSetupView, setupSummaryDetails } from './src/ui/setup-view.js?v=47';
import {
  renderGameView, renderStaleView, updateTimerDom,
  getRenderSignature, patchPlayingDom, currentStreak,
  COUNTDOWN_RING_CIRCUMFERENCE, countdownCue
} from './src/ui/game-view.js?v=45';
import {
  renderUnifyHubView, renderTodSetupView, renderTodPlayView,
  renderNeverSetupView, renderNeverPlayView
} from './src/ui/unify-view.js?v=47';
import { getScreenScrollKey, captureUiViewport, restoreUiViewport } from './src/ui/scroll-preserve.js?v=38';
import { openColorsDialog, openDefinitionDialog } from './src/ui/dialogs.js?v=44';
import { createWinterCanvas } from './src/ui/ambient-canvas.js?v=46';
import {
  triggerHaptic, animateScreenEnter,
  animateWordFlyOut, spawnScorePopup, bind3dTilt, animateScoreBars
} from './src/ui/motion.js?v=47';
import { bindWordDeckSwipe } from './src/ui/deck-controller.js?v=28';

const root = document.querySelector('#app');
const toastNode = document.querySelector('#toast');
const wordPool = createWordPool(WORDS);
const winterCanvas = createWinterCanvas(
  document.querySelector('#winter-canvas'),
  document.querySelector('#fx-canvas')
);

let view = 'unify';
let lastRenderSignature = '';
let lastScreenScrollKey = '';
let prevSetupStep = 0;
let cleanupInteractive = [];
let navigation;
let toastTimer;
let colorTeamIndex = 0;
let startingConfirmed = false;
let pendingHistory = null;
let pendingWordReset = null;
let lastUrgentSecond = -1;
let wordsFilter = 'mixed';
let matchHistory = [];
let sandboxMatches = null;
let draft = createInitialDraft();

const appSettings = createAppSettings({ storage: window.localStorage });
const entitlements = createEntitlementService({ storage: window.localStorage });
const wakeLock = createWakeLockManager();

let worldTransitioning = false;
let resetDataConfirm = false;

const partyController = createPartyGamesController({
  storage: window.localStorage,
  isSandbox: () => store.isSandbox(),
  getHideAdult: () => appSettings.get().hideAdult,
  getView: () => view,
  setView: next => { view = next; },
  getRoot: () => root,
  render: (force, opts) => render(force, opts),
  showToast: msg => showToast(msg),
  winterCanvas,
  playSound,
  triggerHaptic,
  extractAliasRosterNames
});

function sanitizeAliasDraftFamily(targetDraft) {
  if (!targetDraft || !appSettings.get().hideAdult) return targetDraft;
  const filtered = selectedCategories(targetDraft).filter(id => id !== 'adult');
  targetDraft.categories = filtered;
  if (targetDraft.category === 'adult') {
    targetDraft.category = filtered.length === 1 ? filtered[0] : 'all';
  }
  return targetDraft;
}

function targetWorldForView(nextView) {
  if (nextView === 'unify') return { x: 0, y: 0 };
  if (nextView === 'tod-setup' || nextView === 'tod-play') return { x: 1, y: 0 };
  if (nextView === 'never-setup' || nextView === 'never-play') return { x: 0, y: 1 };
  return { x: -1, y: 0 };
}

function syncSystemRuntime() {
  const s = appSettings.get();
  const curGame = store.getGame();
  const activeAlias = view === 'game' && ['countdown', 'playing', 'lastWord', 'suddenWord'].includes(curGame?.phase);
  const activeParty = view === 'tod-play' || view === 'never-play';
  wakeLock.setEnabled(s.keepAwake);
  wakeLock.setActive(activeAlias || activeParty);
  setAmbientEnabled(s.ambientEnabled);
}

function transitionWorldTo(nextView, { durationMs = 1350, beforeArrive = null } = {}) {
  partyController.stopWheelSpin();
  partyController.stopTodActionTimer();
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const targetPos = targetWorldForView(nextView);
  const curPos = winterCanvas.getWorldPos();
  const cx = typeof curPos === 'object' ? curPos.x : curPos;
  const cy = typeof curPos === 'object' ? curPos.y : 0;
  const dist = Math.hypot(cx - targetPos.x, cy - targetPos.y);
  const ms = reduceMotion || dist < 0.05 ? 0 : Math.round(durationMs * Math.max(0.7, dist));
  if (!ms) {
    if (typeof beforeArrive === 'function') beforeArrive();
    view = nextView;
    worldTransitioning = false;
    root.classList.remove('is-world-transitioning');
    winterCanvas.setWorldPos(targetPos, 0);
    render(true);
    return;
  }
  worldTransitioning = true;
  root.classList.add('is-world-transitioning');
  render(true);
  winterCanvas.setWorldPos(targetPos, ms, () => {
    worldTransitioning = false;
    root.classList.remove('is-world-transitioning');
    if (typeof beforeArrive === 'function') beforeArrive();
    view = nextView;
    render(true);
  });
}

const store = createGameStore({
  storeGame,
  saveGameAndReserveWord,
  saveSession,
  removeGame,
  getGameRecord,
  subscribeExternalRevision,
  recordDiagnostic,
  markSeenBatch,
  clearSeenFamilies,
  wordPool,
  getUiState: () => ({ view, draft, isActionBusy: () => actionRunner.isBusy() }),
  onStale: () => render(true)
});

installGlobalDiagnostics(() => ({ view, phase: store.getGame()?.phase || null }));

function clearInteractiveBindings() {
  while (cleanupInteractive.length) {
    try {
      cleanupInteractive.pop()();
    } catch {
      // Ignore cleanup errors
    }
  }
}

function syncAtmosphere() {
  const game = store.getGame();
  partyController.syncScene();
  syncSystemRuntime();
  if (view === 'game' && game) {
    const active = game.teams?.[game.activeTeam];
    const color = active ? teamColor(active, game.activeTeam) : '#afcfc3';
    document.documentElement.style.setProperty('--team-accent', color);
    winterCanvas.setTeamColor(color);
    winterCanvas.setScene(game.phase);
    const rem = game.phase === 'playing' && game.timer && !game.timer.paused ? timerLeft(game) : 0;
    winterCanvas.setUrgent(rem > 0 && rem < 10000);
  } else {
    document.documentElement.style.setProperty('--team-accent', '#afcfc3');
    winterCanvas.setTeamColor('#afcfc3');
    winterCanvas.setUrgent(false);
    winterCanvas.setScene(view);
  }
}

function syncTimerAndUrgency() {
  const game = store.getGame();
  updateTimerDom(root, game);
  const urgent = document.body.classList.contains('is-urgent');
  winterCanvas.setUrgent(urgent);
  if (urgent && game?.phase === 'playing' && game.timer && !game.timer.paused) {
    const secLeft = Math.ceil(timerLeft(game) / 1000);
    if (secLeft <= 5 && secLeft > 0 && secLeft !== lastUrgentSecond) {
      lastUrgentSecond = secLeft;
      playSound('urgent');
    }
  } else {
    lastUrgentSecond = -1;
  }
}

function showToast(message) {
  toastNode.textContent = message;
  toastNode.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastNode.classList.remove('show'), 3600);
}

function closeOverlay() {
  const dialog = [...root.querySelectorAll('dialog[open]')].at(-1);
  if (!dialog) return false;
  const id = dialog.id;
  if (id === 'unify-settings-dialog') resetDataConfirm = false;
  dialog.close();
  if (['tod-players-dialog', 'tod-custom-dialog', 'never-custom-dialog', 'unify-info-dialog', 'unify-settings-dialog', 'tod-info-dialog', 'never-info-dialog'].includes(id) && ['unify', 'tod-setup', 'tod-play', 'never-setup', 'never-play'].includes(view)) {
    render(true);
  }
  return true;
}

const actionRunner = createActionRunner({
  snapshotState: () => ({
    game: structuredClone(store.getGame()),
    view,
    revision: store.getObservedRevision()
  }),
  restoreState: snapshot => {
    if (store.getObservedRevision() === snapshot.revision) {
      store.setGame(snapshot.game);
      view = snapshot.view;
      pauseGame(store.getGame());
      store.setCommittedGame(snapshot.game);
    }
  },
  onStale: () => {
    store.setStale(true);
    render(true);
    showToast('Партия открыта в другом окне');
  },
  onError: error => {
    console.error(error);
    recordDiagnostic('action-error', { code: error?.code, message: error?.message, view, phase: store.getGame()?.phase });
    render(true);
    showToast(error?.message || 'Что-то пошло не так');
  },
  onSettled: () => store.persistCheckpoint(),
  onPauseRequested: store.pausePersist,
  doubleTapGuardMs: 160
});

function bindActiveInteractiveElements() {
  clearInteractiveBindings();
  const game = store.getGame();

  if (view === 'game' && game?.phase === 'playing' && !game.timer?.paused && !game.special) {
    const wordCard = root.querySelector('#word-card');
    if (wordCard) {
      cleanupInteractive.push(bind3dTilt(wordCard, { maxTilt: 6, scale: 1.0 }));
      cleanupInteractive.push(bindWordDeckSwipe({
        card: wordCard,
        isEnabled: () => {
          const cur = store.getGame();
          return !actionRunner.isBusy() && !actionRunner.isDoubleTapBlocked() && cur?.phase === 'playing' && !cur.timer?.paused && !cur.special;
        },
        onSwipe: direction => {
          const cur = store.getGame();
          const action = direction === 'right' ? 'correct' : 'skip';
          unlockAudio();
          playSound('swoosh');
          const streak = action === 'correct' ? currentStreak(cur) + 1 : 0;
          playSound(action === 'correct' ? (streak >= 3 && streak % 3 === 0 ? 'streak' : 'correct') : 'skip');
          triggerHaptic(action === 'correct' ? 'correct' : 'skip');
          actionRunner.runExclusive(() => performAnswer(action, direction));
        }
      }));
    }
  }
}

function render(forceFull = false, { revealSelector = null } = {}) {
  const game = store.getGame();
  const staleWindow = store.isStale();
  const sandboxMode = store.isSandbox();

  syncAtmosphere();
  const settings = appSettings.get();
  if (settings.hideAdult) sanitizeAliasDraftFamily(draft);
  const party = partyController.getRenderState();
  const {
    tod, never, todStats, neverStats, customCards, neverCustomCards,
    unifyPlayers, todTotalCards: todCardsTotal, neverTotalCards: neverCardsTotal
  } = party;
  const aliasNames = extractAliasRosterNames(draft);
  const soundEnabled = isSoundEnabled();
  const aliasHubCount = settings.hideAdult ? wordPool.getBreakdown(PACKS).totalPlayable : WORDS.length;
  const plusCatalog = entitlements.getCatalog();

  const signature = view === 'unify'
    ? `unify:${todStats.customTotal || 0}:${neverStats.customTotal || 0}:${tod.players.map(p => p.name).join(',')}:${soundEnabled ? 1 : 0}:${settings.hideAdult ? 1 : 0}:${settings.keepAwake ? 1 : 0}:${settings.hapticsEnabled ? 1 : 0}:${settings.ambientEnabled ? 1 : 0}:${resetDataConfirm ? 1 : 0}:${worldTransitioning ? 1 : 0}`
    : view === 'tod-setup'
      ? `tod-setup:${tod.heat}:${tod.turnMode}:${tod.timerEnabled ? 1 : 0}:${tod.customDraftKind}:${customCards.length}:${tod.importOpen ? 1 : 0}:${tod.shareCode ? 1 : 0}:${todStats[tod.heat]?.fresh}:${tod.players.map(p => p.name).join(',')}:${soundEnabled ? 1 : 0}:${settings.hideAdult ? 1 : 0}:${worldTransitioning ? 1 : 0}`
      : view === 'tod-play'
        ? `tod-play:${tod.heat}:${tod.turnMode}:${tod.timerEnabled ? 1 : 0}:${tod.chosenIdx}:${tod.lap}:${tod.turnCount}:${tod.spinning ? 1 : 0}:${tod.revealing ? 1 : 0}:${tod.wheelLanded ? 1 : 0}:${tod.promptKind}:${tod.promptId}:${tod.players.map(p => p.name).join(',')}:${soundEnabled ? 1 : 0}:${worldTransitioning ? 1 : 0}`
        : view === 'never-setup'
          ? `never-setup:${never.vibe}:${neverCustomCards.length}:${never.importOpen ? 1 : 0}:${never.shareCode ? 1 : 0}:${neverStats[never.vibe]?.fresh}:${tod.players.map(p => p.name).join(',')}:${soundEnabled ? 1 : 0}:${settings.hideAdult ? 1 : 0}:${worldTransitioning ? 1 : 0}`
          : view === 'never-play'
            ? `never-play:${never.cardId}:${never.handsCount}:${never.victim}:${never.turnCount}:${tod.players.map(p => p.name).join(',')}:${soundEnabled ? 1 : 0}:${worldTransitioning ? 1 : 0}`
            : view === 'words'
              ? `words:${wordsFilter}:${settings.hideAdult ? 1 : 0}`
              : getRenderSignature(view, game, staleWindow, draft.setupStep);
  if (!forceFull && view === 'game' && !staleWindow && game?.phase === 'playing' && signature === lastRenderSignature) {
    if (patchPlayingDom(root, game)) {
      store.persistUi();
      return;
    }
  }

  const prevSig = lastRenderSignature;
  const screenKey = getScreenScrollKey(view, game, staleWindow, draft.setupStep);
  const sameScreen = screenKey === lastScreenScrollKey;
  const viewportSnapshot = sameScreen ? captureUiViewport(root) : null;
  const signatureChanged = signature !== lastRenderSignature;
  const setupStepDir = (draft.setupStep || 0) >= prevSetupStep ? 'step-next' : 'step-prev';
  prevSetupStep = draft.setupStep || 0;

  const activeHistory = sandboxMode && sandboxMatches !== null ? sandboxMatches : matchHistory;
  const freshHomeWords = wordPool.countFresh({ mode: 'classic', categories: [] });

  const focused = document.activeElement;
  const focusData = focused?.dataset?.action && root.contains?.(focused) ? { ...focused.dataset } : null;
  const page = staleWindow
    ? renderStaleView()
    : view === 'unify'
      ? renderUnifyHubView({
          aliasWordsCount: aliasHubCount,
          todCardsTotal,
          neverCardsTotal,
          todPlayers: tod.players,
          aliasNames,
          soundEnabled,
          settings,
          plusCatalog,
          resetDataConfirm,
          installHtml: renderInstallHint(),
          transitioning: worldTransitioning
        })
      : view === 'tod-setup'
        ? renderTodSetupView({ tod, todStats, customCards, aliasNames, soundEnabled, hideAdult: settings.hideAdult, transitioning: worldTransitioning })
        : view === 'tod-play'
          ? renderTodPlayView({ tod, aliasNames, soundEnabled, transitioning: worldTransitioning })
          : view === 'never-setup'
            ? renderNeverSetupView({ never, neverStats, customCards: neverCustomCards, todPlayers: tod.players, aliasNames, soundEnabled, hideAdult: settings.hideAdult, transitioning: worldTransitioning })
            : view === 'never-play'
              ? renderNeverPlayView({ never, todPlayers: tod.players, aliasNames, soundEnabled, transitioning: worldTransitioning })
              : view === 'home'
                ? renderHomeView({ game, matchHistory: activeHistory, freshWords: freshHomeWords })
                : view === 'stats'
                  ? renderStatsView({ matchHistory: activeHistory })
                  : view === 'words'
                    ? renderWordsView({ wordPool, wordsFilter, hideAdult: settings.hideAdult })
                    : view === 'setup'
                      ? renderSetupView({ draft, wordPool, totalWords: WORDS.length, unifyPlayers, hideAdult: settings.hideAdult })
                      : game
                        ? renderGameView({ game, wordPool })
                        : renderUnifyHubView({
                            aliasWordsCount: aliasHubCount,
                            todCardsTotal,
                            neverCardsTotal,
                            todPlayers: tod.players,
                            aliasNames,
                            soundEnabled,
                            settings,
                            plusCatalog,
                            resetDataConfirm,
                            transitioning: worldTransitioning
                          });

  const isUnifyWorldView = ['unify', 'tod-setup', 'tod-play', 'never-setup', 'never-play'].includes(view);
  root.innerHTML = isUnifyWorldView
    ? page
    : page + renderDefinitionDialogShell() + renderInfoDialogShell(renderInstallHint(), WORDS.length);
  lastRenderSignature = signature;
  lastScreenScrollKey = screenKey;

  bindActiveInteractiveElements();
  restoreUiViewport(root, viewportSnapshot, { sameScreen, revealSelector });

  if (signatureChanged && !['home', 'unify', 'tod-setup', 'tod-play', 'never-setup', 'never-play'].includes(view)) {
    const switchedSetupTab = view === 'setup' && prevSig.startsWith('setup:');
    const stayedInWords = view === 'words' && prevSig.startsWith('words:');
    const target = view === 'setup'
      ? root.querySelector(switchedSetupTab ? '.wizard-content' : '.board-wrap')
      : ['stats', 'words'].includes(view)
        ? root.querySelector('.library-panel')
        : root.querySelector('.turn-card, .countdown-stage, .ledger');
    const kind = view === 'setup'
      ? setupStepDir
      : game?.phase === 'playing'
        ? 'deal'
        : 'fade';
    if (!stayedInWords) animateScreenEnter(target, kind);
    if (view === 'game' && ['finished', 'roundResult', 'roundFinished'].includes(game?.phase)) {
      animateScoreBars(root);
    }
  }

  if (focusData) {
    const controls = [...root.querySelectorAll('[data-action]')];
    const replacement = controls.find(node => !node.disabled && Object.entries(focusData).every(([key, value]) => node.dataset[key] === value));
    (replacement || controls.find(node => !node.disabled && ['resume-timer', 'next-turn', 'last-word', 'stop-depleted'].includes(node.dataset.action)))?.focus({ preventScroll: true });
  }
  syncTimerAndUrgency();
  navigation?.sync(view, draft.setupStep);
  store.persistUi();
}

function setupError(error) {
  const node = root.querySelector('#setup-error');
  if (node) {
    node.innerHTML = `<div class="error-box" role="alert">${esc(String(error))}</div>`;
    node.focus({ preventScroll: false });
  }
}

function goSetupStep(target) {
  draft.setupStep = clampInt(target, 0, 2);
  draft.setupFurthest = 2;
  render(true);
}

function resolvedReviewWord(text) {
  const game = store.getGame();
  const entry = reviewWords(game).find(word => word.text === text);
  if (!entry) return null;
  const normalized = String(text || '').toLowerCase().replace(/ё/g, 'е').trim();
  return WORDS.find(word => word.text === text) ||
    WORDS.find(word => word.family === (entry.family || normalized)) ||
    { ...entry, family: entry.family || normalized };
}

async function nextWord({ flyDirection = null, prevWordText = '', scoreDelta = 0, teamIndex = null } = {}) {
  const saved = await store.reserveAndSaveWord(wordPool.getPool(store.getGame()), (candidate, word) => attachWordState(candidate, word));
  actionRunner.markWordShown();
  render();
  if (flyDirection && saved.phase === 'playing') {
    animateWordFlyOut(root.querySelector('#word-card'), flyDirection, prevWordText);
    const streak = currentStreak(saved);
    winterCanvas.burstAt(
      flyDirection === 'right' ? 0.8 : 0.2,
      0.5,
      flyDirection === 'right' ? (streak >= 3 ? 'gold' : 'team') : 'frost',
      flyDirection === 'right' ? (streak >= 3 ? 32 : 24) : 14
    );
    if (scoreDelta && teamIndex != null) {
      spawnScorePopup(root.querySelector('#hud-score-anchor') || root.querySelector('.hud-score') || root.querySelector(`.score-item[data-team-index="${teamIndex}"]`), scoreDelta);
    }
  }
}

async function performAnswer(type, flyDirection = type === 'correct' ? 'right' : 'left') {
  const game = store.getGame();
  const prevWordText = game?.word?.text || '';
  const activeIdx = game?.activeTeam;
  const prevScore = game?.teams?.[activeIdx]?.score ?? 0;
  const result = applyAnswerState(game, type);
  if (result.status === 'timeout') return timeout();
  if (result.status !== 'ok') return;
  const scoreDelta = (game.teams[activeIdx]?.score ?? 0) - prevScore;
  return nextWord({ flyDirection, prevWordText, scoreDelta, teamIndex: activeIdx });
}

async function reserveSuddenWord() {
  const game = store.getGame();
  prepareSuddenWordState(game);
  const saved = await store.reserveAndSaveWord(wordPool.getPool(game), (candidate, word) => attachWordState(candidate, word, { sudden: true }));
  actionRunner.markWordShown();
  render(true);
}

async function flushTurnSeen(targetGame) {
  return store.commitSeenFamilies(guessedTurnFamilies(targetGame));
}

function syncCountdownRing(endsAt) {
  const ring = root.querySelector('#countdown-ring');
  if (!ring || !endsAt) return;
  const remaining = Math.max(0, endsAt - Date.now());
  const ratio = Math.min(1, remaining / 3400);
  ring.style.strokeDashoffset = (COUNTDOWN_RING_CIRCUMFERENCE * (1 - ratio)).toFixed(1);
}

async function beginCountdown(next = 'turn') {
  const game = store.getGame();
  beginCountdownState(game, next);
  await store.saveGame(game);
  render(true);
  syncCountdownRing(game.countdownEndsAt);
  winterCanvas.burstAt(0.5, 0.48, 'frost', 14);
  playSound('tick');
  triggerHaptic('tap');
}

async function startTurn() {
  const game = store.getGame();
  if (game.countdownNext === 'sudden') return reserveSuddenWord();
  prepareTurnState(game);
  winterCanvas.burstAt(0.5, 0.45, 'gold', 30);
  await nextWord();
}

async function recordFinishedMatch(value) {
  if (!value || value.recordedMatch || store.isSandbox() || !isGameFinished(value)) return false;
  const summary = summarizeCompletedMatch(value);
  if (!summary) return false;
  try {
    matchHistory = await saveMatchHistoryEntry(summary);
    value.recordedMatch = true;
    return true;
  } catch (error) {
    console.warn(error);
    recordDiagnostic('save-match-history', { message: error?.message, gameId: value.gameId, phase: value.phase });
    return false;
  }
}

async function finishTurn() {
  const game = store.getGame();
  if (['empty', 'depleted'].includes(game?.phase)) {
    await flushTurnSeen(game);
    applyStopDepletedState(game);
    await recordFinishedMatch(game);
    await store.saveGame(game);
    render(true);
    return;
  }
  if (!finishTurnState(game)) return;
  if (game.phase !== 'round') await flushTurnSeen(game);
  const isWinPhase = ['finished', 'roundFinished', 'roundResult'].includes(game.phase);
  playSound(isWinPhase ? 'win' : 'turn');
  triggerHaptic(isWinPhase ? 'win' : 'tap');
  await recordFinishedMatch(game);
  await store.saveGame(game);
  render(true);
}

async function timeout() {
  const game = store.getGame();
  if (!applyTimeoutState(game)) return;
  winterCanvas.triggerTimeFreeze();
  playSound('time');
  triggerHaptic('time');
  await store.saveGame(game);
  render(true);
}

async function showHome() {
  const game = store.getGame();
  if (game && isGameResumable(game)) {
    pauseGame(game);
    await store.saveGame(game);
  }
  view = 'home';
  render(true);
}

async function handleAction(action, button) {
  const game = store.getGame();
  const sandboxMode = store.isSandbox();

  if (action === 'celebrate-unify') {
    winterCanvas.burstCelebration(34);
    playSound('bell');
    const hero = root.querySelector('.unify-hero');
    if (hero && typeof hero.animate === 'function') {
      hero.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
        { duration: 280, easing: 'ease-out' }
      );
    }
    return;
  }
  if (action === 'open-alias') {
    if (worldTransitioning) return;
    transitionWorldTo('home', { durationMs: 1350 });
    return;
  }
  if (action === 'open-tod') {
    if (worldTransitioning) return;
    transitionWorldTo('tod-setup', { durationMs: 1350 });
    return;
  }
  if (action === 'open-never') {
    if (worldTransitioning) return;
    transitionWorldTo('never-setup', { durationMs: 1350 });
    return;
  }
  if (action === 'back-unify') {
    if (worldTransitioning) return;
    transitionWorldTo('unify', { durationMs: 1350 });
    return;
  }
  if (action === 'open-unify-settings') {
    resetDataConfirm = false;
    render(true);
    root.querySelector('#unify-settings-dialog')?.showModal();
    return;
  }
  if (action === 'ask-reset-app-data' || action === 'cancel-reset-app-data') {
    const plusWasOpen = Boolean(root.querySelector('#unify-settings-dialog .unify-plus-box')?.open);
    resetDataConfirm = action === 'ask-reset-app-data';
    render(true);
    const dlg = root.querySelector('#unify-settings-dialog');
    const plusBox = dlg?.querySelector('.unify-plus-box');
    if (plusBox && plusWasOpen) plusBox.open = true;
    dlg?.showModal();
    return;
  }
  if (action === 'confirm-reset-app-data') {
    resetDataConfirm = false;
    if (!sandboxMode) {
      await clearAllDatabaseData();
      try {
        for (const key of Object.keys(window.localStorage)) {
          if (key.startsWith('alias-') || key.startsWith('unify-')) {
            window.localStorage.removeItem(key);
          }
        }
      } catch {
        // Optional storage
      }
    }
    appSettings.reset();
    partyController.resetAll();
    wordPool.replaceSeen(new Set());
    matchHistory = [];
    sandboxMatches = sandboxMode ? [] : null;
    draft = createInitialDraft();
    store.resetAllState();
    startingConfirmed = false;
    pendingHistory = null;
    pendingWordReset = null;
    wordsFilter = 'mixed';
    view = 'unify';
    winterCanvas.setWorldPos(targetWorldForView('unify'), 0);
    syncSystemRuntime();
    root.querySelector('#unify-settings-dialog')?.close();
    render(true);
    showToast('Все локальные данные удалены');
    return;
  }
  if (action === 'toggle-app-setting') {
    const plusWasOpen = Boolean(root.querySelector('#unify-settings-dialog .unify-plus-box')?.open);
    const key = button.dataset.setting;
    const next = appSettings.toggle(key);
    if (key === 'hideAdult') {
      sanitizeAliasDraftFamily(draft);
      partyController.enforceFamilyFilter();
      showToast(next.hideAdult ? 'Семейный режим: темы 18+ скрыты' : 'Темы 18+ снова доступны');
    } else if (key === 'ambientEnabled') {
      setAmbientEnabled(next.ambientEnabled);
      if (next.ambientEnabled && !isSoundEnabled()) showToast('Включите звук, чтобы слышать фоновый уют');
    } else if (key === 'hapticsEnabled' && next.hapticsEnabled) {
      triggerHaptic('tap');
    }
    syncSystemRuntime();
    render(true);
    const dlg = root.querySelector('#unify-settings-dialog');
    const plusBox = dlg?.querySelector('.unify-plus-box');
    if (plusBox && plusWasOpen) plusBox.open = true;
    dlg?.showModal();
    return;
  }
  if (await partyController.handleAction({ action, button, root, draft })) {
    return;
  }
  if (action === 'open-unify-info') {
    const panel = root.querySelector('#unify-install-panel');
    if (panel) panel.innerHTML = renderInstallHint();
    root.querySelector('#unify-info-dialog')?.showModal();
    return;
  }
  if (action === 'open-info') {
    const panel = root.querySelector('#install-panel');
    if (panel) panel.innerHTML = renderInstallHint();
    root.querySelector('#info-dialog')?.showModal();
    return;
  }
  if (action === 'celebrate-sign') {
    winterCanvas.burstAt(0.5, 0.22, 'gold', 26);
    playSound('bell');
    const sign = root.querySelector('.wood-sign');
    if (sign && typeof sign.animate === 'function') {
      sign.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-1.8deg)' }, { transform: 'rotate(1.6deg)' }, { transform: 'rotate(0deg)' }],
        { duration: 320, easing: 'ease-out' }
      );
    }
    return;
  }
  if (action === 'celebrate-burst') {
    winterCanvas.burstCelebration(60);
    playSound('win');
    triggerHaptic('win');
    return;
  }
  if (action === 'sync-game') {
    const synced = await store.syncLatestGame();
    view = synced ? 'game' : 'home';
    render(true);
    return;
  }
  if (store.isStale()) return;

  if (action === 'stop-depleted') {
    await flushTurnSeen(game);
    if (!applyStopDepletedState(game)) return;
    await recordFinishedMatch(game);
    await store.saveGame(game);
    render(true);
    return;
  }
  if (action === 'expand-pool') {
    if (!applyExpandPoolState(game)) return;
    return nextWord();
  }
  if (action === 'restart-pool') {
    if (!['empty', 'depleted', 'tieEmpty'].includes(game?.phase)) return;
    const wasTieEmpty = game.phase === 'tieEmpty';
    const families = wordPool.getFamiliesForSettings(game);
    if (!game.allowRepeats) {
      await store.resetSeenFamilies(families);
    }
    if (!applyRestartPoolState(game, families)) return;
    showToast('Набор обновлён · 2-й круг');
    if (wasTieEmpty) return reserveSuddenWord();
    return nextWord();
  }
  if (action.startsWith('install-')) return handleInstallAction(action);
  if (action === 'setup-next') return goSetupStep((draft.setupStep || 0) + 1);
  if (action === 'setup-step') return goSetupStep(Number(button.dataset.step));
  if (action === 'setup-prev') return showHome();
  if (action === 'repeat-settings' && draft.previousSettings) {
    pauseGame(game);
    if (game) await store.saveGame(game);
    draft = { ...draft, ...settingsSnapshot(draft.previousSettings), setupStep: 0, setupFurthest: 2 };
    view = 'setup';
    render(true);
    return;
  }
  if (action === 'confirm-history-import' && pendingHistory && ['setup', 'words'].includes(view)) {
    const preview = pendingHistory;
    await importSeen(preview.records);
    pendingHistory = null;
    wordPool.replaceSeen(await getSeen());
    closeOverlay();
    render(true);
    showToast('История слов загружена');
    return;
  }
  if (action === 'back') return ['setup', 'stats', 'words'].includes(view) ? showHome() : navigation?.back();
  if (action === 'close-dialog') {
    pendingHistory = null;
    pendingWordReset = null;
    closeOverlay();
    return;
  }
  if (action === 'ask-reset-pack') {
    const packId = button.dataset.pack;
    const packName = button.dataset.packName || packId;
    if (!packId) return;
    pendingWordReset = { packId, packName };
    const title = root.querySelector('#reset-words-title');
    const desc = root.querySelector('#reset-words-description');
    if (title) title.textContent = `Сбросить тему «${packName}»?`;
    if (desc) desc.textContent = 'Все сыгранные слова из этой темы снова начнут выпадать. Остальные темы и статистика побед сохранятся.';
    root.querySelector('#reset-words-dialog')?.showModal();
    return;
  }
  if (action === 'ask-reset-all-words') {
    pendingWordReset = { packId: null, packName: '' };
    const title = root.querySelector('#reset-words-title');
    const desc = root.querySelector('#reset-words-description');
    if (title) title.textContent = 'Сбросить всю историю слов?';
    if (desc) desc.textContent = 'Все сыгранные слова во всех темах (включая 18+) снова станут доступными. Статистика побед сохранится.';
    root.querySelector('#reset-words-dialog')?.showModal();
    return;
  }
  if (action === 'confirm-reset-words' && pendingWordReset) {
    const { packId, packName } = pendingWordReset;
    pendingWordReset = null;
    const families = packId ? wordPool.getCategoryFamilies(packId) : null;
    await store.resetSeenFamilies(families);
    closeOverlay();
    render(true);
    showToast(packId ? `Тема «${packName}» сброшена` : 'История слов сброшена');
    return;
  }
  if (action === 'open-categories') {
    root.querySelector('#categories-dialog')?.showModal();
    return;
  }
  if (action === 'open-colors') {
    colorTeamIndex = Number(button.dataset.team);
    openColorsDialog(root, draft, colorTeamIndex);
    return;
  }
  if (action === 'set-color') {
    const choice = TEAM_COLORS[Number(button.dataset.index)];
    if (!choice || !draft.teams[colorTeamIndex]) return;
    draft.teams[colorTeamIndex].color = choice[1];
    const swatchBtn = root.querySelector(`[data-action="open-colors"][data-team="${colorTeamIndex}"]`);
    if (swatchBtn) swatchBtn.style.background = choice[1];
    swatchBtn?.closest('.team-card')?.style.setProperty('--team-color', choice[1]);
    closeOverlay();
    store.persistUi();
    return;
  }
  if (action === 'open-definition') {
    if (!canReview(game) || view !== 'game') return;
    const word = resolvedReviewWord(button.dataset.word);
    if (!word) return;
    await openDefinitionDialog(root, word);
    return;
  }
  if (action === 'home') return showHome();
  if (action === 'open-stats') { view = 'stats'; render(true); return; }
  if (action === 'open-words') { view = 'words'; render(true); return; }
  if (action === 'set-words-filter') {
    wordsFilter = ['mixed', 'easy', 'medium', 'hard'].includes(button.dataset.value) ? button.dataset.value : 'mixed';
    render(true);
    return;
  }
  if (action === 'ask-discard-game') { root.querySelector('#discard-game-dialog')?.showModal(); return; }
  if (action === 'confirm-discard-game') {
    closeOverlay();
    if (['round', 'playing', 'lastWord', 'depleted', 'empty'].includes(game?.phase)) await flushTurnSeen(game);
    await store.discardGame();
    render(true);
    showToast('Незавершённая партия убрана');
    return;
  }
  if (action === 'delete-match') {
    const id = button.dataset.id;
    if (sandboxMode) sandboxMatches = removeMatchRecord(sandboxMatches || [], id);
    else {
      matchHistory = await deleteMatchHistoryEntry(id);
      if (game && game.gameId === id && isGameFinished(game)) await store.discardGame();
    }
    render(true);
    showToast('Запись удалена');
    return;
  }
  if (action === 'ask-clear-stats') { root.querySelector('#clear-stats-dialog')?.showModal(); return; }
  if (action === 'confirm-clear-stats') {
    closeOverlay();
    if (sandboxMode) sandboxMatches = [];
    else {
      matchHistory = await clearMatchHistory();
      if (game && isGameFinished(game)) await store.discardGame();
    }
    render(true);
    showToast('Статистика очищена');
    return;
  }
  if (action === 'new-game') {
    pauseGame(game);
    if (game && isGameResumable(game)) await store.saveGame(game);
    startingConfirmed = false;
    draft.setupStep = 0;
    draft.setupFurthest = 2;
    view = 'setup';
    render(true);
    return;
  }
  if (action === 'resume-game') {
    closeOverlay();
    view = 'game';
    if (game?.phase === 'countdown') return beginCountdown(game.countdownNext || 'turn');
    render(true);
    return;
  }
  if (action === 'confirm-start') {
    startingConfirmed = true;
    return handleAction('start-game', button);
  }
  if (handleSetupAction({ action, button, draft, root, wordPool, render, persistUi: store.persistUi, unifyPlayers: partyController.getRenderState().unifyPlayers })) {
    if (action === 'alias-import-tod') showToast('Имена перенесены из Unify');
    return;
  }
  if (action === 'toggle-round-word') {
    if (applyToggleRoundWordState(game, button.dataset.word)) {
      await store.saveGame(game);
      render(true);
      showToast('Ответ изменён');
    }
    return;
  }
  if (action === 'set-round-last-word') {
    if (applyUpdateLastWordRoundState(game, Number(button.dataset.index))) {
      await store.saveGame(game);
      render(true);
      showToast('Последнее слово обновлено');
    }
    return;
  }

  if (action === 'start-game') {
    const stepChecks = [
      [0, validateRoster(draft)],
      [1, validateRules(draft)],
      [2, validateWords(draft, WORDS, wordPool.getSeenSet())]
    ];
    for (const [stepIdx, stepErr] of stepChecks) {
      if (stepErr) {
        if (draft.setupStep !== stepIdx) {
          draft.setupStep = stepIdx;
          render(true);
        }
        setupError(stepErr);
        return;
      }
    }
    const error = validateDraft(draft, WORDS, wordPool.getSeenSet());
    if (error) { setupError(error); return; }
    if (isGameResumable(game) && !startingConfirmed) {
      root.querySelector('#new-game-dialog')?.showModal();
      return;
    }
    startingConfirmed = false;
    if (['round', 'playing', 'lastWord', 'depleted', 'empty'].includes(game?.phase)) await flushTurnSeen(game);
    const nextGame = createNewGame({
      draft,
      observedRevision: store.getObservedRevision(),
      avoidStarter: draft.lastStarter || null
    });
    draft.lastStarter = starterKey(nextGame);
    view = 'game';
    await store.saveGame(nextGame, { replace: true });
    draft.previousSettings = settingsSnapshot(draft);
    winterCanvas.burstAt(0.5, 0.5, 'gold', 24);
    render(true);
    return;
  }
  if (action === 'start-turn' && game?.phase === 'handoff') return beginCountdown();
  if (action === 'start-tiebreak') {
    const result = applyStartTiebreakState(game);
    if (result.status === 'full-circle') return handleAction(result.action, button);
    if (result.status !== 'ok') return;
    await store.saveGame(game);
    render(true);
    return;
  }
  if (action === 'start-sudden' && game?.phase === 'suddenHandoff') return beginCountdown('sudden');
  if (action === 'skip-sudden' && game?.phase === 'suddenWord') return reserveSuddenWord();
  if (action === 'sudden-answer') {
    if (!applySuddenAnswerState(game, Number(button.dataset.index))) return;
    await flushTurnSeen(game);
    await recordFinishedMatch(game);
    await store.saveGame(game);
    playSound('win');
    triggerHaptic('win');
    render(true);
    return;
  }
  if (action === 'extra-target') {
    if (!applyExtraTargetState(game)) return;
    await store.saveGame(game);
    render(true);
    return;
  }
  if (action === 'correct' || action === 'skip') return performAnswer(action);
  if (action === 'special-answer') {
    const prevWordText = game?.word?.text || '';
    const idx = Number(button.dataset.index);
    const result = applySpecialAnswerState(game, idx);
    if (result.status !== 'ok') return;
    if (result.finished) return finishTurn();
    return nextWord({ flyDirection: idx >= 0 ? 'right' : 'left', prevWordText, scoreDelta: idx >= 0 ? 1 : 0, teamIndex: idx >= 0 ? idx : null });
  }
  if (action === 'last-word') {
    if (!applyLastWordState(game, Number(button.dataset.index))) return;
    return finishTurn();
  }
  if (action === 'end-turn') return finishTurn();
  if (action === 'next-turn') {
    await flushTurnSeen(game);
    advanceToHandoffState(game);
    await store.saveGame(game);
    render(true);
    return;
  }
  if (action === 'new-round') {
    const freshCount = wordPool.countFresh(game);
    if (!applyNewRoundState(game, freshCount)) return;
    await store.saveGame(game);
    render(true);
    return;
  }
  if (action === 'finish-draw') {
    if (!applyFinishDrawState(game)) return;
    await recordFinishedMatch(game);
    await store.saveGame(game);
    render(true);
    return;
  }
  if (action === 'pause-timer') {
    if (!applyPauseTimerState(game)) return;
    await store.saveGame(game);
    render(true);
    return;
  }
  if (action === 'resume-timer') {
    if (!applyResumeTimerState(game)) return;
    await store.saveGame(game);
    render(true);
    return;
  }
  if (action === 'undo') {
    const undone = applyUndoState(game);
    if (!undone) return;
    await store.saveGame(game);
    render();
    showToast('Начисление отменено');
    return;
  }
  if (action === 'export-history') {
    const records = await exportSeen();
    const blob = new Blob([JSON.stringify({ format: 'svoyi-slova-history-v1', records }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alias-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('История слов сохранена');
    return;
  }
  if (action === 'import-history') {
    root.querySelector('#history-file')?.click();
  }
}

const RAPID_QUEUED_ACTIONS = new Set(['toggle-round-word', 'set-round-last-word']);

root.addEventListener('click', event => {
  if (event.target.tagName === 'DIALOG' && ['tod-players-dialog', 'tod-custom-dialog', 'never-custom-dialog', 'unify-info-dialog', 'unify-settings-dialog', 'tod-info-dialog', 'never-info-dialog', 'install-dialog'].includes(event.target.id)) {
    if (event.target.id === 'install-dialog') {
      event.target.close();
    } else {
      closeOverlay();
    }
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button) {
    if (!event.target.closest('button, a, input, select, dialog, summary, details, .sd-panel, .wood-sign, .unify-hub-panel, .tod-setup-panel, .tod-prompt-card, .tod-choice-spotlight, .unify-hero, .unify-mini-btn')) {
      const hit = winterCanvas.interactAt(event.clientX, event.clientY, showToast);
      const curGame = store.getGame();
      if (hit) {
        unlockAudio();
        playSound(hit === 'gifts' ? 'win' : hit === 'radio' ? 'turn' : ['tree', 'owl', 'clock', 'water', 'sky'].includes(hit) ? 'bell' : 'tap');
        triggerHaptic('tap');
      } else if (view === 'game' && ['finished', 'roundFinished', 'roundResult'].includes(curGame?.phase)) {
        winterCanvas.burstAt(event.clientX / Math.max(1, window.innerWidth), event.clientY / Math.max(1, window.innerHeight), 'win', 26);
        unlockAudio();
        playSound('bell');
      }
    }
    return;
  }
  event.preventDefault();
  const action = button.dataset.action;
  if (['toggle-theme', 'toggle-sound'].includes(action)) {
    unlockAudio();
    togglePreference(action);
    return;
  }
  if (['correct', 'skip', 'special-answer', 'undo'].includes(action) && (actionRunner.isBusy() || actionRunner.isDoubleTapBlocked())) {
    return;
  }
  const useIdleQueue = RAPID_QUEUED_ACTIONS.has(action);
  if (!useIdleQueue && actionRunner.isBusy()) return;

  unlockAudio();
  const curGame = store.getGame();
  let sound = 'tap';
  if (action === 'correct') {
    const streak = currentStreak(curGame) + 1;
    sound = streak >= 3 && streak % 3 === 0 ? 'streak' : 'correct';
  } else if (action === 'skip') {
    sound = 'skip';
  }
  if (!['start-turn', 'end-turn', 'last-word', 'celebrate-burst', 'celebrate-sign'].includes(action)) {
    if (action === 'correct' || action === 'skip') playSound('swoosh');
    playSound(sound);
    triggerHaptic(action === 'correct' ? 'correct' : action === 'skip' ? 'skip' : 'tap');
  }
  if (useIdleQueue) {
    actionRunner.runAfterIdle(() => handleAction(action, button));
  } else {
    actionRunner.runExclusive(() => handleAction(action, button));
  }
});

root.addEventListener('toggle', event => {
  if (event.target.id === 'rules-more') {
    draft.rulesExpanded = event.target.open;
    store.persistUi();
  }
}, true);

root.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.id === 'tod-custom-input') {
    event.preventDefault();
    root.querySelector('[data-action="tod-add-custom"]')?.click();
  } else if (event.key === 'Enter' && event.target.id === 'never-custom-input') {
    event.preventDefault();
    root.querySelector('[data-action="never-add-custom"]')?.click();
  } else if (event.key === 'Enter' && event.target.id === 'tod-import-input') {
    event.preventDefault();
    root.querySelector('[data-action="tod-import-custom"]')?.click();
  } else if (event.key === 'Enter' && event.target.id === 'never-import-input') {
    event.preventDefault();
    root.querySelector('[data-action="never-import-custom"]')?.click();
  }
});

root.addEventListener('input', event => {
  if (partyController.handleInput(event.target)) return;
  handleSetupInput({ input: event.target, draft, view, root, wordPool, persistUi: store.persistUi });
});

root.addEventListener('change', event => {
  const input = event.target;
  if (input.id === 'history-file') {
    actionRunner.runExclusive(async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        pendingHistory = await readHistoryFile(file);
        root.querySelector('#history-import-description').textContent =
          `Известных слов: ${pendingHistory.records.length}. ${pendingHistory.duplicates ? `Повторов в файле: ${pendingHistory.duplicates}. ` : ''}${pendingHistory.unknown ? `Неизвестных записей пропущено: ${pendingHistory.unknown}. ` : ''}Текущая партия сохранится.`;
        root.querySelector('#history-import-dialog')?.showModal();
      } finally {
        input.value = '';
      }
    });
    return;
  }
  handleSetupChange({ input, draft, view, root, wordPool, persistUi: store.persistUi });
});

setInterval(() => {
  if (partyController.tickTimer(root)) return;
  const game = store.getGame();
  if (view === 'game' && game?.phase === 'countdown') {
    if (document.hidden) return;
    const tick = tickCountdownState(game);
    syncCountdownRing(game.countdownEndsAt);
    if (tick.changed) {
      const stage = root.querySelector('.countdown-stage');
      if (stage) stage.dataset.cdStep = String(tick.value ?? 0);
      const orbStage = root.querySelector('#countdown-orb-stage');
      if (orbStage) {
        orbStage.classList.remove('is-pulsing');
        void orbStage.offsetWidth;
        orbStage.classList.add('is-pulsing');
      }
      const node = root.querySelector('#countdown-value');
      if (node) {
        node.textContent = tick.value || 'Вперёд!';
        node.classList.toggle('go', !tick.value);
        node.classList.remove('countdown-pop');
        void node.offsetWidth;
        node.classList.add('countdown-pop');
      }
      const cue = root.querySelector('#countdown-cue');
      if (cue) cue.textContent = countdownCue(tick.value);
      winterCanvas.burstAt(
        0.5,
        0.48,
        tick.value === 0 ? 'gold' : tick.value === 1 ? 'coral' : 'frost',
        tick.value === 0 ? 22 : 12
      );
      playSound(tick.value ? 'tick' : 'go');
      triggerHaptic(tick.value ? 'tap' : 'correct');
    }
    if (tick.completed) actionRunner.runExclusive(startTurn);
    return;
  }
  if (view !== 'game' || game?.phase !== 'playing' || !game.timer || game.timer.paused) return;
  syncTimerAndUrgency();
  if (Date.now() - store.getLastCheckpointAt() >= 1000) store.persistCheckpoint();
  if (timerLeft(game) <= 0) actionRunner.runAfterIdle(timeout);
}, 120);

function requestBackgroundPause() {
  const now = Date.now();
  const game = store.getGame();
  if (!actionRunner.isBusy()) {
    pauseGame(game, now);
    store.persistCheckpoint(false);
  }
  actionRunner.requestPause(now);
}

document.addEventListener('visibilitychange', () => {
  wakeLock.handleVisibilityChange();
  syncAudioVisibility();
  if (document.hidden) {
    requestBackgroundPause();
  } else if (store.isReady()) {
    render(true);
  }
});
window.addEventListener('pagehide', requestBackgroundPause);
window.addEventListener('pageshow', event => {
  if (event.persisted && store.isReady()) render(true);
});

async function init() {
  try {
    const [savedSeen, record, savedUi, savedMatches] = await Promise.all([
      getSeen(), getGameRecord(), getSession(), getMatchHistory()
    ]);
    const savedGame = record.game;
    store.setObservedRevision(record.revision);
    matchHistory = savedMatches;
    wordPool.replaceSeen(savedSeen);

    const backup = readCheckpoint();
    const ui = backup && (!savedUi || backup.savedAt >= savedUi.savedAt) ? backup : savedUi;
    if (ui?.draft && Array.isArray(ui.draft.teams) && ui.draft.teams.length >= 2 && ui.draft.teams.length <= 6) {
      draft = {
        ...draft,
        ...ui.draft,
        teams: ui.draft.teams.map((team, index) => ({
          id: team.id || crypto.randomUUID(),
          name: String(team.name || ''),
          players: Array.isArray(team.players) ? team.players.map(String) : ['', ''],
          color: teamColor(team, index)
        }))
      };
      draft.playStyle = playStyle(draft);
      if (!Array.isArray(draft.participants) || draft.participants.length < 3) {
        draft.participants = [
          { id: 'person-a', name: 'Игрок 1' },
          { id: 'person-b', name: 'Игрок 2' },
          { id: 'person-c', name: 'Игрок 3' }
        ];
      }
      draft.categories = selectedCategories(ui.draft).filter(id => wordPool.getPool({ categories: [id] }).length > 0);
      draft.allowRepeats = Boolean(ui.draft.allowRepeats);
      draft.tieMode = draft.tieMode === 'sudden' ? 'sudden' : 'round';
    }
    draft.partyMode = normalizePartyMode(draft.partyMode);
    draft = normaliseSettings(draft);
    draft.setupStep = clampInt(draft.setupStep, 0, 2);
    draft.setupFurthest = 2;
    prevSetupStep = draft.setupStep;
    if (draft.previousSettings && (!Array.isArray(draft.previousSettings.teams) || !Array.isArray(draft.previousSettings.participants))) {
      delete draft.previousSettings;
    }

    const candidateGame = backup?.game && (backup.game._rev || 0) === record.revision &&
      (!savedGame || gameIdentity(backup.game) === gameIdentity(savedGame)) &&
      backup.savedAt >= (savedGame?.updatedAt || 0)
      ? backup.game
      : savedGame;

    let nextGame = restoreGame(candidateGame);
    if (nextGame && !draft.lastStarter) {
      draft.lastStarter = starterKey(nextGame);
    }

    if (nextGame && !draft.previousSettings) {
      draft.previousSettings = settingsSnapshot(nextGame);
      draft.previousSettings.teams = playStyle(nextGame) === 'pairs'
        ? settingsSnapshot(draft).teams
        : nextGame.teams.map(({ id, name, players, color }) => ({ id, name, players, color }));
      draft.previousSettings.participants = playStyle(nextGame) === 'pairs'
        ? nextGame.teams.map(({ id, name, color }) => ({ id, name, color }))
        : structuredClone(draft.participants);
    }

    // Always boot into Unify Hub unless an active Alias game session is paused in progress
    view = ui?.view === 'game' && nextGame && isGameResumable(nextGame) ? 'game' : 'unify';

    winterCanvas.setWorldPos(targetWorldForView(view), 0);

    const migrated = migrateGameOnLoad(nextGame);
    nextGame = migrated.game;
    store.setGame(nextGame);
    store.setCommittedGame(nextGame);
    let needsSave = migrated.changed;

    if (nextGame && ['playing', 'suddenWord'].includes(nextGame.phase) && (!nextGame.word || nextGame.pendingWord)) {
      const sudden = nextGame.phase === 'suddenWord';
      const updated = await store.reserveAndSaveWord(
        wordPool.getPool(nextGame),
        (candidate, word) => attachWordState(candidate, word, { sudden })
      );
      needsSave = false;
    }
    if (store.getGame() && isGameFinished(store.getGame()) && !store.getGame().recordedMatch) {
      if (await recordFinishedMatch(store.getGame())) needsSave = true;
    }
    if (nextGame && needsSave) await store.saveGame(store.getGame());

    store.bindExternalSync(() => render(true));
    store.setReady(true);

    navigation = createNavigation(view, (next, step) => {
      if (view === 'game' && next !== 'game') requestBackgroundPause();
      const targetView = next === 'game' && !store.getGame() ? 'setup' : next;
      if (targetView === 'setup' && Number.isInteger(step)) {
        draft.setupStep = clampInt(step, 0, 2);
        draft.setupFurthest = 2;
      }
      const dest = targetWorldForView(targetView);
      const src = targetWorldForView(view);
      if (dest.x !== src.x || dest.y !== src.y) {
        transitionWorldTo(targetView);
      } else {
        partyController.stopWheelSpin();
        view = targetView;
        render(true);
      }
    }, closeOverlay, () => showToast('Вы на главном экране'), draft.setupStep, {
      isGestureBlocked: () => view === 'game' && ['countdown', 'playing', 'lastWord', 'suddenWord'].includes(store.getGame()?.phase)
    });

    bindNativeBackButton({
      getView: () => view,
      isModalOpen: () => Boolean(root.querySelector('dialog[open]')),
      closeModal: () => closeOverlay(),
      handleBack: curView => {
        if (worldTransitioning) return;
        if (curView === 'tod-play') { handleAction('tod-back-setup', {}); return; }
        if (curView === 'never-play') { handleAction('never-back-setup', {}); return; }
        if (['tod-setup', 'never-setup', 'home'].includes(curView)) {
          transitionWorldTo('unify', { durationMs: 1350 });
          return;
        }
        handleAction('back', {});
      }
    });

    if (window.__ALIAS_DEV_BRIDGE_ENABLED__) {
      window.__aliasDevBridge = {
        getStateSummary() {
          return {
            sandboxMode: store.isSandbox(),
            view,
            phase: view === 'game' ? (store.getGame()?.phase || null) : null,
            setupStep: draft.setupStep || 0
          };
        },
        applySandboxScenario(scenario) {
          if (!scenario) return;
          worldTransitioning = false;
          root.classList.remove('is-world-transitioning');
          store.setSandbox(true);
          store.setStale(false);
          view = scenario.view;
          partyController.applySandbox(scenario);
          if (scenario.draft) draft = { ...draft, ...scenario.draft };
          sandboxMatches = Array.isArray(scenario.matchHistory) ? structuredClone(scenario.matchHistory) : null;
          store.setGame(scenario.game || null);
          store.setCommittedGame(scenario.game || null);
          winterCanvas.setWorldPos(targetWorldForView(view), 0);
          render(true);
        }
      };
    }

    render(true);
    requestPersistentStorage();
    initPwa(() => {
      for (const panel of root.querySelectorAll('#install-panel, #unify-install-panel')) {
        if (!document.querySelector('#install-dialog')?.open) {
          panel.innerHTML = renderInstallHint();
        }
      }
    });
  } catch (error) {
    console.error(error);
    recordDiagnostic('init-error', { code: error?.code, message: error?.message, view, phase: store.getGame()?.phase });
    root.innerHTML = '<header class="topbar"><a class="brand" href="#home" aria-label="Alias"><span>Alias</span></a></header><div class="panel"><h1>Не удалось открыть память игры</h1><p>Проверьте, что браузер разрешает хранить данные сайта, и перезагрузите страницу.</p></div>';
  }
}

init();
