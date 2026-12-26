import { prefersReducedMotion } from './motion.js?v=101';

/**
 * Bind natural horizontal drag/swipe gestures to the active #word-card so players
 * can either flick words right (+1) / left (skip) or tap buttons seamlessly.
 */
export function bindWordDeckSwipe({ card, isEnabled, onSwipe }) {
  if (!card) return () => {};

  let drag = null;
  const THRESHOLD_PX = 76;

  function resetCardTransform(animate = true) {
    card.classList.remove('is-dragging', 'drag-correct', 'drag-skip');
    card.style.removeProperty('--drag-x');
    card.style.removeProperty('--drag-rot');
    card.style.removeProperty('--drag-tilt-y');
    card.style.removeProperty('--drag-progress');
    if (animate && !prefersReducedMotion() && typeof card.animate === 'function') {
      card.animate(
        [
          { transform: card.style.transform || 'translate3d(0,0,0)' },
          { transform: 'translate3d(0,0,0) rotateZ(0deg) rotateY(0deg)' }
        ],
        { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
    card.style.transform = '';
  }

  function onPointerDown(event) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (!isEnabled() || event.target.closest('button, a, input, select')) return;
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dx: 0,
      dy: 0,
      active: false,
      startedAt: performance.now()
    };
    try {
      card.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture
    }
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    drag.dx = dx;
    drag.dy = dy;

    if (!drag.active) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        drag = null;
        return;
      }
      drag.active = true;
      card.classList.add('is-dragging');
    }

    const clamped = Math.max(-180, Math.min(180, dx));
    const progress = Math.min(1, Math.abs(clamped) / THRESHOLD_PX);
    const rotZ = clamped * 0.065;
    const tiltY = -clamped * 0.08;
    card.style.setProperty('--drag-progress', progress.toFixed(2));
    card.classList.toggle('drag-correct', clamped > 16);
    card.classList.toggle('drag-skip', clamped < -16);
    card.style.transform = `translate3d(${clamped}px, ${Math.abs(clamped) * -0.06}px, 14px) rotateZ(${rotZ.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
  }

  function onPointerEnd(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const current = drag;
    drag = null;
    try {
      if (card.hasPointerCapture(event.pointerId)) {
        card.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }

    if (!current.active) return;

    const elapsed = Math.max(16, performance.now() - current.startedAt);
    const velocity = Math.abs(current.dx) / elapsed;
    const triggered = Math.abs(current.dx) >= THRESHOLD_PX || (velocity > 0.55 && Math.abs(current.dx) > 42);

    if (triggered && isEnabled()) {
      const direction = current.dx > 0 ? 'right' : 'left';
      resetCardTransform(false);
      onSwipe(direction);
    } else {
      resetCardTransform(true);
    }
  }

  card.addEventListener('pointerdown', onPointerDown);
  card.addEventListener('pointermove', onPointerMove);
  card.addEventListener('pointerup', onPointerEnd);
  card.addEventListener('pointercancel', onPointerEnd);

  return () => {
    card.removeEventListener('pointerdown', onPointerDown);
    card.removeEventListener('pointermove', onPointerMove);
    card.removeEventListener('pointerup', onPointerEnd);
    card.removeEventListener('pointercancel', onPointerEnd);
  };
}
