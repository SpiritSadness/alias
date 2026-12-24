import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { run } from '../tests/e2e-smoke.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'scripts', 'test-lab');
const output = path.join(root, '.test-lab');
const port = Number(process.env.LAB_PORT || 4174);
const origin = `http://127.0.0.1:${port}`;
const exec = promisify(execFile);
let state = { status: 'idle', phase: 'Готов к запуску', delay: 900, steps: [], checks: [], errors: [], frame: 0 };
let browser, page, frame, captureBusy = false, running = false, paused = false, stopped = false, permits = 0;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function snapshot() {
  return { ...state, paused, running };
}

async function capture() {
  if (captureBusy || !page || page.isClosed()) return;
  captureBusy = true;
  try {
    frame = await page.screenshot({ type: 'jpeg', quality: 75, timeout: 2000, animations: 'allow' });
    state.frame += 1;
  } catch {
    // A context can close while the next test opens; keep the last valid frame.
  } finally {
    captureBusy = false;
  }
}

async function gate() {
  while (paused && permits === 0 && !stopped) await delay(80);
  if (stopped) throw new Error('Прогон остановлен пользователем');
  if (paused) permits -= 1;
}

const labels = {
  'open-unify-info': 'Открываю информацию об Игролампе', 'close-dialog': 'Закрываю диалог',
  'open-unify-settings': 'Открываю настройки', 'open-tod': 'Открываю «Правду или действие»',
  'tod-toggle-timer': 'Включаю ручной таймер', 'tod-start-table': 'Начинаю игру по кругу',
  'tod-skip-spin': 'Перехожу к выбору задания', 'tod-pick': 'Выбираю «Правду»',
  'back-unify': 'Возвращаюсь в хаб', 'open-never': 'Открываю «Я никогда не…»',
  'never-start': 'Начинаю «Я никогда не…»', 'never-hands-inc': 'Добавляю признание',
  'never-next': 'Выдаю следующую карточку', 'ask-reset-app-data': 'Запрашиваю сброс тестовых данных',
  'confirm-reset-app-data': 'Подтверждаю сброс тестовых данных', 'open-alias': 'Открываю Alias',
  'company-done': 'Сохраняю тестовую Компанию', 'new-game': 'Создаю партию Alias',
  'shuffle-teams': 'Перемешиваю команды', 'setup-step': 'Перехожу к правилам Alias',
  'start-game': 'Запускаю партию Alias', 'start-turn': 'Начинаю ход', 'correct': 'Отмечаю верное слово',
  'skip': 'Пропускаю слово', 'undo': 'Отменяю действие', 'pause-timer': 'Ставлю ход на паузу',
  'resume-timer': 'Продолжаю ход', 'back': 'Возвращаюсь на предыдущий экран',
  'ask-discard-game': 'Проверяю удаление тестовой партии', 'confirm-discard-game': 'Убираю тестовую партию', 'open-words': 'Проверяю онлайн-словарь'
};

function actionLabel(method, selector, value) {
  if (method === 'goto') return 'Загружаю свежую сборку Игролампы';
  if (method === 'fill') return `Ввожу имя: ${value}`;
  if (selector === '#tod-timer-chip') return 'Запускаю / приостанавливаю таймер 5:00';
  if (selector.includes('hideAdult')) return 'Включаю режим «Без 18+»';
  if (selector.includes('offlineOnly')) return 'Переключаю в «Только офлайн»';
  const action = selector.match(/data-action="([^"]+)"/)?.[1];
  return labels[action] || `Нажимаю: ${selector}`;
}

async function observe(target, phase) {
  page = target;
  state.phase = phase;
  target.on('pageerror', err => state.errors.push(err.message));
  target.on('console', msg => {
    if (msg.type() === 'error' && !msg.text().includes('favicon.ico')) state.errors.push(msg.text());
  });
  for (const method of ['goto', 'click', 'fill']) {
    const original = target[method].bind(target);
    target[method] = async (...args) => {
      await gate();
      const step = { number: state.steps.length + 1, label: actionLabel(method, ...args), selector: args[0], status: 'running', at: new Date().toISOString() };
      state.steps.push(step);
      try {
        // Mark the target in the real browser; no application files are changed.
        if (method !== 'goto') {
          await target.locator(args[0]).first().evaluate(el => {
            el.animate([{ outline: '3px solid #f5cd79' }, { outline: '3px solid transparent' }], { duration: 1100 });
          }).catch(() => {});
          await capture();
        }
        await original(...args);
        await capture();
        step.status = 'passed';
        await delay(state.delay);
      } catch (err) {
        step.status = stopped ? 'stopped' : 'failed';
        step.error = err.message;
        throw err;
      }
    };
  }
}

async function start() {
  if (running) return;
  running = true; paused = false; stopped = false; permits = 0;
  browser = null; page = null; frame = null;
  state = { status: 'running', phase: 'Собираю dist/', delay: state.delay, startedAt: new Date().toISOString(), steps: [], checks: [], errors: [], frame: 0 };
  const timer = setInterval(() => { void capture(); }, 350);
  try {
    const build = await exec(process.execPath, ['scripts/build-dist.mjs'], { cwd: root });
    state.build = build.stdout.trim();
    await gate();
    await run({
      onBrowser: value => { browser = value; if (stopped) return browser.close(); },
      onPage: observe,
      onCheck: label => { state.checks.push({ label, at: new Date().toISOString() }); },
      onFailure: async () => { await capture(); }
    });
    state.status = stopped ? 'stopped' : 'passed';
    state.phase = stopped ? 'Остановлено' : 'Все проверки пройдены';
  } catch (err) {
    state.status = stopped ? 'stopped' : 'failed';
    state.phase = stopped ? 'Остановлено пользователем' : 'Проверка завершилась ошибкой';
    if (!stopped) state.errors.push(err.message);
  } finally {
    clearInterval(timer);
    running = false; paused = false;
    state.finishedAt = new Date().toISOString();
    try {
      await fs.mkdir(output, { recursive: true });
      await fs.writeFile(path.join(output, 'latest.json'), JSON.stringify(snapshot(), null, 2));
      if (frame) await fs.writeFile(path.join(output, 'latest.jpg'), frame);
    } catch (err) { state.errors.push(`Не удалось сохранить отчёт: ${err.message}`); }
  }
}

function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'" });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    // Only the local panel can control the runner. No shell command is accepted over HTTP.
    if (req.headers.host !== new URL(origin).host) return send(res, 403, 'text/plain', 'Forbidden host');
    const url = new URL(req.url, origin);
    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      if (req.headers.origin !== origin) return send(res, 403, 'text/plain', 'Forbidden origin');
      const action = url.pathname.slice(5);
      if (action === 'start') { if (running) return send(res, 409, 'text/plain', 'Already running'); void start(); }
      else if (action === 'pause' && running) { paused = true; permits = 0; }
      else if (action === 'resume' && running) { paused = false; permits = 0; }
      else if (action === 'step' && running) { paused = true; permits = 1; }
      else if (action === 'stop' && running) { stopped = true; paused = false; void browser?.close(); }
      else if (action === 'speed') {
        const value = Number(url.searchParams.get('ms'));
        if (![100, 900, 1800].includes(value)) return send(res, 400, 'text/plain', 'Invalid speed');
        state.delay = value;
      } else return send(res, 400, 'text/plain', 'Unknown action');
      return send(res, 200, 'application/json', JSON.stringify(snapshot()));
    }
    if (req.method !== 'GET') return send(res, 405, 'text/plain', 'Method not allowed');
    if (url.pathname === '/api/state') return send(res, 200, 'application/json', JSON.stringify(snapshot()));
    if (url.pathname === '/api/report') {
      res.setHeader('Content-Disposition', 'attachment; filename="unify-test-report.json"');
      return send(res, 200, 'application/json', JSON.stringify(snapshot(), null, 2));
    }
    if (url.pathname === '/frame.jpg') return send(res, frame ? 200 : 204, 'image/jpeg', frame);
    const files = { '/': ['index.html', 'text/html; charset=utf-8'], '/lab.js': ['lab.js', 'text/javascript; charset=utf-8'], '/lab.css': ['lab.css', 'text/css; charset=utf-8'] };
    const file = files[url.pathname];
    if (!file) return send(res, 404, 'text/plain', 'Not found');
    send(res, 200, file[1], await fs.readFile(path.join(assets, file[0])));
  } catch (err) { send(res, 500, 'text/plain', err.message); }
});

server.listen(port, '127.0.0.1', () => console.log(`[unify-test-lab] ${origin}`));
server.on('error', err => { console.error(err.message); process.exitCode = 1; });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => {
  stopped = true; paused = false;
  await browser?.close();
  server.close();
});
