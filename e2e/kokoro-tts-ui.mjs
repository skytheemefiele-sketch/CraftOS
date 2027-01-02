import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
try {
  await page.goto((process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173') + '/motion/kokoro-voice-ui');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('button', { name: 'AI Studio' }).click();
  await page.getByRole('heading', { name: 'Creative assistant' }).waitFor();
  await page.getByText('Character Voice Studio', { exact: true }).waitFor();
  const generate = page.getByRole('button', { name: 'Generate and add to audio track', exact: true });
  assert.equal(await generate.isDisabled(), true, 'dialogue is required before synthesis');
  await page.getByLabel('Voice engine').selectOption('kitten-mini');
  await page.getByRole('button', { name: 'Connect and load voices' }).waitFor();
  await page.getByLabel('Language').waitFor();
  await page.getByLabel('Voice engine').selectOption('kokoro');
  await page.getByLabel('Character dialogue').fill('Hello CraftOS. This character is speaking a clear line for a local text to speech test.');
  assert.equal(await generate.isEnabled(), true, 'a valid dialogue line enables local synthesis');
  await page.getByLabel('English voice preset').selectOption('bf_emma');
  await page.getByText(/no Nigerian\/African English voice is included yet/).waitFor();
  console.log('CraftOS voice UI switches between Kokoro and KittenTTS Mini, exposes local language controls and enables valid dialogue synthesis');
} finally {
  await browser.close();
}
