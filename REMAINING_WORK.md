# Remaining work
Use ACCEPTANCE_CHECKLIST.md and issue #1 as the gate. This is a working queue, not a claim of completion.

## Implementation
- M6: verify vector selection, transforms, node/handle editing and cuts through save/reopen.
- M7: finish reusable artwork organisation and layer operations, including supported blend behavior.
- M8: complete rig setup/pose, constraints, IK, mirror and reusable rigs.
- M9: finish interactive binding, weight inspection/painting, mesh refinement and supported deformation.
- M10: finish exposure/track editing, playback, retiming and graph workflow.
- M11: validate drawing/rig onion skin and audio import, scrubbing and sync.
- M12: validate camera framing, safe zones, parallax and export consistency.
- M13: complete prioritised effects and supported import/export fidelity.
- M14: complete recovery, sync and conflict handling, and reopen/data integrity.
- M15: responsive/mobile, accessibility, performance, memory bounds, errors, migrations and regression coverage. Security review remains a separate outstanding requirement.
- M16: only after M1–15 are complete, wait 30 minutes, then run comprehensive acceptance; fix and rerun. Device access and provider credentials may block specific checks.

## External configuration
See README.md for provider credentials and feature flags. Do not enable paid services, change production credentials or deploy without approval. Record any unverified provider flows as blocked, not passed.

## Resume
Inspect issue #1, PR #2, current branch head and CI. Update the ledger with exact evidence and continue unfinished items. No merge or production deployment without approval.

## Implementation status at 8d1c5ff
Added studio help and keyboard controls (V select, B brush, H pan, K playback, arrows frame step, undo/redo), dynamic FPS display, and full-scene clear across cels. These changes are unverified. The original M6–15 acceptance criteria still require a full feature-by-feature implementation audit; do not mark them complete solely on the basis of these changes. M16 remains gated.
