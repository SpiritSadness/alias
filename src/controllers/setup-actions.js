import { buildCompanySeats } from '../services/company-roster.js?v=82';
import { selectedCategories } from '../../game-rules.js?v=101';
import { playStyle } from '../../play-modes.js?v=82';
import { clampInt } from '../engine/game-state.js?v=101';
import { normalizePartyMode } from '../engine/party-challenges.js?v=82';
import { refreshCategorySetupUi, setupSummaryDetails } from '../ui/setup-view.js?v=101';

export const MAX_PLAYERS_PER_TEAM = 10;

export const NEW_YEAR_TEAM_NAMES = [
  'Мандарины', 'Хлопушки', 'Снежки', 'Шишки', 'Бенгалы', 'Оливье', 'Гирлянды', 'Сугробы',
  'Пряники', 'Олени', 'Эльфы', 'Варежки', 'Санки', 'Валенки', 'Метелица', 'Искры',
  'Льдинки', 'Сосульки', 'Куранты', 'Шуба', 'Конфетти', 'Глинтвейн', 'Снеговики', 'Карамельки',
  'Снегурочки', 'Морозы', 'Хвоя', 'Кометы', 'Колокольцы', 'Шары', 'Волшебники', 'Снежинки',
  'Тройка', 'Венок', 'Салют', 'Светлячки', 'Хрусталь', 'Какао', 'Пушистики', 'Ёлки'
];

const GENERIC_PLAYER_NAME_RE = /^игрок\s*\d+$/i;

function shuffleList(items, random = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1)) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** True when all Alias player slots are empty or neutral defaults like "Игрок 1". */
export function hasOnlyGenericAliasPlayers(draft) {
  if (!draft) return true;
  const teamNames = (draft.teams || []).flatMap(t => t?.players || []);
  const pairNames = (draft.participants || []).map(p => p?.name || '');
  const all = [...teamNames, ...pairNames].map(n => String(n || '').trim()).filter(Boolean);
  return all.length === 0 || all.every(name => GENERIC_PLAYER_NAME_RE.test(name));
}

/** Sync shared Unify company names straight into Alias pairs and team slots. */
export function applyCompanyToAliasDraft(draft, unifyPlayers = [], { shuffle = false, random = Math.random } = {}) {
  if (!draft || !Array.isArray(unifyPlayers) || !unifyPlayers.length) return false;
  const seats = buildCompanySeats(unifyPlayers);
  // Alias's historical scoring model uses *display strings* as keys. Keep its
  // uniqueness guarantee without ever changing the names in the shared roster.
  const key = value => value.trim().toLocaleLowerCase('ru');
  const reserved = new Set(seats.map(p => key(p.label)));
  const counts = new Map();
  for (const p of seats) counts.set(key(p.label), (counts.get(key(p.label)) || 0) + 1);
  const known = new Set();
  const unique = seats.map(p => {
    let name = p.label;
    if (counts.get(key(name)) > 1) {
      let n = p.slot + 1;
      do {
        const suffix = ` №${n}`;
        name = p.label.slice(0, 18 - suffix.length).trimEnd() + suffix;
        n += 10;
      } while (reserved.has(key(name)) || known.has(key(name)));
    }
    known.add(key(name));
    return { id: p.id, name };
  });
  const list = shuffle ? shuffleList(unique, random) : unique;
  function padding(from, taken) {
    let n = from;
    while (taken.has(key(`Игрок ${n}`))) n++;
    const name = `Игрок ${n}`;
    taken.add(key(name));
    return name;
  }

  draft.participants = list.map(p => ({ ...p }));
  const pairNames = new Set(known);
  while (draft.participants.length < 3) {
    draft.participants.push({ id: crypto.randomUUID(), name: padding(draft.participants.length + 1, pairNames) });
  }
  if (draft.teams.length >= 2) {
    // Duel is two *sides* of one or more people, not a two-person cap.
    const duel = playStyle(draft) === 'versus';
    const targetTeams = duel ? 2 : draft.teams.length;
    for (let t = 0; t < targetTeams; t++) draft.teams[t].players = [];
    list.forEach((p, i) => { draft.teams[i % targetTeams].players.push(p.name); });
    for (let t = 0; t < targetTeams; t++) {
      while (draft.teams[t].players.length < (duel ? 1 : 2)) {
        draft.teams[t].players.push(padding(t * 2 + draft.teams[t].players.length + 1, known));
      }
    }
  }
  return true;
}

/** Randomly redistribute current Alias team players evenly across teams. */
export function shuffleAliasTeams(draft, { random = Math.random } = {}) {
  if (!draft || !Array.isArray(draft.teams) || draft.teams.length < 2) return false;
  const style = playStyle(draft);
  const teams = style === 'versus' ? draft.teams.slice(0, 2) : draft.teams;
  const pool = teams.flatMap(t => (t?.players || []).map(p => String(p || '').trim()).filter(Boolean));
  if (pool.length < 2) return false;
  const mixed = shuffleList(pool, random);
  for (const team of teams) team.players = [];
  mixed.forEach((name, i) => { teams[i % teams.length].players.push(name); });
  return true;
}

export function pickNewYearTeamNames(count, currentNames = []) {
  const avoid = new Set(currentNames.map(n => String(n || '').trim()));
  let candidates = NEW_YEAR_TEAM_NAMES.filter(name => !avoid.has(name));
  if (candidates.length < count) candidates = [...NEW_YEAR_TEAM_NAMES];
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, count);
}

export function nextDefaultTeamName(teams) {
  const letters = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З'];
  const used = new Set((teams || []).map(t => String(t?.name || '').trim().toLocaleLowerCase('ru')));
  for (const letter of letters) {
    const candidate = `Команда ${letter}`;
    if (!used.has(candidate.toLocaleLowerCase('ru'))) return candidate;
  }
  return `Команда ${(teams?.length || 0) + 1}`;
}

const NUMERIC_FIELDS = {
  'target-score': 'targetScore',
  'round-count': 'roundCount',
  'round-seconds': 'roundSeconds',
  'word-seconds': 'wordSeconds'
};

/**
 * Handle setup wizard button actions cleanly; returns true if handled.
 */
export function handleSetupAction({ action, button, draft, root, wordPool, render, persistUi, unifyPlayers = [] }) {
  if (action === 'set-number-preset') {
    const field = button.dataset.field;
    const val = Number(button.dataset.value);
    const prop = NUMERIC_FIELDS[field];
    if (!prop || !Number.isFinite(val)) return true;
    draft[prop] = val;
    const input = root.querySelector(`input[data-field="${field}"]`);
    if (input) input.value = String(val);
    const group = button.closest('.preset-chips');
    if (group) {
      for (const chip of group.querySelectorAll('.preset-chip')) {
        chip.classList.toggle('active', Number(chip.dataset.value) === val);
      }
    }
    const summary = root.querySelector('#setup-summary-values');
    if (summary) summary.innerHTML = setupSummaryDetails(draft, wordPool);
    persistUi();
    return true;
  }
  if (action === 'categories-all') {
    draft.categories = [];
    draft.category = 'all';
    refreshCategorySetupUi(root, draft, wordPool);
    persistUi();
    return true;
  }
  if (action === 'set-play-style') {
    const nextStyle = ['pairs', 'versus'].includes(button.dataset.value) ? button.dataset.value : 'teams';
    const formatChanged = nextStyle !== playStyle(draft);
    if (formatChanged && unifyPlayers.length) {
      // Only remap auto-filled teams; never replace an independently edited
      // Alias setup or a live match when switching a tab.
      const oldMembers = JSON.stringify(draft.teams.map(t => t.players));
      const oldPairs = JSON.stringify(draft.participants.map(p => p.name));
      const projected = ['teams', 'versus'].some(style => {
        const probe = structuredClone(draft);
        probe.playStyle = style;
        applyCompanyToAliasDraft(probe, unifyPlayers);
        return JSON.stringify(probe.teams.map(t => t.players)) === oldMembers &&
          JSON.stringify(probe.participants.map(p => p.name)) === oldPairs;
      });
      draft.playStyle = nextStyle;
      if (projected) applyCompanyToAliasDraft(draft, unifyPlayers);
    } else draft.playStyle = nextStyle;
    render(true);
    if (formatChanged) {
      const roster = root?.querySelector?.('.is-participants .wizard-scroll');
      if (roster) roster.scrollTop = 0;
    }
    return true;
  }
  if (action === 'add-participant') {
    if (draft.participants.length < 12) {
      draft.participants.push({ id: crypto.randomUUID(), name: '' });
      render(true, { revealSelector: '.team-grid > :last-child' });
    }
    return true;
  }
  if (action === 'remove-participant') {
    const idx = Number(button.dataset.index);
    if (draft.participants.length > 3 && Number.isInteger(idx) && idx >= 0 && idx < draft.participants.length) {
      draft.participants.splice(idx, 1);
    }
    render(true);
    return true;
  }
  if (action === 'set-mode') {
    draft.mode = button.dataset.value === 'custom' ? 'custom' : 'classic';
    render(true);
    return true;
  }
  if (action === 'set-timer-mode') {
    draft.timerMode = button.dataset.value === 'word' ? 'word' : 'round';
    render(true);
    return true;
  }
  if (action === 'set-score-mode') {
    draft.scoreMode = button.dataset.value === 'round' ? 'round' : 'target';
    render(true);
    return true;
  }
  if (action === 'set-tie-mode') {
    draft.tieMode = button.dataset.value === 'sudden' ? 'sudden' : 'round';
    render(true);
    return true;
  }
  if (action === 'set-skip-penalty') {
    draft.skipPenalty = Number(button.dataset.value) === 1 ? 1 : 0;
    render(true);
    return true;
  }
  if (action === 'set-steal-enabled') {
    draft.stealEnabled = Number(button.dataset.value) === 1;
    render(true);
    return true;
  }
  if (action === 'set-party-mode') {
    draft.partyMode = normalizePartyMode(button.dataset.value);
    render(true);
    return true;
  }
  if (action === 'set-difficulty') {
    draft.difficulty = ['easy', 'medium', 'hard'].includes(button.dataset.value) ? button.dataset.value : 'mixed';
    render(true);
    return true;
  }
  if (action === 'set-allow-repeats') {
    draft.allowRepeats = Number(button.dataset.value) === 1;
    render(true);
    return true;
  }
  if (action === 'add-team') {
    if (draft.teams.length < 6) {
      draft.teams.push({ id: crypto.randomUUID(), name: nextDefaultTeamName(draft.teams), players: ['', ''] });
      render(true, { revealSelector: '.team-grid > :last-child' });
    }
    return true;
  }
  if (action === 'remove-team') {
    const idx = Number(button.dataset.team);
    if (draft.teams.length > 2 && Number.isInteger(idx) && idx >= 0 && idx < draft.teams.length) {
      draft.teams.splice(idx, 1);
    }
    render(true);
    return true;
  }
  if (action === 'add-player') {
    const teamIdx = Number(button.dataset.team);
    const team = draft.teams[teamIdx];
    if (team && team.players.length < MAX_PLAYERS_PER_TEAM) {
      team.players.push('');
      render(true, { revealSelector: `.team-grid > :nth-child(${teamIdx + 1}) .player-row:last-child` });
    }
    return true;
  }
  if (action === 'remove-player') {
    const team = draft.teams[Number(button.dataset.team)];
    const playerIdx = Number(button.dataset.player);
    const minPlayers = playStyle(draft) === 'versus' ? 1 : 2;
    if (team && team.players.length > minPlayers && Number.isInteger(playerIdx) && playerIdx >= 0 && playerIdx < team.players.length) {
      team.players.splice(playerIdx, 1);
      render(true);
    }
    return true;
  }
  if (action === 'shuffle-teams') {
    if (shuffleAliasTeams(draft)) render(true);
    return true;
  }
  if (action === 'randomize-teams') {
    const picked = pickNewYearTeamNames(draft.teams.length, draft.teams.map(t => t.name));
    draft.teams.forEach((team, idx) => {
      team.name = picked[idx];
    });
    render(true);
    return true;
  }
  return false;
}

/** Handle live input events on setup roster and numeric rule inputs with bounds protection. */
export function handleSetupInput({ input, draft, view, root, wordPool, persistUi }) {
  const field = input.dataset.field;
  if (field === 'team-name') {
    const team = draft.teams[Number(input.dataset.team)];
    if (team) team.name = input.value;
  } else if (field === 'participant-name') {
    const person = draft.participants[Number(input.dataset.index)];
    if (person) person.name = input.value;
  } else if (field === 'player') {
    const team = draft.teams[Number(input.dataset.team)];
    const pIdx = Number(input.dataset.player);
    if (team && Number.isInteger(pIdx) && pIdx >= 0 && pIdx < team.players.length) {
      team.players[pIdx] = input.value;
    }
  } else {
    const prop = NUMERIC_FIELDS[field];
    if (!prop || input.value === '' || !Number.isFinite(Number(input.value))) return;
    draft[prop] = Number(input.value);
    const group = input.closest('.field')?.querySelector('.preset-chips');
    if (group) {
      for (const chip of group.querySelectorAll('.preset-chip')) {
        chip.classList.toggle('active', Number(chip.dataset.value) === Number(input.value));
      }
    }
  }
  const summary = root.querySelector('#setup-summary-values');
  if (view === 'setup' && summary) summary.innerHTML = setupSummaryDetails(draft, wordPool);
  persistUi();
}

/** Handle change events (blur/clamp and category multi-select) on setup controls. */
export function handleSetupChange({ input, draft, view, root, wordPool, persistUi }) {
  const field = input.dataset.field;
  if (!field) return false;

  if (field === 'category-multi') {
    const selected = new Set(selectedCategories(draft));
    if (input.checked) selected.add(input.value);
    else selected.delete(input.value);
    draft.categories = [...selected];
    draft.category = selected.size === 1 ? [...selected][0] : 'all';
    refreshCategorySetupUi(root, draft, wordPool);
    persistUi();
    return true;
  }

  if (field === 'team-name') {
    const team = draft.teams[Number(input.dataset.team)];
    if (team) team.name = input.value;
  } else if (field === 'participant-name') {
    const person = draft.participants[Number(input.dataset.index)];
    if (person) person.name = input.value;
  } else if (field === 'player') {
    const team = draft.teams[Number(input.dataset.team)];
    const pIdx = Number(input.dataset.player);
    if (team && Number.isInteger(pIdx) && pIdx >= 0 && pIdx < team.players.length) {
      team.players[pIdx] = input.value;
    }
  } else if (field === 'target-score') draft.targetScore = clampInt(input.value, 5, 200);
  else if (field === 'round-count') draft.roundCount = clampInt(input.value, 2, 20);
  else if (field === 'round-seconds') draft.roundSeconds = clampInt(input.value, 10, 600);
  else if (field === 'word-seconds') draft.wordSeconds = clampInt(input.value, 10, 600);
  else if (field === 'category') draft.category = input.value;
  else if (field === 'difficulty') draft.difficulty = input.value;
  else if (field === 'skip-penalty') draft.skipPenalty = Number(input.value) === 1 ? 1 : 0;

  if (NUMERIC_FIELDS[field]) input.value = String(draft[NUMERIC_FIELDS[field]]);
  if (view === 'setup' && ['category', 'difficulty', 'skip-penalty', ...Object.keys(NUMERIC_FIELDS)].includes(field)) {
    const summary = root.querySelector('#setup-summary-values');
    if (summary) summary.innerHTML = setupSummaryDetails(draft, wordPool);
    const fresh = wordPool.countFresh(draft);
    const count = root.querySelector('#setup-word-count');
    if (count) count.textContent = fresh.toLocaleString('ru');
  }
  persistUi();
  return true;
}
