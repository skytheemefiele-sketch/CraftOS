import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
try {
  page.on('pageerror', error => console.error('Kokoro page error:', error.message));
  page.on('console', message => { if (message.type() === 'error') console.error('Kokoro console error:', message.text()); });
  await page.goto((process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173') + '/motion/kokoro-model-smoke');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('button', { name: 'AI Studio' }).click();
  await page.getByText('Character Voice Studio', { exact: true }).waitFor();
  await page.getByLabel('Character dialogue').fill('Hello CraftOS. This is a local voice synthesis check for an animated character speaking a short line clearly and naturally.');
  await page.getByRole('button', { name: 'Generate and add to audio track', exact: true }).click();
  await page.waitForFunction(() => /Generated .* seconds locally using Kokoro CPU.WASM/.test(document.body.innerText) || !!document.querySelector('.ai-panel-error'), null, { timeout: 180000 });
  const voiceError = await page.locator('.ai-panel-error').allInnerTexts();
  if (voiceError.length) throw new Error('Kokoro inference failed in UI: ' + voiceError.join(' | '));
  await page.getByText(/Generated .* seconds locally using Kokoro CPU.WASM/).waitFor({ timeout: 1000 });
  await page.waitForTimeout(1000);
  const audioState = await page.locator('audio').evaluateAll(nodes => nodes.map(audio => ({
    srcAttribute: audio.getAttribute('src'), src: audio.src, readyState: audio.readyState,
    audioTrack: audio.getAttribute('data-craftos-audio-track')
  })));
  console.log('Audio element state after Kokoro import:', JSON.stringify(audioState));
  if (!audioState.some(audio => audio.srcAttribute?.startsWith('data:audio/wav;base64,'))) {
    throw new Error('Kokoro generation completed but the audio track source was not attached: ' + JSON.stringify(audioState));
  }
  const result = await page.locator('audio').evaluate(audio => {
    const url = audio.src;
    const encoded = url.split(',')[1] || '';
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    return {
      isWav: url.startsWith('data:audio/wav;base64,'),
      size: bytes.length,
      sampleRate: view.getUint32(24, true),
      channels: view.getUint16(22, true),
      duration: view.getUint32(40, true) / (view.getUint32(24, true) * view.getUint16(22, true) * (view.getUint16(34, true) / 8))
    };
  });
  assert.equal(result.isWav, true);
  assert.ok(result.size > 1000, 'generated audio should be non-empty');
  assert.equal(result.sampleRate, 24000);
  assert.equal(result.channels, 1);
  assert.ok(result.duration > 0.25);
  console.log('Real Kokoro ONNX inference and CraftOS audio-track import passed:', result);
} finally {
  await browser.close();
}
