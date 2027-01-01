import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
try {
  await page.goto((process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173') + '/motion/kokoro-model-smoke');
  const result = await page.evaluate(async () => Promise.race([(async () => {
    const { generateKokoroSpeech } = await import('/src/ai/kokoroTTS.ts');
    const output = await generateKokoroSpeech(
      'Hello CraftOS. This is a local voice synthesis check for an animated character speaking a short line clearly and naturally.',
      'af_heart'
    );
    return {type:output.blob.type,size:output.blob.size,durationSeconds:output.durationSeconds,sampleRate:output.sampleRate,backend:output.backend};
  })(), new Promise((_, reject) => setTimeout(() => reject(new Error('Kokoro model inference timed out')), 180000))]));
  assert.equal(result.type, 'audio/wav');
  assert.ok(result.size > 1000, 'Kokoro should return non-empty WAV audio');
  assert.ok(result.durationSeconds > 0.25);
  assert.equal(result.sampleRate, 24000);
  assert.ok(['webgpu', 'wasm'].includes(result.backend));
  console.log('Real Kokoro ONNX inference passed:', {backend:result.backend,size:result.blob.size,durationSeconds:result.durationSeconds});
} finally {
  await browser.close();
}
