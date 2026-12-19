import {
  createTodDeck, buildTodPlayers, totalTodDeckSize,
  extractUnifyNames
} from '../services/tod-deck.js?v=51';
import { createNeverDeck, totalNeverDeckSize } from '../services/never-deck.js?v=51';
import { encodeCustomDeck, decodeCustomDeck } from '../services/deck-share.js?v=47';

export const COMPANY_PLAYERS_STORAGE_KEY = 'unify-company-v1';
const LEGACY_TOD_PLAYERS_STORAGE_KEY = 'unify-tod-players-v1';

/**
 * Encapsulates Truth or Dare and Never Have I Ever state, timers, decks,
 * scene synchronization, and custom deck sharing outside app.js.
 */
export function createPartyGamesController({
  storage = null,
  isSandbox = () => false,
  getHideAdult = () => false,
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
  extractAliasRosterNames = () => []
} = {}) {
  const todDeck = createTodDeck({ storage });
  const neverDeck = createNeverDeck({ storage });

  let legacyPlayersPendingMigration = false;

  function loadTodPlayers() {
    if (!storage) return [];
    try {
      const currentRaw = storage.getItem(COMPANY_PLAYERS_STORAGE_KEY);
      const legacyRaw = !currentRaw ? storage.getItem(LEGACY_TOD_PLAYERS_STORAGE_KEY) : null;
      const raw = currentRaw || legacyRaw;
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        const players = parsed.slice(0, 10).map(p => ({ name: String(p?.name || '').slice(0, 18) }));
        if (legacyRaw && players.length) {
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
      storage.setItem(COMPANY_PLAYERS_STORAGE_KEY, JSON.stringify(tod.players));
      storage.removeItem?.(LEGACY_TOD_PLAYERS_STORAGE_KEY);
      legacyPlayersPendingMigration = false;
    } catch {
      // Ignore storage errors
    }
  }

  function saveTodPlayers() {
    if (isSandbox() || !storage) return;
    try {
      storage.setItem(COMPANY_PLAYERS_STORAGE_KEY, JSON.stringify(tod.players));
      storage.removeItem?.(LEGACY_TOD_PLAYERS_STORAGE_KEY);
      legacyPlayersPendingMigration = false;
    } catch {
      // Ignore storage errors
    }
  }

  const tod = {
    heat: 'party',
    turnMode: 'wheel',
    players: loadTodPlayers(),
    chosenIdx: 0,
    wheelAngle: 0,
    spinning: false,
    revealing: false,
    wheelLanded: false,
    promptKind: '',
    promptId: '',
    promptText: '',
    timerEnabled: false,
    timerLeftSec: 30,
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
    victim: '',
    shareCode: '',
    importOpen: false
  };

  let wheelRafId = 0;
  let revealTimerId = 0;
  flushLegacyMigration();

  function enforceFamilyFilter() {
    const hideAdult = Boolean(getHideAdult());
    if (hideAdult && tod.heat === 'hot') tod.heat = 'party';
    if (hideAdult && never.vibe === 'spicy') never.vibe = 'company';
    if (hideAdult && never.cardVibe === 'spicy' && getView() !== 'never-play') {
      never.cardVibe = 'company';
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
    tod.timerRunning = false;
    tod.timerEndsAt = 0;
  }

  function resetTodActionTimer(autoStart = false) {
    tod.timerLeftSec = 30;
    tod.timerRunning = Boolean(autoStart && tod.timerEnabled);
    tod.timerEndsAt = tod.timerRunning ? Date.now() + 30000 : 0;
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
      players: buildTodPlayers(tod.players),
      chosenIdx: tod.chosenIdx,
      spinning: tod.spinning,
      promptKind: isNever ? (never.victim ? 'truth' : '') : tod.promptKind,
      handsCount: isNever ? never.handsCount : 0,
      victim: isNever ? never.victim : '',
      neverVibe: never.vibe
    });
  }

  function drawNeverCard(excludeId = '') {
    enforceFamilyFilter();
    const res = neverDeck.draw({ vibe: never.vibe, excludeId, hideAdult: getHideAdult() });
    if (!res?.card) return;
    never.cardId = res.card.id;
    never.cardVibe = res.card.vibe || never.vibe;
    never.text = `…${res.card.text}`;
    never.handsCount = 0;
    never.turnCount += 1;
    never.victim = '';
    if (res.cycled) showToast('Тема пройдена — мешаем новый круг');
    winterCanvas.triggerRoomAnim('lakeSparks', 1);
    winterCanvas.burstAt(0.67, 0.42, never.cardVibe === 'spicy' ? 'coral' : 'gold', 14);
  }

  function drawTodPrompt(kind, excludeId = '') {
    enforceFamilyFilter();
    const res = todDeck.draw({ heat: tod.heat, kind, excludeId });
    if (!res?.card) return;
    tod.promptKind = kind;
    tod.promptId = res.card.id;
    tod.promptText = res.card.text;
    if (kind === 'dare' || kind === 'fant') resetTodActionTimer(true);
    else stopTodActionTimer();
    if (res.cycled) showToast('Колода пройдена — мешаем свежий круг');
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
    const seats = buildTodPlayers(tod.players);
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
    if (action === 'tod-toggle-timer') {
      tod.timerEnabled = !tod.timerEnabled;
      render(true);
      return true;
    }
    if (action === 'tod-toggle-action-timer') {
      if (!['dare', 'fant'].includes(tod.promptKind) || !tod.timerEnabled) return true;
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
        chip.textContent = tod.timerLeftSec > 0 ? `⏱ ${tod.timerLeftSec}с` : 'Время!';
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
      const seats = buildTodPlayers(tod.players);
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
    if (action === 'tod-open-players') {
      root?.querySelector('#tod-players-dialog')?.showModal?.();
      return true;
    }
    if (action === 'tod-import-alias') {
      const names = extractAliasRosterNames(draft);
      if (names.length < 2) return true;
      tod.players = names.map(name => ({ name }));
      tod.chosenIdx = 0;
      saveTodPlayers();
      render(true);
      root?.querySelector('#tod-players-dialog')?.showModal?.();
      showToast('Имена перенесены из Alias');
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
    if (action === 'tod-add-custom') {
      const input = root?.querySelector('#tod-custom-input');
      const added = todDeck.addCustomCard({
        heat: tod.heat,
        kind: tod.customDraftKind,
        text: input?.value || ''
      });
      if (!added) {
        showToast('Напишите хотя бы 4 символа');
        input?.focus?.();
        return true;
      }
      tod.shareCode = '';
      render(true);
      const dlg = root?.querySelector('#tod-custom-dialog');
      dlg?.showModal?.();
      dlg?.querySelector('#tod-custom-input')?.focus?.();
      showToast('Своя карточка добавлена');
      return true;
    }
    if (action === 'tod-del-custom') {
      todDeck.removeCustomCard(button.dataset.id);
      tod.shareCode = '';
      render(true);
      root?.querySelector('#tod-custom-dialog')?.showModal?.();
      return true;
    }
    if (action === 'tod-share-custom') {
      const cards = todDeck.getCustomCards();
      const allowedCards = getHideAdult() ? cards.filter(c => c.heat !== 'hot') : cards;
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
    if (action === 'tod-import-custom') {
      const input = root?.querySelector('#tod-import-input');
      const decoded = decodeCustomDeck(input?.value || '', { expectedGame: 'tod' });
      if (!decoded.ok) {
        showToast(decoded.error);
        input?.focus?.();
        return true;
      }
      const { addedCount } = todDeck.importCustomCards(decoded.cards);
      tod.importOpen = false;
      tod.shareCode = '';
      render(true);
      root?.querySelector('#tod-custom-dialog')?.showModal?.();
      showToast(addedCount ? `Добавлено новых карт: ${addedCount}` : 'Все карты из кода уже есть');
      return true;
    }
    if (action === 'tod-add-player') {
      if (tod.players.length >= 10) return true;
      tod.players.push({ name: '' });
      saveTodPlayers();
      render(true);
      const dlg = root?.querySelector('#tod-players-dialog');
      dlg?.showModal?.();
      dlg?.querySelector(`input[data-tod-player-idx="${tod.players.length - 1}"]`)?.focus?.();
      return true;
    }
    if (action === 'tod-remove-player') {
      const idx = Number(button.dataset.idx);
      if (!Number.isInteger(idx) || idx < 0 || idx >= tod.players.length) return true;
      tod.players.splice(idx, 1);
      const count = buildTodPlayers(tod.players).length;
      tod.chosenIdx = tod.chosenIdx % count;
      saveTodPlayers();
      render(true);
      root?.querySelector('#tod-players-dialog')?.showModal?.();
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
    if (action === 'never-add-custom') {
      const input = root?.querySelector('#never-custom-input');
      const added = neverDeck.addCustomCard({
        vibe: never.vibe,
        text: input?.value || ''
      });
      if (!added) {
        showToast('Напишите хотя бы 4 символа');
        input?.focus?.();
        return true;
      }
      never.shareCode = '';
      render(true);
      const dlg = root?.querySelector('#never-custom-dialog');
      dlg?.showModal?.();
      dlg?.querySelector('#never-custom-input')?.focus?.();
      showToast('Своя карточка добавлена');
      return true;
    }
    if (action === 'never-del-custom') {
      neverDeck.removeCustomCard(button.dataset.id);
      never.shareCode = '';
      render(true);
      root?.querySelector('#never-custom-dialog')?.showModal?.();
      return true;
    }
    if (action === 'never-share-custom') {
      const cards = neverDeck.getCustomCards();
      const allowedCards = getHideAdult() ? cards.filter(c => c.vibe !== 'spicy') : cards;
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
    if (action === 'never-import-custom') {
      const input = root?.querySelector('#never-import-input');
      const decoded = decodeCustomDeck(input?.value || '', { expectedGame: 'never' });
      if (!decoded.ok) {
        showToast(decoded.error);
        input?.focus?.();
        return true;
      }
      const { addedCount } = neverDeck.importCustomCards(decoded.cards);
      never.importOpen = false;
      never.shareCode = '';
      render(true);
      root?.querySelector('#never-custom-dialog')?.showModal?.();
      showToast(addedCount ? `Добавлено новых карт: ${addedCount}` : 'Все карты из кода уже есть');
      return true;
    }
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
      const maxHands = Math.max(10, buildTodPlayers(tod.players).length);
      const delta = action === 'never-hands-inc' ? 1 : -1;
      never.handsCount = Math.min(maxHands, Math.max(0, (never.handsCount || 0) + delta));
      const valNode = root?.querySelector('#never-hands-val');
      if (valNode) valNode.textContent = String(never.handsCount);
      syncScene();
      if (delta > 0) winterCanvas.triggerRoomAnim('playerJump', 0.8);
      return true;
    }
    if (action === 'never-pick-victim') {
      const seats = buildTodPlayers(tod.players);
      if (!seats.length) return true;
      const candidates = seats.filter(s => s.label !== never.victim);
      const pool = candidates.length ? candidates : seats;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      never.victim = picked.label;
      winterCanvas.triggerRoomAnim('playerJump', 1);
      playSound('win');
      render(true);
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
    const todIdx = target.dataset?.todPlayerIdx;
    if (todIdx === undefined) return false;
    const idx = Number(todIdx);
    if (Number.isInteger(idx) && tod.players[idx]) {
      tod.players[idx].name = String(target.value || '').slice(0, 18);
      saveTodPlayers();
      syncScene();
    }
    return true;
  }

  function tickTimer(root) {
    if (getView() !== 'tod-play' || !tod.timerEnabled || !['dare', 'fant'].includes(tod.promptKind) || !tod.timerRunning || !tod.timerEndsAt) {
      return false;
    }
    if (typeof document !== 'undefined' && document.hidden) return true;
    const left = Math.max(0, Math.ceil((tod.timerEndsAt - Date.now()) / 1000));
    if (left !== tod.timerLeftSec) {
      tod.timerLeftSec = left;
      const chip = root?.querySelector('#tod-timer-chip');
      if (chip) {
        chip.textContent = left > 0 ? `⏱ ${left}с` : 'Время!';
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
      customCards: todDeck.getCustomCards(),
      neverCustomCards: neverDeck.getCustomCards(),
      unifyPlayers: extractUnifyNames(tod.players),
      todTotalCards: totalTodDeckSize({ hideAdult }) + (todStats.customTotal || 0),
      neverTotalCards: totalNeverDeckSize({ hideAdult }) + (neverStats.customTotal || 0)
    };
  }

  function applySandbox(scenario) {
    stopWheelSpin();
    stopTodActionTimer();
    if (scenario.heat) tod.heat = scenario.heat;
    if (scenario.turnMode) tod.turnMode = scenario.turnMode;
    if (Array.isArray(scenario.todPlayers)) tod.players = scenario.todPlayers.map(p => ({ name: String(p?.name || '').slice(0, 18) }));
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
    stopWheelSpin();
    stopTodActionTimer();
    todDeck.clearAll();
    neverDeck.clearAll();
    tod.players = [];
    saveTodPlayers();
    tod.heat = 'party';
    tod.turnMode = 'wheel';
    tod.chosenIdx = 0;
    tod.wheelAngle = 0;
    tod.wheelLanded = false;
    tod.promptKind = '';
    tod.promptId = '';
    tod.promptText = '';
    tod.timerEnabled = false;
    tod.timerLeftSec = 30;
    tod.customDraftKind = 'truth';
    tod.shareCode = '';
    tod.importOpen = false;
    never.vibe = 'company';
    never.cardVibe = 'company';
    never.cardId = '';
    never.text = '';
    never.handsCount = 0;
    never.turnCount = 0;
    never.victim = '';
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
    drawNeverCard,
    handleAction,
    handleInput,
    tickTimer,
    getRenderState,
    applySandbox,
    resetAll
  };
}
