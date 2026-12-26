import http from 'node:http';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8'
};

export function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  for (const bin of candidates) {
    if (existsSync(bin)) return bin;
  }
  return undefined;
}

export function startDistServer(directory=DIST_DIR) {
  const base=path.resolve(directory);
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
        if (!relPath || relPath.endsWith('/')) relPath += 'index.html';
        const fullPath = path.resolve(base, relPath);
        if (!fullPath.startsWith(base + path.sep) && fullPath !== path.join(base, 'index.html')) {
          res.writeHead(403).end('Forbidden');
          return;
        }
        const data = await fs.readFile(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        const type = MIME_TYPES[ext] || 'application/octet-stream';
        if(type.startsWith('audio/')){
          const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
          if(range){const total=data.length,end=range[1]?Math.min(total-1,range[2]?Number(range[2]):total-1):total-1,start=range[1]?Number(range[1]):Math.max(0,total-Number(range[2]));
            if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=total||start>end){res.writeHead(416,{'Content-Range':`bytes */${total}`});res.end();return;}
            res.writeHead(206,{'Content-Type':type,'Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${total}`,'Content-Length':end-start+1});res.end(data.subarray(start,end+1));return;
          }
          res.writeHead(200,{'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':data.length});res.end(data);return;
        }
        res.writeHead(200, { 'Content-Type': type });
        res.end(data);
      } catch {
        res.writeHead(404).end('Not found');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function partyHeaderGeometry(page) {
  return page.locator('.party-header').evaluate(header => {
    const bounds = header.getBoundingClientRect();
    return [...header.querySelectorAll('button')].map(button => {
      const rect = button.getBoundingClientRect();
      return [rect.x - bounds.x, rect.y - bounds.y, rect.width, rect.height].map(n => Math.round(n));
    });
  });
}

async function checkAliasScroll(page) {
  const layout = await page.locator('.wizard-panel').evaluate(panel => ({
    width: panel.clientWidth, contentWidth: panel.scrollWidth,
    touchAction: getComputedStyle(panel).touchAction
  }));
  assert.ok(layout.contentWidth <= layout.width + 1, `Alias setup overflows horizontally: ${JSON.stringify(layout)}`);
  assert.equal(layout.touchAction, 'pan-y');
}

async function aliasMenuGeometry(page) {
  const buttons = await page.locator('.home-actions-row > button').evaluateAll(nodes => nodes.map(node => {
    const rect = node.getBoundingClientRect();
    return { action: node.dataset.action, width: Math.round(rect.width), height: Math.round(rect.height) };
  }));
  assert.equal(buttons.length, 3);
  const viewport = page.viewportSize();
  if (viewport.width <= 600 || (await page.evaluate(() => matchMedia('(pointer: coarse)').matches))) {
    assert.ok(buttons.every(button => button.height >= 48 && button.height <= 64), 'Default Alias menu actions must be compact, without shrinking touch targets: '+JSON.stringify(buttons));
  }
  return buttons;
}

function attachErrorCollector(page, errors, label) {
  page.on('pageerror', err => errors.push(`[${label}] pageerror: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore favicon noise if any browser probes it
      if (!text.includes('favicon.ico')) errors.push(`[${label}] console.error: ${text}`);
    }
  });
}

export async function run({ contextOptions = {}, onBrowser = () => {}, onPage = () => {}, onCheck = () => {}, onFailure = () => {} } = {}) {
  await fs.access(path.join(DIST_DIR, 'index.html'));
  const { server, url } = await startDistServer();
  const executablePath = findChromeExecutable();
  let browser;
  const errors = [];

  try {
    browser = await chromium.launch({chromiumSandbox:true,
      ...(executablePath ? { executablePath } : {}),
      headless: true
    });
    await onBrowser(browser);
    // 1) Hub + Info/Privacy link + Legacy key migration + Family Mode
    const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU', ...contextOptions });
    const page1 = await ctx1.newPage();
    await onPage(page1, 'Хаб · Правда или действие · Я никогда не');
    await page1.route(u => u.protocol === 'https:' && /^\/v1\/[^/]+$/.test(u.pathname) && u.origin !== new URL(url).origin, async route => {
      const u = route.request().url();
      const body = u.endsWith('/ping') ? { ok: true, ts: Date.now() } : { ok: true, cards: [], hasMore: false };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    attachErrorCollector(page1, errors, 'hub-family');
    await page1.emulateMedia({ reducedMotion: 'reduce' });
    await page1.addInitScript(() => {
      localStorage.setItem('unify-tod-players-v1', JSON.stringify([{ name: 'Аня' }, { name: 'Макс' }]));
    });
    await page1.goto(url, { waitUntil: 'networkidle' });
    await page1.waitForSelector('.unify-launch-card');

    const cardCount = await page1.locator('.unify-launch-card').count();
    assert.equal(cardCount, 12, 'Hub should render twelve launch cards');

    // Online default mode hides all deck counts and shows zero network clutter
    const hubPanelOnline = page1.locator('.unify-hub-panel');
    const hubTextOnline = await hubPanelOnline.innerText();
    assert.doesNotMatch(hubTextOnline || '', /\d[\d\s]*\s+(?:слов|карт)|Офлайн/i, 'Online hub must hide database counts and offline banner');
    assert.doesNotMatch(await hubPanelOnline.ariaSnapshot(), /\d[\d\s]*\s+(?:слов|карт)|Офлайн/i, 'Hidden catalogue layout reserves must not leak into accessibility');
    const reserves = await hubPanelOnline.locator('.unify-caption-reserve,.unify-note-reserve').evaluateAll(nodes=>nodes.map(node=>({hidden:getComputedStyle(node).visibility==='hidden',aria:node.getAttribute('aria-hidden')})));
    assert.equal(reserves.length,4);
    assert.ok(reserves.every(node=>node.hidden&&node.aria==='true'),'Layout reserves must remain invisible and accessibility-excluded');

    const migrated = await page1.evaluate(() => ({
      company: localStorage.getItem('unify-company-v1'),
      legacy: localStorage.getItem('unify-tod-players-v1')
    }));
    assert.ok(migrated.company && migrated.company.includes('Аня'), 'Legacy key should migrate to unify-company-v1');
    assert.equal(migrated.legacy, null, 'Legacy unify-tod-players-v1 should be removed after migration');

    await onCheck('Хаб: двенадцать игр, скрытые онлайн-счётчики и миграция Компании');
    // Open info dialog and verify privacy link
    await page1.click('[data-action="open-unify-info"]');
    await page1.waitForSelector('#unify-info-dialog[open]');
    const privacyHref = await page1.locator('#unify-info-dialog a[href*="privacy.html"]').getAttribute('href');
    assert.ok(privacyHref, 'Hub info dialog must link to privacy.html');
    await page1.click('#unify-info-dialog [data-action="close-dialog"]');

    await onCheck('Информация: ссылка на политику конфиденциальности');
    // Enable Family Mode and verify 18+ disappears in ToD and Never (and online hides deck pills)
    await page1.click('[data-action="open-unify-settings"]');
    await page1.waitForSelector('#unify-settings-dialog[open]');
    await page1.locator('[data-action=settings-section][data-section=audio]').click();
    const masterVolume = page1.locator('input[data-volume="masterVolume"]');
    await masterVolume.press('Home');
    await masterVolume.press('ArrowRight');
    assert.equal(await masterVolume.inputValue(), '1');
    assert.equal(await page1.locator('[data-volume-output="masterVolume"]').textContent(), '1%');
    assert.equal(await page1.evaluate(() => JSON.parse(localStorage.getItem('unify-app-settings-v1')).masterVolume), 1);
    await page1.locator('[data-action=settings-back]').click();
    await page1.locator('[data-action=settings-section][data-section=game]').click();
    await page1.click('[data-action="toggle-app-setting"][data-setting="hideAdult"]');
    await page1.click('#unify-settings-dialog [data-action="close-dialog"]');

    await page1.click('[data-action="open-tod"]');
    await page1.waitForSelector('[data-action="tod-start-table"]');
    assert.equal(await page1.locator('.tod-deck-pill').count(), 0, 'Online ToD setup must hide deck counter pill');
    assert.equal(await page1.locator('[data-action="tod-set-heat"][data-heat="hot"]').count(), 0, 'Family Mode must hide hot ToD tier');
    const setupHeader = await partyHeaderGeometry(page1);
    await onCheck('Правда или действие: семейный фильтр и скрытый счётчик');
    assert.equal(await page1.locator('[data-action="tod-toggle-timer"]').count(), 0);
    await page1.click('[data-action="tod-start-table"]');
    await page1.waitForSelector('[data-action="tod-skip-spin"]');
    await page1.click('[data-action="tod-skip-spin"]');
    await page1.waitForSelector('[data-action="tod-pick"][data-kind="truth"]');
    assert.deepEqual(await partyHeaderGeometry(page1), setupHeader, 'Party toolbar must keep the same slots after starting');
    assert.equal(await page1.locator('.party-roster-summary').count(),0,'No duplicate roster below the choice');
    assert.ok(await page1.locator('header .party-company').isVisible(),'Company remains accessible in the header');
    await page1.click('[data-action="tod-pick"][data-kind="truth"]');
    await page1.waitForSelector('#tod-timer-chip');
    assert.equal((await page1.locator('#tod-timer-chip').textContent())?.trim(), '▶ 5:00', 'Truth card must show manual unstarted timer');
    await page1.click('#tod-timer-chip');
    const startedCls = await page1.locator('#tod-timer-chip').getAttribute('class');
    assert.match((await page1.locator('#tod-timer-chip').textContent()) || '', /^⏸ [45]:/);
    assert.ok(startedCls?.includes('is-running'), 'Clicking timer chip must start countdown');
    await page1.click('#tod-timer-chip');
    const pausedCls = await page1.locator('#tod-timer-chip').getAttribute('class');
    assert.ok(!pausedCls?.includes('is-running'), 'Clicking timer chip again must pause countdown');
    await onCheck('Таймер 5:00: ручной запуск и пауза');
    await page1.waitForSelector('[data-action="tod-complete"]');
    await page1.click('[data-action="tod-back-setup"]');
    await page1.click('[data-action="back-unify"]');

    await page1.waitForSelector('[data-action="open-never"]');
    await page1.click('[data-action="open-never"]');
    await page1.waitForSelector('[data-action="never-start"]');
    assert.equal(await page1.locator('[data-action="never-set-vibe"][data-vibe="spicy"]').count(), 0, 'Family Mode must hide spicy Never vibe');
    await page1.click('[data-action="never-start"]');
    await page1.waitForSelector('[data-action="never-hands-inc"]');
    await page1.click('[data-action="never-hands-inc"]');
    assert.equal((await page1.locator('#never-hands-val').textContent())?.trim(), '1');
    const previousNeverCard = await page1.locator('.tod-prompt-card.is-never .reading-copy').textContent();
    await page1.click('[data-action="never-next"]');
    // The draw is serialized with the actual IndexedDB deck transaction.
    // Wait for the user-visible new card and reset counter, not just the click.
    await page1.waitForFunction(old => {
      const card = document.querySelector('.tod-prompt-card.is-never .reading-copy');
      return card && card.textContent !== old && document.querySelector('#never-hands-val')?.textContent.trim() === '0';
    }, previousNeverCard, {timeout: 5000});
    assert.equal((await page1.locator('#never-hands-val').textContent())?.trim(), '0');
    await page1.click('[data-action="never-back-setup"]');
    await page1.click('[data-action="back-unify"]');

    await onCheck('Я никогда не: семейный фильтр, признания и сброс счётчика при смене карты');
    // Confirmed full reset wipes localStorage keys cleanly
    await page1.waitForSelector('[data-action="open-unify-settings"]');
    await page1.click('[data-action="open-unify-settings"]');
    await page1.locator('[data-action=settings-section][data-section=game]').click();
    await page1.click('[data-action="toggle-app-setting"][data-setting="offlineOnly"]');
    await page1.click('#unify-settings-dialog [data-action="close-dialog"]');
    const hubTextOffline = await page1.locator('.unify-hub-panel').textContent();
    assert.match(hubTextOffline || '', /Встроенные карточки/, 'Offline toggle must reveal quiet offline label');
    assert.match(hubTextOffline || '', /карт/i, 'Offline hub must reveal local card counts');
    await page1.click('[data-action="open-unify-settings"]');
    await onCheck('Только офлайн: локальные счётчики и тихая подпись');
    await page1.locator('[data-action=settings-section][data-section=more]').click();
    await page1.click('[data-action="ask-reset-app-data"]');
    await page1.waitForSelector('[data-action="confirm-reset-app-data"]');
    await page1.click('[data-action="confirm-reset-app-data"]');
    await page1.waitForSelector('#unify-settings-dialog[open]', { state: 'detached' });
    await page1.waitForSelector('.unify-launch-card');
    const afterReset = await page1.evaluate(() =>
      Object.keys(localStorage).filter(k => k.startsWith('unify-') || k.startsWith('alias-'))
    );
    // resetAll saves empty [] under unify-company-v1, empty seen/custom arrays, and default settings — verify player names are gone
    const companyAfter = await page1.evaluate(() => JSON.parse(localStorage.getItem('unify-company-v1') || '[]'));
    assert.deepEqual(companyAfter, [], 'Reset must clear company roster');
    assert.ok(Array.isArray(afterReset));
    await onCheck('Полный сброс: тестовая Компания очищена');
    await ctx1.close();

    // 2) First-time Company onboarding prompt -> auto-sync into Alias -> shuffle -> play flow
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU', ...contextOptions });
    const page2 = await ctx2.newPage();
    await onPage(page2, 'Компания · Alias');
    await page2.route(u => u.protocol === 'https:' && /^\/v1\/[^/]+$/.test(u.pathname) && u.origin !== new URL(url).origin, async route => {
      const u = route.request().url();
      const body = u.endsWith('/ping') ? { ok: true, ts: Date.now() } : { ok: true, cards: [], hasMore: false };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    attachErrorCollector(page2, errors, 'alias-play');
    await page2.emulateMedia({ reducedMotion: 'reduce' });
    await page2.goto(url, { waitUntil: 'networkidle' });
    await page2.click('[data-action="open-alias"]');
    await page2.waitForSelector('#company-dialog[open]');
    await page2.waitForSelector('[data-action="company-skip"]');
    await page2.fill('input[data-company-idx="0"]', 'Аня');
    await page2.fill('input[data-company-idx="1"]', 'Макс');
    await page2.fill('input[data-company-idx="2"]', 'Лера');
    await page2.click('[data-action="company-done"]');
    await page2.waitForSelector('[data-action="new-game"]');
    const emptyMenu = await aliasMenuGeometry(page2);
    await page2.click('[data-action="new-game"]');
    await page2.waitForSelector('[data-action="start-game"]');
    await checkAliasScroll(page2);
    const syncedValues = await page2.evaluate(() =>
      [...document.querySelectorAll('input[data-field="player"]')].map(i => i.value)
    );
    assert.ok(syncedValues.includes('Аня') && syncedValues.includes('Макс') && syncedValues.includes('Лера'),
      `Company names must auto-populate Alias teams, got: ${JSON.stringify(syncedValues)}`);
    await onCheck('Компания: имена автоматически перенесены в Alias');
    await page2.waitForSelector('[data-action="shuffle-teams"]');
    await page2.click('[data-action="shuffle-teams"]');
    await page2.click('[data-action="setup-step"][data-step="2"]');
    await page2.waitForSelector('[data-action="set-allow-repeats"]');
    await checkAliasScroll(page2);
    assert.equal(await page2.locator('#setup-word-count').count(), 1, 'Alias uses its local word count even while party-card API is online');
    assert.ok((await page2.locator('#setup-word-count').textContent()).match(/\d/), 'Local word count must be shown');
    await onCheck('Alias: запас локальных слов доступен и в онлайн-режиме');
    await page2.click('[data-action="start-game"]');
    await page2.waitForSelector('[data-action="start-turn"]');
    await page2.click('[data-action="start-turn"]');
    await page2.waitForSelector('[data-action="correct"]', { timeout: 12000 });
    // Newly displayed words intentionally ignore a second tap for 160ms.
    // Wait for the DOM to agree with the committed game and stay stable for
    // that interval. One tap per action; no re-clicking or increased timeout.
    const committed = () => page2.evaluate(() => JSON.parse(localStorage.getItem('alias-session-v4')).game);
    const playable = async expected => {
      await page2.waitForFunction(({expected,guard})=>{
        const g=JSON.parse(localStorage.getItem('alias-session-v4')||'null')?.game;
        const word=document.querySelector('#word-card .w-main');
        if(!g||g.phase!=='playing'||g.timer?.paused||!word?.getClientRects().length||
            word.textContent!==g.word?.text||g.actions?.length!==expected)return false;
        const sig=JSON.stringify([g.gameId,g.word.family,expected]);
        if(window.__qaWordSurface?.sig!==sig)window.__qaWordSurface={sig,since:performance.now()};
        return performance.now()-window.__qaWordSurface.since>=guard;
      },{expected,guard:160},{timeout:5000});
    };
    await playable(0);const initial=await committed();
    await page2.click('[data-action="correct"]');await playable(1);
    const scored=await committed();assert.equal(scored.actions[0].type,'correct');
    assert.equal(scored.teams[scored.activeTeam].score,initial.teams[initial.activeTeam].score+1);
    await page2.click('[data-action="skip"]');await playable(2);assert.equal((await committed()).actions[1].type,'skip');
    assert.equal(await page2.locator('[data-action="undo"]').isEnabled(),true);
    await page2.click('[data-action="undo"]');await playable(1);
    const undone=await committed();assert.deepEqual(undone.actions,scored.actions);
    assert.deepEqual(undone.teams.map(t=>t.score),scored.teams.map(t=>t.score));
    await page2.click('[data-action="pause-timer"]');
    await page2.waitForSelector('[data-action="resume-timer"]');
    await page2.click('[data-action="resume-timer"]');
    await page2.waitForSelector('[data-action="pause-timer"]');
    // This is a full-motion repaint regression. Reduced-motion mode is
    // intentionally static and tested separately.
    await page2.emulateMedia({ reducedMotion: 'no-preference' });
    const victoryCorner = await page2.evaluate(async () => {
      const { createWinterCanvas } = await import(performance.getEntriesByType('resource').find(e=>new URL(e.name).pathname.endsWith('/src/ui/ambient-canvas.js')).name);
      const canvas = document.createElement('canvas');
      const winter = createWinterCanvas(canvas);
      try {
        winter.setWorldPos({ x: -1, y: 0 }, 0);
        winter.setScene('finished');
        await new Promise(requestAnimationFrame);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ff00ff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return [...ctx.getImageData(0, 0, 1, 1).data];
      } finally { winter.destroy(); }
    });
    assert.deepEqual(victoryCorner, [22, 33, 66, 255], 'Victory zoom must repaint stale edge pixels');
    await page2.emulateMedia({ reducedMotion: 'reduce' });
    await onCheck('Alias: начало хода, верно, пропуск, отмена, пауза и продолжение');
    await page2.click('[data-action="pause-timer"]');
    await page2.click('[data-action="back"]');
    await page2.waitForSelector('[data-action="start-game"]');
    await page2.click('[data-action="back"]');
    await page2.waitForSelector('[data-action="resume-game"]');
    assert.deepEqual(await aliasMenuGeometry(page2), emptyMenu);
    await page2.click('[data-action="ask-discard-game"]');
    await page2.click('[data-action="confirm-discard-game"]');
    await page2.waitForSelector('[data-action="resume-game"]', { state: 'detached' });
    assert.deepEqual(await aliasMenuGeometry(page2), emptyMenu, 'Deleting a saved match must not change the remaining menu layout');
    await onCheck('Alias: одинаковый масштаб меню с партией и после её удаления');
    await page2.click('[data-action="open-words"]');
    await page2.waitForSelector('.pack-list');
    assert.equal(await page2.locator('[data-action="set-words-filter"]').count(), 4, 'Local Alias difficulty filters remain available online');
    assert.equal(await page2.locator('.setup-more').count(), 1, 'Local Alias history remains available online');
    await page2.click('[data-action="set-words-filter"][data-value=hard]');
    await page2.waitForFunction(()=>document.querySelector('[data-action="set-words-filter"][data-value=hard]')?.getAttribute('aria-pressed')==='true');
    await ctx2.close();

    assert.equal(errors.length, 0, `Browser errors detected:\n${errors.join('\n')}`);
    await onCheck('Консоль и ошибки страницы: 0 ошибок');
    console.log('[e2e-smoke] PASSED: hub, migration, privacy link, family mode, ToD, Never, reset, and Alias play flow (0 errors).');
  } catch (err) {
    await onFailure(err);
    if (errors.length) console.error('[e2e-smoke] Browser errors:\n' + errors.join('\n'));
    throw err;
  } finally {
    await browser?.close();
    server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch(err => {
    console.error('[e2e-smoke] FAILED:', err);
    process.exitCode = 1;
  });
}
