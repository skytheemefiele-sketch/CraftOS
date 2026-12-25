import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

await mkdir('artifacts/studio-layout', { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const [name, width, height, touch] of [
    ['desktop', 1440, 900, false],
    ['laptop', 1280, 800, false],
    ['landscape', 844, 390, true],
    ['portrait', 390, 844, true],
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/motion/scene-001', { waitUntil: 'networkidle' });
    await page.locator('.app-shell').waitFor();
    await page.screenshot({ path: 'artifacts/studio-layout/' + name + '.png' });
    if (name === 'portrait') {
      assert(await page.getByRole('heading', { name: 'Rotate to landscape' }).isVisible());
    } else {
      assert(await page.locator('canvas.rig-canvas').isVisible());
      const stage = await page.locator('canvas.rig-canvas').boundingBox();
      assert(stage && stage.width > 200 && stage.height > 100, 'Stage must have usable space');
      assert(await page.getByRole('button', { name: 'Brush tool', exact: true }).isVisible());
      if (touch) {
        await page.getByRole('button', { name: 'Inspector', exact: true }).click();
        assert(await page.locator('#studio-inspector').isVisible());
        await page.getByRole('button', { name: 'Close inspector' }).click();
      }
    }
    await context.close();
  }
} finally { await browser.close(); }
