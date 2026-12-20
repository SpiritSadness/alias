const $ = id => document.getElementById(id);
let state, journalKey = '', frameVersion = -1, polling = false;
const statuses = { idle: 'Готов к запуску', running: 'Идёт проверка', passed: '✓ Всё пройдено', failed: 'Ошибка', stopped: 'Остановлено' };

async function command(action, query = '') {
  try {
    const response = await fetch(`/api/${action}${query}`, { method: 'POST' });
    if (!response.ok) throw new Error(await response.text());
    render(await response.json());
  } catch (err) { $('current').textContent = `Не удалось выполнить команду: ${err.message}`; }
}

function render(next) {
  state = next;
  document.body.dataset.result = state.status;
  $('status').textContent = state.paused ? 'Ⅱ Пауза · после текущего действия' : statuses[state.status];
  $('phase').textContent = state.phase;
  $('start').disabled = state.running;
  $('pause').disabled = $('step').disabled = $('stop').disabled = !state.running;
  $('pause').textContent = state.paused ? '▶ Продолжить' : 'Ⅱ Пауза';
  const last = state.steps.at(-1);
  $('current').textContent = ['passed', 'failed', 'stopped'].includes(state.status) ? state.phase : last?.label || state.phase;
  $('actions').textContent = state.steps.filter(s => s.status === 'passed').length;
  $('checks').textContent = state.checks.length;
  $('errors').textContent = state.errors.length;
  const key = JSON.stringify([state.steps, state.checks, state.errors]);
  if (journalKey !== key) {
    journalKey = key;
    const journal = $('journal');
    const follow = journal.scrollHeight - journal.scrollTop - journal.clientHeight < 60;
    const entries = [
      ...state.steps.map(s => ({ at: s.at, kind: s.status, icon: s.status === 'passed' ? '✓' : s.status === 'running' ? '→' : '×', text: `${s.number}. ${s.label}` })),
      ...state.checks.map(c => ({ at: c.at, kind: 'check', icon: '✓✓', text: c.label })),
      ...state.errors.map(text => ({ at: 'z', kind: 'failed', icon: '!', text }))
    ].sort((a, b) => a.at.localeCompare(b.at));
    journal.replaceChildren(...entries.map(entry => {
      const row = document.createElement('div'); row.className = `entry ${entry.kind}`;
      const icon = document.createElement('span'); icon.textContent = entry.icon;
      const text = document.createElement('span'); text.textContent = entry.text;
      row.append(icon, text); return row;
    }));
    if (follow) journal.scrollTop = journal.scrollHeight;
  }
  if (state.frame > 0 && state.frame !== frameVersion) {
    frameVersion = state.frame;
    $('screen').src = `/frame.jpg?v=${state.startedAt}-${state.frame}`;
    $('screen').hidden = false; $('placeholder').hidden = true;
  }
  if (state.frame === 0) { frameVersion = -1; $('screen').hidden = true; $('placeholder').hidden = false; }
}

$('start').onclick = () => command('start');
$('pause').onclick = () => command(state?.paused ? 'resume' : 'pause');
$('step').onclick = () => command('step');
$('stop').onclick = () => command('stop');
$('speed').onchange = () => command('speed', `?ms=${$('speed').value}`);
async function poll() {
  if (polling) return;
  polling = true;
  try {
    const response = await fetch('/api/state');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    render(await response.json());
  } catch { $('status').textContent = 'Нет связи с лабораторией'; }
  finally { polling = false; }
}
void poll();
setInterval(poll, 450);
