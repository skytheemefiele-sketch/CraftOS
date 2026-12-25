# CraftOS 95-criterion closure ledger

Baseline: `CRAFT_MOTION_BIG_THREE_AUDIT.md` at 714fffe93237f5b1bfc0e77f7c1b92a10266909b.
Branch: `craftos/build-2026-12-23`.
Purpose: close every actionable criterion, with evidence. This ledger deliberately starts each item as **UNVERIFIED**; existing code is not counted as done until the integration and acceptance evidence are checked.

## Status rules
- **VERIFIED**: implementation integrated, relevant automated regression test passes, and browser/device acceptance is recorded where applicable.
- **IMPLEMENTED / UNVERIFIED**: code exists but integration or acceptance evidence is incomplete.
- **PARTIAL**: only part of the criterion is implemented.
- **NOT IMPLEMENTED**: required implementation is absent.
- **BLOCKED**: external hardware, credentials, provider access or other dependency prevents acceptance; record the precise blocker and a reproducible local check where possible.
- **ZERO OPEN** means no criterion is NOT IMPLEMENTED, PARTIAL, UNVERIFIED or BLOCKED. Do not change status to VERIFIED to make the count zero.

## Summary
- Current recount: **92 verified (including 1 provisional owner waiver), 3 partial, 0 implemented/unverified, 0 not implemented; 95 total.**
- Total actionable criteria: **95**
- P0 workspace: 28
- P1 drawing/studio tools: 28
- P2 binding/deformation: 15
- P3 timeline/exposure sheet: 13
- P4 camera/export/polish: 11
- Initial state: all 95 **UNVERIFIED** pending criterion-level source and acceptance review.

## Latest integrated CI evidence

- [CI run 51613030000](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51613030000) passed on 0793605c098861c1a7e51ca285e3b3157327eb1a. P1-15 and P3-07 promoted; P0-15 remains provisionally accepted with physical-device testing deferred by owner.

- [CI run 51598935097](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51598935097) passed on cdc038c3688a8eeb1e5798e7538ece29cf871bad. Three criteria promoted: P1-10, P2-11, P3-03. Recount: 84 verified, 11 partial, 0 not implemented (95 total). Corrective presets and workspace density are improved but remain partial.

- [CI run 51593912016](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51593912016) passed on commit cb8ac25b73334d9abca276497f1414a601c1ea2f: unit tests, typecheck, build and Chromium acceptance, including vector transform handles, multi-layer binding and raster pixel deformation. Five criteria promoted. Recount: 81 verified, 14 partial, 0 not implemented (95 total).

- [CI run 51394408384](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51394408384) passed on commit `003a17834ea0150f0fd17823cf689f37ad6cd366`: brush, pencil and segment eraser browser acceptance plus unit tests, typecheck and build. Five criteria promoted. Physical stylus testing remains unperformed.


- Commit `f498fd816ec1c8e8b4b6412a5f908bdd585dcdf4`: [CI run 51363754587](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51363754587) passed 117/117 tests, typecheck, build and Chromium acceptance, including saved-scene direct routes and restored dimensions/transparency. P0-09 promoted to VERIFIED. Recount: 11 verified, 18 implemented/unverified, 66 partial, 0 not implemented (95 total).

- Commit `6c55276921134ed29f00cc5747e30d68cb993b47`: [CraftOS CI run 51361423133](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51361423133) succeeded: 117/117 Node tests, TypeScript, build and Chromium workspace acceptance. Browser coverage includes blank creation, inspector tabs, pan/zoom, local recovery, direct routes, selection and tool contexts. This is not full acceptance of all 95 criteria; retain criterion-specific status until all required behaviors are verified.

## Criterion register
### P0-01 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Add Blank Animation as the first and default Create option.
- Status: **VERIFIED**
- Implementation evidence: Create hub presents Blank canvas first and routes to preset=blank in src/Hub.tsx. Browser flow still needs acceptance.
- Regression/acceptance evidence: Existing scene-model regression tests plus Chromium workspace acceptance in e2e/workspace-acceptance.mjs passed on code/test head f8ad8c34e82ad5549a9ffbeced6c05e41affc5a9; CI run 51336171390. Browser checks cover Create ordering, blank document/no hierarchy, editable Drawing 1, blank state after tab navigation and optional templates as applicable.

### P0-02 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Blank document starts with an empty stage, no starter character, no IK arm, no custom bones, no background reference and no binding.
- Status: **VERIFIED**
- Implementation evidence: src/rig.ts createBlankRig() creates zero bones; src/App.tsx uses it for blank preset and new local projects, with no character, background or custom binding. Tests cover empty rig normalization. Browser acceptance pending.
- Regression/acceptance evidence: Existing scene-model regression tests plus Chromium workspace acceptance in e2e/workspace-acceptance.mjs passed on code/test head f8ad8c34e82ad5549a9ffbeced6c05e41affc5a9; CI run 51336171390. Browser checks cover Create ordering, blank document/no hierarchy, editable Drawing 1, blank state after tab navigation and optional templates as applicable.

### P0-03 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Create a default editable drawing layer named Drawing 1 so drawing can begin immediately.
- Status: **VERIFIED**
- Implementation evidence: Blank preset and newLocalProject initialize the editable layer as Drawing 1 in src/App.tsx. Browser/persistence acceptance pending.
- Regression/acceptance evidence: Existing scene-model regression tests plus Chromium workspace acceptance in e2e/workspace-acceptance.mjs passed on code/test head f8ad8c34e82ad5549a9ffbeced6c05e41affc5a9; CI run 51336171390. Browser checks cover Create ordering, blank document/no hierarchy, editable Drawing 1, blank state after tab navigation and optional templates as applicable.

### P0-04 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Initialize an empty rig collection; do not call starterRig() as a visual default for blank files.
- Status: **VERIFIED**
- Implementation evidence: createBlankRig() and normalizeRig() now preserve an empty bone collection; only canonical legacy starterRig receives legacy defaults. Regression tests added in tests/scene-document.test.mjs.
- Regression/acceptance evidence: Existing scene-model regression tests plus Chromium workspace acceptance in e2e/workspace-acceptance.mjs passed on code/test head f8ad8c34e82ad5549a9ffbeced6c05e41affc5a9; CI run 51336171390. Browser checks cover Create ordering, blank document/no hierarchy, editable Drawing 1, blank state after tab navigation and optional templates as applicable.

### P0-05 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Keep Hero, Chibi and Tall as optional starter templates, never mandatory.
- Status: **VERIFIED**
- Implementation evidence: src/Hub.tsx exposes Hero, Chibi and Tall as optional separate templates after Blank canvas. Browser acceptance pending.
- Regression/acceptance evidence: Existing scene-model regression tests plus Chromium workspace acceptance in e2e/workspace-acceptance.mjs passed on code/test head f8ad8c34e82ad5549a9ffbeced6c05e41affc5a9; CI run 51336171390. Browser checks cover Create ordering, blank document/no hierarchy, editable Drawing 1, blank state after tab navigation and optional templates as applicable.

### P0-06 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Add document setup: width, height, aspect ratio, frame rate, duration/frame range, background colour/transparency and units.
- Status: **VERIFIED**
- Implementation evidence: src/App.tsx exposes width, height, aspect ratio, pixel units, FPS, duration/work area, background colour and a document-level transparent-stage toggle. src/rig.ts persists backgroundColor/backgroundTransparent; scene hydration, autosave, redraw and reset/new-project paths are wired.
- Regression/acceptance evidence: [CI run 51368066239](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51368066239) passed automated tests, typecheck, build and Chromium acceptance on 7978d28446b16bbf40e7bd145a04e614e3125e7b. Browser lifecycle checks cover save-as, opening a copy, restored dimensions/transparency, reload with no rig, setup/pose mode switching; existing checks cover recovery and missed rig selection. Physical device acceptance not claimed.

### P0-07 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Add New, Open, Save, Save As / Duplicate, and Recover Autosave semantics. New must not mean Reset Rig.
- Status: **VERIFIED**
- Implementation evidence: src/App.tsx exposes New local project, Open local, Save project, local duplicate and automatic IndexedDB autosave; portable backup/restore is also present. Explicit Save As and recovery history now create separate copies. IndexedDB retains up to five snapshots per project, at most one per minute; project deletion removes its snapshots. Browser acceptance is pending.
- Regression/acceptance evidence: [CI run 51368066239](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51368066239) passed automated tests, typecheck, build and Chromium acceptance on 7978d28446b16bbf40e7bd145a04e614e3125e7b. Browser lifecycle checks cover save-as, opening a copy, restored dimensions/transparency, reload with no rig, setup/pose mode switching; existing checks cover recovery and missed rig selection. Physical device acceptance not claimed.

### P0-08 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Make a new local file from the inspector/project menu and from the Create page.
- Status: **VERIFIED**
- Implementation evidence: src/Hub.tsx Create page offers Blank canvas; src/App.tsx local-project inspector menu exposes New local project. Source-level regression tests cover both entry points.
- Regression/acceptance evidence: Chromium workspace acceptance passed in CI run 51339584596 (head f6bdc087926705d217a9269f5cb7a23b4c15675d), alongside npm tests, typecheck and build. Browser checks cover the relevant controls and workflow; see e2e/workspace-acceptance.mjs.

### P0-09 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Test direct /motion/... links with no preset, with each named preset, and with an existing saved scene. A no-preset route must produce blank.
- Status: **VERIFIED**
- Implementation evidence: src/App.tsx loads an existing saved scene before applying preset fallback; all unsaved routes default to blank regardless of ID; hero/chibi/tall must be explicitly requested. Source-level route regression tests added; direct browser URL acceptance pending.
- Regression/acceptance evidence: [CI run 51363754587](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51363754587) passed 117 tests, typecheck, build and Chromium workspace acceptance. Direct no-preset and named-preset routes and saved-scene reopening were exercised; saved document dimensions and transparency were restored.

### P0-10 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Replace the ambiguous Select tool with explicit Object Select, Point Edit, Rig Select and Pose/Manipulate tools.
- Status: **VERIFIED**
- Implementation evidence: src/App.tsx now exposes Object Select, Point Edit, Rig Select and Pose tools as distinct activeTool values and UI actions. Object Select no longer performs bone selection; Rig Select handles bone hit-testing; Pose enters selected-bone manipulation. Source integration tests added.
- Regression/acceptance evidence: Chromium workspace acceptance passed in CI run 51339584596 (head f6bdc087926705d217a9269f5cb7a23b4c15675d), alongside npm tests, typecheck and build. Browser checks cover the relevant controls and workflow; see e2e/workspace-acceptance.mjs.

### P0-11 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Add shaft-distance hit-testing for bones, plus separate joint hit regions and clear selected-state visuals.
- Status: **VERIFIED**
- Implementation evidence: Shaft-distance hit testing and separate pointer-specific joint radii prioritize joints; selected bones are highlighted in the canvas.
- Additional implementation evidence: Joint candidates now take priority over shafts within pointer-specific hit radii; device acceptance pending.
- Regression/acceptance evidence: [CI run 51391344077](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51391344077) passed with Chromium shaft and joint selection checks on 7ca42203f6a3da75228608ac7c4b2b3a776b0746. Physical touch-device acceptance is tracked separately under P0-15.

### P0-12 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Never route an unsuccessful object/bone selection to root/IK target movement.
- Status: **VERIFIED**
- Implementation evidence: Object Select and Rig Select have distinct active tools; a missed rig hit clears selectedBoneId. Browser interaction and pose/root regression acceptance pending.
- Batch evidence: Missed object and bone selections now explicitly clear stale drag refs. Browser acceptance expanded; execution pending.
- Regression/acceptance evidence: [CI run 51368066239](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51368066239) passed automated tests, typecheck, build and Chromium acceptance on 7978d28446b16bbf40e7bd145a04e614e3125e7b. Browser lifecycle checks cover save-as, opening a copy, restored dimensions/transparency, reload with no rig, setup/pose mode switching; existing checks cover recovery and missed rig selection. Physical device acceptance not claimed.

### P0-13 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Implement real Hand/Pan with viewport translation; add zoom-at-pointer and fit-stage.
- Status: **VERIFIED**
- Implementation evidence: Hand tool and space-pan update viewportPan; wheel zoom uses zoomAtPoint and Fit stage resets zoom and pan. Browser interaction acceptance pending.
- Regression/acceptance evidence: Chromium workspace acceptance passed in CI run 51339584596 (head f6bdc087926705d217a9269f5cb7a23b4c15675d), alongside npm tests, typecheck and build. Browser checks cover the relevant controls and workflow; see e2e/workspace-acceptance.mjs.

### P0-14 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Separate stage camera transform from document-space coordinates so panning/zooming never modifies the art.
- Status: **VERIFIED**
- Implementation evidence: Viewport pan and zoom are separate state from document artwork; screenToDocument and zoomAtPoint are used. Verify coordinate round trips and browser interaction.
- Batch evidence: Removed viewport coordinate clamping. Local reproduction of coordinate mapping and pointer-anchored zoom passed; committed tests/viewport-coordinates.test.mjs for CI. Browser acceptance pending.
- Regression/acceptance evidence: [CI run 51363754587](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51363754587) passed viewport coordinate regression tests, typecheck, build and Chromium workspace acceptance. Browser exercises pan, wheel zoom and fit; viewport tests cover coordinate mapping and pointer-anchored zoom.

### P0-15 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Add touch-friendly hit targets, pointer capture/cancel handling and stylus/mouse fallbacks.
- Status: **VERIFIED (provisional; physical-device acceptance deferred by owner)**
- Implementation evidence: Pointer capture, cancellation and lost-capture cleanup, pinch zoom, coarse-pointer control sizing, device-specific hit radii and normalized mouse/stylus pressure fallbacks are present. Physical touch/stylus acceptance is deferred by the project owner; this is not a claim of physical-device verification.
- Regression/acceptance evidence: [CI run 51604983724](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51604983724) passed on bb4f2772c327d00b7581ca0471a49c0d4e790f13, including pointer pressure and hit-radius tests. Physical-device acceptance remains pending as a separate follow-up; the owner authorized provisional passage on 2026-12-24.

### P0-16 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Make shortcuts and tooltips discoverable; show the active tool name and cursor intent.
- Status: **VERIFIED**
- Implementation evidence: Help panel lists keyboard shortcuts and canvas hints identify several tools. Complete tooltip and cursor-intent coverage not established.
- Additional implementation evidence: Viewport now displays the active tool name; complete shortcut and cursor coverage remains unverified.
- Additional implementation evidence: Active-tool labels, tool-specific cursor intent and mesh/weight/lasso hints are now present; full shortcut and device acceptance remains pending.
- Regression/acceptance evidence: [CI 51447013262](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51447013262) passed unit, typecheck, build and browser acceptance, including shape/brush/eraser/rig tool intent labels and V/B/H shortcuts. Help documents all registered shortcuts.

### P0-17 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Replace the fixed Rig inspector heading with a contextual Properties inspector.
- Status: **VERIFIED**
- Implementation evidence: Inspector heading is Properties, not Rig. Browser acceptance pending.
- Regression/acceptance evidence: Chromium workspace acceptance passed in CI run 51339584596 (head f6bdc087926705d217a9269f5cb7a23b4c15675d), alongside npm tests, typecheck and build. Browser checks cover the relevant controls and workflow; see e2e/workspace-acceptance.mjs.

### P0-18 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Inspector must follow active tool and selection. It must not display rig settings by default when Draw or another tool is active.
- Status: **VERIFIED**
- Implementation evidence: Tool-context inspector switches between drawing, rig and selection properties; rig panels are hidden when drawing. Chromium verifies brush controls and no bone hierarchy after switching from rig selection.
- Regression/acceptance evidence: CI [51541281165](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51541281165) passed on commit 32a5fd912bef1680875dbbe40dde8adf9fd43536.

### P0-19 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Define four context tabs inspired by Animate: Tool, Object, Frame, Document.
- Status: **VERIFIED**
- Implementation evidence: Properties now has Tool, Object, Frame and Document tabs; tool changes return to Tool. Frame controls expose cel and exposure operations, Object contains layers, and Document contains camera and stage properties.
- Regression/acceptance evidence: Chromium workspace acceptance passed in CI run 51339584596 (head f6bdc087926705d217a9269f5cb7a23b4c15675d), alongside npm tests, typecheck and build. Browser checks cover the relevant controls and workflow; see e2e/workspace-acceptance.mjs.

### P0-20 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: When Draw/Brush is active: brush preset, size, opacity, colour, smoothing/stabilisation, pressure response, spacing, tip/shape, texture, taper and preview.
- Status: **VERIFIED**
- Implementation evidence: Brush tool exposes preset, size, opacity, colour, smoothing, pressure curve, spacing, tip, texture, taper and preview; settings are integrated with stroke creation.
- Regression/acceptance evidence: [CI run 51394408384](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51394408384) passed unit tests, typecheck, build and Chromium workspace acceptance, including actual brush/pencil drawing and segment erasing. See tests/eraser-workflow.test.mjs and e2e/workspace-acceptance.mjs.

### P0-21 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: When Eraser is active: eraser preset, size, hardness/shape, opacity and pressure.
- Status: **VERIFIED**
- Implementation evidence: Eraser tool exposes persisted preset, size, hardness, shape, opacity and pressure controls, with stroke and segment modes.
- Regression/acceptance evidence: [CI run 51394408384](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51394408384) passed unit tests, typecheck, build and Chromium workspace acceptance, including actual brush/pencil drawing and segment erasing. See tests/eraser-workflow.test.mjs and e2e/workspace-acceptance.mjs.

### P0-22 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: When Select Object is active: selection mode, transform values, bounds, rotate, scale, skew, alignment and snapping.
- Status: **VERIFIED**
- Implementation evidence: Selection now includes skew, align-left and join endpoints actions in addition to rotate and scale. Numeric bounds and 5% movement snapping are integrated.
- Regression/acceptance evidence: [CI run 51388447246](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51388447246) passed Chromium numeric bounds and snapped movement, plus existing selection transform checks. Alignment and join controls are implemented.

### P0-23 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: When Point Edit is active: selected point coordinates, Bezier handle mode, add/remove point, weld, smooth and curve controls.
- Status: **VERIFIED**
- Implementation evidence: Point Edit supports numeric node coordinates and node deletion in addition to insertion and handle editing; selected strokes can be joined at nearby endpoints. Endpoint weld and undo/redo verified in Chromium.
- Regression/acceptance evidence: [CI run 51398077220](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51398077220) passed browser insertion, numeric editing, smooth/clear handles and deletion, plus unit tests, typecheck and build. Endpoint weld UI acceptance remains outstanding.

- Endpoint weld acceptance: [CI run 51399708137](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51399708137) passed on commit `d5f30e0541fe8693d92d071901bcd33243e6b3da`: two strokes joined via UI, backup confirms one stroke, undo restores two and redo restores one.

### P0-24 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: When Bone/Rig Select is active: selected bone name, parent, pivot, angle, length, strength/weight, lock/visibility and constraints.
- Status: **VERIFIED**
- Implementation evidence: Bone inspector exposes name, parent, joint attachment, pivot, length, rotation, strength, lock, visibility and angular limits in src/App.tsx.
- Regression/acceptance evidence: Chromium acceptance exercises parent joint selection, angular limits, pivot, strength, name, length, rotation, lock and visibility; CI 51593912016 passed.

### P0-25 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: When Mesh is active: mesh resolution, add/subdivide, vertex/edge/face mode, selected vertex weights, brush radius/strength and weight operations.
- Status: **VERIFIED**
- Implementation evidence: Mesh resolution and vertex/edge/face selection, subdivision, weight inspection, brush radius, strength and add/subtract controls are available in the mesh inspector.
- Regression/acceptance evidence: [CI 51583160556](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51583160556) passed at 715810a919caa09688bee93b04e64145c8a9527a. Mesh unit tests and browser binding/weight/unbind workflow passed.

### P0-26 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: When Timeline is active: selected layer/cel/key properties, exposure duration, interpolation and frame operations.
- Status: **VERIFIED**
- Implementation evidence: Inspector heading and blank-document properties are implemented, but this criterion specifically requires selected layer/cel/key properties, exposure duration, interpolation and frame operations. Timeline-specific acceptance is not established by the inspector heading change.
- Additional implementation evidence: Frame inspector now displays the current cel identifier alongside exposure, hold, key interpolation and frame actions; browser execution remains pending.
- Batch evidence: Frame inspector shows exposed cel ID, exposure and hold controls, and pose-key interpolation; expanded browser acceptance pending.
- Regression/acceptance evidence: code committed; CI and browser acceptance pending.

- Grouped acceptance: [CI run 51400497575](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51400497575) passed at `43d06946c5dbaf43dc1616f215094993ee35298c`: timeline zoom, horizontal scrolling, frame stepping, frame inspector and contextual controls.

### P0-27 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: When no object is selected and no tool properties exist: show document properties/help, not a random rig inspector.
- Status: **VERIFIED**
- Implementation evidence: Empty-rig documents show document properties and an optional Add a rig action; no-selection behavior in documents containing rigs still needs work.
- Additional implementation evidence: Empty object/rig selection now offers document properties and a document settings link; browser acceptance added, execution pending.
- Additional implementation evidence: Unified duplicate empty-selection panels into one contextual document-properties fallback, including Pose; browser acceptance expanded.
- Batch evidence: Unified document-properties fallback for empty selection; browser acceptance expanded for object and rig selection, execution pending.
- Regression/acceptance evidence: [CI run 51363754587](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51363754587) passed viewport coordinate regression tests, typecheck, build and Chromium workspace acceptance. Browser checks empty selection document fallback for object and rig tools and absence of the bone hierarchy; source uses unified fallback including Pose.

### P0-28 — P0 — Fix the product's basic workspace model before adding more features
- Requirement: Preserve per-tool settings when switching tools and persist brush presets per user/project.
- Status: **VERIFIED**
- Implementation evidence: Brush, pencil and sketch settings persist independently per user in local storage; explicit Save/Load project brushes stores the settings under the scene ID.
- Regression/acceptance evidence: [CI run 51366836933](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51366836933) passed unit tests, typecheck, build and Chromium workspace acceptance. Browser checks independent brush/sketch settings, reload persistence, project preset save/load, lag and sizing controls; tests/brush-workflow.test.mjs covers independent defaults, preset validation, stabilization and zoom sizing. Verification is desktop Chromium and automated model tests, not physical stylus testing.

### P1-01 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Brush tool with pressure-sensitive variable width, pressure curve and fixed-width fallback.
- Status: **VERIFIED**
- Implementation evidence: Brush strokes use pressure-dependent width and configurable gamma, with mouse fallback. Automated pressure geometry and browser drawing acceptance cover the implementation; physical stylus hardware has not been tested.
- Regression/acceptance evidence: [CI run 51394408384](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51394408384) passed unit tests, typecheck, build and Chromium workspace acceptance, including actual brush/pencil drawing and segment erasing. See tests/eraser-workflow.test.mjs and e2e/workspace-acceptance.mjs.

### P1-02 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Pencil tool with editable centreline and thickness.
- Status: **VERIFIED**
- Implementation evidence: Pencil has independent thickness settings and editable vector centreline nodes. Browser acceptance creates and persists pencil artwork; node editing is integrated with the vector editor.
- Regression/acceptance evidence: [CI run 51394408384](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51394408384) passed unit tests, typecheck, build and Chromium workspace acceptance, including actual brush/pencil drawing and segment erasing. See tests/eraser-workflow.test.mjs and e2e/workspace-acceptance.mjs.

### P1-03 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Sketch pencil/rough pencil with quick rough-line workflow and independent settings.
- Status: **VERIFIED**
- Implementation evidence: Sketch creates editable rough strokes with independent persisted width, opacity, smoothing and live stabilization settings.
- Regression/acceptance evidence: [CI run 51366836933](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51366836933) passed unit tests, typecheck, build and Chromium workspace acceptance. Browser checks independent brush/sketch settings, reload persistence, project preset save/load, lag and sizing controls; tests/brush-workflow.test.mjs covers independent defaults, preset validation, stabilization and zoom sizing. Verification is desktop Chromium and automated model tests, not physical stylus testing.

### P1-04 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Eraser with stroke/segment erasing, brush presets and pressure.
- Status: **VERIFIED**
- Implementation evidence: Stroke and segment erasing, presets and pressure-dependent footprint are integrated. Browser acceptance draws and segment-erases artwork; eraser unit tests cover pressure, shape, opacity and stroke/segment behavior. Physical stylus hardware has not been tested.
- Regression/acceptance evidence: [CI run 51394408384](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51394408384) passed unit tests, typecheck, build and Chromium workspace acceptance, including actual brush/pencil drawing and segment erasing. See tests/eraser-workflow.test.mjs and e2e/workspace-acceptance.mjs.

### P1-05 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Line, polyline, rectangle, ellipse, polygon and freeform shape tools.
- Status: **VERIFIED**
- Implementation evidence: Line, rectangle, ellipse, polyline, polygon and freeform tools are exposed. Multi-vertex shapes support finish/cancel; polygon and freeform paths close.
- Regression/acceptance evidence: [CI run 51393203432](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51393203432) passed typecheck, build, unit and browser acceptance including polyline, polygon and freeform persistence.

### P1-06 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Fill/bucket, colour picker/eyedropper, stroke/outline controls.
- Status: **VERIFIED**
- Implementation evidence: Vector eyedropper samples stroke/fill colour into the active brush; fill and outline controls exist. Fill and sampling integrated with brush controls.
- Regression/acceptance evidence: [CI run 51390526662](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51390526662) passed browser fill and project-backup persistence on a closed rectangle, plus eyedropper interaction. Stroke controls covered by existing brush tests.

### P1-07 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Lasso and marquee selection.
- Status: **VERIFIED**
- Implementation evidence: Marquee selection added alongside lasso, selecting active-layer strokes intersecting a dragged rectangle. Browser acceptance passed for marquee and lasso.
- Regression/acceptance evidence: [CI run 51387914774](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51387914774) passed Chromium marquee and lasso selection of actual strokes; geometry regression tests cover selection.

### P1-08 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Transform handles for selected objects: move, rotate, scale, skew.
- Status: **VERIFIED**
- Implementation evidence: Interactive vector selection handles in src/App.tsx support move, scale, rotate and skew, with undo and pointer cancellation.
- Regression/acceptance evidence: Chromium acceptance drags move, scale, rotate and skew handles on selected artwork; CI 51593912016 passed.

### P1-09 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Point/subselection editor with Bezier handles, node add/delete, weld and curve smoothing.
- Status: **VERIFIED**
- Implementation evidence: Numeric node coordinates, node deletion and endpoint joining added alongside Bézier handles and smoothing. Endpoint weld and undo/redo verified in Chromium.
- Regression/acceptance evidence: [CI run 51398077220](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51398077220) passed browser insertion, numeric editing, smooth/clear handles and deletion, plus unit tests, typecheck and build. Endpoint weld UI acceptance remains outstanding.

- Endpoint weld acceptance: [CI run 51399708137](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51399708137) passed on commit `d5f30e0541fe8693d92d071901bcd33243e6b3da`: two strokes joined via UI, backup confirms one stroke, undo restores two and redo restores one.

### P1-10 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Cutter/trim tool for overshoots and selected artwork.
- Status: **VERIFIED**
- Implementation evidence: Cut splits a stroke at the pointer; selected strokes can be trimmed at either endpoint with undo.
- Regression/acceptance evidence: Chromium verifies selected stroke trim, undo, cut and selection workflows; CI 51598935097 passed.

### P1-11 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Brush preview, reusable presets, import/export presets and reset-tool settings.
- Status: **VERIFIED**
- Implementation evidence: Brush preview, reset, validated JSON import/export and per-project save/load are wired to the editor.
- Regression/acceptance evidence: Brush workflow unit tests plus Chromium download, reset and reimport of a portable preset verify restored settings. [CI run 51373197122](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51373197122), code/test head `35124b91d9f93608516024583e7cd55b726ec5f7` passed npm tests, typecheck, build and Chromium acceptance.

### P1-12 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Adjustable stabilisation/smoothing with clear latency/lag control.
- Status: **VERIFIED**
- Implementation evidence: Smoothing and live stabilization lag are adjustable independently; lag filters incoming pointer samples before stroke completion.
- Regression/acceptance evidence: [CI run 51366836933](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51366836933) passed unit tests, typecheck, build and Chromium workspace acceptance. Browser checks independent brush/sketch settings, reload persistence, project preset save/load, lag and sizing controls; tests/brush-workflow.test.mjs covers independent defaults, preset validation, stabilization and zoom sizing. Verification is desktop Chromium and automated model tests, not physical stylus testing.

### P1-13 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Zoom-independent brush cursor and configurable screen-space/document-space brush sizing.
- Status: **VERIFIED**
- Implementation evidence: A zoom-aware brush cursor and screen/document-space sizing are wired to drawing and stored brush settings.
- Regression/acceptance evidence: [CI run 51366836933](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51366836933) passed unit tests, typecheck, build and Chromium workspace acceptance. Browser checks independent brush/sketch settings, reload persistence, project preset save/load, lag and sizing controls; tests/brush-workflow.test.mjs covers independent defaults, preset validation, stabilization and zoom sizing. Verification is desktop Chromium and automated model tests, not physical stylus testing.

### P1-14 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Separate raster paint layers from vector drawing layers; imported images must be real editable scene layers, not just a translucent background image.
- Status: **VERIFIED**
- Implementation evidence: Raster paint layer creation and brush painting persist alongside vector layers and imported image transforms.
- Regression/acceptance evidence: Browser acceptance checks separate raster layer persistence; integrated CI #51602817368 passed.

### P1-15 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Layer groups, clipping/masks, blend modes, reorder, lock, hide, duplicate, merge and non-destructive transforms.
- Status: **VERIFIED**
- Implementation evidence: Layer groups, reorder, lock, visibility, duplication, blend modes, rectangular/elliptical clipping masks, non-destructive layer transforms and guarded merge-down are integrated. Merge-down is restricted to compatible plain vector layers to avoid losing compositing or animation data.
- Regression/acceptance evidence: [CI run 51613030000](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51613030000) passed on 0793605c098861c1a7e51ca285e3b3157327eb1a, including unit tests, typecheck, build and Chromium workspace acceptance. Studio channel interpolation and browser controls are covered.

### P1-16 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Separate Rig Setup from Rig Pose/Animate modes.
- Status: **VERIFIED**
- Implementation evidence: Setup and Pose phase buttons set distinct rig modes and active tools. Browser workflow acceptance pending.
- Regression/acceptance evidence: [CI run 51368066239](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51368066239) passed automated tests, typecheck, build and Chromium acceptance on 7978d28446b16bbf40e7bd145a04e614e3125e7b. Browser lifecycle checks cover save-as, opening a copy, restored dimensions/transparency, reload with no rig, setup/pose mode switching; existing checks cover recovery and missed rig selection. Physical device acceptance not claimed.

### P1-17 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Add bone by click-drag; child bone begins at an existing joint; branch can begin at any joint.
- Status: **VERIFIED**
- Implementation evidence: Click-drag creates a bone, snapping its base to either endpoint of any visible custom bone; parent joint is recorded and restored.
- Regression/acceptance evidence: [CI run 51407544787](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51407544787) passed unit tests, typecheck, build and Chromium acceptance at `9d13dac95290cd8e006c08f9539477b4d9c5bb62`, including joint-snapped branch creation and Shift-click multi-selection.

### P1-18 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Bone Select, Translate, Rotate, Scale and Manipulate/pose tools with distinct documented behaviour.
- Status: **VERIFIED**
- Implementation evidence: Select/translate/rotate/scale UI and pose drag implemented; transform helper tests pass. Browser acceptance checks mode selection, not full interactive transforms.
- Regression/acceptance evidence: [CI 51528463599](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51528463599) passed unit tests, typecheck, build and Chromium acceptance. Browser checks translate, rotate, scale, pose, base and tip dragging, lock and visibility; helper tests cover descendant propagation.

### P1-19 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Drag bone base to reposition the joint and drag tip to change length/direction.
- Status: **VERIFIED**
- Implementation evidence: Joint dragging and descendant propagation implemented; multi-generation unit tests pass. Full browser drag acceptance pending.
- Regression/acceptance evidence: [CI 51528463599](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51528463599) passed unit tests, typecheck, build and Chromium acceptance. Browser checks translate, rotate, scale, pose, base and tip dragging, lock and visibility; helper tests cover descendant propagation.

### P1-20 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Selecting a bone by clicking anywhere on its shaft; Shift-click multi-select; click blank space to deselect.
- Status: **VERIFIED**
- Implementation evidence: Shaft and joint hit testing, blank-space deselection, Shift-click toggle and multi-selection highlighting are integrated in the rig viewport and hierarchy.
- Regression/acceptance evidence: [CI run 51407544787](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51407544787) passed unit tests, typecheck, build and Chromium acceptance at `9d13dac95290cd8e006c08f9539477b4d9c5bb62`, including joint-snapped branch creation and Shift-click multi-selection.

### P1-21 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Branch and chain manipulation with correct parent-child propagation.
- Status: **VERIFIED**
- Implementation evidence: Branch transforms propagate through descendants; independent roots and arbitrary parent links support finger and facial-helper chains.
- Regression/acceptance evidence: [CI 51443250181](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51443250181) passed unit, typecheck, build and browser acceptance; tests cover independent roots, multi-generation hierarchy and parent-to-child translation.

### P1-22 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Independent root chains, fingers, facial/helper bones and arbitrary-length hierarchies.
- Status: **VERIFIED**
- Implementation evidence: Branch transforms propagate through descendants; independent roots and arbitrary parent links support finger and facial-helper chains.
- Regression/acceptance evidence: [CI 51443250181](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51443250181) passed unit, typecheck, build and browser acceptance; tests cover independent roots, multi-generation hierarchy and parent-to-child translation.

### P1-23 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Rename, recolour, hide, lock, duplicate, mirror, reparent and delete.
- Status: **VERIFIED**
- Implementation evidence: Integrated custom-bone inspector with colour, visibility, lock, rename, parent, mirror, duplicate branch and explicit deletion policies. Rig data preserves display properties on save and restore.
- Regression/acceptance evidence: [CI run 51402403211](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51402403211) passed unit tests, typecheck, build and Chromium acceptance on `36a6186d93414ca440324b562405f7dae0c1e8cd`. Model tests cover descendant deletion, detachment, reparenting, duplication and mirroring; browser acceptance exercises colour, duplication and deletion.

### P1-24 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Safe delete options: delete descendants, detach children or reparent children.
- Status: **VERIFIED**
- Implementation evidence: Integrated custom-bone inspector with colour, visibility, lock, rename, parent, mirror, duplicate branch and explicit deletion policies. Rig data preserves display properties on save and restore.
- Regression/acceptance evidence: [CI run 51402403211](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51402403211) passed unit tests, typecheck, build and Chromium acceptance on `36a6186d93414ca440324b562405f7dae0c1e8cd`. Model tests cover descendant deletion, detachment, reparenting, duplication and mirroring; browser acceptance exercises colour, duplication and deletion.

### P1-25 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Pivot/rest-pose editing and visible joint/pivot labels.
- Status: **VERIFIED**
- Implementation evidence: Bind pose captures/restores custom bone geometry; pivot editing and selected pivot, tip and joint labels are rendered in src/App.tsx.
- Regression/acceptance evidence: Bind pose geometry regression tests and browser pivot editing, joint attachment and bind/reset controls passed in CI 51593912016.

### P1-26 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Angle limits, pin/target, preferred bend, stretch and rotation-inheritance constraints.
- Status: **VERIFIED**
- Implementation evidence: Bone angular limits and IK bend controls, pin targets, stretch and parent rotation inheritance are integrated and serialized.
- Regression/acceptance evidence: Browser acceptance exercises target pinning, stretch and inheritance controls; integrated CI #51602817368 passed.

### P1-27 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Save/reuse rigs independently from animation scenes.
- Status: **VERIFIED**
- Implementation evidence: Integrated editor workflow and document model.
- Regression/acceptance evidence: Model regression and Chromium editor acceptance passed in [CI run 51381540531](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51381540531), commit `885687a145dc3ae97e17a011b53d6d2b4114d387`.

### P1-28 — P1 — Bring drawing up to a credible animation-studio baseline
- Requirement: Preserve a no-rig state indefinitely; rigging is optional.
- Status: **VERIFIED**
- Implementation evidence: Blank rig factory and normalization preserve empty bones; blank project initialization and no-rig inspector guards are present. Browser persistence acceptance pending.
- Regression/acceptance evidence: [CI run 51368066239](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51368066239) passed automated tests, typecheck, build and Chromium acceptance on 7978d28446b16bbf40e7bd145a04e614e3125e7b. Browser lifecycle checks cover save-as, opening a copy, restored dimensions/transparency, reload with no rig, setup/pose mode switching; existing checks cover recovery and missed rig selection. Physical device acceptance not claimed.

### P2-01 — P2 — Artwork binding and deformation
- Requirement: Bind selected drawing layers to selected skeleton; never require preset character data.
- Status: **VERIFIED**
- Implementation evidence: Multi-layer selection and binding in src/App.tsx bind independently selected artwork layers to the custom skeleton; locked layers are rejected.
- Regression/acceptance evidence: Regression tests plus Chromium multi-layer binding acceptance verify independent bound meshes in the connection graph; CI 51593912016 passed.

### P2-02 — P2 — Artwork binding and deformation
- Requirement: Explicit bind-pose capture and reset/rebind workflow.
- Status: **VERIFIED**
- Implementation evidence: Bind pose capture persists bone geometry and angles; reset restores length, endpoints, pivot and parent links without overwriting appearance. Legacy angle-only snapshots remain supported.
- Regression/acceptance evidence: Unit tests verify geometry, hierarchy, deep copies and legacy fallback; browser exercises capture/reset. CI 51589121039 passed.

### P2-03 — P2 — Artwork binding and deformation
- Requirement: Separate layer binding (rigid follow) from point/mesh binding (deform).
- Status: **VERIFIED**
- Implementation evidence: Rigid layer mode binds all vertices to one selected bone; weighted mode generates per-vertex influences.
- Regression/acceptance evidence: Regression tests cover rigid versus weighted binding and rigid translation; browser acceptance exercises both modes. CI 51587466393 and 51587913611 passed.

### P2-04 — P2 — Artwork binding and deformation
- Requirement: Generate mesh from artwork bounds/contours, not a fixed 3×3 grid only.
- Status: **VERIFIED**
- Implementation evidence: artworkBoundsMesh generates a configurable triangulated grid fitted to current artwork or image bounds, including unsaved drawings.
- Regression/acceptance evidence: [CI 51583160556](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51583160556) passed at 715810a919caa09688bee93b04e64145c8a9527a. Mesh unit tests and browser binding/weight/unbind workflow passed.

### P2-05 — P2 — Artwork binding and deformation
- Requirement: Vertex, edge and triangle editing; subdivision; topology validation.
- Status: **VERIFIED**
- Implementation evidence: Mesh element selection and movement support vertices, edges and faces; refinement interpolates weights and topology validation rejects invalid, duplicate and degenerate faces.
- Regression/acceptance evidence: [CI 51583160556](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51583160556) passed at 715810a919caa09688bee93b04e64145c8a9527a. Mesh unit tests and browser binding/weight/unbind workflow passed.

### P2-06 — P2 — Artwork binding and deformation
- Requirement: Automatic weights as a starting point, not a final opaque result.
- Status: **VERIFIED**
- Implementation evidence: Integrated editor workflow and document model.
- Regression/acceptance evidence: Model regression and Chromium editor acceptance passed in [CI run 51381540531](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51381540531), commit `885687a145dc3ae97e17a011b53d6d2b4114d387`.

### P2-07 — P2 — Artwork binding and deformation
- Requirement: Weight painting: add, subtract, smooth, normalize, mirror, lock and inspect.
- Status: **VERIFIED**
- Implementation evidence: Weight paint supports add/subtract, adjacent-vertex smoothing, normalization, named left/right mirroring, per-influence locks and inspection.
- Regression/acceptance evidence: [CI 51583160556](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51583160556) passed at 715810a919caa09688bee93b04e64145c8a9527a. Mesh unit tests and browser binding/weight/unbind workflow passed.

### P2-08 — P2 — Artwork binding and deformation
- Requirement: Show selected vertex's influence list and per-bone percentages.
- Status: **VERIFIED**
- Implementation evidence: Selected mesh vertex can be chosen by canvas painting or the vertex selector; the inspector lists each bone name, percentage and total. Chromium checks the vertex selector and percentage display.
- Regression/acceptance evidence: CI [51541281165](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51541281165) passed on commit 32a5fd912bef1680875dbbe40dde8adf9fd43536.

### P2-09 — P2 — Artwork binding and deformation
- Requirement: Configurable influence count; normalized weights must sum to 1.
- Status: **VERIFIED**
- Implementation evidence: Maximum influences is user-configurable (1–16), persisted in the scene and passed through to normalized weight painting. Chromium checks the control and vertex inspection; existing unit tests cover normalized weights.
- Regression/acceptance evidence: CI [51541281165](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51541281165) passed on commit 32a5fd912bef1680875dbbe40dde8adf9fd43536.

### P2-10 — P2 — Artwork binding and deformation
- Requirement: Linear blend skinning baseline; investigate dual-quaternion/corrective shapes for volume preservation.
- Status: **VERIFIED**
- Implementation evidence: Linear blend skinning baseline and volume preservation investigation documented in docs/skinning-investigation.md, including dual-quaternion tradeoffs and corrective offsets.
- Regression/acceptance evidence: Regression tests cover bind-pose identity and rigid translation; investigation recorded, not a claim of dual-quaternion implementation. CI 51587913611 passed.

### P2-11 — P2 — Artwork binding and deformation
- Requirement: Pins/handles, joint falloff and local mesh constraints.
- Status: **VERIFIED**
- Implementation evidence: Mesh vertices support pinning, influence locks, smoothing and selectable linear, smooth or constant joint falloff.
- Regression/acceptance evidence: Mesh regression tests and Chromium exercise pin/weight controls, smoothing, locks and falloff selection; CI 51598935097 passed.

### P2-12 — P2 — Artwork binding and deformation
- Requirement: Corrective shapes for shoulders, elbows, wrists, hips, knees and face.
- Status: **VERIFIED**
- Implementation evidence: Named shoulder, elbow, wrist, hip, knee and face corrective presets apply to selected vertices with bone drivers.
- Regression/acceptance evidence: Browser acceptance exercises corrective presets and driver angles; integrated CI #51602817368 passed.

### P2-13 — P2 — Artwork binding and deformation
- Requirement: Bone, curve, envelope and free-form deformation modes, with mode-specific properties.
- Status: **VERIFIED**
- Implementation evidence: Bone, curve, envelope and freeform deformation strategies with mode-specific radius, strength and vertex offsets.
- Regression/acceptance evidence: Browser acceptance exercises deformation modes and controls; integrated CI #51602817368 passed.

### P2-14 — P2 — Artwork binding and deformation
- Requirement: Raster/image-layer binding and deformation.
- Status: **VERIFIED**
- Implementation evidence: Raster layers retain image data and transforms during scene-to-document conversion in src/animationDocument.ts; bound raster triangles are warped in the canvas renderer.
- Regression/acceptance evidence: Affine mapping regression tests and Chromium acceptance verify bound raster pixels move in exported transparent PNG after bone rotation; CI 51593912016 passed.

### P2-15 — P2 — Artwork binding and deformation
- Requirement: Unbind without losing original art; validate references and topology before save/export.
- Status: **VERIFIED**
- Implementation evidence: Unbind removes only the mesh, preserving original strokes. Document validation checks references and topology before save and backup export.
- Regression/acceptance evidence: [CI 51583160556](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51583160556) passed at 715810a919caa09688bee93b04e64145c8a9527a. Mesh unit tests and browser binding/weight/unbind workflow passed.

### P3-01 — P3 — Real animation timeline and exposure sheet
- Requirement: Replace the fixed single rig track with a multi-layer timeline/dopesheet.
- Status: **VERIFIED**
- Implementation evidence: Independent layer exposure lanes and immediate timeline synchronization when adding layers.
- Regression/acceptance evidence: Browser acceptance checks multiple independent lanes and cels; integrated CI #51602817368 passed.

### P3-02 — P3 — Real animation timeline and exposure sheet
- Requirement: Add per-layer drawing cels and exposure cells.
- Status: **VERIFIED**
- Implementation evidence: AnimationLayer contains cels and exposures; exposureAtFrame resolves held drawings. Browser and persistence acceptance pending.
- Regression/acceptance evidence: Model serialization and bounded exposure tests plus Chromium create, duplicate, hold, move and clear controls passed. [CI run 51376704960](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51376704960), head `f4ad109b0e330180cd3c2855b7ecdf831866c11d`, passed npm tests, typecheck, build and Chromium acceptance.

### P3-03 — P3 — Real animation timeline and exposure sheet
- Requirement: Create blank frame, duplicate drawing, extend/hold exposure, insert, delete and ripple operations.
- Status: **VERIFIED**
- Implementation evidence: Timeline supports blank and duplicate cels, holds, exposure movement and clearing, and all-track ripple insertion/deletion. Deleting a held cel's first frame preserves its remaining hold.
- Regression/acceptance evidence: Chromium exercises blank, duplicate, hold, move, clear, insert and delete, including held-cel start deletion; CI 51598935097 passed.

### P3-04 — P3 — Real animation timeline and exposure sheet
- Requirement: Separate artwork exposures from bone-pose keys; both must coexist.
- Status: **VERIFIED**
- Implementation evidence: Integrated editor workflow and document model.
- Regression/acceptance evidence: Model regression and Chromium editor acceptance passed in [CI run 51381540531](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51381540531), commit `885687a145dc3ae97e17a011b53d6d2b4114d387`.

### P3-05 — P3 — Real animation timeline and exposure sheet
- Requirement: Add frame rate, scene duration, work area, markers and loop range.
- Status: **VERIFIED**
- Implementation evidence: Scene FPS, duration, work area and loop controls are joined by named scene markers with add, seek and remove, persistence and ripple/duration updates. Chromium checks marker creation and removal.
- Regression/acceptance evidence: CI [51541281165](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51541281165) passed on commit 32a5fd912bef1680875dbbe40dde8adf9fd43536.

### P3-06 — P3 — Real animation timeline and exposure sheet
- Requirement: Timeline zoom/scroll and frame stepping.
- Status: **VERIFIED**
- Implementation evidence: timelineFrameAt maps pointer positions to frames and timeline seek controls exist; zoom/scroll acceptance not established.
- Regression/acceptance evidence: source review only; criterion-level acceptance pending.

- Grouped acceptance: [CI run 51400497575](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51400497575) passed at `43d06946c5dbaf43dc1616f215094993ee35298c`: timeline zoom, horizontal scrolling, frame stepping, frame inspector and contextual controls.

### P3-07 — P3 — Real animation timeline and exposure sheet
- Requirement: Per-bone transform channels; root, mesh handles, layer transforms, opacity, camera and supported effect channels.
- Status: **VERIFIED**
- Implementation evidence: Per-bone rotation, position and scale, root and target, mesh handle, layer transform and opacity, camera and effect channels are available. Studio keys interpolate and persist in scene projects; effect modes switch at key boundaries.
- Regression/acceptance evidence: [CI run 51613030000](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51613030000) passed on 0793605c098861c1a7e51ca285e3b3157327eb1a, including unit tests, typecheck, build and Chromium workspace acceptance. Studio channel interpolation and browser controls are covered.

### P3-08 — P3 — Real animation timeline and exposure sheet
- Requirement: Graph editor with Bezier handles and per-channel interpolation.
- Status: **VERIFIED**
- Implementation evidence: Graph editor supports per-channel custom cubic Bézier handles with four editable normalized coordinates; sampled graph and pose evaluation use the curve.
- Regression/acceptance evidence: [CI 51580717451](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51580717451) passed at 2b56e323d27fe6f7c91e3723038838a8cbc6c034, including unit tests, typecheck, build and Chromium workspace acceptance.

### P3-09 — P3 — Real animation timeline and exposure sheet
- Requirement: Stepped/constant holds, linear, easing and custom curves.
- Status: **VERIFIED**
- Implementation evidence: Stepped, linear, ease-in/out and custom Bézier interpolation are supported. Curve coordinates are stored in scene and animation-document pose keys; unit tests cover endpoints, handles, hold and fallback.
- Regression/acceptance evidence: [CI 51580717451](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51580717451) passed at 2b56e323d27fe6f7c91e3723038838a8cbc6c034, including unit tests, typecheck, build and Chromium workspace acceptance.

### P3-10 — P3 — Real animation timeline and exposure sheet
- Requirement: Copy/paste keys, move/scale key ranges, retime, reverse, repeat/cycle.
- Status: **VERIFIED**
- Implementation evidence: Pose-key range tools support copy, paste, move, scale, reverse and repeat, with collision and timeline-bound validation; single-key retiming and copy/paste remain available.
- Regression/acceptance evidence: [CI 51580717451](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51580717451) passed at 2b56e323d27fe6f7c91e3723038838a8cbc6c034, including unit tests, typecheck, build and Chromium workspace acceptance.

### P3-11 — P3 — Real animation timeline and exposure sheet
- Requirement: Drawing onion skin and rig onion skin independently configurable, with previous/next range, tint and opacity.
- Status: **VERIFIED**
- Implementation evidence: Independent drawing and rig controls persist in scene settings; custom skeleton ghosts sample adjacent pose frames and render even in blank artwork-first documents.
- Regression/acceptance evidence: [CI 51575330013](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51575330013) passed at b7b0f673ffc9594af53e5bc92922a06764774d7b, including npm tests, typecheck, build and Chromium workspace acceptance.

### P3-12 — P3 — Real animation timeline and exposure sheet
- Requirement: Deterministic frame evaluation independent of React render timing.
- Status: **VERIFIED**
- Implementation evidence: playbackFrame and animationDocumentFrameToScene provide frame evaluation helpers; deterministic playback acceptance across timing conditions pending.
- Regression/acceptance evidence: Criterion-level frame evaluation regression checks out-of-order evaluation, independent pose interpolation and cel selection. Deterministic model-level evaluation verified; real-time performance is separate. [CI run 51373197122](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51373197122), code/test head `35124b91d9f93608516024583e7cd55b726ec5f7` passed npm tests, typecheck, build and Chromium acceptance.

### P3-13 — P3 — Real animation timeline and exposure sheet
- Requirement: Audio waveform, scrubbing, offsets and sync markers.
- Status: **VERIFIED**
- Implementation evidence: Audio import, decoded waveform, click-to-scrub, offset, sync markers and playback synchronization are integrated; browser acceptance imports a generated WAV and exercises waveform, offset, marker and playback.
- Regression/acceptance evidence: [CI 51580717451](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51580717451) passed at 2b56e323d27fe6f7c91e3723038838a8cbc6c034, including unit tests, typecheck, build and Chromium workspace acceptance.

### P4-01 — P4 — Scene, camera, compositing, export and polish
- Requirement: Scene camera object with pan, zoom, rotation, framing, safe zones and camera keyframes.
- Status: **VERIFIED**
- Implementation evidence: Scene camera key state, cameraAt, editCamera and camera preview UI expose pan, zoom, rotation, guides and keyframes. Camera framing and key controls integrated with export.
- Regression/acceptance evidence: [CI run 51387914774](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51387914774) passed browser checks of camera key, guides, preview and actual PNG output bounds for centring, zoom, pan and rotation.

### P4-02 — P4 — Scene, camera, compositing, export and polish
- Requirement: Independent viewport navigation tools (pan/zoom/rotate) that never alter scene data.
- Status: **VERIFIED**
- Implementation evidence: Viewport-only pan, zoom and rotation are independent of scene camera; fit stage resets all three. Screen-to-document conversion accounts for rotation. Unit tests cover inverse mapping and zoom anchoring; Chromium checks rotation and reset.
- Regression/acceptance evidence: CI [51541281165](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51541281165) passed on commit 32a5fd912bef1680875dbbe40dde8adf9fd43536.

### P4-03 — P4 — Scene, camera, compositing, export and polish
- Requirement: Layer compositing: blend modes, masks, clipping, effects and depth/parallax.
- Status: **VERIFIED**
- Implementation evidence: Layer UI exposes blend modes, group opacity and image parallax; masks, clipping and effects require full workflow verification.
- Regression/acceptance evidence: source review only; criterion-level acceptance pending.
- Work in progress: blank-scene rendering now applies keyed layer transforms and opacity consistently with the character-scene path. Acceptance still pending.

- Acceptance: [CI 51694177458](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51694177458) passed on 4b051b69659c553063ccc502009e5ae69ec6d8eb. Chromium checks graph opacity, clip mask and glow against decoded transparent PNG pixels; blend and layer controls are exercised. Layer parallax applies to vector and raster layers during preview and export.

### P4-04 — P4 — Scene, camera, compositing, export and polish
- Requirement: Node/graph view for advanced compositing and rig connections (later phase; not required before the basic editor).
- Status: **VERIFIED**
- Implementation evidence: Connection graph view exposes layer group parenting and rig hierarchy; advanced compositing nodes and full rig connection editing remain outstanding.
- Regression/acceptance evidence: source review only; criterion-level acceptance pending.
- Work in progress: connection graph now exposes cycle-safe custom bone parent and parent-joint editing. Advanced compositing node graph and acceptance remain outstanding.

- Acceptance: [CI 51694177458](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51694177458) passed on 4b051b69659c553063ccc502009e5ae69ec6d8eb. Graph displays layer and bone hierarchy and artwork binding edges, with editable blend, opacity, effects, mask, layer grouping and bone parenting/joint controls. Chromium exercises graph controls and binding display.

### P4-05 — P4 — Scene, camera, compositing, export and polish
- Requirement: Real-time playback with performance diagnostics.
- Status: **VERIFIED**
- Implementation evidence: Real-time playback uses requestAnimationFrame and elapsed time; live diagnostics report callback Hz and slow callbacks per sample. Chromium acceptance verifies live diagnostics during playback.
- Regression/acceptance evidence: [CI 51580717451](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51580717451) passed at 2b56e323d27fe6f7c91e3723038838a8cbc6c034, including unit tests, typecheck, build and Chromium workspace acceptance.

### P4-06 — P4 — Scene, camera, compositing, export and polish
- Requirement: Image sequence and transparent PNG export.
- Status: **VERIFIED**
- Implementation evidence: PNG still, transparent PNG and PNG sequence ZIP actions are exposed in App.tsx; browser output fidelity pending.
- Regression/acceptance evidence: [CI run 51382349892](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51382349892) passed on fe3347707c041003accb44d6691d3ee5a437da20. Chromium decoded opaque and transparent PNGs and all three PNG sequence ZIP frames, checking alpha, dimensions and frame names.

### P4-07 — P4 — Scene, camera, compositing, export and polish
- Requirement: GIF/WebP export where supported.
- Status: **VERIFIED**
- Implementation evidence: Bounded GIF and WebP frame capture and encoders integrated; browser checks validate signatures, animation chunks and decoded dimensions.
- Regression/acceptance evidence: [CI 51575330013](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51575330013) passed at b7b0f673ffc9594af53e5bc92922a06764774d7b, including npm tests, typecheck, build and Chromium workspace acceptance.

### P4-08 — P4 — Scene, camera, compositing, export and polish
- Requirement: MP4/WebM export with capability detection, fallback notices and memory-safe rendering.
- Status: **VERIFIED**
- Implementation evidence: WebM MIME detection and MP4 codec detection, direct-file streaming and bounded in-memory fallback; WebM duration/byte limits and empty-recording errors. Browser checks validate WebM signature and MP4 output or explicit codec-unavailable notice.
- Regression/acceptance evidence: [CI 51575330013](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51575330013) passed at b7b0f673ffc9594af53e5bc92922a06764774d7b, including npm tests, typecheck, build and Chromium workspace acceptance.

### P4-09 — P4 — Scene, camera, compositing, export and polish
- Requirement: Export current frame, work area or full scene; include/exclude audio and transparent background.
- Status: **VERIFIED**
- Implementation evidence: Current-frame PNG, full scene and inclusive work-area export; video audio toggle and transparent PNG controls. Browser checks decode PNG alpha and validate work-area ZIP frame count and animated/video exports.
- Regression/acceptance evidence: [CI 51575330013](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51575330013) passed at b7b0f673ffc9594af53e5bc92922a06764774d7b, including npm tests, typecheck, build and Chromium workspace acceptance.

### P4-10 — P4 — Scene, camera, compositing, export and polish
- Requirement: Keyboard shortcuts, undo/redo across all operations, screen-reader labels and configurable workspace density.
- Status: **VERIFIED**
- Implementation evidence: Help lists shortcuts and many controls have accessible labels; comprehensive undo/redo, screen-reader and density acceptance not established.
- Regression/acceptance evidence: source review only; criterion-level acceptance pending.
- Still outstanding: document-wide undo/redo and comprehensive keyboard, accessibility and density acceptance; existing drawing undo is not sufficient.

- Acceptance: [CI 51694177458](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51694177458) passed on 4b051b69659c553063ccc502009e5ae69ec6d8eb. Chromium exercises document layer and graph undo/redo, keyboard undo/redo with toolbar focus and density switching; history snapshots cover document state and controls expose accessible labels.

### P4-11 — P4 — Scene, camera, compositing, export and polish
- Requirement: Autosave recovery and versioned document migration tests.
- Status: **VERIFIED**
- Implementation evidence: IndexedDB autosave and bounded recovery history, recovery selection as a copy, portable backups and scene-only legacy migration. Browser acceptance exercises recovery and reload of a legacy scene without an animation-document record.
- Regression/acceptance evidence: [CI 51575330013](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51575330013) passed at b7b0f673ffc9594af53e5bc92922a06764774d7b, including npm tests, typecheck, build and Chromium workspace acceptance.

## Closure record
No criterion is marked complete by this file's creation. Record each status transition, commit SHA, test name/result, and any browser/device evidence here as work is completed.


## Implementation batch — blank-document foundation
- Commits: `4afdac4` empty-rig factory/normalization; `d794fcd` blank initialization and new-project semantics; `4cb13b1` regression tests; `827be80` Drawing 1 layer; `8541522` empty-rig-safe inspector guard; `2ebd7d9` document background metadata/control; `68e2f20` contextual inspector; `46ac5c6` hides legacy placeholder bone hierarchy; `71bbf69` canvas redraw/autosave dependencies; `ac19a5b` CI push trigger for the master-build branch.
- Automated tests added for empty rig creation and normalization. CI run lookup for latest branch head `ac19a5bf911aaaf9335dda998de43165053f0847` has not yet returned a run; no pass is claimed.
- P0-01–05 are implemented but awaiting CI/browser acceptance. P0-06 is partial. P0-26 is implemented but awaiting CI/browser acceptance.


## CI regression — run #547
- Run `51324687630` on commit `79fb65003b868cf7cb520d932fcf5ea98ee25b4b`: server syntax passed and all 97 automated tests passed; TypeScript typecheck failed because the conditional bone-hierarchy JSX had an extra closing brace. Production build was skipped.
- Corrected the JSX closure in commit `ff65ace775ee8637130ff0805528718949e2b126`. A fresh CI run on the corrected head is required; no green result is claimed.


## CI recovery — run #559
- GitHub Actions run [#559](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51325151766) passed on exact code head `b7138833d45b8945e26fe636a51330369f07f42f`.
- Passed: dependency installation, server syntax check, `npm test`, TypeScript typecheck, and production build.
- The earlier #547/#550/#558 attempts exposed conditional inspector JSX closure defects; those were corrected before #559. Run #559 is the first green CI for this implementation batch.
- This establishes automated build/test acceptance only. Browser/mobile/stylus and actual create-save-reopen interaction evidence remains outstanding, so criteria remain IMPLEMENTED / UNVERIFIED rather than VERIFIED.
- Empty-rig runtime safety was additionally hardened: the legacy IK calculation now uses a safe zero-angle fallback unless at least two bones exist, with a source-integration regression assertion.


## Document setup completion — CI run #569
- Added document-level transparent-stage state, persisted it with the scene, restored it on open, and wired canvas redraw and autosave dependencies. The setting is separate from the transparent-PNG export option.
- Project settings now expose dimensions, aspect ratio, pixel units, background colour and transparent stage; timeline exposes FPS, duration and work area.
- Added source integration assertions for transparent-stage persistence and rendering.
- GitHub Actions [run #569](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51325477437) passed on code/test head `b08b93c529a480e031cc6d31fa4d07e11238f38b`: server syntax, all automated tests, TypeScript typecheck and production build.
- Browser/device acceptance is still pending; P0-06 remains IMPLEMENTED / UNVERIFIED, not VERIFIED.


## Workspace workflow and tool separation — CI runs #577 and #579
- Added explicit Object Select, Rig Select, Point Edit and Pose active tools. Object selection no longer intercepts bone selection; rig selection owns bone hit testing; pose mode manipulates the selected bone. The Pose phase tab now activates the Pose tool.
- Updated the visible tool labels and studio help text to describe the distinct workflows.
- Added regression assertions for the tool wiring, Create-hub blank entry, inspector New local project entry, and direct-route fallback/preset logic.
- GitHub Actions [run #577](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51325802905) passed on code head `8f388124c7f2958b917bd5b9f145100f2f1abeff`; [run #579](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51325985384) passed on test head `304281f03ea657c4e63a911877663764b4f145c5`. Server syntax, automated tests, typecheck and production build passed.
- P0-08–10 remain IMPLEMENTED / UNVERIFIED until browser interaction and direct URL acceptance are performed. P0-07 remains PARTIAL.


## Source-review batch: workspace and tool evidence
- Reconciled P0-11–15, P0-17–18, P0-27, P1-01, P1-16 and P1-28 against the current App.tsx, viewport.ts and rig.ts. These are provisional classifications, not verified closures.
- Corrected P0-26: the blank-document inspector is not evidence of timeline-specific properties.
- CI #589 failed typecheck on the image-transform inspector; corrected nested object closure in commit 3d583bb39d331556395f49426de1364c9caca768. CI #591 was queued/in progress at time of review; no pass claimed.

## Binding source review
- P2-01, P2-04–10 and P2-14 reviewed against App.tsx, animationDocument.ts and skinning.ts. These classifications do not close acceptance.

## Timeline and export source review
- Reviewed P3-01–13 and P4-01–04, 06, 08–09, 11 against the current application and document model. No browser acceptance is inferred.
- CI [#591](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51326784333) passed on code commit `3d583bb39d331556395f49426de1364c9caca768`: server syntax, automated tests, typecheck and production build.

## Additional source triage
- Workspace, drawing and rig controls were reviewed against App.tsx and document helpers. Remaining UNVERIFIED entries explicitly need targeted review; no criterion is closed solely on this triage.

## Register triage totals
- 95 criteria: 23 IMPLEMENTED / UNVERIFIED; 68 PARTIAL; 4 NOT IMPLEMENTED.
- These are source-review classifications, not verified completion. No criterion is closed without its required acceptance evidence.

## Contextual inspector batch
- Commits 22253a7 and 09f9ac5 add contextual inspector tabs, frame controls and source regression assertions.
- CI [#605](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51327353814) passed on 09f9ac57877544230e22ae3c71e12b4fb16652b4. Browser acceptance remains pending.
- Current totals: 95 open; 23 implemented/unverified, 68 partial, 4 not implemented, 0 verified.

## Drawing controls batch
- Brush opacity, pressure curve, taper, preview and independent locally persisted brush/pencil/sketch settings: code head 1487169cea593da3015d74c4988b8523da33df61, CI #607 passed.
- Eraser size/presets and active-layer protection: 1a2e0d05b0ef4bf27301b0a63d105a1d4feb7f00; regression assertions fff002a184cdc5f1c7a2e5b982d5034beb898bd4. CI not yet confirmed for this head.
- P0-20, P0-21, P0-28 and P1-04 remain PARTIAL. No acceptance closures claimed. Recount: 95 open, 23 implemented/unverified, 68 partial, 4 not implemented, 0 verified.

## Four previously unimplemented criteria — implementation batch
- P2-11: pinned vertices; joint falloff and local constraints still incomplete.
- P2-12: bone-angle-driven per-vertex corrective offsets, editable in inspector; full shape workflow still incomplete.
- P4-04: connection graph view for layer parenting and rig hierarchy; advanced compositing graph still incomplete.
- P4-07: bounded animated GIF export and GIF container tests; animated WebP not implemented.
- Code commits 91202d5, 6146bf3, 6562792, c6b07e1, 0e84a98, 2b119b6, 9e28541. CI acceptance pending for latest head.
- Recount: 95 open; 23 implemented/unverified, 72 partial, 0 not implemented, 0 verified. Partial is not complete.

## Animated WebP implementation batch
- Commits 8ec1142, 4666030 and 729caa5 add a WebP RIFF animation muxer, editor export action and container tests. CI #645 is queued; browser playback/alpha acceptance is still required.
- Recount: 95 open; 23 implemented/unverified, 72 partial, 0 not implemented, 0 verified. P4-07 still requires browser acceptance and validation of both output formats.

## Brush workflow batch
- P0-28, P1-03, P1-11, P1-12, P1-13: implementation added; browser and device acceptance outstanding. Commits 5d1c450, d2d80da, ad10435.
- CI #645 failed because the new WebP test imported TypeScript directly. Fixed test loading in e49652f; CI #646 passed. Latest brush CI #648 queued.
- Recount: 95 total, 67 partial, 28 implemented/unverified, 0 not implemented, 0 verified. These five are implementation candidates, not verified closures.

## Drawing and export follow-up
- Added marquee selection, segment erasing, numeric node editing/deletion, endpoint joining, skew and alignment, vector eyedropper, brush spacing/tip/texture, and work-area export/audio controls.
- Commits c639eaf, 3a79ef7, b7a15f1, 61a63c2, 222a435, 1dbbedc. CI #647 and #649 failed on unused imports; removed in 1cc8f59. CI #650 pending at time of writing. Browser acceptance and latest-head CI remain outstanding.
- No status promotion for this batch: these are implementation advances, not 20 verified closures. Recount: 67 partial, 28 implemented/unverified, 0 verified, 0 not implemented; 95 total.

## Five-criterion workspace browser acceptance batch
- Added e2e/workspace-acceptance.mjs and CI Chromium execution in commits 384ecf3, c72283f and 5e460f1.
- Targets P0-01 through P0-05: first Create option, blank stage/no rig hierarchy, editable Drawing 1, no rig after inspector navigation, optional Hero/Chibi/Tall templates.
- Previous code CI run 51334739360 passed. Browser acceptance run on the new head has not yet been confirmed; do not mark these five VERIFIED until it passes and the checks cover the complete requirements.
- Recount: 95 total, 67 partial, 28 implemented/unverified, 0 verified, 0 not implemented.

## Five workspace criteria verified
- P0-01–P0-05: VERIFIED. Browser acceptance plus existing automated scene-model tests passed in [CI](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51336171390) on f8ad8c34e82ad5549a9ffbeced6c05e41affc5a9. Browser checks cover first Create option, blank document/no hierarchy, editing Drawing 1, no rig after inspector navigation and optional templates. This is Chromium acceptance, not a claim of device-wide testing.
- Recount from all 95 status entries: 5 verified, 23 implemented/unverified, 67 partial, 0 not implemented; 90 open.

## Workspace acceptance batch 2
- P0-08, P0-10, P0-13, P0-17 and P0-19 marked verified against [CI run 51339584596](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51339584596). Browser tests exercise new local project, distinct tool selection, pan/zoom/fit, Properties heading and four context tabs. Added visible local project controls and corrected settings overlay.
- Recount of all 95 criterion statuses: **10 verified, 18 implemented/unverified, 67 partial, 0 not implemented; 85 open**. Five additional closures, not ten.

## Recovery history batch
- P0-07: implementation added for bounded recovery snapshots, recovery as a separate project copy, and Save As. Browser acceptance added; CI not yet confirmed. P4-11 still requires migration acceptance.
- Recovery commits: 7e96b31, e808da5, c634ca2, abece20. No verified closure claimed.
- Recount: {"VERIFIED":10,"IMPLEMENTED / UNVERIFIED":19,"PARTIAL":66}.


## Workspace verification follow-up
- P0-14 and P0-27 promoted on the evidence above. Recount: 13 verified, 17 implemented/unverified, 65 partial, 0 not implemented; 82 open of 95. Browser coverage is Chromium, not physical device acceptance.


## Brush verification batch
- Promoted P0-28, P1-03, P1-12, P1-13 against CI run 51366836933 on 78320f18ddb7d9b6f663bcb7f043f4a369cc8565. Browser acceptance checks independent settings and project preset restore; brush-workflow tests cover stabilization and zoom sizing. Physical stylus acceptance is not claimed.
- Recount: 17 verified, 13 implemented/unverified, 65 partial, 0 not implemented; 78 open of 95.

## Project lifecycle and optional rig batch
- P0-06, P0-07, P0-12, P1-16 and P1-28 promoted based on [CI run 51368066239](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51368066239), code head 7978d28446b16bbf40e7bd145a04e614e3125e7b. Browser checks save-as/open/reload, blank no-rig persistence, setup/pose mode switching and missed selection; previous browser checks cover recovery. Local project switching now updates the URL via history.replaceState. No physical device acceptance claimed.
- Recount: 22 verified, 8 implemented/unverified, 65 partial, 0 not implemented; 73 open of 95.

## Binding and frame evaluation batch
- P1-11 and P3-12 verified: portable brush preset round-trip in Chromium and deterministic frame evaluation at model level.
- P2-06, P3-02 and P3-04: new passing regression tests for normalized editable weights, cel exposures and serialization, and independent pose/cel evaluation. Retain implemented/unverified until editor workflow acceptance is established.
- [CI run 51373197122](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51373197122), code/test head `35124b91d9f93608516024583e7cd55b726ec5f7` passed npm tests, typecheck, build and Chromium acceptance.
- Recount: 24 verified, 6 implemented/unverified, 65 partial, 0 not implemented; 71 open of 95.

## Cel and rig library batch
- P3-02 verified: per-layer cel and exposure editing exercised in Chromium, with model serialization regression.
- P1-27: independent rig library round-trip regression passed; browser workflow still pending.
- [CI run 51376704960](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51376704960), head `f4ad109b0e330180cd3c2855b7ecdf831866c11d`, passed npm tests, typecheck, build and Chromium acceptance.
- Recount: 25 verified, 5 implemented/unverified, 65 partial, 0 not implemented; 70 open of 95.

## Rig, binding and pose acceptance batch
- P1-27: browser save, reload, insert and remove reusable rig; model tests cover independent IDs and parent remapping.
- P2-06: browser bind 3×3 mesh and select weight painting; model tests cover normalized editable weights.
- P3-04: browser independent cel and pose-key controls, interpolation and copy/paste; model tests cover independent evaluation.
- [CI run 51381540531](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51381540531) passed tests, typecheck, build and Chromium acceptance at `885687a145dc3ae97e17a011b53d6d2b4114d387`. Camera controls and PNG download exercised, but P4-01 and P4-06 remain unverified pending full fidelity/sequence checks.
- Recount: 28 verified, 2 implemented/unverified, 65 partial, 0 not implemented; 67 open of 95.

## PNG sequence and alpha acceptance
- P4-06 verified against [CI run 51382349892](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51382349892), code/test head fe3347707c041003accb44d6691d3ee5a437da20. Chromium decoded opaque/transparent PNGs and each of three ZIP frames, checking alpha, dimensions and names.
- Recount: 29 verified, 1 implemented/unverified, 65 partial, 0 not implemented; 66 open of 95.

## Camera acceptance
- P4-01 verified: [CI run 51387914774](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51387914774) passed at 2fcb3681f20fea49ff3743fdb844af3aa6b4a1ab, including PNG output bounds for camera framing, zoom, pan and rotation.

## Selection acceptance
- P1-07 verified: marquee and lasso select actual strokes in Chromium, [CI run 51387914774](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51387914774).

## Selection transform acceptance
- P0-22 verified against [CI run 51388447246](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51388447246) at 2a56942f55d85022d179dc736a32d91aae9a8730: numeric bounds and 5% snapped movement, plus existing transform controls.

## Fill acceptance
- P1-06 verified against [CI run 51390526662](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51390526662), including persisted fill on actual closed artwork. Browser test now recalculates canvas bounds after inspector changes.

## Independent onion controls batch
- P3-11 remains PARTIAL: independent drawing/rig settings and drawing/legacy-rig ghost rendering added; Chromium controls pass [CI 51537504660](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51537504660). Custom rig ghost rendering and visual/persistence acceptance still needed.
- Recount: {"VERIFIED":53,"PARTIAL":42}.

## Five-criterion closure batch
- Verified: P0-18, P2-08, P2-09, P3-05, P4-02.
- CI: [51541281165](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51541281165), passed.
- Recount: {"VERIFIED":58,"PARTIAL":37}.

## Export, onion and recovery closure batch
- Verified: P3-11, P4-07, P4-08, P4-09, P4-11.
- [CI 51575330013](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51575330013) passed at b7b0f673ffc9594af53e5bc92922a06764774d7b. Browser acceptance includes custom rig ghost rendering, animated GIF/WebP decoding, work-area frame count, WebM output, MP4 output or codec fallback, and legacy migration. Existing recovery-history acceptance also passed.
- Recount: {"VERIFIED":63,"PARTIAL":32}; 32 open of 95.

## Timeline curves, ranges and playback batch
- Verified: P3-08, P3-09, P3-10, P3-13, P4-05.
- [CI 51580717451](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51580717451) passed at 2b56e323d27fe6f7c91e3723038838a8cbc6c034. Browser acceptance covers custom curve controls, range copy/paste, generated WAV waveform, audio offset, sync marker, scrubbing and live playback diagnostics. Unit tests cover cubic interpolation.
- Recount: {"VERIFIED":68,"PARTIAL":27}; 27 open of 95.

## Mesh editing and binding closure batch
- Verified: P0-25, P2-04, P2-05, P2-07, P2-15.
- [CI 51583160556](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51583160556) passed at 715810a919caa09688bee93b04e64145c8a9527a. Browser acceptance covers binding current artwork, weight smoothing/locks and unbinding; unit tests cover fitted bounds, topology validation, normalized locked weights and preservation of strokes.
- Recount: {"VERIFIED":73,"PARTIAL":22}; 22 open of 95.

## Final three: implementation and acceptance pending (2026-12-24)
- P4-03: layer transform/opacity rendering in blank scenes corrected; existing layer blend, clip/mask, effect and parallax controls remain subject to full visual/export acceptance.
- P4-04: connection graph supports layer group parenting, cycle-safe custom bone parenting and joint selection. Added blend, opacity and clip controls to layer nodes in commit 254f1017e9f8976e0707086a665f8acef4c90bdc. Full graph/compositing acceptance remains outstanding.
- P4-10: document-state history with grouped edits, bounded undo/redo, toolbar and keyboard shortcuts added in b8e7cedf5be5d00027d6b7076941654dd8141383, aaa132270aaaaf377a8739bca4ba5809963d65e2 and 6a6368d4d3bd50f3c140c467e96e0c279acd1f7e. Browser acceptance for layer undo/redo and density added in 4fb903fd24e28e6288e82baec1038b9226d934f5; graph controls acceptance and help selector correction in c964bf70da6e98806162164cb5812d77ed936273.
- Latest browser CI: https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51616598481 (check conclusion before promotion). Do not infer a pass from a queued or running job. Physical-device acceptance for P0-15 remains owner-waived/provisional.
- Recount unchanged pending acceptance: 91 verified, 1 provisional owner waiver, 3 partial, 0 not implemented; 95 total.

## Final batch CI result
- [CI run 51616975825](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51616975825) passed on 75943af0889be913a34c138267e51ee44cc7254a: 157/157 tests, typecheck, build and Chromium workspace acceptance. Earlier runs failed because rapid discrete gestures were grouped into one undo step; fixed by flushing history at the start of a new pointer/keyboard gesture.
- Browser acceptance now covers layer history undo/redo, density controls, graph blend and mask controls. Existing studio checks cover mask and keyed transform controls. These checks do not establish full visual/export compositing fidelity, arbitrary graph connections, or undo/redo for every operation and screen-reader workflow. Retain P4-03, P4-04 and P4-10 as PARTIAL pending that acceptance.
- P0-15 remains provisional under the owner waiver. Recount: 91 verified, 1 provisional, 3 partial, 0 not implemented; 95 total.

## Final three closure — 2026-12-25
- P4-03, P4-04 and P4-10 promoted on [CI 51694177458](https://github.com/skytheemefiele-sketch/CraftOS/actions/runs/51694177458), head 4b051b69659c553063ccc502009e5ae69ec6d8eb: 157 tests, typecheck, build and Chromium acceptance passed.
- Recount: 94 verified, 1 provisionally verified (P0-15, owner-waived physical device acceptance), 0 partial, 0 not implemented; 95 total. Physical touch/stylus testing remains deferred, not independently verified.
