import { WORDS } from '../../words.js?v=101';
import { TEAM_COLORS } from '../../game-rules.js?v=101';
import { pauseGame } from '../../session.js?v=82';
import { canReview } from '../../review.js?v=101';
import {
  settingsSnapshot, validateDraft, validateRoster, validateRules, validateWords,
  createNewGame, starterKey, isGameResumable, isGameFinished
} from '../engine/game-state.js?v=101';
import {
  guessedTurnFamilies, applySpecialAnswerState, applyUndoState, applyLastWordState,
  advanceToHandoffState, applyToggleRoundWordState, applyUpdateLastWordRoundState,
  applyCompletedWordState, applyCompletedLastWordState,
  applyPauseTimerState, applyResumeTimerState, applyStopDepletedState,
  applyExpandPoolState, applyRestartPoolState, applyStartTiebreakState,
  applySuddenAnswerState, applyExtraTargetState, applyNewRoundState, applyFinishDrawState
} from '../engine/turn-engine.js?v=101';
import { removeMatchRecord } from '../engine/match-stats.js?v=101';
import {
  getSeen, exportSeen, importSeen, getMatchHistory, deleteMatchHistoryEntry, clearMatchHistory
} from '../../storage.js?v=101';
import { openColorsDialog, openDefinitionDialog } from '../ui/dialogs.js?v=101';
import { handleSetupAction } from './setup-actions.js?v=101';

/**
 * Alias game lifecycle, setup wizard, dictionary, history, and stats actions.
 * Keeps app.js focused on orchestration and routing across Unify games.
 */
export async function handleAliasAction({
  action,
  button,
  game,
  sandboxMode,
  root,
  wordPool,
  store,
  partyController,
  winterCanvas,
  playSound,
  triggerHaptic,
  showToast,
  render,
  navigation,
  closeOverlay,
  showHome,
  goSetupStep,
  setupError,
  resolvedReviewWord,
  getHideAdult = () => false,
  nextWord,
  performAnswer,
  reserveSuddenWord,
  flushTurnSeen,
  beginCountdown,
  saveAliasResult,
  finishTurn,
  state
}) {
  if (action === 'stop-depleted') {
    if (!applyStopDepletedState(game)) return true;
    await saveAliasResult(game);
    render(true);
    return true;
  }
  if (action === 'expand-pool') {
    if (!applyExpandPoolState(game)) return true;
    await nextWord();
    return true;
  }
  if (action === 'restart-pool') {
    if (!['empty', 'depleted', 'tieEmpty'].includes(game?.phase)) return true;
    const wasTieEmpty = game.phase === 'tieEmpty';
    const families = wordPool.getFamiliesForSettings(game);
    if (!game.allowRepeats) {
      await store.resetSeenFamilies(families);
    }
    if (!applyRestartPoolState(game, families)) return true;
    showToast('Слова набора снова в игре');
    if (wasTieEmpty) await reserveSuddenWord();
    else await nextWord();
    return true;
  }
  if (action === 'setup-next') { goSetupStep((state.getDraft().setupStep || 0) + 1); return true; }
  if (action === 'setup-back-step') { goSetupStep((state.getDraft().setupStep || 0) - 1); return true; }
  if (action === 'setup-step') { goSetupStep(Number(button.dataset.step)); return true; }
  if (action === 'setup-prev') { await showHome(); return true; }
  if (action === 'repeat-settings' && state.getDraft().previousSettings) {
    pauseGame(game);
    if (game) await store.saveGame(game);
    const cur = state.getDraft();
    state.setDraft({ ...cur, ...settingsSnapshot(cur.previousSettings), setupStep: 0, setupFurthest: 2 });
    state.setView('setup');
    render(true);
    return true;
  }
  if (action === 'confirm-history-import' && state.getPendingHistory() && ['setup', 'words'].includes(state.getView())) {
    const preview = state.getPendingHistory();
    await importSeen(preview.records);
    state.setPendingHistory(null);
    wordPool.replaceSeen(await getSeen());
    closeOverlay();
    render(true);
    showToast('История из файла добавлена');
    return true;
  }
  if (action === 'back') {
    if (['setup', 'stats', 'words'].includes(state.getView())) await showHome();
    else navigation?.back();
    return true;
  }
  if (action === 'close-dialog') {
    state.setPendingHistory(null);
    state.setPendingWordReset(null);
    closeOverlay();
    return true;
  }
  if (action === 'ask-reset-pack') {
    const packId = button.dataset.pack;
    const packName = button.dataset.packName || packId;
    if (!packId) return true;
    state.setPendingWordReset({ packId, packName });
    const title = root.querySelector('#reset-words-title');
    const desc = root.querySelector('#reset-words-description');
    if (title) title.textContent = `Снова играть со словами темы «${packName}»?`;
    if (desc) desc.textContent = 'Угаданные слова этой темы снова появятся в игре. Остальные темы и статистика не изменятся.';
    root.querySelector('#reset-words-dialog')?.showModal();
    return true;
  }
  if (action === 'ask-reset-all-words') {
    state.setPendingWordReset({ packId: null, packName: '' });
    const title = root.querySelector('#reset-words-title');
    const desc = root.querySelector('#reset-words-description');
    if (title) title.textContent = 'Снова играть со словами всех тем?';
    if (desc) desc.textContent = 'История угаданных слов очистится во всех темах, включая 18+. Статистика побед сохранится.';
    root.querySelector('#reset-words-dialog')?.showModal();
    return true;
  }
  if (action === 'confirm-reset-words' && state.getPendingWordReset()) {
    const { packId, packName } = state.getPendingWordReset();
    state.setPendingWordReset(null);
    const families = packId ? wordPool.getCategoryFamilies(packId) : null;
    await store.resetSeenFamilies(families);
    closeOverlay();
    render(true);
    showToast(packId ? `Слова темы «${packName}» снова в игре` : 'История угаданных слов очищена');
    return true;
  }
  if (action === 'open-categories') {
    root.querySelector('#categories-dialog')?.showModal();
    return true;
  }
  if (action === 'open-colors') {
    const teamIdx = Number(button.dataset.team);
    state.setColorTeamIndex(teamIdx);
    openColorsDialog(root, state.getDraft(), teamIdx);
    return true;
  }
  if (action === 'set-color') {
    const choice = TEAM_COLORS[Number(button.dataset.index)];
    const teamIdx = state.getColorTeamIndex();
    const curDraft = state.getDraft();
    if (!choice || !curDraft.teams[teamIdx]) return true;
    curDraft.teams[teamIdx].color = choice[1];
    const swatchBtn = root.querySelector(`[data-action="open-colors"][data-team="${teamIdx}"]`);
    if (swatchBtn) swatchBtn.style.background = choice[1];
    swatchBtn?.closest('.team-card')?.style.setProperty('--team-color', choice[1]);
    closeOverlay();
    store.persistUi();
    return true;
  }
  if (action === 'open-definition') {
    if (!canReview(game) || state.getView() !== 'game') return true;
    const word = resolvedReviewWord(button.dataset.word);
    if (!word) return true;
    await openDefinitionDialog(root, word, { getHideAdult });
    return true;
  }
  if (action === 'home') { await showHome(); return true; }
  if (action === 'open-stats') {
    if(!sandboxMode)state.setMatchHistory(await getMatchHistory());
    state.setView('stats'); render(true); return true;
  }
  if (action === 'open-words') { state.setView('words'); render(true); return true; }
  if (action === 'set-words-filter') {
    state.setWordsFilter(['mixed', 'easy', 'medium', 'hard'].includes(button.dataset.value) ? button.dataset.value : 'mixed');
    render(true);
    return true;
  }
  if (action === 'ask-discard-game') { root.querySelector('#discard-game-dialog')?.showModal(); return true; }
  if (action === 'confirm-discard-game') {
    closeOverlay();
    const families = ['round', 'playing', 'lastWord', 'depleted', 'empty'].includes(game?.phase) ? guessedTurnFamilies(game) : [];
    await store.discardGame({ families });
    render(true);
    showToast('Незавершённая партия удалена');
    return true;
  }
  if (action === 'delete-match') {
    const id = button.dataset.id;
    if (sandboxMode) state.setSandboxMatches(removeMatchRecord(state.getSandboxMatches() || [], id));
    else {
      state.setMatchHistory(game && game.gameId === id && isGameFinished(game)
        ? await store.discardGame({ history: 'remove' }) : await deleteMatchHistoryEntry(id));
    }
    render(true);
    showToast('Запись удалена');
    return true;
  }
  if (action === 'ask-clear-stats') { root.querySelector('#clear-stats-dialog')?.showModal(); return true; }
  if (action === 'confirm-clear-stats') {
    closeOverlay();
    if (sandboxMode) state.setSandboxMatches([]);
    else {
      state.setMatchHistory(game && isGameFinished(game)
        ? await store.discardGame({ history: 'clear' }) : await clearMatchHistory());
    }
    render(true);
    showToast('Статистика очищена');
    return true;
  }
  if (action === 'new-game') {
    pauseGame(game);
    if (game && isGameResumable(game)) await store.saveGame(game);
    state.setStartingConfirmed(false);
    const curDraft = state.getDraft();
    curDraft.setupStep = 0;
    curDraft.setupFurthest = 2;
    state.setView('setup');
    render(true);
    return true;
  }
  if (action === 'resume-game') {
    closeOverlay();
    state.setView('game');
    if (game?.phase === 'countdown') {
      await beginCountdown(game.countdownNext || 'turn');
      return true;
    }
    render(true);
    return true;
  }
  if (action === 'confirm-start') {
    state.setStartingConfirmed(true);
    return startGameFlow();
  }
  if (handleSetupAction({
    action,
    button,
    draft: state.getDraft(),
    root,
    wordPool,
    render,
    persistUi: store.persistUi,
    unifyPlayers: partyController.getRenderState().unifyPlayers
  })) {
    if (action === 'shuffle-teams') showToast('Команды перемешаны');
    return true;
  }
  if (action === 'toggle-round-word' || action === 'set-round-last-word') {
    const changed = action === 'toggle-round-word'
      ? applyToggleRoundWordState(game, button.dataset.word,{occurrenceId:button.dataset.occurrenceId||undefined,expectedStatus:button.dataset.status||undefined})
      : applyUpdateLastWordRoundState(game, Number(button.dataset.index));
    if (changed) {
      // A points-mode correction at the end of a full cycle can reach the
      // victory threshold. Keep the saved game and completed match in step.
      if (game.phase === 'finished' || game.phase === 'gameTie') {
        await store.saveGame(game,{reconcileMatchHistory:true,correctionSeen:guessedTurnFamilies(game)});
        if (!sandboxMode) state.setMatchHistory(await getMatchHistory());
      } else await store.saveGame(game);
      render(true);
      showToast(action==='toggle-round-word'?'Ответ изменён':'Последнее слово обновлено');
    }
    return true;
  }
  if (action === 'set-completed-word' || action === 'set-completed-last-word') {
    const request={gameId:button.dataset.gameId,roundNumber:Number(button.dataset.roundNumber),
      turnIndex:Number(button.dataset.turnIndex),wordIndex:Number(button.dataset.wordIndex),
      text:button.dataset.word,occurrenceId:button.dataset.occurrenceId||undefined,status:button.dataset.status,teamIndex:Number(button.dataset.index)};
    const changed=action==='set-completed-word'
      ? applyCompletedWordState(game,request):applyCompletedLastWordState(game,request);
    if(changed) {
      const guessed=game.turnHistory[request.turnIndex].words.filter(w=>w.text===request.text && (!request.occurrenceId || w.occurrenceId===request.occurrenceId) && w.status==='guessed').map(w=>w.family).filter(Boolean);
      await store.saveGame(game,{reconcileMatchHistory:true,correctionSeen:guessed});
      if(!sandboxMode)state.setMatchHistory(await getMatchHistory());
      render(true);
      showToast('Ответ изменён');
    }
    return true;
  }
  if (action === 'start-game') {
    await startGameFlow();
    return true;
  }
  if (action === 'start-turn' && game?.phase === 'handoff') { await beginCountdown(); return true; }
  if (action === 'start-tiebreak') {
    const result = applyStartTiebreakState(game);
    if (result.status === 'full-circle') {
      if (result.action === 'extra-target' && applyExtraTargetState(game)) {
        await store.saveGame(game);
        render(true);
      }
      return true;
    }
    if (result.status !== 'ok') return true;
    await store.saveGame(game);
    render(true);
    return true;
  }
  if (action === 'start-sudden' && game?.phase === 'suddenHandoff') { await beginCountdown('sudden'); return true; }
  if (action === 'skip-sudden' && game?.phase === 'suddenWord') { await reserveSuddenWord(); return true; }
  if (action === 'sudden-answer') {
    if (!applySuddenAnswerState(game, Number(button.dataset.index))) return true;
    await saveAliasResult(game);
    playSound('win');
    triggerHaptic('win');
    render(true);
    return true;
  }
  if (action === 'extra-target') {
    if (!applyExtraTargetState(game)) return true;
    await store.saveGame(game);
    render(true);
    return true;
  }
  if (action === 'correct' || action === 'skip') { await performAnswer(action); return true; }
  if (action === 'special-answer') {
    const prevWordText = game?.word?.text || '';
    const idx = Number(button.dataset.index);
    const result = applySpecialAnswerState(game, idx);
    if (result.status !== 'ok') return true;
    if (result.finished) { await finishTurn(); return true; }
    await nextWord({
      flyDirection: idx >= 0 ? 'right' : 'left',
      prevWordText,
      scoreDelta: idx >= 0 ? 1 : 0,
      teamIndex: idx >= 0 ? idx : null
    });
    return true;
  }
  if (action === 'last-word') {
    if (!applyLastWordState(game, Number(button.dataset.index))) return true;
    await finishTurn();
    return true;
  }
  if (action === 'end-turn') { await finishTurn(); return true; }
  if (action === 'next-turn') {
    await flushTurnSeen(game);
    advanceToHandoffState(game);
    await store.saveGame(game);
    render(true);
    return true;
  }
  if (action === 'new-round') {
    const freshCount = wordPool.countFresh(game);
    if (!applyNewRoundState(game, freshCount)) return true;
    await store.saveGame(game);
    render(true);
    return true;
  }
  if (action === 'finish-draw') {
    if (!applyFinishDrawState(game)) return true;
    await saveAliasResult(game);
    render(true);
    return true;
  }
  if (action === 'pause-timer') {
    if (!applyPauseTimerState(game)) return true;
    await store.saveGame(game);
    render(true);
    return true;
  }
  if (action === 'resume-timer') {
    if (!applyResumeTimerState(game)) return true;
    await store.saveGame(game);
    render(true);
    return true;
  }
  if (action === 'undo') {
    const undone = applyUndoState(game);
    if (!undone) return true;
    await store.saveGame(game);
    render();
    showToast('Начисление отменено');
    return true;
  }
  if (action === 'export-history') {
    const records = await exportSeen();
    const blob = new Blob([JSON.stringify({ format: 'svoyi-slova-history-v1', records }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alias-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('История слов сохранена');
    return true;
  }
  if (action === 'import-history') {
    root.querySelector('#history-file')?.click();
    return true;
  }
  return false;

  async function startGameFlow() {
    const curDraft = state.getDraft();
    const stepChecks = [
      [0, validateRoster(curDraft)],
      [1, validateRules(curDraft)],
      [2, validateWords(curDraft, WORDS, wordPool.getSeenSet())]
    ];
    for (const [stepIdx, stepErr] of stepChecks) {
      if (stepErr) {
        if (curDraft.setupStep !== stepIdx) {
          curDraft.setupStep = stepIdx;
          render(true);
        }
        setupError(stepErr);
        return true;
      }
    }
    const error = validateDraft(curDraft, WORDS, wordPool.getSeenSet());
    if (error) { setupError(error); return true; }
    if (isGameResumable(game) && !state.getStartingConfirmed()) {
      root.querySelector('#new-game-dialog')?.showModal();
      return true;
    }
    state.setStartingConfirmed(false);
    if (['round', 'playing', 'lastWord', 'depleted', 'empty'].includes(game?.phase)) await flushTurnSeen(game);
    const nextGame = createNewGame({
      draft: curDraft,
      observedRevision: store.getObservedRevision(),
      avoidStarter: curDraft.lastStarter || null
    });
    curDraft.lastStarter = starterKey(nextGame);
    state.setView('game');
    await store.saveGame(nextGame, { replace: true });
    curDraft.previousSettings = settingsSnapshot(curDraft);
    winterCanvas.burstAt(0.5, 0.5, 'gold', 24);
    render(true);
    return true;
  }
}
