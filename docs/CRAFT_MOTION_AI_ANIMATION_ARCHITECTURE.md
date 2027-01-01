# Craft Motion AI Animation Architecture & Implementation Plan

**Status:** Architecture and implementation contract  
**Target:** CraftOS / Craft Motion  
**Parent specification:** [CraftOS Master Product & AI Architecture](./CRAFTOS_MASTER_PRODUCT_AI_ARCHITECTURE.md)

This document defines the product and engineering contract for AI-assisted illustration, traditional frame-by-frame animation, and complete scene production. It is a build plan and acceptance specification, not a claim that the AI models or end-to-end workflows are already implemented.

## Current implementation snapshot

The repository now implements the provider-neutral job gateway, AI Studio task UI, owner-controlled image reference selection, scoped layer/frame/stroke context, credit holds and refunds, native-vector project-patch validation, explicit apply, and undoable import. It does **not** include a trained model or configured generation provider, so live generation is not available yet. Native raster-cel patch import now supports frame-addressable raster cels alongside vector cels; multi-shot selective review, automated continuity scoring, and the full scene-planning pipeline remain follow-on implementation work.

## 1. Product decisions

1. **Manual-first, AI-optional.** The existing drawing and animation tools remain fully usable without an AI provider, credits, network access, or AI feature flags.
2. **Frame-by-frame is first-class.** AI can create and continue individual drawings and sequences. No user is required to rig a character.
3. **Rigging is optional.** Rig-based animation may be used when an artist chooses it, but AI scene generation must support unrigged, hand-drawn characters.
4. **Native editable output.** AI results are imported as native layers, cels, exposures, vector paths, raster layers, audio tracks, and scene metadata where the underlying representation supports them. Never silently flatten a project.
5. **Artist ownership and control.** Every generated change is previewable, selectively applicable, reversible, and manually editable. AI never overwrites approved artwork without explicit acceptance.
6. **Continuity is a quality constraint.** Character identity, style, costume, proportions, props, lighting, and scene geography are tracked across shots and frames.
7. **Provider independence.** The product uses a provider-neutral gateway and capability registry; provider-specific APIs and credentials stay server-side.
8. **Honest capability reporting.** If a model returns only raster output, Craft Motion labels it as raster and offers segmentation/vectorisation as optional follow-up, never claiming perfect vector editability.

## 2. Artist experience

### 2.1 AI drawing and component editing

The artist can:
- Generate a new illustration from a prompt and optional references.
- Import an existing image and request component separation.
- Select a layer, cel, object, region, or component and request a local edit.
- Ask for a colour, shape, expression, costume, pose, cleanup, or detail change.
- Compare the proposed result with the original before applying it.
- Accept the complete result or selected components only.
- Continue editing with ordinary Craft Motion tools immediately.

The editing flow must preserve the original. An accepted AI operation is committed as one labelled undo transaction, with a before/after snapshot or reversible patch. Selection scope must be explicit; edits must not modify unselected components unless the user approves a broader operation.

### 2.2 Full-scene animation without rigs

A scene brief can describe characters, action, setting, style, camera, duration, frame rate, and audio intent. Artists can attach up to 12 existing, owner-controlled image assets as character/style references; the server resolves them to short-lived signed URLs only when dispatching the provider job. The system turns it into an editable production package:

1. Brief and reference intake.
2. Character and prop identity setup.
3. Storyboard and shot list.
4. Animatic timing and scene layout.
5. Key-pose and breakdown planning.
6. Individual frame/cel generation.
7. Background, foreground, prop, FX and audio-track generation.
8. Continuity and motion review.
9. Artist revision and manual drawing.
10. Render and export.

Generated animation is represented as individual editable drawings/cels and exposures on the Craft Motion timeline. The artist can replace any frame, draw over it, add a frame, change exposure, alter timing, move a layer, or continue the sequence manually. A generated video may be offered as a preview/reference only; it is not the authoritative editable project.

### 2.3 Continue from artist-drawn frames

The artist can select a frame or range and ask for continuation, inbetweening, alternate poses, cleanup, or a new action beat. The system must use approved preceding and following drawings, character references, scene context, and timing instructions. Generated frames are staged for review and do not overwrite source drawings.

### 2.4 Scene and timeline controls

Scene output should map to existing or future native timeline capabilities:
- shots and scene boundaries;
- vector and raster drawing layers;
- cels and exposure holds;
- background, character, prop, FX and foreground tracks;
- camera transforms and keyframes;
- dialogue, SFX and music tracks;
- markers for beats, impacts, cuts and dialogue;
- shot versions and review notes.

Where a capability is not yet supported by the current editor, the importer must preserve it as a clearly identified unsupported/placeholder item or reject the import with a useful explanation. It must not silently discard content.

## 3. Architecture

### 3.1 Logical services

| Service | Responsibility | Output |
|---|---|---|
| AI Gateway | Provider routing, capability discovery, auth, quotas, retries and timeouts | Normalised model result |
| Prompt & Job Orchestrator | Converts user intent into bounded tasks and tracks job state | Job graph and progress |
| Reference Manager | Resolves approved characters, model sheets, style refs, props and scene refs | Versioned reference bundle |
| Character Identity Service | Tracks canonical traits and per-shot constraints | Character bible and identity constraints |
| Scene Planner | Decomposes a brief into scenes, shots, beats and assets | Scene plan |
| Animation Planner | Proposes timing, key poses, breakdowns and exposure | Frame plan |
| Generation Adapters | Calls image, vision, segmentation, vector, audio and motion models | Provider-neutral assets |
| Geometry & Import Pipeline | Converts outputs into supported native layers, paths, cels and exposures | Editable project patch |
| Continuity Evaluator | Detects identity/style/prop drift and temporal anomalies | Non-blocking findings |
| Review & Apply Service | Previews changes, applies selected patches and creates undo batch | Accepted document revision |
| Evaluation & Dataset Pipeline | Runs offline quality suites and manages licensed data lineage | Evaluation reports and dataset manifests |

Services may initially be modules in the existing server rather than separate deployments. Split them only when operational needs justify it.

### 3.2 Provider-neutral adapter contract

Every adapter declares capabilities rather than assuming all models support all tasks.

Capabilities include:
- text-to-image;
- image-to-image;
- reference-conditioned image generation;
- image understanding;
- segmentation/masking;
- raster-to-vector;
- pose or motion estimation;
- frame interpolation/inbetweening;
- audio generation or transcription;
- style/reference conditioning.

A provider adapter must normalise: job ID, provider/model ID, capability, status, output asset metadata, dimensions, duration/frame count where relevant, safety/quality metadata, usage/cost estimate, retryability, and error category. Secrets and raw provider credentials must never reach the browser.

### 3.3 Job lifecycle

Use explicit states: `queued`, `validating`, `running`, `review_ready`, `applying`, `succeeded`, `failed`, `cancelled`, and `expired`.

Jobs must be idempotent where possible. Each job records its project and document revision, input reference versions, model/provider version, prompt and settings, created assets, credit hold, and final disposition. Cancellation, timeout, provider failure, or apply failure must release/refund any credit hold according to the existing ledger rules. Do not charge twice on retries.

### 3.4 Security and privacy

- Provider credentials are server-side only and loaded from managed environment configuration.
- Validate file type, dimensions, frame count, payload size, and decompressed size before processing.
- Use signed, scoped asset URLs; enforce project ownership and access checks on every read/write.
- Treat prompts, uploaded references, model outputs and provider metadata as untrusted data.
- Apply malware/content checks and provider policy checks at ingestion boundaries.
- Do not use user artwork for model training by default. Training use requires explicit, recorded opt-in and a documented deletion/withdrawal path.
- Record asset provenance, model/provider version, dataset licence/consent and generation lineage.
- Rate-limit jobs and enforce per-user, per-project and global spend caps.
- Provide admin kill switches and a manual-only fallback.

## 4. Native editable output contract

### 4.1 Project patch, not opaque image replacement

The AI pipeline returns a validated project patch referencing a specific source document revision. A patch contains:
- stable IDs for newly created objects;
- target layer/group and parent relationships;
- native cel/stroke/mesh data when available;
- raster asset references when raster is the correct representation;
- frame and exposure placement;
- source and reference provenance;
- edit scope and operation label;
- confidence/quality findings;
- a reversible change description.

The apply service rejects stale patches if the source document revision changed. It must ask the artist to rebase or regenerate rather than overwrite newer manual work.

### 4.2 Editable representation levels

Classify every result:
- **Native vector:** paths, points, fills, strokes and groups are directly editable.
- **Native raster:** pixels remain editable on a raster layer; masks/regions may be separately editable.
- **Hybrid:** vector linework plus raster paint/texture or effects.
- **Reference-only:** a preview or guide that is not committed as editable artwork.

The UI must show the representation level before acceptance. Vectorisation is best-effort and must preserve the original raster as a hidden/reference layer where practical.

### 4.3 Frame/cel rules

- Frame indices and exposure durations are validated against the document frame rate and duration.
- Every generated cel has stable identity and an owning layer.
- Exposure references must point to an existing cel in the same layer.
- Generated frames are staged in a new layer/track or review branch until accepted.
- Existing artist cels are immutable inputs unless the user explicitly chooses replacement.
- Hold frames and repeated exposures are represented as exposures, not duplicated bitmap payloads.
- A sequence may mix manually drawn and AI-generated cels without a mode switch.

## 5. Character identity and continuity

### 5.1 Character bible

A character record should support:
- stable character ID and display name;
- canonical model-sheet assets and approved views;
- face, silhouette, body-proportion and costume descriptors;
- palette and line/style descriptors;
- distinguishing marks, accessories and prop associations;
- approved expression and pose references;
- per-project and per-shot overrides;
- provenance and version history.

Do not assume a model sheet is complete. The artist can approve, correct, lock or replace traits.

### 5.2 Consistency workflow

For each generated frame/shot:
1. Resolve the current approved character-bible version.
2. Attach relevant reference views and style references.
3. Generate the frame with shot/pose context.
4. Compare output against canonical traits and neighbouring approved frames.
5. Report likely drift with frame/region references.
6. Let the artist accept, correct, regenerate or dismiss findings.

Continuity warnings are advisory, not automatic destructive fixes. A deliberate costume or expression change can be recorded as a shot-specific override.

### 5.3 Quality dimensions

Evaluate identity and visual continuity separately:
- facial landmarks and silhouette;
- body proportions and scale;
- costume/accessory presence;
- palette and line treatment;
- prop identity and screen position;
- scene geography and lighting;
- frame-to-frame shape stability;
- action readability and pose progression.

No single similarity score should decide acceptance. Use interpretable findings and artist review.

## 6. Frame-by-frame animation planning

The animation planner produces a proposed sequence plan, not final locked artwork. A plan includes:
- action beats and intent;
- shot and camera context;
- key pose frame numbers;
- breakdown/inbetween ranges;
- timing and exposure suggestions;
- contact/impact/anticipation/follow-through markers;
- character and prop participants;
- continuity constraints;
- uncertainty flags.

The artist can edit the plan before generation. AI inbetweening must preserve approved keyframes and create new cels between them. The system must not silently alter source keys.

### 6.1 Action and fight scenes

For complex action, plan distinct beats such as anticipation, acceleration, smear, contact, impact hold, recoil, recovery and follow-through. Support multiple interacting characters and props. Use redraw-from-reference for high-deformation or high-impact poses rather than requiring a bone rig. Rig-assisted output remains an optional alternative.

### 6.2 Camera and effects

Camera movement, shake, cuts, speed lines, flashes, dust, smoke, water and other effects should be placed on independent editable tracks whenever possible. The artist can disable, reorder, recolour or redraw them independently of character artwork.

## 7. Model integration and training strategy

### Phase A — Integrate existing models

Use hosted or locally deployable models behind adapters for image generation, vision, segmentation, pose/motion estimation, vectorisation and audio. Select models by measured quality, latency, licensing, device/network constraints and total cost. Keep model choice configurable; do not hard-code one vendor into project documents.

### Phase B — CraftOS orchestration and native conversion

Build the prompt/job graph, reference manager, project-patch schema, importer, undo batching, continuity checks, and artist review UX. This creates product-specific value without needing to train a foundation model.

### Phase C — Curated evaluation data

Build consented and licensed datasets with:
- character model sheets and approved views;
- frame sequences with key/breakdown/inbetween labels;
- paired raster/vector or component annotations where available;
- style and line-quality examples;
- scene/shot metadata and timing;
- continuity labels and expert review outcomes.

Each dataset record needs source, licence, consent, permitted use, attribution requirements, transformation history, split assignment and deletion status. Exclude unlicensed scraped artwork and private user work without opt-in.

### Phase D — Fine-tune specialised models

Only fine-tune when evaluation shows a measurable gap that adapters/prompting/tooling cannot close. Candidate tasks: character identity conditioning, clean line-art generation, frame inbetweening, component segmentation, pose-conditioned redraw, style adaptation and continuity classification. Maintain model cards, training manifests, reproducible evaluation and rollback.

### Phase E — Ongoing quality and cost control

Run fixed evaluation suites before model promotion. Track per-task quality, artist acceptance/edit rate, continuity failures, latency, failure rate, GPU spend and credit economics. Promote models gradually and retain a rollback path.

## 8. Evaluation and acceptance gates

### 8.1 Contract and unit tests

- Reject malformed project patches, duplicate IDs, invalid parent references and out-of-range frame data.
- Reject exposure references to missing cels or the wrong layer.
- Preserve source document revision and artist-authored cels.
- Ensure apply is atomic and creates one labelled undo transaction.
- Reject stale patches without data loss.
- Verify job state transitions, idempotent retries, cancellation and credit refund paths.
- Verify provider secrets never appear in client responses or logs.
- Verify raster, vector and hybrid representation labels.

### 8.2 Browser acceptance

A merge-ready first implementation of each user-facing capability must demonstrate:
1. Manual drawing and playback still work with AI disabled and offline.
2. An AI result can be previewed before applying.
3. The artist can accept a selected result into a native project layer.
4. The artist can manually edit the imported result with existing tools.
5. Undo restores the pre-apply project exactly.
6. A frame sequence can mix generated and hand-drawn cels.
7. A selected frame can be continued without replacing the approved source frame.
8. A scene plan can be edited before generation.
9. Character references can be attached and versioned.
10. Unsupported output is clearly identified and not silently discarded.

Provider-dependent tests must use deterministic mocks in CI. Live-provider smoke tests are separately gated, cost-capped and never required for ordinary pull-request CI.

### 8.3 Quality gates before model promotion

Define representative test sets and thresholds per task before training. Track:
- character identity retention;
- style consistency;
- pose/action readability;
- temporal flicker and line jitter;
- keyframe preservation;
- editable import success;
- artist correction time and acceptance rate;
- output latency and cost.

Do not use a single aggregate score to hide failures in a critical category. Thresholds must be set from baseline measurements and approved by product/animation review.

## 9. Delivery sequence

| Stage | Deliverable | Exit condition |
|---|---|---|
| 0 | Provider-neutral AI contracts, security and job lifecycle | Schemas, mocked adapters and tests pass |
| 1 | AI drawing preview and editable import | Artist can review, apply, edit and undo |
| 2 | Character bible and reference manager | References are versioned and reusable |
| 3 | Frame-by-frame generation and continuation | Mixed manual/AI sequence passes browser acceptance |
| 4 | Storyboard, shot and scene planner | Editable scene plan maps to native project |
| 5 | Full-scene production orchestration | Multiple shots/assets/tracks import without flattening |
| 6 | Continuity evaluation and correction UX | Drift findings are useful, explainable and non-destructive |
| 7 | Audio, camera and FX integration | Separate tracks remain editable |
| 8 | Dataset and fine-tuning programme | Licensed data, model cards and evaluation gates approved |
| 9 | Production rollout | Spend, privacy, latency, rollback and quality gates pass |

Each stage is a separate implementation PR with tests and observable evidence. Do not mark future stages implemented merely because the architecture is documented.

## 10. Definition of done for the AI foundation

The foundation is complete when:
- provider-neutral task, job, asset, reference and project-patch contracts are versioned;
- provider adapters are mockable and credentials remain server-side;
- the manual-only product path is unaffected;
- AI changes are staged, previewed, validated and applied atomically;
- all accepted edits are reversible through one labelled undo operation;
- frame-by-frame output is native timeline content and does not require rigs;
- full-scene plans preserve characters, shots, layers, cels, audio and camera metadata;
- stale or unsupported results fail safely with actionable messages;
- provenance, consent, licence and model version are recorded;
- CI covers deterministic adapter, contract, security and browser acceptance tests;
- live model integrations and trained-model claims are reported separately from mocked CI evidence.

## 11. Known dependencies and non-goals

Dependencies:
- Existing animation document and timeline model;
- project persistence and asset storage;
- undo/redo transaction support;
- server-side auth, quotas and credit ledger;
- GPU job infrastructure and secure provider configuration;
- review/preview UI and browser acceptance environment.

Non-goals for the initial foundation:
- training a general-purpose image/video foundation model from scratch;
- claiming perfect vectorisation of painterly raster images;
- replacing artist judgement with an automatic continuity score;
- requiring skeleton rigs for any AI animation path;
- treating generated video as the editable source of truth;
- training on user artwork without explicit opt-in.

**Product promise:** AI can accelerate creation of drawings, frames and complete scenes, but the artist can always inspect, edit, redraw, rearrange and finish the work manually inside Craft Motion.


## 12. Implementation snapshot

The first implementation foundation is being delivered separately from the architecture:
- `src/ai/contracts.ts` defines task, job, character-reference, scene-plan and native project-patch contracts.
- `src/ai/projectPatch.ts` validates and appends AI-generated layers/cels without mutating artist-authored drawings; it rejects stale revisions, locked layers, duplicate IDs, invalid frame ranges and overlapping exposures.
- `src/ai/AIStudioPanel.tsx` provides a workspace entry point for illustration, component edits, frame sequences, full scenes, continuation and storyboards.
- `server/index.js` exposes authenticated AI job creation/poll/cancel endpoints, reusing the existing provider worker and requiring the AI feature flag, configured provider, daily spend cap, configured per-task credit price, sufficient user credits, project ownership and matching cloud revision. Credits are reserved transactionally before queueing, settled on success, and refunded on failure, cancellation or timeout.
- `docs/CRAFT_MOTION_AI_PROVIDER_PROTOCOL.md` defines the provider request/response and native project-patch contract.

This is an integration foundation, not a trained or production-connected AI system. A compatible provider, provider conformance testing, character-reference asset selection UX, richer patch preview, model evaluation data, and fine-tuning remain explicit follow-on work. Manual drawing and timeline editing remain available without AI.
