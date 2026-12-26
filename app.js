import {wrapNaturalTextNodes} from './src/ui/game-guides.js?v=101';
import { createMenuPlaylist } from './src/services/menu-playlist.js?v=101';
import { MENU_MUSIC_TRACKS } from './src/services/menu-music-tracks.js?v=93';
import { finishStartup } from './startup.js?v=90';
import { DANETKI_CARDS } from './src/data/danetki-cards.js?v=101';
import { createDanetki,DANETKI_KEY } from './src/services/danetki.js?v=101';
import { renderDanetkiView } from './src/ui/danetki-view.js?v=101';
import { FEATURE_PAGES, askBeforeLeave } from './src/ui/settings-features.js?v=95';
import { readHistoryFile } from './history.js?v=101';
import { createAliasFamilyGuard } from './src/services/family-policy.js?v=82';
import { PACKS, WORDS } from './words.js?v=101';
import {
  getSeen, saveGameAndReserveWord, getGameRecord, saveGame as storeGame,
  getSession, saveSession,
  importSeen, markSeenBatch, clearSeenFamilies,
  requestPersistentStorage, subscribeExternalRevision,
  removeGame, withDeckWrite, getMatchHistory,
  clearAllDatabaseData
} from './storage.js?v=101';
import { renderInstallHint, handleInstallAction, initPwa } from './pwa.js?v=93';
import {
  togglePreference, resetLivePreferences, unlockAudio, playSound, playUiSound, playSceneSound, isSoundEnabled,
  setAudioVolumes, syncAudioVisibility, syncSoundFromStorage
} from './preferences.js?v=101';
import { teamColor, selectedCategories, isAliasWord } from './game-rules.js?v=101';
import {
  pauseGame, readCheckpoint, restoreGame, gameIdentity
} from './session.js?v=82';
import { createNavigation } from './navigation.js?v=97';
import { canReview, reviewWords } from './review.js?v=101';
import { playStyle } from './play-modes.js?v=82';
import {
  createInitialDraft, settingsSnapshot, starterKey, clampInt, isGameResumable, isGameFinished
} from './src/engine/game-state.js?v=101';
import { restoreDraft } from './src/services/restore-draft.js?v=101';
import {
  timerLeft, beginCountdownState, tickCountdownState, prepareTurnState,
  prepareSuddenWordState, attachWordState, guessedTurnFamilies, applyAnswerState,
  applyTimeoutState, finishTurnState, applyStopDepletedState, migrateGameOnLoad
} from './src/engine/turn-engine.js?v=101';
import { createWordPool } from './src/services/word-pool.js?v=101';
import { isOfflineStorageKey, isFamilyStorageKey, createAppSettings } from './src/services/app-settings.js?v=101';
import { CONTENT_RESET_KEY, createContentProvider, bindDocumentResetScope, documentWriteAllowed } from './src/services/content-provider.js?v=101';
import { createEntitlementService } from './src/services/entitlements.js?v=97';
import { createWakeLockManager } from './src/services/wake-lock.js?v=82';
import { bindNativeBackButton } from './src/services/native-bridge.js?v=82';
import { createPartyGamesController, COMPANY_PLAYERS_STORAGE_KEY } from './src/controllers/party-games-controller.js?v=101';
import { handleSystemAction } from './src/controllers/app-system-actions.js?v=101';
import { handleAliasAction } from './src/controllers/alias-game-actions.js?v=101';
import { findGameByOpenAction, findGameByView, resolveWorldPosForView } from './src/games/registry.js?v=97';
import {extraIdForView,isExtraView,EXTRA_META} from './src/games/extra/meta.js?v=97';
import {EXTRA_MODULES} from './src/games/extra/modules.js?v=101';
import {createExtraRuntime,EXTRA_STORAGE_PREFIX} from './src/games/extra/runtime.js?v=101';
import {buildCompanySeats} from './src/services/company-roster.js?v=82';
import {createExtraWorld,EXTRA_ROUTE_DURATION} from './src/ui/extra-world.js?v=101';
import {renderExtraView,updateExtraClock,bindExtraViewport,collectExtraFields,restoreExtraFields} from './src/ui/extra-view.js?v=101';
import {WINTER_EDITION} from './src/services/season.js?v=97';
import { createActionRunner } from './src/services/action-queue.js?v=82';
import { installGlobalDiagnostics, recordDiagnostic, clearDiagnostics } from './src/services/diagnostics.js?v=101';
import { createGameStore } from './src/services/game-store.js?v=101';
import {
  handleSetupInput, handleSetupChange,
  applyCompanyToAliasDraft, hasOnlyGenericAliasPlayers
} from './src/controllers/setup-actions.js?v=101';
import { esc, renderDefinitionDialogShell, renderInfoDialogShell } from './src/ui/dom.js?v=101';
import { renderHomeView } from './src/ui/home-view.js?v=101';
import { renderStatsView } from './src/ui/stats-view.js?v=101';
import { renderWordsView } from './src/ui/words-view.js?v=101';
import { renderSetupView, setupSummaryDetails } from './src/ui/setup-view.js?v=101';
import {
  renderGameView, renderStaleView, updateTimerDom,
  getRenderSignature, patchPlayingDom, currentStreak,
  COUNTDOWN_RING_CIRCUMFERENCE, countdownCue
} from './src/ui/game-view.js?v=101';
import {
  SETTINGS_TITLES, renderUnifyHubView, renderTodSetupView, renderTodPlayView,
  renderNeverSetupView, renderNeverPlayView
} from './src/ui/unify-view.js?v=101';
import { getScreenScrollKey, captureUiViewport, restoreUiViewport } from './src/ui/scroll-preserve.js?v=97';
import { openDefinitionDialog, refreshOpenDefinitionDialog } from './src/ui/dialogs.js?v=101';
import { createWinterCanvas } from './src/ui/ambient-canvas.js?v=101';
import {
  triggerHaptic, animateScreenEnter,
  animateWordFlyOut, spawnScorePopup, bind3dTilt, animateScoreBars
} from './src/ui/motion.js?v=101';
import { bindWordDeckSwipe } from './src/ui/deck-controller.js?v=101';

import { chooseHubScene } from './src/services/hub-scenery.js?v=87';
import { createHubBackdrop } from './src/ui/hub-backdrop.js?v=97';

const ALIAS_WORD_COUNT = WORDS.filter(isAliasWord).length;
const root = document.querySelector('#app');
const toastNode = document.querySelector('#toast');
// A stale document cannot silently join a newer reset generation. Conceal
// old content immediately, prevent callbacks from painting/writing, and let
// the player open a fresh document once the reset completes.
const rawStorage = window.localStorage;
let staleFenceNotice = Symbol();
const resetScope = bindDocumentResetScope(rawStorage, fence => {
  if (staleFenceNotice === fence && root.querySelector('[data-reset-stale]')) return;
  staleFenceNotice = fence;
  queueMicrotask(() => {
    if (resetScope.current()) return;
    store.setReady(false); partyController.stopWheelSpin(); partyController.stopTodActionTimer();
    menuMusic.suspendForUpdate(true); void wakeLock.dispose();
  });
  root.inert = false;
  for (const id of ['winter-canvas','fx-canvas','hub-backdrop']) { const layer = document.getElementById(id); if (layer) layer.hidden = true; }
  const pending = fence?.startsWith('pending:');
  root.innerHTML = '<div class="panel" data-reset-stale><h1>Игровые данные сбрасываются</h1><p>Другая вкладка начала сброс. Старые данные этой вкладки больше не доступны.</p></div>';
  if (!pending) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'sd-btn green button-full'; button.textContent = 'Открыть Игролампу заново';
    button.addEventListener('click', () => location.reload()); root.firstElementChild.append(button);
  }
});
const guardedStorage = resetScope.guarded;
const wordPool = createWordPool(WORDS);
const winterCanvas = createWinterCanvas(
  document.querySelector('#winter-canvas'),
  document.querySelector('#fx-canvas')
);

const showHubBackdrop = createHubBackdrop(document.querySelector('#hub-backdrop'), () => chooseHubScene({storage:guardedStorage}));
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
const appSettings = createAppSettings({ storage: guardedStorage });
const menuMusic = createMenuPlaylist({tracks:MENU_MUSIC_TRACKS});
const entitlements = createEntitlementService({ storage: guardedStorage });
const wakeLock = createWakeLockManager();

let danetki = createDanetki({cards:DANETKI_CARDS,storage:guardedStorage});
let worldTransitioning = false;
let updateLock = false;
let resetDataConfirm = false;
let deferredPassivePaint = false;
const PARTY_ROSTER_VIEWS = new Set(['unify','tod-setup','tod-play','never-setup','never-play','danetki',...EXTRA_META.map(meta=>meta.view)]);

const UNIFY_API_ENDPOINT = 'https://unify-content-api.andreyzabrodin1440p.workers.dev';

const contentProvider = createContentProvider({
  storage: rawStorage,
  isActiveDocument: resetScope.current,
  endpoint: UNIFY_API_ENDPOINT,
  isOfflineOnly: appSettings.readOfflineOnly,
  onStatusChange: () => {
    if (['unify', 'tod-setup', 'never-setup', 'home', 'setup', 'words'].includes(view)) {
      passivePaint();
    }
  }
});

const partyController = createPartyGamesController({
  storage: guardedStorage,
  isSandbox: () => store.isSandbox(),
  editDeck: async work => {
    resetScope.assert();
    const storage = rawStorage, stamp = storage.getItem(CONTENT_RESET_KEY);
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
  drawDeck: work => store.isSandbox() ? work() : withDeckWrite(() => { resetScope.assert(); appSettings.syncFamilyFromStorage(); return work(); }),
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
  onCompanyChanged: (names, { previous = [], force = false } = {}) => {
    if (!names.length) return;
    const probe=structuredClone(draft);
    const projected=previous.length && applyCompanyToAliasDraft(probe,previous) &&
      JSON.stringify(probe.teams.map(t=>t.players))===JSON.stringify(draft.teams.map(t=>t.players)) &&
      JSON.stringify(probe.participants.map(p=>p.name))===JSON.stringify(draft.participants.map(p=>p.name));
    if(force || projected || hasOnlyGenericAliasPlayers(draft)){
      applyCompanyToAliasDraft(draft,names);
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

let musicPageActive=true,musicSignalUntil=0;
function syncMenuMusic() {
  if (!resetScope.current() || !menuMusic.available) return;
  const s = appSettings.get(), game=store.getGame();
  // Only a real game/world, not a modal, rule sheet, or intra-game screen,
  // changes the recording. A pending world supplies the fade destination;
  // cancellation returns to the current view through the same mixer.
  const destination=pendingScene?.nextView||view;
  const scene=findGameByView(destination)?.id||'hub';
  const quiet=performance.now()<musicSignalUntil||(view==='game'&&['countdown','playing','lastWord','suddenWord'].includes(game?.phase)&&!game?.timer?.paused)||
    (view==='tod-play'&&partyController.tod?.timerRunning)||
    (isExtraView(view)&&extraRuntime.visible(extraIdForView(view))?.state?.clock?.deadline!=null);
  menuMusic.set({scene:!store.isStale()&&document.documentElement.dataset.startup==='ready'?scene:null,
    visible:musicPageActive&&!document.hidden, enabled:s.musicEnabled, sound:isSoundEnabled(), master:s.masterVolume, music:s.musicVolume,quiet:Boolean(quiet)});
}
function syncSystemRuntime() {
  if (!resetScope.current()) return;
  const s = appSettings.get();
  document.documentElement.dataset.largeCards = String(s.largeCards);
  document.documentElement.dataset.calmMotion = String(s.calmMotion);
  const curGame = store.getGame();
  const activeAlias = view === 'game' && ['countdown', 'playing', 'lastWord', 'suddenWord'].includes(curGame?.phase);
  const activeParty = view === 'tod-play' || view === 'never-play' || (view === 'danetki' && danetki.get().phase === 'playing');
  wakeLock.setEnabled(s.keepAwake);
  wakeLock.setActive(activeAlias || activeParty || (isExtraView(view)&&extraRuntime.visible(extraIdForView(view))?.state?.phase==='play'));
  extraWorld.sync();
  setAudioVolumes(s);
  syncMenuMusic();
}

// Classic v86 (0444c59) world interpolation: original location coordinates,
// duration multiplier and easing. The selected hub is the real route origin
// and return endpoint; no independent zoom or retired hub landscape.
let pendingScene = null;
function sceneWorld(v) {
  if(v==='unify')return 'hub';
  if(v==='danetki')return 'danetki';
  if(v.startsWith('tod'))return 'tod';
  if(v.startsWith('never'))return 'never';
  return 'alias';
}
const hubLayer=document.querySelector('#hub-backdrop');
const extraWorld=createExtraWorld({hubLayer});
let extraPendingArt=null;
function cancelExtraPendingArt(){if(extraPendingArt)clearTimeout(extraPendingArt.hint);extraPendingArt=null;}
const danOfficeImage=new Image();danOfficeImage.src=WINTER_EDITION?'./assets/danetki-office-route-winter.svg':'./assets/danetki-office-route.svg';
let danOfficeReady=false;void danOfficeImage.decode().then(()=>{danOfficeReady=danOfficeImage.complete&&danOfficeImage.naturalWidth>0;},()=>{});
function routeAmount(kind){const p=winterCanvas.getWorldPos();return Math.max(0,Math.min(1,kind==='alias'?-p.x:kind==='tod'?p.x:kind==='never'?p.y:-p.y));}
function showRouteEndpoint(q){
  // The actual DOM painting owns the exact endpoint. Its stationary bitmap
  // is the classic engine origin layer during the original interpolation.
  showHubBackdrop(q<=.004);
}
function measureRoute(kind,nextView,source){
  // Measure the exact target layout before exposing its controls. The
  // decorative scene is independent of the actual game state and taps.
  let host=root,probe=null,preview=null;
  try{
    if(source==='hub'&&kind!=='alias'){
      const p=partyController.getRenderState(),settings=appSettings.get(),soundEnabled=isSoundEnabled(),common={companyPlayers:p.companyPlayers,soundEnabled,isOnline:contentProvider.isOnline(),hideAdult:settings.hideAdult,transitioning:false};
      let html;
      if(kind==='tod')html=nextView==='tod-play'?renderTodPlayView({tod:p.tod,...common}):renderTodSetupView({tod:p.tod,todStats:p.todStats,customCards:p.customCards,...common});
      else if(kind==='never')html=nextView==='never-play'?renderNeverPlayView({never:p.never,...common}):renderNeverSetupView({never:p.never,neverStats:p.neverStats,customCards:p.neverCustomCards,...common});
      else{preview=danetki.previewOpen();html=renderDanetkiView({round:preview.round,...common});}
      probe=document.createElement('div');probe.className='app-shell';probe.inert=true;probe.setAttribute('aria-hidden','true');
      const rect=root.getBoundingClientRect();Object.assign(probe.style,{position:'fixed',left:rect.left+'px',top:'0',width:rect.width+'px',margin:'0',visibility:'hidden',pointerEvents:'none',zIndex:'-1'});
      probe.innerHTML=html;document.body.append(probe);host=probe;
    }
    if(kind==='danetki'){
      const shell=host.querySelector('.dan-shell'),paint=shell?.querySelector('.dan-painting');
      if(!shell)return {};
      const box=paint&&getComputedStyle(paint).display!=='none'?paint.getBoundingClientRect():null;
      return {preview,office:{image:danOfficeImage,rect:box?{x:box.left/innerWidth,y:box.top/innerHeight,w:box.width/innerWidth,h:box.height/innerHeight}:null}};

    }
    const rect=host.querySelector(`[data-party-scene="${kind}"]`)?.getBoundingClientRect();
    return rect&&innerHeight?{anchor:{kind,y:(rect.top+rect.height*.65)/innerHeight}}:{};
  }finally{probe?.remove();}
}
function paintRoute(change){
  if(pendingScene!==change)return;
  const q=routeAmount(change.kind);
  document.body.dataset.sceneAmount=q.toFixed(4);
  showRouteEndpoint(q);
  // Alias is already painting the exact selected hub at q<=.004. Commit
  // immediately at that visual endpoint instead of waiting out the last
  // 175 ms of an invisible animation, then expose the real controls.
  if(change.kind==='alias'&&change.nextView==='unify'&&q<=.004){
    finishSceneImmediately({reveal:true});return;
  }
  change.handoffRaf=requestAnimationFrame(()=>paintRoute(change));
}
let sceneArrival=false,sceneArrivalTimer=0,sceneArrivalKeyboard=false;
function clearSceneArrival(){
  clearTimeout(sceneArrivalTimer);sceneArrivalTimer=0;
  if(!sceneArrival)return;
  sceneArrival=false;root.classList.remove('is-scene-arriving','is-scene-arriving-fast');
  if(!pendingScene&&document.documentElement.dataset.startup==='ready'){
    root.inert=false;
    if(sceneArrivalKeyboard&&!root.contains(document.activeElement)){
      const button=[...root.querySelectorAll('button[data-action]:not([disabled])')].find(el=>el.getClientRects().length&&!el.closest('[hidden],dialog:not([open])'));
      button?.focus({preventScroll:true});
    }
  }
  sceneArrivalKeyboard=false;
}
function settleSceneChange(change){
  if(pendingScene!==change)return;
  clearTimeout(change.timer);cancelAnimationFrame(change.handoffRaf);
  document.body.classList.remove('scene-switching','scene-camera-moving');
  delete document.body.dataset.sceneAmount;winterCanvas.setSceneRoute(null);
  delete document.body.dataset.sceneDirection;delete document.body.dataset.sceneRoute;
  if(change.extra){extraWorld.stopRoute();delete document.body.dataset.sceneExtra;}
  pendingScene=null;worldTransitioning=false;
  root.inert=false;root.classList.remove('is-world-transitioning');
  root.querySelector('.is-transitioning')?.classList.remove('is-transitioning');
  // History can cancel an uncommitted world. Restore its actual source
  // coordinate before another action instead of leaving the camera mid-route.
  if(!change.applied){
    const source=targetWorldForView(view);
    winterCanvas.setWorldPos(source,0);
    const showArt=view==='unify'&&!store.isStale();
    showHubBackdrop(showArt);extraWorld.show(extraIdForView(view));winterCanvas.setStaticBackdrop(showArt||isExtraView(view));partyController.syncScene(view);syncMenuMusic();
  }
}
function finishSceneImmediately({reveal=false}={}){
  const change=pendingScene;if(!change){clearSceneArrival();return;}
  change.applied=true;
  if(change.extra){extraWorld.show(extraIdForView(change.nextView));showHubBackdrop(change.nextView==='unify');}
  const animate=reveal&&!document.hidden&&!appSettings.get().calmMotion&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  settleSceneChange(change);
  const fastArrival=(change.extra&&change.nextView==='unify')||(change.kind==='alias'&&(change.nextView==='unify'||change.nextView==='home'));
  if(animate){sceneArrival=true;sceneArrivalKeyboard=change.keyboardFocus;root.inert=true;root.classList.add('is-scene-arriving');if(fastArrival)root.classList.add('is-scene-arriving-fast');}
  try{commitScene(change.nextView,change.targetPos,change.beforeArrive,change.preview);
    // A watchdog/resize/visibility interruption settles immediately, with
    // controls available. Suppress the nested stage entrance before the
    // first paint too: otherwise unlocked buttons begin with opacity zero.
    if(!animate)root.querySelectorAll('.unify-stage-content').forEach(el=>{el.dataset.sceneArrived='true';});
    // The old-world painter ends on the destination camera. Do not retain
    // the outgoing camera spring for a moment after replacing the scene.
    if(change.nextView==='home')winterCanvas.settleStartupScene();
  }
  catch(error){clearSceneArrival();throw error;}
  // The world has settled exactly on its original 1350ms schedule. Only
  // the fresh controls become visible over 140ms, with no position change.
  if(animate)sceneArrivalTimer=setTimeout(clearSceneArrival,fastArrival?100:160);
}
function commitScene(nextView,targetPos,beforeArrive,preview=null){
  if(isExtraView(view)&&view!==nextView)concealExtra();
  cancelExtraPendingArt();
  if(view==='tod-play'&&nextView!=='tod-play')partyController.leaveTodTurn();
  if(view==='never-play'&&nextView!=='never-play')partyController.leaveNeverTurn();
  if(nextView==='danetki'&&view!=='danetki')danetki.open(preview);
  if(view==='danetki'&&nextView!=='danetki')danetki.close();
  if(typeof beforeArrive==='function')beforeArrive();
  if(view!==nextView)lastExtraPoint=null;
  view=nextView;
  const enteringExtra=extraIdForView(view);
  if(enteringExtra){partyController.syncCompanyFromStorage();extraRuntime.refresh(enteringExtra);}
  winterCanvas.setWorldPos(targetPos,0);
  render(true);
}
function transitionExtraTo(nextView,beforeArrive,allowNoJourney=false){
  const fromId=extraIdForView(view),toId=extraIdForView(nextView);
  if(fromId)concealExtra();
  if(toId&&!extraRuntime.has(toId))return;
  const targetPos=targetWorldForView(nextView),reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||appSettings.get().calmMotion||document.hidden;
  // Browser history may jump directly between games. Scenic journeys are
  // authored only between the actually selected hub and one destination.
  const hubJourney=(view==='unify'&&Boolean(toId))||(nextView==='unify'&&Boolean(fromId));
  if(!hubJourney&&!toId){commitScene(nextView,targetPos,beforeArrive);return;}
  if(fromId&&!toId&&!extraWorld.isReady(fromId,false)){commitScene(nextView,targetPos,beforeArrive);return;}
  const wantJourney=hubJourney&&!reduced&&!allowNoJourney,routeId=toId||fromId;
  if(routeId&&!extraWorld.isReady(routeId,wantJourney)){
    cancelExtraPendingArt();const request={source:view,target:nextView,hint:null};extraPendingArt=request;
    request.hint=setTimeout(()=>{if(extraPendingArt===request)showToast('Открываем игру…');},220);
    void extraWorld.ready(routeId,{withJourney:wantJourney}).then(ready=>{
      if(extraPendingArt!==request)return;cancelExtraPendingArt();
      if(document.hidden||view!==request.source||worldTransitioning||sceneArrival||root.querySelector('dialog[open]'))return;
      // Art is optional: never make an otherwise local game unavailable.
      // No speculative journey or stale image if the destination failed to decode.
      if(!ready){commitScene(nextView,targetPos,beforeArrive);return;}
      transitionExtraTo(nextView,beforeArrive,!extraWorld.isReady(routeId,wantJourney));
    });return;
  }
  if(!hubJourney||reduced||allowNoJourney||(fromId&&toId)) {commitScene(nextView,targetPos,beforeArrive);return;}
  const kind=toId||fromId,change={extra:true,nextView,targetPos,beforeArrive,kind,timer:null,handoffRaf:0,applied:false,keyboardFocus:root.contains(document.activeElement)&&Boolean(document.activeElement?.matches?.(':focus-visible'))};
  const complete=()=>{if(pendingScene===change)finishSceneImmediately({reveal:true});};
  const started=extraWorld.travel({fromId,toId,returning:!toId,duration:EXTRA_ROUTE_DURATION,onProgress:p=>{
    document.body.dataset.sceneAmount=p.toFixed(4);
    if(p>=.81&&!change.prepared){change.prepared=true;extraWorld.show(toId);showHubBackdrop(!toId);}
  },onDone:complete});
  if(!started){commitScene(nextView,targetPos,beforeArrive);return;}
  pendingScene=change;worldTransitioning=true;root.inert=true;syncMenuMusic();
  root.classList.add('is-world-transitioning');document.body.dataset.sceneExtra='true';
  document.body.dataset.sceneDirection=toId?'enter':'return';document.body.dataset.sceneRoute=kind;
  document.body.classList.add('scene-switching','scene-camera-moving');
  change.timer=setTimeout(()=>{if(pendingScene===change)finishSceneImmediately();},EXTRA_ROUTE_DURATION+400);
}
function transitionWorldTo(nextView,{durationMs=1350,beforeArrive=null}={}){
  if(worldTransitioning||sceneArrival||document.documentElement.dataset.startup!=='ready')return;
  if(isExtraView(view)||isExtraView(nextView)){transitionExtraTo(nextView,beforeArrive);return;}
  cancelExtraPendingArt();
  partyController.stopWheelSpin();partyController.stopTodActionTimer();
  const targetPos=targetWorldForView(nextView),curPos=winterCanvas.getWorldPos();
  const cx=typeof curPos==='object'?curPos.x:curPos,cy=typeof curPos==='object'?curPos.y:0;
  const dist=Math.hypot(cx-targetPos.x,cy-targetPos.y);
  const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||appSettings.get().calmMotion||document.hidden;
  const sourceKind=sceneWorld(view),targetKind=sceneWorld(nextView);
  const isAliasJourney=(sourceKind==='hub'&&targetKind==='alias')||(sourceKind==='alias'&&targetKind==='hub');
  const motionDuration=isAliasJourney?1750:durationMs;
  const ms=reduceMotion||dist<.05?0:Math.round(motionDuration*Math.max(.7,dist));
  if(!ms||(nextView==='danetki'||view==='danetki')&&!danOfficeReady){commitScene(nextView,targetPos,beforeArrive);return}
  const source=sceneWorld(view),target=sceneWorld(nextView),kind=target==='hub'?source:target;
  const change={nextView,targetPos,beforeArrive,kind,timer:null,handoffRaf:0,applied:false,keyboardFocus:root.contains(document.activeElement)&&Boolean(document.activeElement?.matches?.(':focus-visible'))};
  pendingScene=change;worldTransitioning=true;root.inert=true;
  syncMenuMusic();
  const complete=()=>{if(pendingScene===change)finishSceneImmediately({reveal:true})};
  try{
    // Capture the real scene rectangle before the outgoing UI gets its old
    // transform; otherwise return begins from a shifted office/party anchor.
    Object.assign(change,measureRoute(kind,nextView,source));
    root.classList.add('is-world-transitioning');
    document.body.dataset.sceneDirection=target==='hub'?'return':'enter';
    document.body.dataset.sceneRoute=kind;
    document.body.classList.add('scene-switching','scene-camera-moving');
    if(source==='hub'&&(kind==='tod'||kind==='never'))partyController.syncScene(nextView);
    winterCanvas.setSceneRoute({kind,returning:source!=='hub',anchor:change.anchor,office:change.office,hubLayer});
    winterCanvas.setStaticBackdrop(false);
    // Never reveal the retired procedural hub: the exact selected art owns
    // the first frame; on returning it is recovered along the reverse edge.
    showRouteEndpoint(routeAmount(kind));
    winterCanvas.setWorldPos(targetPos,ms,complete);
    change.handoffRaf=requestAnimationFrame(()=>paintRoute(change));
    // If the scheduler stalls, still commit once and unlock the interface.
    change.timer=setTimeout(()=>{if(pendingScene===change)finishSceneImmediately();},ms+400);
  }catch(error){settleSceneChange(change);throw error}
}

window.addEventListener('resize',()=>{if(pendingScene||sceneArrival)finishSceneImmediately();});
window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', event => {
  if (event.matches) finishSceneImmediately();
});

const store = createGameStore({
  storeGame,
  saveGameAndReserveWord,
  canPersist: documentWriteAllowed,
  checkpointStorage: guardedStorage,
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

const extraRuntime=createExtraRuntime({modules:EXTRA_MODULES,storage:guardedStorage,getPlayers:()=>{
  const seats=buildCompanySeats(partyController.getRenderState().companyPlayers);
  return seats.map(p=>({...p,label:seats.filter(x=>x.label===p.label).length>1?`${p.label} №${p.slot+1}`:p.label}));
},getSettings:()=>appSettings.get(),isSandbox:()=>store.isSandbox(),onNotice:msg=>showToast(msg)});
const extraDeferredDrafts=new Map();let hubShelfTop=0,extraRevealAt=0,lastExtraPoint=null;
// The second physical tap may land on a new button after synchronous paint.
// Keep deliberate rapid taps at different points and keyboard navigation responsive.
function repeatedExtraPoint(event,button){
  const shell=button.closest('.extra-shell');
  if(!shell||button.dataset.action!=='extra-act'||!event.isTrusted||event.detail===0)return false;
  const next={id:shell.dataset.extraGame,revision:shell.dataset.extraRevision,x:event.clientX,y:event.clientY,at:performance.now()};
  const before=lastExtraPoint;
  if(before&&before.id===next.id&&before.revision!==next.revision&&next.at-before.at<280&&Math.hypot(next.x-before.x,next.y-before.y)<22)return true;
  lastExtraPoint=next;
  return false;
}
function extraDraftStamp(table){const s=table?.state;if(!s)return null;return JSON.stringify([table.context.players.map(p=>p.id),s.phase,view==='extra-assoc'&&['writing','paused'].includes(s.stage)?'writing':s.stage||s.step,s.round,s.turn,s.chain?.length,s.chain?.at?.(-1)]);}
function rememberExtraDraft(id){const table=extraRuntime.visible(id),fields=collectExtraFields(root),stamp=extraDraftStamp(table);if(stamp&&Object.values(fields).some(Boolean))extraDeferredDrafts.set(id,{stamp,fields});}
function concealExtra(){const id=extraIdForView(view);if(!id)return;rememberExtraDraft(id);const changed=extraRuntime.conceal(id);if(changed&&!worldTransitioning)render(true,{persistSession:false});}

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
  const localStatus = root.querySelector('.custom-deck-dialog[open] .custom-deck-status');
  if (localStatus) {
    // A native modal is in the top layer; the global toast is behind it.
    clearTimeout(toastTimer);
    toastNode.classList.remove('show'); toastNode.textContent = '';
    localStatus.textContent = message;
    toastTimer = setTimeout(() => { localStatus.textContent = ''; }, 3600);
    return;
  }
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
  const sc = dlg.querySelector('.settings-scroll');
  sc.scrollTop = 0;
  const target = returning && dlg.querySelector(`[data-section="${returning}"]`);
  (target || title).focus({preventScroll:true});
  if (target) keepSettingsControlInView(sc,target);
}
// Bringing focus back must scroll only the settings list, never the outer
// panel or the underlying game. At large text the last tile may be below it.
function keepSettingsControlInView(sc,target) {
  if (!sc.contains(target) || target.closest('[hidden]')) return;
  const pane = sc.getBoundingClientRect(), item = target.getBoundingClientRect();
  if (item.top < pane.top) sc.scrollTop -= pane.top - item.top;
  else if (item.bottom > pane.bottom) sc.scrollTop += item.bottom - pane.bottom;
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
  const sc=d.querySelector('.settings-scroll'), pane=sc.getBoundingClientRect(), item=n?.getBoundingClientRect();
  const focusVisible=Boolean(item && sc.contains(n) && item.top < pane.bottom && item.bottom > pane.top);
  return {page:d.dataset.page,top:sc.scrollTop,
    help:d.querySelector('.settings-feature-help')?.open,focus,focusVisible};
}
function restoreSettingsDialog(snapshot) {
  const d = root.querySelector('#unify-settings-dialog');
  if (!d || d.open || !snapshot) return;
  d.showModal();
  setSettingsPage(d,snapshot.page);
  if (snapshot.help && snapshot.page === 'exit') d.querySelector('.settings-feature-help').open = true;
  const target = snapshot.focus && d.querySelector(snapshot.focus), sc=d.querySelector('.settings-scroll');
  if (target && !target.closest('[hidden]')) target.focus({preventScroll:true});
  sc.scrollTop = snapshot.top;
  if (target && snapshot.focusVisible) keepSettingsControlInView(sc,target);
}
// A fresh visit to rules always begins at the short overview. Leave gameplay,
// settings and the native back/return-focus path untouched.
root.addEventListener('close', event => {
  const d = event.target;
  if (!d.matches?.('#info-dialog, #tod-info-dialog, #never-info-dialog')) return;
  for (const section of d.querySelectorAll('details[open]')) section.open = false;
  d.scrollTop = 0;
}, true);
// A word list is an in-place disclosure, not another history entry. Top-layer
// dialogs (e.g. a word definition) must still close before the disclosure.
function closeAliasReviewDrawer() {
  const drawer = view === 'game' && root.querySelector('.alias-review-drawer[open]');
  if (!drawer) return false;
  drawer.open = false;
  drawer.querySelector('summary')?.focus({preventScroll:true});
  return true;
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat || root.querySelector('dialog[open]')) return;
  if (closeAliasReviewDrawer()) event.preventDefault();
});
function closeOverlay({ entire = false } = {}) {
  const dialog = [...root.querySelectorAll('dialog[open]')].at(-1);
  if (!dialog) return closeAliasReviewDrawer();
  const id = dialog.id;
  if (id === 'unify-privacy-dialog') {
    dialog.close();
    root.querySelector('#unify-info-dialog[open] [data-action="open-privacy"]')?.focus({preventScroll:true});
    return true;
  }
  if (id === 'never-narrator-dialog') { partyController.cancelNeverNarratorSelection(); return true; }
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
  if (['company-dialog', 'tod-custom-dialog', 'never-custom-dialog', 'unify-info-dialog', 'unify-settings-dialog', 'tod-info-dialog', 'never-info-dialog'].includes(id) && PARTY_ROSTER_VIEWS.has(view)) {
    render(true);
    if (id === 'tod-custom-dialog' || id === 'never-custom-dialog') root.querySelector('[data-action="'+id.split('-')[0]+'-open-custom"]')?.focus({preventScroll:true});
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
  if(isExtraView(view)){cleanupInteractive.push(bindExtraViewport(root));return;}

  if (view === 'setup') {
    // The IME may resize only the visual viewport on Android/WebView. Never
    // leave the setup action rail underneath it; reveal the currently edited row.
    const vv = window.visualViewport;
    let revealFrame = 0;
    const revealEditedField = () => {
      const field = document.activeElement;
      // Only an editable field needs the IME margin. Restored button focus
      // already uses preventScroll; revealing it after a repaint shifts the
      // toggle out from under the player's finger.
      if (!field?.matches('input,textarea,select')) return;
      const scroller = field.closest(root.classList.contains('setup-very-short')?'.setup-wizard':'.wizard-scroll');
      if (scroller) {
        const a = field.getBoundingClientRect(), b = scroller.getBoundingClientRect();
        if (a.bottom > b.bottom - 4) scroller.scrollTop += a.bottom - b.bottom + 4;
        else if (a.top < b.top + 4) scroller.scrollTop -= b.top - a.top + 4;
      }
    };
    const updateSetupViewport = () => {
      const height = vv && Math.abs((vv.scale || 1) - 1) < .02 ? Math.min(window.innerHeight, vv.height) : window.innerHeight;
      root.style.setProperty('height', `${Math.floor(height)}px`);
      const style=getComputedStyle(root),rem=Number.parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
      const safe=(Number.parseFloat(style.getPropertyValue('--setup-safe-top'))||0)+(Number.parseFloat(style.getPropertyValue('--setup-safe-bottom'))||0);
      const safeLarge=root.clientWidth/rem<11.5&&height<600&&safe>=16;
      root.classList.toggle('setup-safe-large',safeLarge);
      root.classList.toggle('setup-very-short', height < 300||safeLarge);
      root.classList.toggle('setup-compact-roster', height < 500 && Number(draft.setupStep || 0) === 0);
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
      // The next setup bind will update geometry synchronously. Removing and
      // re-adding the same class during a format repaint can invalidate the
      // compact layout and flash the ordinary padding for a frame.
      if (view !== 'setup') {
        root.style.removeProperty('height');
        root.classList.remove('setup-very-short', 'setup-compact-roster','setup-safe-large');
      }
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
  if (!resetScope.current()) return;
  const game = store.getGame();
  const staleWindow = store.isStale();
  const extraId=extraIdForView(view);
  const extraTable=extraId?extraRuntime.visible(extraId):null;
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

  const signature = extraTable ? `${view}:${extraTable.revision}:${extraTable.blocked}:${companySig}:${soundEnabled}` : view === 'unify'
    ? `unify:${todStats.customTotal || 0}:${neverStats.customTotal || 0}:${companySig}:${companyOnboarding ? 1 : 0}:${soundEnabled ? 1 : 0}:${isOnline ? 1 : 0}:${settings.hideAdult ? 1 : 0}:${settings.offlineOnly ? 1 : 0}:${settings.offlineOnlyLocal ? 1 : 0}:${settings.keepAwake ? 1 : 0}:${settings.hapticsEnabled ? 1 : 0}:${resetDataConfirm ? 1 : 0}:${worldTransitioning ? 1 : 0}`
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
  const danRound = view === 'danetki' && !staleWindow ? danetki.get() : null;
  const screenKey = extraTable ? `${view}:${extraTable.state?.phase}:${extraTable.state?.stage||extraTable.state?.step||''}` : danRound ? `danetki:${danRound.phase}:${danRound.card?.id || ''}` : getScreenScrollKey(view, game, staleWindow, draft.setupStep);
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
    : extraTable
      ? renderExtraView({table:extraTable,companyPlayers,soundEnabled,settings,resetDataConfirm,transitioning:worldTransitioning})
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

  const isUnifyWorldView = Boolean(extraTable)||['unify', 'tod-setup', 'tod-play', 'never-setup', 'never-play', 'danetki'].includes(view);
  deferredPassivePaint = false;
  const showArt = view === 'unify' && !staleWindow;
  showHubBackdrop(showArt);
  extraWorld.show(!staleWindow?extraId:null);
  winterCanvas.setStaticBackdrop(showArt||Boolean(extraTable&&!staleWindow));
  const oldShelf=root.querySelector('.unify-game-cards');if(oldShelf)hubShelfTop=oldShelf.scrollTop;
  // This exact DOM stage has already arrived through the world transition.
  // Removing the temporary parent opacity animation must never restart the
  // nested stage entrance (a visible flash/reload after the buttons appear).
  const stageAlreadyArrived = sceneArrival || (sameScreen && Boolean(root.querySelector('.unify-stage-content[data-scene-arrived]')));
  root.innerHTML = isUnifyWorldView
    ? page
    : page + renderDefinitionDialogShell() + renderInfoDialogShell(renderInstallHint(), ALIAS_WORD_COUNT);
  if(stageAlreadyArrived)root.querySelectorAll('.unify-stage-content').forEach(el=>{el.dataset.sceneArrived='true';});
  lastRenderSignature = signature;
  lastScreenScrollKey = screenKey;

  bindActiveInteractiveElements();
  restoreUiViewport(root, viewportSnapshot, { sameScreen, revealSelector });
  if(view==='unify'&&!sameScreen){const shelf=root.querySelector('.unify-game-cards');if(shelf)shelf.scrollTop=hubShelfTop;}
  if(extraTable){updateExtraClock(root,extraRuntime.clock(extraId));const saved=extraDeferredDrafts.get(extraId);if(saved&&saved.stamp===extraDraftStamp(extraTable)){restoreExtraFields(root,saved.fields);if(root.querySelector('[data-extra-field]'))extraDeferredDrafts.delete(extraId);}}

  if (signatureChanged && !extraTable && !['home', 'unify', 'tod-setup', 'tod-play', 'never-setup', 'never-play', 'danetki'].includes(view)) {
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
    playUiSound('ui-error');
  }
}

function goSetupStep(target) {
  draft.setupStep = clampInt(target, 0, 2);
  draft.setupFurthest = 2;
  render(true);
}

function authoritativeDefinitionFamily() {
  if(!resetScope.current() || resetScope.pending())return true;
  appSettings.syncFamilyFromStorage();
  return appSettings.get().hideAdult;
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

// The authoritative revision, archival result and final seen families form
// one logical write. Failed commits propagate to the action runner, which
// restores the previous durable turn instead of showing an unrecorded win.
async function saveAliasResult(value, {flush=true,reconcile=isGameFinished(value)}={}) {
  let saved;
  try{saved=await store.saveGame(value,{reconcileMatchHistory:reconcile,correctionSeen:flush?guessedTurnFamilies(value):[]});}
  catch(error){
    if(typeof error?.code==='string')throw error;
    throw new Error('Не удалось сохранить результат. Повторите завершение хода.',{cause:error});
  }
  if(reconcile&&!store.isSandbox()){
    try{matchHistory=await getMatchHistory();}
    catch(error){recordDiagnostic('read-match-history',{message:error?.message,gameId:value.gameId});showToast('Результат сохранён. Не удалось обновить статистику.');}
  }
  return saved;
}

async function finishTurn() {
  const game = store.getGame();
  if (['empty', 'depleted'].includes(game?.phase)) {
    applyStopDepletedState(game);
    await saveAliasResult(game);
    render(true);
    return;
  }
  if (!finishTurnState(game)) return;
  await saveAliasResult(game,{flush:game.phase!=='round'});
  const isWinPhase = ['finished', 'roundFinished', 'roundResult'].includes(game.phase);
  playSound(isWinPhase ? 'win' : 'turn');
  triggerHaptic(isWinPhase ? 'win' : 'tap');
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
  if(view===target || !appSettings.get().guardExit) return false;
  // Alias pauses and persists its turn; Danetki persists the case and clues.
  // Never store personal answers just to make exiting the screen reversible.
  const {tod,never}=partyController;
  if(view==='tod-play' && ['truth','dare','fant'].includes(tod.promptKind))
    return askBeforeLeave(root,leave,tod.timerRunning ? 'timer' : 'task');
  if(view==='never-play' && never.cardId) return askBeforeLeave(root,leave,'card');
  return false;
}

// The public standalone policy remains canonical. Read the same pinned local
// document for the modal; copy only its static presentation tags, never scripts,
// attributes or external links. No separate tab, duplicate policy, or music reset.
let privacyDocument=null;
function openPrivacyDialog(){
  const dialog=root.querySelector('#unify-privacy-dialog');
  if(!dialog||dialog.open)return;
  dialog.showModal();
  dialog.querySelector('#unify-privacy-title')?.focus({preventScroll:true});
  const content=dialog.querySelector('.unify-privacy-content');
  const renderPolicy=source=>{
    if(!dialog.isConnected||!dialog.open)return;
    const doc=new DOMParser().parseFromString(source,'text/html'), main=doc.querySelector('main');
    if(!main||!main.querySelector('h2'))throw Error('missing-policy');
    const tags=new Set(['H1','H2','H3','P','UL','OL','LI','STRONG','EM','CODE','HR','BR']);
    function copy(node){
      if(node.nodeType===Node.TEXT_NODE)return document.createTextNode(node.textContent);
      if(!tags.has(node.tagName))return null;
      const out=document.createElement(node.tagName.toLowerCase());
      for(const child of node.childNodes){const safe=copy(child);if(safe)out.append(safe);}
      return out;
    }
    const items=[...main.children].map(copy).filter(Boolean);
    content.replaceChildren(...items);wrapNaturalTextNodes(content);content.scrollTop=0;
  };
  const failed=()=>{
    if(!dialog.isConnected||!dialog.open)return;
    content.replaceChildren();
    const p=document.createElement('p');p.textContent='Не удалось открыть документ. Можно открыть его отдельно.';
    const a=document.createElement('a');a.href='./privacy.html';a.target='_blank';a.rel='noopener noreferrer';a.textContent='Открыть политику конфиденциальности';
    content.append(p,a);
  };
  content.textContent='Открываем документ…';
  if(privacyDocument){try{renderPolicy(privacyDocument);}catch{failed();}return;}
  void fetch('./privacy.html').then(r=>{if(!r.ok)throw Error('policy-unavailable');return r.text();})
    .then(source=>{privacyDocument=source;renderPolicy(source);}).catch(failed);
}

async function handleAction(action, button, confirmedLeave=false) {
  if (!resetScope.current()) return;
  if (resetScope.pending() && !['open-unify-settings','settings-section','ask-reset-app-data','confirm-reset-app-data','cancel-reset-app-data','close-dialog'].includes(action)) { showToast('Сначала завершите сброс игровых данных в настройках.'); return; }
  if(sceneArrival)return;
  if(extraPendingArt)cancelExtraPendingArt();
  if(document.documentElement.dataset.startup!=='ready')return;
  if(!confirmedLeave && ['tod-back-setup','never-back-setup','back-unify'].includes(action) &&
    guardUnfinished(action,()=>handleAction(action,button,true))) return;
  if(action==='open-privacy'){openPrivacyDialog();return;}
  if(action==='close-dialog'&&button?.closest?.('#unify-privacy-dialog[open]')){closeOverlay();return;}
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
      musicSignalUntil=performance.now()+1600;syncMenuMusic();setTimeout(syncMenuMusic,1650);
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
  const extraId=extraIdForView(view);
  if(extraId){
    if(action==='open-company'||action==='open-extra-info'||action==='extra-reset')concealExtra();
    if(action==='open-extra-info'){root.querySelector('#extra-info-dialog')?.showModal();return;}
    if(action==='open-unify-settings')root.querySelector('#extra-info-dialog[open]')?.close();
    if(action==='extra-reset'){root.querySelector('#extra-reset-dialog')?.showModal();return;}
    if(action==='close-dialog'&&root.querySelector('dialog[open]')?.id.startsWith('extra-')){closeOverlay();return;}
    if(action==='extra-act'||action==='extra-confirm-reset'){
      if(document.hidden)return;
      const type=action==='extra-confirm-reset'?'reset-roster':button.dataset.extraType;
      const sensitive=new Set(['peek','ballot','private-ready','voter-ready','reveal','confirmDraw','confirmGuess']);
      if(sensitive.has(type)&&performance.now()-extraRevealAt<350)return;
      const shown=button.closest('.extra-shell')?.dataset.extraRevision,fields=collectExtraFields(root),prior=extraRuntime.visible(extraId);
      const field=document.activeElement?.dataset?.extraField,cursor=document.activeElement?.selectionStart;
      const apply=()=>{
        const companyChanged=partyController.syncCompanyFromStorage();
        const changed=extraRuntime.refresh(extraId),current=extraRuntime.visible(extraId);
        if(changed||String(current.revision)!==shown||current.blocked&&type!=='reset-roster'||type==='reset-roster'&&(companyChanged||current.insufficient)){
          if(Object.values(fields).some(Boolean))extraDeferredDrafts.set(extraId,{stamp:extraDraftStamp(prior),fields});
          if(type==='reset-roster')showToast('Партия изменилась. Проверьте её перед новым сбросом.');
          render(true);return;
        }
        if(view!==`extra-${extraId}`)return;
        const acted=extraRuntime.dispatch(type,extraId,{value:button.dataset.value,playerId:button.dataset.playerId,index:button.dataset.index==null?undefined:Number(button.dataset.index),fields});
        if(acted){const after=extraRuntime.visible(extraId),step=after.state?.stage||after.state?.step||'';if(/pass|handoff|hidden|ballot|ready|waiting/.test(step))extraRevealAt=performance.now();if(type==='reset-roster')extraDeferredDrafts.delete(extraId);
          const retain=type!=='reset-roster'&&Object.values(fields).some(Boolean)&&extraDraftStamp(after)===extraDraftStamp(current);
          if(retain)extraDeferredDrafts.set(extraId,{stamp:extraDraftStamp(after),fields});
          render(true);if(retain){restoreExtraFields(root,fields);const f=[...root.querySelectorAll('[data-extra-field]')].find(x=>x.dataset.extraField===(field||Object.keys(fields)[0]));f?.focus({preventScroll:true});if(field&&cursor!=null)f?.setSelectionRange?.(cursor,cursor);}}
        else if(Object.values(fields).some(Boolean)){restoreExtraFields(root,fields);}
      };
      if(navigator.locks?.request)await navigator.locks.request(`unify-extra-game-${extraId}`,apply);else apply();return;
    }
  }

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
      danetki.act(action);render(true,{revealSelector:action==='dan-hint'?'.dan-hints li:last-child':null});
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
    renderInstallHint,
    handleInstallAction,
    clearAllDatabaseData,
    resetScope,
    sanitizeAliasDraftFamily: () => sanitizeAliasDraftFamily(draft),
    syncSystemRuntime,
    transitionToHub: () => winterCanvas.setWorldPos(targetWorldForView('unify'), 0),
    resetLocalUiState: () => {
      if (!sandboxMode) resetLivePreferences();
      extraRuntime.reset();extraDeferredDrafts.clear();hubShelfTop=0;
      danetki.reset();
      clearDiagnostics();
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
    // Timer-chip actions deliberately avoid a full render; the mixer must
    // observe the accepted state after (rather than before) the mutation.
    syncMenuMusic();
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
    getHideAdult: authoritativeDefinitionFamily,
    nextWord,
    performAnswer,
    reserveSuddenWord,
    flushTurnSeen,
    beginCountdown,
    saveAliasResult,
    finishTurn,
    state: aliasActionState
  });
  if (action === 'start-game' && view === 'game' && store.getGame()?.gameId !== game?.gameId) playUiSound('ui-confirm');
}

const RAPID_QUEUED_ACTIONS = new Set(['toggle-round-word', 'set-round-last-word', 'set-completed-word', 'set-completed-last-word']);

// Exactly one physical scene activation, whether the artwork is covered by
// the app shell or extends into exposed body space (e.g. landscape Alias).
function handleSceneClick(event) {
  const target = event.target;
  if (!(target instanceof Element) || event.detail === 0 || !store.isReady() ||
      document.documentElement.dataset.startup !== 'ready' || worldTransitioning || sceneArrival ||
      root.querySelector('dialog[open]') || isExtraView(view) || ['unify', 'danetki'].includes(view) ||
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
  if (worldTransitioning || sceneArrival || document.documentElement.dataset.startup !== 'ready') { event.preventDefault(); return; }
  if (event.target.tagName === 'DIALOG' && ['company-dialog', 'tod-custom-dialog', 'never-custom-dialog', 'unify-info-dialog', 'unify-privacy-dialog', 'unify-settings-dialog', 'tod-info-dialog', 'never-info-dialog', 'install-dialog','dan-dialog','never-narrator-dialog'].includes(event.target.id)) {
    if (event.target.id === 'never-narrator-dialog' || event.target.matches('.custom-deck-dialog')) {
      const r=event.target.getBoundingClientRect();
      if (event.clientX>=r.left && event.clientX<=r.right && event.clientY>=r.top && event.clientY<=r.bottom) return;
    }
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
    const disclosure = event.target.closest('summary');
    if (disclosure && disclosure.parentElement?.tagName === 'DETAILS' && event.isTrusted) {
      playUiSound(disclosure.parentElement.open ? 'ui-summary-close' : 'ui-summary-open');
    }
    handleSceneClick(event);
    return;
  }
  event.preventDefault();
  const action = button.dataset.action;
  if (!resetScope.current()) return;
  if (resetScope.pending() && ['toggle-theme', 'toggle-sound'].includes(action)) return;
  if (['toggle-theme', 'toggle-sound'].includes(action)) {
    unlockAudio();
    togglePreference(action);
    syncMenuMusic();
    return;
  }
  if (['correct', 'skip', 'special-answer', 'undo'].includes(action) && (actionRunner.isBusy() || actionRunner.isDoubleTapBlocked())) {
    return;
  }
  const useIdleQueue = RAPID_QUEUED_ACTIONS.has(action);
  if (!useIdleQueue && actionRunner.isBusy()) return;
  if(repeatedExtraPoint(event,button))return;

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
    if (sound === 'tap') playUiSound(action, button);
    else playSound(sound);
    triggerHaptic(action === 'correct' ? 'correct' : action === 'skip' ? 'skip' : 'tap');
  }
  if (useIdleQueue) {
    actionRunner.runAfterIdle(() => handleAction(action, button));
  } else {
    actionRunner.runExclusive(() => handleAction(action, button));
  }
});

root.addEventListener('cancel', event => {
  if ((event.target.id === 'unify-privacy-dialog' || event.target.id === 'unify-settings-dialog' || event.target.id === 'dan-dialog' || event.target.id === 'never-narrator-dialog' || event.target.matches?.('.custom-deck-dialog'))) {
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
  if (event.target.matches?.('details.alias-review-drawer')) {
    const drawer=event.target,summary=drawer.querySelector('summary');
    summary?.setAttribute('aria-expanded', String(drawer.open));
    // Keep the established bottom control when it fits. On a constrained
    // result card use the disclosure as a header above the scrollable words.
    if (!drawer.open) delete drawer.dataset.togglePosition;
    else if (summary) requestAnimationFrame(() => {
      if (!drawer.isConnected || !drawer.open) return;
      const lowerEdge=()=>window.visualViewport ? visualViewport.offsetTop+visualViewport.height : innerHeight;
      if(summary.getBoundingClientRect().bottom+6<=lowerEdge()) return;
      drawer.dataset.togglePosition='top';
      requestAnimationFrame(()=>{
        if(!drawer.isConnected || !drawer.open)return;
        const box=summary.getBoundingClientRect();
        if(box.bottom+6>lowerEdge() || box.top<0)summary.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      });
    });
  }
  if (event.target.id === 'rules-more') {
    draft.rulesExpanded = event.target.open;
    store.persistUi();
  }
}, true);

root.addEventListener('keydown', event => {
  if (event.isComposing || event.keyCode === 229 || event.repeat) return;
  if(event.key==='Enter'&&event.target.matches('[data-extra-field]')){event.preventDefault();root.querySelector('[data-extra-type=add]')?.click();return;}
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
  if (!documentWriteAllowed()) return;
  if (event.target.matches('input[data-volume]')) {
    const key = event.target.dataset.volume;
    const settings = appSettings.set(key, Number(event.target.value));
    if (!appSettings.generalWriteConfirmed()) { event.target.value = settings[key]; showToast('Не удалось сохранить настройку. Проверьте память устройства и повторите.'); }
    setAudioVolumes(settings);
    syncMenuMusic();
    const output = root.querySelector(`[data-volume-output="${key}"]`);
    if (output) output.textContent = `${settings[key]}%`;
    return;
  }
  if (partyController.handleInput(event.target)) return;
  handleSetupInput({ input: event.target, draft, view, root, wordPool, persistUi: store.persistUi });
});

root.addEventListener('change', event => {
  if (!documentWriteAllowed()) return;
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
  if (!resetScope.current() || resetScope.pending()) return;
  if(root.querySelector('#definition-dialog[open]')){
    // Do not wait for a foreign storage/focus notification to protect an
    // already visible definition. If the match itself is restricted, apply
    // the existing whole-game hold rather than merely changing its dictionary.
    const hideAdult=authoritativeDefinitionFamily();
    if(view==='game' && isAliasFamilyHeld(store.getGame(),hideAdult)){render(true);return;}
    // The policy was verified synchronously above in this tick. Reuse it
    // rather than reading preferences twice for one already-open modal.
    refreshOpenDefinitionDialog(root,{getHideAdult:()=>hideAdult});
  }
  const extraId=extraIdForView(view);
  if(extraId&&!worldTransitioning&&!document.hidden&&store.isReady()){updateExtraClock(root,extraRuntime.clock(extraId));if(extraRuntime.expired(extraId)){if(extraRuntime.dispatch('timeout',extraId)){playSound('time');triggerHaptic('tap');render(true);}}else if(extraRuntime.checkpoint(extraId))passivePaint();return;}
  if (partyController.tickTimer(root)) {syncMenuMusic();return;}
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
  if (!documentWriteAllowed()) return;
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
window.addEventListener('blur',()=>{if(document.hidden)concealExtra();});
window.addEventListener('pagehide',concealDanetki);
window.addEventListener('pagehide',()=>{musicPageActive=false;syncMenuMusic();});
window.addEventListener('pageshow',()=>{musicPageActive=true;syncSoundFromStorage();syncMenuMusic();});
for(const type of ['click','keydown']) document.addEventListener(type,event=>{
  if(!menuMusic.available || !event.isTrusted || document.documentElement.dataset.startup!=='ready' || (type==='keydown' && (event.repeat || event.isComposing)))return;
  syncMenuMusic(); menuMusic.unlock();
},true);
document.addEventListener('visibilitychange', () => {
  document.documentElement.dataset.sceneHidden=String(document.hidden);
  if(document.hidden) { cancelExtraPendingArt();finishSceneImmediately(); concealDanetki();concealExtra(); }
  wakeLock.handleVisibilityChange();
  if(!document.hidden)syncSoundFromStorage();
  syncAudioVisibility();
  syncMenuMusic();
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
  if (!resetScope.current()) return;
  if(syncSoundFromStorage())syncMenuMusic();
  if (!store.isReady()) return;
  refreshSharedCompany();
  contentProvider.syncSetting({ probe: false });
  if (appSettings.syncFamilyFromStorage()) render(true);
});
window.addEventListener('pagehide', () => { cancelExtraPendingArt();finishSceneImmediately();concealExtra(); partyController.resetNeverNarrator({resetHands:true}); if(view==='never-play')partyController.syncScene(); requestBackgroundPause(); concealBackgroundAlias(); });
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
  const id=extraIdForView(view),before=id?extraRuntime.visible(id):null;
  const fields=id?collectExtraFields(root):{};
  if (!partyController.syncCompanyFromStorage()) return;
  if(id&&extraRuntime.visible(id)?.blocked){const stamp=extraDraftStamp(before);if(stamp&&Object.values(fields).some(Boolean))extraDeferredDrafts.set(id,{stamp,fields});render(true,{persistSession:false});return;}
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
  if (event.storageArea === rawStorage && (event.key === CONTENT_RESET_KEY || event.key === null) && !resetScope.current()) { contentProvider.dispose(); return; }
  if (!resetScope.current()) return;
  if(event.storageArea===window.localStorage&&(event.key==='alias-sound'||event.key===null)){
    if(syncSoundFromStorage({external:true}))syncMenuMusic();
  }
  if ((event.key===DANETKI_KEY || event.key===null) && danetki.sync() && view==='danetki') render(true);
  if (event.storageArea !== window.localStorage || !store.isReady()) return;
  if (event.key === COMPANY_PLAYERS_STORAGE_KEY || event.key === null) refreshSharedCompany();
  const extraId=extraIdForView(view);if(event.key===CONTENT_RESET_KEY&&event.newValue?.startsWith('pending:')){extraRuntime.reset();extraDeferredDrafts.clear();if(extraId){view='unify';render(true);}}else if(extraId&&(event.key===EXTRA_STORAGE_PREFIX+extraId||event.key===null)){
    const prior=extraRuntime.visible(extraId),fields=collectExtraFields(root);
    if(extraRuntime.refresh(extraId)){
      const stamp=extraDraftStamp(prior);if(stamp&&Object.values(fields).some(Boolean))extraDeferredDrafts.set(extraId,{stamp,fields});
      // All extra dialogs enter a concealed state. Keep them intact during
      // foreign game writes; the revision check rejects old actions.
      if(root.querySelector('dialog[open]'))passivePaint();
      else render(true,{persistSession:false});
    }
  }
  if (isOfflineStorageKey(event.key) || event.key === CONTENT_RESET_KEY) {
    contentProvider.syncSetting({ probe: false });
  }
  if (isFamilyStorageKey(event.key) && appSettings.syncFamilyFromStorage()) render(true);
});
window.addEventListener('pageshow', event => {
  if (!resetScope.current()) return;
  if (event.persisted && store.isReady()) {
    const familyChanged = appSettings.syncFamilyFromStorage();
    contentProvider.syncSetting({ probe: false });
    if (familyChanged) render(true);
    else passivePaint();
  }
});

async function init() {
  try {
    const [savedSeen, record, savedUi, savedMatches] = resetScope.pending() ? [new Set(),{game:null,revision:0},null,[]] : await Promise.all([
      getSeen(), getGameRecord(), getSession(), getMatchHistory()
    ]);
    const savedGame = record.game;
    store.setObservedRevision(record.revision);
    matchHistory = savedMatches;
    wordPool.replaceSeen(savedSeen);

    if (!resetScope.current()) return;
    const backup = readCheckpoint(guardedStorage);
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
    if(!resetScope.pending() && location.hash==='#danetki' && !store.isSandbox()){view='danetki';danetki.open();}
    else if(!resetScope.pending() && isExtraView(location.hash.slice(1))&&!store.isSandbox()){const target=location.hash.slice(1);if(await extraWorld.ready(extraIdForView(target)))view=target;}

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
      nextGame=updated;
      needsSave = false;
    }
    if (!resetScope.current()) return;
    if (nextGame && ((isGameFinished(nextGame) && !nextGame.recordedMatch) ||
        (!isGameFinished(nextGame) && matchHistory.some(item=>item?.gameId===nextGame.gameId)))) {
      // Heal old split writes if the current record proves the discrepancy.
      await saveAliasResult(nextGame,{flush:isGameFinished(nextGame),reconcile:true});
      needsSave=false;
    }
    if (nextGame && needsSave) await store.saveGame(store.getGame());

    store.bindExternalSync(() => render(true));
    store.setReady(true);

    navigation = createNavigation(view, (next, step) => {
      // A genuine browser history change supersedes an uncommitted scene.
      cancelExtraPendingArt();if (pendingScene) settleSceneChange(pendingScene);
      clearSceneArrival();
      if (view === 'game' && next !== 'game') requestBackgroundPause();
      const targetView = next === 'game' && !store.getGame() ? 'setup'
        : next==='never-play' && !partyController.never.cardId ? 'never-setup' : next;
      if (targetView === 'setup' && Number.isInteger(step)) {
        draft.setupStep = clampInt(step, 0, 2);
        draft.setupFurthest = 2;
      }
      const dest = targetWorldForView(targetView);
      const src = targetWorldForView(view);
      if (dest.x !== src.x || dest.y !== src.y || targetView==='danetki' || view==='danetki') {
        transitionWorldTo(targetView);
      } else {
        if(view==='tod-play' && targetView!=='tod-play') partyController.leaveTodTurn();
        else partyController.stopWheelSpin();
        if(view==='never-play' && targetView!=='never-play')partyController.leaveNeverTurn();
        view = targetView;
        render(true);
      }
    }, closeOverlay, () => showToast('Вы на главном экране'), draft.setupStep, {
      interceptBack: guardUnfinished,
      isGestureBlocked: () => worldTransitioning || sceneArrival || (view === 'game' && ['countdown', 'playing', 'lastWord', 'suddenWord'].includes(store.getGame()?.phase))
    });

    bindNativeBackButton({
      getView: () => view,
      isModalOpen: () => Boolean(root.querySelector('dialog[open]')),
      closeModal: () => closeOverlay(),
      handleBack: curView => {
        if (worldTransitioning||sceneArrival) return;
        if (curView === 'tod-play') { handleAction('tod-back-setup', {}); return; }
        if (curView === 'never-play') { handleAction('never-back-setup', {}); return; }
        if(isExtraView(curView)){handleAction('back-unify',{});return;}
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
          clearSceneArrival();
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

    if (!resetScope.pending()) partyController.flushLegacyMigration();
    if (!resetScope.pending()) { contentProvider.startMonitoring(); void contentProvider.checkConnectivity(); }
    render(true);
    winterCanvas.settleStartupScene();
    // Also prepare the hub during restored games: a fast return must not flash a gradient.
    await initialHubArtwork;
    void finishStartup();
    requestPersistentStorage();
    const safeToUpdate = () => {
      if (!documentWriteAllowed() || document.documentElement.dataset.startup !== 'ready' || !store.isReady() || store.isStale() || store.isSandbox() || worldTransitioning || sceneArrival || document.hidden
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
      lock(flag){updateLock=flag;root.inert=flag;menuMusic.suspendForUpdate(flag);},
      checkpoint:async()=>{
        appSettings.syncFamilyFromStorage();
        const family=appSettings.confirmedFamilyForReload(),manual=appSettings.readOfflineOnly();
        const consistent=()=>safeToUpdate() && appSettings.familyWriteConfirmed() && appSettings.offlineWriteConfirmed()
          && manual!==null && appSettings.readOfflineOnly()===manual && family!==null && appSettings.confirmedFamilyForReload()===family;
        return store.verifiedUpdateCheckpoint(consistent);
      }
    });
  } catch (error) {
    if (!resetScope.current()) return;
    console.error(error);
    recordDiagnostic('init-error', { code: error?.code, message: error?.message, view, phase: store.getGame()?.phase });
    root.innerHTML = '<header class="topbar"><a class="brand" href="#unify" aria-label="Игролампа"><span>Игролампа</span></a></header><div class="panel"><h1>Не удалось открыть память игры</h1><p>Проверьте, что браузер разрешает хранить данные сайта, и перезагрузите страницу.</p></div>';
    void finishStartup({failed:true});
  }
}

init();
