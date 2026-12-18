/**
 * Serializes asynchronous game state mutations, preserves exact pause timestamps
 * when minimizing during an active transaction, and guards against accidental
 * hardware double-taps right when a new word appears.
 */
export function createActionRunner({
  snapshotState,
  restoreState,
  onStale,
  onError,
  onSettled,
  onPauseRequested,
  doubleTapGuardMs = 160
}) {
  let busy = false;
  let activePromise = null;
  let pendingPauseAt = null;
  let wordGuardUntil = 0;

  function markWordShown(now = Date.now()) {
    wordGuardUntil = now + doubleTapGuardMs;
  }

  function isDoubleTapBlocked(now = Date.now()) {
    return now < wordGuardUntil;
  }

  async function flushPendingPause() {
    if (pendingPauseAt === null) return;
    const pausedAt = pendingPauseAt;
    pendingPauseAt = null;
    await onPauseRequested?.(pausedAt);
  }

  async function runExclusive(work) {
    if (busy) return false;
    const rollback = snapshotState();
    busy = true;
    const task = (async () => {
      try {
        await work();
      } catch (error) {
        if (error?.code === 'STALE_GAME') {
          onStale?.(error);
        } else {
          restoreState(rollback);
          onError?.(error);
        }
      } finally {
        busy = false;
        activePromise = null;
        onSettled?.();
        await flushPendingPause();
      }
    })();
    activePromise = task;
    await task;
    return true;
  }

  async function requestPause(now = Date.now()) {
    pendingPauseAt = pendingPauseAt === null ? now : Math.min(pendingPauseAt, now);
    if (busy) return;
    await flushPendingPause();
  }

  async function runAfterIdle(work) {
    if (activePromise) {
      try {
        await activePromise;
      } catch {
        // Error was already handled by the exclusive runner
      }
    }
    return runExclusive(work);
  }

  return {
    isBusy: () => busy,
    markWordShown,
    isDoubleTapBlocked,
    runExclusive,
    requestPause,
    runAfterIdle
  };
}
