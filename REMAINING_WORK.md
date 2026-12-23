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

## Export and effects implementation — 23 December 2026
- Scene look presets now apply to raster layers and vector strokes as well as the starter character, through the shared canvas renderer.
- PNG still export now renders at document resolution without workspace overlays, respecting the transparent PNG setting.
- Added sprite-sheet PNG export from a frozen timeline snapshot, with frame-count, dimension and pixel-area limits. Large sheets require smaller dimensions or duration.
- WebM export now uses a frozen timeline snapshot, document-sized canvas and full timeline rather than the work-area loop, and restores the original loop settings afterwards.
- Curved vector fills on blank documents now follow Bézier handles.
- These changes require fresh CI and browser acceptance. They do not establish full M13 or M15 completion. SVG/GIF output, import scope, compositing fidelity and remaining acceptance requirements still need evaluation.

- Raster and vector content now composite in layer stack order rather than drawing all raster content behind all vectors. Blank-document vector rendering also respects parent group visibility and opacity.
- Latest code commit before this ledger: ec8e3730a0d657e0119cb7dd756f5576bdc05e29. No matching workflow run was returned at the time of this update. Browser and device acceptance remains pending.
