import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAIProviderConfig } from '../server/aiProviderConfig.js';

test('free mode accepts an HTTPS provider without a token', () => {
  const config = resolveAIProviderConfig({
    NODE_ENV: 'production',
    AI_PROVIDER_MODE: 'free',
    GPU_ENDPOINT_URL: 'https://free-inference.example/'
  });
  assert.equal(config.configured, true);
  assert.equal(config.isFree, true);
  assert.equal(config.token, null);
  assert.equal(config.endpoint, 'https://free-inference.example');
});

test('metered mode requires a server-side token', () => {
  const missing = resolveAIProviderConfig({
    NODE_ENV: 'production',
    AI_PROVIDER_MODE: 'metered',
    GPU_ENDPOINT_URL: 'https://provider.example'
  });
  assert.equal(missing.configured, false);
  assert.equal(missing.error, 'ai_provider_token_missing');

  const ready = resolveAIProviderConfig({
    NODE_ENV: 'production',
    AI_PROVIDER_MODE: 'metered',
    GPU_ENDPOINT_URL: 'https://provider.example',
    GPU_ENDPOINT_TOKEN: 'server-secret'
  });
  assert.equal(ready.configured, true);
  assert.equal(ready.isFree, false);
  assert.equal(ready.token, 'server-secret');
});

test('production rejects insecure and malformed provider URLs', () => {
  assert.equal(resolveAIProviderConfig({
    NODE_ENV: 'production', AI_PROVIDER_MODE: 'free',
    GPU_ENDPOINT_URL: 'http://provider.example'
  }).error, 'ai_provider_https_required');
  assert.equal(resolveAIProviderConfig({
    NODE_ENV: 'production', AI_PROVIDER_MODE: 'free',
    GPU_ENDPOINT_URL: 'not a URL'
  }).error, 'ai_provider_url_invalid');
});

test('Pollinations built-in mode requires no endpoint URL or token', () => {
  const config = resolveAIProviderConfig({ AI_PROVIDER_MODE: 'pollinations' });
  assert.equal(config.configured, true);
  assert.equal(config.isFree, true);
  assert.equal(config.endpoint, 'https://image.pollinations.ai');
  assert.equal(config.token, null);
});

test('unknown provider modes fail closed', () => {
  const config = resolveAIProviderConfig({
    AI_PROVIDER_MODE: 'automatic-paid-fallback',
    GPU_ENDPOINT_URL: 'https://provider.example'
  });
  assert.equal(config.configured, false);
  assert.equal(config.error, 'ai_provider_mode_invalid');
});
