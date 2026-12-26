import { createUiSoundPlayer, uiSoundFamily } from './src/services/ui-sounds.js?v=101';
let theme = (typeof document !== 'undefined' ? document.documentElement?.dataset?.theme : '') || 'dark';
let soundEnabled = true;
let localSoundOverride = false;
try { soundEnabled = localStorage.getItem('alias-sound') !== 'off'; } catch { /* Defaults are usable without storage. */ }
let audioContext;
let masterGain;
let buttonGain, effectsGain;
let volumes = { masterVolume: 70, buttonVolume: 25, effectsVolume: 55 };
const ACTIVE_MASTER_GAIN = 2.4;
const uiSound = createUiSoundPlayer({
  available: () => soundEnabled && volumes.masterVolume > 0 && volumes.buttonVolume > 0 &&
    typeof document !== 'undefined' && !document.hidden
});
// Request existing resources by pinned, same-origin paths. No AudioContext is
// created just for preloading; normal autoplay policy still applies.
if (typeof window !== 'undefined' && /^https?:$/.test(window.location?.protocol || '')) uiSound.preload();

function ramp(param, value, seconds = 0.08) {
  const now = audioContext.currentTime;
  param.cancelScheduledValues?.(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(value, now + seconds);
}

export function setAudioVolumes(settings = {}) {
  for (const key of Object.keys(volumes)) {
    if (typeof settings[key] === 'number' && Number.isFinite(settings[key])) volumes[key] = Math.min(100, Math.max(0, settings[key]));
  }
  if (!volumes.masterVolume || !volumes.buttonVolume) uiSound.stop();
  if (!audioContext || !masterGain) return;
  ramp(masterGain.gain, soundEnabled ? ACTIVE_MASTER_GAIN * (volumes.masterVolume / 100) ** 2 : 0);
  ramp(buttonGain.gain, (volumes.buttonVolume / 100) ** 2);
  ramp(effectsGain.gain, (volumes.effectsVolume / 100) ** 2);
}

const icon = enabled => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/>${enabled ? '<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>' : '<path d="m16 9 5 6m0-6-5 6"/>'}</svg>`;
const themeIcon = isDark => isDark
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.5A8.5 8.5 0 0 1 9.5 3.8a8.5 8.5 0 1 0 10.7 10.7Z"/></svg>';

export function isSoundEnabled() {
  return soundEnabled;
}

export function renderSoundSvg(enabled = soundEnabled) {
  return icon(enabled);
}

export function renderPreferences(slot = 'both') {
  const themeButton = `<button class="sd-icon-btn" type="button" data-action="toggle-theme" aria-label="${theme === 'dark' ? 'Включить дневное небо' : 'Включить ночное небо'}" title="Сменить время суток">${themeIcon(theme === 'dark')}</button>`;
  const soundButton = `<button class="sd-icon-btn" type="button" data-action="toggle-sound" aria-label="${soundEnabled ? 'Выключить звуки' : 'Включить звуки'}" aria-pressed="${soundEnabled}" title="${soundEnabled ? 'Звук включён' : 'Звук выключен'}">${icon(soundEnabled)}</button>`;
  return slot === 'theme' ? themeButton : slot === 'sound' ? soundButton : themeButton + soundButton;
}

export function unlockAudio() {
  if (!soundEnabled) return;
  try {
    if (audioContext?.state === 'closed') { uiSound.stop(); audioContext = null; masterGain = null; buttonGain = effectsGain = null; }
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (!masterGain) {
      masterGain = audioContext.createGain();
      masterGain.gain.setValueAtTime(soundEnabled ? ACTIVE_MASTER_GAIN * (volumes.masterVolume / 100) ** 2 : 0, audioContext.currentTime);
      if (typeof audioContext.createDynamicsCompressor === 'function') {
        const compressor = audioContext.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-6, audioContext.currentTime);
        compressor.knee.setValueAtTime(6, audioContext.currentTime);
        compressor.ratio.setValueAtTime(12, audioContext.currentTime);
        compressor.attack.setValueAtTime(0.002, audioContext.currentTime);
        compressor.release.setValueAtTime(0.09, audioContext.currentTime);
        masterGain.connect(compressor).connect(audioContext.destination);
      } else {
        masterGain.connect(audioContext.destination);
      }
    }
    if (!buttonGain) {
      buttonGain = audioContext.createGain(); effectsGain = audioContext.createGain();
      buttonGain.gain.setValueAtTime((volumes.buttonVolume / 100) ** 2, audioContext.currentTime);
      effectsGain.gain.setValueAtTime((volumes.effectsVolume / 100) ** 2, audioContext.currentTime);
      buttonGain.connect(masterGain); effectsGain.connect(masterGain);
    }
    if (['suspended', 'interrupted'].includes(audioContext.state)) audioContext.resume().catch(() => {});
  } catch { /* Audio is optional. */ }
}

// Crisp 16-bit Stardew wooden-marimba and winter chime synth boosted & limited for mobile speakers
const melodies = {
  tap: [
    { f: 480, slideTo: 320, d: 0, dur: 0.05, type: 'triangle', gain: 0.24 },
    { f: 960, slideTo: 620, d: 0, dur: 0.038, type: 'sine', gain: 0.16 }
  ],
  swoosh: [
    { f: 360, slideTo: 760, d: 0, dur: 0.075, type: 'triangle', gain: 0.22 },
    { f: 720, slideTo: 1320, d: 0.005, dur: 0.065, type: 'sine', gain: 0.15 }
  ],
  correct: [
    { f: 523.25, d: 0, dur: 0.095, type: 'triangle', gain: 0.28 },
    { f: 659.25, d: 0.045, dur: 0.12, type: 'triangle', gain: 0.28 },
    { f: 1046.5, d: 0.09, dur: 0.19, type: 'triangle', gain: 0.30 },
    { f: 1567.98, d: 0.115, dur: 0.16, type: 'sine', gain: 0.18 }
  ],
  streak: [
    { f: 659.25, d: 0, dur: 0.09, type: 'triangle', gain: 0.28 },
    { f: 783.99, d: 0.045, dur: 0.11, type: 'triangle', gain: 0.28 },
    { f: 1046.5, d: 0.09, dur: 0.14, type: 'triangle', gain: 0.28 },
    { f: 1318.51, d: 0.135, dur: 0.23, type: 'sine', gain: 0.30 },
    { f: 1975.53, d: 0.155, dur: 0.19, type: 'sine', gain: 0.16 }
  ],
  skip: [
    { f: 360, slideTo: 225, d: 0, dur: 0.10, type: 'triangle', gain: 0.26 },
    { f: 720, slideTo: 450, d: 0, dur: 0.085, type: 'sine', gain: 0.20 },
    { f: 523.25, slideTo: 392, d: 0.045, dur: 0.12, type: 'triangle', gain: 0.22 }
  ],
  bell: [
    { f: 1174.66, d: 0, dur: 0.14, type: 'triangle', gain: 0.24 },
    { f: 1567.98, d: 0.045, dur: 0.17, type: 'sine', gain: 0.24 },
    { f: 2093.0, d: 0.09, dur: 0.26, type: 'sine', gain: 0.22 }
  ],
  tick: [
    { f: 880, d: 0, dur: 0.095, type: 'triangle', gain: 0.30 },
    { f: 1760, d: 0, dur: 0.075, type: 'sine', gain: 0.22 }
  ],
  urgent: [
    { f: 740, slideTo: 620, d: 0, dur: 0.055, type: 'triangle', gain: 0.22 },
    { f: 1480, slideTo: 1240, d: 0, dur: 0.045, type: 'sine', gain: 0.15 }
  ],
  go: [
    { f: 587.33, d: 0, dur: 0.11, type: 'triangle', gain: 0.30 },
    { f: 880, d: 0.05, dur: 0.15, type: 'triangle', gain: 0.32 },
    { f: 1174.66, d: 0.10, dur: 0.26, type: 'triangle', gain: 0.34 },
    { f: 1760, d: 0.12, dur: 0.22, type: 'sine', gain: 0.20 }
  ],
  time: [
    { f: 987.77, d: 0, dur: 0.15, type: 'triangle', gain: 0.32 },
    { f: 739.99, d: 0.11, dur: 0.18, type: 'triangle', gain: 0.30 },
    { f: 587.33, d: 0.22, dur: 0.30, type: 'triangle', gain: 0.28 },
    { f: 1174.66, d: 0.01, dur: 0.14, type: 'sine', gain: 0.16 }
  ],
  win: [
    { f: 523.25, d: 0, dur: 0.15, type: 'triangle', gain: 0.28 },
    { f: 659.25, d: 0.075, dur: 0.17, type: 'triangle', gain: 0.28 },
    { f: 783.99, d: 0.15, dur: 0.22, type: 'triangle', gain: 0.30 },
    { f: 1046.5, d: 0.23, dur: 0.36, type: 'triangle', gain: 0.34 },
    { f: 1567.98, d: 0.30, dur: 0.40, type: 'sine', gain: 0.24 }
  ],
  turn: [
    { f: 523.25, d: 0, dur: 0.10, type: 'triangle', gain: 0.26 },
    { f: 783.99, d: 0.065, dur: 0.18, type: 'triangle', gain: 0.28 },
    { f: 1046.5, d: 0.09, dur: 0.16, type: 'sine', gain: 0.16 }
  ]
};

// Decorative object hits are gameplay feedback, not interface button taps.
// Reuse the app's established cues and keep their volume independent of UI.
const SCENE_CUE = Object.freeze({
  cat:'tick', snowman:'tick', cabin:'turn', owl:'bell', tree:'bell',
  gifts:'win', clock:'bell', window:'bell', hearth:'swoosh',
  sky:'bell', water:'bell', radio:'turn', campfire:'swoosh'
});
export function playSceneSound(hit) {
  if (!hit || !soundEnabled || volumes.masterVolume === 0 || volumes.effectsVolume === 0) return false;
  const cue = hit.startsWith('player-') ? 'tick' : (SCENE_CUE[hit] || 'tick');
  return playSound(cue, 'effects');
}
export function playSound(kind = 'tap', channel = ['tap','swoosh'].includes(kind) ? 'button' : 'effects') {
  if (!soundEnabled || typeof document === 'undefined' || document.hidden) return;
  unlockAudio();
  if (!audioContext) return;
  const context = audioContext;
  const play = () => {
    if (!soundEnabled || context.state !== 'running' || document.hidden) return false;
    const now = context.currentTime + 0.01;
    for (const note of melodies[kind] || melodies.tap) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = note.type || 'sine';
      oscillator.frequency.setValueAtTime(note.f, now + note.d);
      if (note.slideTo) {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, note.slideTo), now + note.d + note.dur);
      }
      gain.gain.setValueAtTime(0, now + note.d);
      gain.gain.linearRampToValueAtTime(note.gain ?? 0.24, now + note.d + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0012, now + note.d + note.dur);
      oscillator.connect(gain).connect(channel === 'button' ? buttonGain : effectsGain);
      oscillator.start(now + note.d);
      oscillator.stop(now + note.d + note.dur + 0.02);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    }
    return true;
  };
  if (['suspended', 'interrupted'].includes(context.state)) return context.resume().then(play).catch(() => false);
  return play();
}

export function playUiSound(action, button = null) {
  const checked = button?.getAttribute?.('aria-pressed') === 'true' || button?.getAttribute?.('aria-checked') === 'true' || button?.dataset?.current === 'true';
  const family = uiSoundFamily(action, {checked});
  if (!family || !soundEnabled || !volumes.masterVolume || !volumes.buttonVolume ||
      typeof document === 'undefined' || document.hidden) return false;
  unlockAudio();
  if (!audioContext || !buttonGain) return false;
  const result = uiSound.play(family, audioContext, buttonGain);
  uiSound.warm(audioContext);
  return result;
}

export function syncAudioVisibility() {
  if (typeof document !== 'undefined' && !document.hidden && soundEnabled) unlockAudio();
  else uiSound.stop();
}

// A confirmed full data reset removes both persisted keys. Align the live
// appearance and audio with cold-start defaults without recreating those keys.
export function resetLivePreferences() {
  uiSound.stop();
  soundEnabled = true;
  localSoundOverride=false;
  theme = 'dark';
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#182447');
  setAudioVolumes();
}

function applySoundEnabled(enabled) {
  soundEnabled=enabled;
  if (!soundEnabled) uiSound.stop();
  if (masterGain && audioContext) ramp(masterGain.gain,soundEnabled ? ACTIVE_MASTER_GAIN * (volumes.masterVolume / 100) ** 2 : 0);
}
function repaintSoundButtons() {
  for (const btn of document.querySelectorAll('[data-action="toggle-sound"]')) {
    btn.innerHTML = icon(soundEnabled);
    btn.setAttribute('aria-pressed', String(soundEnabled));
    btn.setAttribute('aria-label', soundEnabled ? 'Выключить звуки' : 'Включить звуки');
    btn.title = soundEnabled ? 'Звук включён' : 'Звук выключен';
  }
}
// Read-only synchronization; no replayed click, storage echo, or dialog repaint.
export function syncSoundFromStorage({external=false}={}) {
  if(localSoundOverride&&!external)return false;
  let enabled;
  try { enabled=localStorage.getItem('alias-sound')!=='off'; } catch { return false; }
  // An actual foreign update is newer than an unsaved local choice.
  localSoundOverride=false;
  if(enabled===soundEnabled)return false;
  applySoundEnabled(enabled);
  repaintSoundButtons();
  return true;
}
export function togglePreference(action) {
  if (action === 'toggle-theme') {
    document.documentElement.classList.add('theme-changing');
    theme = theme === 'dark' ? 'light' : 'dark';
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('theme-changing')));
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#182447' : '#4d7cc4');
    try { localStorage.setItem('alias-theme', theme); } catch { /* Optional preference. */ }
  } else {
    applySoundEnabled(!soundEnabled);
    const token=soundEnabled?'on':'off';
    try { localStorage.setItem('alias-sound',token);localSoundOverride=localStorage.getItem('alias-sound')!==token; }
    catch {localSoundOverride=true;}
  }
  for (const holder of document.querySelectorAll('.preference-buttons')) {
    holder.innerHTML = renderPreferences(holder.dataset.preferenceSlot);
  }
  repaintSoundButtons();
  if (soundEnabled) playUiSound(action === 'toggle-sound' || theme === 'light' ? 'ui-switch-on' : 'ui-switch-off');
}
