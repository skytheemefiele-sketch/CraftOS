# CraftOS — Master Product & AI Architecture Specification

**Vision:** A professional-grade, mobile-first Progressive Web App (PWA) animation studio built for anime and fight-scene creators in emerging markets—designed to run smoothly on mid-range Android devices without APK bloat.

---

## 1. Core Architectural Philosophy

### The "Junior Artist" Rule
* AI is an optional accelerator, never a black-box video generator.
* **No end-to-end AI video synthesis.** Every AI output (backgrounds, redraws, shadows, hair, water, FX) lands as native, hand-editable timeline cels and layers so artists can erase, recolor, nudge pivots, or draw over frame-by-frame without re-prompting.
* **Redraw Over Rig-Warp:** For extreme fight-scene motion, AI redraws characters from reference sheets into frame-by-frame editable cels instead of distorting rigged skeletons.

### The "Dual-Mode" Rule ("Craft First, AI Second")
* Every single AI capability **must** have a zero-credit, manual or deterministic equivalent inside the exact same UI and timeline.
* The manual tool is always the primary control. The AI helper sits beside it as an optional **"✨ Assist"** chip.
* Even with zero credits, `ai_jobs_enabled = false`, or no internet connection, the entire core animation studio remains functional.

### Economic & Safety Guardrails
* **Two-Phase Credit Ledger:** `HOLD` credits before launching a GPU job, and `REFUND_HOLD` automatically on failure, timeout, or cancellation.
* **Spend Order:** `free_daily` → `promo` → `base`.
* **Operational Controls:** Admin kill-switches (`ai_jobs_enabled`), configurable `gpu_endpoint_url`, `daily_gpu_spend_cap`, 7-day orphan temp-file pruning, and manual fallbacks for live workshops.
* **Single-Undo Batching:** Any accepted AI edit group is wrapped in a single labeled Undo step so creators can revert cleanly.

---

## 2. Complete Feature Matrix (Dual-Mode: Non-AI vs. Craft AI)

### A. Prep, Roughs & Paper-to-Rig
| Feature | Non-AI (Zero-Credit / Local Math) | Craft AI Accelerator (`✨ Assist`) |
| :--- | :--- | :--- |
| **Paper-to-Rig** | Manual crop, contrast/threshold sliders, levels, and click-to-place bone/pivot tool. | Multi-page batch scan alignment, blue-pencil/sketch-line separation, and smart joint-pivot seeding (collar, shoulders, elbows, hips, knees). |
| **Story-to-Blocking** | Reusable stick-figure pose stamps, arrow decals, and manual rough-sketch timeline track. | 2-sentence beat prompt → 3–5 loose blue-pencil thumbnail cels with stick-figure volume, camera-angle arrows, and suggested frame durations. |
| **Pocket Mocap** | Import phone video clip onto a low-opacity background reference track and scrub frame-by-frame. | Auto-convert a 3-second phone video into a stick-figure/wireframe timing and pose guide track sitting behind the drawing layer. |
| **Animatic-to-Cel** | Manual thumbnail boards and marker placement. | Converts rough storyboard thumbnails/blockouts into a beat sheet with suggested camera cuts, hit-stop frames, and sound cues. |

### B. Core Animation, Timing & Fight Scenes
| Feature | Non-AI (Zero-Credit / Local Math) | Craft AI Accelerator (`✨ Assist`) |
| :--- | :--- | :--- |
| **Tweening & Timing** | Keyframes, linear/stepped/Bezier curve editor, dope sheet, and manual frame holds (1s/2s/3s). | Proposes snappy anime/action curves (ease-outs, elastic follow-through) and **"Sakuga" timing rewriter** diffs (tighten anticipation to 1s, hold impact on 3s). |
| **Key-to-Key Inbetweening** | Classic onion-skinning (multi-frame ghosting), light-table, and manual shift-and-trace. | Generates editable line-art inbetween cels between hand-drawn keyframes, plus **tap-to-rematch stroke correction** when lines swap. |
| **AI Redraw Burst (Fights)** | Manual frame-by-frame cel drawing + reusable smear/speedline stamp brushes. | Prompt a move → explodes into frame-by-frame editable timeline cels from character reference sheets. Supports **combo-chain pacing** (anticipation → smear → hit-stop → recoil) and **dual-fighter interaction**. |
| **Camera & Beat Direction** | Manual camera keyframes (zoom, pan, tilt, shake). | Camera-shake & whip-pan presets from text prompts (e.g., *"heavy uppercut on frame 14"*), shot-list breakdowns, and **reverse/mirror combat-beat builder** (keeps labels readable). |

### C. Secondary Motion, Color & Basic FX
| Feature | Non-AI (Zero-Credit / Local Math) | Craft AI Accelerator (`✨ Assist`) |
| :--- | :--- | :--- |
| **Hair, Cloth & Capes** | Simple 2D spring/wave deformer and hand-drawn secondary cels. | Auto-generates editable hair-flow and cape/jacket-hem/strap follow-through cels driven by head/body motion or wind. |
| **Water & Basic FX** | Manual particle brushes (dust, drops, smoke) and hand-drawn FX cels. | Auto-generates editable water splash crowns, droplets, ripples, foam, smoke wisps, dust puffs, shockwave rings, speedlines, and white-flash impact frames on dedicated tracks. |
| **Shadows & Relighting** | Clipping masks, `Multiply` / `Screen` blend modes, gradient fills, and manual 1-direction shadow fill. | Draggable light-direction gizmo → auto-generated contact shadows, cast/cel shadows, and rim-light passes, plus **color-script mood transfer** across sequences. |
| **Coloring & Cleanup** | Tolerance-based flood-fill bucket, manual gap-close brush, and swatch palettes. | **Ink-gap closer** (temporary hairline closures for clean bucket fills), **layer-split extraction** (line, flat fill, shadow, FX), **color-key sheets** from layout sketches, and **contact-shadow / ground-crack synthesizer**. |
| **Auto-Looping Cycles** | Manual cycle/ping-pong playback flags and copy-paste end-to-start onion skinning. | Bridges the gap so the last frame of an idle stance, aura, smoke, or rain clip seamlessly loops back into Frame 1. |

### D. Backgrounds, Rigging & Continuity
| Feature | Non-AI (Zero-Credit / Local Math) | Craft AI Accelerator (`✨ Assist`) |
| :--- | :--- | :--- |
| **Arenas & Parallax** | 1/2/3-point perspective ruler grids and multi-layer Z-depth sliders for manual 2.5D camera pushes. | **Layer-split backgrounds** (sky, mid-ground, foreground, ground plane), **depth-map parallax masks** from flat art, and **background-to-foreground occlusion masks** so fighters tuck behind pillars/railings. |
| **Continuity & Character Bible** | Locked character-bible side-panel, reusable expression/hand stamp library, saved brush presets. | **Model-sheet drift detector** (non-blocking flags for missing scars/proportions), **expression & hand contact-sheet generator**, and **prop & costume locker**. |
| **Style & Brush DNA** | Manual brush smoothing, taper, and texture sliders. | Imports 2–3 frames of the artist's work to extract line-weight variance, shadow hardness, and highlight color bias as a local preset for future AI outputs. |
| **Rig Maintenance** | Manual layer grouping, rename templates, and symmetry mirror toggle. | **Smart limb-gap & overlap patcher** (under-sleeve/behind-knee fillers), **rough pose-to-rig bone match**, and **auto-naming & hierarchy cleaner**. |

---

## 3. Studio Ecosystem Layers (End-to-End Pipeline)

### 1. Storyboard-to-Animatic & Shot-Link Layer
* **Non-AI:** Panel board + drag-to-time animatic player + rough scratch-audio track linked directly to scene timelines.
* **Craft AI Assist:** Script/beat text → panel order, suggested shot durations, and rough dialogue timing markers.

### 2. Modular Sound & Temp-Audio Room
* **Non-AI:** Multi-track audio lane (Dialogue, SFX, BGM), waveform scrubbing, pitch/volume keyframes, and a built-in SFX stamp pack (whooshes, punches, footsteps, anime charge-ups).
* **Craft AI Assist:** Auto-spot SFX markers on impact frames, dialogue-to-lip-sync **phoneme/viseme auto-mapper**, beat-sync/cut-point suggestor, and temp voice lines for animatic timing.

### 3. Project Management & Episode Tracker
* **Non-AI:** Kanban/shot checklist per episode (`Rough → Cleanup → Color → FX → Final`), reusable scene templates, and a **storage-cleanup dashboard** highlighting memory-heavy shots.
* **Craft AI Assist:** Auto-detects stalled shots, flags missing passes (*"Frames 18–24 missing color"*), and summarizes daily progress notes.

### 4. Built-In Feedback, Critique & Version-Pinning
* **Non-AI:** Read-only share links allowing frame-specific pin/draw-over notes, greyscale silhouette toggle, FPS counter, layer-count readout, and manual scene snapshots (`v1`, `v2`, `final`).
* **Craft AI Assist:** **One-Tap Critique** (readability/line-weight/drift flags), clusters repeated review notes into checklists, summarizes `v1 → v2` diffs, and provides a **Cohort Critique Assistant** for `/learn` workshops.

### 5. Publishing, Export & Delivery Kit
* **Non-AI:** Background render queue safe for mid-range Android phones, manual 16:9 / 9:16 / 1:1 crop guides, manual sprite-sheet grid export, and watermark/credit-card attribution toggles.
* **Craft AI Assist:** **Safe-Crop multi-platform reframer** (auto pan-and-scan keyframes keeping fighters centered), **sprite-sheet/atlas packer with JSON metadata**, **hook-frame/thumbnail ranker**, and **localization/SFX onomatopoeia callouts**.

---

## 4. Mobile Performance & System Foundations

### 1. Offline-First Sync & Local Crash-Recovery
* **Non-AI:** Frequent auto-saves to `IndexedDB`, delta-based undo/redo history (stores only changed strokes/cels, not full canvases), and an explicit **"Work Offline / Sync Later"** queue.
* **Craft AI Assist:** Side-by-side conflict resolver for offline collaborators editing the same shot.

### 2. Mobile Ergonomics & One-Handed Drawing Mode
* **Non-AI:** Customizable thumb-wheel / radial quick-menu (flipbook scrub, undo, brush/eraser, next/prev frame), palm-rejection toggle, and left-hand vs. right-hand workspace mirror.
* **Craft AI Assist:** Context-aware quick bar surfacing the next likely tool (e.g., closed outline → bucket fill; punch cel → smear/impact FX).

### 3. Vector-to-Raster Hybrid Line Engine
* **Non-AI:** Lightweight, resolution-independent stroke curves (enables 400% zoom for high-detail eye close-ups without pixelation), baked to raster only for heavy textures or export.
* **Craft AI Assist:** Smooths wobbly finger-drawn lines into clean, tapered ink strokes while preserving original line-weight variance.

### 4. Android Budget & Credit Guards
* **Android Budget Guard:** Scans scenes before playback/export to flag oversized textures, heavy FX track counts, or memory-spike frames.
* **Smart Credit Estimator:** Shows upfront `HOLD` credit range and expected latency before any multi-frame GPU job runs.

### 5. Creator Monetization & Commission Sandbox
* **Non-AI:** Built-in storefront for brush packs, background templates, rig bases, and SFX kits, plus watermark-protected client preview links that unlock clean exports upon approval.
* **Craft AI Assist:** Auto-generates preview reels, tag descriptions, and bundle suggestions for creator asset packs.

---

## 5. High-Detail Visual Benchmark ("Gojo-Level" Eye Shots)
CraftOS achieves high-impact close-up anime shots through **isolated, layered compositing** rather than black-box generation:
1. Crisp base iris/sclera using the hybrid vector-to-raster line engine.
2. Separate `Screen` / `Add` FX layers for catchlights, rim gradients, and bloom.
3. Subtle 1–2 frame micro-motion holds and camera zoom-in curves.
4. Keep high-intensity comps short (12–48 frames at 720p/1080p) and bake finished passes to protect mid-range Android RAM.

---

## 6. Feasibility Assessment & Engineering Notes

This assessment is an engineering interpretation of the product specification, not a claim that the listed features are already implemented.

### Overall feasibility
**Feasible as a staged product programme. Not feasible as one small release or as a promise that every advanced AI feature can run locally on mid-range Android hardware.**

The architecture's strongest decision is the separation between a dependable manual creation path and optional AI assistance. It gives CraftOS a useful product even before GPU services are mature, and it makes offline operation a testable requirement rather than a marketing claim.

### Feasibility by workstream

| Workstream | Feasibility | Main constraints / dependencies |
| :--- | :--- | :--- |
| Core 2D drawing, timeline, onion skin, keyframes, camera and deterministic FX | High | Rendering performance, document model, undo/redo correctness and touch ergonomics. |
| Offline-first save, crash recovery and sync queue | High–medium | IndexedDB schema/versioning, quota handling, migrations, retry semantics and conflict policy. |
| Mobile ergonomics and Android performance guard | High–medium | Device-specific input behavior, memory budgets, profiling on real mid-range phones and graceful degradation. |
| Storyboard, animatic, audio and episode tracking | High–medium | Shared scene/shot data model, audio timing, storage lifecycle and cohesive navigation. |
| Vector/raster hybrid engine and advanced rigging/deformers | Medium | Rendering architecture, hit-testing, pressure/taper fidelity, deformation stability and migration of existing artwork. |
| Collaboration, review links and version pinning | Medium | Authentication, permissions, immutable snapshots, conflict resolution and abuse-resistant share links. |
| GPU-assisted redraw, inbetweening, segmentation and FX generation | Medium–low | Model quality, latency, GPU cost, character/style consistency, editable output conversion and rights/safety controls. |
| Full AI-assisted pipeline (mocap, lip-sync, critique, reframing, style extraction) | Medium–low | Multiple specialist models, evaluation datasets, orchestration, privacy, cost controls and predictable failure handling. |
| Creator marketplace and commission payments | Medium | Payments availability, fraud/disputes, licensing, moderation, tax and regional compliance. |

### Recommended delivery sequence

1. **Foundation and reliability:** document schema, local persistence, autosave, crash recovery, undo/redo deltas, offline queue, import/export safety, performance telemetry and device-budget checks.
2. **Core studio completeness:** drawing/cleanup, timeline and timing, camera, audio lanes, reusable assets, rig maintenance and deterministic FX. Every manual workflow must work without credits or network.
3. **Production pipeline:** storyboard/animatic, shot and episode tracker, snapshots, review pins, render queue and delivery/export kit.
4. **Mobile polish:** one-handed/radial controls, palm rejection, mirrored workspace, touch/pen pressure handling and real-device performance budgets.
5. **AI platform foundations:** job queue, model/provider abstraction, prompt and asset provenance, credit estimator, idempotent HOLD/settle/refund ledger, kill-switch, spend caps, timeout/cancel handling and orphan cleanup.
6. **Narrow AI pilots:** choose one bounded assist at a time (for example, pose-guide extraction or a single FX pass); require editable timeline output, human acceptance, deterministic fallback and measurable quality/cost/latency gates before expansion.
7. **Advanced AI and ecosystem:** redraw bursts, inbetweening, layer separation, continuity tools, critique, marketplace and monetization after the underlying data, safety and operational systems are proven.

### Critical architecture decisions to settle before scaling

- **Canonical editable document model:** define stable IDs and schemas for scenes, shots, layers, cels, vector strokes, raster assets, rigs, audio, camera tracks and provenance. AI outputs must map into this model.
- **Rendering strategy:** benchmark Canvas 2D, WebGL/WebGPU and worker/offscreen rendering on representative Android devices. Avoid making WebGPU a hard requirement until device coverage is proven.
- **Persistence and recovery:** specify autosave cadence, transactional writes, schema migration, storage quota behavior, corruption recovery, exportable backups and deterministic replay of edit deltas.
- **Collaboration semantics:** define whether conflicts are resolved by shot, layer, cel or operation; do not assume simultaneous editing can be merged safely without an explicit model.
- **AI job contract:** every job needs a typed input/output schema, provenance, progress, cancellation, timeout, retry policy, idempotency key, human review state and a safe manual fallback.
- **Credit ledger invariants:** HOLD and settlement/refund must be atomic and idempotent; a retried callback must never double-charge or double-refund. Reconcile orphaned holds and jobs.
- **Privacy and rights:** define consent and retention for uploaded character sheets, phone video, voice, and style references; establish model/provider data-use terms and user control over deletion.
- **Output quality gates:** measure line continuity, character identity, temporal flicker, editable-layer validity, latency and cost. Do not mark an AI feature complete based only on a successful API response.
- **Mobile budgets:** establish target device profiles and measurable limits for memory, frame time, startup, offline storage and export duration. Degrade optional effects before compromising core editing.

### Definition of done for every feature
A feature is not complete because a control or placeholder exists. It must have:
1. A working manual path where applicable, including zero-credit and offline operation.
2. A defined document/timeline representation and persistence behavior.
3. Keyboard, pointer/touch and accessibility behavior appropriate to the feature.
4. Unit/integration coverage plus browser acceptance for the critical user journey.
5. Performance checks on representative mid-range Android hardware when relevant.
6. Failure, cancellation, recovery and migration behavior.
7. Clear status in the implementation ledger: planned, in progress, implemented, verified, or blocked.

### Immediate next step
Finish the currently open offline studio acceptance work (PR #6) and use its result as evidence for the first foundation milestone. Then audit the existing code and the 95-criteria ledger against this specification, map each requirement to existing implementation or a new issue, and order the first implementation batch by dependency—not by visual novelty.

**Status note:** This document is a product/architecture target and feasibility plan. It does not certify that every feature in the matrix exists in the current application. Implementation status must be tracked separately and updated only with repository evidence.
