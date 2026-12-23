# Craft Motion — Big Three Product Audit & Repair Checklist

**Audit date:** 23 December 2026  
**Benchmarks:** Moho, Toon Boom Harmony Premium, Adobe Animate  
**Purpose:** Convert Craft Motion's own requirements into a concrete, testable repair backlog. This is a documentation and source-code audit, not a claim that every workflow has already been browser-tested.

## Executive finding

Craft Motion currently behaves more like a preset character-rigging demo than a general-purpose 2D animation studio. The current source confirms several basic product-model problems:

1. A new scene with no saved document defaults to the Hero preset. The Create page offers Hero, Chibi and Tall only. There is no genuine blank-document choice.
2. The left toolbar exposes only Select, View, Draw, Mesh and Bone. There is no full drawing, vector-editing, paint/fill, shape, text, eraser, lasso or camera toolset.
3. Select is not a normal artwork-selection tool. It only hit-tests endpoints of custom bones; otherwise it falls through to dragging the preset character's root or IK target. It cannot select or transform strokes, shapes, layers or preset bones.
4. View is not a true pan tool. Its pointer handling falls through to the same root/target rig movement path.
5. The right inspector is permanently titled Rig inspector and displays rig hierarchy and settings even when the user selects Draw or Mesh. Tool-specific settings are not the primary inspector context.
6. Brush controls are global Ink colour and Size controls in the top toolbar. Drawing is a single freehand vector-stroke path, not a brush/pencil system with presets, pressure, smoothing, shape/texture and per-tool options.
7. The timeline is a fixed 0–72-frame rig-pose strip. It is not a layer-based exposure sheet/dopesheet with independent drawing cels, holds, blank frames, insert/duplicate/ripple operations and per-channel editing.

These findings are confirmed from the current source inspected for this audit. They are not guesses about what the live browser does.

## Status key

- [ ] NOT BUILT — no implementation in the inspected source.
- [ ] BROKEN / MISWIRED — a visible control does not perform the action its label implies.
- [ ] PARTIAL — a narrow prototype exists, but not the documented workflow.
- [ ] VERIFY — implementation exists but needs interaction, persistence and regression tests.
- [x] PRESENT — source contains an implementation path; still subject to acceptance testing.

---

# 1. Benchmark findings: what the Big Three teach us

## 1.1 Moho

Moho organises tools by what they act on: Draw, Fill, Bone, Layer, Camera and Workspace. A bone tool acts on skeletons; a layer tool acts on layers; camera and workspace tools change the view rather than moving character bones.

### Drawing and vector editing
- Vector artwork is built from editable points and curves.
- Point selection, curve editing, shape creation, freehand drawing, welding and fill/outline workflows are separate operations.
- Fill tools create/edit fills and outlines on closed vector shapes; they are not merely colour swatches.
- Drawing and fill tools are context-aware and depend on the active layer type.

### Bone authoring and posing
- Select Bone selects a specific bone.
- Translate Bone repositions the base or tip; dragging the tip changes length and direction. Child bones move with the parent.
- Rotate Bone rotates one bone around its base.
- Scale Bone changes bone length during animation.
- Manipulate Bones poses a whole connected chain; at frame zero it can test the rig without committing a pose, and at later frames it creates animation keys.
- Bind Layer attaches a whole layer to a bone; Bind Points assigns selected vector points to a bone.
- Flexible and region binding provide different deformation behaviour; Bone Strength controls influence regions.

### Layers, camera and workspace
- Layers have distinct types and can be nested/grouped.
- Layer tools transform the layer, not artwork points.
- Camera tools affect the whole scene; workspace tools pan/scale/rotate the view without modifying artwork.
- Tool options appear for the currently active tool.

**Craft Motion implication:** do not overload one Select tool with rig posing, artwork selection and viewport movement. Separate selection, object transforms, point editing, bone setup, bone posing, camera and workspace navigation.

## 1.2 Toon Boom Harmony Premium

Harmony separates the Tools toolbar, Tool Properties view, Timeline/Xsheet, Camera/Drawing views, Node view, Colour view and Layer hierarchy. It can hide less-used tools in flyouts, but its tool catalogue is much broader than a five-button rail.

### Drawing and cleanup tools
The official toolbar catalogue includes Select, Cutter, Reposition All Drawings, Contour Editor, Centerline Editor, Pencil Editor, Smooth Editor, Perspective, Envelope, Edit Gradient/Texture, Brush, Stencil Brush, Pencil, Text, Eraser, Paint, Ink, Paint Unpainted, Repaint, Unpaint, Stroke, Close Gap, Line, Rectangle, Ellipse, Polyline, Colour Eyedropper, Pencil Texture Eyedropper and Drawing Pivot, among others.

- Select moves, scales, rotates and skews selected artwork.
- Cutter separates/removes selected portions and trims overshoots.
- Contour Editor edits vector points and Bezier handles.
- Centerline Editor edits the centreline of a brush stroke.
- Brush/Pencil/Eraser expose presets and properties; brush and pencil support tablet pressure.
- Paint and Close Gap support filling regions whose outlines are not perfectly closed.
- Brush/pencil presets can be created, saved and reused; tool properties include size, smoothing, shape and texture options.

### Rigging and deformation
- Rigging is performed on selected artwork/layers.
- Bone, Game Bone, Curve, Envelope and Free Form deformers serve different use cases.
- A Bone deformer creates articulated sections that can bend, rotate, extend and shorten while deforming a single drawing.
- Curve and Free Form deformers support shapes that should not behave like rigid bone segments.
- Deformation chains are hierarchical; the rigging tool creates a chain by placing articulation points.
- Rigging mode edits the resting/bind structure; animation mode uses transform controls to animate it.
- Deformation controls can be shown/hidden independently from ordinary selection.
- Node view represents how drawings, transforms, effects, composites, cameras and render outputs connect.

### Timeline and exposure workflow
- Timeline and Xsheet are separate but related timing surfaces.
- Timeline exposes layers, effects, sound, keyframes, drawing exposures, scene length and frame timing.
- Drawing exposures and function/keyframe channels are visible and editable.
- Layer visibility and ordering are explicit; drawing cells can be created empty and held/duplicated.

**Craft Motion implication:** add distinct rigging modes and deformation types, and separate drawing exposures from transform/rig keyframes. A single global rig strip cannot substitute for a dopesheet.

## 1.3 Adobe Animate

Animate's Property Inspector is a particularly important interface reference. It changes according to the selected context:
- Tool: properties of the currently selected tool.
- Object: properties of the selected stage object.
- Frame: properties of the selected timeline frame.
- Doc: document properties.

If a tool has no specific properties, the inspector falls back to document properties rather than displaying an unrelated rig panel.

### Drawing and selection
- Pointer/Selection selects and transforms whole objects.
- Subselection exposes points and Bezier handles.
- Lasso creates irregular selections.
- Brush has a Property Inspector for size and custom nib/brush options; smoothing and stage-relative sizing are configurable.
- The broader toolbox includes drawing, shape, paint, eraser, text, transform and camera tools.

### Bone/IK workflow
- Bone tool creates linear and branched armatures.
- Bones can be attached to symbol instances or added to a selected shape.
- Child bones are created from the parent bone's tail; branches start at an existing joint.
- Selection tool selects individual bones; Shift-click selects multiple bones; double-click selects the armature.
- Dragging a bone moves its branch/associated instance; dragging an instance can rotate it relative to its bone.
- Pose layers hold poses on the Timeline; inserting poses creates key poses and Animate interpolates between them.
- Armature editing and pose editing are separate concerns.

### Timeline and documents
- New documents are created through a document-creation workflow with explicit intent/preset and document properties.
- Timeline layers contain frames; frame-by-frame drawings, blank keyframes, keyframes, tweens and motion paths are represented.
- Layer visibility, locking and outline display are timeline controls.
- Onion skinning and frame navigation are first-class timeline operations.

**Craft Motion implication:** a tool-context inspector is not optional polish; it is core to making each tool discoverable and usable. Blank documents and document settings must be first-class, not hidden behind a character preset.

---

# 2. Craft Motion source audit: confirmed current behaviour

| Area | Current source behaviour | Audit result |
|---|---|---|
| New document | If no saved scene exists, URL preset defaults to Hero. | [ ] BROKEN: no blank default |
| Create page | Offers Hero, Chibi and Tall only. | [ ] NOT BUILT: blank canvas option |
| Startup stage | Always draws a full-body blockout and preset IK arm from starter rig data. | [ ] BROKEN for artwork-first workflow |
| Left toolbar | Select, View, Draw, Mesh, Bone, Reset only. | [ ] PARTIAL toolset |
| Select | Selects a custom bone only when click is close to one of its endpoints; otherwise drags preset root or IK target. | [ ] BROKEN / MISWIRED |
| View | Uses the same root/target drag fallback; no viewport pan state or offset. | [ ] BROKEN / MISWIRED |
| Bone | Drag creates custom bones and can snap to a nearby existing endpoint. | [ ] PARTIAL: authoring exists |
| Bone selection | Endpoint hit-test only; bone shaft/body hit-testing and full bone selection/manipulation are missing. | [ ] PARTIAL |
| Draw | Adds freehand vector points with one colour and width. | [ ] PARTIAL: not a complete sketch/drawing tool |
| Brush settings | Ink colour and width are global top-toolbar controls. | [ ] PARTIAL: no tool property inspector/presets |
| Pressure/stabilisation | No pressure sampling, brush engine, smoothing controls or stylus curve in the inspected stroke path. | [ ] NOT BUILT |
| Eraser | No eraser tool or stroke-segment erasing path. | [ ] NOT BUILT |
| Vector selection | No stroke/object selection, lasso, marquee, transform handles or subselection. | [ ] NOT BUILT |
| Shape tools | No line, rectangle, ellipse, polygon/polyline or fill tools. | [ ] NOT BUILT |
| Inspector | Always renders Rig inspector, preset hierarchy and rig settings; it does not switch to selected tool context. | [ ] BROKEN product model |
| Layer panel | Basic layer list, visibility, opacity, rename, swap metadata and add/remove. | [ ] PARTIAL |
| Timeline | Fixed 72-frame range with root/target and bone-angle keyframes. | [ ] PARTIAL |
| Drawing exposures | Strokes are static scene data; no per-frame cel/exposure records in the visible timeline. | [ ] NOT BUILT |
| Onion skin | Displays rig pose ghosts from keyframes; does not provide previous/next drawing-cel exposure controls. | [ ] PARTIAL |
| Mesh | 3×3 warp handles deform vector strokes. | [ ] PARTIAL prototype |
| Binding | Nearest-four-bone auto-weighting for strokes only. | [ ] PARTIAL prototype |
| Raster binding | Imported scan is a background reference; not a bindable raster layer. | [ ] NOT BUILT |
| Save/reopen | Local IndexedDB and cloud scene persistence exist. | [ ] VERIFY end-to-end |
| Undo/redo | Drawing stroke history only; does not cover rig, mesh, layers or timeline edits. | [ ] PARTIAL |
| Reset | Resets rig to starter pose; not equivalent to New Document or Clear Scene. | [ ] BROKEN naming/semantics |
| Camera | No scene camera object or animatable camera tool in the current rail. | [ ] NOT BUILT |
| Export | PNG, MP4/WebM paths exist, but final device/browser validation is outstanding. | [ ] VERIFY |

## 2.1 Specific interaction defect: Select / reported “sketch” tool

The current app does not expose a tool literally named Sketch. It exposes Select and Draw. The Select pointer handler behaves as follows:
1. It checks only custom bones with stored start/end points.
2. It compares the pointer to the two endpoints, not to the full bone segment.
3. If the pointer is not within the endpoint hit radius, it chooses either the preset character root or preset IK target.
4. The pointer is then routed to move that preset rig control.

That explains the reported experience: clicking where a user expects selection can instead move the existing character/arm. It is not equivalent to Moho Select Bone, Harmony Select, or Animate Selection.

**Required repair:** split the interaction into distinct modes:
- Select Object — selects artwork objects/strokes/layers; does not move the rig.
- Edit Points — selects/moves vector nodes and Bezier handles.
- Rig Select — selects any bone along its shaft or at either joint; selection never silently falls through to the preset root/IK target.
- Bone Translate — drag bone base or tip; preserve connected hierarchy.
- Bone Rotate — rotate selected bone around its pivot.
- Pose/Manipulate Rig — drag a chain/branch and create pose keys only in animation mode.
- Hand/Pan — moves the viewport only; never changes rig or artwork.

A click on empty space must deselect or start a marquee selection according to the active tool. It must not move a character by default.

---

# 3. Prioritised repair checklist

## P0 — Fix the product's basic workspace model before adding more features

### A. Real blank document
- [ ] Add Blank Animation as the first and default Create option.
- [ ] Blank document starts with an empty stage, no starter character, no IK arm, no custom bones, no background reference and no binding.
- [ ] Create a default editable drawing layer named Drawing 1 so drawing can begin immediately.
- [ ] Initialize an empty rig collection; do not call starterRig() as a visual default for blank files.
- [ ] Keep Hero, Chibi and Tall as optional starter templates, never mandatory.
- [ ] Add document setup: width, height, aspect ratio, frame rate, duration/frame range, background colour/transparency and units.
- [ ] Add New, Open, Save, Save As / Duplicate, and Recover Autosave semantics. New must not mean Reset Rig.
- [ ] Make a new local file from the inspector/project menu and from the Create page.
- [ ] Test direct /motion/... links with no preset, with each named preset, and with an existing saved scene. A no-preset route must produce blank.

### B. Correct tool behaviour and input routing
- [ ] Replace the ambiguous Select tool with explicit Object Select, Point Edit, Rig Select and Pose/Manipulate tools.
- [ ] Add shaft-distance hit-testing for bones, plus separate joint hit regions and clear selected-state visuals.
- [ ] Never route an unsuccessful object/bone selection to root/IK target movement.
- [ ] Implement real Hand/Pan with viewport translation; add zoom-at-pointer and fit-stage.
- [ ] Separate stage camera transform from document-space coordinates so panning/zooming never modifies the art.
- [ ] Add touch-friendly hit targets, pointer capture/cancel handling and stylus/mouse fallbacks.
- [ ] Make shortcuts and tooltips discoverable; show the active tool name and cursor intent.

### C. Context-sensitive inspector
- [ ] Replace the fixed Rig inspector heading with a contextual Properties inspector.
- [ ] Inspector must follow active tool and selection. It must not display rig settings by default when Draw or another tool is active.
- [ ] Define four context tabs inspired by Animate: Tool, Object, Frame, Document.
- [ ] When Draw/Brush is active: brush preset, size, opacity, colour, smoothing/stabilisation, pressure response, spacing, tip/shape, texture, taper and preview.
- [ ] When Eraser is active: eraser preset, size, hardness/shape, opacity and pressure.
- [ ] When Select Object is active: selection mode, transform values, bounds, rotate, scale, skew, alignment and snapping.
- [ ] When Point Edit is active: selected point coordinates, Bezier handle mode, add/remove point, weld, smooth and curve controls.
- [ ] When Bone/Rig Select is active: selected bone name, parent, pivot, angle, length, strength/weight, lock/visibility and constraints.
- [ ] When Mesh is active: mesh resolution, add/subdivide, vertex/edge/face mode, selected vertex weights, brush radius/strength and weight operations.
- [ ] When Timeline is active: selected layer/cel/key properties, exposure duration, interpolation and frame operations.
- [ ] When no object is selected and no tool properties exist: show document properties/help, not a random rig inspector.
- [ ] Preserve per-tool settings when switching tools and persist brush presets per user/project.

## P1 — Bring drawing up to a credible animation-studio baseline

### Drawing tools
- [ ] Brush tool with pressure-sensitive variable width, pressure curve and fixed-width fallback.
- [ ] Pencil tool with editable centreline and thickness.
- [ ] Sketch pencil/rough pencil with quick rough-line workflow and independent settings.
- [ ] Eraser with stroke/segment erasing, brush presets and pressure.
- [ ] Line, polyline, rectangle, ellipse, polygon and freeform shape tools.
- [ ] Fill/bucket, colour picker/eyedropper, stroke/outline controls.
- [ ] Lasso and marquee selection.
- [ ] Transform handles for selected objects: move, rotate, scale, skew.
- [ ] Point/subselection editor with Bezier handles, node add/delete, weld and curve smoothing.
- [ ] Cutter/trim tool for overshoots and selected artwork.
- [ ] Brush preview, reusable presets, import/export presets and reset-tool settings.
- [ ] Adjustable stabilisation/smoothing with clear latency/lag control.
- [ ] Zoom-independent brush cursor and configurable screen-space/document-space brush sizing.
- [ ] Separate raster paint layers from vector drawing layers; imported images must be real editable scene layers, not just a translucent background image.
- [ ] Layer groups, clipping/masks, blend modes, reorder, lock, hide, duplicate, merge and non-destructive transforms.

### Rigging
- [ ] Separate Rig Setup from Rig Pose/Animate modes.
- [ ] Add bone by click-drag; child bone begins at an existing joint; branch can begin at any joint.
- [ ] Bone Select, Translate, Rotate, Scale and Manipulate/pose tools with distinct documented behaviour.
- [ ] Drag bone base to reposition the joint and drag tip to change length/direction.
- [ ] Selecting a bone by clicking anywhere on its shaft; Shift-click multi-select; click blank space to deselect.
- [ ] Branch and chain manipulation with correct parent-child propagation.
- [ ] Independent root chains, fingers, facial/helper bones and arbitrary-length hierarchies.
- [ ] Rename, recolour, hide, lock, duplicate, mirror, reparent and delete.
- [ ] Safe delete options: delete descendants, detach children or reparent children.
- [ ] Pivot/rest-pose editing and visible joint/pivot labels.
- [ ] Angle limits, pin/target, preferred bend, stretch and rotation-inheritance constraints.
- [ ] Save/reuse rigs independently from animation scenes.
- [ ] Preserve a no-rig state indefinitely; rigging is optional.

## P2 — Artwork binding and deformation
- [ ] Bind selected drawing layers to selected skeleton; never require preset character data.
- [ ] Explicit bind-pose capture and reset/rebind workflow.
- [ ] Separate layer binding (rigid follow) from point/mesh binding (deform).
- [ ] Generate mesh from artwork bounds/contours, not a fixed 3×3 grid only.
- [ ] Vertex, edge and triangle editing; subdivision; topology validation.
- [ ] Automatic weights as a starting point, not a final opaque result.
- [ ] Weight painting: add, subtract, smooth, normalize, mirror, lock and inspect.
- [ ] Show selected vertex's influence list and per-bone percentages.
- [ ] Configurable influence count; normalized weights must sum to 1.
- [ ] Linear blend skinning baseline; investigate dual-quaternion/corrective shapes for volume preservation.
- [ ] Pins/handles, joint falloff and local mesh constraints.
- [ ] Corrective shapes for shoulders, elbows, wrists, hips, knees and face.
- [ ] Bone, curve, envelope and free-form deformation modes, with mode-specific properties.
- [ ] Raster/image-layer binding and deformation.
- [ ] Unbind without losing original art; validate references and topology before save/export.

## P3 — Real animation timeline and exposure sheet
- [ ] Replace the fixed single rig track with a multi-layer timeline/dopesheet.
- [ ] Add per-layer drawing cels and exposure cells.
- [ ] Create blank frame, duplicate drawing, extend/hold exposure, insert, delete and ripple operations.
- [ ] Separate artwork exposures from bone-pose keys; both must coexist.
- [ ] Add frame rate, scene duration, work area, markers and loop range.
- [ ] Timeline zoom/scroll and frame stepping.
- [ ] Per-bone transform channels; root, mesh handles, layer transforms, opacity, camera and supported effect channels.
- [ ] Graph editor with Bezier handles and per-channel interpolation.
- [ ] Stepped/constant holds, linear, easing and custom curves.
- [ ] Copy/paste keys, move/scale key ranges, retime, reverse, repeat/cycle.
- [ ] Drawing onion skin and rig onion skin independently configurable, with previous/next range, tint and opacity.
- [ ] Deterministic frame evaluation independent of React render timing.
- [ ] Audio waveform, scrubbing, offsets and sync markers.

## P4 — Scene, camera, compositing, export and polish
- [ ] Scene camera object with pan, zoom, rotation, framing, safe zones and camera keyframes.
- [ ] Independent viewport navigation tools (pan/zoom/rotate) that never alter scene data.
- [ ] Layer compositing: blend modes, masks, clipping, effects and depth/parallax.
- [ ] Node/graph view for advanced compositing and rig connections (later phase; not required before the basic editor).
- [ ] Real-time playback with performance diagnostics.
- [ ] Image sequence and transparent PNG export.
- [ ] GIF/WebP export where supported.
- [ ] MP4/WebM export with capability detection, fallback notices and memory-safe rendering.
- [ ] Export current frame, work area or full scene; include/exclude audio and transparent background.
- [ ] Keyboard shortcuts, undo/redo across all operations, screen-reader labels and configurable workspace density.
- [ ] Autosave recovery and versioned document migration tests.

---

# 4. Required interaction contract (acceptance tests)

These tests are mandatory before describing the corresponding feature as working.

## Blank document
1. From Create, choose Blank Animation.
2. Stage is empty; no hero body, preset arm, bones or target controls appear.
3. Drawing 1 is selected and Brush can draw immediately.
4. Save, close, reopen: the empty scene and drawing layers persist.
5. Create a second blank document without overwriting the first.

## Tool selection and inspector
1. Select Brush: inspector shows Brush settings and current size/colour/opacity/smoothing.
2. Change size to 12 px, switch to Select, then return to Brush: 12 px is retained.
3. Select Bone tool: inspector changes to Bone tool options; it does not keep showing brush settings.
4. Select a custom bone: Object properties show that bone's name, parent, pivot, angle and length.
5. Select a drawing object: Object properties show its transform and layer.
6. Select a timeline cel: Frame properties show its exposure/frame values.
7. Deselect everything: inspector shows document properties/help.

## Selection and navigation
1. Click a stroke: select it; do not move root/IK.
2. Drag a selected stroke: move the artwork; rig stays fixed.
3. Click a point: expose node/handles in Point Edit.
4. Click the middle of a bone shaft: select that bone.
5. Drag bone base: move base and connected descendants according to hierarchy.
6. Drag bone tip: change bone length/direction.
7. Drag empty stage with Hand: pan viewport only.
8. Zoom: preserve pointer's document-space anchor.
9. None of these actions may silently change an unrelated rig control.

## Bone authoring
1. Create a root bone on a blank drawing.
2. Create child bones from any joint.
3. Create a branch from a mid-chain joint.
4. Select, rename, rotate, translate, scale, reparent and delete bones.
5. Try to create a parent cycle: UI rejects it.
6. Save/reopen and verify hierarchy, rest pose and selected rig state.

## Drawing and animation
1. Draw with mouse, touch and pressure stylus where available.
2. Verify pressure fallback and stabilisation.
3. Erase part of a stroke without clearing the whole layer.
4. Create and edit vector shapes/points.
5. Create multiple drawing exposures, hold and duplicate frames.
6. Animate bone pose while drawing exposures remain independently editable.
7. Onion skin drawing cels and rig poses separately.
8. Scrub and play the same frame sequence; output must be deterministic.

---

# 5. Recommended build order

1. Repair P0 workspace semantics first: blank document, true Select, true Pan, context inspector. Do not add more preset character controls before these are correct.
2. Implement a clean document/scene model with optional rig and typed layers.
3. Build object selection and vector point editing, then a proper brush/pencil/eraser/shape tool family.
4. Split rig setup and rig posing; implement full bone selection and transform tools.
5. Connect mesh/weight editing to arbitrary user artwork.
6. Replace the fixed rig-only strip with per-layer exposures plus animation channels.
7. Add advanced deformers, camera, compositing and export hardening.

**Release rule:** Craft Motion is not a usable general-purpose animation editor until a blank-document user can draw, select/edit artwork, create an arbitrary rig, bind and pose it, animate both drawings and rig, save/reopen, and export without encountering preset-only assumptions.

---

# 6. Official documentation reviewed

These are official product documentation sources used for this audit. They are references for interaction patterns and feature scope, not instructions to copy proprietary implementation.

## Moho — Lost Marble User's Manual
- Tool categories (Draw, Fill, Bone, Layer, Camera, Workspace): https://www.lostmarble.com/moho/manual/tool_overview.html
- Draw tools and vector point editing: https://www.lostmarble.com/moho/manual/draw_tools.html
- Bone tools: https://www.lostmarble.com/moho/manual/bone_tools.html
- Layer tools: https://www.lostmarble.com/moho/manual/layer_tools.html
- Vector layers and editable curves: https://www.lostmarble.com/moho/manual/vector_layers.html
- Layer model and project organisation: https://www.lostmarble.com/moho/manual/usingmoho.html
- New blank document and drawing tutorial: https://www.lostmarble.com/moho/manual/tut01/02/index.html
- Official manual PDF, Camera and Workspace tools: https://lostmarble.com/manual/13.5/Moho%20Users%20Manual.pdf#page=149
- Official manual PDF, Paint Bucket/fill workflow: https://lostmarble.com/manual/13.5/Moho%20Users%20Manual.pdf#page=78

## Toon Boom Harmony Premium — Harmony 24 Documentation
- Tools toolbar and full tool catalogue: https://docs.toonboom.com/help/harmony-24/premium/reference/toolbar/top/tools-toolbar.html
- How to draw; default drawing layer, brush/pencil, size and presets: https://docs.toonboom.com/help/harmony-24/premium/getting-started/drawing.html
- Select tool properties: https://docs.toonboom.com/help/harmony-24/premium/reference/tool-properties/select-tool-properties.html
- Pencil properties, size, smoothing and presets: https://docs.toonboom.com/help/harmony-24/premium/reference/tool-properties/pencil-tool-properties.html
- Brush presets: https://docs.toonboom.com/help/harmony-24/premium/drawing/select-brush-preset.html
- Eraser workflow: https://docs.toonboom.com/help/harmony-24/premium/drawing/erase.html
- Contour editor and Bezier point editing: https://docs.toonboom.com/help/harmony-24/premium/reference/tool-properties/contour-editor-tool-properties.html
- Cutter tool properties: https://docs.toonboom.com/help/harmony-24/premium/reference/tool-properties/cutter-tool-properties.html
- Bone deformation chains: https://docs.toonboom.com/help/harmony-24/premium/deformation/create-bone-deformation.html
- Deformers overview and Bone/Curve/Envelope/Free Form: https://docs.toonboom.com/help/harmony-24/premium/getting-started/deformation.html
- Rigging drawings to deformations: https://docs.toonboom.com/help/harmony-24/premium/deformation/about-rigging-with-deformers.html
- Timeline view: https://docs.toonboom.com/help/harmony-24/premium/reference/view/timeline-view.html
- Node view and scene graph: https://docs.toonboom.com/help/harmony-24/premium/nodes/about-nodes.html

## Adobe Animate — official Help
- Basic tools catalogue: https://helpx.adobe.com/animate/desktop/using/basic-tools.html
- Bone tool / IK armatures / branched rigs / selection: https://helpx.adobe.com/animate/desktop/animation/bone-tool-animation.html
- Timeline, frames, layers and onion-skin workflow: https://helpx.adobe.com/animate/desktop/workspace-and-workflow/timeline.html
- Property Inspector context tabs (Tool, Object, Frame, Doc): https://helpx.adobe.com/animate/desktop/workspace-and-workflow/authoring-panels.html
- Brush customisation, smoothing and stage-relative brush size: https://helpx.adobe.com/animate/desktop/animation/custom-brushes.html
- Selection, Subselection and Lasso: https://helpx.adobe.com/animate/desktop/multimedia-and-video/selecting-objects.html
- New document workflow and document presets: https://helpx.adobe.com/animate/desktop/introduction-to-animate/documents.html

## Scope note
This audit covers documented core drawing, selection, rigging, property-inspector, timeline, layer, camera/workspace and document-creation workflows relevant to Craft Motion's stated product scope. The three applications contain additional specialised tools, effects and production features; those are deliberately recorded as later-phase work where they do not block the basic creator journey. Extend this checklist with a named tool-by-tool acceptance test as each family is implemented.
