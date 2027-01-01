import test from 'node:test';
import assert from 'node:assert/strict';
import { createPollinationsIllustrationPatch } from '../server/pollinationsClassicProvider.js';
import { hasValidAIProviderPatch } from '../server/aiProviderContract.js';

const imageBytes = Buffer.from('fake-image-bytes');
const response = (status = 200, contentType = 'image/png', bytes = imageBytes, retryAfter = null) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: name => name.toLowerCase() === 'content-type' ? contentType : name.toLowerCase() === 'retry-after' ? retryAfter : null },
  arrayBuffer: async () => bytes
});

test('Pollinations image result becomes a valid native-raster CraftOS patch', async () => {
  let requested;
  const result = await createPollinationsIllustrationPatch({
    jobId: 'job-1', prompt: 'A young African hero in a colourful fantasy city',
    baseRevision: 7, scene: { width: 1920, height: 1080, durationFrames: 24, activeFrame: 0 },
    fetchImpl: async (url, options) => { requested = { url: new URL(url), options }; return response(); }
  });
  assert.equal(requested.url.origin, 'https://image.pollinations.ai');
  assert.equal(requested.url.searchParams.get('width'), '768');
  assert.equal(requested.url.searchParams.get('height'), '432');
  assert.equal(requested.options.method, 'GET');
  assert.equal(result.status, 'succeeded');
  assert.equal(result.actualCost, 0);
  assert.equal(hasValidAIProviderPatch(result.projectPatch, 7), true);
  assert.equal(result.projectPatch.representation, 'native-raster');
  assert.equal(result.projectPatch.addLayers[0].type, 'raster');
  assert.match(result.projectPatch.addCels[0].cel.rasterDataUrl, /^data:image\/png;base64,/);
  assert.ok(result.projectPatch.warnings.some(item => item.includes('watermark')));
});

test('Pollinations adapter refuses unsupported image response types and oversized output', async () => {
  await assert.rejects(() => createPollinationsIllustrationPatch({
    prompt: 'A detailed landscape with mountains and rivers', baseRevision: 1,
    fetchImpl: async () => response(200, 'text/html')
  }), /pollinations_unexpected_content_type/);
  await assert.rejects(() => createPollinationsIllustrationPatch({
    prompt: 'A detailed landscape with mountains and rivers', baseRevision: 1,
    fetchImpl: async () => response(200, 'image/png', Buffer.alloc(7 * 1024 * 1024 + 1))
  }), /pollinations_image_size_invalid/);
});

test('Pollinations free endpoint rate limit is surfaced as a retryable error', async () => {
  await assert.rejects(() => createPollinationsIllustrationPatch({
    prompt: 'A detailed landscape with mountains and rivers', baseRevision: 1,
    fetchImpl: async () => response(402, 'application/json', Buffer.from('{}'), '45')
  }), /pollinations_free_limit_retry_after_45/);
});

test('Pollinations adapter rejects invalid base revisions and frame positions', async () => {
  await assert.rejects(() => createPollinationsIllustrationPatch({
    prompt: 'A detailed landscape with mountains and rivers', baseRevision: 0,
    fetchImpl: async () => response()
  }), /pollinations_revision_invalid/);
  await assert.rejects(() => createPollinationsIllustrationPatch({
    prompt: 'A detailed landscape with mountains and rivers', baseRevision: 1,
    scene: { activeFrame: 4, durationFrames: 4 },
    fetchImpl: async () => response()
  }), /pollinations_active_frame_out_of_range/);
});
