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


## 11. Free-first model registry and Kaggle bootstrap — implementation status (2 January 2027)

A new implementation branch `craftos/ai-registry-kaggle-bootstrap` introduces the first runtime acquisition catalogue and Kaggle bootstrap notebook. These files are not yet merged or deployed.

- `ai/model-registry.json` is the runtime acquisition catalogue and is distinct from `training/model-registry.json`, which remains a training/research candidate list.
- `training/kaggle/craftos_gpu_bootstrap.ipynb` performs hardware/disk preflight, reads the registry, refuses unapproved or unpinned downloads, downloads explicitly approved Hugging Face snapshots, hashes files and writes an artifact manifest.
- The notebook supports optional B2-compatible S3 upload through Kaggle Secrets; no credentials are embedded.
- All eight catalogue entries default to `approvedForDownload=false`; immutable Hugging Face revisions are pinned for FLUX.2 Klein 4B, Wan 2.2 TI2V 5B and Qwen3-TTS from the current model APIs. SAM 2.1 and DWPose still need immutable revision pins, and Whisper/RVC/VTracer use source-specific installers not yet implemented. No weights are downloaded by this change. This is intentional until checkpoint and dependency licence evidence and hardware requirements are reviewed.
- Kaggle working disk is temporary. B2 is the intended durable archive, a future persistent worker's NVMe is the model cache, GPU VRAM holds only active models, and Neon stores metadata/job/billing records only.
- Kaggle Free is a temporary batch execution environment, not an always-on GPU service. It cannot by itself provide real-time remote job processing when a notebook session is stopped.
- VTracer is a CPU vectorization utility, not a GPU model. Whisper and RVC require explicit checkpoint selection; repository code alone does not identify a production-approved weight artifact. A DWPose ONNX checkpoint mirror has been identified; its upstream lineage and exact artifact hashes still need verification. Do not force GitHub-source/runtime-weight entries through the Hugging Face snapshot downloader.
- The current notebook is a bootstrap/preflight and gated downloader. Model-specific inference adapters, worker API/queue, CraftOS UI handlers, and real inference acceptance are still separate work and must not be claimed complete.

### Exact next engineering gates

1. Resolve the exact official checkpoint/repository and immutable revision for each selected model; verify model-card, checkpoint, code and dependency licences independently.
2. Add source-specific acquisition handlers (Hugging Face, Git release/source, package/runtime download) rather than assuming all models are Hugging Face repositories.
3. Run Kaggle preflight and selected model downloads only after approval; measure disk, VRAM and session feasibility before downloading large Wan/FLUX checkpoints.
4. Implement model-specific inference adapters and tests, then connect them to an authenticated, resumable job workflow.
5. Configure B2 through Kaggle Secrets and verify an upload/download round-trip. No B2 credentials are currently available to this implementation.
6. Keep all remote or GPU inference creator-credit-billable; do not enable production jobs until positive task prices, positive spend cap and end-to-end hold/settle/refund acceptance are complete.


## 12. Follow-up: Kaggle pull-worker protocol (2 January 2027)

PR #50 was merged after its rerun CI passed. Merge commit: `35aa09b3997a1380a7f92dc38977ac27dc659c76`. It adds the eight-entry gated runtime registry, Kaggle bootstrap notebook, registry validation and the initial storage/acquisition documentation. No model downloads or GPU inference were performed by that PR.

A separate implementation branch, `craftos/kaggle-pull-worker-protocol`, now contains:
- `server/kaggleWorker.js`: bearer-token authenticated claim, heartbeat, completion and failure routes.
- `db/migrations/013_kaggle_worker_leases.sql`: worker ID, lease expiry, heartbeat and bounded attempt columns.
- `server/aiProviderConfig.js`: `kaggle-batch` mode, configured only when a 32+ byte worker secret exists.
- `server/index.js`: mounts the worker API and disables the legacy push-provider loop in Kaggle batch mode.
- `tests/kaggle-worker.test.mjs`: authentication and safe empty-queue tests.
- `training/kaggle/craftos_worker_client.py`: first FLUX.2 Klein 4B text-to-image worker adapter; it loads an already-downloaded local snapshot, claims jobs, heartbeats during inference, and returns a native-raster Craft Motion layer/cel patch. `training/kaggle/README.md` documents setup and limits. The static notebook validator parses the worker client.
- `.env.example` and `ai/README.md`: exact configuration contract.

Protocol behaviour: claims use PostgreSQL `FOR UPDATE SKIP LOCKED`; each claim gets a 60–900 second lease; expired leases requeue up to three attempts and then fail/refund; heartbeat requires the current worker ID and unexpired lease; completion requires the existing editable project-patch validator and settles the creator-credit hold; failure refunds the hold. The protocol deliberately does not accept arbitrary model output or bypass credit reservation.

**Not yet complete or verified:** this is a pull-worker control plane plus one unverified model adapter, not a complete multi-model inference runtime. The bootstrap notebook does not yet automatically launch the worker client; the client is started separately after setup. Only the FLUX.2 Klein 4B illustration path is implemented. Reference editing/inpainting and the other seven model adapters plus task-to-model routing remain unimplemented. Migration 013 has not been applied to Neon; Render/Kaggle worker secrets are not configured; no Kaggle session, model weights, B2 upload round-trip or real inference has been run. The FLUX adapter is syntax-checked only, not hardware-accepted. Do not enable `kaggle-batch` in production until the PR CI passes, migration is applied, secrets are set and the worker/model acceptance tests pass.

The eight runtime model entries remain download-disabled. Licence/checkpoint review, source-specific installers, quantization and hardware benchmarks remain required. This update must not be interpreted as completion of the AI integration or Craft Motion professional-tool backlog.

The runtime registry has now been expanded with a consistent metadata shape for all eight candidates: checkpoint file selections, snapshot/disk/RAM/VRAM fields, dependencies, verified versus candidate quantization, input/output formats, SHA-256 evidence, installation/integration/acceptance status, and checkpoint-specific licence review status. Unknown sizes and unverified checksums remain null/empty rather than guessed. SAM 2.1 is now pinned to immutable revision `e07df6aa19f5c6545121551bf89957b7663ee715`, with the official Hiera Small checkpoint SHA-256 recorded. DWPose's ONNX pose-model file SHA-256 is recorded, but the detector-file hash and immutable repository revision remain unresolved.

The migration was also exercised on an isolated Neon branch cloned from production: `craftos-kaggle-worker-test` (`br-small-union-bh4c81hm`, project `fancy-pine-86417291`). Migration 013 applied successfully there; all five worker columns and the lease index were verified, and the claim/lease SQL statements executed successfully against the empty test queue. **Production Neon main was not modified.** Keep the test branch until the migration has been applied to production after PR review/merge.


## 13. Post-PR #51 production follow-through (2 January 2027, 15:02 WAT)

- PR #51 is merged to `main` as `5dee42da83e07760d47285c4d798bcbcfc8eface`.
- Its GitHub Actions run `53302842079` completed successfully. All 30 verification steps passed, including CraftFish Chromium browser integration, KittenTTS real CPU inference, RIFE/Kokoro/KittenTTS acceptance, Node tests, typecheck, build and browser smoke/acceptance checks.
- Production Neon main (`br-orange-scene-bhtm2i4g`, project `fancy-pine-86417291`) now has migration 013 applied. Verified columns: `worker_id`, `lease_expires_at`, `heartbeat_at`, `attempt_count` (default 0, non-null), and `max_attempts` (default 3, non-null). The attempt-bounds constraint and partial worker-lease index were created. The same migration had already passed on the isolated test branch.
- Render service `srv-dclcfi6k1f9s73buh4t0` auto-started deployment `dep-dcsg6smc6qcc73ba0ek0` for the merge commit. At the time of this record, Render still reports `build_in_progress`; do not mark the production code deployment live until a later status and `/healthz` check confirm it.
- Render currently exposes only the environment-variable names `AI_PROVIDER_MODE`, `DATABASE_URL`, `JWT_SECRET`, and `NODE_ENV`; `CRAFTOS_GPU_WORKER_TOKEN` is not configured. Keep AI disabled and do not switch `AI_PROVIDER_MODE` to `kaggle-batch` yet.
- No Kaggle worker secret/session or FLUX weights have been provisioned, and no live Kaggle inference has been performed. No B2 upload/download round-trip has been performed. Only the FLUX.2 Klein 4B illustration adapter exists; the other seven candidate models, reference editing/inpainting, model routing, and large-media object upload remain outstanding.
- The model registry remains intentionally download-gated. Model candidate metadata is not equivalent to approval, installed weights, a runnable adapter, or acceptance.
- The existing external launch gates in Sections 6–10 remain open. This merge and migration are progress, not full product completion.
