import { MENU_MUSIC_TRACKS } from './menu-music-tracks.js?v=93';
export const APP_SETTINGS_KEY = 'unify-app-settings-v1';
// Only explicit mode changes write OFFLINE_KEY. Legacy migration can only pin ON.
export const OFFLINE_KEY = 'unify-offline-choice-v1';
export const LEGACY_OFFLINE_ON = 'unify-offline-legacy-on-v1';
export function isOfflineStorageKey(key) {
  return key === OFFLINE_KEY || key === LEGACY_OFFLINE_ON || key === APP_SETTINGS_KEY || key === null;
}
export const FAMILY_KEY = 'unify-family-choice-v1';
// Only ever written as '1'. Delayed migration can never override an explicit choice.
export const LEGACY_FAMILY_ON = 'unify-family-legacy-on-v1';
export function isFamilyStorageKey(key) {
  return key === FAMILY_KEY || key === LEGACY_FAMILY_ON || key === APP_SETTINGS_KEY || key === null;
}

export const DEFAULT_APP_SETTINGS = Object.freeze({
  largeCards: false,
  calmMotion: false,
  guardExit: false,
  keepAwake: true,
  hapticsEnabled: true,
  hideAdult: false,
  offlineOnly: false,
  masterVolume: 70,
  buttonVolume: 25,
  effectsVolume: 55,
  ...(MENU_MUSIC_TRACKS.length ? {musicEnabled:true,musicVolume:40} : {})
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
    ...Object.fromEntries(['largeCards','calmMotion','guardExit',...(MENU_MUSIC_TRACKS.length ? ['musicEnabled'] : [])].map(key => [key, typeof raw[key] === 'boolean' ? raw[key] : DEFAULT_APP_SETTINGS[key]])),
    keepAwake: raw.keepAwake === undefined ? DEFAULT_APP_SETTINGS.keepAwake : Boolean(raw.keepAwake),
    hapticsEnabled: raw.hapticsEnabled === undefined ? DEFAULT_APP_SETTINGS.hapticsEnabled : Boolean(raw.hapticsEnabled),
    hideAdult: raw.hideAdult === undefined ? DEFAULT_APP_SETTINGS.hideAdult : Boolean(raw.hideAdult),
    offlineOnly: raw.offlineOnly === undefined ? DEFAULT_APP_SETTINGS.offlineOnly : Boolean(raw.offlineOnly),
    ...Object.fromEntries(['masterVolume', 'buttonVolume', 'effectsVolume', ...(MENU_MUSIC_TRACKS.length ? ['musicVolume'] : [])].map(key => [key, sanitizeVolume(raw[key], DEFAULT_APP_SETTINGS[key])]))
  };
}

/**
 * Persistent product-level preferences (family 18+ filter, keep-awake, haptics, independent background music).
 */
export function createAppSettings({ storage = null } = {}) {
  let state = { ...DEFAULT_APP_SETTINGS };
  const listeners = new Set();

  let localHold = false, writeConfirmed = true, localOfflineChoice = false, generalConfirmed = true;

  function readLegacy() {
    const raw = storage.getItem(APP_SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  }
  function readFamily(migrateLegacy = false) {
    if (!storage) throw new Error('No preferences storage');
    const chosen = storage.getItem(FAMILY_KEY);
    if (chosen !== null) return chosen === '0' ? false : true; // unknown value: keep protected
    if (storage.getItem(LEGACY_FAMILY_ON) !== null) return true;
    const legacy = sanitizeSettings(readLegacy()).hideAdult;
    if (legacy) {
      // No CAS needed: migration and explicit decisions never write the same key.
      if (migrateLegacy) {
        try { storage.setItem(LEGACY_FAMILY_ON, '1'); } catch { /* legacy source still valid */ }
      }
      // An explicit choice made during migration always takes precedence.
      return storage.getItem(FAMILY_KEY) !== '0';
    }
    return false;
  }
  function syncFamily(migrateLegacy = false) {
    let next;
    try { next = localHold || readFamily(migrateLegacy); } catch { next = true; }
    if (next === state.hideAdult) return false;
    state = { ...state, hideAdult: next }; notify(); return true;
  }
  function writeFamily(value) {
    // Only an explicit family choice (or a full reset) reaches this function.
    // On failure never weaken a previous protection or claim reload durability.
    try {
      if (!storage) throw new Error('No preferences storage');
      storage.setItem(FAMILY_KEY, value ? '1' : '0');
      if (storage.getItem(FAMILY_KEY) !== (value ? '1' : '0')) throw new Error('Not confirmed');
      localHold = false; writeConfirmed = true;
      state = { ...state, hideAdult: value };
    } catch {
      localHold = true; writeConfirmed = false;
      state = { ...state, hideAdult: true };
    }
    notify();
    return { ...state };
  }
  function decodeOffline(token) {
    return token === '1' ? true : token === '0' ? false : null;
  }

  function storedOfflineChoice() {
    if (!storage) return null;
    const token = storage.getItem(OFFLINE_KEY);
    if (token !== null) return decodeOffline(token); // corrupt authority: no fallback
    const sticky = storage.getItem(LEGACY_OFFLINE_ON);
    let legacy;
    if (sticky !== null) {
      legacy = sticky === '1' ? true : null;
    } else {
      const raw = storage.getItem(APP_SETTINGS_KEY);
      const old = raw === null ? {} : JSON.parse(raw);
      if (!old || typeof old !== 'object' || Array.isArray(old)) return null;
      legacy = Object.hasOwn(old, 'offlineOnly') ? old.offlineOnly : false;
      if (typeof legacy !== 'boolean') return null;
      if (legacy) {
        try {
          storage.setItem(LEGACY_OFFLINE_ON, '1');
          if (storage.getItem(LEGACY_OFFLINE_ON) !== '1') throw Error('Not confirmed');
        } catch { localOfflineChoice = true; return true; }
      }
    }
    // A real explicit choice can race migration; the two write disjoint keys.
    const latest = storage.getItem(OFFLINE_KEY);
    return latest === null ? legacy : decodeOffline(latest);
  }

  function readOfflineOnly() {
    if (localOfflineChoice) return true;
    try {
      const choice = storedOfflineChoice();
      if (choice !== null && state.offlineOnly !== choice) state = { ...state, offlineOnly: choice };
      return choice;
    } catch { return null; }
  }

  // This JSON is the source for general preferences, but only a compatibility
  // mirror for old clients' mode. Its read/modify/write is not atomic.
  function saveGeneral(key) {
    if (!storage) return false;
    try {
      let current;
      const raw = storage.getItem(APP_SETTINGS_KEY);
      try { current = raw === null ? {} : JSON.parse(raw); } catch { current = null; }
      if (!current || typeof current !== 'object' || Array.isArray(current)) {
        if (key !== 'offlineOnly') return false;
        current = { hideAdult: true }; // preserve fail-closed family fallback
      }
      // Retired background-noise options were not music preferences. Drop only
      // those fields on an ordinary write, preserving other settings and explicit
      // music choices. Initial load never rewrites another tab’s settings.
      const { ambientEnabled: _retiredNoiseEnabled, ambientVolume: _retiredNoiseVolume, ...kept } = current;
      storage.setItem(APP_SETTINGS_KEY, JSON.stringify({ ...kept, [key]: state[key] }));
      return JSON.parse(storage.getItem(APP_SETTINGS_KEY) || '{}')[key] === state[key];
    } catch { return false; }
  }

  function writeOffline(value) {
    const token = value ? '1' : '0';
    try {
      storage.setItem(OFFLINE_KEY, token);
      if (storage.getItem(OFFLINE_KEY) !== token) throw Error('Not confirmed');
      localOfflineChoice = false;
      state = { ...state, offlineOnly: value };
      saveGeneral('offlineOnly'); // never an authority for upgraded clients once chosen
    } catch {
      localOfflineChoice = true;
      state = { ...state, offlineOnly: true };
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

  if (storage) {
    try { state = sanitizeSettings(readLegacy()); } catch { /* syncFamily fails closed below */ }
  }
  syncFamily(true);
  readOfflineOnly();

  return {
    get() {
      return { ...state };
    },
    syncFamilyFromStorage: syncFamily,
    // Update preflight is stricter than normal rendering: the protective fallback
    // "true" on unavailable storage is not evidence that the next page can restore it.
    confirmedFamilyForReload() {
      if (!writeConfirmed || localHold) return null;
      try {
        const token=storage.getItem(FAMILY_KEY);
        if(token!==null && token!=='0' && token!=='1') return null;
        return readFamily();
      } catch { return null; }
    },
    readOfflineOnly,
    offlineWriteConfirmed: () => !localOfflineChoice,
    familyWriteConfirmed: () => writeConfirmed,
    generalWriteConfirmed: () => generalConfirmed,
    set(key, value) {
      if (!Object.hasOwn(DEFAULT_APP_SETTINGS, key)) return this.get();
      const next = key.endsWith('Volume') ? sanitizeVolume(value, state[key]) : Boolean(value);
      if (key === 'hideAdult') return writeFamily(next);
      if (key === 'offlineOnly') {
        writeOffline(next); // even an explicit OFF matching a legacy default becomes authoritative
      } else {
        if (state[key] === next && generalConfirmed) return this.get();
        const previous = state;
        state = { ...state, [key]: next };
        generalConfirmed = saveGeneral(key);
        if (!generalConfirmed) {
          try { state = { ...previous, [key]: sanitizeSettings(readLegacy())[key] }; } catch { state = previous; }
        }
      }
      notify();
      return this.get();
    },
    toggle(key) {
      if (!Object.hasOwn(DEFAULT_APP_SETTINGS, key) || key.endsWith('Volume')) return this.get();
      return this.set(key, !state[key]);
    },
    reset() {
      state = { ...DEFAULT_APP_SETTINGS };
      writeOffline(false);
      try { storage?.setItem(APP_SETTINGS_KEY, JSON.stringify(state)); } catch { /* optional */ }
      return writeFamily(false);
    },
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
