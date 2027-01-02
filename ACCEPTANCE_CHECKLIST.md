# CraftOS acceptance checklist

> **Current status:** This is a dated historical checkpoint/template. The canonical, up-to-date implementation inventory, verification evidence, billing policy and remaining completion gates are in [CRAFTOS_MASTER_STATUS_AND_COMPLETION_PLAN.md](CRAFTOS_MASTER_STATUS_AND_COMPLETION_PLAN.md). Use that document for current platform status; retain this file only for its original acceptance requirements and historical evidence.

## Current acceptance checkpoint — 25 December 2026

This checkpoint supersedes historical milestone statuses below, not the requirements themselves. See [RELEASE_READINESS.md](RELEASE_READINESS.md) for platform-wide gates. The studio ledger records 94 verified criteria and one provisional physical-device criterion (P0-15), with zero partial or unimplemented criteria. This is not full platform acceptance. CI run [51694542181](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51694542181) passed at code head 67cf1431c10c0f3639b7d109508620e8bb52f4c2, including browser workspace acceptance. M16 is not declared complete: physical device, provider and platform-wide acceptance remain outstanding. Historical M1–M15 notes below describe earlier checkpoints.

Source of truth: issue #1, PR #2, CRAFT_MOTION_ENGINE_SPEC.md, CRAFT_MOTION_RESEARCH_BACKLOG.md, CRAFT_MOTION_BIG_THREE_AUDIT.md and original research documents. This ledger supplements, not replaces, those requirements.

## Rules
Statuses: Not started / Partial / Implemented / Verified / Blocked. Verified requires integrated behavior, evidence at an identified commit, and applicable acceptance checks. CI alone does not establish browser/device acceptance. External configuration is not a substitute for implemented integration; document untested provider behavior. Never mark a milestone verified with unmet requirements. Record evidence and gaps at each checkpoint.

## Milestone ledger
- M1 Engineering review: implementation and CI verified per issue #1; engineering review document is evidence.
- M2 Core architecture: implemented, CI verified on earlier head; recheck current head and document migration/restore coverage.
- M3 Documents/projects: implemented, CI verified on earlier head; local/cloud round-trip acceptance pending.
- M4 Canvas/navigation: implemented, CI verified on earlier head; mobile/stylus acceptance pending.
- M5 Drawing toolkit: implemented, CI verified on earlier head; device acceptance pending.
- M6 Selection/vector editing: Partial. Selection, multi-select, lasso, transforms, node/Bezier editing and cutting require integrated interaction and regression evidence.
- M7 Layers/assets: Partial. Verify create/group/reorder/lock/visibility/duplicate/blend and reusable artwork library workflows.
- M8 Rigging: Partial. Verify setup/pose, bone authoring/editing, hierarchy, constraints, IK, mirroring and reusable rigs.
- M9 Binding/deformation: Partial. Verify auto-binding, weight inspection/editing/painting, mesh refinement and deformation across supported artwork types.
- M10 Timeline: Partial. Verify independent cels, blank/held exposures, track/frame operations, playback, timing, rig keys, retiming and graph editing.
- M11 Onion/audio: Partial. Verify drawing and rig onion skin, import, waveform, scrubbing, offset and synchronized playback.
- M12 Camera: Partial. Verify distinct camera/viewport, keyed framing, safe zones, parallax and export.
- M13 Effects/import/export: Partial. Verify prioritized effects/compositing, supported import formats and actual output fidelity for stills, sequences and video/audio.
- M14 Persistence/backend: Partial. Verify autosave, local/cloud sync, assets, conflict recovery, reopen and data integrity.
- M15 Hardening: Partial. Verify responsive/mobile, accessibility, performance, memory bounds, errors, migrations and regression coverage. Record any security review requirement separately as pending.
- M16 Final acceptance: Gated. M1–15 complete, then 30-minute interval, full automated and supported browser/device acceptance, defect fixes and reruns. Record unavailable access explicitly; do not claim device acceptance without evidence.

## Evidence required per requirement
Requirement ID and source; implementation paths; integration path; automated test and result; browser/device evidence where applicable; exact commit SHA; status and remaining gaps. Expand this ledger into individual sub-requirements as the audit proceeds.

## Baseline
Earlier CI run 51294560177 passed at 6a2e996ec1ddcd7cc1bd2fb71a1bbc883c721c80. Subsequent timeline graph, key editing and onion changes require fresh CI. Earlier results do not verify later commits. No final acceptance, merge or production deployment authorized by this ledger.

## CI regression checkpoint
- PR head 0715d63d2aef5b232d199f08385db8e249ef275c: CI run 51300344934 failed npm test (45/46 passed); channel easing lost on legacy scene restore. Typecheck/build not verified in this run.
- Fix c924bfcfe5f3a133e9a47a5d3a431a88aa964916 restores channelEasing in animationDocumentToScene. Fresh CI required; do not mark verified until observed.
- M6–15 remain open and M16 gated. Expand requirement-level evidence as implementation continues.

## Latest implementation pass — 23 December 2026
- Previous head 12bc0638d8ace3c973d34df8e08e46d899cb70bb: CI run 51300561435 passed. This does not verify the newer changes.
- Cloud reopen now restores camera keys, audio offsets and sync markers.
- Added stepped/hold interpolation, pose-key copy/paste and work-area/loop controls.
- Corrected document merge so deleted/retimed pose keys do not reappear and edited layer metadata persists.
- Snapshot current artwork before seeking, playback and timeline cel operations; PNG sequence and MP4 export use a snapshot of pending edits. Added regression tests for merge and motion easing.
- Code head 6bd566e52021a47d6929163f83efc41ce6380d0e: fresh CI not yet observed. These changes are not browser/device-accepted. M6–15 remain partial; M16 remains gated. See REMAINING_WORK.md for outstanding requirements.

## Cloud and recovery checkpoint
- Cloud reopen now restores camera keys, audio offset and sync markers; project identity is retained when saving the reopened multi-cel document.
- MP4 export uses a frozen document snapshot and restores the layer state.
- Portable project backup includes scene metadata and the complete animation document. Restore validates the document and creates a new local project identity. Tests added in tests/scene-document.test.mjs.
- Local duplicate/delete now use atomic paired scene/document operations. Failed local hydration pauses autosave rather than overwriting a potentially damaged document.
- Latest implementation commit before this ledger: a7e4be99df95183ac3753ae7ec931547771be5b7. No CI run was returned for this head at the time of this checkpoint. These changes are not yet verified.
- M6–15 remain partial; M16 remains gated. Browser/device acceptance and live provider checks are not complete.
