# Craft Motion — Professional Animation Engine Requirements

> Current status (25 December 2026): Historical limitations and milestones below describe earlier checkpoints. For the current studio criterion record see [CRAFTOS_95_CRITERIA_LEDGER.md](CRAFTOS_95_CRITERIA_LEDGER.md); for platform-wide acceptance and external blockers see [RELEASE_READINESS.md](RELEASE_READINESS.md). The studio ledger records 94 verified and one provisional physical-device criterion, P0-15. Public launch is not yet cleared.


Status: requirements and acceptance contract; not a claim that these capabilities are implemented.

This document expands the Craft Motion requirements in `PLAN.md`. The target is a capable 2D character-animation product informed by professional workflows in Moho, Toon Boom Harmony, and Adobe Animate. It is not a promise of feature parity with those mature products.

## Product rule

A creator must be able to start with a blank document, draw or import their own artwork, construct a custom skeleton on that artwork, bind and refine deformation, animate it, and export a finished shot. Preset characters are onboarding examples only; they must never be the only route into rigging.

## 1. Drawing and artwork

- Pen, pencil, brush, airbrush, eraser, line, polyline, rectangle, ellipse, polygon, fill, eyedropper, selection, lasso, transform, hand/pan, and zoom tools.
- Stylus pressure where Pointer Events exposes it; graceful fixed-pressure touch/mouse fallback; optional tilt where available.
- Stabilization with adjustable lag/smoothing, velocity taper, spacing, brush shape/texture, opacity, size, pressure curves, and zoom-independent screen-space cursor feedback.
- Vector paths with editable nodes/handles and raster paint layers; preserve original source artwork on import.
- Import transparent PNG/WebP/JPEG and SVG. PSD support must be explicitly scoped and fidelity-tested before being advertised.
- Multi-layer artwork with groups, clipping/masks, lock, opacity, blend modes, reorder, rename, duplicate, merge, and non-destructive transforms.
- Undo/redo must cover drawing, transforms, rig editing, weights, timeline edits, and layer changes.

## 2. Custom skeleton authoring

- Add bones by dragging from a start joint to an end joint on the stage; add child bones by starting at an existing joint.
- Create arbitrary-length hierarchies, branches, fingers, facial bones, helper bones, and independent root chains.
- Select, move, rotate, scale, rename, recolor, hide, lock, duplicate, reparent, mirror, and delete bones.
- Enforce acyclic parent graphs; offer safe delete-child / detach-child behavior.
- Edit pivots and bind pose; display joint handles, bone labels, parent links, and selection state.
- Save reusable skeletons and character rigs independently of animation scenes.
- Provide bone constraints: angle limits, pin/target, preferred bend, stretch policy, and optional rotation inheritance.

## 3. Binding and deformation

- Bind selected artwork/layers to a skeleton without requiring a preset character.
- Generate an initial mesh from artwork bounds/contours, allow manual mesh refinement, and expose vertex/edge/triangle editing.
- Automatic nearest-bone weights are a starting point only; provide paint-add, paint-subtract, smooth, normalize, mirror, lock, and per-vertex influence inspection.
- Normalize weights and support a configurable influence limit per vertex.
- Support linear blend skinning initially; investigate dual-quaternion or corrective deformation for volume preservation where it materially improves joints.
- Add pins/handles, local mesh constraints, joint falloff, and corrective shapes for elbows, knees, shoulders, hips, and facial regions.
- Validate topology, zero-area triangles, missing bones, unnormalized weights, and invalid references before save/export.
- Provide an explicit unbind/rebind workflow that preserves source artwork.

## 4. Animation and timeline

- True frame-by-frame cels per layer, exposure holds, blank frames, duplicate/extend/insert/delete/ripple operations, and multi-track dopesheet.
- Separate artwork exposures from bone-pose keyframes; allow both to coexist in one shot.
- Timeline zoom/scroll, frame range, work area, playback loop, frame-rate selection, markers, and frame labels.
- Keyframe transforms for bones, root, mesh handles, layer transforms, opacity, camera, and supported effects.
- Graph editor with editable Bezier handles, per-channel interpolation, stepped/constant holds, and easing presets.
- Onion skins for drawings and rigs with previous/next range, tint, opacity, and independent enablement.
- Deterministic playback/render evaluation at arbitrary frame numbers; playback must not depend on React render timing.
- Copy/paste keys, move/scale key ranges, retime, reverse, repeat/cycle, and motion reuse.

## 5. Character and scene tools

- IK/FK switching per chain, multi-bone IK, pin/target controls, pole vectors/preferred bend, stretch settings, and stable solver behavior.
- Swap sets for hands, mouths, eyes, and props; control-bone selection and keyed swap changes.
- Camera framing, pan/zoom/rotation, safe zones, parallax layers, and camera keyframes.
- Audio tracks with waveform preview, scrubbing, offsets, and sync markers.
- Stage preview, real-time playback, frame stepping, play/pause, loop, and performance diagnostics.

## 6. File, performance, and reliability

- Versioned document format with migration tests; preserve unknown optional fields when possible.
- Autosave with crash-safe writes and recovery; local-first IndexedDB; explicit cloud conflict handling.
- Large projects must use bounded memory, lazy cel loading, render caching, and worker offload for expensive geometry/encoding.
- Export image sequence, transparent PNG, animated GIF/WebP where supported, and MP4/WebM with capability detection and honest fallback messaging.
- Accessibility: keyboard shortcuts, touch targets, screen-reader labels for controls, and configurable workspace density.
- Engineering tests: geometry/IK, hierarchy invariants, weights, deformation, exposure editing, undo/redo, serialization/migrations, deterministic frame rendering, export capability handling, and performance budgets.

## 7. Definition of done — creator journey

A release candidate cannot pass the Craft Motion gate until a user can:

1. Open a blank project and draw a multi-part character with multiple tools.
2. Import artwork and organize it into editable layers.
3. Add an arbitrary custom bone chain directly over their own drawing.
4. Add branches and extra bones, reparent them, and edit pivots without breaking the hierarchy.
5. Bind the drawing to the skeleton, inspect and paint weights, and see smooth deformation while posing.
6. Animate both the drawing cels and the rig across multiple frames with holds and onion skin.
7. Edit timing in the dopesheet/graph editor, play back deterministically, save, close, reopen, and retain all work.
8. Export a valid animation on supported browsers, with clear fallback behavior elsewhere.

## Current known gap

The studio still uses the legacy starter-rig-oriented scene model and freehand stroke data, with a 3x3 drawing warp and generated two-bone strip skinning helper. A first custom-bone authoring slice is now wired into the studio and persisted with the existing rig: drag to create a bone, snap child bones to nearby endpoints, select/delete from the hierarchy, edit name/rotation/length, reparent without allowing a descendant cycle, and propagate parent pose changes to child joints. An initial auto-bind option assigns nearest-four-bone influences to vector stroke points and deforms the strokes as the custom skeleton is posed; the binding toggle persists with local/cloud scenes and exports. This is an early approximation, not professional skinning: manual weight painting/inspection, mesh editing, raster binding, corrective shapes, volume-preserving deformation and custom-bone keyframe channels remain unimplemented. The new `src/animationDocument.ts` v2 model remains an internal foundation not yet migrated into persisted projects. Do not mark the full creator journey as implemented until binding, deformation, animation, save/reopen and export work end to end.


## Product benchmark audit

The detailed Moho, Toon Boom Harmony and Adobe Animate comparison, current source findings, and prioritised repair/acceptance checklist are maintained in [CRAFT_MOTION_BIG_THREE_AUDIT.md](./CRAFT_MOTION_BIG_THREE_AUDIT.md). Treat its P0 workspace repairs (blank documents, correct selection/navigation semantics, and context-sensitive properties) as prerequisites to expanding the feature surface.


## Consolidated research findings and implementation backlog

The complete feature-by-feature synthesis of the uploaded Craft Motion implementation audit and the Moho / Toon Boom Harmony Premium / Adobe Animate capability catalogue is maintained in [CRAFT_MOTION_RESEARCH_BACKLOG.md](./CRAFT_MOTION_RESEARCH_BACKLOG.md). It records benchmark workflows, current implementation findings, tool families, adopt/adapt/defer/avoid decisions, priorities, acceptance criteria, persistence requirements and test strategy. Use it alongside the source-level [Big Three audit](./CRAFT_MOTION_BIG_THREE_AUDIT.md); neither document is evidence that a feature has shipped or passed device acceptance.
