# CraftOS — Live Build Status

> Canonical operational status and completion queue: [CRAFTOS_MASTER_STATUS_AND_COMPLETION_PLAN.md](CRAFTOS_MASTER_STATUS_AND_COMPLETION_PLAN.md). This document retains dated deployment evidence; consult the canonical record for the current consolidated view.


## Verified platform checkpoint — 2 January 2027

This addendum supersedes the 25 December release-checkpoint date above for platform/integration status. The 95-criterion Craft Motion ledger remains a separate, criterion-level acceptance record; this addendum does not silently change its counts.

- **Main:** `66375d89823313aa7413de910885189c44734d70` (PRs #45 and #46 merged on top of PR #41/#42 Neon OAuth; includes PR #39 recovery hardening).
- **Main CI:** [run 53289987928](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53289987928) was queued/in progress immediately after PR #45/#46 merged; final conclusion must be checked. Earlier [run 53287194602](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/53287194602) passed on the PR #41/#42 mainline, including real Patchright/Chromium navigation, select, fill, click and snapshot integration. It includes CraftFish Python tests and Ruff, KittenTTS local bridge tests and real ONNX CPU inference, Node tests, notebook validation, TypeScript typecheck, production build, Studio/workspace/hub browser acceptance, RIFE inference acceptance, Kokoro inference acceptance, KittenTTS browser inference/audio import, and production offline-shell acceptance.
- **CraftOS Render:** the Free Frankfurt service `craftos-mrdk-mrdk` is configured to auto-deploy from `main`. The last confirmed live deployment was `dep-dcsddrnhf2fs73buh4t0` for commit `8a7b982a170b8e7c3eac66bb9fadf06d558afc94`, with `/healthz` returning `{"status":"ok","database":"connected"}`. Deployments for merged commits `de0719aa638a724ea9f092bb719cbe1deb226ec5` and `66375d89823313aa7413de910885189c44734d70` were queued/building at the time of this update; verify the latest deployment and health before claiming the new commits are live.
- **AI generation:** Pollinations Classic remains the free hosted illustration path. It is not a custom-trained model and does not establish reference-image editing/inpainting support. No CraftOS foundation model or LoRA has been trained; training remains deferred until an evaluation proves it is needed and the dataset is rights-cleared.
- **Local visual tools:** MediaPipe pose/person segmentation and object cutout run browser-side; RIFE frame interpolation is browser-local. These are distinct from full video generation.
- **Voice:** Kokoro is the browser-local TTS engine. KittenTTS 2 Mini is an optional user-run local CPU bridge with 118 preset voices/16 languages; CI now verifies real ONNX CPU synthesis. Neither is voice cloning. Qwen3-TTS and RVC remain unintegrated candidates; voice likeness checkpoints require explicit rights and consent.
- **CraftFish:** the public Render Free prototype remains read-only public research. A live allowlisted `web_fetch` request to GitHub succeeded and an unlisted host was rejected. A public `web_search` request timed out at the DuckDuckGo backend; PR #45 added a keyless Bing/Google/Brave fallback and is merged with full CI passing; PR #44 remains the separate deployment-branch port for the public Render service. Private browser automation is local-only; no authenticated browser tools are exposed by the existing ChatGPT connector.
- **CraftFish OAuth:** Neon Managed Better Auth is provisioned; the CraftOS Render origin is trusted; the Ed25519 JWKS endpoint is reachable. PRs #41 and #42 are merged. The Neon OAuth 2.1 server is enabled with the deployed login/consent pages and loopback resource `http://127.0.0.1:8000/mcp`. Authorization-server discovery is verified: CIMD is supported, `offline_access` and refresh-token grants are advertised, PKCE S256 is supported, and tokens are signed with EdDSA. No authorization-code/token exchange or private ChatGPT browser connection has yet been exercised.
- **Open work:** PRs #36, #39, #41, #42, #45 and #46 are merged with full CI passing on their respective PR runs. PR #6 was closed as superseded; its offline studio draw/save/reload acceptance is covered by `e2e/offline-shell-acceptance.mjs` in main. PR #9 remains closed unmerged and must not be counted as merged. Remaining CraftFish acceptance: headed login/2FA handoff, a real third-party account session, first-user enrollment, a user-created Secure MCP Tunnel and a successful authenticated ChatGPT browser tool call. PR #46 adds the current Secure MCP Tunnel runbook; PR #44 ports the search fallback to the separate public-service branch.

### Release truth

CraftOS is not complete or publicly launch-cleared. The core editor and several AI/voice/visual tools are implemented and CI-verified, but reference-based AI image editing/inpainting, multi-frame and hybrid AI project output beyond the current single-frame native-raster illustration patch, full video generation, robust authenticated remote CraftFish browser automation, and final device/security acceptance remain open. Report each capability as implemented, integrated, tested, deployed, or candidate separately.

## Current release checkpoint — 25 December 2026

The studio ledger records 94 verified and one provisionally accepted physical-device criterion (P0-15); zero partial or unimplemented. CI [51694542181](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51694542181) passed on code head 67cf1431c10c0f3639b7d109508620e8bb52f4c2. The wider platform is not yet cleared for public launch. See [RELEASE_READINESS.md](RELEASE_READINESS.md) for current evidence and blockers. The dated implementation notes below are historical and may describe superseded limitations.


Updated: 2026-12-23

## Repository and infrastructure
- GitHub: https://github.com/skytheemefiele-sketch/CraftOS (main)
- Neon: dedicated `craftos-production` project, PostgreSQL 17, database `craftos`, Frankfurt region.
- Neon schema: migrations 001–007 applied; six published curriculum records seeded.
- Render: Free Frankfurt Node service `craftos-mrdk-mrdk` provisioned from the updated Blueprint. The original `craftos-mrdk` service also exists from the first sync; keep the newer service as the intended deployment and avoid modifying unrelated services.
- Intended app URL: https://craftos-mrdk-mrdk.onrender.com
- Render environment keys on intended service: DATABASE_URL, JWT_SECRET, NODE_ENV. DATABASE_URL is stored as a secret; do not expose it.
- Current deployment and GitHub CI must be checked before claiming live/healthy.

## 2026-12-23 master-build branch update (not yet merged)
- Added a Create-hub **Blank canvas** entry that opens the existing `preset=blank` scene initialization path. The stage hides the starter character and initializes an empty drawing list/layer; the legacy rig object remains in the document model, so this is not yet a full artwork-first document implementation.
- Added viewport pan handling with a view-only canvas translation and inverse pointer-coordinate mapping. Added pointer-cancel cleanup and clearer View/Select hints. The Select pointer-move path no longer falls through to moving the preset IK rig when empty space is dragged; custom bone endpoint editing remains available.
- Changes are on `craftos/build-2026-12-23` and tracked in [PR #2](https://github.com/skytheemefiele-sketch/CraftOS/pull/2). They are not merged or deployed. CI for the current PR head has not been observed in this run; browser and device gesture checks have not been performed.

## Implemented
- React + TypeScript PWA shell, responsive hub navigation, Home/Create/Learn/Earn/Wallet surfaces, and standalone Motion route.
- Craft Motion: versioned scene/rig model, analytical two-bone IK, draggable pose target, editable upper/forearm lengths and persisted bend-direction control, freehand drawing, drawing persistence in IndexedDB, multiple named local scenes with project listing/switching, scene JSON export, local audio-track import/playback with 8 MB guard, 3-second 24 FPS MP4 export through Mediabunny/WebCodecs with AAC soundtrack when supported, plus WebM preview fallback with audio capture through MediaRecorder, timeline frame seek, keyframe insertion/selection/deletion, persisted root-pivot, IK arm-target, and six FK limb-angle animation channels, draggable character root pivot, linear/ease-in/ease-out/ease-in-out interpolation, adjustable onion-skin pose previews (1–4 frame range and opacity), mobile camera/photo paper-reference import with local JPEG downscaling, non-destructive grayscale/contrast cleanup preview and local threshold-based scan vectorization into editable strokes, persisted rig glow effect, and IndexedDB persistence, editable full-body blockout with independent FK chains for the secondary arm and both legs, with editable joint angles and bone lengths.
- Express API: health/config, email/password registration/login, IP-based auth throttling, bcrypt password hashing, JWT auth, database-backed revocable sessions, logout, account profile, project create/list/read/update/archive, wallet balances and transaction history, published lesson content, configurable credit packs, Paystack/Flutterwave checkout initialization, provider signature + transaction verification, idempotent double-entry credit settlement, role-gated admin overview/config/pack management and editable credit/storage/project policy values.
- Hub account panel for sign-in and registration; authenticated wallet balances and ledger history read from the account ledger; six complete interactive Learn lessons with exercises/checklists and saved per-account completion progress; three working rig presets (hero, chibi, tall); wallet credit pack purchase UI.
- Neon tables for users/sessions/projects/assets/credit ledger and double-entry journal/payments/earning claims/lessons/admin configuration/audit log/credit packs; migrations 004–007 applied; lesson completion progress is stored per account. Daily free-credit grants are idempotent and expire daily; amount is configurable and defaults to zero. B2 presigned upload/download, ownership, quota and cleanup lifecycle are implemented.
- Storage quota defaults (50 MB) and active project limit (5) are configurable.
- Credit journal deferred balance trigger hardened for insert/update/delete.
- CI workflow for TypeScript typecheck and Vite production build.

- Craft Motion custom Bone authoring supports drag-to-create from the stage, snapping a new bone start to a nearby existing endpoint to form a child, custom bone overlays, hierarchy selection/deletion, editable names/rotation/length, parent reassignment with descendant filtering to prevent cycles, and parent-to-child pose propagation. An initial artwork-binding toggle applies automatic nearest-four-bone weights to vector drawing strokes and deforms those strokes with the custom skeleton. The binding state is stored in the versioned scene document and included in local/cloud saves and exports. This is still an early rigging slice: no manual weight painting/inspection, mesh editor, raster/image binding, corrective shapes or robust volume preservation; no on-stage bone selection/dragging, constraints, mirror tools, or keyframed custom-bone channels.
- New artwork-first animation model primitives added in `src/animationDocument.ts`: arbitrary bone records and hierarchy operations, cycle-safe reparenting, bind-position data, influence normalization/nearest-bone initialization, per-layer cels and exposure holds. This is an internal foundation only: it is not yet connected to the studio UI, existing project persistence, or an end-to-end drawing-to-rigging workflow; do not count custom rigging as delivered.

## In progress / partial
- Render production build (including `node --check server/index.js`, TypeScript build and Vite bundle) is live with the local/cloud project, audio, wallet, curriculum, combined project/asset storage quota and auth-throttling changes. `/healthz` reports `status: ok` and `database: connected`; `/learn` returns all six published Neon lessons. Final consolidated device/acceptance testing remains deferred.
- Cloud project browser/list/load/create/update/archive and revision-aware updates are wired; revision conflicts are surfaced rather than overwritten. Scene JSON, drawings, reference images and imported audio can sync inside the project document, with a 12 MB request ceiling. A separate private B2 asset library now supports presigned uploads/downloads, ownership checks, object-size verification, per-user quota enforcement and cleanup of expired pending uploads. Conflict comparison/merge UI and automatic local-to-cloud reconciliation remain.
- Craft Motion is a functional foundation, not a full animation suite. Deeper parent-child pivot editing, mesh deformation/skin weights, swap layers, advanced visual effects and multi-channel transform-curve editing remain. Scan vectorization is currently a local threshold-based line-segment conversion, not a full contour/Bezier vectorizer. Drawing undo/redo, adjustable ink colour/width, PNG frame export, local/cloud project archive controls are implemented. MP4 and WebM export are available as browser-dependent paths; final device codec/performance verification remains part of consolidated acceptance testing.
- Auth still needs password reset, Google OAuth, email verification, account recovery, distributed rate limiting and production security review. Basic IP-based throttling is already in place for login/registration; payment and asset creation also have per-account rate limits.
- Admin role is assigned only to an account matching optional Render secret ADMIN_EMAIL at registration; no admin account has been bootstrapped yet.

## Deferred external integrations (explicit blockers)
- Paystack/Flutterwave: checkout initialization, signed webhook verification, provider-side transaction verification and idempotent credit settlement are implemented. Provider secrets, published credit pack prices and live end-to-end provider tests remain configuration tasks.
- YouTube/Monetag: provider credentials, watch/claim verification and anti-fraud controls.
- Backblaze B2: signed upload/download lifecycle, ownership checks, size verification, quota accounting and orphan cleanup are implemented; application keys, bucket and region remain configuration tasks.
- SendGrid: API key and verified sender/domain.
- GPU: provider selection and endpoint credentials; AI job lifecycle, spend cap and refunds.
- Payments remain unavailable until provider secrets and at least one published credit pack are configured. B2 storage remains unavailable until bucket credentials and CORS settings are configured. Earn and AI remain disabled by default. No placeholder credentials or simulated payouts are used.

## Consolidated acceptance testing
Per BUILD_POLICY.md, defer user/device acceptance until the integrated feature set is complete. Engineering CI and infrastructure checks may run during development but do not count as final acceptance.


## Product quality audit (2026-12-23)
- Added [CRAFT_MOTION_BIG_THREE_AUDIT.md](./CRAFT_MOTION_BIG_THREE_AUDIT.md), comparing official Moho, Toon Boom Harmony Premium and Adobe Animate documentation with the current Craft Motion source.
- Audit confirmed P0 defects: new scenes default to Hero rather than blank; Select falls through to preset root/IK movement when no custom-bone endpoint is hit; View has no pan transform and also falls through to rig movement; inspector is permanently rig-focused instead of tool/selection-contextual.
- The audit records missing drawing/editing tools, exposure-sheet workflow, brush properties, deformation tools and acceptance tests. This is a documented backlog; those features are not claimed as fixed by the audit commit.


## Expanded research synthesis (2026-12-23)

- Added [CRAFT_MOTION_RESEARCH_BACKLOG.md](./CRAFT_MOTION_RESEARCH_BACKLOG.md), consolidating both uploaded nine-page research reports into a detailed engineering reference.
- The new document captures Moho, Harmony Premium and Animate tool/workflow families; the Craft Motion project, drawing, selection, inspector, layer, rigging, binding, mesh, timeline, audio, camera, effects, import/export and collaboration findings; adopt/adapt/defer/avoid decisions; and acceptance/test requirements.
- This is a documentation/backlog update only. It does not mark any newly listed capability as implemented, runtime-verified or device-accepted.
- Continue to follow [BUILD_POLICY.md](./BUILD_POLICY.md): finish the integrated engineering scope before the single consolidated user/device acceptance cycle.


## Authorised master-build progress (2026-12-23)

The authorised 16-stage build has started on branch `craftos/build-2026-12-23` (PR #2). These are implementation changes, not a completion claim:

- Select pointer movement no longer falls through to moving the preset root/IK target when a custom-bone handle is not being dragged. Custom-bone endpoint dragging remains available.
- View now has viewport-only drag panning. Rendering applies a view translation and pointer input is mapped back through the inverse translation so the document coordinates are not changed by navigation.
- Create now offers Blank canvas first. The `preset=blank` path opens an empty visible stage, and the scene stores a `showCharacter` flag so existing Hero/Chibi/Tall scenes retain their visible character. This is an incremental blank-stage workflow; the legacy scene model still carries a hidden starter rig internally.
- Drawing layers now have Normal, Multiply, Screen, Add and Overlay blend-mode choices, applied while rendering their strokes.

### Verification state for this branch
- The branch has not been merged or deployed.
- Main-branch CI was green before this branch. GitHub Actions run #324 is now in progress for the current PR head; the verify job has started, but the typecheck/build steps have not yet completed.
- No browser interaction, local/cloud save round-trip, export, or device acceptance has been performed for these changes.
- The original uploaded research DOCX files were not retrievable through the Project Files lookup in this run. Their contents remain an outstanding source-review item; do not treat the repository summaries as a substitute.
- The build's remaining milestones are still open. The gated final acceptance stage has not started.


### Follow-on implementation — 23 Dec 2026
- Blank documents now enter the drawing tool immediately, and the blank-stage render path draws both saved and in-progress strokes while the starter character remains hidden.
- Added a vector stroke eraser tool. It removes any complete stroke touched by the eraser path and records the removal in the drawing undo history; it does not yet split a stroke into retained fragments.
- The green CI run #327 (typecheck and production build) validated head `5c8323d7e7ea4617d8029096e499c27cdef6d0b4`. Later blank-render and eraser commits are newer than that validated head and still require their own CI run. Do not treat run #327 as validation of the latest code.


### Verification update — CI run #334
- GitHub Actions run #334 passed on commit `5bdeb4cde87bac5dacc57c0ac2c38c176ab56fe1`: `node --check server/index.js`, `npm test` (3 tests), `npm run typecheck`, and `npm run build` all succeeded.
- Layer locking is now represented in the scene model and layer inspector. Locked layers are protected from drawing and erasing; new layers start unlocked.
- This CI result validates the source at commit `5bdeb4cde87bac5dacc57c0ac2c38c176ab56fe1`. It does not validate later commits if the branch advances, and it is not browser/device acceptance.
- PR #2 remains unmerged and the production service remains unchanged.


### Core architecture hardening — 23 Dec 2026
- Added a defensive shape-validation pass to the artwork-first AnimationDocument validator. Malformed nested objects/collections (including null layers/bones/poses, malformed mesh vertices, and invalid influence entries) now produce path-specific validation errors before semantic checks, rather than allowing validation to throw while traversing untrusted imported/persisted JSON.
- Added Node regression coverage for malformed nested layer, bone, pose, mesh vertex and influence payloads in tests/scene-document.test.mjs.
- Changes are on craftos/build-2026-12-23, PR #2. Latest head: cb5f9a7c5e723e047954cb345c45882407d17ad6. GitHub Actions runs #338–#340 have been queued/started for the sequential commits; none is yet recorded as passed for the latest head. Previous head 66919e8d76aeba3496614b98785fc52fa839b8b6 passed run #337.
- This is a core architecture reliability improvement, not completion of milestone 2. The v2 model is still not integrated as the live persisted editor document. No browser/device acceptance, merge or production deployment has occurred.


### Artwork-first document storage foundation — 23 Dec 2026
- Tightened the v2 document boundary: required nested collections (cels, strokes, meshes, points, exposures, pose arrays and mesh triangle arrays) are checked before semantic validation; stroke geometry/tool/colour/width and bone pivots are validated.
- Added regression cases for missing persisted collections, malformed stroke geometry and missing/invalid pivot/loop data.
- Added a separate IndexedDB `animation-documents` object store (database version 2) with validated save/load, list and delete operations for artwork-first AnimationDocument records. Existing `scene-chunks` records are preserved; this is a parallel storage foundation, not yet a live editor migration or dual-read conversion.
- Commits: `fde74f0` (document contract), `56a1902` (regression tests), `2e52a4d` (IndexedDB document storage).
- Latest code head: `2e52a4d79b1297a2da2adc8949d0dd031e265d28`. No GitHub Actions run has yet been returned for the latest commits; do not claim this head passed tests/typecheck/build. Run #341 passed on earlier head `229f5dfc35b1c3b4b30a5cdecd31370e7bbc826e`.
- Milestone 2 remains in progress: the new storage path is not yet wired into the studio's active document lifecycle. No browser/device acceptance, merge or production deployment has occurred.


### Milestones 1–5 implementation pass — 23 Dec 2026
- **M1 — Engineering review:** source review and execution plan are documented above and in `CRAFTOS_ENGINEERING_REVIEW.md`.
- **M2 — Core architecture:** the live studio now dual-persists the legacy renderer document and validated artwork-first v2 document to separate IndexedDB stores. On open it prefers the legacy record and can restore v2-only records through an explicit adapter; multi-cel documents are rejected by that adapter rather than flattened. Drawing operations and viewport transforms are extracted into tested shared modules. Undo/redo snapshots now retain the complete SceneStroke contract, including layer and fill metadata. The v1 renderer remains the compatibility runtime until the exposure-sheet milestone replaces it; this is a deliberate staged migration, not a claim that multi-cel v2 editing is already available.
- **M3 — Documents/projects:** blank creation, Hero/Chibi/Tall presets, local open/duplicate/rename/delete, clear-scene, and editable canvas width/height settings are wired into the studio. Duplicate/delete operations now keep the v1 and v2 local stores aligned. Canvas dimensions persist through local and cloud SceneChunk save/open.
- **M4 — Canvas/navigation:** pointer coordinates use a shared inverse viewport transform; wheel zoom anchors under the cursor; pinch zoom anchors around the gesture centre; hand-tool and Space-drag pan are viewport-only. The canvas retains `touch-action:none` for pointer gesture ownership.
- **M5 — Drawing toolkit:** brush/pencil/sketch, line/rectangle/ellipse, vector closed-shape fill, whole-stroke eraser, colour/size/smoothing controls, Ink/Marker/Fine presets and pressure-sensitive width with a stable mouse fallback are implemented. Fill applies to closed vector paths on the active unlocked layer; raster flood-fill and partial-stroke erasing are not claimed.
- **Automated coverage:** added regression tests for v2 conversion/guarding, document dimensions, shape closure, fill hit-testing, smoothing/pressure, viewport inverse mapping and pointer-anchored zoom. CI #360 passed (test, typecheck and production build) on `2be052f9e3d4adcaf5c67370a61e7eed40105722`; CI #361 passed on `405afc7f1beeba8900a33b2c9e96a0f172cdf58f`; CI #362 passed on `83f5a6a007220d027ff9c7fd89c8876613fcd880`. The latest branch head after fill-colour validation is `901e2b93de4c5a535b850d4924b668e3b0574ca9`; it still requires a fresh CI run before its own changes can be called verified.
- **Acceptance boundary:** M1–M5 are implementation-complete at source level. Browser interaction, stylus hardware, mobile-device acceptance and local/cloud round-trip acceptance have not been performed. M6–M15 remain open. M16 remains gated until M1–M15 are complete and the 30-minute post-build interval has elapsed. PR #2 remains unmerged and no production deployment has occurred.


### Verification correction — milestones 1–5 — 23 Dec 2026
- The fill-colour validator and regression test landed in `901e2b93de4c5a535b850d4924b668e3b0574ca9`; CI #363 passed all steps (server syntax, `npm test`, typecheck, production build).
- The final viewport-dimension UI change and preceding engineering/build-status documentation are included in `f16cd2a743384ef00cc7f48ed652d56e2a57c01c`; CI #365 passed server syntax, tests, typecheck and production build.
- M1–M5 implementation is now source- and CI-verified. Browser/device/stylus acceptance remains outstanding and is not implied by CI. M6–M15 remain open; M16 remains gated.


## Milestones 6–10 implementation pass — 23 Dec 2026

Work has started on the next five milestones. This is a staged implementation update, not a claim that all five milestones are complete:

- **M6 — Selection/vector editing:** added vector stroke hit-testing, multi-selection by Shift-click, and drag translation of selected strokes in the live studio. Added reusable translation, rotation, scaling, point-to-segment distance, and lasso-intersection primitives with regression tests. Lasso is currently a tested model primitive, not yet a dedicated canvas gesture; point/Bezier handle editing and cutting/splitting remain outstanding.
- **M7 — Layers/assets:** added live layer duplication and stack reordering controls; the v2 layer model now has tested reparenting with cycle protection and deep duplication of cels, meshes and strokes. Group hierarchy and reusable asset/library workflows are not yet integrated into the live studio.
- **M8 — Rigging/bones:** the existing live studio already supports custom bone creation, endpoint editing, hierarchy selection/reparenting, deletion and pose key channels. The v2 document layer now adds tested pose-key insertion/update helpers. Full multi-chain IK, constraints, bone mirroring, reusable rig library and dedicated setup/pose mode separation remain outstanding.
- **M9 — Binding/deformation:** the v2 model now has tested per-vertex influence painting (add/subtract), normalization, influence caps and bone-pair mirroring helpers. Existing weighted skinning primitives remain available. Interactive weight-paint canvas, mesh topology editing/refinement and deformation acceptance remain outstanding.
- **M10 — Timeline/exposure sheet:** the v2 model now has tested independent blank/duplicate cel creation, exposure insertion/removal, held exposure lookup and frame-specific bone pose-key updates. The current studio timeline is still on the compatibility v1 runtime; v2 multi-cel editing/playback has not yet been connected to the canvas, so M10 remains open.

Regression tests were added for vector hit testing/transforms/lasso, layer reparent/reorder/deep duplication, cel exposure operations, influence painting, and pose-key updates. GitHub Actions run #369 is queued for code head `d002c04d0567b4cbdb715c2da2c77db21ead3f4c`; no pass is claimed until its result is observed. PR #2 remains unmerged and no production deployment or browser/device acceptance has occurred.


### M6–M10 continuation — 23 Dec 2026

Subsequent work integrated a dedicated lasso, node insertion and editing, Bézier handles and curved rendering, vector cutting, group controls, cel creation/duplication/hold/removal and frame-based canvas rendering, mesh weight painting and deformation, and a FABRIK chain solver. These are partial implementations, not full milestone acceptance. The latest verified CI run on commit `6a2e996ec1ddcd7cc1bd2fb71a1bbc883c721c80` passed server syntax, tests, typecheck and production build (run #51294560177). Browser/device acceptance has not been performed.

Remaining work includes end-to-end validation of vector edits and selection, complete reusable artwork/rig libraries, explicit rig setup/pose modes and constraints/mirroring, mesh topology refinement and deformation acceptance, and full timeline track/frame operations and playback acceptance. M6–M10 remain open until their requirements are met; M16 remains gated. No production deployment or merge has been performed.

### Continued implementation — 23 Dec 2026 (not acceptance)

- Added atomic local scene/document writes and manual save/reopen of the complete document.
- Added audio element playback, clock-based timeline playback, waveform decoding, audio offset and sync markers, with scene persistence.
- Added keyed camera preview, safe-zone guides and raster-layer parallax; image artwork import and transform controls retain source data in the layer model.
- Added camera-framed export at document dimensions, editor-overlay suppression, optional transparent PNG, bounded PNG sequence ZIP output and archive regression tests.
- Added ripple operations across exposure, pose, camera and sync tracks, and explicit cloud conflict copy recovery.
- **Not complete:** full M6–M15 acceptance remains open. In particular, comprehensive vector/rig/mesh editing, graph and retiming workflows, raster deformation, full effect/export fidelity, recovery and mobile/accessibility/performance hardening still require work and verification. Browser/device acceptance has not been performed. The latest code has not been verified by a consolidated CI run. M16 and its 30-minute interval remain gated. No merge or deployment.

### Timeline continuation — 23 Dec 2026
- Added a sampled pose-channel curve preview, per-channel outgoing easing controls and pose-key retiming to an unoccupied frame. Root and IK target axes share easing; bone angles have individual easing. This is not yet a full tangent-handle graph editor.
- Preserved channel easing in v2 scene conversion and restore; added a regression test. Duration changes now bound exposure holds and remove out-of-range pose, camera and audio markers.
- These changes are not yet CI-verified. M6–M15 remain open; full graph editing, rig/mesh workflows, export fidelity and mobile hardening still need completion. M16 remains gated; no merge or deployment.

### Pass 1 — M6–M10 continuation
- Added separate custom-bone pose dragging: in Pose mode, dragging a rendered joint rotates the selected bone around its posed start, respecting configured angular limits. Setup remains for joint editing and bone creation.
- Mirroring now clones the selected bone's descendant branch, reflects bind geometry and pivot, reverses angular offsets and limits, and remaps internal parent IDs. The mirrored branch is independent of the original external parent.
- Added a regression test for mirrored hierarchy, geometry, limits and library instantiation.
- These changes do not close M6–M10. Remaining work includes comprehensive vector/rig/mesh editing, reliable pose keying and deformation, full timeline track/frame operations, and integrated acceptance. CI for the latest head has not yet been confirmed. M16 remains gated; no merge or deployment.

### Pass 1 continuation — M6–M10
- Custom rig pose dragging is distinct from setup; mirrored branches retain hierarchy, limits and pivots.
- Persist and validate custom bone angular constraints through the v2 document adapter.
- Interpolate pose channels with per-channel easing, stepped holds and joint limits.
- Mesh deformation now interpolates displacement barycentrically within triangles and preserves the bind pose outside the mesh as well.
- Added regression tests for mirrored branches, mesh deformation, constraint persistence and pose sampling. These tests have been authored, not independently confirmed passing on the latest head.
- M6–M10 remain open pending full integration and acceptance. In particular, complete end-to-end vector editing, asset/layer group workflows, rigging, mesh editing and exposure-sheet interactions still need confirmation against issue #1. No merge or deployment.


### Vector geometry continuation — 23 Dec 2026
- Corrected the Bézier path-direction regression expectation: reversing a path changes each node's incoming/outgoing handle role while preserving absolute handle positions. CI #526 passed.
- Added ten additional tested geometry operations in `src/drawing.ts`: closest-point projection; duplicate-node cleanup; signed polygon area; aspect-preserving fit-to-rectangle with handle transforms; gamma pressure response; start/end taper; normal-based offset; stroke/rectangle intersection; stroke/stroke proximity; and split-at-existing-node.
- CI #529 caught two issues in the new test batch: a mistaken expected fitted coordinate and taper semantics that did not reserve a defined taper fraction at each endpoint. Corrected the fixture and changed tapering to fade over the configured start/end fractions.
- **CI #530 passed** on `017f7485ac291be406a122d1a2b57920ea3e5784`: server syntax, all 94 automated tests, TypeScript typecheck and production build.
- The ten new helpers are tested model capabilities. They do not close M6 by themselves; live UI acceptance for node/handle editing, transform tools and cutter workflows remains outstanding. No merge, deployment or browser/device acceptance.
