/**
 * Motion choreography, 3D card tilt physics, score popups, deck bounce, and tactile haptics.
 */

export function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function triggerHaptic(kind = 'tap') {
  try {
    const rawSettings = localStorage.getItem('unify-app-settings-v1');
    if (rawSettings) {
      const parsed = JSON.parse(rawSettings);
      if (parsed && parsed.hapticsEnabled === false) return;
    } else if (localStorage.getItem('alias-sound') === 'off') {
      return;
    }
    const capHaptics = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.Haptics : null;
    if (capHaptics?.impact) {
      const style = ['correct', 'win', 'time'].includes(kind) ? 'MEDIUM' : 'LIGHT';
      capHaptics.impact({ style }).catch(() => {});
      return;
    }
    if (typeof navigator.vibrate !== 'function') return;
    const patterns = {
      tap: 10,
      correct: [12, 22, 16],
      skip: 18,
      time: [28, 35, 28],
      win: [18, 28, 18, 28, 36]
    };
    navigator.vibrate(patterns[kind] ?? 10);
  } catch {
    // Haptics are optional
  }
}

export function bind3dTilt(element, { maxTilt = 6, scale = 1.0 } = {}) {
  if (!element || prefersReducedMotion()) return () => {};

  const setTilt = (rx, ry, gx = 50, gy = 50, active = false) => {
    element.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    element.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    element.style.setProperty('--gx', `${gx.toFixed(1)}%`);
    element.style.setProperty('--gy', `${gy.toFixed(1)}%`);
    element.style.setProperty('--tilt-scale', active ? String(scale) : '1');
  };

  const onMove = event => {
    if (element.classList.contains('is-dragging')) return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    const rx = -ny * maxTilt;
    const ry = nx * maxTilt;
    const gx = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const gy = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setTilt(rx, ry, gx, gy, true);
  };

  const onLeave = () => setTilt(0, 0, 50, 35, false);

  element.addEventListener('pointermove', onMove, { passive: true });
  element.addEventListener('pointerleave', onLeave, { passive: true });
  element.addEventListener('pointercancel', onLeave, { passive: true });

  return () => {
    element.removeEventListener('pointermove', onMove);
    element.removeEventListener('pointerleave', onLeave);
    element.removeEventListener('pointercancel', onLeave);
  };
}

export function animateScreenEnter(container, kind = 'fade') {
  if (!container || prefersReducedMotion() || typeof container.animate !== 'function') return;
  const keyframes = kind === 'step-next'
    ? [
        { opacity: 0, transform: 'translate3d(26px, 0, 0) scale(0.985)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
      ]
    : kind === 'step-prev'
      ? [
          { opacity: 0, transform: 'translate3d(-26px, 0, 0) scale(0.985)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
        ]
      : kind === 'deal'
        ? [
            { opacity: 0, transform: 'translate3d(0, 18px, -30px) scale(0.95)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
          ]
        : [
            { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.985)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
          ];
  container.animate(keyframes, {
    duration: 240,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    fill: 'both'
  });
}

/**
 * Fly a snapshot of the answered word card off-screen while the deck rises underneath.
 */
export function animateWordFlyOut(wordCard, direction = 'right', prevWordText = '') {
  if (!wordCard || prefersReducedMotion() || typeof wordCard.animate !== 'function') return;
  const deck = wordCard.parentElement;
  if (!deck) return;

  const isRight = direction === 'right';
  const flyer = document.createElement('div');
  flyer.className = `sd-panel word-scroll word-card word-card-flyer ${isRight ? 'fly-correct' : 'fly-skip'}`;
  flyer.setAttribute('aria-hidden', 'true');
  const tag = document.createElement('span');
  tag.className = 'fly-badge';
  tag.textContent = isRight ? 'Угадали' : 'Пропуск';
  const wordStrong = document.createElement('strong');
  wordStrong.className = 'w-main';
  wordStrong.textContent = prevWordText || wordCard.querySelector('strong')?.textContent || '';
  flyer.append(tag, wordStrong);
  deck.appendChild(flyer);

  const tx = isRight ? 280 : -280;
  const rz = isRight ? 12 : -12;
  const anim = flyer.animate(
    [
      { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)' },
      { opacity: 0, transform: `translate3d(${tx}px, -32px, 0) rotate(${rz}deg) scale(0.86)` }
    ],
    {
      duration: 215,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards'
    }
  );
  anim.onfinish = () => flyer.remove();
  anim.oncancel = () => flyer.remove();

  wordCard.animate(
    [
      { opacity: 0.72, transform: 'translate3d(0, 12px, 0) scale(0.95)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
    ],
    {
      duration: 185,
      easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)'
    }
  );

  const under = deck.querySelector('.deck-under');
  if (under && typeof under.animate === 'function') {
    under.animate(
      [
        { transform: 'rotate(-1.8deg) translateY(4px) scale(0.985)' },
        { transform: 'rotate(-1.8deg) translateY(0) scale(1)' }
      ],
      { duration: 200, easing: 'ease-out' }
    );
  }
}

/** Floating +1 / -1 popup badge over the anchored score node. */
export function spawnScorePopup(scoreElement, delta) {
  if (!scoreElement || !delta || prefersReducedMotion() || typeof scoreElement.animate !== 'function') return;
  const badge = document.createElement('span');
  badge.className = `score-float ${delta > 0 ? 'is-plus' : 'is-minus'}`;
  badge.textContent = delta > 0 ? `+${delta}` : String(delta);
  scoreElement.appendChild(badge);

  scoreElement.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.18)', offset: 0.35 },
      { transform: 'scale(1)' }
    ],
    { duration: 240, easing: 'ease-out' }
  );

  const anim = badge.animate(
    [
      { opacity: 0, transform: 'translate3d(0, 6px, 0) scale(0.7)' },
      { opacity: 1, transform: 'translate3d(0, -10px, 0) scale(1.08)', offset: 0.28 },
      { opacity: 0, transform: 'translate3d(0, -28px, 0) scale(0.95)' }
    ],
    { duration: 640, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
  );
  anim.onfinish = () => badge.remove();
  anim.oncancel = () => badge.remove();
}

/** Smoothly grow victory standings bars from 0 toward final percentages. */
export function animateScoreBars(container) {
  if (!container || prefersReducedMotion()) return;
  const bars = container.querySelectorAll('.bar-f');
  bars.forEach((bar, index) => {
    const targetWidth = bar.style.width;
    if (!targetWidth || typeof bar.animate !== 'function') return;
    bar.animate(
      [{ width: '4%' }, { width: targetWidth }],
      { duration: 520, delay: 90 + index * 75, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
    );
  });
}

/** Twinkle ripple across the header festive garland bulbs. */
export function pulseGarlandLights(container, originIndex = 4) {
  if (!container || prefersReducedMotion()) return;
  const bulbs = container.querySelectorAll('.garland-bulb');
  bulbs.forEach((bulb, index) => {
    const delay = Math.abs(index - originIndex) * 45;
    bulb.animate(
      [
        { transform: 'scale(1)', filter: 'brightness(1)' },
        { transform: 'scale(1.45)', filter: 'brightness(1.9)', offset: 0.35 },
        { transform: 'scale(1)', filter: 'brightness(1)' }
      ],
      { duration: 480, delay, easing: 'ease-out' }
    );
  });
}
