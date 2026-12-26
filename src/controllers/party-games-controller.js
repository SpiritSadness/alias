import { patchCustomDeckDialog, showCustomDeckDialog, renderTodCustomModal, renderNeverCustomModal } from '../ui/unify-view.js?v=101';
import { showCompanyDialog } from '../ui/company-viewport.js?v=90';
import { visibleCustomCards } from '../services/family-policy.js?v=82';
import { PARTY_TIMER_SECONDS, partyTimerLabel, partyTimerAccessibleLabel } from '../services/party-timer.js?v=82';
import { createTodDeck, totalTodDeckSize } from '../services/tod-deck.js?v=101';
import { addCompanySeat, buildCompanySeats, defaultCompany, normalizeCompany } from '../services/company-roster.js?v=82';
import { createNeverDeck, totalNeverDeckSize } from '../services/never-deck.js?v=101';
import { encodeCustomDeck, decodeCustomDeck, MAX_SHARE_CARDS } from '../services/deck-share.js?v=93';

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
  drawDeck = work => work(),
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
      const priorIds = buildCompanySeats(companyPlayers).map(p=>p.id);
      companyPlayers = normalizeCompany(parsed);
      const sameIds = JSON.stringify(priorIds) === JSON.stringify(buildCompanySeats(companyPlayers).map(p=>p.id));
      observedCompanyRaw = raw;
      const seats = buildCompanySeats(companyPlayers);
      tod.chosenIdx = Math.max(0, seats.findIndex(p => p.id === activeId));
      // Preserve a completed choice across a mere rename, but an open
      // confirmation with outdated visible labels must be canceled.
      if (!sameIds || narratorSelection) resetNeverNarrator({resetHands:true});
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

  // Private to the currently open picker. Never enter render state, history,
  // stats, storage, session checkpoints, or network payloads with these marks.
  let narratorSelection = null;

  function updateNeverControls() {
    const root = getRoot();
    const value = root?.querySelector('#never-hands-val');
    if (value) value.textContent = String(never.handsCount);
    const picker = root?.querySelector('[data-action="never-pick-victim"]');
    if (picker) picker.disabled = never.handsCount <= 0;
    if (!never.victimId) {
      const result = root?.querySelector('#never-narrator-result');
      result?.replaceChildren(); result?.style.removeProperty('--narrator-color');
    }
  }

  function updateNarratorPicker(dialog, session) {
    const selected = session?.selected || new Set();
    for (const tile of dialog?.querySelectorAll('[data-action="never-narrator-toggle"]') || []) {
      const on = selected.has(tile.dataset.seatId);
      tile.setAttribute('aria-pressed', String(on));
      tile.disabled = Boolean(session && session.limit > 1 && selected.size >= session.limit && !on);
    }
    const confirm = dialog?.querySelector('[data-action="never-narrator-confirm"]');
    if (confirm) confirm.disabled = selected.size === 0;
    const count = dialog?.querySelector('#never-narrator-count');
    if (count) count.textContent = 'Отмечено: ' + selected.size;
  }

  function cancelNeverNarratorSelection({focus = true} = {}) {
    const current = narratorSelection;
    narratorSelection = null;
    current?.observer?.disconnect();
    current?.selected.clear();
    const root = getRoot(), dialog = current?.dialog || root?.querySelector('#never-narrator-dialog');
    updateNarratorPicker(dialog, null);
    if (dialog?.open) dialog.close();
    if (focus) root?.querySelector('[data-action="never-pick-victim"]')?.focus({preventScroll:true});
  }

  function resetNeverNarrator({resetHands = false} = {}) {
    if (narratorSelection) cancelNeverNarratorSelection({focus:false});
    never.victimId = '';
    if (resetHands) never.handsCount = 0;
    updateNeverControls();
  }

  function validNarratorSelection(session, seats) {
    return session && session.dialog?.open && session.dialog.isConnected && getView() === 'never-play' &&
      session.cardId === never.cardId && session.turnCount === never.turnCount && session.hands === never.handsCount &&
      session.roster === JSON.stringify(seats.map(p=>p.id));
  }

  function openNeverNarratorSelection(root, seats) {
    const dialog = root?.querySelector('#never-narrator-dialog');
    if (!dialog || dialog.open || never.handsCount <= 0) return;
    if (narratorSelection) cancelNeverNarratorSelection({focus:false});
    const session = {dialog, cardId:never.cardId, turnCount:never.turnCount, hands:never.handsCount,
      roster:JSON.stringify(seats.map(p=>p.id)), limit:Math.min(never.handsCount,seats.length), selected:new Set()};
    narratorSelection = session;
    updateNarratorPicker(dialog,session);
    dialog.showModal();
    dialog.querySelector('h3')?.focus({preventScroll:true});
    const grid = dialog.querySelector('.never-narrator-grid'); if (grid) grid.scrollTop = 0;
    const discard = () => { if (narratorSelection === session && (!dialog.open || !dialog.isConnected)) cancelNeverNarratorSelection({focus:false}); };
    session.observer = new dialog.ownerDocument.defaultView.MutationObserver(discard);
    session.observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
  }

  function chooseNeverNarrator(pool, root) {
    if (!pool.length || never.handsCount <= 0 || getView() !== 'never-play') return;
    const previousVictim = never.victimId;
    const alternatives = pool.filter(p=>p.id !== previousVictim);
    const choices = alternatives.length ? alternatives : pool;
    const picked = choices[Math.floor(Math.random() * choices.length)];
    never.victimId = picked.id;
    const result = root?.querySelector('#never-narrator-result');
    if (result && previousVictim !== picked.id) {
      const doc = result.ownerDocument;
      const prefix = doc.createElement('span'); prefix.className = 'sr-only'; prefix.textContent = 'Рассказчик: ';
      const name = doc.createElement('span'); name.dataset.narratorName = ''; name.textContent = picked.label;
      result.style.setProperty('--narrator-color', picked.color); result.replaceChildren(prefix,name);
    }
    syncScene(); winterCanvas.triggerRoomAnim('playerJump',1); playSound('win');
  }

  let wheelRafId = 0;
  let revealTimerId = 0;
  let onboardingTargetView = null, companyEditBase = [];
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
    companyEditBase=companyPlayers.map(p=>({...p}));
    if (companyPlayers.length === 0) {
      companyPlayers = defaultCompany();
    }
    render(true);
    const dlg = getRoot()?.querySelector('#company-dialog');
    showCompanyDialog(dlg);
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
      never.cardVibe = 'company'; never.cardId = ''; never.text = ''; resetNeverNarrator({resetHands:true});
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

  function leaveNeverTurn() {
    resetNeverNarrator({resetHands:true});
    never.cardId='';never.text='';
  }

  function leaveTodTurn() {
    stopWheelSpin(); stopTodActionTimer();
    tod.wheelLanded = false;
    tod.promptKind = ''; tod.promptId = ''; tod.promptText = '';
  }

  function resetTodActionTimer(autoStart = false) {
    tod.timerLeftSec = PARTY_TIMER_SECONDS;
    tod.timerRunning = Boolean(autoStart);
    tod.timerEndsAt = tod.timerRunning ? Date.now() + PARTY_TIMER_SECONDS * 1000 : 0;
  }

  function syncScene(view = getView()) {
    enforceFamilyFilter();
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
    const historyConfirmed = !res?.card?.id || neverDeck.markSeen(res.card.id);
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
    resetNeverNarrator({resetHands:true});
    never.turnCount += 1;
    if (res.persisted === false || !historyConfirmed) showToast('Не удалось сохранить историю карточек. Сейчас игра продолжится, но некоторые карточки могут повториться.');
    else if (res.cycled && !isOnline) showToast('Все карточки сыграны. Начинаем колоду заново.');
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
    const historyConfirmed = !res?.card?.id || todDeck.markSeen(res.card.id);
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
    if (res.persisted === false || !historyConfirmed) showToast('Не удалось сохранить историю карточек. Сейчас игра продолжится, но некоторые карточки могут повториться.');
    else if (res.cycled && !isOnline) showToast('Все карточки сыграны. Начинаем колоду заново.');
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

  function refreshCustomEditor(game, dialog, options) {
    const model = game === 'tod' ? tod : never;
    const cards = visibleDeck(game);
    const props = {customCards:cards, shareCode:model.shareCode, importOpen:model.importOpen};
    const html = game === 'tod' ? renderTodCustomModal({...props,heat:model.heat,draftKind:model.customDraftKind})
      : renderNeverCustomModal({...props,vibe:model.vibe});
    patchCustomDeckDialog(dialog, html, options);
  }
  async function copyShareText(code, dialogSelector, cardCount) {
    const root = getRoot();
    const dlg = root?.querySelector(dialogSelector);
    const game = dlg?.id === 'tod-custom-dialog' ? 'tod' : 'never';
    // Present the selectable code immediately, even if permission or a slow
    // clipboard handshake prevents copying. No dialog recreation or lost draft.
    refreshCustomEditor(game, dlg);
    const field = dlg?.querySelector('.unify-share-code-input');
    field?.focus({preventScroll:true});
    field?.select?.();
    let copied = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch { /* The selectable field below is also available without clipboard access. */ }
    if (cardCount > MAX_SHARE_CARDS) {
      showToast(copied ? `Код скопирован. В нём первые ${MAX_SHARE_CARDS} карточек.`
        : `В коде первые ${MAX_SHARE_CARDS} карточек. Скопируйте его из поля ниже.`);
    } else {
      showToast(copied ? 'Код колоды скопирован' : 'Скопируйте код из поля ниже');
    }
  }

  async function changeDeck(game, op, root, id) {
    const model = game === 'tod' ? tod : never, deck = game === 'tod' ? todDeck : neverDeck;
    const field = op === 'import' ? 'import' : 'custom';
    const dlg = root?.querySelector('#' + game + '-custom-dialog');
    const fieldSelector = '#' + game + '-' + field + '-input';
    const input = dlg?.querySelector(fieldSelector), text = input?.value || '';
    const allowed = c => visibleCustomCards(game,[c],Boolean(getHideAdult())).length > 0;
    const category = game === 'tod' ? model.heat : model.vibe;
    const shape = game === 'tod' ? {heat:category,kind:tod.customDraftKind,text} : {vibe:category,text};
    const decoded = op === 'import' ? decodeCustomDeck(text,{expectedGame:game}) : null;
    if (decoded && !decoded.ok) { showToast(decoded.error); input?.focus?.({preventScroll:true}); return true; }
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
        'Не удалось подтвердить сохранение. Ваш текст остался в поле. Проверьте свободное место и попробуйте ещё раз.';
      // No rerender on failure: preserve focus and exact text. Keep a tab-local
      // retry draft as well, scoped to this category, if a later render is needed.
      if (op !== 'remove' && allowed(shape)) model.failedEdit = {field,text,category};
      showToast(msg);if(op !== 'remove')input?.focus?.({preventScroll:true});return true;
    }
    if (op === 'add' && !result) { showToast('Напишите хотя бы 4 символа');input?.focus?.({preventScroll:true});return true; }
    if (op !== 'remove' && model.failedEdit?.field === field) model.failedEdit = null;
    if (op === 'import') model.importOpen = false;
    model.shareCode = '';
    refreshCustomEditor(game, dlg, op === 'remove' ? {} : {clearField:fieldSelector,fieldValue:text});
    if (op === 'add') {
      if (dlg?.open) input?.focus?.({preventScroll:true});
      showToast(result.duplicate ? 'Такая карточка уже есть' : 'Своя карточка добавлена');
    }
    if (op === 'import') {
      if (dlg?.open && dlg.querySelector('.custom-deck-import-field')?.hidden) dlg.querySelector('[data-action="'+game+'-toggle-import"]')?.focus({preventScroll:true});
      showToast(result.addedCount ? 'Добавлено карточек: '+result.addedCount : 'Новых доступных карточек нет');
    }
    return true;
  }

  async function handleAction({ action, button, root, draft }) {
    enforceFamilyFilter();

    if (action === 'tod-set-heat') {
      const heat = button.dataset.heat;
      if (!['chill', 'party', 'hot'].includes(heat)) return true;
      if (getHideAdult() && heat === 'hot') {
        showToast('Раздел 18+ скрыт в настройках игры');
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
      await drawDeck(() => todDeck.reset(tod.heat));
      showToast('Карточки этой темы снова в игре');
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
      leaveTodTurn();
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
      await drawDeck(() => drawTodPrompt(kind));
      render(true);
      return true;
    }
    if (action === 'tod-swap') {
      if (!['truth', 'dare', 'fant'].includes(tod.promptKind)) return true;
      await drawDeck(() => drawTodPrompt(tod.promptKind, tod.promptId));
      render(true);
      return true;
    }
    if (action === 'tod-fant') {
      await drawDeck(() => drawTodPrompt('fant', tod.promptId));
      render(true);
      return true;
    }
    if (action === 'tod-complete' || action === 'tod-next-player' || action === 'tod-skip-fant') {
      if (action === 'tod-skip-fant' && tod.promptKind !== 'fant') return true;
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
      companyEditBase=companyPlayers.map(p=>({...p}));
      onboardingTargetView = null;
      if (companyPlayers.length === 0) {
        companyPlayers = defaultCompany(); resetNeverNarrator({resetHands:true});
      }
      render(true);
      const dlg = root?.querySelector('#company-dialog');
      showCompanyDialog(dlg);
      return true;
    }
    if (action === 'company-done' || (action === 'company-use-alias' && getView()==='setup')) {
      const nextTarget = onboardingTargetView;
      syncCompanyFromStorage();
      const names = finishCompanyEdit();
      if (!names) return true;
      onboardingTargetView = null;
      markCompanyPrompted();
      onCompanyChanged(names, { previous: companyEditBase, force: action==='company-use-alias' });
      companyEditBase=[];
      root?.querySelector('#company-dialog')?.close?.();
      if (nextTarget) {
        onOnboardingComplete(nextTarget);
      } else {
        render(true);
        root?.querySelector('[data-action="open-company"]')?.focus?.({preventScroll:true});
        if (names.length) showToast(`Игроков: ${names.length}`);
      }
      return true;
    }
    if (action === 'company-skip') {
      const nextTarget = onboardingTargetView;
      syncCompanyFromStorage();
      const retained = finishCompanyEdit();
      if (!retained) return true;
      onboardingTargetView = null;
      onCompanyChanged(retained, { previous: companyEditBase });
      companyEditBase=[];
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
      showCustomDeckDialog(root?.querySelector('#tod-custom-dialog'));
      return true;
    }
    if (action === 'tod-custom-kind') {
      tod.customDraftKind = button.dataset.kind === 'dare' ? 'dare' : 'truth';
      refreshCustomEditor('tod', root?.querySelector('#tod-custom-dialog'));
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
      await copyShareText(tod.shareCode, '#tod-custom-dialog', allowedCards.length);
      return true;
    }
    if (action === 'tod-toggle-import') {
      tod.importOpen = !tod.importOpen;
      const dlg = root?.querySelector('#tod-custom-dialog');
      refreshCustomEditor('tod', dlg);
      if (tod.importOpen) dlg?.querySelector('#tod-import-input')?.focus?.({preventScroll:true});
      else dlg?.querySelector('[data-action="tod-toggle-import"]')?.focus({preventScroll:true});
      return true;
    }
    if (action === 'tod-import-custom') return changeDeck('tod','import',root);
    if (action === 'company-add-player') {
      syncCompanyFromStorage();
      if (companyPlayers.length >= 10) return true;
      stopWheelSpin();
      companyPlayers = addCompanySeat(companyPlayers);
      resetNeverNarrator({resetHands:true});
      saveCompanyPlayers();
      render(true);
      const dlg = root?.querySelector('#company-dialog');
      showCompanyDialog(dlg, {revealLast: true});
      return true;
    }
    if (action === 'company-remove-player') {
      syncCompanyFromStorage();
      const idx = button.dataset.companyId ? companyPlayers.findIndex(p => p.id === button.dataset.companyId) : Number(button.dataset.idx);
      if (!Number.isInteger(idx) || idx < 0 || idx >= companyPlayers.length) return true;
      stopWheelSpin();
      const activeId = companyPlayers[tod.chosenIdx]?.id;
      companyPlayers.splice(idx, 1);
      resetNeverNarrator({resetHands:true});
      const activeIdx = companyPlayers.findIndex(p => p.id === activeId);
      tod.chosenIdx = activeIdx >= 0 ? activeIdx : Math.min(idx, Math.max(0, companyPlayers.length - 1));
      saveCompanyPlayers();
      render(true);
      showCompanyDialog(root?.querySelector('#company-dialog'));
      return true;
    }
    if (action === 'never-set-vibe') {
      const vibe = button.dataset.vibe;
      if (!['company', 'life', 'spicy', 'all'].includes(vibe)) return true;
      if (getHideAdult() && vibe === 'spicy') {
        showToast('Раздел 18+ скрыт в настройках игры');
        return true;
      }
      never.vibe = vibe;
      never.shareCode = '';
      winterCanvas.triggerRoomAnim('fireBoost', vibe === 'spicy' ? 1 : 0.6);
      render(true);
      return true;
    }
    if (action === 'never-reset-deck') {
      await drawDeck(() => neverDeck.reset(never.vibe, { hideAdult: Boolean(getHideAdult()) }));
      showToast('Карточки этой темы снова в игре');
      render(true);
      return true;
    }
    if (action === 'never-open-custom') {
      never.shareCode = '';
      never.importOpen = false;
      render(true);
      showCustomDeckDialog(root?.querySelector('#never-custom-dialog'));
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
      await copyShareText(never.shareCode, '#never-custom-dialog', allowedCards.length);
      return true;
    }
    if (action === 'never-toggle-import') {
      never.importOpen = !never.importOpen;
      const dlg = root?.querySelector('#never-custom-dialog');
      refreshCustomEditor('never', dlg);
      if (never.importOpen) dlg?.querySelector('#never-import-input')?.focus?.({preventScroll:true});
      else dlg?.querySelector('[data-action="never-toggle-import"]')?.focus({preventScroll:true});
      return true;
    }
    if (action === 'never-import-custom') return changeDeck('never','import',root);
    if (action === 'never-start') {
      never.turnCount = 0;
      never.cardId = '';
      never.text = '';
      await drawDeck(() => drawNeverCard());
      setView('never-play');
      winterCanvas.triggerRoomAnim('fireBoost', 0.8);
      render(true);
      return true;
    }
    if (action === 'never-back-setup') {
      leaveNeverTurn();
      setView('never-setup');
      render(true);
      return true;
    }
    if (action === 'never-next') {
      await drawDeck(() => drawNeverCard(never.cardId));
      render(true);
      return true;
    }
    if (action === 'never-hands-inc' || action === 'never-hands-dec') {
      if (getView() !== 'never-play') return true;
      const maxHands = Math.max(10, buildCompanySeats(companyPlayers).length);
      const delta = action === 'never-hands-inc' ? 1 : -1;
      const count = Math.min(maxHands, Math.max(0, (never.handsCount || 0) + delta));
      if (count !== never.handsCount) { never.handsCount = count; resetNeverNarrator(); }
      syncScene();
      if (delta > 0) winterCanvas.triggerRoomAnim('playerJump', 0.8);
      return true;
    }
    if (action === 'never-pick-victim') {
      if (getView() !== 'never-play') return true;
      if (syncCompanyFromStorage() || never.handsCount <= 0) return true;
      const seats = buildCompanySeats(companyPlayers);
      if (companyPlayers.length && never.handsCount === seats.length) chooseNeverNarrator(seats,root);
      else openNeverNarratorSelection(root,seats);
      return true;
    }
    if (action === 'never-narrator-cancel') { cancelNeverNarratorSelection(); return true; }
    if (action === 'never-narrator-toggle' || action === 'never-narrator-confirm') {
      if (syncCompanyFromStorage()) return true;
      const seats = buildCompanySeats(companyPlayers), session = narratorSelection;
      if (!validNarratorSelection(session,seats)) { cancelNeverNarratorSelection(); return true; }
      if (action === 'never-narrator-toggle') {
        const id = button.dataset.seatId;
        if (!seats.some(p=>p.id===id)) return true;
        if (session.selected.has(id)) session.selected.delete(id);
        else if (session.limit === 1) {session.selected.clear();session.selected.add(id);}
        else if (session.selected.size < session.limit) session.selected.add(id);
        updateNarratorPicker(session.dialog,session);
        return true;
      }
      const pool = seats.filter(p=>session.selected.has(p.id));
      if (!pool.length) return true;
      cancelNeverNarratorSelection();
      chooseNeverNarrator(pool,root);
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
      const name = String(target.value || '').slice(0, 18);
      companyPlayers[idx].name = name;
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
    if (getView() !== 'never-play' && (never.cardId || never.handsCount || never.victimId || narratorSelection)) leaveNeverTurn();
    if(!tod.spinning && !tod.revealing && !tod.wheelLanded && !tod.promptKind){
      const seats=buildCompanySeats(companyPlayers),step=360/seats.length;
      const current=((tod.wheelAngle%360)+360)%360, target=((360-(tod.chosenIdx%seats.length)*step)%360+360)%360;
      tod.wheelAngle += ((target-current+540)%360)-180;
    }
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
    if (presetPlayers) { companyPlayers = normalizeCompany(presetPlayers); resetNeverNarrator({resetHands:true}); }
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
    resetNeverNarrator({resetHands:true});
    never.turnCount = 0;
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
    leaveTodTurn,
    leaveNeverTurn,
    syncScene,
    enforceFamilyFilter,
    flushLegacyMigration,
    syncCompanyFromStorage,
    promptCompanyBeforeGame,
    cancelCompanyOnboarding,
    drawNeverCard,
    cancelNeverNarratorSelection,
    resetNeverNarrator,
    handleAction,
    handleInput,
    tickTimer,
    getRenderState,
    applySandbox,
    resetAll
  };
}
