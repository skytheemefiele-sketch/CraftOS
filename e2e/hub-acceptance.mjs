import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const base = process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173';
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const routes = [
    ['Home', '/', 'Your creative space'],
    ['Create', '/create', 'Start creating'],
    ['Learn', '/learn', 'Learn the craft'],
    ['Earn', '/earn', 'Earn credits'],
    ['Wallet', '/wallet', 'Your wallet'],
  ];
  await page.goto(base + '/');
  for (const [name, path, heading] of routes) {
    await page.locator('.hub-nav').getByRole('button', { name, exact: true }).click();
    await page.waitForURL(base + path);
    await page.getByRole('heading', { name: heading, exact: true }).waitFor();
    assert.match(await page.locator('.hub-nav').getByRole('button', { name, exact: true }).getAttribute('class'), /selected/);
  }
  await page.goBack();
  await page.getByRole('heading', { name: 'Earn credits', exact: true }).waitFor();
  await page.getByRole('heading', { name: 'Earn is safely paused' }).waitFor();
  await page.goto(base + '/create');
  await page.getByRole('heading', { name: 'Blank canvas' }).waitFor();
  await page.getByRole('heading', { name: 'Asset library' }).waitFor();
  await page.goto(base + '/learn');
  await page.getByRole('heading', { name: 'Learn the craft' }).waitFor();
  await page.goto(base + '/wallet');
  await page.getByRole('heading', { name: 'Your wallet' }).waitFor();
  console.log('Hub route, navigation, history and paused Earn smoke checks passed.');
} finally {
  await browser.close();
}
