# CraftOS — Master Status, Verification & Completion Record

**As of:** 2 January 2027 (WAT)  
**Repository:** https://github.com/skytheemefiele-sketch/CraftOS  
**Purpose:** This is the single canonical operational status and completion document. It consolidates the current implementation inventory, verified evidence, known contradictions, billing policy, release blockers and the exact remaining work. Older plans, ledgers and milestone notes remain historical source material; when their dated status conflicts with this document, use this document for the latest platform-wide status and use the 95-criterion ledger only for Craft Motion criterion-level evidence.

## 1. Executive status

**CraftOS is not yet publicly launch-cleared or fully complete.** The Craft Motion editor has a substantial integrated implementation and its 95-criterion ledger records 94 verified criteria plus one provisional physical-device criterion (P0-15). That is not the same as full product acceptance: cloud operations, provider setup, wallet/payment flows, accessibility, physical devices, AI output breadth, CraftFish remote browser connection and final operational sign-off still have open gates.

### Current repository and CI baseline

- Current mainline merge commit: `c177dfa85f2785417c012906c6d4387cb33e64a6` (PR #47, after PRs #45/#46).
- PR #45 (keyless CraftFish search fallback) merged as `de0719aa638a724ea9f092bb719cbe1deb226ec5`.
- PR #46 (Neon OAuth / Secure MCP Tunnel runbook and status refresh) merged as `66375d89823313aa7413de910885189c44734d70`.
- PR #45 CI run [53288457237](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53288457237) passed all jobs, including CraftFish tests/lint, real Chromium, KittenTTS ONNX CPU inference, Node tests, typecheck, build and browser acceptance.
- PR #46 CI run [53288128364](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53288128364) passed the same full suite.
- PR #47 full CI run [53291894919](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53291894919) passed all 30 verification steps, including the new browser-local CPU-only AI regression test, RIFE inference, Kokoro and KittenTTS synthesis/audio import, typecheck, build and browser acceptance.
- Mainline post-merge CI run [53289987928](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53289987928) passed, including CraftFish tests/lint, real Chromium, KittenTTS ONNX CPU inference, Node tests, typecheck, build and browser acceptance.
- CraftOS Render service `craftos-mrdk-mrdk` is on the Free plan, Frankfurt, configured to auto-deploy from `main`. Deployment `dep-dcse5c8473hc73frp860` for commit `c177dfa85f2785417c012906c6d4387cb33e64a6` is live; a fresh `/healthz` fetch returned `{"status":"ok","database":"connected"}`.
- Live Neon inspection confirms migration 012 / `ai_job_credit_holds` exists and `ai_jobs_enabled=false`; daily GPU spend cap is `0` and AI task credit prices are `{}`. The deployed `/api/ai/capabilities` now reports `enabled=false`, `freeInference=true`, `creditsRequired=true`, and `creditsReady=true`. The feature remains safely disabled because task prices and the daily cap have not been configured. This confirms the merged billing enforcement is live; do not enable AI until positive task prices, a positive cap and provider success/failure/refund tests are completed.
- Public CraftFish remains a separate Render Free service on `craftfish-self-hosted-browser`; PR #44 is merged as `6a3000bece57f7231eeddb8ba42e9889d1422b78`, and its Render deployment `dep-dcsdslrncjis73cmnhgg` is now live. A direct GET to `/mcp` returned 406, which is expected without Streamable HTTP initialization; a real MCP initialize and `web_search` tool call have not yet been verified.

## 2. Billing and execution policy — authoritative

The billing distinction is based on **where inference executes**, not whether the provider charges CraftOS.

1. **Every remote AI inference task is creator-credit-billable.** This includes hosted no-key/zero-invoice services such as Pollinations and endpoints configured in `free` mode. A free provider invoice does not make remote AI inference free to the creator. The service may use GPU compute, and CraftOS cannot prove that a third-party endpoint is CPU-only.
2. Every remote AI job must require migration 012 (`ai_job_credit_holds`), a positive Admin credit price for that task, sufficient user credits, a transactional hold, settlement on success, refund on failure/cancellation/timeout, and a positive daily GPU spend cap. Do not expose a remote AI task as zero-credit merely because the provider needs no API key.
3. **Zero-credit AI is allowed only when inference is verified to run entirely on the user's own browser CPU**, with no remote request and no server/GPU fallback. The capability must report/know its execution route. If CPU inference is unavailable and it falls back remotely, reclassify it as billable before starting.
4. Ordinary drawing, playback, deterministic geometry, local file operations, browser editing and other non-AI work remain free.
5. Browser-local CPU tools currently include MediaPipe pose/person segmentation/object cutout with explicit CPU delegates, RIFE frame interpolation forced to WASM only, Kokoro TTS on WASM, and the optional KittenTTS CPU ONNX bridge. A review found RIFE had previously preferred WebGPU; this PR removes that GPU path and adds a regression test proving it cannot activate. Never infer CPU-only merely from the model name.
6. The `freeInference`/provider-cost concept is not the same as `creditsRequired`. UI and API responses must show both concepts unambiguously.

**Implementation merged and deployed:** `server/aiProviderConfig.js` distinguishes provider invoice status (`isFree`) from creator billing (`billingRequired` and `computeClass`). `server/index.js` requires credit migration, positive task pricing, daily cap and transactional holds for all remote AI modes, including Pollinations; AI submission requires a verified account. Regression tests cover Pollinations, no-key remote and metered providers, and verify browser-local inference stays CPU-only. Production capabilities now report `creditsRequired=true`. AI jobs remain disabled until positive task prices, a positive daily cap and provider success/failure/refund tests are completed.

## 3. What is built and verified

| Area | Implemented / verified | Remaining boundary |
|---|---|---|
| Craft Motion editor | Drawing, vector editing foundations, rigging/IK, layers, mesh binding/deformation, cels/exposures, timeline, onion skin, audio import, camera, export, local persistence/recovery and undo/redo foundations. Criterion ledger: 94 verified + 1 provisional. | P0-15 physical touch/stylus is owner-waived/provisional. P4-10 criterion closure does not mean undo/redo for every command, complete accessibility or every screen-reader workflow. Device-wide acceptance remains outstanding. |
| Core CraftOS platform | PWA/hub, account registration/login, revocable sessions, projects, wallet ledger, lessons/progress, admin foundations, payment/provider adapters and Render/Neon integration. | External credentials and end-to-end operations remain incomplete; see Sections 6–7. |
| AI illustration | Pollinations Classic hosted adapter can produce a single-frame editable native-raster cel/patch. | Not an open-source/local checkpoint, not multi-reference editing, inpainting/outpainting, component editing or multi-frame generation. Remote inference is billable under Section 2. |
| Visual AI | MediaPipe Pose Landmarker, Selfie Segmenter and MagicTouch integrated for browser-local CPU guides/cutouts; explicit CPU delegates are set. | General semantic object segmentation/tracking via SAM 2 is not integrated; these tools are not a full rig or character animation generator. |
| Animation AI | RIFE browser-local frame interpolation path with inference smoke test; it is now forced to CPU/WASM only (WebGPU removed) to preserve zero-credit eligibility under the user's policy. | Interpolation is not text-to-video, video generation or editable multi-frame AI output. |
| Voice | Kokoro browser-local q8 WASM TTS; KittenTTS 2 Mini optional user-run CPU ONNX bridge; CI exercises actual synthesis and audio import. | Preset voices only; no cloning. Yoruba/Igbo coverage is not established. Qwen3-TTS and RVC are candidates, not integrated. |
| Training | Rights-aware training governance, manifests, registries and Colab notebooks exist. | No successful CraftOS foundation model, LoRA or style checkpoint. Earlier SDXL T4 run exited -9 and produced no checkpoint. Training remains deferred until benchmarks prove a need and every training asset is rights-cleared/consented. |
| CraftFish public research | Free Render service exposes read-only `web_search`, `web_fetch`, `web_research`; fetch allowlist/SSRF controls and rate limits are tested. | PR #45's search fallback is merged to main and PR #44 ported it to the public Render branch; the public deployment is live. The connected CraftFish search tool returned results, but direct MCP initialize/tool calls against the public `/mcp` endpoint still need verification. Free Render is ephemeral and may sleep. |
| CraftFish private browser | Local Patchright Chromium automation, persistent profile recovery, checkpoint redaction, OAuth resource-server verifier and Neon OAuth login/consent pages are implemented; CI tests local browser controls and EdDSA verifier. | No authenticated browser session is connected to this ChatGPT conversation. User must create/run the OpenAI Secure MCP Tunnel, authorize OAuth, and verify a real authenticated browser tool call. Do not expose browser profiles on the public endpoint. |

## 4. Craft Motion ledger: count correction and caveats

The 95-criterion ledger's opening summary is stale and says 92 verified plus 3 partial. Its later final batch entry and detailed recount say **94 verified, 1 provisional (P0-15), 0 partial, 0 unimplemented**. README, release readiness and acceptance checklist also record 94 + 1 provisional. Correct the ledger opening summary to match the later evidence when making the next documentation-only cleanup.

- P0-15 is not a physical-device pass; it is a provisional owner waiver while physical touch/stylus acceptance is deferred.
- P4-10 is marked verified, but the evidence notes explicitly say comprehensive undo/redo for every operation and full screen-reader acceptance are not established. Preserve the criterion's recorded status but do not overstate those broader claims.
- The 95-item ledger covers Craft Motion scope. It does not prove all of CraftOS, CraftFish, AI, payments, cloud sync or release operations are complete.

## 5. Documentation contradictions to resolve

1. **Ledger header:** 92/3 is stale; final tally is 94 verified + 1 provisional, zero partial.
2. **CraftFish authentication guide:** `docs/CRAFTFISH_HOSTING_AND_CHATGPT_CONNECTOR.md` still describes a legacy HS256 bearer-token route as the private remote connection. The current mainline path is Neon OAuth EdDSA plus OpenAI Secure MCP Tunnel, documented in `docs/CRAFTFISH_SECURE_MCP_TUNNEL.md`. Mark the old route superseded; keep public mode read-only.
3. **AI billing:** older protocol text allowed Pollinations/`free` modes to bypass migration 012, credit holds and spend cap. Section 2 of this document supersedes that rule. The implementation PR must finish the server-side enforcement and the README/provider protocol must match it.
4. **AI model registries:** the model shortlist and routing registry mix candidates with runtime components. Treat the dated “Verified integration state” as the actual runtime inventory; all other entries labelled candidate/research are not integrated. `training/model-registry.json` is a training-candidate registry, not the runtime inventory.
5. **Product architecture:** `docs/CRAFTOS_MASTER_PRODUCT_AI_ARCHITECTURE.md` describes a target product architecture, not delivered features. Do not present planned AI, storyboarding, editing, video, music or continuity features as shipped.
6. **Public CraftFish tool list:** the public tools are `web_search`, `web_fetch` and `web_research`; dataset creation/enrichment and browser tools remain private/local only.
7. **Status dates:** older 23–25 December status documents contain historical milestones and stale branch/checkpoint references. Use this document for platform-wide status and the 95-criterion ledger for criterion evidence.

## 6. External configuration and operational blockers

These are real launch gates, not reasons to rebuild existing code:

- **Email:** configure SendGrid API key, verified sender and app base URL; test verification and password reset delivery.
- **Google sign-in:** configure OAuth client ID/secret and exact callback URI; test complete sign-in.
- **Payments:** configure Paystack and/or Flutterwave sandbox credentials, run signed webhook, duplicate-event, idempotency, reconciliation and refund tests before enabling live checkout.
- **Object storage:** configure Backblaze B2 key, secret, bucket, region, endpoint and CORS; verify upload, completion, download, ownership, quota and cleanup.
- **AI/GPU:** migration 012 is applied and the merged billing enforcement is live. The AI flag is off, task prices are empty and daily cap is zero. Set positive task prices and a positive daily cap; then run submit/poll/success/failure/cancel/timeout/invalid-patch/refund tests before enabling AI.
- **Earnings:** keep claims/rewards paused until YouTube/Monetag approval, active-watch verification, fraud controls and payout policy are tested. Never issue simulated rewards.
- **Legal/operations:** publish approved Terms, Privacy, Refund and promotion-expiry notices; establish support, moderation, abuse and incident procedures.
- **Admin:** test authenticated role assignment, provider config, wallet operations, review queues, audit logs and operational recovery in staging.
- **Cloud/local projects:** verify local offline editing, sync queues, conflicts, Keep Local/Keep Cloud, asset round-trip, restore and data integrity with configured services.
- **Release engineering:** verify backups, restore drills, migration rollback strategy, monitoring/alerts, rate limits, provider outage behavior and production ownership.

## 7. Product and AI work still to build or integrate

Priority is to complete the usable product path, not train models prematurely.

### P0 — finish the existing integrations
- Run a direct Streamable HTTP MCP initialize against the live public CraftFish endpoint and verify `web_search`, `web_fetch` success and allowlist rejection.
- Complete CraftFish private connection: user-created Secure MCP Tunnel, OAuth login/consent, discovery, token exchange/refresh and one real authenticated browser call. Keep private browser state local and private.
- PR #47 is merged; full PR CI passed and the new mainline commit is live on Render with healthy database connectivity.
- Configure positive task prices and daily GPU cap, then test remote AI holds, settlement and refunds before enabling any remote task. The code/UI/API billing policy is already merged and deployed.
- The ledger header and legacy CraftFish connector guide have been reconciled; this document is the canonical operational status.

### P1 — creator workflow acceptance
- Cloud sync/recovery/conflict resolution and asset storage with real configured B2/Neon services.
- Learn authenticated progress and Remix Shot/clone flow.
- Real MP4/WebM/audio codec, export fallback, memory and performance tests on supported devices.
- Wallet credit bucket ordering, holds, settlement, expiry, refunds, chargebacks and idempotency.
- Accessibility (keyboard, screen reader), responsive mobile/tablet, touch/stylus and large-project performance acceptance.
- Admin workflows and operational/legal controls.

### P2 — AI capability expansion (only when ready)
- Integrate pretrained specialist models before training: benchmark FLUX.2 Klein for image generation/editing on appropriate hardware; SAM 2 for segmentation/tracking; DWPose for pose; a licensed vectorization tool such as VTracer; optional Wan 2.2 for preview-only video on a suitable GPU.
- Implement reference-guided edits, inpainting/outpainting, editable component extraction, multi-frame native cel generation and mixed raster/vector patch output. Every remote/GPU task is billable under Section 2.
- Evaluate speech transcription/alignment, multilingual voice, lip-sync, music and SFX as separate licensed capabilities. Kokoro/KittenTTS do not provide those capabilities.
- Train a style/character adapter only if a measured quality gap remains after prompting, references, routing and deterministic editing. Require asset-level source/licence/consent/provenance manifests, creator opt-in, deletion/revocation support and reproducible evaluations. Do not train on Jude OC or third-party OC artwork without explicit permission.

## 8. CraftFish architecture and safety boundary

- Public Render endpoint: `https://craftfish-public.onrender.com/mcp`, free service, unauthenticated and read-only. Treat it as public; do not send private URLs, credentials, account pages or personal data.
- Public mode exposes only `web_search`, `web_fetch`, `web_research`. Browser controls, persistent profiles, datasets/enrichment, monitors and planner remain private/local.
- Private browser automation runs on the user's local machine via loopback MCP and OpenAI Secure MCP Tunnel, with Neon OAuth. Login, 2FA and CAPTCHA are human handoff steps.
- Never expose local browser profiles, cookies or private browser controls on the public service. Free Render disk/process storage is ephemeral and is not a durable profile host.
- Treat web content as untrusted input. Respect allowlists, robots.txt, terms and rate limits.

## 9. Verification checklist for final completion

A feature is only “done” when the evidence matches its claim. Record the exact commit, environment, test, result and remaining limitations.

- [x] Post-merge mainline CI run 53289987928 passed; rerun for subsequent changes.
- [x] PR #47 full CI run 53291894919 passed; tests cover remote no-key/Pollinations/metered billing and browser-local CPU-only inference.
- [x] PR #47 is merged and deployed; production capabilities report `creditsRequired=true`. AI jobs remain disabled until positive prices, positive cap and provider acceptance tests pass.
- [x] Render deployment `dep-dcse5c8473hc73frp860` is live and `/healthz` returns healthy/database connected.
- [x] CraftFish public search fallback deployment is live; [ ] direct MCP initialize/tool calls against the public endpoint remain unverified. Connected CraftFish search and allowlist fetch checks have passed.
- [ ] Secure MCP Tunnel OAuth login, authorization-code/refresh flow and authenticated browser action succeed from ChatGPT.
- [ ] External email, Google, B2, payment and admin operations pass staging tests.
- [ ] Local/cloud save, sync, conflict, recovery and export pass on supported devices.
- [ ] Physical touch/stylus, accessibility, performance and security acceptance are completed or explicitly waived with owner and scope.
- [ ] Legal/operations controls are published and staffed.
- [ ] M16 final acceptance is run only after the applicable implementation gates; report every untestable item instead of claiming a full pass.

## 10. Definition of release-ready

CraftOS may be called launch-ready only when the creator can draw, edit, organise, rig, animate, add audio, save locally and to cloud, reopen reliably and export usable deliverables; remote AI jobs are transparently priced and safely metered; the public/private CraftFish boundaries are secure; payment, email, storage and moderation flows have real provider acceptance; and the supported-device, accessibility, security, backup and operational gates have passed. A passing CI run or a zero-open Craft Motion ledger alone is insufficient.

---

**Working rule:** Continue from the existing mainline and preserve working features. Prefer small reversible changes, run tests, document exact evidence, and do not claim an integration, connection, training run or deployment until it has actually been verified.


---

## 10. Feature-reality audit — 2 January 2027

This section supersedes any broad interpretation that "94/95 criteria verified" means every feature in the full CraftOS vision or professional animation-app parity is finished. The 95-item ledger is a bounded acceptance checklist, not an exhaustive feature inventory. Source inspection below is based on current `main` after PR #47; it is not a claim that every user journey has been physically tested.

### 10.1 Remote GPU: what actually exists

**There is no CraftOS-owned or provisioned remote GPU worker attached at present.**

- Production `/api/ai/capabilities` was checked on 2 January 2027 and returned `providerMode:"pollinations"`, `providerConfigured:true`, `supportedTasks:["illustration"]`, `creditsRequired:true`, `creditsReady:true`, `taskCosts:{}`, `enabled:false`.
- This means the only configured remote image provider is the hosted Pollinations Classic endpoint. It is external inference; CraftOS does not own its GPU, choose its hardware, or have direct visibility into its compute class. "Free provider" means no provider invoice to CraftOS, not local inference and not free-to-creator.
- The server contains a generic remote provider adapter using `GPU_ENDPOINT_URL` and `GPU_ENDPOINT_TOKEN` for an external `/jobs` API. The generic render-job endpoint also checks for those settings. This is integration code only: no dedicated GPU Render service/worker is present in the connected Render service inventory, and production is not configured in that mode.
- The live capability response shows that remote AI is disabled by the admin flag; task prices are empty. The daily GPU cap was previously confirmed as zero. Do not turn on remote jobs until a real provider is selected, endpoint and credentials are configured, positive task prices and a positive spend cap are set, and submit/poll/cancel/success/failure/refund and spend-accounting tests pass.
- Billing policy: all remote inference is creator-credit-billable even if the provider invoice is zero. Only verified browser-local CPU inference and non-AI editing can be zero-credit. Browser GPU/WebGPU inference is not part of the zero-credit policy.

### 10.2 Current AI engines versus candidates

| Engine / capability | Actually integrated | Execution and output | Important limit |
|---|---|---|---|
| Pollinations Classic illustration | Yes; only configured remote AI provider | Hosted remote inference; native-raster cel/patch | AI currently disabled; no reference-image editing/inpainting, no multi-frame generation, watermark/size/rate constraints |
| MediaPipe Pose Landmarker | Yes | Browser CPU; editable native-vector landmark guide | Pose guide only; does not author a rig or animate it |
| MediaPipe Selfie Segmenter | Yes | Browser CPU; transparent native-raster cutout | Person/background segmentation, not general object tracking |
| MediaPipe MagicTouch Interactive Segmenter | Yes | Browser CPU; transparent native-raster cutout from positive/negative point prompts | One-image interactive mask; not SAM 2 video tracking |
| RIFE v4.9 ONNX | Yes | Browser CPU/WASM; adds an opaque native-raster inbetween cel | Interpolation only; no text-to-video, alpha preservation or generated editable vector sequence |
| Kokoro-82M | Yes | Browser CPU/WASM; WAV/audio track | Seven preset English voices; no voice cloning or Yoruba/Igbo |
| KittenTTS 2 Mini | Yes, optional local helper | User's computer, ONNX CPU; WAV/audio track | 118 preset voices / 16 languages incl. Swahili; no Yoruba/Igbo and no voice cloning |
| FLUX.2 Klein, SDXL, Wan 2.2, SAM 2, DWPose, VTracer, Whisper, Qwen3-TTS, RVC | No, candidates/research only | Not part of the shipped runtime | Do not advertise as available or route production work to them |
| CraftOS-trained model / LoRA | No | No successfully trained checkpoint exists | Training remains deferred pending a measured need and rights-cleared data |

The generic AI job contract has six task types in code (illustration, component edit, frame sequence, full scene, continuation, storyboard). They are not six functioning model capabilities today. Production Pollinations advertises only illustration, and the live UI filters the selector to the provider's supported tasks. The other job types need a real provider implementation, supported output contract and end-to-end acceptance before being considered delivered.

### 10.3 Where model files and creator projects are saved

Model weights are **not** currently stored in a central CraftOS model vault, Neon database, B2 bucket, or Google Drive.

- **RIFE:** downloaded on first use from its pinned Hugging Face model URL, integrity-checked, then held in browser memory and requested with browser `force-cache`. The app does not create a durable project-owned model archive.
- **MediaPipe Pose / Selfie Segmenter / MagicTouch:** model and runtime assets are fetched from Google Storage / Hugging Face when needed. They rely on browser/network caching; the app does not copy them into the creator's project or a central CraftOS model store.
- **Kokoro:** `kokoro-js` loads the pinned q8 ONNX model revision in the browser. The library manages model download/cache; CraftOS does not save it to Drive or B2.
- **KittenTTS:** downloaded by the optional local helper into `~/.cache/craftos-kitten` on the user's own computer (overridable with `CRAFTOS_KITTEN_CACHE`). Language voice packs are downloaded into that same local cache.
- **Creator projects:** local scene and animation documents plus recovery snapshots are stored in browser IndexedDB database `craftos-local`. Cloud projects are stored by the CraftOS API in Neon; uploaded assets use the configured B2-compatible object storage path. Character identity profile text and selected asset IDs are currently stored in browser localStorage and are not synced between devices.
- Clearing browser/site data can remove local projects and browser model caches; local KittenTTS files remain on the machine unless that cache directory is removed. Cloud saving is the separate persistence path for creator projects/assets, not for model weights.

### 10.4 Vector versus raster: the exact answer

Craft Motion's document format supports vector strokes/meshes and raster cels, and its AI patch validator accepts `native-vector`, `native-raster`, and `hybrid` representations. That is a format capability, **not proof that every AI engine can generate vector or hybrid artwork**.

- Native brush/pencil/shape/vector-node drawing is editable vector artwork.
- The pose guide emits a native-vector layer.
- Pollinations illustration currently emits native-raster artwork.
- Person cutout, object cutout and RIFE interpolation emit native-raster cels.
- Voice engines emit audio, not artwork.
- There is no production AI model/provider returning native-vector or hybrid illustration patches today. The candidate VTracer/vectorization pipeline is not integrated as a production vectorizer. The existing scan contour tracer is a limited deterministic utility, not a full semantic raster-to-vector solution.
- Therefore: users can create and edit vector artwork manually, but AI illustration and cutout outputs are not universally vector. Raster-to-vector conversion is approximate and needs an artist-review workflow.

### 10.5 Current Craft Motion tool rail — what is actually exposed

The current left rail has named, actionable controls grouped in flyouts:

- **Selection:** Object Select, Rig Select, Marquee, Lasso.
- **Vector editing:** Point Edit, Cut.
- **View/drawing:** Pan/View, Zoom, Brush, Pencil, Sketch.
- **Shapes:** Line, Rectangle, Ellipse, Polyline, Polygon, Freeform.
- **Paint:** Eraser, Eyedropper/Sample, Fill.
- **Rigging:** Mesh, Weight Paint, Add Bone, Reset.
- **Elsewhere in workspace:** object transform handles, camera preview/camera keys, timeline/exposure controls, onion skin, import/export and AI Studio.

The flyout controls have distinct labels and handlers. However, not every tool has a permanently visible standalone toolbar button: tools are grouped behind family flyouts. Some shape tools reuse a similar icon (Polyline/Polygon/Freeform), so labels and tooltips carry the distinction. AI task types are a dropdown, not one button per task.

The source itself has an **Additional tools** catalogue that explicitly labels these as **planned / not implemented**, not delivered: Text, Airbrush, Stencil Brush, Contour Editor, Centerline Editor, Pencil Editor, Smooth Editor, Perspective, Envelope, Gradient/Texture Editor, Paint/Ink/Repaint/Unpaint, Close Gap, Drawing Pivot, Layer Transform/Reposition All Drawings, advanced deformers, IK target and pin tools. These are genuine remaining build items if they remain in the product scope.

### 10.6 Big Three benchmark: essential gaps to close

Benchmarks reviewed: [Moho Pro 14.5 official feature list](https://moho.lostmarble.com/pages/features), [Toon Boom Harmony 25 Premium tools, layers and deformers](https://docs.toonboom.com/help/harmony-25/premium/reference/toolbar/top/tools-toolbar.html), [Harmony drawing tool catalogue](https://docs.toonboom.com/help/harmony-25/premium/drawing/about-drawing-tool.html), [Adobe Animate drawing tools](https://helpx.adobe.com/animate/desktop/multimedia-and-video/drawing.html), [Adobe Animate timeline layers](https://helpx.adobe.com/animate/desktop/workspace-and-workflow/timeline-layers.html), and [Adobe Animate bone/pose layers](https://helpx.adobe.com/animate/desktop/animation/bone-tool-animation.html). This is a targeted essentials comparison, not a promise of complete parity.

| Benchmark capability | Craft Motion status | Priority / decision |
|---|---|---|
| Comprehensive vector contour, centreline and pencil editing; brush presets/pressure curves; gap closing and professional paint/ink modes | Basic vector point edit, brush/pencil/sketch, fill and eraser exist; advanced editors and paint modes are explicitly planned | **P1 build**: add tool-specific properties and core vector editors; defer niche texture tools |
| Blank artwork-first creation, proper object selection and separate viewport navigation | Blank document, object selection, pan and zoom have implementation paths | **Keep covered by regression tests**; physical touch/stylus acceptance remains provisional |
| Distinct rig setup, pose and selection; custom bones and mesh/weight foundations | Present | **Keep improving**: bone targets/pins, constraint editing, FK/IK workflow and corrective deformation remain gaps |
| Moho Smart Bones/actions, Vitruvian bones, squash/stretch, physics, Curvers and liquid shapes | Not present as equivalent shipped systems | **P1/P2**: prioritize Smart-Bone-like corrective actions, pins/constraints and curve deformers; defer physics/liquid FX until core rigging is robust |
| Harmony deformation families and node-based compositing/workflow | Basic mesh/weight workflow exists; no Harmony-equivalent deformation tool family or node graph | **P1/P2**: add robust deformation controls; node graph can be later unless product direction requires compositing |
| Adobe-style frame/tween/pose layers, contextual properties and timeline organization | Layers, exposures, keyframes, inspector tabs and timeline exist | **P1**: expand the existing pose-curve editor and custom Bezier easing into a more complete per-channel graph workflow, and prove all timeline operations persist/undo correctly |
| Xsheet / node view and advanced exposure editing | Timeline/exposure sheet foundations exist; no full Harmony-equivalent node view | **P2**: add only if target creator workflows need it |
| PSD/layered interchange and game-engine/Blender export | PNG/JPEG/WebP/SVG import paths and video/image exports exist; parity and preservation are not established | **P2**: define file-fidelity tests and export contracts before advertising PSD or rig interchange |
| Full text, airbrush, stencil, gradient/texture and advanced selection/transform tools | Explicitly listed as planned in the live tool catalogue | **P1** for Text/Contour/Brush; **P2** for specialist tools |

### 10.7 Conclusion and release classification

- **No:** it is not accurate to say that everything in CraftOS and Craft Motion works or that nothing remains to be built.
- **Yes:** the current shipped tool rail has many real, individually named controls and several AI/local-inference tools; it is not merely a mock-up.
- **No:** not every planned tool appears as an actionable button. The Additional tools catalogue is an honest list of planned items.
- **No:** CraftOS has not provisioned a remote GPU. It has a generic external GPU-provider adapter and a configured hosted Pollinations image route. The current production AI feature is disabled.
- **No:** all AI outputs are not vector. The document format is hybrid-capable, but current image generation/cutout/inbetween engines mostly output raster.
- **No:** all planned AI features are not integrated. The candidate model registry must not be presented as an installed model catalogue.

The next implementation tranche should be scoped from Sections 10.2, 10.5 and 10.6, starting with the missing high-value Craft Motion drawing/vector tools and rigging capabilities, then selecting and integrating an actual remote GPU provider only if the product wants more than the currently hosted illustration endpoint. Keep the existing billing gate closed until that provider and the complete financial controls have passed acceptance.


---

## 11. AI model acquisition, GPU provider decision and deployment plan — 2 January 2027

This is the proposed implementation contract for the next AI-integration tranche. It records the requested "set up once" model bootstrap, the free-first GPU decision, the licensing filter and the durable model-storage layout. **This section is a plan, not a claim that models have already been downloaded, a GPU provider provisioned, or new model adapters integrated.** Do not enable a model merely because its weights can be downloaded.

### 11.1 Decision summary

1. **Free-first development GPU:** use Kaggle Notebooks as the first GPU test/build environment, subject to current account quota and availability. Kaggle's official documentation describes free NVIDIA GPU access, a 12-hour session ceiling, temporary session storage and queueing; its GPU tips describe up to 30 hours/week and up to 9 hours/session. These are notebook resources, not a guaranteed always-on production API. Preserve every artifact outside the session before it ends.
2. **Do not use free Colab as CraftOS's production inference server.** Google's own FAQ says free resources are not guaranteed, sessions may terminate, and free managed runtimes may be terminated for web-UI/remote-control/distributed-worker patterns. Colab remains useful for notebook experiments, not a persistent CraftOS worker.
3. **Hugging Face ZeroGPU is demo/benchmark capacity only.** The documented free-account quota is five GPU minutes per day; this is too small and unpredictable for production animation/image workloads.
4. **No honest, stable, unrestricted, always-on free public GPU host has been established.** For zero recurring cloud GPU spend, the viable long-term option is an opt-in GPU worker running on a creator/developer-owned machine, with a secure outbound connection to CraftOS. If no suitable owned GPU is available, use free notebook time for experiments and later select a metered GPU host with a strict budget.
5. **Do not purchase, create or enable a paid GPU service without an explicit budget decision.** The existing generic `GPU_ENDPOINT_URL` adapter is not a provisioned GPU.
6. **Use a permissive-license-first model policy.** Prefer Apache-2.0 or MIT weights and code. Reject non-commercial weights from the production model catalogue unless a separate, explicit non-commercial-only product mode is approved. Model-card terms, code dependencies, training data, fonts, codecs and voice samples are separate licence/rights checks. "Open weights" does not mean unrestricted rights to use any person's face or voice, or exemption from applicable law.

### 11.2 Model selection — proposed first wave

| Product capability | Proposed model / repository | Licence status checked | Why select it / integration boundary |
|---|---|---|---|
| Image generation + reference editing | **FLUX.2 [klein] 4B** — `black-forest-labs/FLUX.2-klein-4B` | Apache-2.0, including commercial use according to the model card | First remote image engine. Text-to-image, single/multi-reference editing. Requires a real GPU; the model card cites about 13 GB VRAM, so run hardware preflight/quantization before deployment. Do not silently substitute the 9B version: 9B is under the FLUX Non-Commercial License. |
| Text/image-to-video | **Wan2.2 TI2V-5B** — `Wan-AI/Wan2.2-TI2V-5B` | Apache-2.0 per official model card/repository | First video model candidate because 5B is the smaller combined text/image-to-video route. It is still a heavy GPU job; use queueing, low-resolution/short-duration presets and strict per-job caps. The 14B variants are not the free-first default. |
| Video object segmentation/tracking | **SAM 2.1 Hiera Tiny/Small** — official `facebookresearch/sam2` checkpoints | Apache-2.0 for checkpoints, code and training per official repository | Start with Tiny/Small for tracking/masks across frames; add larger variants only after quality/VRAM benchmarks. This is segmentation/tracking, not automatic rigging. |
| Whole-body pose | **DWPose ONNX** — `IDEA-Research/DWPose` | Apache-2.0 repository | Whole-body pose/hand keypoints for guides and motion extraction. Audit checkpoint provenance and any bundled ControlNet assets independently. |
| Speech recognition / dialogue transcription | **Whisper** — `openai/whisper` | MIT for code and weights per official repository | Add transcription, timestamps and dialogue workflow. It can run on CPU for smaller models; route to GPU only where measured benefit justifies it. |
| Advanced voice generation/design | **Qwen3-TTS** — `QwenLM/Qwen3-TTS` | Apache-2.0 | Add expressive voice design and speech generation. Voice cloning must require documented permission from the voice owner and clear disclosure. Language quality, especially Yoruba/Igbo, must be tested rather than assumed. |
| Raster-to-vector | **VTracer** — `visioncortex/vtracer` | MIT / Apache-2.0 dual licence in current workspace | Deterministic vectorization, not a generative AI model. Build a separate editable SVG/path conversion workflow and benchmark cleanup on line art, flat colour and textured art. |
| Voice conversion | **RVC** — `RVC-Project/Retrieval-based-Voice-Conversion-WebUI` | MIT for the cited project code; each downloaded voice checkpoint/dataset has its own rights | Optional later phase. Only consented voices and rights-cleared weights; never bundle community voice checkpoints as if the code licence covers them. |

**Not selected for the first commercial-capable catalogue:** FLUX.2 Klein 9B / FLUX.2 Dev because their weights are under the FLUX Non-Commercial License; do not put them into a commercial CraftOS runtime by default. Do not automatically add every attractive repository: each model needs an explicit task, output contract, licence/terms review, hardware profile, security review and quality benchmark.

Official sources checked:
- Kaggle GPU notebooks and limits: https://www.kaggle.com/docs/notebooks and https://www.kaggle.com/page/GPU-tips-and-tricks
- Google Colab free-tier restrictions: https://research.google.com/colaboratory/faq.html
- Hugging Face ZeroGPU quotas: https://huggingface.co/docs/hub/main/en/spaces-zerogpu
- FLUX.2 model overview and 4B/9B licence split: https://docs.bfl.ai/flux_2/flux2_overview and https://huggingface.co/black-forest-labs/FLUX.2-klein-4B
- Wan2.2 model card/repository: https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B and https://github.com/Wan-Video/Wan2.2
- SAM 2 official licence/checkpoints: https://github.com/facebookresearch/sam2
- DWPose: https://github.com/IDEA-Research/DWPose
- Whisper: https://github.com/openai/whisper
- Qwen3-TTS: https://github.com/QwenLM/Qwen3-TTS
- VTracer: https://github.com/visioncortex/vtracer
- RVC: https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI

### 11.3 One-time model bootstrap — install all approved models, do not load all into VRAM

The requested experience should be one explicit, repeatable setup operation, not a series of ad-hoc notebooks. Implement a versioned model manifest and a single idempotent bootstrap command, for example:

- `craftos-ai preflight`: detect OS, Python/CUDA/driver, GPU model, total/free VRAM, disk space, network, architecture support and compatible package versions.
- `craftos-ai plan --profile free-first`: resolve the approved model manifest, estimate download/storage needs, show each model's licence, size, intended task and hardware fit, and identify models that cannot run on the selected GPU.
- `craftos-ai install --profile free-first`: install pinned runtimes, download every approved first-wave model to the durable model store, verify hashes/signatures where available, save model cards/licences/commit revisions, and write a machine-readable install report.
- `craftos-ai worker start`: start the GPU worker and register its capabilities with CraftOS.
- `craftos-ai verify`: run real smoke inference for every installed model, check output contracts, VRAM peaks, latency, cancellation, timeouts and cleanup; mark only passing models as available.

The setup must be resumable, idempotent, version-pinned and safe to rerun. A failed model download must not invalidate models already installed. A model with unaccepted terms, unresolved licence, inadequate disk/VRAM or a failed smoke test must be marked unavailable rather than silently skipped or advertised.

**Important:** download all approved weights during setup if disk/storage budget permits, but never load all models simultaneously into GPU VRAM. The worker should load one model (or compatible small group) on demand, unload/evict it after an idle window, and maintain a small hot-model cache only when VRAM allows. Wan and FLUX must not compete for the same limited VRAM at the same time by default.

### 11.4 Where the downloaded models should live

Use three layers, with different responsibilities:

1. **Canonical durable model archive — B2-compatible object storage.** Store immutable model artifacts by repository, revision and file hash, for example `models/<vendor>/<repo>/<revision>/<file>`. Store the model manifest, licence texts, model card snapshot, source URL, SHA-256, download timestamp, architecture, precision/quantization and validation report alongside each artifact. Do not store model binaries in Neon/Postgres, Git, or the application container filesystem.
2. **GPU worker local cache — persistent disk/NVMe when available.** Download/copy from the archive to `/var/lib/craftos/models` (Linux worker) or a configurable `CRAFTOS_MODEL_CACHE`. On Kaggle, the working disk is temporary; download from the canonical archive at session start and upload any new validated artifact before session termination. Do not assume notebook disk survives.
3. **Runtime memory — GPU VRAM/RAM.** Only the currently scheduled model is loaded. Model weights are evicted when necessary; user projects, prompts and generated assets are stored separately from model weights.

For local creator-owned workers, use a configurable local model directory such as `~/.cache/craftos/models`; never copy private creator projects to the model archive. The browser should not download multi-gigabyte model weights. It should call the authenticated CraftOS AI job API and receive progress/result references.

**Current caveat:** the production B2-compatible storage credentials are not configured/verified. Until B2 is connected, use the upstream Hugging Face repository as the download source and the worker's persistent disk as a temporary cache; this is not a durable CraftOS-owned archive. Set up B2 before claiming model weights are centrally saved.

### 11.5 GPU provider architecture and free-first rollout

Use one provider-neutral job protocol rather than binding the application to Kaggle, Colab, or a single GPU vendor:

`CraftOS API -> queue -> GPU worker adapter -> model runtime -> validated result -> CraftOS asset/project storage`

- The API authenticates the creator, checks feature flags and credit price, reserves creator credits and creates a job.
- The queue records job type, model ID/revision, input asset references, output contract, resource estimate, timeout, idempotency key and cancellation state.
- The worker pulls only authorized input assets, fetches the required model from the model archive/cache, executes inference and reports progress.
- The result validator checks dimensions, file type, frame count, safety/metadata policy, project patch schema and output-size limits.
- Settlement occurs only after validated success; failed, cancelled and timed-out jobs release/refund the hold. Provider spend is recorded independently of creator-credit revenue.
- Workers use outbound TLS connections or a private authenticated tunnel; do not expose a notebook port, unauthenticated inference endpoint, Hugging Face token or object-store credentials to the browser.
- Autoscale to zero when there are no jobs. Enforce concurrency, VRAM admission, per-model limits, per-user quotas, daily provider spend caps and emergency kill switch.

**Free-first phases:**
- Phase A — Kaggle free notebook: use for model downloads, compatibility tests, quantization experiments and measured smoke benchmarks. It is not the production job endpoint and may disappear when the notebook session ends.
- Phase B — developer/creator-owned local GPU worker: preferred zero-cloud-cost inference option if a suitable GPU is available. The owner supplies power, bandwidth and hardware; CraftOS provides the secure worker software. A small CPU-only local worker remains available for eligible lightweight tasks.
- Phase C — if a hosted endpoint is required, compare paid GPU providers only after a real workload benchmark. Select by VRAM, region/latency, disk persistence, scale-to-zero, hourly/second billing, cold-start time, egress, data retention, abuse policy and cancellation. Set a hard monthly ceiling before connecting. No provider has been selected or provisioned yet.

### 11.6 Creator billing and compute classes

The billing policy remains:
- Browser CPU inference: may be zero creator credits.
- Local CPU editing/AI: may be zero creator credits.
- Browser WebGPU/local GPU: do not assume zero-cost; decide after measured device power/thermal policy and abuse controls.
- Any remote GPU/hosted inference: creator credits required, including provider free-tier usage.
- A local GPU worker on the creator's own machine may be zero creator credits only when it is genuinely local, does not relay to hosted inference, and the user has opted in. Any third-party hosted fallback must trigger the remote credit gate.
- Provider compute expenditure and creator-credit prices are separate ledgers. No remote job may run if task price is missing, daily spend cap is zero, provider budget is exhausted, or credit reservation fails.

### 11.7 Main blockers before "install all and run"

1. Select and provision the first GPU execution path (Kaggle for test only; owned local worker for true zero-cloud-cost service; paid host only after budget approval).
2. Connect and test durable B2 model archive.
3. Implement the model manifest, licence acceptance/audit records, pinned downloader, SHA-256 verification and resumable bootstrap.
4. Build worker authentication, job queue, progress, cancellation, heartbeats, health, VRAM admission and scale-to-zero.
5. Integrate FLUX.2 Klein 4B adapter with reference-image editing and validated raster output; define a separate vector conversion path using VTracer.
6. Integrate SAM 2.1 and DWPose into actual timeline/selection/rig UI tools.
7. Integrate Wan2.2 TI2V-5B with explicit clip duration/resolution/frame limits and editable frame import; generated video is not automatically editable vector animation.
8. Integrate Whisper transcription and Qwen3-TTS voice generation into dialogue/timeline workflows; voice cloning and RVC require consent and rights validation.
9. Add one named UI control per actual capability, with a unique label/icon/tooltip, model readiness, local/remote indicator, estimated credit cost, progress, cancel and error state. Never expose a planned or unavailable model as an enabled button.
10. Run real GPU inference benchmarks and full financial acceptance: submit, poll, cancellation, retries, duplicate idempotency, failure, timeout, refunds, actual provider cost and spend-cap enforcement.

### 11.8 Explicit decisions still required from the project owner

- Whether the first free GPU path should be Kaggle notebooks for development only, or a creator-owned local GPU worker for real zero-cloud-cost inference. The recommended answer is **Kaggle for evaluation + local worker for free service**, with a hosted provider later if needed.
- Whether B2-compatible storage can be configured now for the canonical model archive.
- Whether the first-wave model list above is approved, with FLUX.2 Klein **4B only** (not 9B), Wan2.2 TI2V-5B, SAM2.1 Tiny/Small, DWPose, Whisper, Qwen3-TTS and VTracer.
- What monthly ceiling, if any, may be used when a free GPU is unavailable. Until explicitly set, the production policy is no paid GPU spend.

**Status:** architecture and selection proposal documented; model downloads, new adapters, GPU worker, B2 archive and provider provisioning remain unimplemented/unverified. The production AI flag remains off.
