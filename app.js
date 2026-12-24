import { finishStartup } from './startup.js?v=90';
import { DANETKI_CARDS } from './src/data/danetki-cards.js?v=86';
import { createDanetki,DANETKI_KEY } from './src/services/danetki.js?v=86';
import { renderDanetkiView } from './src/ui/danetki-view.js?v=90';
import { FEATURE_PAGES, askBeforeLeave } from './src/ui/settings-features.js?v=86';
import { readHistoryFile } from './history.js?v=82';
import { createAliasFamilyGuard } from './src/services/family-policy.js?v=82';
import { PACKS, WORDS } from './words.js?v=82';
import {
  getSeen, saveGameAndReserveWord, getGameRecord, saveGame as storeGame,
  getSession, saveSession,
  importSeen, markSeenBatch, clearSeenFamilies,
  requestPersistentStorage, subscribeExternalRevision,
  removeGame, withDeckWrite, getMatchHistory, saveMatchHistoryEntry,
  clearAllDatabaseData
} from './storage.js?v=82';
import { renderInstallHint, handleInstallAction, initPwa } from './pwa.js?v=87';
import {
  togglePreference, resetLivePreferences, unlockAudio, playSound, playSceneSound, isSoundEnabled,
  setAmbientEnabled, setAudioVolumes, syncAudioVisibility
} from './preferences.js?v=90';
import { teamColor, selectedCategories, isAliasWord } from './game-rules.js?v=82';
import {
  pauseGame, readCheckpoint, restoreGame, gameIdentity
} from './session.js?v=82';
import { createNavigation } from './navigation.js?v=86';
import { canReview, reviewWords } from './review.js?v=82';
import { playStyle } from './play-modes.js?v=82';
import {
  createInitialDraft, settingsSnapshot, starterKey, clampInt, isGameResumable, isGameFinished
} from './src/engine/game-state.js?v=82';
import { restoreDraft } from './src/services/restore-draft.js?v=82';
import {
  timerLeft, beginCountdownState, tickCountdownState, prepareTurnState,
  prepareSuddenWordState, attachWordState, guessedTurnFamilies, applyAnswerState,
  applyTimeoutState, finishTurnState, applyStopDepletedState, migrateGameOnLoad
} from './src/engine/turn-engine.js?v=82';
import { summarizeCompletedMatch } from './src/engine/match-stats.js?v=82';
import { createWordPool } from './src/services/word-pool.js?v=82';
import { isOfflineStorageKey, isFamilyStorageKey, createAppSettings } from './src/services/app-settings.js?v=86';
import { CONTENT_RESET_KEY, createContentProvider } from './src/services/content-provider.js?v=82';
import { createEntitlementService } from './src/services/entitlements.js?v=87';
import { createWakeLockManager } from './src/services/wake-lock.js?v=82';
import { bindNativeBackButton } from './src/services/native-bridge.js?v=82';
import { createPartyGamesController, COMPANY_PLAYERS_STORAGE_KEY } from './src/controllers/party-games-controller.js?v=90';
import { handleSystemAction } from './src/controllers/app-system-actions.js?v=83';
import { handleAliasAction } from './src/controllers/alias-game-actions.js?v=90';
import { findGameByOpenAction, resolveWorldPosForView } from './src/games/registry.js?v=86';
import { createActionRunner } from './src/services/action-queue.js?v=82';
import { installGlobalDiagnostics, recordDiagnostic } from './src/services/diagnostics.js?v=82';
import { createGameStore } from './src/services/game-store.js?v=82';
import {
  handleSetupInput, handleSetupChange,
  applyCompanyToAliasDraft, hasOnlyGenericAliasPlayers
} from './src/controllers/setup-actions.js?v=90';
import { esc, renderDefinitionDialogShell, renderInfoDialogShell } from './src/ui/dom.js?v=90';
import { renderHomeView } from './src/ui/home-view.js?v=90';
import { renderStatsView } from './src/ui/stats-view.js?v=90';
import { renderWordsView } from './src/ui/words-view.js?v=90';
import { renderSetupView, setupSummaryDetails } from './src/ui/setup-view.js?v=90';
import {
  renderGameView, renderStaleView, updateTimerDom,
  getRenderSignature, patchPlayingDom, currentStreak,
  COUNTDOWN_RING_CIRCUMFERENCE, countdownCue
} from './src/ui/game-view.js?v=90';
import {
  SETTINGS_TITLES, renderUnifyHubView, renderTodSetupView, renderTodPlayView,
  renderNeverSetupView, renderNeverPlayView
} from './src/ui/unify-view.js?v=90';
import { getScreenScrollKey, captureUiViewport, restoreUiViewport } from './src/ui/scroll-preserve.js?v=90';
import { openDefinitionDialog } from './src/ui/dialogs.js?v=90';
import { createWinterCanvas } from './src/ui/ambient-canvas.js?v=90';
import {
  triggerHaptic, animateScreenEnter,
  animateWordFlyOut, spawnScorePopup, bind3dTilt, animateScoreBars
} from './src/ui/motion.js?v=83';
import { bindWordDeckSwipe } from './src/ui/deck-controller.js?v=83';

import { chooseHubScene } from './src/services/hub-scenery.js?v=87';
import { createHubBackdrop } from './src/ui/hub-backdrop.js?v=90';

const ALIAS_WORD_COUNT = WORDS.filter(isAliasWord).length;
const root = document.querySelector('#app');
const toastNode = document.querySelector('#toast');
const wordPool = createWordPool(WORDS);
const winterCanvas = createWinterCanvas(
  document.querySelector('#winter-canvas'),
  document.querySelector('#fx-canvas')
);

const showHubBackdrop = createHubBackdrop(document.querySelector('#hub-backdrop'), chooseHubScene);
// Artwork is independent of IndexedDB; decode it in parallel with state restoration.
const initialHubArtwork = showHubBackdrop.prepare();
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

const isAliasFamilyHeld = createAliasFamilyGuard(WORDS);
const appSettings = createAppSettings({ storage: window.localStorage });
const entitlements = createEntitlementService({ storage: window.localStorage });
const wakeLock = createWakeLockManager();

let danetki = createDanetki({cards:DANETKI_CARDS,storage:window.localStorage});
let worldTransitioning = false;
let updateLock = false;
let resetDataConfirm = false;
let deferredPassivePaint = false;
const PARTY_ROSTER_VIEWS = new Set(['unify','tod-setup','tod-play','never-setup','never-play','danetki']);

const UNIFY_API_ENDPOINT = 'https://unify-content-api.andreyzabrodin1440p.workers.dev';

const contentProvider = createContentProvider({
  storage: window.localStorage,
  endpoint: UNIFY_API_ENDPOINT,
  isOfflineOnly: appSettings.readOfflineOnly,
  onStatusChange: () => {
    if (['unify', 'tod-setup', 'never-setup', 'home', 'setup', 'words'].includes(view)) {
      passivePaint();
    }
  }
});

const partyController = createPartyGamesController({
  storage: window.localStorage,
  isSandbox: () => store.isSandbox(),
  editDeck: async work => {
    const storage = window.localStorage, stamp = storage.getItem(CONTENT_RESET_KEY);
    if (stamp?.startsWith('pending:')) throw Object.assign(Error(), {code:'DECK_CONTEXT_CHANGED'});
    const before = appSettings.get().hideAdult;
    return withDeckWrite(() => {
      appSettings.syncFamilyFromStorage();
      if (storage.getItem(CONTENT_RESET_KEY) !== stamp || appSettings.get().hideAdult !== before) {
        throw Object.assign(Error(), {code:'DECK_CONTEXT_CHANGED'});
      }
      return work();
    });
  },
  getHideAdult: () => appSettings.get().hideAdult,
  contentProvider,
  getView: () => view,
  setView: next => { view = next; },
  getRoot: () => root,
  render: (force, opts) => render(force, opts),
  showToast: msg => showToast(msg),
  winterCanvas,
  playSound,
  triggerHaptic,
  onCompanyChanged: names => {
    if (names.length) {
      applyCompanyToAliasDraft(draft, names);
      store.persistUi();
    }
  },
  onOnboardingComplete: targetView => {
    if (targetView === 'home') {
      const names = partyController.getRenderState().unifyPlayers;
      if (names.length && hasOnlyGenericAliasPlayers(draft)) {
        applyCompanyToAliasDraft(draft, names);
      }
    }
    transitionWorldTo(targetView, { durationMs: 1350 });
  }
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
  return resolveWorldPosForView(nextView);
}

function syncSystemRuntime() {
  const s = appSettings.get();
  document.documentElement.dataset.largeCards = String(s.largeCards);
  document.documentElement.dataset.calmMotion = String(s.calmMotion);
  const curGame = store.getGame();
  const activeAlias = view === 'game' && ['countdown', 'playing', 'lastWord', 'suddenWord'].includes(curGame?.phase);
  const activeParty = view === 'tod-play' || view === 'never-play' || (view === 'danetki' && danetki.get().phase === 'playing');
  wakeLock.setEnabled(s.keepAwake);
  wakeLock.setActive(activeAlias || activeParty);
  setAudioVolumes(s);
  setAmbientEnabled(s.ambientEnabled);
}

// Restore the original long world-camera movement. A photograph of the
// approved hub artwork blends only at the two endpoints; the intervening
// frames are rendered by the game world's actual moving scenery.
let pendingScene = null;
const CAMERA_TRAVEL_MS = 1840;
const CAMERA_FADE_MS = 200;
const CAMERA_REVEAL_MS = 230;
function sceneWorld(v) {
  if(v==='unify')return 'hub';
  if(v==='danetki')return 'danetki';
  if(v.startsWith('tod'))return 'tod';
  if(v.startsWith('never'))return 'never';
  return 'alias';
}
function copyHubArtwork() {
  const layer=document.querySelector('#hub-backdrop');
  const copy=document.createElement('div');
  copy.className='scene-journey';
  copy.setAttribute('aria-hidden','true');
  copy.style.background=getComputedStyle(layer).background;
  for(const child of layer.querySelectorAll('img:not([hidden]),canvas:not([hidden])')){
    let detail;
    if(child.tagName==='CANVAS'){
      detail=document.createElement('canvas');
      detail.width=child.width;detail.height=child.height;
      detail.getContext('2d').drawImage(child,0,0);
    }else detail=child.cloneNode(false);
    detail.removeAttribute('id');
    detail.style.objectFit=getComputedStyle(child).objectFit;
    detail.style.objectPosition=getComputedStyle(child).objectPosition;
    copy.append(detail);
  }
  document.body.append(copy);
  return copy;
}
function copyOfficeArtwork(){
  const office=root.querySelector('.dan-shell'),studio=office?.querySelector('.dan-painting');
  const copy=document.createElement('div');copy.className='scene-journey';
  copy.setAttribute('aria-hidden','true');
  if(office)copy.style.background=getComputedStyle(office).background;
  if(studio){
    const detail=studio.cloneNode(true),rect=studio.getBoundingClientRect();
    detail.style.cssText='position:absolute;max-height:none;max-width:none;transform:none;width:'+rect.width+'px;height:'+rect.height+'px;left:'+rect.left+'px;top:'+rect.top+'px;';
    copy.append(detail);
  }
  document.body.append(copy);return copy;
}
function settleSceneChange(change){
  if(pendingScene!==change)return;
  clearTimeout(change.timer);clearTimeout(change.endpointTimer);
  change.journey?.remove();
  document.body.classList.remove('scene-switching','scene-preparing','scene-camera-moving','scene-camera-reveal','scene-camera-office');
  delete document.body.dataset.sceneDirection;delete document.body.dataset.sceneRoute;
  winterCanvas.setCinematicKind(null);
  root.inert=false;
  root.classList.remove('is-world-transitioning');
  root.querySelector('.is-transitioning')?.classList.remove('is-transitioning');
  worldTransitioning=false;
  pendingScene=null;
}
function applySceneChange(change){
  if(pendingScene!==change||change.applied)return;
  change.applied=true;
  commitScene(change.nextView,change.targetPos,change.beforeArrive);
}
function finishSceneImmediately(){
  const change=pendingScene;if(!change)return;
  try{applySceneChange(change)}finally{settleSceneChange(change)}
}
function commitScene(nextView,targetPos,beforeArrive){
  if(nextView==='danetki'&&view!=='danetki')danetki.open();
  if(view==='danetki'&&nextView!=='danetki')danetki.close();
  if(typeof beforeArrive==='function')beforeArrive();
  view=nextView;
  winterCanvas.setWorldPos(targetPos,0);
  render(true);
}
function transitionWorldTo(nextView,{durationMs=1350,beforeArrive=null}={}){
  if(worldTransitioning||document.documentElement.dataset.startup!=='ready')return;
  partyController.stopWheelSpin();partyController.stopTodActionTimer();
  const targetPos=targetWorldForView(nextView),curPos=winterCanvas.getWorldPos();
  const cx=typeof curPos==='object'?curPos.x:curPos,cy=typeof curPos==='object'?curPos.y:0;
  const changingWorld=Math.hypot(cx-targetPos.x,cy-targetPos.y)>=.05||(nextView!==view&&(nextView==='danetki'||view==='danetki'));
  const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||appSettings.get().calmMotion||document.hidden;
  if(!durationMs||!changingWorld||reduceMotion){commitScene(nextView,targetPos,beforeArrive);return}
  const source=sceneWorld(view),target=sceneWorld(nextView),kind=target==='hub'?source:target;
  const change={nextView,targetPos,beforeArrive,journey:null,timer:null,endpointTimer:null,applied:false,completed:false};
  pendingScene=change;worldTransitioning=true;root.inert=true;root.classList.add('is-world-transitioning');
  document.body.dataset.sceneDirection=target==='hub'?'return':'enter';
  document.body.dataset.sceneRoute=kind;
  document.body.classList.add('scene-switching','scene-preparing');
  const complete=()=>{
    if(pendingScene!==change||change.completed)return;
    change.completed=true;clearTimeout(change.timer);clearTimeout(change.endpointTimer);
    applySceneChange(change);
    winterCanvas.settleStartupScene();
    winterCanvas.setCinematicKind(null);
    document.body.classList.remove('scene-camera-moving','scene-camera-office','scene-preparing');
    document.body.classList.add('scene-camera-reveal');
    change.journey?.remove();
    change.timer=setTimeout(()=>settleSceneChange(change),CAMERA_REVEAL_MS);
  };
  change.timer=setTimeout(()=>{
    if(pendingScene!==change)return;
    try{
      if(source==='hub')change.journey=copyHubArtwork();
      document.body.classList.replace('scene-preparing','scene-camera-moving');
      if(kind==='danetki'){
        // Danetki's office is painted in DOM. Fly through the same artwork,
        // starting near the evidence board and settling on the real office.
        document.body.classList.add('scene-camera-office');
        if(target==='danetki'){
          applySceneChange(change);
          change.journey?.classList.add('journey-away');
        }else{
          change.endpointTimer=setTimeout(()=>{
            if(pendingScene!==change)return;
            change.journey=copyOfficeArtwork();
            applySceneChange(change);
            change.journey.classList.add('journey-office-away');
          },CAMERA_TRAVEL_MS-500);
        }
        change.timer=setTimeout(complete,CAMERA_TRAVEL_MS);
        return;
      }
      // Original v86 scene interpolation, but the alias and lake routes
      // now draw their final high-detail geometry at every camera position.
      winterCanvas.setCinematicKind(kind);
      if(target==='tod'||target==='never')partyController.syncScene(nextView);
      if(source==='hub'){
        showHubBackdrop(false);
        winterCanvas.setStaticBackdrop(false);
        if(kind==='tod')winterCanvas.setWorldPos({x:.14,y:0},0);
        change.journey?.classList.add('journey-away');
      }
      if(target==='hub'){
        change.endpointTimer=setTimeout(()=>{
          if(pendingScene!==change)return;
          change.journey=copyHubArtwork();
          change.journey.classList.add('journey-home');
        },CAMERA_TRAVEL_MS-500);
      }
      winterCanvas.setWorldPos(targetPos,CAMERA_TRAVEL_MS,complete);
      // A stalled frame scheduler must not leave the UI inert indefinitely.
      change.timer=setTimeout(complete,CAMERA_TRAVEL_MS+350);
    }catch(error){settleSceneChange(change);throw error}
  },CAMERA_FADE_MS);
}

window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', event => {
  if (event.matches) finishSceneImmediately();
});

const store = createGameStore({
  storeGame,
  saveGameAndReserveWord,
  saveSession,
  getSession,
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

// Navigation state belongs to this dialog only; never save the last section
// as a user preference. Capture it only across a repaint of the open modal.
function setSettingsPage(dlg, page, returning = '') {
  if (!dlg || !Object.hasOwn(SETTINGS_TITLES,page)) return;
  dlg.dataset.page = page;
  for (const pane of dlg.querySelectorAll('[data-settings-panel]')) pane.hidden = pane.dataset.settingsPanel !== page;
  dlg.querySelector('.settings-back').hidden = page === 'home';
  dlg.querySelector('.settings-mark').hidden = page !== 'home';
  const title = dlg.querySelector('#unify-settings-title');
  title.textContent = SETTINGS_TITLES[page];
  const trail=dlg.querySelector('.settings-trail');
  trail.hidden=!FEATURE_PAGES[page];
  trail.textContent=FEATURE_PAGES[page]?'Настройки / '+SETTINGS_TITLES[FEATURE_PAGES[page].parent]:'';
  dlg.querySelector('.settings-back').setAttribute('aria-label',FEATURE_PAGES[page]?'Назад к настройкам раздела':'Назад к разделам');
  dlg.querySelector('.settings-scroll').scrollTop = 0;
  (returning && dlg.querySelector(`[data-section="${returning}"]`) || title).focus({preventScroll:true});
}
window.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change',()=>{
  if(root.querySelector('#unify-settings-dialog[open]'))render(true);
});
function captureSettingsDialog() {
  const d = root.querySelector('#unify-settings-dialog[open]');
  if (!d) return null;
  const n = document.activeElement;
  const focus = d.contains(n) ? (n.dataset.setting ? `[data-setting="${n.dataset.setting}"]` :
    n.dataset.volume ? `[data-volume="${n.dataset.volume}"]` : n.dataset.section ? `[data-section="${n.dataset.section}"]` :
    n.dataset.action ? `[data-action="${n.dataset.action}"]` : n.matches('summary') ? 'summary' : '') : '';
  return {page:d.dataset.page,top:d.querySelector('.settings-scroll').scrollTop,plus:d.querySelector('.unify-plus-box')?.open,focus};
}
function restoreSettingsDialog(snapshot) {
  const d = root.querySelector('#unify-settings-dialog');
  if (!d || d.open || !snapshot) return;
  d.showModal();
  setSettingsPage(d,snapshot.page);
  if (snapshot.plus && d.querySelector('.unify-plus-box')) d.querySelector('.unify-plus-box').open = true;
  const target = snapshot.focus && d.querySelector(snapshot.focus);
  if (target && !target.closest('[hidden]')) target.focus({preventScroll:true});
  d.querySelector('.settings-scroll').scrollTop = snapshot.top;
}
// A fresh visit to rules always begins at the short overview. Leave gameplay,
// settings and the native back/return-focus path untouched.
root.addEventListener('close', event => {
  const d = event.target;
  if (!d.matches?.('#info-dialog, #tod-info-dialog, #never-info-dialog')) return;
  for (const section of d.querySelectorAll('details[open]')) section.open = false;
  d.scrollTop = 0;
}, true);
function closeOverlay({ entire = false } = {}) {
  const dialog = [...root.querySelectorAll('dialog[open]')].at(-1);
  if (!dialog) return false;
  const id = dialog.id;
  if (id === 'dan-dialog') {
    const prior=danetki.get().overlay;
    danetki.close();dialog.close();render(true);
    root.querySelector('[data-action="'+({rules:'dan-rules',skip:'dan-skip'}[prior]||'dan-host')+'"]')?.focus({preventScroll:true});
    return true;
  }
  if (id === 'unify-settings-dialog') {
    if (!entire && dialog.dataset.page !== 'home') {
      const previous = dialog.dataset.page;
      if (resetDataConfirm) {
        resetDataConfirm = false;
        render(true);
      }
      setSettingsPage(root.querySelector('#unify-settings-dialog'),FEATURE_PAGES[previous]?.parent || 'home',previous);
      return true;
    }
    resetDataConfirm = false;
  }
  dialog.close();
  if (['company-dialog', 'tod-custom-dialog', 'never-custom-dialog', 'unify-info-dialog', 'unify-settings-dialog', 'tod-info-dialog', 'never-info-dialog'].includes(id) && ['unify', 'tod-setup', 'tod-play', 'never-setup', 'never-play', 'danetki'].includes(view)) {
    render(true);
    if (id === 'company-dialog') root.querySelector('[data-action="open-company"]')?.focus({preventScroll:true});
    if (id === 'unify-settings-dialog') root.querySelector('[data-action="open-unify-settings"]')?.focus({preventScroll:true});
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

  if (view === 'setup') {
    // The IME may resize only the visual viewport on Android/WebView. Never
    // leave the setup action rail underneath it; reveal the currently edited row.
    const vv = window.visualViewport;
    let revealFrame = 0;
    const revealEditedField = () => {
      const field = document.activeElement;
      const scroller = field?.closest('.wizard-scroll');
      if (scroller) {
        const a = field.getBoundingClientRect(), b = scroller.getBoundingClientRect();
        if (a.bottom > b.bottom - 4) scroller.scrollTop += a.bottom - b.bottom + 4;
        else if (a.top < b.top + 4) scroller.scrollTop -= b.top - a.top + 4;
      }
    };
    const updateSetupViewport = () => {
      const height = vv && Math.abs((vv.scale || 1) - 1) < .02 ? Math.min(window.innerHeight, vv.height) : window.innerHeight;
      root.style.setProperty('height', `${Math.floor(height)}px`);
      root.classList.toggle('setup-very-short', height < 300);
      cancelAnimationFrame(revealFrame);
      // Resize notifications can precede the WebView's final layout. Read the
      // focused row and its scroller in the next frame, after flex sizing.
      revealFrame = requestAnimationFrame(() => { revealEditedField(); revealFrame = requestAnimationFrame(revealEditedField); });
    };
    updateSetupViewport();
    window.addEventListener('resize', updateSetupViewport);
    vv?.addEventListener('resize', updateSetupViewport);
    cleanupInteractive.push(() => {
      cancelAnimationFrame(revealFrame);
      window.removeEventListener('resize', updateSetupViewport);
      vv?.removeEventListener('resize', updateSetupViewport);
      root.style.removeProperty('height');
      root.classList.remove('setup-very-short');
    });
  }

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

// A hidden adult Alias screen cannot become a stale first frame on return.
function concealBackgroundAlias() {
  if (view !== 'game' || !isAliasFamilyHeld(store.getGame(), true)) return false;
  if (root.childNodes.length) {
    clearInteractiveBindings();
    root.replaceChildren();
    lastRenderSignature = '';
  }
  return true;
}

function render(forceFull = false, { revealSelector = null, persistSession = true } = {}) {
  const game = store.getGame();
  const staleWindow = store.isStale();
  const sandboxMode = store.isSandbox();

  appSettings.syncFamilyFromStorage();
  appSettings.readOfflineOnly();
  const settings = { ...appSettings.get(), offlineOnlyLocal: !appSettings.offlineWriteConfirmed() };
  const familyHeld = isAliasFamilyHeld(game, settings.hideAdult);
  // Network/storage refreshes must not repaint the outgoing view while
  // its landscape camera is moving. The single destination commit consumes
  // their updated state. Safety/privacy changes still take effect immediately.
  if(worldTransitioning && pendingScene && !pendingScene.applied){
    if(staleWindow || (view==='game' && familyHeld)){
      if(view==='game' && familyHeld) pauseGame(game);
      finishSceneImmediately();
    }else deferredPassivePaint=true;
    return;
  }
  // Check before every paint, including the fast DOM patch, history and tab sync.
  if (view === 'game' && familyHeld) {
    pauseGame(game);
    view = 'home';
  }
  if (document.hidden && concealBackgroundAlias()) return;
  syncAtmosphere();
  if (settings.hideAdult) sanitizeAliasDraftFamily(draft);
  const party = partyController.getRenderState();
  const {
    tod, never, todStats, neverStats, customCards, neverCustomCards,
    unifyPlayers, companyPlayers, companyOnboarding, todTotalCards: todCardsTotal, neverTotalCards: neverCardsTotal
  } = party;
  const soundEnabled = isSoundEnabled();
  const isOnline = contentProvider.isOnline();
  const aliasHubCount = settings.hideAdult ? wordPool.getBreakdown(PACKS).totalPlayable : ALIAS_WORD_COUNT;
  const plusCatalog = entitlements.getCatalog();
  const companySig = JSON.stringify(companyPlayers);

  const signature = view === 'unify'
    ? `unify:${todStats.customTotal || 0}:${neverStats.customTotal || 0}:${companySig}:${companyOnboarding ? 1 : 0}:${soundEnabled ? 1 : 0}:${isOnline ? 1 : 0}:${settings.hideAdult ? 1 : 0}:${settings.offlineOnly ? 1 : 0}:${settings.offlineOnlyLocal ? 1 : 0}:${settings.keepAwake ? 1 : 0}:${settings.hapticsEnabled ? 1 : 0}:${settings.ambientEnabled ? 1 : 0}:${resetDataConfirm ? 1 : 0}:${worldTransitioning ? 1 : 0}`
    : view === 'tod-setup'
      ? `tod-setup:${tod.heat}:${tod.turnMode}:${tod.customDraftKind}:${customCards.length}:${tod.importOpen ? 1 : 0}:${tod.shareCode ? 1 : 0}:${todStats[tod.heat]?.fresh}:${companySig}:${soundEnabled ? 1 : 0}:${isOnline ? 1 : 0}:${settings.hideAdult ? 1 : 0}:${worldTransitioning ? 1 : 0}`
      : view === 'tod-play'
        ? `tod-play:${tod.heat}:${tod.turnMode}:${tod.chosenIdx}:${tod.lap}:${tod.turnCount}:${tod.spinning ? 1 : 0}:${tod.revealing ? 1 : 0}:${tod.wheelLanded ? 1 : 0}:${tod.promptKind}:${tod.promptId}:${companySig}:${soundEnabled ? 1 : 0}:${worldTransitioning ? 1 : 0}`
        : view === 'never-setup'
          ? `never-setup:${never.vibe}:${neverCustomCards.length}:${never.importOpen ? 1 : 0}:${never.shareCode ? 1 : 0}:${neverStats[never.vibe]?.fresh}:${companySig}:${soundEnabled ? 1 : 0}:${isOnline ? 1 : 0}:${settings.hideAdult ? 1 : 0}:${worldTransitioning ? 1 : 0}`
          : view === 'never-play'
            ? `never-play:${never.cardId}:${never.handsCount}:${never.victimId}:${never.turnCount}:${companySig}:${soundEnabled ? 1 : 0}:${worldTransitioning ? 1 : 0}`
            : view === 'words'
              ? `words:${wordsFilter}:${settings.hideAdult ? 1 : 0}:${isOnline ? 1 : 0}`
              : `${getRenderSignature(view, game, staleWindow, draft.setupStep)}:${isOnline ? 1 : 0}`;
  if (!forceFull && view === 'game' && !staleWindow && game?.phase === 'playing' && signature === lastRenderSignature) {
    if (patchPlayingDom(root, game)) {
      if (persistSession) store.persistUi();
      return;
    }
  }

  const settingsSnapshot = captureSettingsDialog();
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
          companyPlayers,
          onboarding: companyOnboarding,
          soundEnabled,
          isOnline,
          settings,
          plusCatalog,
          resetDataConfirm,
          installHtml: renderInstallHint(),
          transitioning: worldTransitioning
        })
      : view === 'danetki'
        ? renderDanetkiView({round:danetki.get(),companyPlayers,soundEnabled,transitioning:worldTransitioning})
      : view === 'tod-setup'
        ? renderTodSetupView({ tod, todStats, customCards, companyPlayers, soundEnabled, isOnline, hideAdult: settings.hideAdult, transitioning: worldTransitioning })
        : view === 'tod-play'
          ? renderTodPlayView({ tod, companyPlayers, soundEnabled, transitioning: worldTransitioning })
          : view === 'never-setup'
            ? renderNeverSetupView({ never, neverStats, customCards: neverCustomCards, companyPlayers, soundEnabled, isOnline, hideAdult: settings.hideAdult, transitioning: worldTransitioning })
            : view === 'never-play'
              ? renderNeverPlayView({ never, companyPlayers, soundEnabled, transitioning: worldTransitioning })
              : view === 'home'
                ? renderHomeView({ game, familyHeld, matchHistory: activeHistory, freshWords: freshHomeWords, isOnline })
                : view === 'stats'
                  ? renderStatsView({ matchHistory: activeHistory })
                  : view === 'words'
                    ? renderWordsView({ wordPool, wordsFilter, hideAdult: settings.hideAdult, isOnline })
                    : view === 'setup'
                      ? renderSetupView({ draft, wordPool, totalWords: ALIAS_WORD_COUNT, unifyPlayers, companyPlayers, hideAdult: settings.hideAdult, isOnline })
                      : game
                        ? renderGameView({ game, wordPool })
                        : renderUnifyHubView({
                            aliasWordsCount: aliasHubCount,
                            todCardsTotal,
                            neverCardsTotal,
                            companyPlayers,
                            onboarding: companyOnboarding,
                            soundEnabled,
                            isOnline,
                            settings,
                            plusCatalog,
                            resetDataConfirm,
                            transitioning: worldTransitioning
                          });

  const isUnifyWorldView = ['unify', 'tod-setup', 'tod-play', 'never-setup', 'never-play', 'danetki'].includes(view);
  deferredPassivePaint = false;
  const showArt = view === 'unify' && !staleWindow;
  showHubBackdrop(showArt);
  winterCanvas.setStaticBackdrop(showArt);
  root.innerHTML = isUnifyWorldView
    ? page
    : page + renderDefinitionDialogShell() + renderInfoDialogShell(renderInstallHint(), ALIAS_WORD_COUNT);
  lastRenderSignature = signature;
  lastScreenScrollKey = screenKey;

  bindActiveInteractiveElements();
  restoreUiViewport(root, viewportSnapshot, { sameScreen, revealSelector });

  if (signatureChanged && !['home', 'unify', 'tod-setup', 'tod-play', 'never-setup', 'never-play', 'danetki'].includes(view)) {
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
  restoreSettingsDialog(settingsSnapshot);
  const danShell=root.querySelector('.danetki-shell');
  if(danShell)danShell.dataset.caseStamp=danetki.stamp();
  const mysteryDialog = root.querySelector('#dan-dialog');
  if (view==='danetki' && danetki.get().overlay && mysteryDialog && !mysteryDialog.open) {
    mysteryDialog.showModal();
    const target = danetki.get().overlay==='rules' ? '#dan-dialog-title' : '[data-action="dan-close"]';
    mysteryDialog.querySelector(target)?.focus({preventScroll:true});
    // Native dialog.showModal() can scroll a long rules sheet down to its button.
    mysteryDialog.scrollTop=0;
  }
  syncTimerAndUrgency();
  navigation?.sync(view, draft.setupStep);
  if (persistSession) store.persistUi();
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

const aliasActionState = {
  getView: () => view,
  setView: next => { view = next; },
  getDraft: () => draft,
  setDraft: next => { draft = next; },
  getColorTeamIndex: () => colorTeamIndex,
  setColorTeamIndex: next => { colorTeamIndex = next; },
  getStartingConfirmed: () => startingConfirmed,
  setStartingConfirmed: next => { startingConfirmed = next; },
  getPendingHistory: () => pendingHistory,
  setPendingHistory: next => { pendingHistory = next; },
  getPendingWordReset: () => pendingWordReset,
  setPendingWordReset: next => { pendingWordReset = next; },
  getWordsFilter: () => wordsFilter,
  setWordsFilter: next => { wordsFilter = next; },
  getMatchHistory: () => matchHistory,
  setMatchHistory: next => { matchHistory = next; },
  getSandboxMatches: () => sandboxMatches,
  setSandboxMatches: next => { sandboxMatches = next; }
};

function guardUnfinished(target,leave) {
  if(view!=='tod-play' || target==='tod-play' || !appSettings.get().guardExit) return false;
  const {tod}=partyController.getRenderState();
  if(!['truth','dare','fant'].includes(tod.promptKind)) return false;
  return askBeforeLeave(root,leave,tod.timerRunning);
}

async function handleAction(action, button, confirmedLeave=false) {
  if(document.documentElement.dataset.startup!=='ready')return;
  if(!confirmedLeave && ['tod-back-setup','back-unify'].includes(action) &&
    guardUnfinished(action,()=>handleAction(action,button,true))) return;
  const settingsDialog = button?.closest?.('#unify-settings-dialog[open]');
  if (settingsDialog && action === 'settings-section') {
    setSettingsPage(settingsDialog,button.dataset.section);
    return;
  }
  if (settingsDialog && action === 'settings-signal') {
    const s=appSettings.get(),status=settingsDialog.querySelector('.signal-status');
    if(!isSoundEnabled()) status.textContent='Звук выключен.';
    else if(!s.masterVolume || !s.effectsVolume) status.textContent='Громкость на нуле.';
    else {
      status.textContent='';button.disabled=true;
      try {status.textContent=await playSound('time')?'Сигнал таймера проигран.':'Звук сейчас недоступен.';}
      catch {status.textContent='Звук сейчас недоступен.';}
      finally {button.disabled=false;}
    }
    return;
  }
  if (settingsDialog && action === 'settings-back') { closeOverlay(); return; }
  if (settingsDialog && action === 'close-dialog') { closeOverlay({entire:true}); return; }
  if (appSettings.syncFamilyFromStorage() && !(action === 'toggle-app-setting' && button.dataset.setting === 'hideAdult')) {
    // A click from the old UI must not advance, reveal, or administer its adult content.
    render(true); return;
  }
  const game = store.getGame();
  const sandboxMode = store.isSandbox();

  if (action === 'resume-game' && isAliasFamilyHeld(game, appSettings.get().hideAdult)) {
    view = 'home';
    render(true);
    root.querySelector('#family-held-note')?.focus();
    return;
  }
  if(view==='danetki' && action.startsWith('dan-')) {
    if(action==='dan-close'){closeOverlay();return;}
    const shown=button.closest?.('.danetki-shell')?.dataset.caseStamp;
    function apply() {
      if(view!=='danetki')return;
      const changed=danetki.sync();
      if(changed || (shown && shown!==danetki.stamp())) {
        render(true);showToast('Дело изменилось в другом окне. Проверьте ситуацию.');
        return;
      }
      if(document.hidden && (action==='dan-host'||action==='dan-reveal'))return;
      danetki.act(action);render(true);
      if(danetki.get().conflict)showToast('Дело изменилось в другом окне. Проверьте ситуацию.');
    }
    // Serialize durably recorded outcomes and transitions on platforms that
    // support Web Locks. Other WebViews still compare the stored snapshot.
    if(navigator.locks?.request)await navigator.locks.request('unify-danetki-table-v1',apply);
    else apply();
    const nextFocus={'dan-start':'dan-host','dan-solved':'dan-next','dan-confirm-skip':'dan-next','dan-next':danetki.get().phase==='exhausted'?'dan-restart':'dan-host','dan-restart':'dan-host'}[action];
    if(nextFocus)root.querySelector('[data-action="'+nextFocus+'"]')?.focus({preventScroll:true});
    return;
  }
  const gameEntry = findGameByOpenAction(action);
  if (gameEntry) {
    if (!worldTransitioning) {
      if (gameEntry.id!=='danetki' && partyController.promptCompanyBeforeGame(gameEntry.entryView)) return;
      if (gameEntry.id === 'alias') {
        const names = partyController.getRenderState().unifyPlayers;
        if (names.length && hasOnlyGenericAliasPlayers(draft)) {
          applyCompanyToAliasDraft(draft, names);
        }
      }
      transitionWorldTo(gameEntry.entryView, { durationMs: 1350 });
    }
    return;
  }
  if (action === 'back-unify') {
    if (!worldTransitioning) transitionWorldTo('unify', { durationMs: 1350 });
    return;
  }
  if (await handleSystemAction({
    action,
    button,
    root,
    sandboxMode,
    appSettings,
    contentProvider,
    partyController,
    wordPool,
    store,
    winterCanvas,
    playSound,
    triggerHaptic,
    isSoundEnabled,
    setAmbientEnabled,
    renderInstallHint,
    handleInstallAction,
    clearAllDatabaseData,
    sanitizeAliasDraftFamily: () => sanitizeAliasDraftFamily(draft),
    syncSystemRuntime,
    transitionToHub: () => winterCanvas.setWorldPos(targetWorldForView('unify'), 0),
    resetLocalUiState: () => {
      if (!sandboxMode) resetLivePreferences();
      danetki.reset();
      matchHistory = [];
      sandboxMatches = sandboxMode ? [] : null;
      draft = createInitialDraft();
      startingConfirmed = false;
      pendingHistory = null;
      pendingWordReset = null;
      wordsFilter = 'mixed';
    },
    setResetDataConfirm: next => { resetDataConfirm = next; },
    setView: next => { view = next; },
    showToast,
    render
  })) {
    return;
  }
  if (await partyController.handleAction({ action, button, root, draft })) {
    return;
  }
  if (store.isStale()) return;

  await handleAliasAction({
    action,
    button,
    game,
    sandboxMode,
    root,
    wordPool,
    store,
    partyController,
    winterCanvas,
    playSound,
    triggerHaptic,
    showToast,
    render,
    navigation,
    closeOverlay,
    showHome,
    goSetupStep,
    setupError,
    resolvedReviewWord,
    nextWord,
    performAnswer,
    reserveSuddenWord,
    flushTurnSeen,
    beginCountdown,
    recordFinishedMatch,
    finishTurn,
    state: aliasActionState
  });
}

const RAPID_QUEUED_ACTIONS = new Set(['toggle-round-word', 'set-round-last-word']);

// Exactly one physical scene activation, whether the artwork is covered by
// the app shell or extends into exposed body space (e.g. landscape Alias).
function handleSceneClick(event) {
  const target = event.target;
  if (!(target instanceof Element) || event.detail === 0 || !store.isReady() ||
      document.documentElement.dataset.startup !== 'ready' || worldTransitioning ||
      root.querySelector('dialog[open]') || ['unify', 'danetki'].includes(view) ||
      target.closest('button, a, input, select, dialog, summary, details, .sd-panel, .wood-sign, .unify-hub-panel, .tod-setup-panel, .tod-prompt-card, .tod-choice-spotlight, .unify-hero, .unify-mini-btn, .dan-shell, .dan-panel, .dan-card, .settings-shell')) return;
  const hit = winterCanvas.interactAt(event.clientX, event.clientY, showToast);
  if (!hit) return;
  playSceneSound(hit);
  triggerHaptic('tap');
}
document.addEventListener('click', event => {
  // Root clicks are already handled by its action dispatcher. Only uncovered,
  // real scene background targets may reach this separate delegation path.
  if (event.target === document.body || event.target === document.documentElement) handleSceneClick(event);
});

root.addEventListener('click', event => {
  if (worldTransitioning || document.documentElement.dataset.startup !== 'ready') { event.preventDefault(); return; }
  if (event.target.tagName === 'DIALOG' && ['company-dialog', 'tod-custom-dialog', 'never-custom-dialog', 'unify-info-dialog', 'unify-settings-dialog', 'tod-info-dialog', 'never-info-dialog', 'install-dialog','dan-dialog'].includes(event.target.id)) {
    if (event.target.id === 'install-dialog') {
      event.target.close();
    } else {
      if (event.target.id === 'company-dialog') partyController.cancelCompanyOnboarding();
      closeOverlay();
    }
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button) {
    handleSceneClick(event);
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
  if (!['settings-signal', 'start-turn', 'end-turn', 'last-word', 'celebrate-burst', 'celebrate-sign'].includes(action)) {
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

root.addEventListener('cancel', event => {
  if ((event.target.id === 'unify-settings-dialog' || event.target.id === 'dan-dialog')) {
    event.preventDefault();
    closeOverlay();
    return;
  }
  if (event.target?.id === 'company-dialog') {
    event.preventDefault();
    partyController.cancelCompanyOnboarding();
    closeOverlay();
  }
}, true);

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
  if (event.target.matches('input[data-volume]')) {
    const key = event.target.dataset.volume;
    const settings = appSettings.set(key, Number(event.target.value));
    setAudioVolumes(settings);
    const output = root.querySelector(`[data-volume-output="${key}"]`);
    if (output) output.textContent = `${settings[key]}%`;
    return;
  }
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
  if (updateLock) return; // the idle turn was explicitly verified; do not write again on reload
  const now = Date.now();
  const game = store.getGame();
  if (!actionRunner.isBusy()) {
    pauseGame(game, now);
    store.persistCheckpoint(false);
  }
  actionRunner.requestPause(now);
}

function concealDanetki() {
  if(view==='danetki' && ['host-check','answer'].includes(danetki.get().overlay)) {
    danetki.close();root.querySelector('#dan-dialog[open]')?.close();render(true);
  }
}
window.addEventListener('blur',concealDanetki);
window.addEventListener('pagehide',concealDanetki);
document.addEventListener('visibilitychange', () => {
  if(document.hidden) { finishSceneImmediately(); concealDanetki(); }
  wakeLock.handleVisibilityChange();
  syncAudioVisibility();
  if (document.hidden) {
    requestBackgroundPause();
    concealBackgroundAlias();
  } else if (store.isReady()) {
    const familyChanged = appSettings.syncFamilyFromStorage();
    contentProvider.syncSetting({ probe: false });
    if (familyChanged) render(true);
    else passivePaint();
  }
});
window.addEventListener('focus', () => {
  if (!store.isReady()) return;
  refreshSharedCompany();
  contentProvider.syncSetting({ probe: false });
  if (appSettings.syncFamilyFromStorage()) render(true);
});
window.addEventListener('pagehide', () => { finishSceneImmediately(); requestBackgroundPause(); concealBackgroundAlias(); });
// A storage/focus notification must not replace a modal with an empty copy:
// custom questions, deck codes, a pending reset and the caret live in its DOM.
function passivePaint() {
  if (!store.isReady()) return;
  const ownsInput = root.contains(document.activeElement) &&
    document.activeElement.matches('input:not([type=button]),textarea,select,[contenteditable=true]');
  if (root.querySelector('dialog[open]') || ownsInput) {
    deferredPassivePaint = true;
    return;
  }
  render(true, { persistSession: false });
}
root.addEventListener('close', () => {
  // Native Escape/Android may close a dialog without going via closeOverlay.
  // Leave the user-triggered action a chance to render or open the next modal.
  queueMicrotask(() => { if (deferredPassivePaint && !root.querySelector('dialog[open]')) passivePaint(); });
}, true);
function refreshSharedCompany() {
  const prior = partyController.getRenderState().companyPlayers;
  if (!partyController.syncCompanyFromStorage()) return;
  const dialogOpen = root.querySelector('#company-dialog')?.open;
  const ui = partyController.getRenderState();
  // Explicit Done in this window can import into Alias. A foreign keystroke
  // cannot replace an edited Alias setup (even if no input is focused).
  if (view !== 'setup' && ui.companyPlayers.length) {
    const probe = structuredClone(draft);
    const matchesPrevious = prior.length && applyCompanyToAliasDraft(probe, prior) &&
      JSON.stringify(probe.teams.map(t => t.players)) === JSON.stringify(draft.teams.map(t => t.players)) &&
      JSON.stringify(probe.participants.map(p => p.name)) === JSON.stringify(draft.participants.map(p => p.name));
    if (matchesPrevious || hasOnlyGenericAliasPlayers(draft)) applyCompanyToAliasDraft(draft, ui.companyPlayers);
  }
  if (!dialogOpen) {
    if (PARTY_ROSTER_VIEWS.has(view)) passivePaint();
    else if (view === 'setup') {
      // Only the shared-count button changes; the Alias lineup is its own draft.
      const label = root.querySelector('button[data-action="open-company"] span');
      if (label) label.textContent = 'Компания' + (ui.companyPlayers.length ? ` (${ui.companyPlayers.length})` : '');
    }
    return;
  }
  const focused = document.activeElement?.dataset?.companyId;
  const cursor = document.activeElement?.selectionStart;
  render(true, { persistSession: false });
  const dlg = root.querySelector('#company-dialog');
  dlg?.showModal?.();
  const input = Array.from(dlg?.querySelectorAll('input[data-company-id]') || []).find(n => n.dataset.companyId === focused);
  input?.focus({ preventScroll: true });
  if (input && cursor != null) input.setSelectionRange(cursor, cursor);
}
window.addEventListener('storage', event => {
  if ((event.key===DANETKI_KEY || event.key===null) && danetki.sync() && view==='danetki') render(true);
  if (event.storageArea !== window.localStorage || !store.isReady()) return;
  if (event.key === COMPANY_PLAYERS_STORAGE_KEY || event.key === null) refreshSharedCompany();
  if (isOfflineStorageKey(event.key) || event.key === CONTENT_RESET_KEY) {
    contentProvider.syncSetting({ probe: false });
  }
  if (isFamilyStorageKey(event.key) && appSettings.syncFamilyFromStorage()) render(true);
});
window.addEventListener('pageshow', event => {
  if (event.persisted && store.isReady()) {
    const familyChanged = appSettings.syncFamilyFromStorage();
    contentProvider.syncSetting({ probe: false });
    if (familyChanged) render(true);
    else passivePaint();
  }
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
    const recovery = restoreDraft(ui?.draft, {
      alternate: (ui === backup ? savedUi : backup)?.draft,
      game: savedGame,
      hasCategory: id => wordPool.getPool({ categories: [id] }).length > 0
    });
    draft = recovery.draft;
    prevSetupStep = draft.setupStep;
    if (recovery.issues.length) recordDiagnostic('draft-recovered', {
      code: 'INVALID_DRAFT_SHAPE', message: recovery.issues.join(','), view:'unify'
    });

    const candidateGame = backup?.game && (backup.game._rev || 0) === record.revision &&
      (!savedGame || gameIdentity(backup.game) === gameIdentity(savedGame)) &&
      backup.savedAt >= (savedGame?.updatedAt || 0)
      ? backup.game
      : savedGame;

    store.setCheckpointOnly(Boolean(candidateGame && !savedGame));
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

    // Always boot into the games hub unless an active Alias game session is paused in progress
    view = ui?.view === 'game' && nextGame && isGameResumable(nextGame) ? 'game' : 'unify';
    // Reloading our own in-game URL can restore its table; an ordinary launch stays at the hub.
    if(location.hash==='#danetki' && !store.isSandbox()){view='danetki';danetki.open();}

    winterCanvas.setWorldPos(targetWorldForView(view), 0);

    const migrated = migrateGameOnLoad(nextGame);
    nextGame = migrated.game;
    store.setGame(nextGame);
    store.setCommittedGame(nextGame);
    let needsSave = migrated.changed;

    if (nextGame && !isAliasFamilyHeld(nextGame, appSettings.get().hideAdult) && ['playing', 'suddenWord'].includes(nextGame.phase) && (!nextGame.word || nextGame.pendingWord)) {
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
      // A genuine browser history change supersedes an uncommitted scene.
      if (pendingScene) settleSceneChange(pendingScene);
      if (view === 'game' && next !== 'game') requestBackgroundPause();
      const targetView = next === 'game' && !store.getGame() ? 'setup' : next;
      if (targetView === 'setup' && Number.isInteger(step)) {
        draft.setupStep = clampInt(step, 0, 2);
        draft.setupFurthest = 2;
      }
      const dest = targetWorldForView(targetView);
      const src = targetWorldForView(view);
      if (dest.x !== src.x || dest.y !== src.y || targetView==='danetki' || view==='danetki') {
        transitionWorldTo(targetView);
      } else {
        partyController.stopWheelSpin();
        view = targetView;
        render(true);
      }
    }, closeOverlay, () => showToast('Вы на главном экране'), draft.setupStep, {
      interceptBack: guardUnfinished,
      isGestureBlocked: () => worldTransitioning || (view === 'game' && ['countdown', 'playing', 'lastWord', 'suddenWord'].includes(store.getGame()?.phase))
    });

    bindNativeBackButton({
      getView: () => view,
      isModalOpen: () => Boolean(root.querySelector('dialog[open]')),
      closeModal: () => closeOverlay(),
      handleBack: curView => {
        if (worldTransitioning) return;
        if (curView === 'tod-play') { handleAction('tod-back-setup', {}); return; }
        if (curView === 'never-play') { handleAction('never-back-setup', {}); return; }
        if (['tod-setup', 'never-setup', 'home','danetki'].includes(curView)) {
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
          if (pendingScene) settleSceneChange(pendingScene);
          worldTransitioning = false;
          root.classList.remove('is-world-transitioning');
          store.setSandbox(true);
          // The developer test lab must never read or write a real group's case.
          danetki=createDanetki({cards:DANETKI_CARDS});
          if(scenario.view==='danetki')danetki.open();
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

    partyController.flushLegacyMigration();
    contentProvider.startMonitoring();
    void contentProvider.checkConnectivity();
    render(true);
    winterCanvas.settleStartupScene();
    // Also prepare the hub during restored games: a fast return must not flash a gradient.
    await initialHubArtwork;
    void finishStartup();
    requestPersistentStorage();
    const safeToUpdate = () => {
      if (document.documentElement.dataset.startup !== 'ready' || !store.isReady() || store.isStale() || store.isSandbox() || worldTransitioning || document.hidden
          || actionRunner.isBusy() || root.querySelector('dialog[open]')) return false;
      if (!['unify','home','game','stats','words'].includes(view)) return false;
      const g=store.getGame();
      return !g || (g.phase==='playing' ? g.timer?.paused===true && !g.special && !g.pendingWord :
        !['countdown','suddenWord','lastWord'].includes(g.phase));
    };
    initPwa(() => {
      for (const panel of root.querySelectorAll('#install-panel, #unify-install-panel')) {
        if (!document.querySelector('#install-dialog')?.open) {
          panel.innerHTML = renderInstallHint();
        }
      }
    }, {
      safe: safeToUpdate,
      lock(flag){updateLock=flag;root.inert=flag;},
      checkpoint:async()=>{
        appSettings.syncFamilyFromStorage();
        const family=appSettings.confirmedFamilyForReload(),manual=appSettings.readOfflineOnly();
        const consistent=()=>safeToUpdate() && appSettings.familyWriteConfirmed() && appSettings.offlineWriteConfirmed()
          && manual!==null && appSettings.readOfflineOnly()===manual && family!==null && appSettings.confirmedFamilyForReload()===family;
        return store.verifiedUpdateCheckpoint(consistent);
      }
    });
  } catch (error) {
    console.error(error);
    recordDiagnostic('init-error', { code: error?.code, message: error?.message, view, phase: store.getGame()?.phase });
    root.innerHTML = '<header class="topbar"><a class="brand" href="#unify" aria-label="Игролампа"><span>Игролампа</span></a></header><div class="panel"><h1>Не удалось открыть память игры</h1><p>Проверьте, что браузер разрешает хранить данные сайта, и перезагрузите страницу.</p></div>';
    void finishStartup({failed:true});
  }
}

init();
