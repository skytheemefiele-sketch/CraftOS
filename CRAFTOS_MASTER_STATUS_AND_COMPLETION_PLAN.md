# CraftOS — Master Status, Verification & Completion Record

**As of:** 2 January 2027 (WAT)  
**Repository:** https://github.com/skytheemefiele-sketch/CraftOS  
**Purpose:** This is the single canonical operational status and completion document. It consolidates the current implementation inventory, verified evidence, known contradictions, billing policy, release blockers and the exact remaining work. Older plans, ledgers and milestone notes remain historical source material; when their dated status conflicts with this document, use this document for the latest platform-wide status and use the 95-criterion ledger only for Craft Motion criterion-level evidence.

## 1. Executive status

**CraftOS is not yet publicly launch-cleared or fully complete.** The Craft Motion editor has a substantial integrated implementation and its 95-criterion ledger records 94 verified criteria plus one provisional physical-device criterion (P0-15). That is not the same as full product acceptance: cloud operations, provider setup, wallet/payment flows, accessibility, physical devices, AI output breadth, CraftFish remote browser connection and final operational sign-off still have open gates.

### Current repository and CI baseline

- Mainline before the two latest CraftFish merges: `8a7b982a170b8e7c3eac66bb9fadf06d558afc94`.
- PR #45 (keyless CraftFish search fallback) merged as `de0719aa638a724ea9f092bb719cbe1deb226ec5`.
- PR #46 (Neon OAuth / Secure MCP Tunnel runbook and status refresh) merged as `66375d89823313aa7413de910885189c44734d70`.
- PR #45 CI run [53288457237](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53288457237) passed all jobs, including CraftFish tests/lint, real Chromium, KittenTTS ONNX CPU inference, Node tests, typecheck, build and browser acceptance.
- PR #46 CI run [53288128364](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53288128364) passed the same full suite.
- Mainline post-merge CI run [53289987928](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53289987928) passed, including CraftFish tests/lint, real Chromium, KittenTTS ONNX CPU inference, Node tests, typecheck, build and browser acceptance.
- CraftOS Render service `craftos-mrdk-mrdk` is on the Free plan, Frankfurt, configured to auto-deploy from `main`. Deployment `dep-dcsdqag9v81s73978b60` for commit `66375d89823313aa7413de910885189c44734d70` is live; a fresh `/healthz` fetch returned `{"status":"ok","database":"connected"}`.
- Live Neon read-only inspection confirmed migration 012 / `ai_job_credit_holds` exists. The Admin config had `ai_jobs_enabled=true`, daily GPU spend cap `0`, and AI task credit prices `{}`. The deployed Pollinations capability endpoint consequently reported `enabled=true` and `creditsRequired=false`, which violated the user's billing policy. I immediately set `ai_jobs_enabled=false` in Neon and re-fetched the endpoint; it now reports `enabled=false` with the administrator-disabled message. The setting remains off. The old deployed code remains until the billing PR passes and deploys; keep the flag off.
- Public CraftFish remains a separate Render Free service on `craftfish-self-hosted-browser`; PR #44 is merged as `6a3000bece57f7231eeddb8ba42e9889d1422b78`, and its Render deployment `dep-dcsdslrncjis73cmnhgg` is now live. A direct GET to `/mcp` returned 406, which is expected without Streamable HTTP initialization; a real MCP initialize and `web_search` tool call have not yet been verified.

## 2. Billing and execution policy — authoritative

The billing distinction is based on **where inference executes**, not whether the provider charges CraftOS.

1. **Every remote AI inference task is creator-credit-billable.** This includes hosted no-key/zero-invoice services such as Pollinations and endpoints configured in `free` mode. A free provider invoice does not make remote AI inference free to the creator. The service may use GPU compute, and CraftOS cannot prove that a third-party endpoint is CPU-only.
2. Every remote AI job must require migration 012 (`ai_job_credit_holds`), a positive Admin credit price for that task, sufficient user credits, a transactional hold, settlement on success, refund on failure/cancellation/timeout, and a positive daily GPU spend cap. Do not expose a remote AI task as zero-credit merely because the provider needs no API key.
3. **Zero-credit AI is allowed only when inference is verified to run entirely on the user's own browser CPU**, with no remote request and no server/GPU fallback. The capability must report/know its execution route. If CPU inference is unavailable and it falls back remotely, reclassify it as billable before starting.
4. Ordinary drawing, playback, deterministic geometry, local file operations, browser editing and other non-AI work remain free.
5. Browser-local CPU tools currently include MediaPipe pose/person segmentation/object cutout with explicit CPU delegates, RIFE frame interpolation forced to WASM only, Kokoro TTS on WASM, and the optional KittenTTS CPU ONNX bridge. A review found RIFE had previously preferred WebGPU; this PR removes that GPU path and adds a regression test proving it cannot activate. Never infer CPU-only merely from the model name.
6. The `freeInference`/provider-cost concept is not the same as `creditsRequired`. UI and API responses must show both concepts unambiguously.

**Implementation in progress on this branch:** `server/aiProviderConfig.js` now distinguishes provider invoice status (`isFree`) from creator billing (`billingRequired` and `computeClass`). `server/index.js` requires credit migration, positive task pricing, daily cap and transactional holds for all remote AI modes, including Pollinations; AI submission requires a verified account. A regression test covers Pollinations, no-key remote and metered providers. This change is not complete until CI passes and the PR is merged/deployed. Do not enable AI jobs in production until the database migration, task prices, cap and provider contract are checked.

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
| CraftFish public research | Free Render service exposes read-only `web_search`, `web_fetch`, `web_research`; fetch allowlist/SSRF controls and rate limits are tested. | Public search fallback PR #45 merged on main but must be ported to the public deployment branch and live search verified. Free Render is ephemeral and may sleep. |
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
- **AI/GPU:** migration 012 is confirmed applied. Set positive task prices and a positive daily cap; configure/validate provider endpoint; run submit/poll/success/failure/cancel/timeout/invalid-patch/refund tests. The live AI flag has been switched off as a protective measure and must remain off until the billing PR is merged/deployed and these values/tests are complete.
- **Earnings:** keep claims/rewards paused until YouTube/Monetag approval, active-watch verification, fraud controls and payout policy are tested. Never issue simulated rewards.
- **Legal/operations:** publish approved Terms, Privacy, Refund and promotion-expiry notices; establish support, moderation, abuse and incident procedures.
- **Admin:** test authenticated role assignment, provider config, wallet operations, review queues, audit logs and operational recovery in staging.
- **Cloud/local projects:** verify local offline editing, sync queues, conflicts, Keep Local/Keep Cloud, asset round-trip, restore and data integrity with configured services.
- **Release engineering:** verify backups, restore drills, migration rollback strategy, monitoring/alerts, rate limits, provider outage behavior and production ownership.

## 7. Product and AI work still to build or integrate

Priority is to complete the usable product path, not train models prematurely.

### P0 — finish the existing integrations
- Verify the newly merged keyless CraftFish public search fallback deployment; then run an MCP initialize and live `web_search`, `web_fetch` success and allowlist-rejection tests.
- Complete CraftFish private connection: user-created Secure MCP Tunnel, OAuth login/consent, discovery, token exchange/refresh and one real authenticated browser call. Keep private browser state local and private.
- Verify mainline after PR #45/#46 merges and confirm Render auto-deploy health.
- Enforce Section 2 billing policy in code, tests, UI/capabilities response and admin setup. No zero-credit remote GPU fallback.
- Reconcile ledger header and old CraftFish connector guide; make this document the single current operational status link.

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
- [ ] Billing-policy branch CI passes; tests prove remote no-key/Pollinations/metered jobs all reserve credits, and local browser CPU inference remains zero-credit without remote fallback.
- [ ] Billing-policy PR is merged; deployment is live; AI jobs remain disabled until migration 012, prices, cap and provider tests pass.
- [ ] Render main deployment includes the merged commits and `/healthz` returns healthy/database connected.
- [ ] CraftFish public search fallback deployment completes; MCP initialize, live search, fetch success and unlisted-host rejection are verified.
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
