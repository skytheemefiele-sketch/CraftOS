# Craft Motion AI Provider Protocol

**Protocol version:** 1  
**Output contract:** `craft-motion-project-patch-v1`  
**Purpose:** Connect external image/vision/animation providers to CraftOS without exposing provider credentials to the browser.

## 1. Transport and security

CraftOS server calls the configured provider using `GPU_ENDPOINT_URL`. Set `AI_PROVIDER_MODE=pollinations` for the built-in no-key Pollinations Classic illustration adapter, `AI_PROVIDER_MODE=free` for another no-key remote endpoint, or `AI_PROVIDER_MODE=metered` for the existing token-protected, credit- and spend-cap-controlled path. The provider endpoint must be HTTPS in production. The browser only calls authenticated CraftOS routes.

- Submit: `POST {GPU_ENDPOINT_URL}/jobs`
- Poll: `GET {GPU_ENDPOINT_URL}/jobs/{providerJobId}`
- Authorization: `Bearer {GPU_ENDPOINT_TOKEN}` when a token is configured (required in metered mode; optional in free mode).
- Requests have a 20-second submission timeout; polling has a 15-second timeout.
- Provider IDs are opaque strings. Never accept arbitrary provider credentials from clients.
- Output URLs must be HTTPS. The server ignores non-HTTPS output URLs.
- Provider error text is truncated before storage and display.

### Billing and execution boundary

**Every remote/server-side AI inference task is credit-billed, regardless of whether the provider charges CraftOS.** This includes the Pollinations Classic hosted illustration adapter and endpoints selected with `AI_PROVIDER_MODE=free`. A provider's no-key or zero-invoice offering is not a zero-credit entitlement for the creator. All remote AI jobs require migration 012, a positive per-task credit price, sufficient user credits, a configured daily GPU spend cap, and transactional credit hold/settlement/refund. The provider's actual infrastructure cost may be zero or unknown; creator credit billing remains mandatory because the task is remote AI compute and may use GPU resources.

The only zero-credit AI inference exception is a capability that is explicitly implemented and verified to run entirely on the user's own browser CPU, with no remote inference request and no server/GPU job. Examples include the current MediaPipe pose estimation and segmentation paths (explicit CPU delegate), RIFE frame interpolation (WASM only), Kokoro TTS (WASM), and the optional KittenTTS ONNX CPU bridge. These paths must remain CPU-only and must not silently activate WebGPU, WebGL or another GPU delegate. Browser-local inference must identify its execution device and must never silently fall back to a hosted/GPU endpoint while retaining zero-credit status. If a local task falls back to remote inference, it must be reclassified as billable before submission. Ordinary drawing, playback, deterministic geometry, local file operations and other non-AI browser work remain free.

`AI_PROVIDER_MODE=pollinations` selects the built-in Classic image endpoint; `AI_PROVIDER_MODE=free` selects a no-key remote endpoint; `AI_PROVIDER_MODE=metered` selects a token-protected endpoint. These mode names describe provider access/payment, **not creator billing**. All three remote modes require creator credits and the daily spend cap. The Pollinations adapter supports illustration only. Its documentation reports one image per 45 seconds per IP, a visible watermark and output scaled to a 768 x 768 pixel area. The adapter does not independently verify checkpoint provenance, model licence, training data or retention policy. Treat it as an external hosted service, not as an approved open-source model or a private inference endpoint; prompts are sent to the external provider. CraftOS cannot enforce the external host's billing, capacity or data-handling policies.

