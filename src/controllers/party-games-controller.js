import { visibleCustomCards } from '../services/family-policy.js?v=82';
import { PARTY_TIMER_SECONDS, partyTimerLabel, partyTimerAccessibleLabel } from '../services/party-timer.js?v=82';
import { createTodDeck, totalTodDeckSize } from '../services/tod-deck.js?v=82';
import { addCompanySeat, buildCompanySeats, defaultCompany, normalizeCompany } from '../services/company-roster.js?v=82';
import { createNeverDeck, totalNeverDeckSize } from '../services/never-deck.js?v=82';
import { encodeCustomDeck, decodeCustomDeck } from '../services/deck-share.js?v=82';

export const COMPANY_PLAYERS_STORAGE_KEY = 'unify-company-v1';
const COMPANY_PROMPTED_STORAGE_KEY = 'unify-company-prompted-v1';
const LEGACY_TOD_PLAYERS_STORAGE_KEY = 'unify-tod-players-v1';

/**
 * Encapsulates Truth or Dare and Never Have I Ever state, timers, decks,
 * scene synchronization, and custom deck sharing outside app.js.
 */
export function createPartyGamesController({
  storage = null,
  isSandbox = () => false,
  editDeck = work => work(),
  getHideAdult = () => false,
  contentProvider = null,
  getView = () => 'unify',
  setView = () => {},
  getRoot = () => null,
  render = () => {},
  showToast = () => {},
  winterCanvas = {
    setHeatMood: () => {},
    setTodState: () => {},
    triggerRoomAnim: () => {},
    burstAt: () => {}
  },
  playSound = () => {},
  triggerHaptic = () => {},
  onCompanyChanged = () => {},
  onOnboardingComplete = () => {}
} = {}) {
  const todDeck = createTodDeck({ storage, getCachedCards: () => contentProvider?.getCachedCards?.('tod') || [] });
  const neverDeck = createNeverDeck({ storage, getCachedCards: () => contentProvider?.getCachedCards?.('never') || [] });

  let legacyPlayersPendingMigration = false;
  let observedCompanyRaw = null;

  function loadCompanyPlayers() {
    if (!storage) return [];
    try {
      const currentRaw = storage.getItem(COMPANY_PLAYERS_STORAGE_KEY);
      observedCompanyRaw = currentRaw;
      const legacyRaw = !currentRaw ? storage.getItem(LEGACY_TOD_PLAYERS_STORAGE_KEY) : null;
      const raw = currentRaw || legacyRaw;
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        const players = normalizeCompany(parsed);
        if (players.length && (legacyRaw || JSON.stringify(players) !== currentRaw)) {
          legacyPlayersPendingMigration = true;
        }
        return players;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  }

  function flushLegacyMigration() {
    if (!legacyPlayersPendingMigration || !storage) return;
    let sandbox = false;
    try {
      sandbox = Boolean(isSandbox());
    } catch {
      return;
    }
    if (sandbox) return;
    try {
      const value = JSON.stringify(companyPlayers);
      storage.setItem(COMPANY_PLAYERS_STORAGE_KEY, value);
      if (storage.getItem(COMPANY_PLAYERS_STORAGE_KEY) !== value) return;
      observedCompanyRaw = value;
      storage.removeItem?.(LEGACY_TOD_PLAYERS_STORAGE_KEY);
      legacyPlayersPendingMigration = false;
    } catch { /* Leave the legacy copy intact on storage failure. */ }
  }

  function saveCompanyPlayers() {
    if (isSandbox()) return true;
    if (!storage) return false;
    try {
      const value = JSON.stringify(companyPlayers);
      storage.setItem(COMPANY_PLAYERS_STORAGE_KEY, value);
      if (storage.getItem(COMPANY_PLAYERS_STORAGE_KEY) !== value) return false;
      observedCompanyRaw = value;
      if (legacyPlayersPendingMigration) storage.removeItem?.(LEGACY_TOD_PLAYERS_STORAGE_KEY);
      legacyPlayersPendingMigration = false;
      return true;
    } catch { return false; }
  }

  // Read the latest value, not event.newValue: queued events can arrive late.
  // Never synthesize a replacement write when an external read fails.
  function syncCompanyFromStorage() {
    if (isSandbox() || !storage) return false;
    try {
      const raw = storage.getItem(COMPANY_PLAYERS_STORAGE_KEY);
      if (raw === observedCompanyRaw) return false;
      const parsed = raw == null ? [] : JSON.parse(raw);
      if (!Array.isArray(parsed)) return false;
      const activeId = buildCompanySeats(companyPlayers)[tod.chosenIdx]?.id;
      stopWheelSpin();
      companyPlayers = normalizeCompany(parsed);
      observedCompanyRaw = raw;
      const seats = buildCompanySeats(companyPlayers);
      tod.chosenIdx = Math.max(0, seats.findIndex(p => p.id === activeId));
      if (!seats.some(p => p.id === never.victimId)) never.victimId = '';
      return true;
    } catch { return false; }
  }

  let companyPlayers = loadCompanyPlayers();

  const tod = {
    heat: 'party',
    turnMode: 'wheel',
    chosenIdx: 0,
    wheelAngle: 0,
    spinning: false,
    revealing: false,
    wheelLanded: false,
    promptKind: '',
    promptId: '',
    promptText: '',
    timerLeftSec: PARTY_TIMER_SECONDS,
    timerRunning: false,
    timerEndsAt: 0,
    turnCount: 1,
    lap: 1,
    customDraftKind: 'truth',
    shareCode: '',
    importOpen: false
  };

  const never = {
    vibe: 'company',
    cardVibe: 'company',
    cardId: '',
    text: '',
    handsCount: 0,
    turnCount: 0,
    victimId: '',
    shareCode: '',
    importOpen: false
  };

  let wheelRafId = 0;
  let revealTimerId = 0;
  let onboardingTargetView = null;
  flushLegacyMigration();

  function hasPromptedCompany() {
    if (!storage) return true;
    try {
      return storage.getItem(COMPANY_PROMPTED_STORAGE_KEY) === '1';
    } catch {
      return true;
    }
  }

  function markCompanyPrompted() {
    if (isSandbox() || !storage) return;
    try {
      storage.setItem(COMPANY_PROMPTED_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  function finishCompanyEdit() {
    // An empty input means “use my seat number”, not “delete me”.
    companyPlayers = companyPlayers.map(p => ({ ...p, name: p.name.trim() }));
    if (!saveCompanyPlayers()) {
      showToast('Не удалось сохранить компанию. Проверьте свободное место и нажмите ещё раз.');
      return null;
    }
    return companyPlayers.length ? companyPlayers : defaultCompany();
  }

  function promptCompanyBeforeGame(targetView) {
    syncCompanyFromStorage();
    if (companyPlayers.length >= 2 || hasPromptedCompany()) {
      return false;
    }
    onboardingTargetView = targetView;
    if (companyPlayers.length === 0) {
      companyPlayers = defaultCompany();
    }
    render(true);
    const dlg = getRoot()?.querySelector('#company-dialog');
    dlg?.showModal?.();
    dlg?.querySelector('input[data-company-idx="0"]')?.focus?.();
    return true;
  }

  function cancelCompanyOnboarding() {
    if (!onboardingTargetView) return;
    onboardingTargetView = null;
    finishCompanyEdit();
  }

  const visibleDeck = game => visibleCustomCards(game,
    (game === 'tod' ? todDeck : neverDeck).getCustomCards(), Boolean(getHideAdult()));
  let lastFamilySetting = Boolean(getHideAdult());

  function enforceFamilyFilter() {
    const hideAdult = Boolean(getHideAdult());
    if (lastFamilySetting !== hideAdult) {
      // Generated share codes are views of a previous filter, never the source deck.
      tod.shareCode = ''; never.shareCode = '';
      tod.failedEdit = null; never.failedEdit = null;
      lastFamilySetting = hideAdult;
    }
    if (hideAdult && tod.heat === 'hot') {
      tod.heat = 'party'; tod.promptKind = ''; tod.promptId = ''; tod.promptText = '';
      stopWheelSpin(); stopTodActionTimer();
      if (getView() === 'tod-play') setView('tod-setup');
    }
    if (hideAdult && never.vibe === 'spicy') never.vibe = 'company';
    if (hideAdult && never.cardVibe === 'spicy') {
      never.cardVibe = 'company'; never.cardId = ''; never.text = ''; never.victimId = '';
      if (getView() === 'never-play') setView('never-setup');
    }
  }

  function stopWheelSpin() {
    if (wheelRafId) {
      cancelAnimationFrame(wheelRafId);
      wheelRafId = 0;
    }
    if (revealTimerId) {
      clearTimeout(revealTimerId);
      revealTimerId = 0;
    }
    tod.spinning = false;
    tod.revealing = false;
  }

  function stopTodActionTimer() {
    if (tod.timerRunning && tod.timerEndsAt) tod.timerLeftSec = Math.max(0, Math.ceil((tod.timerEndsAt - Date.now()) / 1000));
    tod.timerRunning = false;
    tod.timerEndsAt = 0;
  }

  function resetTodActionTimer(autoStart = false) {
    tod.timerLeftSec = PARTY_TIMER_SECONDS;
    tod.timerRunning = Boolean(autoStart);
    tod.timerEndsAt = tod.timerRunning ? Date.now() + PARTY_TIMER_SECONDS * 1000 : 0;
  }

  function syncScene() {
    enforceFamilyFilter();
    const view = getView();
    const isNever = view === 'never-setup' || view === 'never-play';
    const sceneHeat = isNever
      ? (never.vibe === 'spicy' ? 'hot' : never.vibe === 'company' ? 'chill' : 'party')
      : tod.heat;
    winterCanvas.setHeatMood(sceneHeat);
    winterCanvas.setTodState({
      screen: view === 'tod-play' || view === 'never-play' ? view : 'tod-setup',
      players: buildCompanySeats(companyPlayers),
      chosenIdx: tod.chosenIdx,
      spinning: tod.spinning,
      promptKind: isNever ? (never.victimId ? 'truth' : '') : tod.promptKind,
      handsCount: isNever ? never.handsCount : 0,
      victimId: isNever ? never.victimId : '',
      neverVibe: never.vibe
    });
  }

  function drawNeverCard(excludeId = '') {
    enforceFamilyFilter();
    const isOnline = Boolean(contentProvider?.isOnline?.());
    const hideAdult = Boolean(getHideAdult());
    const bucketKey = `never:${never.vibe}:${hideAdult ? 'fam' : 'all'}`;
    const seenIds = new Set(neverDeck.getSeenIds());
    const buffered = isOnline
      ? contentProvider.takeBufferedCard(bucketKey, { excludeId, seenIds })
      : null;
    const res = buffered
      ? { card: buffered, cycled: false }
      : neverDeck.draw({ vibe: never.vibe, excludeId, hideAdult });
    if (res?.card?.id) neverDeck.markSeen(res.card.id);
    if (isOnline && contentProvider.getBufferSize(bucketKey) < 4) {
      void contentProvider.prefetch({
        game: 'never',
        bucketKey,
        params: { vibe: never.vibe, hideAdult },
        excludeIds: neverDeck.getSeenIds().slice(-80)
      });
    }
    if (!res?.card) return;
    never.cardId = res.card.id;
    never.cardVibe = res.card.vibe || never.vibe;
    never.text = `…${res.card.text}`;
    never.handsCount = 0;
    never.turnCount += 1;
    never.victimId = '';
    if (res.cycled && !isOnline) showToast('Тема пройдена — мешаем новый круг');
    winterCanvas.triggerRoomAnim('lakeSparks', 1);
    winterCanvas.burstAt(0.67, 0.42, never.cardVibe === 'spicy' ? 'coral' : 'gold', 14);
  }

  function drawTodPrompt(kind, excludeId = '') {
    enforceFamilyFilter();
    const isOnline = Boolean(contentProvider?.isOnline?.());
    const bucketKey = `tod:${tod.heat}:${kind}`;
    const seenIds = new Set(todDeck.getSeenIds());
    const buffered = isOnline
      ? contentProvider.takeBufferedCard(bucketKey, { excludeId, seenIds })
      : null;
    const res = buffered
      ? { card: buffered, cycled: false }
      : todDeck.draw({ heat: tod.heat, kind, excludeId });
    if (res?.card?.id) todDeck.markSeen(res.card.id);
    if (isOnline && contentProvider.getBufferSize(bucketKey) < 4) {
      void contentProvider.prefetch({
        game: 'tod',
        bucketKey,
        params: { heat: tod.heat, kind, hideAdult: Boolean(getHideAdult()) },
        excludeIds: todDeck.getSeenIds().slice(-80)
      });
    }
    if (!res?.card) return;
    tod.promptKind = kind;
    tod.promptId = res.card.id;
    tod.promptText = res.card.text;
    if (['truth', 'dare', 'fant'].includes(kind)) resetTodActionTimer(false);
    else stopTodActionTimer();
    if (res.cycled && !isOnline) showToast('Колода пройдена — мешаем свежий круг');
    if (kind === 'truth') {
      winterCanvas.burstAt(0.5, 0.44, 'frost', 16);
    } else if (kind === 'fant') {
      winterCanvas.triggerRoomAnim('fireBoost', 1.0);
      winterCanvas.burstAt(0.5, 0.44, 'coral', 18);
    } else {
      winterCanvas.triggerRoomAnim('fireBoost', 0.8);
      winterCanvas.burstAt(0.5, 0.44, 'gold', 16);
    }
  }

  function startWheelSpin() {
    if (tod.spinning || tod.revealing) return;
    if (revealTimerId) {
      clearTimeout(revealTimerId);
      revealTimerId = 0;
    }
    const seats = buildCompanySeats(companyPlayers);
    const count = seats.length;
    const chosen = Math.floor(Math.random() * count);
    const sectorStep = 360 / count;
    const targetRemainder = (360 - chosen * sectorStep + (Math.random() - 0.5) * sectorStep * 0.48) % 360;
    const startAngle = tod.wheelAngle;
    const curRemainder = ((startAngle % 360) + 360) % 360;
    const deltaModulo = (targetRemainder - curRemainder + 360) % 360;
    const spins = 360 * (4 + Math.floor(Math.random() * 2));
    const targetAngle = startAngle + spins + deltaModulo;
    const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const duration = reduceMotion ? 80 : 2500;
    const startedAt = performance.now();
    let lastSector = -1;

    tod.spinning = true;
    tod.revealing = false;
    tod.wheelLanded = false;
    render(true);

    const finishReveal = () => {
      revealTimerId = 0;
      if (getView() !== 'tod-play') return;
      tod.revealing = false;
      tod.wheelLanded = true;
      playSound('turn');
      triggerHaptic('tap');
      render(true);
    };

    const frame = now => {
      if (getView() !== 'tod-play' || !tod.spinning) {
        wheelRafId = 0;
        return;
      }
      const root = getRoot();
      const raw = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - raw, 3.6);
      tod.wheelAngle = startAngle + (targetAngle - startAngle) * eased;

      const disc = root?.querySelector('#tod-wheel-disc');
      if (disc) disc.style.transform = `rotate(${tod.wheelAngle.toFixed(1)}deg)`;

      const norm = (((-tod.wheelAngle % 360) + 360) % 360);
      const curSector = Math.round(norm / sectorStep) % count;
      if (curSector !== lastSector) {
        lastSector = curSector;
        if (raw > 0.04 && raw < 0.98) playSound('tap');
        const clapper = root?.querySelector('#tod-wheel-clapper');
        if (clapper) {
          clapper.style.transform = 'translateX(-50%) rotate(-16deg)';
          clearTimeout(clapper._t);
          clapper._t = setTimeout(() => {
            if (clapper.isConnected) clapper.style.transform = 'translateX(-50%) rotate(0deg)';
          }, 70);
        }
      }

      if (raw < 1) {
        wheelRafId = requestAnimationFrame(frame);
      } else {
        wheelRafId = 0;
        tod.spinning = false;
        tod.wheelAngle = targetAngle;
        tod.chosenIdx = chosen;
        winterCanvas.triggerRoomAnim('playerJump', 1);
        winterCanvas.burstAt(0.5, 0.42, 'gold', 18);
        playSound('win');
        triggerHaptic('correct');
        if (reduceMotion) {
          finishReveal();
        } else {
          tod.revealing = true;
          render(true);
          revealTimerId = setTimeout(finishReveal, 420);
        }
      }
    };
    wheelRafId = requestAnimationFrame(frame);
  }

  async function copyShareText(code, dialogSelector, title) {
    const root = getRoot();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        showToast(`${title} скопирован в буфер`);
      } else {
        showToast(`Код ${title.toLowerCase()} готов ниже`);
      }
    } catch {
      showToast(`Скопируйте код из поля ниже`);
    }
    render(true);
    const dlg = root?.querySelector(dialogSelector);
    dlg?.showModal?.();
    const field = dlg?.querySelector('.unify-share-code-input');
    field?.select?.();
  }

  async function changeDeck(game, op, root, id) {
    const model = game === 'tod' ? tod : never, deck = game === 'tod' ? todDeck : neverDeck;
    const field = op === 'import' ? 'import' : 'custom';
    const input = root?.querySelector('#' + game + '-' + field + '-input'), text = input?.value || '';
    const allowed = c => visibleCustomCards(game,[c],Boolean(getHideAdult())).length > 0;
    const category = game === 'tod' ? model.heat : model.vibe;
    const shape = game === 'tod' ? {heat:category,kind:tod.customDraftKind,text} : {vibe:category,text};
    const decoded = op === 'import' ? decodeCustomDeck(text,{expectedGame:game}) : null;
    if (decoded && !decoded.ok) { showToast(decoded.error); input?.focus?.(); return true; }
    let result;
    try {
      result = await editDeck(() => {
        if (op === 'add' && !allowed(shape)) throw Object.assign(Error(), {code:'DECK_CONTEXT_CHANGED'});
        if (op === 'add') return deck.addCustomCard(shape);
        if (op === 'remove') return deck.removeCustomCard(id,allowed);
        return deck.importCustomCards(decoded.cards.filter(allowed));
      });
    } catch (error) {
      if (error?.code === 'DECK_CONTEXT_CHANGED') {
        model.failedEdit = null;
        render(true);
        showToast('Настройки или состояние игры изменились. Откройте нужную колоду ещё раз.');
        return true;
      }
      const msg = op === 'remove' ? 'Удаление не подтверждено. Проверьте место и повторите.' :
        'Запись не подтверждена. Текст оставлен для повтора. Проверьте место в хранилище.';
      // No rerender on failure: preserve focus and exact text. Keep a tab-local
      // retry draft as well, scoped to this category, if a later render is needed.
      if (op !== 'remove' && allowed(shape)) model.failedEdit = {field,text,category};
      showToast(msg);input?.focus?.();return true;
    }
    if (op === 'add' && !result) { showToast('Напишите хотя бы 4 символа');input?.focus?.();return true; }
    model.failedEdit = null;
    if (op === 'import') model.importOpen = false;
    model.shareCode = '';
    render(true);
    const dlg=root?.querySelector('#'+game+'-custom-dialog');
    dlg?.showModal?.();
    if (op === 'add') {dlg?.querySelector('#'+game+'-custom-input')?.focus?.();showToast('Своя карточка добавлена');}
    if (op === 'import') showToast(result.addedCount ? 'Добавлено новых карт: '+result.addedCount : 'Новых доступных карточек нет');
    return true;
  }

  async function handleAction({ action, button, root, draft }) {
    enforceFamilyFilter();

    if (action === 'tod-set-heat') {
      const heat = button.dataset.heat;
      if (!['chill', 'party', 'hot'].includes(heat)) return true;
      if (getHideAdult() && heat === 'hot') {
        showToast('Раздел 18+ скрыт в настройках Unify');
        return true;
      }
      tod.heat = heat;
      tod.shareCode = '';
      winterCanvas.triggerRoomAnim('fireBoost', heat === 'hot' ? 1 : 0.6);
      render(true);
      return true;
    }
    if (action === 'tod-set-turn-mode') {
      const mode = button.dataset.mode;
      if (!['wheel', 'circle'].includes(mode)) return true;
      tod.turnMode = mode;
      render(true);
      return true;
    }
    if (action === 'tod-toggle-action-timer') {
      if (!['truth', 'dare', 'fant'].includes(tod.promptKind)) return true;
      if (tod.timerLeftSec <= 0) {
        resetTodActionTimer(true);
      } else if (tod.timerRunning) {
        stopTodActionTimer();
      } else {
        tod.timerRunning = true;
        tod.timerEndsAt = Date.now() + tod.timerLeftSec * 1000;
      }
      const chip = root?.querySelector('#tod-timer-chip');
      if (chip) {
        chip.classList.toggle('is-running', tod.timerRunning);
        chip.classList.toggle('is-done', tod.timerLeftSec <= 0);
        chip.textContent = partyTimerLabel(tod.timerLeftSec, tod.timerRunning);
        chip.setAttribute('aria-label', partyTimerAccessibleLabel(tod.timerLeftSec, tod.timerRunning));
      }
      return true;
    }
    if (action === 'tod-reset-deck') {
      todDeck.reset(tod.heat);
      showToast('Карточки категории обновлены');
      render(true);
      return true;
    }
    if (action === 'tod-start-table') {
      stopWheelSpin();
      stopTodActionTimer();
      tod.wheelLanded = false;
      tod.promptKind = '';
      tod.promptId = '';
      tod.promptText = '';
      tod.chosenIdx = 0;
      tod.turnCount = 1;
      tod.lap = 1;
      setView('tod-play');
      winterCanvas.triggerRoomAnim('fireBoost', 0.8);
      render(true);
      return true;
    }
    if (action === 'tod-back-setup') {
      stopWheelSpin();
      stopTodActionTimer();
      tod.wheelLanded = false;
      tod.promptKind = '';
      setView('tod-setup');
      render(true);
      return true;
    }
    if (action === 'tod-spin') {
      startWheelSpin();
      return true;
    }
    if (action === 'tod-respin') {
      tod.wheelLanded = false;
      startWheelSpin();
      return true;
    }
    if (action === 'tod-skip-spin') {
      if (tod.spinning || tod.revealing) return true;
      tod.wheelLanded = true;
      render(true);
      return true;
    }
    if (action === 'tod-pick') {
      if (tod.spinning || tod.revealing) return true;
      const kind = button.dataset.kind === 'dare' ? 'dare' : 'truth';
      drawTodPrompt(kind);
      render(true);
      return true;
    }
    if (action === 'tod-swap') {
      if (!['truth', 'dare'].includes(tod.promptKind)) return true;
      drawTodPrompt(tod.promptKind, tod.promptId);
      render(true);
      return true;
    }
    if (action === 'tod-fant') {
      drawTodPrompt('fant', tod.promptId);
      render(true);
      return true;
    }
    if (action === 'tod-complete' || action === 'tod-next-player') {
      stopWheelSpin();
      stopTodActionTimer();
      const seats = buildCompanySeats(companyPlayers);
      tod.turnCount += 1;
      tod.chosenIdx = (tod.chosenIdx + 1) % seats.length;
      tod.lap = Math.floor((tod.turnCount - 1) / seats.length) + 1;
      tod.wheelLanded = false;
      tod.promptKind = '';
      tod.promptId = '';
      tod.promptText = '';
      if (action === 'tod-complete') {
        winterCanvas.triggerRoomAnim('celebrate', 1);
        winterCanvas.burstAt(0.5, 0.42, 'win', 22);
        playSound('win');
        triggerHaptic('correct');
      } else {
        winterCanvas.triggerRoomAnim('playerJump', 0.8);
      }
      render(true);
      return true;
    }
    if (action === 'open-company') {
      syncCompanyFromStorage();
      onboardingTargetView = null;
      if (companyPlayers.length === 0) {
        companyPlayers = defaultCompany();
      }
      render(true);
      const dlg = root?.querySelector('#company-dialog');
      dlg?.showModal?.();
      const firstEmpty = dlg?.querySelector('input[data-company-idx]:not([value]), input[data-company-idx][value=""]');
      (firstEmpty || dlg?.querySelector('input[data-company-idx="0"]'))?.focus?.();
      return true;
    }
    if (action === 'company-done') {
      const nextTarget = onboardingTargetView;
      syncCompanyFromStorage();
      const names = finishCompanyEdit();
      if (!names) return true;
      onboardingTargetView = null;
      markCompanyPrompted();
      onCompanyChanged(names);
      root?.querySelector('#company-dialog')?.close?.();
      if (nextTarget) {
        onOnboardingComplete(nextTarget);
      } else {
        render(true);
        if (names.length) showToast(`Компания обновлена: ${names.length}`);
      }
      return true;
    }
    if (action === 'company-skip') {
      const nextTarget = onboardingTargetView;
      syncCompanyFromStorage();
      const retained = finishCompanyEdit();
      if (!retained) return true;
      onboardingTargetView = null;
      onCompanyChanged(retained);
      markCompanyPrompted();
      root?.querySelector('#company-dialog')?.close?.();
      if (nextTarget) {
        onOnboardingComplete(nextTarget);
      } else {
        render(true);
      }
      return true;
    }
    if (action === 'tod-open-custom') {
      tod.shareCode = '';
      tod.importOpen = false;
      render(true);
      root?.querySelector('#tod-custom-dialog')?.showModal?.();
      return true;
    }
    if (action === 'tod-custom-kind') {
      tod.customDraftKind = button.dataset.kind === 'dare' ? 'dare' : 'truth';
      render(true);
      root?.querySelector('#tod-custom-dialog')?.showModal?.();
      return true;
    }
    if (action === 'tod-add-custom') return changeDeck('tod','add',root);
    if (action === 'tod-del-custom') return changeDeck('tod','remove',root,button.dataset.id);
    if (action === 'tod-share-custom') {
      const allowedCards = visibleDeck('tod');
      if (!allowedCards.length) {
        showToast('Сначала добавьте хотя бы 1 свою карточку');
        return true;
      }
      tod.shareCode = encodeCustomDeck({ game: 'tod', cards: allowedCards });
      await copyShareText(tod.shareCode, '#tod-custom-dialog', 'Код колоды');
      return true;
    }
    if (action === 'tod-toggle-import') {
      tod.importOpen = !tod.importOpen;
      render(true);
      const dlg = root?.querySelector('#tod-custom-dialog');
      dlg?.showModal?.();
      if (tod.importOpen) dlg?.querySelector('#tod-import-input')?.focus?.();
      return true;
    }
    if (action === 'tod-import-custom') return changeDeck('tod','import',root);
    if (action === 'company-add-player') {
      syncCompanyFromStorage();
      if (companyPlayers.length >= 10) return true;
      stopWheelSpin();
      companyPlayers = addCompanySeat(companyPlayers);
      saveCompanyPlayers();
      render(true);
      const dlg = root?.querySelector('#company-dialog');
      dlg?.showModal?.();
      dlg?.querySelector(`input[data-company-idx="${companyPlayers.length - 1}"]`)?.focus?.();
      return true;
    }
    if (action === 'company-remove-player') {
      syncCompanyFromStorage();
      const idx = button.dataset.companyId ? companyPlayers.findIndex(p => p.id === button.dataset.companyId) : Number(button.dataset.idx);
      if (!Number.isInteger(idx) || idx < 0 || idx >= companyPlayers.length) return true;
      stopWheelSpin();
      const activeId = companyPlayers[tod.chosenIdx]?.id;
      const [removed] = companyPlayers.splice(idx, 1);
      if (removed.id === never.victimId) never.victimId = '';
      const activeIdx = companyPlayers.findIndex(p => p.id === activeId);
      tod.chosenIdx = activeIdx >= 0 ? activeIdx : Math.min(idx, Math.max(0, companyPlayers.length - 1));
      saveCompanyPlayers();
      render(true);
      root?.querySelector('#company-dialog')?.showModal?.();
      return true;
    }
    if (action === 'never-set-vibe') {
      const vibe = button.dataset.vibe;
      if (!['company', 'life', 'spicy', 'all'].includes(vibe)) return true;
      if (getHideAdult() && vibe === 'spicy') {
        showToast('Раздел 18+ скрыт в настройках Unify');
        return true;
      }
      never.vibe = vibe;
      never.shareCode = '';
      winterCanvas.triggerRoomAnim('fireBoost', vibe === 'spicy' ? 1 : 0.6);
      render(true);
      return true;
    }
    if (action === 'never-reset-deck') {
      neverDeck.reset(never.vibe);
      showToast('Карточки темы обновлены');
      render(true);
      return true;
    }
    if (action === 'never-open-custom') {
      never.shareCode = '';
      never.importOpen = false;
      render(true);
      root?.querySelector('#never-custom-dialog')?.showModal?.();
      return true;
    }
    if (action === 'never-add-custom') return changeDeck('never','add',root);
    if (action === 'never-del-custom') return changeDeck('never','remove',root,button.dataset.id);
    if (action === 'never-share-custom') {
      const allowedCards = visibleDeck('never');
      if (!allowedCards.length) {
        showToast('Сначала добавьте хотя бы 1 свою карточку');
        return true;
      }
      never.shareCode = encodeCustomDeck({ game: 'never', cards: allowedCards });
      await copyShareText(never.shareCode, '#never-custom-dialog', 'Код колоды');
      return true;
    }
    if (action === 'never-toggle-import') {
      never.importOpen = !never.importOpen;
      render(true);
      const dlg = root?.querySelector('#never-custom-dialog');
      dlg?.showModal?.();
      if (never.importOpen) dlg?.querySelector('#never-import-input')?.focus?.();
      return true;
    }
    if (action === 'never-import-custom') return changeDeck('never','import',root);
    if (action === 'never-start') {
      never.turnCount = 0;
      never.cardId = '';
      never.text = '';
      drawNeverCard();
      setView('never-play');
      winterCanvas.triggerRoomAnim('fireBoost', 0.8);
      render(true);
      return true;
    }
    if (action === 'never-back-setup') {
      setView('never-setup');
      render(true);
      return true;
    }
    if (action === 'never-next') {
      drawNeverCard(never.cardId);
      render(true);
      return true;
    }
    if (action === 'never-hands-inc' || action === 'never-hands-dec') {
      const maxHands = Math.max(10, buildCompanySeats(companyPlayers).length);
      const delta = action === 'never-hands-inc' ? 1 : -1;
      never.handsCount = Math.min(maxHands, Math.max(0, (never.handsCount || 0) + delta));
      const valNode = root?.querySelector('#never-hands-val');
      if (valNode) valNode.textContent = String(never.handsCount);
      syncScene();
      if (delta > 0) winterCanvas.triggerRoomAnim('playerJump', 0.8);
      return true;
    }
    if (action === 'never-pick-victim') {
      const previousVictim = never.victimId;
      const seats = buildCompanySeats(companyPlayers);
      if (!seats.length) return true;
      const candidates = seats.filter(s => s.id !== never.victimId);
      const pool = candidates.length ? candidates : seats;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      never.victimId = picked.id;
      const result = root?.querySelector('#never-narrator-result');
      if (result && previousVictim !== picked.id) {
        // Update one mounted live region, not the focused button or the whole card.
        const doc = result.ownerDocument;
        const prefix = doc.createElement('span');
        prefix.className = 'sr-only'; prefix.textContent = 'Рассказчик: ';
        const name = doc.createElement('span');
        name.dataset.narratorName = ''; name.textContent = picked.label;
        result.style.setProperty('--narrator-color', picked.color);
        result.replaceChildren(prefix, name);
      }
      syncScene();
      winterCanvas.triggerRoomAnim('playerJump', 1);
      playSound('win');
      return true;
    }
    if (action === 'open-tod-info') {
      root?.querySelector('#tod-info-dialog')?.showModal?.();
      return true;
    }
    if (action === 'open-never-info') {
      root?.querySelector('#never-info-dialog')?.showModal?.();
      return true;
    }
    return false;
  }

  function handleInput(target) {
    const rawIdx = target.dataset?.companyIdx;
    if (rawIdx === undefined) return false;
    syncCompanyFromStorage();
    const idx = target.dataset.companyId ? companyPlayers.findIndex(p => p.id === target.dataset.companyId) : Number(rawIdx);
    if (Number.isInteger(idx) && companyPlayers[idx]) {
      companyPlayers[idx].name = String(target.value || '').slice(0, 18);
      saveCompanyPlayers();
      syncScene();
    }
    return true;
  }

  function tickTimer(root) {
    if (getView() !== 'tod-play' || !['truth', 'dare', 'fant'].includes(tod.promptKind) || !tod.timerRunning || !tod.timerEndsAt) {
      return false;
    }
    if (typeof document !== 'undefined' && document.hidden) return true;
    const left = Math.max(0, Math.ceil((tod.timerEndsAt - Date.now()) / 1000));
    if (left !== tod.timerLeftSec) {
      tod.timerLeftSec = left;
      const chip = root?.querySelector('#tod-timer-chip');
      if (chip) {
        chip.textContent = partyTimerLabel(left, true);
        chip.setAttribute('aria-label', partyTimerAccessibleLabel(left, true));
        chip.classList.toggle('is-done', left <= 0);
      }
      if (left <= 3 && left > 0) {
        playSound('urgent');
      } else if (left <= 0) {
        stopTodActionTimer();
        chip?.classList.remove('is-running');
        playSound('time');
        triggerHaptic('time');
      }
    }
    return true;
  }

  function getRenderState() {
    enforceFamilyFilter();
    const hideAdult = Boolean(getHideAdult());
    const todStats = todDeck.getStats({ hideAdult });
    const neverStats = neverDeck.getStats({ hideAdult });
    return {
      tod,
      never,
      todStats,
      neverStats,
      customCards: visibleDeck('tod'),
      neverCustomCards: visibleDeck('never'),
      unifyPlayers: companyPlayers,
      companyPlayers,
      companyOnboarding: Boolean(onboardingTargetView),
      todTotalCards: totalTodDeckSize({ hideAdult }) + (todStats.customTotal || 0),
      neverTotalCards: totalNeverDeckSize({ hideAdult }) + (neverStats.customTotal || 0)
    };
  }

  function applySandbox(scenario) {
    stopWheelSpin();
    stopTodActionTimer();
    if (scenario.heat) tod.heat = scenario.heat;
    if (scenario.turnMode) tod.turnMode = scenario.turnMode;
    const presetPlayers = Array.isArray(scenario.companyPlayers) ? scenario.companyPlayers : null;
    if (presetPlayers) companyPlayers = normalizeCompany(presetPlayers);
    tod.chosenIdx = 0;
    tod.wheelLanded = Boolean(scenario.wheelLanded);
    tod.promptKind = '';
    tod.promptId = '';
    tod.promptText = '';
    tod.shareCode = '';
    tod.importOpen = false;
    if (scenario.neverVibe) never.vibe = scenario.neverVibe;
    never.shareCode = '';
    never.importOpen = false;
    if (scenario.view === 'never-play' && !never.cardId) drawNeverCard();
  }

  function resetAll() {
    tod.failedEdit = null; never.failedEdit = null;
    stopWheelSpin();
    stopTodActionTimer();
    todDeck.clearAll();
    neverDeck.clearAll();
    onboardingTargetView = null;
    companyPlayers = [];
    saveCompanyPlayers();
    try {
      storage?.removeItem?.(COMPANY_PROMPTED_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    tod.heat = 'party';
    tod.turnMode = 'wheel';
    tod.chosenIdx = 0;
    tod.wheelAngle = 0;
    tod.wheelLanded = false;
    tod.promptKind = '';
    tod.promptId = '';
    tod.promptText = '';
    tod.timerLeftSec = PARTY_TIMER_SECONDS;
    tod.customDraftKind = 'truth';
    tod.shareCode = '';
    tod.importOpen = false;
    never.vibe = 'company';
    never.cardVibe = 'company';
    never.cardId = '';
    never.text = '';
    never.handsCount = 0;
    never.turnCount = 0;
    never.victimId = '';
    never.shareCode = '';
    never.importOpen = false;
  }

  return {
    tod,
    never,
    todDeck,
    neverDeck,
    stopWheelSpin,
    stopTodActionTimer,
    syncScene,
    enforceFamilyFilter,
    flushLegacyMigration,
    syncCompanyFromStorage,
    promptCompanyBeforeGame,
    cancelCompanyOnboarding,
    drawNeverCard,
    handleAction,
    handleInput,
    tickTimer,
    getRenderState,
    applySandbox,
    resetAll
  };
}
