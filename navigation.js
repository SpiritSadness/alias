import {EXTRA_META} from './src/games/extra/meta.js?v=97';
export function createNavigation(initialView, onChange, closeOverlay, onRoot, initialStep = 0, options = {}) {
  let current = initialView;
  let currentStep = initialStep;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isGestureBlocked = typeof options?.isGestureBlocked === 'function' ? options.isGestureBlocked : () => false;

  const VALID_SCREENS = ['unify', 'home', 'setup', 'game', 'stats', 'words', 'tod-setup', 'tod-play', 'never-setup', 'never-play','danetki',...EXTRA_META.map(meta=>meta.view)];

  const set = (screen, replace = false, step = currentStep) => {
    history[replace ? 'replaceState' : 'pushState'](
      { alias: true, screen, step: screen === 'setup' ? step : null },
      '',
      `#${screen}`
    );
  };

  if (!history.state?.alias) {
    set(standalone ? 'root' : 'unify', true);
    if (standalone) set('unify');
    if (initialView !== 'unify' && VALID_SCREENS.includes(initialView)) {
      set(initialView, false, initialStep);
    }
  } else {
    set(initialView, true);
  }

  let acceptedTarget = null;
  window.addEventListener('popstate', event => {
    if (closeOverlay()) {
      set(current, false, currentStep);
      return;
    }
    const target = event.state?.screen;
    const replay = acceptedTarget!==null && acceptedTarget===target;
    acceptedTarget=null;
    if(!replay && (target==='root' || VALID_SCREENS.includes(target)) &&
       options.interceptBack?.(target,()=>{acceptedTarget=target;history.back();})) {
      set(current,false,currentStep);
      return;
    }
    if (event.state?.screen === 'root') {
      set('unify', false, 0);
      current = 'unify';
      onChange('unify');
      onRoot();
      return;
    }
    if (!event.state?.alias || !VALID_SCREENS.includes(event.state.screen)) return;
    current = event.state.screen;
    if (current === 'setup') {
      currentStep = Number.isInteger(event.state.step) ? Math.min(2, Math.max(0, event.state.step)) : 0;
    }
    onChange(current, currentStep);
  });

  let touch = null;
  document.addEventListener('pointerdown', event => {
    if (
      event.pointerType !== 'touch' ||
      isGestureBlocked() ||
      event.target.closest('input,select,button,a,summary,dialog,.word-card,.deck-area,.playing-layout,.tod-wheel-wrap')
    ) return;
    touch = { x: event.clientX, y: event.clientY, time: Date.now() };
  }, { passive: true });
  document.addEventListener('pointercancel', () => { touch = null; });
  document.addEventListener('pointerup', event => {
    if (!touch) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    const valid = Date.now() - touch.time < 850 && Math.abs(dx) > 85 && Math.abs(dx) > Math.abs(dy) * 1.8;
    const edge = dx > 0 ? touch.x < 45 : touch.x > innerWidth - 45;
    touch = null;
    if (!valid || !edge) return;
    if (dx > 0) {
      if (!closeOverlay()) history.back();
    } else {
      history.forward();
    }
  }, { passive: true });

  return {
    sync(view, step = 0) {
      if (view === current && (view !== 'setup' || step === currentStep)) return;
      if (view === 'setup' && current === 'setup') {
        currentStep = step;
        set('setup', true, step);
        return;
      }
      currentStep = step;
      set(view, view === 'unify');
      current = view;
    },
    back() {
      if (!closeOverlay()) history.back();
    }
  };
}
