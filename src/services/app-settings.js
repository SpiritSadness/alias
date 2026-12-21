export const APP_SETTINGS_KEY = 'unify-app-settings-v1';

export const DEFAULT_APP_SETTINGS = Object.freeze({
  keepAwake: true,
  hapticsEnabled: true,
  ambientEnabled: false,
  hideAdult: false,
  offlineOnly: false,
  masterVolume: 80,
  buttonVolume: 25,
  effectsVolume: 60,
  ambientVolume: 65
});

export function sanitizeVolume(value, fallback = 80) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function sanitizeSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_APP_SETTINGS };
  }
  return {
    keepAwake: raw.keepAwake === undefined ? DEFAULT_APP_SETTINGS.keepAwake : Boolean(raw.keepAwake),
    hapticsEnabled: raw.hapticsEnabled === undefined ? DEFAULT_APP_SETTINGS.hapticsEnabled : Boolean(raw.hapticsEnabled),
    ambientEnabled: raw.ambientEnabled === undefined ? DEFAULT_APP_SETTINGS.ambientEnabled : Boolean(raw.ambientEnabled),
    hideAdult: raw.hideAdult === undefined ? DEFAULT_APP_SETTINGS.hideAdult : Boolean(raw.hideAdult),
    offlineOnly: raw.offlineOnly === undefined ? DEFAULT_APP_SETTINGS.offlineOnly : Boolean(raw.offlineOnly),
    ...Object.fromEntries(['masterVolume', 'buttonVolume', 'effectsVolume', 'ambientVolume'].map(key => [key, sanitizeVolume(raw[key], DEFAULT_APP_SETTINGS[key])]))
  };
}

/**
 * Persistent product-level preferences (family 18+ filter, keep-awake, haptics, cozy ambient).
 */
export function createAppSettings({ storage = null } = {}) {
  let state = { ...DEFAULT_APP_SETTINGS };
  const listeners = new Set();

  function load() {
    if (!storage) return;
    try {
      const raw = storage.getItem(APP_SETTINGS_KEY);
      if (raw) state = sanitizeSettings(JSON.parse(raw));
    } catch {
      // Ignore corrupt/restricted storage
    }
  }

  function save() {
    if (!storage) return;
    try {
      storage.setItem(APP_SETTINGS_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  function notify() {
    const snap = { ...state };
    for (const listener of listeners) {
      try {
        listener(snap);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  load();

  return {
    get() {
      return { ...state };
    },
    set(key, value) {
      if (!Object.hasOwn(DEFAULT_APP_SETTINGS, key)) return this.get();
      const next = key.endsWith('Volume') ? sanitizeVolume(value, state[key]) : Boolean(value);
      if (state[key] === next) return this.get();
      state = { ...state, [key]: next };
      save();
      notify();
      return this.get();
    },
    toggle(key) {
      if (!Object.hasOwn(DEFAULT_APP_SETTINGS, key) || key.endsWith('Volume')) return this.get();
      return this.set(key, !state[key]);
    },
    reset() {
      state = { ...DEFAULT_APP_SETTINGS };
      save();
      notify();
      return this.get();
    },
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
