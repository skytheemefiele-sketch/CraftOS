import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('pageerror', error => console.error('Browser page error:', error.stack));
try {
  await page.goto((process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173') + '/motion/frame-interpolation-ui');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('button', { name: 'AI Studio' }).click();
  await page.getByRole('heading', { name: 'Creative assistant' }).waitFor();
  await page.getByText('Local AI frame interpolation', { exact: true }).waitFor();
  await page.getByText(/21\.5 MB and downloads on first use/).waitFor();
  const interpolate = page.getByRole('button', { name: 'Interpolate frame 1', exact: true });
  await interpolate.waitFor();
  assert.equal(await interpolate.isDisabled(), true, 'first frame cannot be interpolated without a previous frame and saved cloud project');
  console.log('AI frame interpolation panel renders, explains local processing and guards an invalid boundary frame');
} finally {
  await browser.close();
}
