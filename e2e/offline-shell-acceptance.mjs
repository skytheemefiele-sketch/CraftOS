import { chromium } from 'playwright';
import assert from 'node:assert/strict';

// Run against the production preview, not the Vite development server.
const browser = await chromium.launch({headless:true});
const context = await browser.newContext();
const page = await context.newPage();
const base = process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4174';
try {
  await page.goto(base + '/create');
  await page.getByRole('heading',{name:'Blank canvas'}).waitFor();
  await page.evaluate(async()=>{ await navigator.serviceWorker.ready; });
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  // Reload under service worker control so production bundles are cached.
  await page.reload();
  await page.getByRole('heading',{name:'Blank canvas'}).waitFor();
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading',{name:'Blank canvas'}).waitFor();
  await page.getByRole('heading',{name:'Asset library'}).waitFor();
  await page.locator('.hub-nav').getByRole('button',{name:'Earn',exact:true}).click();
  await page.getByRole('heading',{name:'Earn is safely paused'}).waitFor();
  assert.equal(await page.getByText('earn_claims_enabled = false').count(),1);
  await context.setOffline(false);
  await page.reload();
  await page.getByRole('heading',{name:'Earn is safely paused'}).waitFor();
  console.log('Production preview: cached hub shell reload, offline navigation and reconnect passed.');
} finally { await browser.close(); }
