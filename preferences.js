let theme = document.documentElement.dataset.theme || 'dark';
let soundEnabled = true;
try { soundEnabled = localStorage.getItem('alias-sound') !== 'off'; } catch { /* Defaults are usable without storage. */ }
let audioContext;
let masterGain;

const icon = enabled => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/>${enabled ? '<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>' : '<path d="m16 9 5 6m0-6-5 6"/>'}</svg>`;
const themeIcon = isDark => isDark
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.5A8.5 8.5 0 0 1 9.5 3.8a8.5 8.5 0 1 0 10.7 10.7Z"/></svg>';

export function renderPreferences() {
  return `<button class="sd-icon-btn" type="button" data-action="toggle-theme" aria-label="${theme === 'dark' ? 'Включить дневное небо' : 'Включить ночное небо'}" title="Сменить время суток">${themeIcon(theme === 'dark')}</button><button class="sd-icon-btn" type="button" data-action="toggle-sound" aria-label="${soundEnabled ? 'Выключить звуки' : 'Включить звуки'}" aria-pressed="${soundEnabled}" title="${soundEnabled ? 'Звук включён' : 'Звук выключен'}">${icon(soundEnabled)}</button>`;
}

export function unlockAudio() {
  if (!soundEnabled) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (!masterGain) {
      masterGain = audioContext.createGain();
      masterGain.connect(audioContext.destination);
    }
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  } catch { /* Audio is optional. */ }
}

// Crisp 16-bit Stardew wooden-marimba and winter chime synth (offline, zero files)
const melodies = {
  tap: [
    { f: 480, slideTo: 320, d: 0, dur: 0.045, type: 'triangle', gain: 0.065 }
  ],
  swoosh: [
    { f: 290, slideTo: 520, d: 0, dur: 0.065, type: 'triangle', gain: 0.045 }
  ],
  correct: [
    { f: 523.25, d: 0, dur: 0.085, type: 'triangle', gain: 0.07 },
    { f: 659.25, d: 0.048, dur: 0.11, type: 'triangle', gain: 0.065 },
    { f: 1046.5, d: 0.095, dur: 0.17, type: 'sine', gain: 0.055 }
  ],
  streak: [
    { f: 659.25, d: 0, dur: 0.085, type: 'triangle', gain: 0.065 },
    { f: 783.99, d: 0.045, dur: 0.10, type: 'triangle', gain: 0.065 },
    { f: 987.77, d: 0.09, dur: 0.12, type: 'sine', gain: 0.06 },
    { f: 1318.5, d: 0.135, dur: 0.21, type: 'sine', gain: 0.06 }
  ],
  skip: [
    { f: 310, slideTo: 205, d: 0, dur: 0.09, type: 'triangle', gain: 0.065 },
    { f: 233.08, d: 0.045, dur: 0.11, type: 'sine', gain: 0.045 }
  ],
  bell: [
    { f: 1174.66, d: 0, dur: 0.12, type: 'sine', gain: 0.05 },
    { f: 1567.98, d: 0.045, dur: 0.15, type: 'sine', gain: 0.05 },
    { f: 2093.0, d: 0.09, dur: 0.24, type: 'sine', gain: 0.04 }
  ],
  tick: [
    { f: 880, d: 0, dur: 0.075, type: 'triangle', gain: 0.055 },
    { f: 1760, d: 0, dur: 0.05, type: 'sine', gain: 0.02 }
  ],
  urgent: [
    { f: 620, slideTo: 540, d: 0, dur: 0.04, type: 'triangle', gain: 0.032 }
  ],
  go: [
    { f: 587.33, d: 0, dur: 0.1, type: 'triangle', gain: 0.065 },
    { f: 880, d: 0.055, dur: 0.14, type: 'triangle', gain: 0.065 },
    { f: 1174.66, d: 0.11, dur: 0.25, type: 'sine', gain: 0.06 }
  ],
  time: [
    { f: 987.77, d: 0, dur: 0.14, type: 'triangle', gain: 0.07 },
    { f: 739.99, d: 0.11, dur: 0.16, type: 'triangle', gain: 0.06 },
    { f: 587.33, d: 0.22, dur: 0.28, type: 'sine', gain: 0.055 }
  ],
  win: [
    { f: 523.25, d: 0, dur: 0.14, type: 'triangle', gain: 0.065 },
    { f: 659.25, d: 0.08, dur: 0.16, type: 'triangle', gain: 0.065 },
    { f: 783.99, d: 0.16, dur: 0.2, type: 'sine', gain: 0.065 },
    { f: 1046.5, d: 0.24, dur: 0.34, type: 'sine', gain: 0.07 },
    { f: 1567.98, d: 0.32, dur: 0.38, type: 'sine', gain: 0.045 }
  ],
  turn: [
    { f: 523.25, d: 0, dur: 0.09, type: 'triangle', gain: 0.06 },
    { f: 783.99, d: 0.07, dur: 0.16, type: 'sine', gain: 0.055 }
  ]
};

export function playSound(kind = 'tap') {
  if (!soundEnabled || document.hidden) return;
  unlockAudio();
  if (!audioContext) return;
  const context = audioContext;
  const play = () => {
    if (!soundEnabled || context.state !== 'running') return;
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
      gain.gain.linearRampToValueAtTime(note.gain ?? 0.06, now + note.d + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + note.d + note.dur);
      oscillator.connect(gain).connect(masterGain);
      oscillator.start(now + note.d);
      oscillator.stop(now + note.d + note.dur + 0.02);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    }
  };
  if (context.state === 'suspended') context.resume().then(play).catch(() => {});
  else play();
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
    soundEnabled = !soundEnabled;
    if (masterGain && audioContext) {
      masterGain.gain.setValueAtTime(soundEnabled ? 1 : 0, audioContext.currentTime);
    }
    try { localStorage.setItem('alias-sound', soundEnabled ? 'on' : 'off'); } catch { /* Optional preference. */ }
  }
  for (const holder of document.querySelectorAll('.preference-buttons')) {
    holder.innerHTML = renderPreferences();
  }
  playSound('tap');
}
