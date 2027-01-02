import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolveAIProviderConfig } from '../server/aiProviderConfig.js';

test('Pollinations may be provider-free but remains creator-billable', () => {
  const provider = resolveAIProviderConfig({ AI_PROVIDER_MODE: 'pollinations' });
  assert.equal(provider.configured, true);
  assert.equal(provider.isFree, true);
  assert.equal(provider.billingRequired, true);
  assert.equal(provider.computeClass, 'remote');
});

test('no-key remote endpoint mode does not bypass creator billing', () => {
  const provider = resolveAIProviderConfig({
    AI_PROVIDER_MODE: 'free',
    GPU_ENDPOINT_URL: 'https://inference.example',
    NODE_ENV: 'production'
  });
  assert.equal(provider.configured, true);
  assert.equal(provider.isFree, true);
  assert.equal(provider.billingRequired, true);
  assert.equal(provider.computeClass, 'remote');
});

test('metered remote endpoint remains creator-billable', () => {
  const provider = resolveAIProviderConfig({
    AI_PROVIDER_MODE: 'metered',
    GPU_ENDPOINT_URL: 'https://inference.example',
    GPU_ENDPOINT_TOKEN: 'test-token',
    NODE_ENV: 'production'
  });
  assert.equal(provider.configured, true);
  assert.equal(provider.isFree, false);
  assert.equal(provider.billingRequired, true);
  assert.equal(provider.computeClass, 'remote');
});

test('invalid provider mode remains rejected', () => {
  assert.equal(resolveAIProviderConfig({ AI_PROVIDER_MODE: 'unknown' }).configured, false);
});

test('browser-local AI inference stays on CPU-only execution providers', async () => {
  const [pose, person, object, rife, kokoro, kitten] = await Promise.all([
    readFile(new URL('../src/ai/localPoseGuide.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/ai/localPersonCutout.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/ai/localObjectCutout.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/ai/frameInterpolation.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/ai/kokoroTTS.ts', import.meta.url), 'utf8'),
    readFile(new URL('../voice-bridge/server.py', import.meta.url), 'utf8')
  ]);
  for (const source of [pose, person, object]) assert.match(source, /delegate:\s*'CPU'/);
  assert.match(rife, /executionProviders:\s*\['wasm'\]/);
  assert.doesNotMatch(rife, /webgpu|ort\.webgpu|navigator\.gpu/i);
  assert.match(kokoro, /generateWithBackend\(text\.trim\(\),voice,'wasm'/);
  assert.match(kitten, /device="cpu"/);
});
