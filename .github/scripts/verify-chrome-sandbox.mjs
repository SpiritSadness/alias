import assert from 'node:assert/strict';
import { constants } from 'node:fs';
import { access } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { findChromeExecutable } from '../../tests/e2e-smoke.mjs';

export function verifyRows(rows) {
  for (const [label, expected] of [
    ['Layer 1 Sandbox', 'Namespace'],
    ['PID namespaces', 'Yes'],
    ['Seccomp-BPF sandbox', 'Yes'],
  ]) {
    const matches = rows.filter(cells => cells[0] === label);
    assert.deepEqual(matches, [[label, expected]], 'Missing, duplicate or unsafe Chrome status: ' + label);
  }
}

async function main() {
  const executablePath = process.env.CHROME_PATH;
  assert.ok(executablePath && isAbsolute(executablePath), 'CHROME_PATH must be absolute');
  await access(executablePath, constants.X_OK);
  assert.equal(findChromeExecutable(), executablePath, 'E2E selected a different browser');
  const browser = await chromium.launch({ executablePath, chromiumSandbox: true, timeout: 15000 });
  try {
    const page = await browser.newPage();
    await page.goto('chrome://sandbox/', { timeout: 15000 });
    const rows = await page.locator('#sandbox-status tr').evaluateAll(trs =>
      trs.map(tr => [...tr.cells].map(cell => cell.textContent.trim())));
    verifyRows(rows);
    console.log('Chrome %s (%s): Namespace, PID namespaces and Seccomp-BPF verified.',
      browser.version(), executablePath);
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
