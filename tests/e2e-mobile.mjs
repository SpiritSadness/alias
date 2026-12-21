import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { run } from './e2e-smoke.mjs';

// Run the actual game flows with phone-sized CSS viewports and touch input.
// This checks rendered geometry rather than mirroring stylesheet declarations.
const sizes = [[320, 568], [360, 640], [390, 844], [430, 932], [844, 390]];
await fs.mkdir('.test-lab/mobile', { recursive: true });
for (const [width, height] of sizes) {
  let page;
  let checkpoint = 0;
  await run({
    contextOptions: { viewport: { width, height }, isMobile: true, hasTouch: true },
    onPage: value => {
      page = value;
      const click = value.click.bind(value);
      value.click = async (...args) => {
        await click(...args);
        const screen = args[0].includes('tod-pick') ? 'tod'
          : args[0].includes('never-start') ? 'never'
          : args[0].includes('pause-timer') ? 'alias' : null;
        if (screen) await value.screenshot({ path: `.test-lab/mobile/${width}x${height}-${screen}.png`, fullPage: true, animations: 'disabled' });
      };
    },
    onCheck: async label => {
      if (page.isClosed()) return;
      await page.waitForFunction(() => document.getAnimations().every(animation =>
        animation.effect?.getComputedTiming().iterations === Infinity || animation.playState !== 'running'
      ));
      const issues = await page.locator('button').evaluateAll(buttons => buttons.flatMap(button => {
        const rect = button.getBoundingClientRect();
        const css = getComputedStyle(button);
        if (!rect.width || !rect.height || css.visibility === 'hidden') return [];
        const name = button.dataset.action || button.textContent.trim();
        const issues = [];
        if (rect.height < 47.5 || rect.width < 47.5) issues.push(`${name}: target ${rect.width} × ${rect.height}`);
        if (rect.left < -1 || rect.right > innerWidth + 1) issues.push(`${name}: outside viewport (${rect.left}…${rect.right}, width ${innerWidth})`);
        return issues;
      }));
      assert.deepEqual(issues, [], `${width}×${height}, ${label}:\n${issues.join('\n')}`);
      if (await page.locator('.tod-prompt-text').count()) {
        const size = await page.locator('.tod-prompt-text').evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize));
        assert.ok(size >= 20, `Question text is too small: ${size}px`);
      }
      await page.screenshot({ path: `.test-lab/mobile/${width}x${height}-${++checkpoint}.png`, fullPage: true });
    }
  });
  console.log(`[e2e-mobile] PASSED ${width}×${height}: touch targets, text, horizontal bounds`);
}
