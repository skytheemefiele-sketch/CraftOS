import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
try {
  page.on('pageerror', error => console.error('KittenTTS page error:', error.message));
  page.on('console', message => { if (message.type() === 'error') console.error('KittenTTS console error:', message.text()); });
  await page.goto((process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173') + '/motion/kitten-tts-model-smoke');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('button', { name: 'AI Studio' }).click();
  await page.getByText('Character Voice Studio', { exact: true }).waitFor();
  await page.getByLabel('Voice engine').selectOption('kitten-mini');
  await page.getByRole('button', { name: 'Connect and load voices' }).click();
  await page.getByText(/Connected · 118 preset voices · 16 languages · 24 kHz/).waitFor({ timeout: 120000 });
  await page.getByLabel('Language').selectOption('en');
  await page.getByLabel(/Character voice/).waitFor();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download EN voice pack/ }).click();
  const voicePackDownload = await downloadPromise;
  assert.equal(voicePackDownload.suggestedFilename(), 'kitten-tts-2-mini-voices-en.npz');
  await page.getByRole('button', { name: 'Preview selected voice' }).click();
  const previewAudio = page.locator('audio[aria-label="Character voice preview"]');
  await previewAudio.waitFor({ timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('audio[aria-label="Character voice preview"]')?.getAttribute('src')?.startsWith('blob:'), null, { timeout: 60000 });
  await page.getByLabel('Character dialogue').fill('Hello CraftOS. This is a real KittenTTS Mini local inference and audio timeline test.');
  await page.getByRole('button', { name: 'Generate and add to audio track', exact: true }).click();
  await page.waitForFunction(() => /Generated .* seconds locally using KittenTTS 2 Mini ONNX CPU/.test(document.body.innerText) || !!document.querySelector('.ai-panel-error'), null, { timeout: 180000 });
  const errors = await page.locator('.ai-panel-error').allInnerTexts();
  if (errors.length) throw new Error('KittenTTS inference failed in UI: ' + errors.join(' | '));
  await page.getByText(/added 2 sentence sync markers/).waitFor({ timeout: 5000 });
  const audioState = await page.locator('audio').evaluateAll(nodes => nodes.map(audio => ({
    srcAttribute: audio.getAttribute('src'), readyState: audio.readyState
  })));
  if (!audioState.some(audio => audio.srcAttribute?.startsWith('data:audio/wav;base64,'))) {
    throw new Error('KittenTTS completed but the Craft Motion audio track source was not attached: ' + JSON.stringify(audioState));
  }
  const result = await page.locator('audio').evaluateAll(nodes => {
    const audio = nodes.find(node => node.getAttribute('src')?.startsWith('data:audio/wav;base64,'));
    if (!audio) throw new Error('Craft Motion scene audio element with WAV data URL was not found');
    const encoded = audio.src.split(',')[1] || '';
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    return {
      isWav: audio.src.startsWith('data:audio/wav;base64,'),
      size: bytes.length,
      sampleRate: view.getUint32(24, true),
      channels: view.getUint16(22, true),
      duration: view.getUint32(40, true) / (view.getUint32(24, true) * view.getUint16(22, true) * (view.getUint16(34, true) / 8))
    };
  });
  assert.equal(result.isWav, true);
  assert.ok(result.size > 1000);
  assert.equal(result.sampleRate, 24000);
  assert.equal(result.channels, 1);
  assert.ok(result.duration > 0.25);
  console.log('Real KittenTTS 2 Mini ONNX inference and Craft Motion audio-track import passed:', result);
} finally {
  await browser.close();
}
