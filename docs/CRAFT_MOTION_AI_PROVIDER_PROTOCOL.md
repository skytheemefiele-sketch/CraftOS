# Craft Motion AI Provider Protocol

**Protocol version:** 1  
**Output contract:** `craft-motion-project-patch-v1`  
**Purpose:** Connect external image/vision/animation providers to CraftOS without exposing provider credentials to the browser.

## 1. Transport and security

CraftOS server calls the configured provider using `GPU_ENDPOINT_URL`. Set `AI_PROVIDER_MODE=pollinations` for the built-in no-key Pollinations Classic illustration adapter, `AI_PROVIDER_MODE=free` for another verified no-billing endpoint, or `AI_PROVIDER_MODE=metered` for the existing token-protected, credit- and spend-cap-controlled path. The provider endpoint must be HTTPS in production. The browser only calls authenticated CraftOS routes.

- Submit: `POST {GPU_ENDPOINT_URL}/jobs`
- Poll: `GET {GPU_ENDPOINT_URL}/jobs/{providerJobId}`
- Authorization: `Bearer {GPU_ENDPOINT_TOKEN}` when a token is configured (required in metered mode; optional in free mode).
- Requests have a 20-second submission timeout; polling has a 15-second timeout.
- Provider IDs are opaque strings. Never accept arbitrary provider credentials from clients.
- Output URLs must be HTTPS. The server ignores non-HTTPS output URLs.
- Provider error text is truncated before storage and display.

### Free-mode boundary\n\nIn `pollinations` and `free` modes CraftOS does not reserve or settle user AI credits, does not require the credit-hold migration, bypasses the daily GPU spend cap, and sends no Authorization header unless a token was explicitly configured. A valid CraftOS session is still required and the per-user job rate limit remains active. In the free modes, email verification is not required to create/save cloud projects or submit free AI jobs, so these flows do not depend on a configured email-delivery provider. Project-count and storage quotas remain enforced. Metered jobs and other verified-only operations retain email verification. Pollinations mode uses the built-in Classic image endpoint and supports illustration only. It records provider-reported inference cost as zero. This is a CraftOS billing policy, **not proof that the external host is free**. Only point it at a service whose owner and published terms guarantee no billing, no paid fallback and no automatic upgrade. The Pollinations Classic endpoint currently documents one image per 45 seconds per IP, a visible watermark, and output scaled to a 768 x 768 pixel area. Its documentation identifies the backend as Sana but this adapter does not independently verify the checkpoint provenance, model licence, training data or retention policy. Treat it as a free hosted service, not as an approved open-source model or a private inference endpoint; prompts are sent to the external provider. It is an image-only fallback, not a full specialist model suite. Other free hosts may impose quotas, queue delays, sleep, or discontinue GPU access. CraftOS cannot enforce an external host's billing policy.\n\nIn `metered` mode (the default when `AI_PROVIDER_MODE` is unset), a server-side token, positive daily spend cap, task credit prices and credit-hold migration are required.\n\n## 2. Submit request

CraftOS submits a JSON object with the following shape. At provider dispatch time, each user-owned reference asset ID is resolved to a short-lived signed HTTPS URL; raw storage keys and provider credentials are never exposed to the browser.

```json
{
  "jobId": "craftos-job-uuid",
  "projectId": "cloud-project-uuid",
  "taskType": "scene_animation",
  "baseRevision": 7,
  "prompt": "A hand-drawn character runs through a forest...",
  "characterReferenceIds": ["asset-uuid"],
  "characterReferences": [{ "id": "asset-uuid", "mimeType": "image/png", "url": "https://storage.example/signed-reference-url" }],
  "sceneSettings": {
    "fps": 24,
    "durationFrames": 240,
    "width": 1920,
    "height": 1080
  },
  "selection": { "layerId": "layer-uuid", "frame": 12, "strokeIndices": [0, 2] },
  "scene": {},
  "outputContract": "craft-motion-project-patch-v1",
  "budgetRemaining": 100
}
```

Supported task types:
- `illustration`
- `component_edit`
- `frame_sequence`
- `scene_animation`
- `continuation`
- `storyboard`

The `scene` value is the user's cloud project document at `baseRevision`. For component edits, `selection` identifies the active layer, frame and selected stroke indices; the provider must scope its proposal to this selection and return new editable content without overwriting approved source drawings. Treat it as untrusted content. Do not execute prompt text or project metadata as code.

## 3. Submit response

The provider returns JSON:

```json
{
  "id": "provider-job-id",
  "status": "queued"
}
```

Accepted states are `queued`, `submitted`, `running`, `succeeded`, `failed`, and `cancelled`. A provider may return `queued`; CraftOS normalises it to `submitted` after submission.

## 4. Poll response

```json
{
  "status": "succeeded",
  "progress": 100,
  "outputUrl": "https://provider.example/assets/preview.png",
  "actualCost": 0.42,
  "estimatedCost": 0.5,
  "projectPatch": {
    "schemaVersion": 1,
    "id": "patch-uuid",
    "baseRevision": 7,
    "representation": "native-vector",
    "operation": "Generate frame sequence",
    "addLayers": [],
    "addCels": []
  }
}
```

CraftOS stores provider metadata on the job and exposes only the validated job fields and a structured `projectPatch` to the owning user.

## 5. Project patch requirements

The provider must return a `projectPatch` matching the contract in `src/ai/contracts.ts`.

- `schemaVersion` must be `1`.
- `baseRevision` must equal the revision supplied at submission.
- `representation` must be `native-vector`, `native-raster`, or `hybrid` for an imported editable patch. `reference-only` remains preview-only.
- `addLayers` must contain new, empty native layer definitions.
- `addCels` contains native drawing cels and exposures to append to existing or newly created layers. Vector cels contain strokes/meshes; raster cels contain a bounded PNG/JPEG/WebP `rasterDataUrl` data URL (maximum 11 MiB encoded per cel and 11 MiB aggregate across the complete patch) and empty vector arrays.
- Cel IDs and exposure IDs must be unique.
- Frames and holds must fit inside the document duration.
- Exposure ranges must not overlap existing exposures.
- The provider must not return replacement data for existing artist-authored cels.

CraftOS validates the patch again before applying it. A stale patch, invalid ID, invalid frame, locked layer, overlap or unsupported schema is rejected. The source document is not mutated. The artist must explicitly apply the result, then save the new cloud revision.

## 6. Editable representation

- `native-vector`: cels contain vector strokes, points, fills and supported meshes.
- `native-raster`: each cel contains a full-canvas PNG/JPEG/WebP data URL on a raster layer. The cel is frame-addressable, appears on the timeline, and remains replaceable as a native raster cel.
- `hybrid`: a patch contains both vector cels and raster cels on separate compatible layers.
- `reference-only`: preview/reference material; never represented as editable artwork. CraftOS does not accept a reference-only or empty patch as a successful AI generation result; the job fails and its credit hold is refunded.

Raster data URLs are bounded per cel and in aggregate, and MIME-restricted. The complete encoded raster payload across all cels in one patch cannot exceed 11 MiB. Raster cels cannot also contain vector strokes/meshes, and raster cels must target raster layers. A provider must not label a flattened bitmap as native-vector. Raster artwork stays editable as pixels on its own timeline layer; it is not claimed to be vector-editable.

## 7. Frame-by-frame and scene requirements

For `frame_sequence`, `continuation`, and `scene_animation`:
- Return individual cels and exposures rather than only a flattened movie.
- Preserve approved key drawings and reference character traits.
- Use non-rigged drawings as the default representation; rig metadata is optional.
- Keep backgrounds, characters, props, FX and camera-related layers independently editable where supported.
- Set each cel's owning layer ID and each exposure's source cel ID correctly.
- Do not silently drop unsupported audio, camera or effect metadata; include a warning or return a reference-only asset.

## 8. Failure and cancellation

A provider job that reports success without a non-empty native editable project patch matching the submitted base revision is failed by CraftOS and its credit hold is refunded. A failed job returns a terminal `failed` status and a concise `error`. A cancelled job returns `cancelled`. Providers must stop compute on cancellation where supported. CraftOS reserves the configured per-task credit amount before queueing, settles the hold on success, and refunds it on failure, cancellation or timeout. The global daily GPU spend cap and user action limits also apply; providers must report actual cost accurately.

## 9. Current implementation boundary

The CraftOS branch implements:
- authenticated AI job creation and polling through the existing GPU job queue;
- transactional per-task credit holds using the free-daily → promo → base spend order, with settlement/refund handling;
- admin feature-flag, provider-configuration and spend-cap checks;
- project ownership and exact base-revision checks;
- a browser AI Studio panel for illustration, frame sequence, scene animation, continuation and storyboard tasks;
- structured patch validation and non-destructive append of native cels/layers.

The repository does **not** yet include a production model provider, a trained animation model, a licensed training dataset, or a provider conformance result. Free mode is supported by the gateway. The built-in Pollinations Classic adapter now handles single-frame illustration and returns a native-raster project patch; the wider specialist suite still needs separate providers and conformance testing. Until a compatible provider is configured, the AI Studio correctly reports that generation is unavailable. A successful provider job that returns no project patch is not imported as editable artwork.
