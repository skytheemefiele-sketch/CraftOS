import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.setDefaultTimeout(120000);
try {
  await page.goto((process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173') + '/motion/rife-model-smoke');
  const result = await page.evaluate(async () => Promise.race([ (async () => {
    const { interpolateRifeFrames } = await import('/src/ai/frameInterpolation.ts');
    const makeFrame = (offset) => new Promise<Blob>((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64; canvas.height = 64;
      const context = canvas.getContext('2d');
      if (!context) { reject(new Error('canvas unavailable')); return; }
      context.fillStyle = '#101820'; context.fillRect(0, 0, 64, 64);
      context.fillStyle = '#ff3355'; context.fillRect(8 + offset, 16, 20, 32);
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('frame export failed')), 'image/png');
    });
    const first = await makeFrame(0);
    const second = await makeFrame(16);
    const output = await interpolateRifeFrames(first, second, 64, 64);
    return { backend: output.backend, width: output.modelWidth, height: output.modelHeight, size: output.blob.size, type: output.blob.type };
  })(), new Promise((_, reject) => setTimeout(() => reject(new Error('RIFE model inference timed out')), 120000)) ]));
  assert.ok(result.size > 100, 'RIFE should return a non-empty PNG');
  assert.equal(result.type, 'image/png');
  assert.equal(result.width, 64);
  assert.equal(result.height, 64);
  assert.ok(['webgpu', 'wasm'].includes(result.backend));
  console.log('Real RIFE ONNX inference passed:', result);
} finally {
  await browser.close();
}
