import { pauseGame, writeCheckpoint, restoreGame, gameIdentity } from '../../session.js?v=43';
import { migrateGameOnLoad } from '../engine/turn-engine.js?v=62';

/**
 * Coordinates in-memory game/UI state with IndexedDB revisions, localStorage checkpoints,
 * cross-tab BroadcastChannel notifications, and serialized pause saves (preventing duplicate
 * visibilitychange + pagehide writes from causing self-inflicted STALE_GAME errors).
 */
export function createGameStore({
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
  getUiState,
  onStale
}) {
  let game = null;
  let committedGame = null;
  let checkpointOnly = false;
  let observedRevision = 0;
  let staleWindow = false;
  let ready = false;
  let sandboxMode = false;
  let uiSaveTimer = 0;
  let lastCheckpointAt = 0;
  let pauseInFlight = null;

  function acceptGame(saved) {
    checkpointOnly = false;
    game = saved;
    observedRevision = saved?._rev || observedRevision;
    committedGame = structuredClone(saved);
    persistCheckpoint();
  }

  function persistCheckpoint(forceBusySafe = true) {
    if (!ready || staleWindow || sandboxMode) return;
    const ui = getUiState();
    const targetGame = forceBusySafe && ui.isActionBusy?.() ? committedGame : game;
    writeCheckpoint({ view: ui.view, draft: ui.draft, game: targetGame });
    lastCheckpointAt = Date.now();
  }

  function persistUi() {
    if (!ready || staleWindow || sandboxMode) return;
    persistCheckpoint();
    clearTimeout(uiSaveTimer);
    uiSaveTimer = setTimeout(() => {
      const ui = getUiState();
      saveSession({
        view: ui.view,
        draft: structuredClone(ui.draft),
        gameRev: observedRevision,
        savedAt: Date.now()
      }).catch(error => {
        console.warn(error);
        recordDiagnostic('save-session', { message: error?.message, view: ui.view, phase: game?.phase });
      });
    }, 200);
  }

  async function saveGame(value, options) {
    if (sandboxMode) {
      game = value;
      committedGame = structuredClone(value);
      return value;
    }
    const saved = await storeGame(value, options);
    acceptGame(saved);
    return saved;
  }

  async function reserveAndSaveWord(pool, assignWord) {
    if (sandboxMode) {
      const excluded = new Set([
        ...(game?.allowRepeats ? [] : wordPool.getSeenSet()),
        ...(game?.matchWords || [])
      ]);
      const available = pool.filter(word => !excluded.has(word.family));
      const word = available.length ? available[Math.floor(Math.random() * available.length)] : null;
      const candidate = structuredClone(game);
      assignWord(candidate, word);
      game = candidate;
      committedGame = structuredClone(candidate);
      return candidate;
    }
    const saved = await saveGameAndReserveWord(game, pool, assignWord);
    acceptGame(saved);
    return saved;
  }

  async function pausePersist(pausedAt = Date.now()) {
    if (!ready || staleWindow || sandboxMode) return;
    pauseGame(game, pausedAt);
    persistCheckpoint(false);
    if (!game) return;
    if (pauseInFlight) {
      await pauseInFlight;
      return;
    }
    const run = (async () => {
      const snapshot = structuredClone(game);
      try {
        const saved = await storeGame(snapshot);
        if (game?._rev === snapshot._rev) acceptGame(saved);
      } catch (error) {
        if (error?.code === 'STALE_GAME') {
          staleWindow = true;
          onStale?.({ selfTriggered: false });
        } else {
          console.warn(error);
          const ui = getUiState();
          recordDiagnostic('pause-save', { code: error?.code, message: error?.message, view: ui.view, phase: game?.phase });
        }
      } finally {
        pauseInFlight = null;
      }
      persistCheckpoint(false);
    })();
    pauseInFlight = run;
    await run;
  }

  async function discardGame({ families = [], history = null } = {}) {
    const keep = game?.allowRepeats ? [] : families;
    let result;
    if (!sandboxMode) {
      // The guard describes the version the caller saw, not a fresh read taken at click time.
      result = await removeGame({ gameId: gameIdentity(committedGame), revision: observedRevision, checkpointOnly }, { families: keep, history });
      observedRevision = result.revision;
    }
    wordPool.markSeenMany(keep);
    checkpointOnly = false;
    game = null;
    committedGame = null;
    staleWindow = false;
    persistCheckpoint(false);
    return result?.history;
  }

  async function syncLatestGame() {
    const record = await getGameRecord();
    checkpointOnly = false;
    let nextGame = restoreGame(record.game);
    observedRevision = record.revision;
    staleWindow = false;
    if (nextGame) {
      const migrated = migrateGameOnLoad(nextGame);
      nextGame = migrated.game;
      game = nextGame;
      committedGame = structuredClone(nextGame);
      if (migrated.changed) {
        await saveGame(nextGame);
      } else {
        persistCheckpoint(false);
      }
    } else {
      game = null;
      committedGame = null;
      persistCheckpoint(false);
    }
    return game;
  }

  function bindExternalSync(onExternalStale) {
    return subscribeExternalRevision(ext => {
      if (!ext || sandboxMode) return;
      if (ext.revision > observedRevision && (game || ext.type === 'removed')) {
        if (ext.type === 'removed' && !game) return;
        staleWindow = true;
        onExternalStale?.(ext);
      }
    });
  }

  async function commitSeenFamilies(families = []) {
    const list = Array.isArray(families) ? families.filter(Boolean) : [];
    if (!list.length || game?.allowRepeats) return 0;
    if (!sandboxMode && markSeenBatch) await markSeenBatch(list);
    wordPool.markSeenMany(list);
    return list.length;
  }

  async function resetSeenFamilies(families = null) {
    if (!sandboxMode && clearSeenFamilies) await clearSeenFamilies(families);
    wordPool.clearSeen(families);
  }

  function resetAllState() {
    checkpointOnly = false;
    clearTimeout(uiSaveTimer);
    game = null;
    committedGame = null;
    observedRevision = 0;
    staleWindow = false;
    lastCheckpointAt = 0;
  }

  return {
    getGame: () => game,
    setGame(next) { game = next; },
    getCommittedGame: () => committedGame,
    setCheckpointOnly(value) { checkpointOnly = Boolean(value); },
    setCommittedGame(next) { committedGame = structuredClone(next); },
    getObservedRevision: () => observedRevision,
    setObservedRevision(rev) { observedRevision = rev; },
    isStale: () => staleWindow,
    setStale(flag) { staleWindow = Boolean(flag); },
    isReady: () => ready,
    setReady(flag) { ready = Boolean(flag); },
    isSandbox: () => sandboxMode,
    setSandbox(flag) { sandboxMode = Boolean(flag); },
    getLastCheckpointAt: () => lastCheckpointAt,
    acceptGame,
    persistCheckpoint,
    persistUi,
    saveGame,
    reserveAndSaveWord,
    commitSeenFamilies,
    resetSeenFamilies,
    pausePersist,
    discardGame,
    resetAllState,
    syncLatestGame,
    bindExternalSync
  };
}
