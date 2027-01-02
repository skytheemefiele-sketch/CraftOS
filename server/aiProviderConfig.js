const VALID_MODES = new Set(['free', 'metered', 'pollinations', 'kaggle-batch']);

export function resolveAIProviderConfig(env = process.env) {
  const mode = String(env.AI_PROVIDER_MODE || 'metered').trim().toLowerCase();
  if (!VALID_MODES.has(mode)) {
    return { mode, configured: false, error: 'ai_provider_mode_invalid' };
  }

  if (mode === 'pollinations') return { mode, configured: true, endpoint: 'https://image.pollinations.ai', token: null, isFree: true, billingRequired: true, computeClass: 'remote', providerKind: 'pollinations-classic' };\n\n  if (mode === 'kaggle-batch') {\n    const workerToken = String(env.CRAFTOS_GPU_WORKER_TOKEN || '').trim();\n    return workerToken.length >= 32\n      ? { mode, configured: true, endpoint: null, token: null, isFree: true, billingRequired: true, computeClass: 'remote', providerKind: 'kaggle-pull-worker' }\n      : { mode, configured: false, error: 'kaggle_worker_token_missing_or_too_short' };\n  }

  const rawEndpoint = String(env.GPU_ENDPOINT_URL || '').trim();
  if (!rawEndpoint) {
    return { mode, configured: false, error: 'ai_provider_url_missing' };
  }

  let endpoint;
  try {
    endpoint = new URL(rawEndpoint);
  } catch {
    return { mode, configured: false, error: 'ai_provider_url_invalid' };
  }
  if (!['http:', 'https:'].includes(endpoint.protocol) ||
      endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    return { mode, configured: false, error: 'ai_provider_url_invalid' };
  }
  if (env.NODE_ENV === 'production' && endpoint.protocol !== 'https:') {
    return { mode, configured: false, error: 'ai_provider_https_required' };
  }

  const token = String(env.GPU_ENDPOINT_TOKEN || '').trim();
  if (mode === 'metered' && !token) {
    return { mode, configured: false, error: 'ai_provider_token_missing' };
  }

  return {
    mode,
    configured: true,
    endpoint: endpoint.toString().replace(/\/+$/, ''),
    token: token || null,
    isFree: mode === 'free',
    billingRequired: true,
    computeClass: 'remote'
  };
}
