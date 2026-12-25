# CraftOS Engineering Review — 23 December 2026

> Current status (25 December 2026): Historical limitations and milestones below describe earlier checkpoints. For the current studio criterion record see [CRAFTOS_95_CRITERIA_LEDGER.md](CRAFTOS_95_CRITERIA_LEDGER.md); for platform-wide acceptance and external blockers see [RELEASE_READINESS.md](RELEASE_READINESS.md). The studio ledger records 94 verified and one provisional physical-device criterion, P0-15. Public launch is not yet cleared.


Status: completed initial engineering review for the authorised master build. This document records source inspection and the implementation baseline; it does not claim feature completion or runtime acceptance.

## Sources inspected

- `README.md`, `BUILD_STATUS.md`, `BUILD_POLICY.md`
- `CRAFT_MOTION_ENGINE_SPEC.md`
- `CRAFT_MOTION_BIG_THREE_AUDIT.md`
- `CRAFT_MOTION_RESEARCH_BACKLOG.md`
- Original uploaded `Craft Motion Tool & Feature Audit.docx`
- Original uploaded `CRAFT_MOTION_COMPETITOR_CAPABILITY_CATALOG.docx`
- `package.json`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `.github/workflows/ci.yml`, `render.yaml`
- `src/App.tsx`, `src/Hub.tsx`, `src/rig.ts`, `src/animationDocument.ts`, `src/storage.ts`, `src/api.ts`
- `server/index.js`, `db/migrations/011_gpu_render_jobs.sql`
- Render service configuration and recent deployment metadata; GitHub main-branch CI history.

## Architecture and dependency map

| Boundary | Current implementation | Dependencies / integration | Main risk |
|---|---|---|---|
| PWA shell and hub | Vite + React + TypeScript; Hub and standalone Motion route | React 18, Vite 6, TypeScript 5.7, lucide-react | Hub navigation and studio document creation are not yet a unified project workflow |
| Legacy studio scene | `SceneChunk` v1, `CraftRig`, drawing strokes, layer metadata, keyframes | `src/rig.ts`, React canvas in `src/App.tsx` | Fixed rig-centric schema is not sufficient for artwork-first animation |
| New animation model | `AnimationDocument` schema v2 with arbitrary bones, layers, cels/exposures, influences and pose keys | `src/animationDocument.ts` | Foundation is not connected to studio UI, persistence, or cloud project workflow |
| Local persistence | IndexedDB scene chunks | `src/storage.ts` | Need migration/version handling, reliable blank/new/open/duplicate semantics, recovery and round-trip tests |
| API and auth | Express API; email/password, Google code exchange, verification/reset endpoints, database-backed sessions | Express, jsonwebtoken, bcryptjs, pg, Neon PostgreSQL | Provider configuration, distributed throttling and production security review remain |
| Projects and assets | Cloud project documents and B2 presigned asset lifecycle | Neon, AWS S3 SDK, Backblaze B2 configuration | Cloud/local conflict resolution and external B2 credentials/CORS remain |
| Wallet and payments | Double-entry ledger, credit packs, Paystack/Flutterwave checkout and verified webhook settlement | Neon, provider credentials | Live provider tests and pack configuration remain blocked on secrets/configuration |
| Remote rendering | Durable GPU job queue, provider-neutral worker contract and spend cap | Neon, optional GPU endpoint/token | Provider credentials and external endpoint contract are not configured |
| Build/deploy | GitHub Actions typecheck/build; Render Node web service | Node 20 CI, npm, Render, Neon | Current PR CI is pending; production runtime and device acceptance must be checked separately |

## Build and test baseline

- `package.json` defines `build`, `typecheck`, `dev`, `preview`, and `start`; it does not define a unit-test or lint script.
- `.github/workflows/ci.yml` runs Node 20, `npm install`, `node --check server/index.js`, `npm run typecheck`, and `npm run build`.
- Main-branch CI run #311 passed for the pre-build baseline commit. That is not evidence for the current PR.
- PR #2 CI run #324 has started; at the time of this review, dependency installation was still in progress. No result is claimed yet.
- The intended Render service is `craftos-mrdk-mrdk`, with automatic deploys from `main`; the branch PR is not deployed.
- Final browser/mobile acceptance remains explicitly gated until all implementation milestones are genuinely complete and the 30-minute post-build wait has elapsed.

## Requirements-to-code baseline and milestone map

| Milestone | Existing source baseline | Required work / acceptance evidence |
|---|---|---|
| 1. Engineering review | Docs, app, hub, rig, animation model, persistence, API, server, migration, CI and deployment inspected | This review plus the two original DOCX research sources; record no test runner and current CI limitations |
| 2. Core architecture | Legacy `SceneChunk` v1 and disconnected `AnimationDocument` v2 coexist | Select a canonical document model, explicit migrations, operation history boundaries and adapter/round-trip tests |
| 3. Documents/projects | Local scene listing/open/save and cloud create/list/load/update/archive exist; Create originally offered only Hero/Chibi/Tall | Blank document, template choice, duplicate/rename/clear semantics, document settings, reopen tests |
| 4. Canvas/navigation | Canvas redraw, zoom percentage, tool pointer routing | True pan, inverse transform, touch/pinch/spacebar handling, and navigation never mutates document data |
| 5. Drawing toolkit | Freehand vector strokes, global colour/width, undo/redo, paper scan vectorization | Pressure-aware brush, smoothing, eraser, shapes, fill, tool presets and drawing regression tests |
| 6. Selection/vector editing | Custom bone endpoint hit testing only; no artwork object selection | Stroke/object/multi-select, lasso, transform handles, point/curve editing, empty-space deselect |
| 7. Layers/assets | Basic visibility, opacity, rename, reorder, swap metadata; private asset API/library exists | Blend modes, lock/group/reorder semantics, reusable assets, save/reopen tests |
| 8. Rigging/bones | Preset rig, two-bone IK, custom bone creation, parent propagation and rig presets | Explicit setup/pose modes, full bone selection, constraints, reusable rigs and hierarchy acceptance |
| 9. Binding/deformation | Nearest-bone auto weights for vector strokes; 3x3 mesh warp | Manual weight editing/painting, mesh refinement, deformation validation and artwork preservation |
| 10. Timeline/exposure sheet | Fixed 72-frame rig-pose keyframe strip and easing | Per-layer drawing cels, holds/blank exposures, track operations, independent rig keys and deterministic playback |
| 11. Onion skin/audio | Rig-pose onion preview and local audio import/playback | Drawing-cel onion skin, waveform, scrubbing and audio/frame synchronisation |
| 12. Camera/composition | Viewport zoom/pan work is separate from a scene camera | Scene camera object, framing/safe zones and keyframed camera/parallax |
| 13. Effects/import/export | Basic effects, paper scan import, PNG frame, JSON scene, WebM and MP4 paths | SVG/PNG sequence where scoped, compositing, export correctness and codec/performance tests |
| 14. Persistence/backend | IndexedDB autosave, Neon cloud project documents, revision conflicts surfaced, B2 asset lifecycle | Local/cloud conflict resolution, recovery, migrations, offline reconnect and media round-trip |
| 15. Hardening | CI build/typecheck, auth throttling, security headers, quotas and feature flags | Automated tests, accessibility, mobile ergonomics, memory/performance, migrations and production security review |
| 16. Final acceptance | Not started; deliberately gated | Wait 30 minutes after true implementation completion; then run full automated/browser/device matrix and fix/retest |

## Product decisions grounded in the supplied research

- P0: blank-document entry, correct Select/Pan separation, context-sensitive inspector, and a credible drawing toolkit.
- P1: manual weight editing, exposure-sheet/timing workflow, more complete layer controls, and expanded onion-skin behaviour.
- P2/deferred: scene camera/parallax, advanced vector point editing, more complex mesh/Smart Bones, node compositing and AI lip-sync.
- The supplied competitor catalog explicitly recommends avoiding feature parity as the goal and prioritising an intuitive mobile-first workflow. Advanced mesh deformation beyond a basic grid, Smart Bones, node compositing and AI lip-sync are deferred beyond V1.
- Research descriptions are requirements and design guidance, not evidence that Craft Motion implements those capabilities.

## Current implementation branch

Branch: `craftos/build-2026-12-23`  
PR: https://github.com/skytheemefiele-sketch/CraftOS/pull/2

The branch currently contains a first-pass blank-stage entry, view-only pan with inverse pointer mapping, non-fallthrough Select behaviour, and drawing-layer blend modes. Blank-stage visibility is persisted, but the legacy rig object remains in the saved document while hidden. These are partial repairs, not completion of milestones 3, 4, 6 or 7.

## Risks and blockers

1. No unit/integration test framework or script is configured in the package baseline; CI currently checks syntax, TypeScript and production build only.
2. The legacy rig-centric scene format and disconnected artwork-first animation model create migration and dual-write risks.
3. Browser/device interaction, stylus pressure, mobile gesture conflicts, codec support and export performance are not verified by source inspection.
4. Payment, email, B2, OAuth, YouTube/Monetag and GPU provider operations depend on external credentials/configuration and must remain disabled where configured flags require it.
5. Cloud conflict handling currently surfaces revision conflicts; automated merge/reconciliation is still needed.
6. The final acceptance milestone must not be skipped or pulled forward to meet a time deadline.

## Definition of evidence

A feature is not complete because a control exists or a type/model was added. Each milestone requires implementation in the actual workflow, persistence where applicable, tests at the appropriate level, and documented browser/device verification where relevant. Distinguish source-implemented, CI-verified, browser-tested, device-accepted, and externally blocked.


## Milestones 1–5 implementation follow-up — 23 Dec 2026

The first five implementation milestones have now been implemented on the build branch.

- The studio persists a legacy SceneChunk for current runtime compatibility and a validated AnimationDocument v2 companion. A guarded v2-to-v1 adapter restores supported one-cel documents; it deliberately refuses multi-cel data until the later exposure-sheet milestone can render it natively. This prevents an apparent "successful" open from silently flattening animation.
- Document settings (width/height), project create/open/duplicate/rename/clear, local/cloud project open, and local v1/v2 duplicate/delete behaviour are wired.
- Viewport mapping and anchored zoom are isolated as pure functions and covered by tests. Pan/pinch remain distinct from selection and rig manipulation.
- Drawing geometry, smoothing, point-in-polygon fill and pressure width are pure shared operations. The studio exposes named Ink/Marker/Fine presets and vector closed-shape fill. Raster flood fill and partial-stroke erasing are intentionally not represented as completed.
- Automated CI #360, #361 and #362 passed on their respective heads. The latest fill-colour validator/test additions postdate #362 and need a fresh CI run. Browser/device and stylus acceptance are still outstanding.
- This staged compatibility design keeps the working legacy renderer intact while making the v2 document contract testable. It does not claim multi-cel timeline support; that belongs to milestone 10.


## Milestones 6–10 follow-on work — 23 December 2026

The next implementation pass adds reusable vector-editing and animation-model operations while preserving the existing SceneChunk compatibility path. Live studio integration currently covers basic vector stroke selection/translation and layer duplicate/reorder. The v2 model now exposes cycle-safe layer reparenting/deep duplication, editable influence painting/normalization, bone pose-key updates, and explicit blank/duplicate cel plus exposure operations. Regression tests cover these operations.

Important staging boundary: the current canvas and timeline still render/edit the legacy single-exposure SceneChunk runtime. The v2 cel/exposure operations are not yet connected as the live drawing runtime, and the advanced lasso, vector node/curve editor, weight-paint canvas, group UI, multi-chain IK/constraints, and complete timeline playback remain open engineering work. Do not mark milestones 6–10 complete until these end-to-end workflows are integrated and verified.
