import { CONTENT_RESET_KEY } from '../services/content-provider.js?v=65r3';

/**
 * Hub, global settings, PWA install, celebrations, sync, and confirmed full-data reset actions.
 */
export async function handleSystemAction({
  action,
  button,
  root,
  sandboxMode,
  appSettings,
  contentProvider,
  partyController,
  wordPool,
  store,
  winterCanvas,
  playSound,
  triggerHaptic,
  isSoundEnabled,
  setAmbientEnabled,
  renderInstallHint,
  handleInstallAction,
  clearAllDatabaseData,
  sanitizeAliasDraftFamily,
  syncSystemRuntime,
  transitionToHub,
  resetLocalUiState,
  setResetDataConfirm,
  setView,
  showToast,
  render
}) {
  if (action === 'celebrate-unify') {
    winterCanvas.burstCelebration(34);
    playSound('bell');
    const hero = root.querySelector('.unify-hero');
    if (hero && typeof hero.animate === 'function') {
      hero.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
        { duration: 280, easing: 'ease-out' }
      );
    }
    return true;
  }
  if (action === 'open-unify-settings') {
    setResetDataConfirm(false);
    render(true);
    root.querySelector('#unify-settings-dialog')?.showModal();
    return true;
  }
  if (action === 'ask-reset-app-data' || action === 'cancel-reset-app-data') {
    const plusWasOpen = Boolean(root.querySelector('#unify-settings-dialog .unify-plus-box')?.open);
    setResetDataConfirm(action === 'ask-reset-app-data');
    render(true);
    const dlg = root.querySelector('#unify-settings-dialog');
    const plusBox = dlg?.querySelector('.unify-plus-box');
    if (plusBox && plusWasOpen) plusBox.open = true;
    dlg?.showModal();
    return true;
  }
  if (action === 'confirm-reset-app-data') {
    const warn = msg => {
      setResetDataConfirm(true);
      render(true);
      const dlg = root.querySelector('#unify-settings-dialog');
      const confirm = dlg?.querySelector('.unify-reset-confirm');
      if (confirm) {
        const warning = document.createElement('p');
        warning.textContent = msg;
        confirm.prepend(warning); // keep the reason readable after the toast fades
        confirm.querySelector('[data-action="confirm-reset-app-data"]').textContent = 'Повторить сброс';
      }
      if (dlg && !dlg.open) dlg.showModal();
      showToast(msg);
      return true;
    };
    let finish;
    try {
      // Write + read back before the *first* irreversible operation, including IndexedDB.
      finish = contentProvider.beginReset();
    } catch {
      return warn('Сброс не начат: не удалось подтвердить доступ к хранилищу. Данные не удалялись. Проверьте доступ и повторите.');
    }
    setResetDataConfirm(false);
    try {
      finish.assertOwned();
      if (!sandboxMode) {
        await clearAllDatabaseData();
        finish.assertOwned();
        const storage = window.localStorage;
        for (const key of Object.keys(storage)) {
          if (key !== CONTENT_RESET_KEY && (key.startsWith('alias-') || key.startsWith('unify-'))) {
            storage.removeItem(key);
            if (storage.getItem(key) !== null) throw new Error('reset-remove-unconfirmed');
          }
        }
      }
      appSettings.reset();
      partyController.resetAll();
      wordPool.replaceSeen(new Set());
      resetLocalUiState();
      store.resetAllState();
      setView('unify');
      finish();
    } catch {
      finish(false);
      return warn('Завершение сброса не подтверждено. Часть данных могла быть удалена. Проверьте доступ к хранилищу и повторите.');
    }
    transitionToHub();
    syncSystemRuntime();
    root.querySelector('#unify-settings-dialog')?.close();
    render(true);
    showToast('Все локальные данные удалены');
    return true;
  }
  if (action === 'toggle-app-setting') {
    const plusWasOpen = Boolean(root.querySelector('#unify-settings-dialog .unify-plus-box')?.open);
    const key = button.dataset.setting;
    // Even if another window changed the flag after this button was painted,
    // a button shown as off requests ON; it must never silently turn it off.
    const displayed = (key === 'hideAdult' || key === 'offlineOnly') ? button.getAttribute?.('aria-pressed') : null;
    const next = displayed === 'true' || displayed === 'false'
      ? appSettings.set(key, displayed !== 'true') : appSettings.toggle(key);
    if (key === 'hideAdult') {
      sanitizeAliasDraftFamily();
      partyController.enforceFamilyFilter();
      showToast(appSettings.familyWriteConfirmed()
        ? (next.hideAdult ? 'Семейный режим: темы 18+ скрыты' : 'Темы 18+ снова доступны')
        : 'Не удалось сохранить выбор. В этой вкладке темы 18+ скрыты; после перезапуска проверьте настройку.');
    } else if (key === 'ambientEnabled') {
      setAmbientEnabled(next.ambientEnabled);
      if (next.ambientEnabled && !isSoundEnabled()) {
        showToast('Включите звук, чтобы слышать фоновый уют');
      }
    } else if (key === 'offlineOnly') {
      contentProvider?.syncSetting?.();
      const choice = appSettings.readOfflineOnly();
      if (!appSettings.offlineWriteConfirmed()) {
        const failed = displayed === 'true' ? 'Не удалось сохранить авто-режим.' : 'Не удалось сохранить «Только офлайн».';
        showToast(failed + ' Только в этой вкладке запросы отключены. После повторного открытия проверьте настройку.');
      } else {
        showToast(choice === null || choice !== next.offlineOnly
          ? 'Не удалось подтвердить режим сети. Пока используем только локальные карточки.'
          : choice ? 'Режим: только офлайн' : 'Авто-режим: подстраиваемся под сеть');
      }
    } else if (key === 'hapticsEnabled' && next.hapticsEnabled) {
      triggerHaptic('tap');
    }
    syncSystemRuntime();
    render(true);
    const dlg = root.querySelector('#unify-settings-dialog');
    const plusBox = dlg?.querySelector('.unify-plus-box');
    if (plusBox && plusWasOpen) plusBox.open = true;
    dlg?.showModal();
    return true;
  }
  if (action === 'open-unify-info') {
    const panel = root.querySelector('#unify-install-panel');
    if (panel) panel.innerHTML = renderInstallHint();
    root.querySelector('#unify-info-dialog')?.showModal();
    return true;
  }
  if (action === 'open-info') {
    const panel = root.querySelector('#install-panel');
    if (panel) panel.innerHTML = renderInstallHint();
    root.querySelector('#info-dialog')?.showModal();
    return true;
  }
  if (action === 'celebrate-sign') {
    winterCanvas.burstAt(0.5, 0.22, 'gold', 26);
    playSound('bell');
    const sign = root.querySelector('.wood-sign');
    if (sign && typeof sign.animate === 'function') {
      sign.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-1.8deg)' }, { transform: 'rotate(1.6deg)' }, { transform: 'rotate(0deg)' }],
        { duration: 320, easing: 'ease-out' }
      );
    }
    return true;
  }
  if (action === 'celebrate-burst') {
    winterCanvas.burstCelebration(60);
    playSound('win');
    triggerHaptic('win');
    return true;
  }
  if (action === 'sync-game') {
    const synced = await store.syncLatestGame();
    setView(synced ? 'game' : 'home');
    render(true);
    return true;
  }
  if (action.startsWith('install-')) {
    handleInstallAction(action);
    return true;
  }
  return false;
}
