import { TEAM_COLORS, teamColor } from '../../game-rules.js?v=101';
import { loadDefinitions, selectWordDefinitions, familyProtection } from '../services/definitions-loader.js?v=101';
import { esc } from './dom.js?v=101';

export function openColorsDialog(root, draft, colorTeamIndex) {
  const team = draft.teams[colorTeamIndex];
  if (!team) return;
  root.querySelector('#colors-title').textContent = `Цвет: ${team.name || `команда ${colorTeamIndex + 1}`}`;
  root.querySelector('#color-options').innerHTML = TEAM_COLORS.map(([name, color], index) =>
    `<button class="color-option" style="--team-color:${color}" data-action="set-color" data-index="${index}" aria-label="${name}" aria-pressed="${teamColor(team, colorTeamIndex) === color}"><span style="background:${color}">${teamColor(team, colorTeamIndex) === color ? '✓' : ''}</span><small>${name}</small></button>`
  ).join('');
  root.querySelector('#colors-dialog')?.showModal();
}

// Keep the raw dictionary local and recompute the displayed senses in the
// same synchronous operation that checks the authoritative family policy.
// A token also prevents a late load from repainting a different dialog.
const definitionSessions = new WeakMap();
function concealAdultDefinition(dialog,session) {
  session.title.textContent='';session.body.replaceChildren();
  definitionSessions.delete(dialog);dialog.close();
}
function paintDefinition(dialog,session,hideAdult) {
  if (hideAdult && session.word.category==='adult') {
    concealAdultDefinition(dialog,session);return;
  }
  if (!session.dict || session.renderedPolicy===hideAdult) return;
  const meanings=selectWordDefinitions(session.dict,session.word.family,hideAdult);
  session.body.innerHTML=(meanings.length
    ? meanings.map(text=>`<p>${esc(text)}</p>`).join('')
    : '<p>Для этого слова пока нет пояснения.</p>')+
    `<p class="definition-source"><a href="https://ru.wiktionary.org/wiki/${encodeURIComponent(session.word.text)}" target="_blank" rel="noopener">Открыть в Викисловаре ↗</a></p>`;
  session.renderedPolicy=hideAdult;
}
// Check an already open definition too, even if another window's storage
// event has not arrived yet. Ordinary neutral content remains available.
export function refreshOpenDefinitionDialog(root,{getHideAdult=()=>false}={}) {
  const dialog=root.querySelector('#definition-dialog[open]');
  const session=dialog&&definitionSessions.get(dialog);
  if (!session)return;
  paintDefinition(dialog,session,familyProtection(getHideAdult));
}
export async function openDefinitionDialog(root, word, { getHideAdult = () => false } = {}) {
  const dialog = root.querySelector('#definition-dialog');
  const title = root.querySelector('#definition-title');
  const body = root.querySelector('#definition-body');
  if (!dialog || !title || !body) return;
  if (familyProtection(getHideAdult) && word.category==='adult')return;
  const session={word,title,body,dict:null,renderedPolicy:null};
  definitionSessions.set(dialog,session);
  title.textContent = word.text;
  body.innerHTML = '<p class="field-note">Загружаем толкование…</p>';
  dialog.showModal();
  title.focus({ preventScroll: true });
  const stillOpen=()=>dialog.isConnected&&dialog.open&&definitionSessions.get(dialog)===session;
  try {
    session.dict=await loadDefinitions();
    if(stillOpen())paintDefinition(dialog,session,familyProtection(getHideAdult));
  } catch {
    if(!stillOpen())return;
    if(familyProtection(getHideAdult)&&word.category==='adult'){concealAdultDefinition(dialog,session);return;}
    body.innerHTML = '<p>Не удалось загрузить значение слова. Проверьте интернет и попробуйте ещё раз.</p>' +
      `<p class="definition-source"><a href="https://ru.wiktionary.org/wiki/${encodeURIComponent(word.text)}" target="_blank" rel="noopener">Открыть в Викисловаре ↗</a></p>`;
  }
}
