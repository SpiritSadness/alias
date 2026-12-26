const SCROLL_SELECTORS = ['.unify-game-cards','.extra-stage','.extra-body','.setup-wizard','.wizard-panel', '.wizard-scroll', '.library-panel', '.word-review-list', '.alias-review-content', '.category-options', '.dan-dossier', '.dan-paper'];
const DETAILS_SELECTORS = ['.setup-more', '.review-box', '.last-history', '.round-history'];

/** Compute a stable screen identifier so same-screen re-renders preserve scroll while navigation resets to top. */
export function getScreenScrollKey(view, game, staleWindow, setupStep) {
  if (staleWindow) return 'stale';
  if (view === 'setup') return `setup:${setupStep || 0}`;
  if (view === 'game') {
    if (['roundTie','roundFinished'].includes(game?.phase)) return `game:round-final:${game.roundNumber||1}`;
    if (['finished','gameTie'].includes(game?.phase)) return 'game:target-final';
    return `game:${game?.phase || 'none'}`;
  }
  return String(view || 'home');
}

/** Capture window scroll, nested container scroll positions, and open <details> state before innerHTML replacement. */
export function captureUiViewport(root, win = globalThis.window) {
  if (!root) return null;
  const containers = {};
  for (const sel of SCROLL_SELECTORS) {
    const el = root.querySelector?.(sel);
    if (el) {
      const limit=Math.max(0,el.scrollHeight-el.clientHeight);
      containers[sel] = {top:el.scrollTop||0,left:el.scrollLeft||0};
      if(sel==='.extra-stage'&&limit>4&&limit-el.scrollTop<3)containers[sel].bottomAnchored=true;
    }
  }
  const openDetails = {};
  for (const sel of DETAILS_SELECTORS) {
    const el = root.querySelector?.(sel);
    if (el) openDetails[sel] = Boolean(el.open);
  }
  return {
    windowX: win?.scrollX || 0,
    windowY: win?.scrollY || 0,
    containers,
    openDetails
  };
}

/** Restore preserved scroll & <details> state when remaining on the same screen, or reset cleanly on screen transitions. */
export function restoreUiViewport(root, snapshot, { sameScreen = false, revealSelector = null, win = globalThis.window } = {}) {
  if (!root) return;
  if (!sameScreen || !snapshot) {
    win?.scrollTo?.(0, 0);
    return;
  }
  for (const [sel, isOpen] of Object.entries(snapshot.openDetails || {})) {
    const el = root.querySelector?.(sel);
    if (el) el.open = Boolean(isOpen);
  }
  for (const [sel, pos] of Object.entries(snapshot.containers || {})) {
    const el = root.querySelector?.(sel);
    if (el) {
      el.scrollTop = pos.bottomAnchored ? Math.max(0,el.scrollHeight-el.clientHeight) : pos.top;
      el.scrollLeft = pos.left;
    }
  }
  win?.scrollTo?.(snapshot.windowX || 0, snapshot.windowY || 0);
  if (revealSelector) {
    root.querySelector?.(revealSelector)?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  }
}
