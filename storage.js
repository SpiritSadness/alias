import {assertDocumentWrite} from './src/services/content-provider.js?v=101';
import { isValidGame, gameIdentity } from './session.js?v=82';
import { prepareHistory } from './history.js?v=101';
import { canonicalFamily } from './words.js?v=101';
import { summarizeCompletedMatch, upsertMatchRecord, removeMatchRecord } from './src/engine/match-stats.js?v=101';
import { isGameFinished } from './src/engine/game-state.js?v=101';

const DB_NAME = 'svoyi-slova-v1';
const GAME_KEY = 'game-v4';
const REVISION_KEY = 'game-revision-v4';
const UI_KEY = 'ui-session-v4';
const MATCH_HISTORY_KEY = 'match-history-v1';
const SYNC_CHANNEL = 'alias-game-sync-v1';

let opening;
let syncChannel;

function getSyncChannel() {
  if (syncChannel !== undefined) return syncChannel;
  try {
    syncChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(SYNC_CHANNEL) : null;
  } catch {
    syncChannel = null;
  }
  return syncChannel;
}

function broadcastRevision(game, eventType = 'saved', revisionOverride = null) {
  const channel = getSyncChannel();
  if (!channel) return;
  try {
    channel.postMessage({
      type: eventType,
      gameId: game?.gameId || null,
      revision: revisionOverride ?? game?._rev ?? 0,
      updatedAt: game?.updatedAt || Date.now()
    });
  } catch {
    // Ignore channel errors
  }
}

export function subscribeExternalRevision(onExternal) {
  const channel = getSyncChannel();
  if (!channel) return () => {};
  const handler = event => onExternal?.(event.data);
  channel.addEventListener('message', handler);
  return () => channel.removeEventListener('message', handler);
}

function openDb() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('seen', { keyPath: 'family' });
        db.createObjectStore('meta');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        opening = null;
        reject(request.error);
      };
    });
  }
  return opening;
}

function transactionResult(db, storeName, mode, work) {
  return new Promise((resolve, reject) => {
    if (mode === 'readwrite') assertDocumentWrite();
    const tx = db.transaction(storeName, mode);
    let result;
    let failure;
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(failure || tx.error);
    tx.onabort = () => reject(failure || tx.error || new Error('Операция с памятью отменена'));
    try {
      // A cooperating tab may queue its clear after our precheck but before
      // native transaction creation. Recheck once the writer has been queued:
      // either we precede that clear, or its changed generation aborts us.
      if (mode === 'readwrite') assertDocumentWrite();
      work(tx.objectStore(storeName), value => { result = value; });
    } catch (error) {
      failure = error;
      tx.abort();
    }
  });
}

export async function getSeen() {
  const db = await openDb();
  return new Set(await transactionResult(db, 'seen', 'readonly', (store, set) => {
    store.getAllKeys().onsuccess = event => set(event.target.result.map(canonicalFamily));
  }));
}

export async function reserveWord(pool) {
  const db = await openDb();
  return transactionResult(db, 'seen', 'readwrite', (store, set) => {
    store.getAllKeys().onsuccess = event => {
      const seen = new Set(event.target.result.map(canonicalFamily));
      const available = pool.filter(word => !seen.has(word.family));
      if (!available.length) {
        set({ word: null, remaining: 0 });
        return;
      }
      const word = available[Math.floor(Math.random() * available.length)];
      store.add({ family: word.family, firstSeenAt: new Date().toISOString() });
      set({ word, remaining: available.length - 1 });
    };
  });
}

export class GameConflictError extends Error {
  constructor() {
    super('Партия изменена в другом окне. Откройте актуальную версию.');
    this.code = 'STALE_GAME';
  }
}

function loadRecord(store, done) {
  const values = {};
  let left = 3;
  for (const [label, key] of [['current', GAME_KEY], ['legacy', 'game'], ['revision', REVISION_KEY]]) {
    store.get(key).onsuccess = event => {
      values[label] = event.target.result;
      if (--left === 0) {
        const raw = values.current === undefined ? values.legacy : values.current;
        const revision = Number.isInteger(values.revision)
          ? values.revision
          : Number.isInteger(raw?._rev)
            ? raw._rev
            : 0;
        const game = isValidGame(raw) ? { ...raw, gameId: gameIdentity(raw), _rev: revision } : null;
        done({ game, revision }, {hasStored: values.current !== undefined || values.legacy !== undefined, legacy: values.legacy});
      }
    };
  }
}

export async function getGameRecord() {
  const db = await openDb();
  return transactionResult(db, 'meta', 'readonly', (store, set) => loadRecord(store, set));
}

export async function getGame() {
  return (await getGameRecord()).game;
}

async function commit(game, pool, assignWord, options = {}) {
  const db = await openDb();
  const saved = await new Promise((resolve, reject) => {
    const correctionFamilies = game.allowRepeats ? [] : [...new Set((options.correctionSeen || []).filter(Boolean).map(canonicalFamily))];
    assertDocumentWrite();
    const tx = db.transaction((pool && !game?.allowRepeats) || correctionFamilies.length ? ['meta', 'seen'] : ['meta'], 'readwrite');
    const meta = tx.objectStore('meta');
    let result;
    let failure;
    const abort = error => {failure=error;try{tx.abort();}catch{};};
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(failure || tx.error);
    tx.onabort = () => reject(failure || tx.error || new Error('Не удалось сохранить ход'));

    loadRecord(meta, record => {
      try {
        assertDocumentWrite();
        if ((game._rev || 0) !== record.revision || (record.game && gameIdentity(record.game) !== gameIdentity(game) && !options.replace)) {
          throw new GameConflictError();
        }
        const candidate = structuredClone(game);
        candidate.gameId = gameIdentity(game);
        candidate._rev = record.revision + 1;
        candidate.updatedAt = Date.now();

        const finish = word => {
          try {
            if (assignWord) assignWord(candidate, word);
            if (!isValidGame(candidate)) throw new Error('Не удалось сохранить некорректную партию');
            const writeGame = () => {
              meta.put(candidate, GAME_KEY);
              meta.put(candidate._rev, REVISION_KEY);
              if (correctionFamilies.length) {
                const seen=tx.objectStore('seen'), now=new Date().toISOString();
                for (const family of correctionFamilies) seen.getKey(family).onsuccess = e => {
                  try{if (e.target.result===undefined) seen.add({family,firstSeenAt:now});}catch(error){abort(error);}
                };
              }
              result = candidate;
            };
            if (options.reconcileMatchHistory) {
              // A correction can change the winner or reopen a formerly
              // completed party. History and the game revision commit together.
              meta.get(MATCH_HISTORY_KEY).onsuccess = e => {
                try {
                  const before=Array.isArray(e.target.result)?e.target.result:[];
                  const prior=before.find(item=>item?.gameId===candidate.gameId);
                  if (isGameFinished(candidate)) {
                    const summary=summarizeCompletedMatch(candidate,prior?.finishedAt||new Date().toISOString());
                    if(!summary)throw new Error('Не удалось пересчитать результат партии');
                    meta.put(upsertMatchRecord(before,summary),MATCH_HISTORY_KEY);
                    candidate.recordedMatch=true;
                  } else {
                    if(prior)meta.put(removeMatchRecord(before,candidate.gameId),MATCH_HISTORY_KEY);
                    delete candidate.recordedMatch;
                  }
                  writeGame();
                } catch(error) { abort(error); }
              };
            } else writeGame();
          } catch (error) {
            abort(error);
          }
        };

        if (!pool) return finish(null);

        const matchUsed = new Set((game.matchWords || []).map(canonicalFamily));
        if (game.allowRepeats) {
          const available = pool.filter(word => !matchUsed.has(word.family));
          const word = available.length ? available[Math.floor(Math.random() * available.length)] : null;
          finish(word);
          return;
        }

        const seenStore = tx.objectStore('seen');
        seenStore.getAllKeys().onsuccess = event => {
          try {
            const used = new Set(event.target.result.map(canonicalFamily));
            const available = pool.filter(word => !used.has(word.family) && !matchUsed.has(word.family));
            const word = available.length ? available[Math.floor(Math.random() * available.length)] : null;
            finish(word);
          } catch (error) {
            abort(error);
          }
        };
      } catch (error) {
        abort(error);
      }
    });
  });
  broadcastRevision(saved);
  return saved;
}

export async function saveGame(game, options) {
  return commit(game, null, null, options);
}

export async function saveGameAndReserveWord(game, pool, assignWord) {
  return commit(game, pool, assignWord);
}

export async function getSession() {
  const db = await openDb();
  return transactionResult(db, 'meta', 'readonly', (store, set) => {
    store.get(UI_KEY).onsuccess = event => {
      if (event.target.result) set(event.target.result);
      else store.get('ui-session').onsuccess = legacy => set(legacy.target.result || null);
    };
  });
}

export async function saveSession(session) {
  const db = await openDb();
  await transactionResult(db, 'meta', 'readwrite', store => {
    store.get(UI_KEY).onsuccess = event => {
      if ((event.target.result?.gameRev || 0) <= (session.gameRev || 0)) {
        store.put(session, UI_KEY);
      }
    };
  });
}

// Compare and delete within ONE write transaction. A missed BroadcastChannel
// notification is not consent to remove the newer game or its associated records.
export async function removeGame(expected, { families = [], history = null } = {}) {
  const db = await openDb();
  const result = await new Promise((resolve, reject) => {
    assertDocumentWrite();
    const tx = db.transaction(families.length ? ['meta', 'seen'] : ['meta'], 'readwrite');
    const meta = tx.objectStore('meta');
    let value, failure;
    tx.oncomplete = () => resolve(value);
    tx.onerror = tx.onabort = () => reject(failure || tx.error || new Error('Партия не удалена'));
    loadRecord(meta, (record, {hasStored, legacy}) => {
      try {
        assertDocumentWrite();
        if (!expected?.gameId || !Number.isSafeInteger(expected.revision) ||
            expected.revision !== record.revision ||
            (record.game ? gameIdentity(record.game) !== expected.gameId : hasStored || !expected.checkpointOnly)) {
          throw new GameConflictError();
        }
        value = { revision: record.revision + 1 };
        if (history) {
          meta.get(MATCH_HISTORY_KEY).onsuccess = e => {
            value.history = history === 'clear' ? [] : removeMatchRecord(e.target.result, expected.gameId);
            meta.put(value.history, MATCH_HISTORY_KEY);
          };
        }
        if (families.length) {
          const seen = tx.objectStore('seen'), now = new Date().toISOString();
          for (const family of new Set(families.filter(Boolean).map(canonicalFamily))) {
            seen.getKey(family).onsuccess = e => {
              if (e.target.result === undefined) seen.add({ family, firstSeenAt: now });
            };
          }
        }
        if (legacy !== undefined && (!isValidGame(legacy) || gameIdentity(legacy) !== expected.gameId)) {
          // A separate or unreadable dormant legacy record is not this game.
          // Keep the bytes, and keep it dormant rather than resurrecting it.
          meta.put(null, GAME_KEY);
        } else {
          meta.delete(GAME_KEY); meta.delete('game');
        }
        meta.put(value.revision, REVISION_KEY);
      } catch (error) { failure = error; tx.abort(); }
    });
  });
  broadcastRevision(null, 'removed', result.revision);
  return result;
}

// A readwrite transaction serializes cooperating tabs on this origin. Deck bytes
// keep their existing localStorage format; the synchronous callback must verify
// its write before returning. Do not start async work inside this transaction.
export async function withDeckWrite(work) {
  const db = await openDb();
  return new Promise((resolve,reject) => {
    assertDocumentWrite();
    const tx = db.transaction('meta','readwrite');
    tx.onerror = tx.onabort = () => reject(tx.error || new Error('Память недоступна'));
    tx.objectStore('meta').get('custom-card-edit-lock').onsuccess = () => {
      // The lock transaction doesn't own deck bytes. A later unrelated IDB
      // abort can't undo a verified localStorage edit or turn it into a retry.
      try { assertDocumentWrite(); resolve(work()); } catch (error) { reject(error); tx.abort(); }
    };
  });
}
export async function exportSeen() {
  const db = await openDb();
  return transactionResult(db, 'seen', 'readonly', (store, set) => {
    store.getAll().onsuccess = event => set(event.target.result);
  });
}

export async function importSeen(records) {
  // Validate the whole batch before opening a write transaction.
  const prepared = prepareHistory(records);
  const db = await openDb();
  await transactionResult(db, 'seen', 'readwrite', store => {
    for (const record of prepared.records) store.put(record);
  });
  return prepared.records.length;
}

export async function markSeenBatch(families = []) {
  const unique = [...new Set(
    (Array.isArray(families) ? families : [...families])
      .filter(Boolean)
      .map(canonicalFamily)
  )];
  if (!unique.length) return 0;
  const db = await openDb();
  return transactionResult(db, 'seen', 'readwrite', (store, set) => {
    store.getAllKeys().onsuccess = event => {
      const existing = new Set(event.target.result.map(canonicalFamily));
      const nowIso = new Date().toISOString();
      let added = 0;
      for (const family of unique) {
        if (!existing.has(family)) {
          store.add({ family, firstSeenAt: nowIso });
          existing.add(family);
          added++;
        }
      }
      set(added);
    };
  });
}

export async function clearSeenFamilies(families = null) {
  const db = await openDb();
  return transactionResult(db, 'seen', 'readwrite', (store, set) => {
    if (families == null) {
      store.getAllKeys().onsuccess = event => {
        const count = event.target.result.length;
        store.clear();
        set(count);
      };
      return;
    }
    const target = new Set(
      (Array.isArray(families) ? families : [...families])
        .filter(Boolean)
        .map(canonicalFamily)
    );
    if (!target.size) {
      set(0);
      return;
    }
    store.getAllKeys().onsuccess = event => {
      let removed = 0;
      for (const rawKey of event.target.result) {
        if (target.has(canonicalFamily(rawKey))) {
          store.delete(rawKey);
          removed++;
        }
      }
      set(removed);
    };
  });
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {
    /* The game still works when persistence is unavailable. */
  }
}

export async function getDefinitionReports() {
  const db = await openDb();
  return transactionResult(db, 'meta', 'readonly', (store, set) => {
    store.get('definition-reports').onsuccess = event => set(event.target.result || {});
  });
}

export async function reportDefinition(word, enabled = true) {
  const db = await openDb();
  await transactionResult(db, 'meta', 'readwrite', store => {
    store.get('definition-reports').onsuccess = event => {
      const reports = event.target.result || {};
      if (enabled) reports[word.family] = { text: word.text, reportedAt: new Date().toISOString() };
      else delete reports[word.family];
      store.put(reports, 'definition-reports');
    };
  });
}

export async function getMatchHistory() {
  const db = await openDb();
  return transactionResult(db, 'meta', 'readonly', (store, set) => {
    store.get(MATCH_HISTORY_KEY).onsuccess = event => {
      const raw = event.target.result;
      set(Array.isArray(raw) ? raw : []);
    };
  });
}

export async function saveMatchHistoryEntry(entry) {
  if (!entry?.gameId) return getMatchHistory();
  const db = await openDb();
  return transactionResult(db, 'meta', 'readwrite', (store, set) => {
    store.get(MATCH_HISTORY_KEY).onsuccess = event => {
      const next = upsertMatchRecord(event.target.result, entry);
      store.put(next, MATCH_HISTORY_KEY);
      set(next);
    };
  });
}

export async function deleteMatchHistoryEntry(gameId) {
  const db = await openDb();
  return transactionResult(db, 'meta', 'readwrite', (store, set) => {
    store.get(MATCH_HISTORY_KEY).onsuccess = event => {
      const next = removeMatchRecord(event.target.result, gameId);
      store.put(next, MATCH_HISTORY_KEY);
      set(next);
    };
  });
}

export async function clearMatchHistory() {
  const db = await openDb();
  await transactionResult(db, 'meta', 'readwrite', store => {
    store.put([], MATCH_HISTORY_KEY);
  });
  return [];
}

/** Wipe all persisted Alias/Unify records inside IndexedDB cleanly. */
export async function clearAllDatabaseData() {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['seen', 'meta'], 'readwrite');
    tx.objectStore('seen').clear();
    tx.objectStore('meta').clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Не удалось очистить память игры'));
  });
  broadcastRevision(null, 'removed', 0);
}
