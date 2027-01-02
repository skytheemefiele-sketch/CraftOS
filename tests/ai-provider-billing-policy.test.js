import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAIProviderConfig } from '../server/aiProviderConfig.js';

test('Pollinations remote inference is creator-billable even without provider credentials', () => {
  const provider = resolveAIProviderConfig({ AI_PROVIDER_MODE: 'pollinations' });
  assert.equal(provider.configured, true);
  assert.equal(provider.isFree, false);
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
  assert.equal(provider.isFree, false);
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
