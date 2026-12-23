# Craft Motion — Consolidated Research Findings & Engineering Backlog

**Research inputs:** `Craft Motion Tool & Feature Audit.docx` and `CRAFT_MOTION_COMPETITOR_CAPABILITY_CATALOG.docx` (both 9 pages).  
**Benchmarks:** Moho Pro, Toon Boom Harmony Premium, Adobe Animate (CC 2025, as identified in the catalogue).  
**Purpose:** Preserve the useful findings from both research reports in one actionable engineering reference. This is a research-derived backlog, not evidence that listed work has been implemented or runtime-tested.

## How to read this document

- **Existing / reported:** the audit says the feature exists in Craft Motion's inspected implementation.
- **Partial:** a narrow implementation exists, but it does not yet provide the full workflow.
- **Missing / defect:** the audit found no implementation or identified incorrect behaviour.
- **Verify:** code or a path exists, but persistence, interaction, browser compatibility or output still needs testing.
- **Adopt:** implement the capability in Craft Motion.
- **Adapt / simplify:** keep the user value but design a smaller browser/mobile-first version.
- **Defer:** useful, but not a prerequisite for the core creator journey.
- **Avoid:** outside current product scope or disproportionately costly.

The two source reports contain product-level inventories and recommendations. They do not constitute a complete command-by-command reverse engineering of every edition of each desktop application. Version/edition-specific details must be checked against the linked official documentation before a feature is promised.

---

# Part I — What the benchmark applications teach us

## 1. Moho Pro

### Drawing and vector construction
- Editable vector points and curves form the basis of vector artwork.
- Point selection and curve editing are separate from freehand drawing.
- Shape creation, welding, fills and outlines are distinct operations.
- Fill tools operate on closed vector shapes; they are not merely a global colour control.
- Drawing and fill behaviour depends on the active layer type.
- Vector brush families include thin, flat and round styles, with profile/randomisation options described in the research catalogue.
- The research also identifies Freehand and Blob brush workflows and vector-style presets.

### Bone authoring, binding and posing
- Bone tools are distinct actions: select bone, translate bone, rotate bone, scale bone and manipulate a connected chain.
- A bone can be created by dragging; connected bones form a hierarchy and child bones follow parent movement.
- Bone manipulation is used to pose a chain; the research notes a distinction between testing the rig at frame zero and creating animation keys later.
- Bind Layer attaches an entire layer to a bone; Bind Points assigns selected vector points to a bone.
- Flexible/region binding and Bone Strength provide different influence behaviours.
- Moho supports automatic and manual weighting workflows, including weight painting and mesh-based influence.
- Special bone/control concepts in the catalogue include pin, target and terrain bones, Smart Bones, angle targets and squash/stretch.
- The catalogue describes IK chains and controls such as target and bend behaviour.

### Layers, camera and workspace
- Layer tools manipulate a layer as a unit rather than editing its vector points.
- Layers can be nested and organised into a stack.
- Camera tools affect the scene; workspace tools pan, scale or rotate the view without moving the artwork.
- Draw and Animate modes separate authoring from animation/posing.
- Tool options are associated with the active tool.

### Craft Motion decisions
- **Adopt:** distinct drawing, fill, bone, layer and workspace operations; vector point editing; whole-layer binding and point-level binding concepts.
- **Adapt:** a simpler mobile-friendly tool family and a manageable set of bone influence controls.
- **Defer:** advanced Smart Bone systems, specialised terrain/control bones and elaborate corrective setups until the core rig is reliable.
- **Key lesson:** do not overload object selection, bone posing and viewport navigation into one pointer handler.

## 2. Toon Boom Harmony Premium

### Workspace and tool organisation
The research identifies separate Tools toolbar, Tool Properties view, Timeline/Xsheet, Camera/Drawing views, Node view, Colour view and layer hierarchy. Less-used tools can be grouped in flyouts while remaining discoverable.

### Drawing, cleanup and vector editing tools
The catalogue's Harmony inventory names the following tool families and functions:
- **Select:** move, scale, rotate and skew selected artwork.
- **Cutter:** separate/remove selected artwork and trim overshoots.
- **Reposition All Drawings:** reposition drawings as a set.
- **Contour Editor:** edit vector contour points and Bezier handles.
- **Centerline Editor:** edit the centreline of a brush stroke.
- **Pencil Editor:** edit pencil strokes.
- **Smooth Editor:** smooth selected drawing contours/strokes.
- **Perspective:** perspective-oriented drawing/editing operations.
- **Envelope:** deform artwork with an envelope-style control.
- **Edit Gradient/Texture:** edit gradient and texture placement/parameters.
- **Brush / Stencil Brush / Pencil / Text / Eraser:** distinct drawing and authoring tools.
- **Paint / Ink / Paint Unpainted / Repaint / Unpaint:** separate colour/ink assignment and cleanup workflows.
- **Stroke / Close Gap:** stroke creation and closing small gaps to make regions fillable.
- **Line / Rectangle / Ellipse / Polyline:** geometric drawing primitives.
- **Colour Eyedropper / Pencil Texture Eyedropper:** sample colour or texture.
- **Drawing Pivot:** adjust drawing pivot/origin.

Brush and pencil properties include presets and options such as size, smoothing, shape and texture; the research notes tablet pressure support. Presets can be saved and reused. Paint and Close Gap support colouring regions even when line art is not perfectly closed.

### Rigging and deformation
- The catalogue distinguishes Bone, Game Bone, Curve, Envelope and Free Form deformers.
- Bone deformers articulate a drawing into sections that can bend, rotate, extend and shorten.
- Curve and Free Form deformers address artwork that should not behave as rigid bone segments.
- Deformer chains are hierarchical.
- Rigging/setup mode edits the resting structure; animation mode uses transform controls to pose/animate.
- Deformation controls can be shown or hidden independently of ordinary selection.
- The research also describes articulation deformers, IK handles, peg parenting, multi-angle deformation, skeleton controllers and weight assignment/painting.

### Timeline, Xsheet and compositing
- Timeline and Xsheet are related but distinct timing surfaces.
- Timeline can expose layers, effects, sound, keyframes, drawing exposures, scene length and frame timing.
- Drawing exposures and function/keyframe channels are visible and editable.
- Empty drawings/cells and held/duplicated exposures are part of the frame workflow.
- Node view represents connections between drawings, transforms, effects, composites, cameras and render outputs.
- Harmony's deformation and node systems are powerful but substantially more complex than Craft Motion's current browser PWA scope.

### Craft Motion decisions
- **Adopt:** distinct rigging/animation modes, a real exposure sheet/dopesheet, tool properties, editable vector contours, cutter/cleanup basics and drawing-vs-keyframe separation.
- **Adapt:** simplified deformers and a mobile-safe layer/transform hierarchy.
- **Defer:** full node-based compositing, advanced multi-angle deformation and production-scale node graphs.
- **Key lesson:** drawing exposures, rig channels, effects and sound are different timeline concepts and should not be represented as one undifferentiated strip.

## 3. Adobe Animate

### Context-sensitive Property Inspector
The catalogue identifies four useful contexts:
- **Tool:** settings for the active tool.
- **Object:** properties of the selected stage object.
- **Frame:** properties of the selected timeline frame.
- **Doc:** document settings.

When a tool has no specific properties, the inspector falls back to document properties rather than showing unrelated rig settings.

### Drawing and selection
- Selection/Pointer works on whole objects.
- Subselection exposes vector points and Bezier handles.
- Lasso creates irregular selections.
- Brush properties include size and custom nib/brush options; smoothing and stage-relative sizing are configurable.
- The wider toolbox includes drawing, shape, paint, eraser, text, transform and camera tools.
- Custom brushes can define nib shape, angle and flatness; pressure and tilt support are described in the catalogue.
- Colour includes alpha and palettes.

### Bone and IK workflow
- Bone tool creates linear and branched armatures.
- Bones can connect symbols/nested movie clips or be added to selected shapes.
- Child bones start at a parent bone's tail; branches can start at an existing joint.
- Selection can target individual bones; Shift-click multi-selects and double-click can select the armature.
- Dragging a bone and dragging its attached instance have different meanings: one changes the bone/branch relationship, the other can reposition/rotate the instance relative to its bone.
- Pose layers hold animation poses on the timeline; key poses can be inserted and interpolated.
- Armature editing and posing are distinct workflows.

### Timeline, documents and publishing
- Document creation exposes document intent/preset and document properties.
- Timeline layers contain frames, frame-by-frame drawings, blank keyframes, keyframes, tweens and motion paths.
- Layer visibility, locking and outline display are explicit.
- Onion skin and frame navigation are first-class operations.
- The catalogue lists Animate outputs including FLA/SWF, HTML5 Canvas, WebGL, SVG, AIR, video and GIF. It also identifies sprite-sheet publishing and motion/classic tween workflows. Legacy formats and export targets are version/edition dependent and must not be treated as Craft Motion requirements by default.

### Craft Motion decisions
- **Adopt:** the Tool/Object/Frame/Document inspector model, explicit document setup, selection/subselection distinction, layer locking, blank frames and explicit pose/exposure workflow.
- **Adapt:** mobile-friendly inspector tabs and simplified transform/pose operations.
- **Defer:** legacy SWF/AIR and full tween/motion-editor parity.
- **Key lesson:** the inspector is part of the tool itself, not an unrelated permanent rig panel.

---

# Part II — Full Craft Motion audit findings

## 4. Document and project operations

### New project / blank document
- **Audit finding:** when there is no saved document, the scene defaults to the Hero preset. The Create page offers Hero, Chibi and Tall, not a genuine blank project.
- **Problem:** users are forced into a predefined skeleton/blockout instead of beginning with their own artwork.
- **Required change:** add Blank Document as the default/first option; retain Hero, Chibi and Tall as optional templates.
- **Acceptance:** blank stage contains no character, rig, IK target, reference image or binding; it has an empty editable drawing layer and opens with a useful drawing tool selected.

### Import/export and asset management
- **Audit finding:** image import (paper scanning), audio tracks and PNG/WebM/MP4 export paths exist. The audit says imported assets do not have a dedicated asset-library surface.
- **Required change:** add an Assets/Project Explorer panel for imported images, audio and reusable project media; handle invalid formats and failed imports explicitly.
- **Acceptance:** imported assets are visible/manageable in the project; exports respect document dimensions and frame rate.
- **Research recommendation:** SVG and GIF export, PNG image sequences, and scoped SVG/PSD import are candidates. PSD fidelity must be explicitly bounded and tested; do not advertise full PSD support without evidence.

### Save/load and persistence
- **Audit finding:** autosave, IndexedDB and Neon cloud sync exist in the inspected project.
- **Open issues:** offline state and conflict behaviour require end-to-end verification; the audit calls for safe handling of version conflicts and no premature overwrite.
- **Required change:** preserve revision-aware conflict detection; offer a clear Keep Local / Keep Cloud resolution and eventually a comparison/merge workflow.
- **Acceptance:** load before autosave can overwrite; cloud revision changes are surfaced; project round-trip preserves scene data and media.

## 5. Canvas navigation and selection

### Select
- **Audit finding:** empty-canvas dragging can move the default rig root or IK target. The detailed source audit says selection hit-testing is limited to custom-bone endpoints rather than full artwork/bone selection.
- **Required behaviour:** clicking a vector object or bone selects it; clicking empty space deselects or starts a marquee according to tool; dragging moves only the selected object/handle.
- **Must not happen:** failed selection must never fall through to moving the preset character root or IK target.

### Pan/Hand
- **Audit finding:** no dedicated true pan implementation; View handling can route into rig movement.
- **Required change:** Hand/Pan tool and/or spacebar+drag; pan translates the viewport only.
- **Acceptance:** pan never changes artwork, bone pose or document-space coordinates.

### Zoom
- **Audit finding:** zoom/touch behaviour needs verification.
- **Required change:** smooth wheel/pinch zoom, zoom-at-pointer, fit-stage and touch gesture separation.
- **Acceptance:** canvas zooms smoothly on supported mouse/touch inputs without moving artwork.

### Inspector context
- **Audit finding:** inspector remains Rig Inspector regardless of active tool/selection.
- **Required change:** implement Tool/Object/Frame/Document contexts, with tool-specific fields and sensible fallback.
- **Acceptance:** changing tool/selection updates properties immediately and does not discard the previous tool's settings.

## 6. Drawing and painting

### Current state from the audit
- Basic freehand vector strokes exist.
- Stroke width and ink colour are global controls.
- No complete brush/pencil preset system, pressure response, smoothing/stabilisation, dedicated eraser, shape family or fill workflow was identified.
- Custom brush shapes/angles and bitmap painting are absent or outside the current basic implementation.

### Required drawing toolkit
1. **Brush/Pen:** adjustable size, colour, opacity, pressure curve, smoothing/stabilisation, variable width and preview.
2. **Pencil:** centreline-oriented editable strokes and distinct pencil settings.
3. **Sketch/Rough Pencil:** fast roughing workflow with independent settings.
4. **Custom brush presets:** at minimum round/square presets; later nib angle, flatness, texture and import/export of presets.
5. **Eraser:** dedicated vector eraser that removes strokes/segments under its tip; configurable size and outline cursor.
6. **Shapes:** line, polyline, rectangle, ellipse, polygon and freeform shape.
7. **Fill:** bucket/flood fill for closed regions; add gap-closing support if required by the fill model.
8. **Colour tools:** colour picker, eyedropper, alpha/opacity, palettes, stroke/fill controls.
9. **Smoothing:** adjustable stabilisation; research references an Animate smoothing slider (0–100) as a useful usability pattern, not a mandatory identical implementation.
10. **Pressure and stylus:** use Pointer Events pressure where available; graceful fixed-pressure mouse/finger fallback. Tilt is optional and device-dependent.
11. **Vector editing:** node/Bezier handles, add/remove point, weld/join, contour editing, smooth, cutter/trim.
12. **Raster:** simple bitmap/image layers and basic paint/erase are a possible V1 simplification; deep Photoshop-style painting is deferred.

### Acceptance tests
- Draw at multiple sizes and opacities; verify pressure changes width when supported and fallback is stable.
- Stabilisation reduces jitter without unusable latency.
- Eraser removes only the intended stroke portions.
- Closed shapes fill correctly; gaps produce understandable feedback.
- Shape tools create editable objects.
- Node editing changes geometry without corrupting other strokes.
- Undo/redo restores drawing, erasing, fills and vector edits.

## 7. Selection, transform and vector editing

- **Current gap:** no robust artwork/stroke selection, lasso/marquee, transform handles, point editor or Bezier handles.
- **Adopt:** object selection and subselection as separate tools; multi-select; bounding boxes; move/rotate/scale/skew; numeric transforms; snapping; alignment.
- **Adapt:** simple mobile transform handles with larger hit targets and numeric inspector fallback.
- **Add later:** cutter/trim, weld, contour/centerline editors and advanced selection modes.
- **Acceptance:** selecting a stroke/object never moves a rig unintentionally; transforms are undoable and persist; point edits preserve path topology.

## 8. Layers, groups, assets and scenes

### Current state
- Basic named layers exist.
- Audit reports create/rename/hide/reorder and opacity controls; swap metadata/groups are partly present.
- The competitor catalogue describes the current layer system as basic and calls for more robust organisation.

### Useful additions
- Layer lock to prevent accidental editing.
- Folders/groups with collapse/expand.
- Group/peg-style transform parent so multiple layers can move as one.
- Layer opacity and standard blend modes (Normal, Multiply, Screen as a practical baseline).
- Duplicate, merge, reorder, rename, hide, lock and non-destructive transform.
- Clipping/mask layers as a later extension.
- Reusable symbols/assets/content library as a later feature.
- Separate multi-scene/master-scene management is not a V1 prerequisite.

### Swap drawings
- Audit reports swap groups/options exist partly.
- Improve naming, sequence organisation, on-stage swap list and keyboard/tap cycling.
- Use for hands, mouth shapes, eyes, props and alternate poses.
- Acceptance: swap selection is predictable, keyed where appropriate, persisted and exportable.

## 9. Rigging, bones and constraints

### Current state
- Custom bone creation exists: drag a line between joints; starting near an existing joint can auto-parent.
- Bone naming, pivot offset and some stage repositioning exist.
- Basic two-bone IK exists for the starter rig.
- Automatic nearest-bone weighting has been added for vector strokes.
- A rudimentary 3×3 vector warp exists.
- Full on-stage bone selection/hit testing, rig modes, multi-select, reparent refinement, full FK/IK switching and advanced constraints are not complete.

### Required bone workflow
- Separate **Rig Setup** and **Rig Pose/Animate** modes.
- Create bones by click-drag; child bone begins at existing joint; branches start at any joint.
- Select by clicking anywhere along bone shaft or joint; support multi-select.
- Distinct Bone Select, Translate, Rotate, Scale and Manipulate/Pose operations.
- Drag base to reposition joint; drag tip to change length/direction; rotate around pivot.
- Maintain parent-child propagation and prevent cycles.
- Rename, recolour, hide, lock, duplicate, mirror, reparent and delete.
- Safe deletion choices: delete descendants, detach children or reparent children.
- Edit pivots/rest pose; show joints, parent links and labels.
- Support arbitrary-length chains, branches, fingers, facial/helper bones and independent roots.
- Constraints roadmap: angle limits, pin/target, preferred bend/pole behaviour, stretch policy and rotation inheritance.
- Save/reuse rigs independently of animation scenes.
- No-rig/blank state must remain valid.

### Binding and skinning
- Current auto-bind is an initial nearest-bone influence assignment for vector stroke points only.
- Manual weight painting is missing.
- Raster/image binding is missing.
- The existing 3×3 warp is only a prototype; it is not a full editable deformation mesh.
- **Adopt:** automatic bind as a starting point plus manual influence inspection/editing.
- **Adapt:** weight brush with add/subtract/smooth/normalise and a simplified influence-range slider; display numeric weights.
- **Later:** mesh subdivision/refinement, pins, per-vertex weights, corrective shapes, volume preservation, alternate meshes and advanced deformers.
- **Acceptance:** a user can draw/import a character, create a connected skeleton, bind it, refine influence and pose joints without visible tearing or detached limbs; source artwork remains recoverable on unbind/rebind.

## 10. Mesh deformation and shape editing

- Current 3×3 warp handles provide a basic vector-stroke warp.
- Add interactive mesh points/pins and subdivision; a 4×4 grid was proposed as a modest next step, but should be chosen based on performance/quality rather than fixed dogma.
- Provide vertex/edge/face or cage editing at a level that works on touch.
- Add Bezier/node editing for vector contours separately from mesh deformation.
- Defer sophisticated multi-angle meshes and Smart Bone corrective systems.
- Acceptance: users can add and drag mesh controls; deformation remains stable and does not destroy the source path.

## 11. Timeline, exposure sheet and animation

### Current state
- Fixed 72-frame rig-pose timeline.
- Keyframe insertion/selection/deletion and four easing modes are reported.
- Basic playback and onion-skin pose previews exist.
- Drawing strokes are static scene data rather than per-frame cels.
- Audio import/playback exists; waveform and frame-sync need verification.

### Required timeline model
- True layer-based drawing cels/exposures, separate from bone/transform keyframes.
- Blank frames, duplicate, insert, delete, extend, hold, ripple and exposure duration.
- Explicit 2s/3s frame holds and exposure-sheet/dope-sheet editing.
- Multi-track timeline with layers, sound, keyframes and drawing exposures.
- Timeline zoom/scroll, frame range, work area, loop, frame rate, markers and frame labels.
- Copy/paste keys, move/scale key ranges, retime, reverse, repeat/cycle and motion reuse.
- Distinguish frame-by-frame artwork from rig pose animation; both can coexist.
- Onion skin controls: previous/next range, number of frames, tint, opacity and independent drawing-vs-rig toggles.
- Graph editor: per-channel interpolation, editable curves and handles; add bounce/elastic presets if useful.
- Deterministic arbitrary-frame evaluation independent of React render timing.

### Tweening decision
- Animate offers classic/motion tweens and shape tweening; the catalogue notes Moho/Harmony use their own pose/deformer approaches rather than direct equivalent shape morph.
- Craft Motion should remain keyframe-centric initially.
- Simple linear pose interpolation may be useful, but full tween/shape-morph parity is low priority and deferred until the timeline/exposure model is sound.

### Acceptance
- Create cels on multiple layers; hold a drawing for selected frames; insert/delete/ripple exposures.
- Set rig keys independently of drawing exposures.
- Adjust onion range and opacity.
- Per-channel easing changes only the intended channel.
- Copy/paste/retime keys without damaging other channels.
- Scrub/play at arbitrary frames and obtain deterministic poses.

## 12. Audio and lip sync

- Current audit reports audio import/playback exists.
- Confirm waveform display, scrubbing, offsets and frame synchronisation.
- At minimum, audio should be visible on timeline and play during preview/export.
- Automated lip-sync is deferred: Harmony phoneme mapping, Animate plugin-based visemes and Moho SoundBone are benchmark capabilities, not V1 blockers.
- Acceptance: imported audio survives save/reopen, timeline scrubbing remains synchronised and supported export includes audio.

## 13. Camera, scene and parallax

- No dedicated animatable camera tool was found in the audit.
- Competitors provide camera/layer workflows; Harmony and Animate have camera layers, Moho has walkthrough camera movement.
- A simple animated 2D camera (pan/zoom/rotation) and safe zones are a future enhancement.
- Parallax/multiplane depth may be useful later for action shots.
- Defer full 3D camera and multi-plane systems until core drawing, rigging and timeline are complete.
- Important distinction: viewport pan/zoom is not a scene camera. Workspace navigation must never change rendered scene motion.

## 14. Effects and compositing

- Craft Motion already has some effects (the audit/status mentions glow/neon).
- Adopt standard layer blend modes: Normal, Multiply, Screen; consider Add where supported.
- Basic blur or colour adjustment may be adapted if inexpensive and performant.
- Harmony's node-based compositing graph is explicitly out of scope for V1.
- Acceptance: blend mode is stored per layer, rendered consistently in preview/export and does not alter source artwork.

## 15. Import, export and production pipelines

### Current state
- PNG image/frame export and MP4/WebM paths exist.
- Audio is included where browser codec/capture paths support it.
- Device/browser codec and performance acceptance remains outstanding.

### Useful additions from the catalogue
- SVG export for vector artwork/short animations where semantics allow.
- PNG image sequence export for frame-by-frame production.
- GIF export as a common lightweight sharing target.
- SVG import and scoped PSD import after parser/fidelity evaluation.
- Sprite-sheet export may be useful for game/asset workflows.
- Game-engine integrations and complex JSON interchange are deferred.
- SWF/AIR are legacy targets and should not be adopted simply for parity.
- MOV/AVI and other container support should only be added if a real user need and reliable browser encoder path exist.

### Acceptance
- Export menu clearly lists supported formats and constraints.
- Frame sequence dimensions, ordering, transparency and frame rate are correct.
- Export output matches timeline duration and audio sync.
- Unsupported codec/device receives a clear fallback, not a false success.
- Large exports use bounded memory/chunking.

## 16. Scripting, extensibility and collaboration

- Catalogue identifies Animate JSFL/JavaScript, Moho Lua on some versions, Harmony scripting and Animate extensions.
- User-authored scripting/plugin systems are **avoid/defer** for current browser PWA scope: security sandboxing, support and compatibility costs are high.
- Harmony database collaboration and Animate Teams are noted in the catalogue; Moho collaboration is described as absent.
- CraftOS cloud sync already exists, but true real-time multi-user editing is explicitly out of V1 scope.
- A reusable asset library and reliable revision conflict handling are more practical first steps than simultaneous co-editing.

## 17. Mobility, input, performance and accessibility

- Craft Motion's mobile-first PWA positioning is a potential differentiator, not a proven competitive advantage yet.
- Pressure should be captured where device/browser Pointer Events expose it; mouse/finger fallback must remain usable.
- Touch gestures must separate drawing from pan/zoom; support pinch and fit-stage.
- Provide touch-friendly targets, tooltips, keyboard shortcuts where available and accessible control labels.
- Use responsive panels and compact/expanded workspace rather than desktop-style docking as a first requirement.
- Performance needs stress tests for many layers, bones, strokes and cels; avoid full-scene redraw on every small edit where possible.
- Use caching, bounded memory and worker offload for expensive geometry/export work.
- Competitor desktop performance statements in the catalogue are contextual, not a target that can be assumed for a mobile browser.

---

# Part III — Prioritised implementation plan

## 18. P0: product model and interaction correctness

1. **Blank document and document setup**
   - Blank is the default; starter characters are optional templates.
   - Add width, height, aspect ratio, FPS, duration/frame range, background/transparency and units.
   - Correct New vs Reset semantics.
2. **Selection and navigation**
   - Separate Object Select, Point Edit, Rig Select and Pose/Manipulate.
   - Bone shaft/joint hit testing; no root/IK fallback.
   - Real Hand/Pan, zoom-at-pointer, fit-stage and touch gesture handling.
3. **Context-sensitive inspector**
   - Tool/Object/Frame/Document contexts.
   - Per-tool controls and persistent per-tool settings.
4. **Minimum credible drawing toolkit**
   - Brush/pen size, colour, opacity, pressure-aware width where supported, smoothing, eraser, basic shapes and fill.
   - Undo/redo for all drawing actions.
5. **Core regression tests**
   - Empty stage, click blank deselect, no accidental rig movement, pan-only viewport transform, inspector context changes, save/reopen.

## 19. P1: core animation studio capability

1. Brush/pencil presets, stabilization, stylus support and shape tools.
2. Vector object selection, lasso/marquee, transforms and Bezier/node editing.
3. Layer lock/folders/groups and standard blend modes.
4. Separate setup and pose modes; full custom bone select/manipulate and safe hierarchy editing.
5. Manual weight inspection/painting and better deformation than a fixed 3×3 prototype.
6. True exposure-sheet/dopesheet with cels, blank frames, holds and independent rig keys.
7. Configurable drawing/rig onion skin and per-channel easing.
8. Audio waveform/scrubbing/frame sync verification.

## 20. P2: production polish and expanded workflows

1. Camera keyframes, safe zones and parallax.
2. Asset library, reusable symbols and project media explorer.
3. SVG/GIF export, PNG sequences, sprite sheets; scoped SVG/PSD import.
4. Mesh subdivision/pins, improved deformers and corrective shapes.
5. Basic blur/colour effects and additional blend modes.
6. Better scene organisation and multi-scene support if validated by user demand.

## 21. Defer or avoid for V1

- Full node-based compositing.
- Smart Bones and sophisticated multi-angle/corrective deformation.
- Automated phoneme lip-sync.
- Full desktop scripting/plugin SDK or arbitrary user scripts.
- Real-time multi-user co-editing.
- Full DAW/audio mixing.
- Legacy SWF/AIR export.
- True 3D/raytraced or complex multiplane camera systems.
- Full Photoshop-grade raster painting.
- Full parity with every specialised Harmony/Moho/Animate tool.

---

# Part IV — Cross-cutting quality requirements

## 22. Undo/redo
The audit found undo/redo limited to drawing stroke history. Expand history coverage to transforms, vector edits, erasing, fill, layer operations, rig hierarchy/pivots, weights, mesh edits, timeline keys/exposures and relevant document operations. Use transactional commands so one user action is one undo step.

## 23. Persistence and schema
- Version the project/document schema and write migrations.
- Test old project opening without data loss.
- Preserve unknown optional fields where possible.
- Ensure autosave starts only after a project has loaded.
- Save/reopen all new entities: tools/presets, layers, cels, exposures, rig, weights, mesh, keys, audio, assets and export settings.
- Conflict handling must never silently overwrite a newer cloud revision.

## 24. Test strategy (engineering tests, not final user acceptance)
- Unit tests: bone hierarchy, cycle prevention, transforms, IK, weight normalisation, deformation, path geometry, fill regions, easing and exposure operations.
- Integration tests: project save/load round trip, migrations, undo/redo, audio sync, export frame sequence, cloud conflict handling.
- Regression tests: blank project, tool switch, selection/pan routing, bone shaft selection, inspector context and accidental root movement.
- Performance tests: large numbers of strokes, layers, bones, mesh points and long timelines; memory and frame-time budgets.
- Browser/device matrix: pressure support, pointer cancellation, touch gestures, WebCodecs/MediaRecorder capability and export fallback.
- Accessibility: keyboard navigation, labels, tooltips and touch-target sizing.

**Important:** engineering CI and targeted automated tests may run while building. The consolidated user/device acceptance cycle remains deferred until the integrated engineering scope is complete, in accordance with `BUILD_POLICY.md`.

## 25. Creator-journey definition of done

A complete Craft Motion release candidate must demonstrate that a creator can:

1. Create a genuinely blank document and choose document settings.
2. Draw original artwork with multiple tools, edit it and organise it into layers.
3. Import media and manage it as project assets.
4. Create an arbitrary skeleton directly over their own artwork.
5. Edit joints, pivots, hierarchy and constraints without breaking the rig.
6. Bind artwork, inspect/refine weights and pose without visible tearing.
7. Animate drawing cels and rig channels together, including holds and onion skin.
8. Edit timing/easing, scrub and play deterministic frames.
9. Add/scrub audio where supported.
10. Save locally, sync to cloud, close/reopen and retain all work.
11. Export a valid animation on supported browsers with honest fallback elsewhere.

---

# Part V — Source-derived backlog versus product decisions

The following are research recommendations, not commitments to reproduce desktop applications feature-for-feature:

| Feature family | Recommendation | Reason |
|---|---|---|
| Blank document / document setup | Adopt, P0 | Core artwork-first entry |
| Tool/object/frame/document inspector | Adopt, P0 | Discoverability and correct context |
| Selection, point edit, pan separation | Adopt, P0 | Prevent destructive interaction |
| Pressure-aware brush, pencil, eraser, shapes, fill | Adopt/adapt, P0–P1 | Minimum drawing credibility |
| Vector node/Bezier editing | Adopt, P1–P2 | Real artwork correction |
| Raster painting | Simplify, later | Useful but deep paint engine is costly |
| Bone setup/pose separation | Adopt, P1 | Correct rig workflow |
| Auto bind + manual weights | Adopt, P1 | Reliable custom character rigging |
| Advanced deformers/Smart Bones | Defer, P2+ | High complexity |
| Layer lock/folders/groups | Adopt, P1 | Safe project organisation |
| Symbols/asset library | Adapt, P2 | Reuse without desktop library complexity |
| Cels/exposure sheet/dopesheet | Adopt, P1 | Frame-by-frame animation foundation |
| Per-channel graph editor | Adapt, P1–P2 | Timing control after timeline foundation |
| Simple tweening | Defer | Keyframe-first product is adequate initially |
| Audio waveform/scrubbing | Adopt/verify, P1 | Useful for acting/timing |
| Automated lip-sync | Defer | Complex and not core |
| Animated 2D camera/parallax | Defer, P2 | Production enhancement |
| Blend modes/basic filters | Adapt, P1–P2 | Useful compositing baseline |
| Node graph | Avoid in V1 | Cost and mobile complexity |
| SVG/GIF/PNG sequence | Adopt, P1–P2 | Practical export formats |
| SWF/AIR | Avoid | Legacy pipeline |
| Game-engine integrations | Defer | Not core V1 workflow |
| User scripting/plugin SDK | Avoid for V1 | Security and support cost |
| Real-time collaboration | Defer | Cloud sync/conflict safety first |
| Mobile input/performance | Adopt as core quality bar | Product positioning depends on it |

---

# Part VI — Research caveats and evidence discipline

1. The implementation audit is a source inspection. It explicitly distinguishes source-confirmed findings from runtime/device verification. Do not describe an item as tested merely because a code path exists.
2. The competitor catalogue summarises capabilities from official documentation and product materials. Some features vary by product edition/version; verify current official documentation before locking implementation details.
3. Desktop feature parity is not the goal. Craft Motion is a React/TypeScript browser PWA with mobile-first interaction and performance constraints.
4. A feature listed as “present” in the audit may still be partial, unintegrated or unverified end-to-end. The current build status and source code remain the implementation truth.
5. Do not mark a research recommendation complete when it is merely documented. Update the implementation ledger only after code, tests and relevant integration evidence exist.
6. The reports propose both a compact first release and later advanced capabilities. Preserve this sequencing; do not turn every competitor feature into a V1 blocker.

## Related repository documents
- [Big Three source audit and repair checklist](./CRAFT_MOTION_BIG_THREE_AUDIT.md)
- [Craft Motion engine requirements](./CRAFT_MOTION_ENGINE_SPEC.md)
- [Live build status](./BUILD_STATUS.md)
- [Product/build plan](./PLAN.md)
- [Build policy and locked delivery decisions](./BUILD_POLICY.md)
