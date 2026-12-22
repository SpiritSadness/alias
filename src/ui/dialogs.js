import { TEAM_COLORS, teamColor } from '../../game-rules.js?v=67';
import { getWordDefinitions } from '../services/definitions-loader.js?v=67';
import { esc } from './dom.js?v=67';

export function openColorsDialog(root, draft, colorTeamIndex) {
  const team = draft.teams[colorTeamIndex];
  if (!team) return;
  root.querySelector('#colors-title').textContent = `Цвет: ${team.name || `команда ${colorTeamIndex + 1}`}`;
  root.querySelector('#color-options').innerHTML = TEAM_COLORS.map(([name, color], index) =>
    `<button class="color-option" style="--team-color:${color}" data-action="set-color" data-index="${index}" aria-label="${name}" aria-pressed="${teamColor(team, colorTeamIndex) === color}"><span style="background:${color}">${teamColor(team, colorTeamIndex) === color ? '✓' : ''}</span><small>${name}</small></button>`
  ).join('');
  root.querySelector('#colors-dialog')?.showModal();
}

export async function openDefinitionDialog(root, word) {
  const dialog = root.querySelector('#definition-dialog');
  const title = root.querySelector('#definition-title');
  const body = root.querySelector('#definition-body');
  if (!dialog || !title || !body) return;

  title.textContent = word.text;
  body.innerHTML = '<p class="field-note">Загружаем толкование…</p>';
  dialog.showModal();
  title.focus({ preventScroll: true });

  try {
    const meanings = await getWordDefinitions(word.family);
    if (!dialog.open || title.textContent !== word.text) return;
    body.innerHTML = (meanings.length
      ? meanings.map(text => `<p>${esc(text)}</p>`).join('')
      : '<p>Короткое толкование для этого слова пока не добавлено.</p>') +
      `<p class="definition-source"><a href="https://ru.wiktionary.org/wiki/${encodeURIComponent(word.text)}" target="_blank" rel="noopener">Открыть в Викисловаре ↗</a></p>`;
  } catch {
    if (!dialog.open || title.textContent !== word.text) return;
    body.innerHTML = '<p>Не удалось загрузить словарь толкований. Проверьте подключение или обновите офлайн-кэш.</p>' +
      `<p class="definition-source"><a href="https://ru.wiktionary.org/wiki/${encodeURIComponent(word.text)}" target="_blank" rel="noopener">Открыть в Викисловаре ↗</a></p>`;
  }
}
