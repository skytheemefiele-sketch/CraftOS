import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const base = process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173';
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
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
  // Deterministic public lesson fixture; does not claim live progress persistence.
  await page.route('**/api/lessons', route => route.fulfill({
    json: { lessons: [{
      id: 'practice-fixture', title: 'Practice fixture', cohort: 'Starter',
      summary: 'Browser acceptance fixture', sort_order: 1,
      content: { duration_minutes: 15, objectives: ['Plan a shot'],
        steps: [{ title: 'Sketch', detail: 'Draw a pose.' }],
        exercise: 'Make a practice shot.', checklist: ['Review the pose'] }
    }] }
  }));
  await page.reload();
  await page.locator('.lesson-card summary').filter({ hasText: 'Practice fixture' }).click();
  await page.getByText('Plan a shot', { exact: true }).waitFor();
  await page.getByText('Make a practice shot.', { exact: true }).waitFor();
  assert.ok(await page.getByRole('button', { name: 'Mark lesson complete' }).isDisabled());
  await page.unroute('**/api/lessons');
  await page.goto(base + '/wallet');
  await page.getByRole('heading', { name: 'Your wallet' }).waitFor();
  await page.goto(base + '/admin');
  await page.getByRole('heading', { name: 'Admin control room' }).waitFor();
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mobile.goto(base + '/');
  for (const [name, path, heading] of routes) {
    await mobile.locator('.hub-nav').getByRole('button', { name, exact: true }).click();
    await mobile.waitForURL(base + path);
    await mobile.getByRole('heading', { name: heading, exact: true }).waitFor();
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'No horizontal overflow on ' + path);
  }
  await mobile.close();
  console.log('Hub desktop/mobile navigation, history, admin shell and paused Earn smoke checks passed.');
} finally {
  await browser.close();
}
