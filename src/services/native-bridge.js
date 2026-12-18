/**
 * Lightweight optional bridge for Capacitor Android runtime (back button, haptics, native info).
 * Safely no-ops when running in a standard mobile or desktop browser.
 */
export function isCapacitorNative(win = typeof window !== 'undefined' ? window : null) {
  return Boolean(win?.Capacitor?.isNativePlatform?.());
}

export function getCapacitorPlugin(name, win = typeof window !== 'undefined' ? window : null) {
  return win?.Capacitor?.Plugins?.[name] || null;
}

export function bindNativeBackButton({
  win = typeof window !== 'undefined' ? window : null,
  getView = () => 'unify',
  isModalOpen = () => false,
  closeModal = () => false,
  handleBack = () => {}
} = {}) {
  const appPlugin = getCapacitorPlugin('App', win);
  if (!appPlugin || typeof appPlugin.addListener !== 'function') {
    return () => {};
  }

  let handle = null;
  Promise.resolve(
    appPlugin.addListener('backButton', ({ canGoBack } = {}) => {
      if (isModalOpen()) {
        closeModal();
        return;
      }
      const view = getView();
      if (view === 'unify') {
        if (typeof appPlugin.minimizeApp === 'function') appPlugin.minimizeApp();
        else appPlugin.exitApp?.();
        return;
      }
      handleBack(view, Boolean(canGoBack));
    })
  )
    .then(listener => { handle = listener; })
    .catch(() => {});

  return () => {
    handle?.remove?.().catch?.(() => {});
  };
}
