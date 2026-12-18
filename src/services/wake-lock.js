/**
 * Screen Wake Lock controller so phones do not dim/lock mid-round during Alias or party turns.
 * Silently no-ops on environments where navigator.wakeLock is unavailable.
 */
export function createWakeLockManager({ nav = typeof navigator !== 'undefined' ? navigator : null, doc = typeof document !== 'undefined' ? document : null } = {}) {
  let enabled = true;
  let active = false;
  let sentinel = null;
  let requesting = false;

  async function acquire() {
    if (!enabled || !active || requesting || sentinel) return false;
    if (doc?.hidden) return false;
    const api = nav?.wakeLock;
    if (!api || typeof api.request !== 'function') return false;

    requesting = true;
    try {
      const lock = await api.request('screen');
      if (!enabled || !active || doc?.hidden) {
        lock?.release?.().catch(() => {});
        return false;
      }
      sentinel = lock;
      sentinel.addEventListener?.('release', () => {
        if (sentinel === lock) sentinel = null;
      });
      return true;
    } catch {
      return false;
    } finally {
      requesting = false;
    }
  }

  async function release() {
    const current = sentinel;
    sentinel = null;
    if (!current || typeof current.release !== 'function') return;
    try {
      await current.release();
    } catch {
      // Ignore already released sentinel
    }
  }

  const sync = () => {
    if (enabled && active && !doc?.hidden) acquire();
    else release();
  };

  return {
    setEnabled(nextEnabled) {
      enabled = Boolean(nextEnabled);
      sync();
    },
    setActive(nextActive) {
      active = Boolean(nextActive);
      sync();
    },
    handleVisibilityChange() {
      sync();
    },
    isLocked() {
      return Boolean(sentinel);
    },
    dispose() {
      enabled = false;
      active = false;
      return release();
    }
  };
}
