import {documentWriteAllowed} from './content-provider.js?v=101';
const STORAGE_KEY = 'alias-diagnostics-v1';
const MAX_ENTRIES = 40;
const listeners = new Set();

function readStored() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-MAX_ENTRIES) : [];
  } catch {
    return [];
  }
}

let entries = readStored();

function persist() {
  try {
    if (!documentWriteAllowed()) return;
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Diagnostics storage is optional
  }
}

/**
 * Record a sanitized technical diagnostic entry without storing player names or words.
 */
export function recordDiagnostic(kind, detail = {}) {
  const entry = {
    at: new Date().toISOString(),
    kind: String(kind || 'error'),
    code: detail.code ? String(detail.code) : null,
    message: String(detail.message || 'Unknown error').slice(0, 240),
    view: detail.view ? String(detail.view) : null,
    phase: detail.phase ? String(detail.phase) : null
  };
  entries = [...entries.slice(-(MAX_ENTRIES - 1)), entry];
  persist();
  for (const listener of listeners) {
    try {
      listener(entry, entries);
    } catch {
      // Ignore subscriber errors
    }
  }
  return entry;
}

export function getDiagnostics() {
  return [...entries];
}

export function clearDiagnostics() {
  entries = [];
  persist();
}

export function subscribeDiagnostics(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Attach global window error handlers once for technical crash/bug visibility. */
export function installGlobalDiagnostics(getContext) {
  if (typeof window === 'undefined' || window.__aliasDiagnosticsInstalled) return;
  window.__aliasDiagnosticsInstalled = true;
  window.addEventListener('error', event => {
    const ctx = getContext?.() || {};
    recordDiagnostic('window-error', {
      message: event.error?.message || event.message || 'Script error',
      ...ctx
    });
  });
  window.addEventListener('unhandledrejection', event => {
    const ctx = getContext?.() || {};
    const reason = event.reason;
    recordDiagnostic('unhandled-rejection', {
      code: reason?.code || null,
      message: reason?.message || String(reason || 'Unhandled rejection'),
      ...ctx
    });
  });
}
