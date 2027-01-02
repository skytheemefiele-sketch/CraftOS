# Remaining work

> **Current status:** This is a dated historical checkpoint/template. The canonical, up-to-date implementation inventory, verification evidence, billing policy and remaining completion gates are in [CRAFTOS_MASTER_STATUS_AND_COMPLETION_PLAN.md](CRAFTOS_MASTER_STATUS_AND_COMPLETION_PLAN.md). Use that document for current platform status; retain this file only for its original acceptance requirements and historical evidence.

## Current release queue — 25 December 2026

Use [RELEASE_READINESS.md](RELEASE_READINESS.md) for the consolidated platform acceptance and external blockers. The studio ledger has zero partial or unimplemented criteria; P0-15 is provisionally accepted pending physical-device testing. Do not interpret older M6–M15 partial notes below as a current studio backlog. Remaining work: reconcile platform requirements, complete integrated acceptance, validate external providers before enabling them, and complete final handoff. No merge or production deployment is authorized by this note.

Use ACCEPTANCE_CHECKLIST.md and issue #1 as the gate. This is a working queue, not a claim of completion.

## Implementation queue (source audit, 23 December 2026)

The source already contains substantial M6–10 functionality. Do not rebuild it from this queue. The entries below distinguish code present from remaining acceptance; none of M6–10 is declared fully accepted.

- M6: selection, lasso, transforms, node/handle editing and cutting are wired into the canvas. Verify locked/hidden layers, undo and save/reopen across these operations.
- M7: layer creation, duplication, reorder, visibility, locks, groups, blend modes, swap controls and local artwork/rig library exist. Group naming, nesting and inherited group locks added; verify hierarchy, persistence, compositing and asset round trips.
- M8: setup/pose, custom bones, parent editing, mirroring, constraints and IK exist. Rotation controls and curve edits now clamp to authored limits. Verify pose keying and constraint behaviour through playback and reopen.
- M9: mesh binding, weight painting, refinement and deformation are implemented. Verify interactive binding, deformation and persistence across frames and exports.
- M10: cels, exposures, hold editing, frame ripple, tracks, pose keys, retiming, easing and curve preview exist. Verify multi-track playback, frame edits and save/reopen without data loss.
- M11: validate drawing/rig onion skin and audio import, scrubbing and sync.
- M12: validate camera framing, safe zones, parallax and export consistency.
- M13: complete and validate prioritised effects and supported import/export fidelity.
- M14: complete and validate recovery, sync, conflict handling and reopen integrity.
- M15: responsive/mobile, accessibility, performance, memory bounds, errors, migrations and regression coverage. Security review remains a separate outstanding requirement.
- M16: only after M1–15 are complete, wait 30 minutes, then run comprehensive acceptance; fix and rerun. Device access and provider credentials may block specific checks.

## External configuration
See README.md for provider credentials and feature flags. Do not enable paid services, change production credentials or deploy without approval. Record any unverified provider flows as blocked, not passed.

## Resume
Inspect issue #1, PR #2, current branch head and CI. Update the ledger with exact evidence and continue unfinished items. No merge or production deployment without approval.

## Implementation status at 8d1c5ff
Added studio help and keyboard controls (V select, B brush, H pan, K playback, arrows frame step, undo/redo), dynamic FPS display, and full-scene clear across cels. These changes are unverified. The original M6–15 acceptance criteria still require a full feature-by-feature implementation audit; do not mark them complete solely on the basis of these changes. M16 remains gated.

## Export and effects implementation — 23 December 2026
- Scene look presets now apply to raster layers and vector strokes as well as the starter character, through the shared canvas renderer.
- PNG still export now renders at document resolution without workspace overlays, respecting the transparent PNG setting.
- Added sprite-sheet PNG export from a frozen timeline snapshot, with frame-count, dimension and pixel-area limits. Large sheets require smaller dimensions or duration.
- WebM export now uses a frozen timeline snapshot, document-sized canvas and full timeline rather than the work-area loop, and restores the original loop settings afterwards.
- Curved vector fills on blank documents now follow Bézier handles.
- These changes require fresh CI and browser acceptance. They do not establish full M13 or M15 completion. SVG/GIF output, import scope, compositing fidelity and remaining acceptance requirements still need evaluation.

- Raster and vector content now composite in layer stack order rather than drawing all raster content behind all vectors. Blank-document vector rendering also respects parent group visibility and opacity.
- Latest code commit before this ledger: ec8e3730a0d657e0119cb7dd756f5576bdc05e29. No matching workflow run was returned at the time of this update. Browser and device acceptance remains pending.

## Playback correction
Commit 66e0c446c5d6828d26f54579dbec0cfde1079bc5 preserves the final frame at non-loop playback end and bounds audio seek to decoded duration. Fresh CI and interactive verification pending. M6–15 remain partial; M16 remains gated.

## Timeline and mobile continuation — 23 December 2026
- CI run [#507](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51317358954) succeeded at `537108ffc39058389c0dc14ba7b86725775041e8` (before the changes below).
- Shared timeline pointer mapping now drives pose, camera, exposure and audio waveform scrubbing; the waveform previously rounded the normalized position before multiplying by duration. Added boundary tests.
- Bounded ripple duration, replaced the last removed pose key with a valid baseline, and included the tail of decoded audio in waveform bins. Export seeking uses the supplied snapshot duration.
- Added a narrow-screen inspector toggle and close control so rig, layer, mesh, library and project controls are not hidden on mobile. Escape closes the inspector.
- Latest implementation head `55c978ce0fae4d17bacee15591d87bda3ffae25d`: no matching CI run returned at time of writing. Browser/device checks have not been performed. M6–15 remain partial; M16 remains gated. No merge or deployment.


## CI verification refresh — 23 December 2026
- GitHub Actions run [#511](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51317991890) completed successfully on branch head `c88444d5ebfe91d55129adf9e7f550ed764d0b9f`.
- The single `verify` job passed dependency installation, `node --check server/index.js`, `npm test`, `npm run typecheck`, and `npm run build`.
- This supersedes the earlier note that CI for the timeline/mobile continuation was pending. It verifies the automated pipeline at this exact commit, not integrated browser/device workflows or the complete M6–M15 acceptance criteria.
- M6–M15 remain open pending requirement-level integrated verification and gap closure. M16 remains gated; do not start its 30-minute wait until implementation milestones are actually complete. No browser/device acceptance, merge or production deployment is claimed.

## CI verification refresh — 23 December 2026 (run #512)
- GitHub Actions run [#512](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51319269168) completed successfully on branch `craftos/build-2026-12-23`, head `4b203f33089e50266f7e87f28085e6d2faacf7ed`.
- The `verify` job completed successfully: dependency installation, server syntax check, `npm test`, `npm run typecheck`, and `npm run build` all passed.
- This confirms the automated checks for that exact head only. It does not establish browser/device acceptance or complete the integrated acceptance criteria for M6–M15.
- M6–M15 remain open; M16 remains gated until all implementation milestones are genuinely complete and the 30-minute post-build interval has elapsed. No merge or deployment is authorised.


## Lasso edge-intersection hardening — 23 December 2026
- Fixed the vector lasso's segment/edge intersection predicate in `src/drawing.ts`: orientation classification now uses a small floating-point tolerance and explicit collinear on-segment checks instead of exact `=== 0` comparisons.
- Added regression coverage in `tests/scene-document.test.mjs` for outside-to-outside stroke crossings, near-collinear boundary overlap, and a genuinely non-intersecting stroke.
- Implementation commit: [8c99859](https://github.com/skytheemefiele-sketch/CraftOS/commit/8c99859ce25cd10641f0926bdea9a07ad7ff1f03).
- Test commit: [42b7423](https://github.com/skytheemefiele-sketch/CraftOS/commit/42b74238b25a02ded7bee7e5e62c49386d818765).
- CI lookup on the test commit returned no workflow run and no status checks at the time of this checkpoint. The new regression tests are therefore **not yet CI-verified**.
- This closes a narrow numerical robustness defect in the M6 lasso primitive; it does not complete M6 or any milestone's integrated acceptance. M6–M15 remain partial; M16 remains gated. Browser/device interaction and the full creator journey remain unverified.


- Follow-up review tightened the general-position branch to require strict opposite orientation signs; zero-orientation cases are accepted only through the bounded on-segment checks. Added a regression ensuring a collinear extension outside the lasso edge is not selected. Correction commit: [07bfa90](https://github.com/skytheemefiele-sketch/CraftOS/commit/07bfa90ea23ee7038ca32f0cc91b24c3b2f05dd9); regression commit: [f9ea79c](https://github.com/skytheemefiele-sketch/CraftOS/commit/f9ea79cbba929beb952c3fe2c47350d6878027f9). CI for these follow-up commits remains pending.


- GitHub Actions run [#519](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51321063247) was subsequently observed for exact PR head `d6f43b06d1301747b4edc82cf41f27c7cd3e4dfe`. At this checkpoint the `verify` job was in progress: checkout and Node setup passed; dependency installation was running; server syntax, tests, typecheck and build had not yet run. No pass is claimed. The next run should inspect the final result and, if the branch has advanced, check CI for the new head separately.


## CI regression and correction — run #519
- GitHub Actions run [#519](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51321063247) failed in `npm test`: 63/64 passed. The new lasso regression cases passed. The failure was a pre-existing exact floating-point equality in the bone-segment distance test (`0.19999999999999996` compared with `0.2`), not the lasso implementation.
- Corrected that test to use a 1e-12 numeric tolerance in commit [76dbe46](https://github.com/skytheemefiele-sketch/CraftOS/commit/76dbe46d36c47e09bbadab69204d97103bd88056). A fresh CI run on the corrected head is required; no green result is claimed.
- The lasso-specific tests passed in run #519, but the overall test suite did not. Typecheck and production build were skipped after the test failure.


## CI regression correction — 23 December 2026 (run 4)
- Inspected PR head before changes: `b8c9fb9e5e61e87eba4419f47fe7612a38f6a4ee`. GitHub Actions run [#522](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51321284461) failed in `npm test`: 73/74 passed. The failing assertion compared a floating-point segment distance to `0.2` using strict equality; actual was `0.19999999999999996`. Syntax passed; typecheck and build were skipped.
- Corrected the remaining strict comparison to a 1e-12 tolerance in `tests/scene-document.test.mjs`. Commit: [b2bc16e](https://github.com/skytheemefiele-sketch/CraftOS/commit/b2bc16ea5cffded11a546113209d999cea78780d).
- A fresh workflow lookup for the corrected head returned no run at this checkpoint. The fix is committed but **not yet CI-verified**; do not infer a pass.
- M6–M15 remain partial pending integrated acceptance. M16 remains gated. No merge or deployment.
