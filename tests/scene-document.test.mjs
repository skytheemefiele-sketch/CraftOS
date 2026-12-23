import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Exercise the actual TypeScript scene factory without adding a browser runtime.
const source = await readFile(new URL('../src/rig.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
});
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(compiled.outputText).toString('base64');
const sceneModel = await import(moduleUrl);

test('new blank scene can persist hidden starter-character visibility', () => {
  const scene = sceneModel.createSceneChunk(
    sceneModel.starterRig(), [], [], undefined, false, undefined, undefined,
    false, 1, 0.32, 'test-blank', 'Blank animation', undefined, undefined,
    undefined, false, false
  );

  assert.equal(scene.showCharacter, false);
  assert.equal(scene.drawings.length, 0);
  assert.equal(scene.name, 'Blank animation');
});

const appSource = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const hubSource = await readFile(new URL('../src/Hub.tsx', import.meta.url), 'utf8');

test('Create hub and local project menu expose blank local project creation', () => {
  assert.match(hubSource, /Blank canvas/);
  assert.match(hubSource, /preset=blank/);
  assert.match(appSource, /onClick=\{newLocalProject\}/);
  assert.match(appSource, /const newLocalProject = \(\) =>/);
});

test('motion routes default new scene IDs to blank and preserve saved or named presets', () => {
  assert.match(appSource, /const presetParam=new URLSearchParams\(location\.search\)\.get\('preset'\)/);
  assert.match(appSource, /presetParam==='hero'\|\|presetParam==='chibi'\|\|presetParam==='tall'\?presetParam:'blank'/);
  assert.match(appSource, /if \(scene\?\.rig\)/);
});

test('blank studio route and new-project action use the empty-rig model', () => {
  assert.match(appSource, /useState<CraftRig>\(\(\) => createBlankRig\(\)\)/);
  assert.match(appSource, /preset==='blank'\?createBlankRig\(sceneId\):createRigPreset\(preset\)/);
  assert.match(appSource, /const blankRig=createBlankRig\(id\)/);
  assert.match(appSource, /name:'Drawing 1'/);
  assert.match(appSource, /rig\.bones\.length>=2&&<div className="inspector-section"><div className="section-title">INVERSE KINEMATICS/);
  assert.match(appSource, /rig\.bones\.length >= 2\s*\?\s*solveTwoBoneIK/);
  assert.match(appSource, /cameraKeys,backgroundColor,backgroundTransparent/);
  assert.match(appSource, /Transparent stage/);
  assert.match(appSource, /&&!backgroundTransparent/);
  assert.match(appSource, /'rig-select' \| 'pose'/);
  assert.match(appSource, /activeTool==='rig-select'\|\|activeTool==='pose'/);
  assert.match(appSource, /activeTool==='pose'/);
  assert.match(appSource, /aria-label="Rig select tool"/);
  assert.match(appSource, /Fit stage/);
  assert.match(appSource, /Math\.min\(hit\.start,hit\.end\)<=jointRadius/);
  assert.match(appSource, /hit\.shaft<shaftRadius/);
  assert.match(appSource, /empty-space clicks must never fall through to moving the preset IK rig/);
  assert.match(appSource, /screenToDocument\(event\.clientX/);
  assert.match(appSource, /zoomAtPoint\(rect/);
  assert.match(appSource, /event\.currentTarget\.setPointerCapture\(event\.pointerId\)/);
  assert.match(appSource, /onPointerCancel=/);
  assert.match(appSource, /event\.pointerType==='mouse'\?0\.5:Math\.pow\(event\.pressure\|\|0\.5,pressureGamma\)/);
  assert.match(appSource, /canvas-hint/);
  assert.match(appSource, /Keyboard: V select/);
  assert.match(appSource, /rig\.bones\.length===0&&<div className="inspector-section"><div className="section-title">DOCUMENT PROPERTIES/);
});

test('blank rig factory creates an empty rig with no starter bones', () => {
  const blank = sceneModel.createBlankRig('blank-project');
  assert.equal(blank.id, 'blank-project');
  assert.equal(blank.name, 'Blank animation');
  assert.deepEqual(blank.bones, []);
  assert.deepEqual(sceneModel.normalizeRig(blank).bones, []);
});

test('normalizing an empty user rig never injects legacy starter bones', () => {
  const blank = sceneModel.createBlankRig('empty-user-rig');
  const normalized = sceneModel.normalizeRig(blank);
  assert.equal(normalized.id, 'empty-user-rig');
  assert.equal(normalized.bones.length, 0);
});

test('legacy scene factory defaults to a visible character', () => {
  const scene = sceneModel.createSceneChunk(sceneModel.starterRig());
  assert.equal(scene.showCharacter, true);
});

test('drawing layer blend mode survives scene construction', () => {
  const layers = [{ id: 'layer-1', name: 'Shadows', visible: true, opacity: 0.7, blendMode: 'multiply', locked: true }];
  const scene = sceneModel.createSceneChunk(sceneModel.starterRig(), [], [], undefined, false, undefined, undefined, false, 1, 0.32, 'test-blend', 'Blend test', layers);
  assert.equal(scene.layers[0].blendMode, 'multiply');
  assert.equal(scene.layers[0].locked, true);
});

const animationSource = await readFile(new URL('../src/animationDocument.ts', import.meta.url), 'utf8');
const animationCompiled = ts.transpileModule(animationSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
});
const animationUrl = 'data:text/javascript;base64,' + Buffer.from(animationCompiled.outputText).toString('base64');
const animationModel = await import(animationUrl);

test('new artwork-first document satisfies the shared document contract', () => {
  const document = animationModel.createAnimationDocument('Test animation', 1280, 720, 24);
  assert.deepEqual(animationModel.validateAnimationDocument(document), []);
  assert.doesNotThrow(() => animationModel.assertValidAnimationDocument(document));
});

test('document validation reports missing exposure cels and invalid timeline ranges', () => {
  const document = animationModel.createAnimationDocument();
  document.layers[0].exposures[0].sourceCelId = 'missing-cel';
  document.activeFrame = document.durationFrames;
  document.loop.end = document.durationFrames;
  const errors = animationModel.validateAnimationDocument(document);
  assert.ok(errors.some(error => error.includes('sourceCelId: missing cel')));
  assert.ok(errors.includes('activeFrame: outside document duration'));
  assert.ok(errors.includes('loop: invalid playback range'));
  assert.throws(() => animationModel.assertValidAnimationDocument(document), /Invalid animation document/);
});

test('document validation rejects cyclic bone hierarchies and invalid skin weights', () => {
  const document = animationModel.createAnimationDocument();
  const first = animationModel.createBone('bone-a', 'A', { x: 0, y: 0 }, { x: 1, y: 0 });
  const second = animationModel.createBone('bone-b', 'B', { x: 1, y: 0 }, { x: 2, y: 0 }, 'bone-a');
  first.parentId = 'bone-b';
  document.bones = [first, second];
  const cel = document.layers[0].cels[0];
  cel.meshes.push({
    id: 'mesh-1', layerId: document.layers[0].id,
    vertices: [{ position: { x: 0, y: 0 }, influences: [{ boneId: 'missing-bone', weight: 0.4 }] }],
    triangles: []
  });
  const errors = animationModel.validateAnimationDocument(document);
  assert.ok(errors.some(error => error.includes('hierarchy contains a cycle')));
  assert.ok(errors.some(error => error.includes('invalid bone references or weights')));
});

test('exposure validation catches overlaps and references outside the owning layer', () => {
  const document = animationModel.createAnimationDocument();
  const layer = document.layers[0];
  layer.exposures = [
    { id: 'e1', frame: 0, sourceCelId: 'cel-1', hold: 10 },
    { id: 'e2', frame: 5, sourceCelId: 'not-in-layer', hold: 2 }
  ];
  const errors = animationModel.validateAnimationDocument(document);
  assert.ok(errors.some(error => error.includes('overlaps previous exposure')));
  assert.ok(errors.some(error => error.includes('missing cel not-in-layer')));
});

test('document validation returns paths for malformed nested containers instead of throwing', () => {
  const malformedLayer = animationModel.createAnimationDocument();
  malformedLayer.layers[0] = null;
  assert.ok(animationModel.validateAnimationDocument(malformedLayer).some(error => error === 'layers[0]: expected an object'));

  const malformedMesh = animationModel.createAnimationDocument();
  malformedMesh.layers[0].cels[0].meshes.push({
    id: 'mesh-bad', layerId: malformedMesh.layers[0].id, vertices: null, triangles: []
  });
  const meshErrors = animationModel.validateAnimationDocument(malformedMesh);
  assert.ok(meshErrors.some(error => error === 'layers[0].cels[0].meshes[0].vertices: expected an array'));

  const malformedPose = animationModel.createAnimationDocument();
  malformedPose.poseKeyframes.push({ id: 'key-bad', frame: 0, poses: null, easing: 'linear' });
  assert.ok(animationModel.validateAnimationDocument(malformedPose).some(error => error === 'poseKeyframes[0].poses: expected an array'));
});

test('document validation rejects malformed vertex influences and non-object bones safely', () => {
  const malformed = animationModel.createAnimationDocument();
  malformed.bones.push(null);
  malformed.layers[0].cels[0].meshes.push({
    id: 'mesh-influences', layerId: malformed.layers[0].id,
    vertices: [{ position: { x: 0, y: 0 }, influences: [null] }], triangles: []
  });
  const errors = animationModel.validateAnimationDocument(malformed);
  assert.ok(errors.some(error => error === 'bones[0]: expected an object'));
  assert.ok(errors.some(error => error === 'layers[0].cels[0].meshes[0].vertices[0].influences[0]: expected an object'));
});

test('document contract requires all persisted collections and validates stroke geometry', () => {
  const missing = animationModel.createAnimationDocument();
  delete missing.layers[0].cels[0].strokes;
  delete missing.layers[0].exposures;
  const missingErrors = animationModel.validateAnimationDocument(missing);
  assert.ok(missingErrors.includes('layers[0].cels[0].strokes: expected an array'));
  assert.ok(missingErrors.includes('layers[0].exposures: expected an array'));

  const malformed = animationModel.createAnimationDocument();
  malformed.layers[0].cels[0].strokes.push({
    id: 'stroke-bad', points: [{ x: Number.NaN, y: 4 }], color: '', width: 0, tool: 'spray'
  });
  const errors = animationModel.validateAnimationDocument(malformed);
  assert.ok(errors.some(error => error.includes('strokes[0].points: expected finite point coordinates')));
  assert.ok(errors.some(error => error.includes('invalid color or width')));
  assert.ok(errors.some(error => error.includes('tool: unsupported tool')));
});

test('document contract rejects malformed bone pivots and missing loop metadata', () => {
  const malformed = animationModel.createAnimationDocument();
  malformed.bones.push(animationModel.createBone('bone-pivot', 'Pivot', { x: 0, y: 0 }, { x: 10, y: 0 }));
  malformed.bones[0].pivot = { x: Number.NaN, y: 0 };
  delete malformed.loop;
  const errors = animationModel.validateAnimationDocument(malformed);
  assert.ok(errors.includes('loop: expected an object'));
  assert.ok(errors.includes('bones[0].pivot: expected finite x/y coordinates'));
});

test('active legacy scene adapts to a valid artwork-first document', () => {
  const scene = sceneModel.createSceneChunk(sceneModel.starterRig(), [
    { points: [{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }], color: '#ffffff', width: 4, layerId: 'layer-art' }
  ], [
    { frame: 0, target: { x: 0.6, y: 0.4 }, root: { x: 0.5, y: 0.5 }, boneAngles: { 'custom-arm': 0.25 }, easing: 'linear' }
  ], undefined, false, undefined, undefined, false, 1, 0.32, 'adapter-scene', 'Adapter scene', [
    { id: 'layer-art', name: 'Artwork', visible: true, opacity: 0.9, blendMode: 'normal', locked: false }
  ], 'none', undefined, true, false);
  scene.rig.bones.push({
    id: 'custom-arm', name: 'Arm', parentId: null, length: 0.2, angle: 0,
    start: { x: 0.2, y: 0.3 }, end: { x: 0.4, y: 0.3 }, pivot: { x: 0, y: 0 }
  });
  const document = animationModel.sceneToAnimationDocument(scene, 12);
  assert.equal(document.id, 'adapter-scene');
  assert.equal(document.activeFrame, 12);
  assert.equal(document.layers[0].cels[0].strokes.length, 1);
  assert.equal(document.bones[0].id, 'custom-arm');
  assert.equal(document.poseKeyframes[0].poses[0].angle, 0.25);
  assert.deepEqual(animationModel.validateAnimationDocument(document), []);
});

const drawingSource = await readFile(new URL('../src/drawing.ts', import.meta.url), 'utf8');
const drawingCompiled = ts.transpileModule(drawingSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
});
const drawingUrl = 'data:text/javascript;base64,' + Buffer.from(drawingCompiled.outputText).toString('base64');
const drawingModel = await import(drawingUrl);

test('drawing toolkit generates closed rectangle and ellipse paths', () => {
  for (const tool of ['rectangle', 'ellipse']) {
    const points = drawingModel.shapePoints(tool, { x: 0.1, y: 0.2 }, { x: 0.8, y: 0.9 });
    assert.ok(points.length >= 5);
    assert.ok(Math.hypot(points[0].x-points[points.length-1].x,points[0].y-points[points.length-1].y)<1e-9);
  }
});

test('drawing fill hit-testing distinguishes inside and outside points', () => {
  const polygon = drawingModel.shapePoints('rectangle', { x: 0.1, y: 0.2 }, { x: 0.8, y: 0.9 });
  assert.equal(drawingModel.isPointInPolygon({ x: 0.5, y: 0.5 }, polygon), true);
  assert.equal(drawingModel.isPointInPolygon({ x: 0.95, y: 0.95 }, polygon), false);
});

test('stroke smoothing preserves endpoints and pressure metadata', () => {
  const points = [{ x: 0, y: 0, pressure: 0.2 }, { x: 0.5, y: 0.4, pressure: 0.7 }, { x: 1, y: 1, pressure: 1 }];
  const smoothed = drawingModel.smoothStroke(points, 50);
  assert.deepEqual(smoothed[0], points[0]);
  assert.deepEqual(smoothed[2], points[2]);
  assert.ok(Number.isFinite(smoothed[1].pressure));
});

test('artwork-first document round-trips through the legacy studio without losing supported project metadata', () => {
  const original = sceneModel.createSceneChunk(sceneModel.starterRig(), [
    { points: [{ x: 0.1, y: 0.2, pressure: 0.3 }, { x: 0.3, y: 0.4, pressure: 0.8 }], color: '#ffffff', width: 4, layerId: 'layer-art', fillColor: '#ff00aa' }
  ], [], undefined, false, undefined, undefined, false, 1, 0.32, 'roundtrip', 'Round trip', [
    { id: 'layer-art', name: 'Artwork', visible: true, opacity: 0.9, blendMode: 'normal', locked: false }
  ], 'none', undefined, false, false, 1280, 720);
  const doc = animationModel.sceneToAnimationDocument(original, 0);
  const restored = animationModel.animationDocumentToScene(doc, sceneModel.createSceneChunk(sceneModel.starterRig()));
  assert.equal(restored.id, original.id);
  assert.equal(restored.name, original.name);
  assert.equal(restored.width, 1280);
  assert.equal(restored.height, 720);
  assert.equal(restored.drawings.length, 1);
  assert.equal(restored.drawings[0].points[0].pressure, 0.3);
  assert.equal(restored.drawings[0].fillColor, '#ff00aa');
  assert.equal(restored.layers?.[0].id, 'layer-art');
});

test('legacy migration refuses to flatten multi-cel artwork-first documents', () => {
  const doc = animationModel.createAnimationDocument();
  const cel = { ...doc.layers[0].cels[0], id: 'cel-2' };
  doc.layers[0].cels.push(cel);
  assert.throws(() => animationModel.animationDocumentToScene(doc, sceneModel.createSceneChunk(sceneModel.starterRig())), /multi-cel animation/);
});

test('project dimensions are persisted by the scene factory', () => {
  const scene = sceneModel.createSceneChunk(sceneModel.starterRig(), [], [], undefined, false, undefined, undefined, false, 1, 0.32, 'dimensions', 'Custom canvas', undefined, undefined, undefined, false, false, 1280, 720);
  assert.equal(scene.width, 1280);
  assert.equal(scene.height, 720);
});

const viewportSource = await readFile(new URL('../src/viewport.ts', import.meta.url), 'utf8');
const viewportCompiled = ts.transpileModule(viewportSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
});
const viewportUrl = 'data:text/javascript;base64,' + Buffer.from(viewportCompiled.outputText).toString('base64');
const viewportModel = await import(viewportUrl);

test('viewport transform maps screen coordinates to normalized document coordinates', () => {
  const rect = { left: 10, top: 20, width: 400, height: 600 };
  const point = viewportModel.screenToDocument(210, 320, rect, 100, { x: 0, y: 0 });
  assert.ok(Math.abs(point.x - 0.5) < 1e-9);
  assert.ok(Math.abs(point.y - 0.5) < 1e-9);
});

test('zoom-at-pointer preserves the document point beneath the cursor', () => {
  const rect = { left: 10, top: 20, width: 400, height: 600 };
  const clientX = 140, clientY = 220, pan = { x: 35, y: -18 };
  const before = viewportModel.screenToDocument(clientX, clientY, rect, 100, pan);
  const nextPan = viewportModel.zoomAtPoint(rect, clientX, clientY, 100, 240, pan);
  const after = viewportModel.screenToDocument(clientX, clientY, rect, 240, nextPan);
  assert.ok(Math.abs(before.x - after.x) < 1e-9);
  assert.ok(Math.abs(before.y - after.y) < 1e-9);
});

test('pressure width uses pen pressure and a stable fallback', () => {
  assert.ok(drawingModel.pressureWidth(10, 1) > drawingModel.pressureWidth(10, 0.1));
  assert.equal(drawingModel.pressureWidth(10, Number.NaN), drawingModel.pressureWidth(10, 0.5));
});

test('document validation rejects malformed fill colours', () => {
  const doc = animationModel.createAnimationDocument();
  doc.layers[0].cels[0].strokes.push({ id: 'bad-fill', points: [{x:0.1,y:0.1}], color: '#fff', width: 2, tool: 'brush', fillColor: ' ' });
  assert.ok(animationModel.validateAnimationDocument(doc).some(error => error.includes('fillColor: expected a non-empty colour')));
});


const advancedDrawingSource = await readFile(new URL('../src/drawing.ts', import.meta.url), 'utf8');
const advancedDrawingCompiled = ts.transpileModule(advancedDrawingSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const advancedDrawing = await import('data:text/javascript;base64,' + Buffer.from(advancedDrawingCompiled.outputText).toString('base64'));

test('vector selection hit-testing and transforms preserve pressure',()=>{
  const points=[{x:0,y:0,pressure:.2},{x:1,y:0,pressure:.8}];
  assert.equal(advancedDrawing.hitTestStroke({x:.5,y:.02},points,.03),true);
  assert.equal(advancedDrawing.hitTestStroke({x:.5,y:.2},points,.03),false);
  const moved=advancedDrawing.translateStroke(points,{x:.2,y:.3});
  assert.deepEqual(moved[0],{x:.2,y:.3,pressure:.2});
  const scaled=advancedDrawing.scaleStroke(points,2,2,{x:0,y:0});
  assert.equal(scaled[1].x,2);
});

test('lasso selection returns each intersecting stroke index once',()=>{
  assert.deepEqual(advancedDrawing.lassoStrokeIndices([[{x:.2,y:.2},{x:.8,y:.8}],[{x:.04,y:.96},{x:.06,y:.94}]], [{x:.1,y:.1},{x:.9,y:.1},{x:.9,y:.9},{x:.1,y:.9}]),[0]);
});

test('layer reparenting rejects cycles and reorder/duplicate preserve independent cels',()=>{
  const doc=animationModel.createAnimationDocument();
  const child={...doc.layers[0],id:'child',name:'Child',parentId:doc.layers[0].id};
  assert.throws(()=>animationModel.reparentLayer([doc.layers[0],child],doc.layers[0].id,'child'),/cycle/);
  assert.deepEqual(animationModel.reorderLayer([doc.layers[0],child],doc.layers[0].id,'down').map(layer=>layer.id),['child','layer-1']);
  const duplicated=animationModel.duplicateLayer([doc.layers[0]],'layer-1','layer-copy');
  assert.equal(duplicated[1].cels[0].id,'cel-1-layer-copy');
  assert.notEqual(duplicated[1].cels[0].id,duplicated[0].cels[0].id);
});

test('timeline blank and duplicate cel operations create independent exposures',()=>{
  const doc=animationModel.createAnimationDocument();
  const blank=animationModel.createBlankCel(doc.layers[0],12,4);
  assert.equal(blank.cels.length,2);
  assert.equal(animationModel.exposureAtFrame(blank,13)?.sourceCelId,blank.cels[1].id);
  const duplicate=animationModel.duplicateCel(blank,blank.cels[0].id,20);
  assert.equal(duplicate.cels.length,3);
  assert.equal(duplicate.exposures.find(item=>item.frame===20)?.hold,1);
  assert.equal(animationModel.removeExposure(duplicate,20).exposures.some(item=>item.frame===20),false);
});

test('weight paint clamps, normalizes and removes subtracted influences',()=>{
  const doc=animationModel.createAnimationDocument();
  doc.bones=[animationModel.createBone('a','A',{x:0,y:0},{x:1,y:0}),animationModel.createBone('b','B',{x:0,y:0},{x:0,y:1})];
  const vertex={position:{x:.2,y:.2},influences:[{boneId:'a',weight:1}]};
  const painted=animationModel.paintVertexInfluence(vertex,'b',.5,doc.bones);
  assert.ok(Math.abs(painted.influences.reduce((sum,item)=>sum+item.weight,0)-1)<1e-9);
  assert.ok(painted.influences.some(item=>item.boneId==='b'));
  const erased=animationModel.paintVertexInfluence(painted,'b',1,doc.bones,'subtract');
  assert.equal(erased.influences.some(item=>item.boneId==='b'),false);
});

test('bone pose keys are inserted and updated without discarding other channels',()=>{
  const doc=animationModel.createAnimationDocument();
  doc.bones=[animationModel.createBone('bone','Bone',{x:0,y:0},{x:1,y:0})];
  const first=animationModel.setBonePoseAtFrame(doc,'bone',3,.5);
  const second=animationModel.setBonePoseAtFrame(first,'bone',3,1);
  assert.equal(second.poseKeyframes.length,1);
  assert.equal(second.poseKeyframes[0].poses[0].angle,1);
});


test('frame adapter renders selected exposure without flattening other cels',()=>{
  const base=animationModel.createAnimationDocument('multi');
  const layer=base.layers[0];
  const first={...layer.cels[0],strokes:[{id:'first',points:[{x:.1,y:.1},{x:.2,y:.2}],color:'#fff',width:2,tool:'brush'}]};
  const second={id:'second',layerId:layer.id,strokes:[{id:'second-stroke',points:[{x:.3,y:.3},{x:.4,y:.4}],color:'#f00',width:3,tool:'brush'}],meshes:[]};
  base.layers=[{...layer,cels:[first,second],exposures:[{id:'e1',frame:0,sourceCelId:first.id,hold:4},{id:'e2',frame:4,sourceCelId:second.id,hold:4}]}];
  const template={version:1,id:base.id,name:base.name,fps:24,durationFrames:8,rig:{version:1,id:'rig',name:'Rig',root:{x:.5,y:.5},bones:[],target:{x:.5,y:.4}},updatedAt:0,drawings:[],layers:[],keyframes:[]};
  const frameOne=animationModel.animationDocumentFrameToScene(base,template,1);
  const frameFive=animationModel.animationDocumentFrameToScene(base,template,5);
  assert.equal(frameOne.drawings[0].points[0].x,.1);
  assert.equal(frameFive.drawings[0].points[0].x,.3);
  assert.equal(base.layers[0].cels.length,2);
});

test('merging a frame edit preserves all other v2 cel exposures and meshes',()=>{
  const base=animationModel.createAnimationDocument('multi');
  const layer=base.layers[0];
  const later={id:'later',layerId:layer.id,strokes:[{id:'later-stroke',points:[{x:.2,y:.2},{x:.3,y:.3}],color:'#fff',width:2,tool:'brush'}],meshes:[]};
  base.layers=[{...layer,cels:[...layer.cels,later],exposures:[...layer.exposures,{id:'later-exposure',frame:10,sourceCelId:later.id,hold:2}]}];
  const template={version:1,id:base.id,name:base.name,fps:24,durationFrames:72,rig:{version:1,id:'rig',name:'Rig',root:{x:.5,y:.5},bones:[],target:{x:.5,y:.4}},updatedAt:0,drawings:[{points:[{x:.8,y:.8},{x:.9,y:.9}],color:'#0f0',width:4,layerId:layer.id}],layers:[{id:layer.id,name:layer.name,visible:true,opacity:1}],keyframes:[]};
  const merged=animationModel.mergeSceneIntoAnimationDocument(template,base,0);
  assert.equal(merged.layers[0].cels.length,2);
  assert.equal(merged.layers[0].cels.find(cel=>cel.id==='later').strokes[0].id,'later-stroke');
  assert.equal(merged.layers[0].exposures.find(item=>item.frame===10).sourceCelId,'later');
  assert.equal(merged.layers[0].cels[0].strokes[0].points[0].x,.8);
});


test('bound artwork mesh creates normalized nearest-bone weights and supports painting',()=>{
  const doc=animationModel.createAnimationDocument('weighted');
  const bones=[animationModel.createBone('left','Left',{x:0,y:0},{x:.5,y:0}),animationModel.createBone('right','Right',{x:1,y:0},{x:1,y:1})];
  const layer=animationModel.createBoundArtworkMesh(doc.layers[0],0,'mesh-1',[{x:0,y:0},{x:1,y:0},{x:.5,y:1}],[[0,1,2]],bones);
  const mesh=layer.cels[0].meshes[0];
  assert.equal(mesh.vertices.length,3);
  assert.equal(mesh.triangles.length,1);
  assert.ok(Math.abs(mesh.vertices[0].influences.reduce((sum,item)=>sum+item.weight,0)-1)<1e-9);
  const painted=animationModel.paintArtworkMeshVertex(layer,0,'mesh-1',1,'left',.3,bones);
  assert.ok(painted.cels[0].meshes[0].vertices[1].influences.some(item=>item.boneId==='left'));
  assert.throws(()=>animationModel.createBoundArtworkMesh(doc.layers[0],0,'bad',[],[],bones),/topology/);
});


test('FABRIK solves multi-joint chains while preserving segment lengths and root anchor',()=>{
  const points=[{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:3,y:0}];
  const solved=animationModel.solveFabrikChain(points,{x:1.5,y:1.2},32,1e-4);
  assert.deepEqual(solved[0],points[0]);
  for(let index=1;index<solved.length;index++)assert.ok(Math.abs(Math.hypot(solved[index].x-solved[index-1].x,solved[index].y-solved[index-1].y)-1)<1e-8);
  const unreachable=animationModel.solveFabrikChain(points,{x:9,y:0});
  assert.ok(Math.abs(unreachable[3].x-3)<1e-8);
  assert.equal(animationModel.clampBoneAngle(2,{min:-1,max:1}),1);
  assert.throws(()=>animationModel.clampBoneAngle(0,{min:2,max:-2}),/constraint/);
});


test('lasso selects strokes that cross its boundary even when both endpoints are outside',()=>{
  const crossing=[[{x:.05,y:.5},{x:.95,y:.5}]];
  const polygon=[{x:.25,y:.25},{x:.75,y:.25},{x:.75,y:.75},{x:.25,y:.75}];
  assert.deepEqual(advancedDrawing.lassoStrokeIndices(crossing,polygon),[0]);
});

test('v2 frame merge retains groups and parent relationships',()=>{
  const base=animationModel.createAnimationDocument('grouped');
  const group={id:'group-1',name:'Character',visible:true,locked:false,opacity:1,blendMode:'normal',type:'group',parentId:null,cels:[],exposures:[]};
  base.layers=[{...base.layers[0],parentId:group.id},group];
  const template={version:1,id:base.id,name:base.name,fps:24,durationFrames:72,rig:{version:1,id:'rig',name:'Rig',root:{x:.5,y:.5},bones:[],target:{x:.5,y:.4}},updatedAt:0,drawings:[],layers:[{id:base.layers[0].id,name:base.layers[0].name,visible:true,opacity:1}],keyframes:[]};
  const merged=animationModel.mergeSceneIntoAnimationDocument(template,base,0);
  assert.equal(merged.layers.find(layer=>layer.id==='group-1')?.type,'group');
  assert.equal(merged.layers.find(layer=>layer.id===base.layers[0].id)?.parentId,'group-1');
});


test('new cel exposures truncate prior holds and never overlap',()=>{
  const doc=animationModel.createAnimationDocument('holds');
  const layer=animationModel.createBlankCel(doc.layers[0],12,4);
  assert.equal(layer.exposures.find(item=>item.frame===0)?.hold,12);
  assert.equal(layer.exposures.find(item=>item.frame===12)?.hold,4);
  assert.equal(animationModel.exposureAtFrame(layer,15)?.frame,12);
  assert.equal(animationModel.exposureAtFrame(layer,16),null);
  const checked={...doc,layers:[layer]};
  assert.deepEqual(animationModel.validateAnimationDocument(checked),[]);
});


test('vector cutting splits at the nearest segment and preserves pressure',()=>{
  const points=[{x:0,y:0,pressure:.1},{x:.5,y:0,pressure:.5},{x:1,y:0,pressure:.9}];
  const parts=advancedDrawing.splitStrokeAtPoint(points,{x:.5,y:.02},.05);
  assert.ok(parts);
  assert.equal(parts[0].length,3);
  assert.equal(parts[1].length,2);
  assert.equal(parts[0].at(-1).pressure,.5);
  assert.equal(parts[1][0].pressure,.5);
  assert.equal(advancedDrawing.splitStrokeAtPoint(points,{x:.5,y:.2},.05),null);
});


test('weighted artwork mesh deforms vector points from nearby vertex influences',()=>{
  const bone=animationModel.createBone('bone-a','Bone A',{x:0,y:0},{x:1,y:0});
  const mesh={id:'mesh-a',layerId:'ink',vertices:[
    {position:{x:0,y:0},influences:[{boneId:'bone-a',weight:1}]},
    {position:{x:1,y:0},influences:[{boneId:'bone-a',weight:1}]},
    {position:{x:0,y:1},influences:[{boneId:'bone-a',weight:1}]}
  ],triangles:[[0,1,2]]};
  const posed=new Map([['bone-a',{start:{x:0,y:0.5},end:{x:1,y:0.5}}]]);
  const point=animationModel.deformPointWithArtworkMesh({x:0,y:0},mesh,[bone],posed);
  assert.deepEqual(point,{x:0,y:0.5});
});

test('lasso indices remain mapped to original strokes after active-layer filtering',()=>{
  const strokes=[[{x:0,y:0},{x:1,y:1}],[{x:.1,y:.1},{x:.9,y:.9}]];
  const polygon=[{x:.4,y:.4},{x:.6,y:.4},{x:.6,y:.6},{x:.4,y:.6}];
  assert.deepEqual(advancedDrawing.lassoStrokeIndices(strokes,polygon),[0,1]);
});


test('node insertion projects onto the closest segment and interpolates pressure',()=>{
  const points=[{x:0,y:0,pressure:.2},{x:1,y:0,pressure:.8}];
  const inserted=advancedDrawing.insertPointOnStroke(points,{x:.5,y:.03},.05);
  assert.ok(inserted);
  assert.equal(inserted.index,1);
  assert.equal(inserted.points.length,3);
  assert.equal(inserted.points[1].x,.5);
  assert.equal(inserted.points[1].pressure,.5);
  assert.equal(advancedDrawing.insertPointOnStroke(points,{x:.5,y:.2},.05),null);
});


test('removing an exposure from inside its held range removes that exposure',()=>{
  const doc=animationModel.createAnimationDocument('remove-held');
  const first=animationModel.createBlankCel(doc.layers[0],0,8);
  const second=animationModel.createBlankCel(first,8,4);
  const removed=animationModel.removeExposure(second,3);
  assert.equal(animationModel.exposureAtFrame(removed,3),null);
  assert.equal(animationModel.exposureAtFrame(removed,8)?.frame,8);
  assert.equal(animationModel.exposureAtFrame(removed,11)?.frame,8);
  assert.equal(animationModel.exposureAtFrame(removed,12),null);
});


test('smooth Bézier handles are symmetric and can be cleared',()=>{
  const points=[{x:0,y:0},{x:.5,y:.5},{x:1,y:0}];
  const smooth=advancedDrawing.setSmoothNodeHandles(points,1);
  assert.ok(Math.abs(smooth[1].handleIn.x-1/3)<1e-10); assert.equal(smooth[1].handleIn.y,.5);
  assert.deepEqual(smooth[1].handleOut,{x:2/3,y:.5});
  const cleared=advancedDrawing.clearNodeHandles(smooth,1);
  assert.equal(cleared[1].handleIn,undefined);
  assert.equal(cleared[1].handleOut,undefined);
});


test('mesh refinement preserves corners and interpolates normalized weights',()=>{
  const bones=[animationModel.createBone('a','A',{x:0,y:0},{x:1,y:0}),animationModel.createBone('b','B',{x:0,y:0},{x:0,y:1})];
  const mesh={id:'mesh',layerId:'layer',vertices:[
    {position:{x:0,y:0},influences:[{boneId:'a',weight:1}]},
    {position:{x:1,y:0},influences:[{boneId:'a',weight:1}]},
    {position:{x:0,y:1},influences:[{boneId:'b',weight:1}]}
  ],triangles:[[0,1,2]]};
  const refined=animationModel.refineArtworkMesh(mesh,bones);
  assert.equal(mesh.vertices.length,3);
  assert.equal(refined.vertices.length,4);
  assert.deepEqual(refined.triangles,[[0,1,3],[1,2,3],[2,0,3]]);
  assert.ok(Math.abs(refined.vertices[3].position.x-1/3)<1e-9);
  assert.ok(Math.abs(refined.vertices[3].influences.reduce((sum,item)=>sum+item.weight,0)-1)<1e-9);
  assert.throws(()=>animationModel.refineArtworkMesh({...mesh,triangles:[[0,0,2]]},bones));
});


test('moving exposures preserves holds and rejects overlaps and locked layers',()=>{
  const doc=animationModel.createAnimationDocument('move');
  const first=animationModel.createBlankCel(doc.layers[0],0,2);
  const layer=animationModel.createBlankCel(first,8,2);
  const exposure=layer.exposures[0];
  const moved=animationModel.moveExposure(layer,exposure.id,3,doc.durationFrames);
  assert.equal(moved.exposures[0].frame,3);
  assert.equal(moved.exposures[0].hold,2);
  assert.equal(layer.exposures[0].frame,0);
  assert.throws(()=>animationModel.moveExposure(layer,exposure.id,7,doc.durationFrames));
  assert.throws(()=>animationModel.moveExposure({...layer,locked:true},exposure.id,3,doc.durationFrames));
  assert.throws(()=>animationModel.moveExposure(layer,exposure.id,-1,doc.durationFrames));
});

test('merge preserves layer edits and does not resurrect deleted pose keys', () => {
  const rig = sceneModel.starterRig();
  const key = frame => ({ frame, root: rig.root, target: rig.target, easing: 'linear' });
  const scene = sceneModel.createSceneChunk(rig, [], [key(0), key(12)]);
  const document = animationModel.sceneToAnimationDocument(scene);
  scene.keyframes = [key(0)];
  scene.layers[0] = { ...scene.layers[0], name: 'Changed', visible: false, locked: true, opacity: 0.4, blendMode: 'multiply' };
  const merged = animationModel.mergeSceneIntoAnimationDocument(scene, document, 0);
  assert.deepEqual(merged.poseKeyframes.map(k => k.frame), [0]);
  assert.equal(merged.layers[0].name, 'Changed');
  assert.equal(merged.layers[0].visible, false);
  assert.equal(merged.layers[0].locked, true);
  assert.equal(merged.layers[0].opacity, 0.4);
  assert.equal(merged.layers[0].blendMode, 'multiply');
});

test('portable backup restores full scene and multi-cel document under a new identity', () => {
  const scene = sceneModel.createSceneChunk(sceneModel.starterRig());
  scene.audioOffsetFrames = 12;
  scene.audioMarkers = [{ frame: 5, label: 'beat' }];
  const document = animationModel.sceneToAnimationDocument(scene, 0);
  document.layers[0] = animationModel.createBlankCel(document.layers[0], 10);
  const restored = animationModel.restoreProjectBackup({ format: 'craft-motion-project', version: 1, scene, document }, 'scene-new');
  assert.equal(restored.scene.id, 'scene-new');
  assert.equal(restored.document.id, 'scene-new');
  assert.equal(restored.scene.audioOffsetFrames, 12);
  assert.deepEqual(restored.scene.audioMarkers, scene.audioMarkers);
  assert.deepEqual(restored.document.layers, document.layers);
  assert.notEqual(scene.id, restored.scene.id);
});
test('portable backup rejects unsupported and mismatched documents', () => {
  const scene = sceneModel.createSceneChunk(sceneModel.starterRig());
  const document = animationModel.sceneToAnimationDocument(scene, 0);
  assert.throws(() => animationModel.restoreProjectBackup({}, 'new'));
  assert.throws(() => animationModel.restoreProjectBackup({ format: 'craft-motion-project', version: 1, scene, document: { ...document, id: 'other' } }, 'new'));
});


test('saving a blank frame does not create exposures on empty layers',()=>{
  const scene=sceneModel.createSceneChunk(sceneModel.starterRig(),[],[],undefined,false,undefined,undefined,false,1,.32,'blank-frame','Blank frame');
  const doc=animationModel.sceneToAnimationDocument(scene,0);
  doc.layers[0].exposures[0].hold=1;
  const original=doc.layers.map(layer=>layer.exposures.length);
  const saved=animationModel.mergeSceneIntoAnimationDocument(scene,doc,10);
  assert.deepEqual(saved.layers.map(layer=>layer.exposures.length),original);
  assert.equal(animationModel.exposureAtFrame(saved.layers[0],10),null);
});

test('drawing on a blank frame creates only the required cel',()=>{
  const scene=sceneModel.createSceneChunk(sceneModel.starterRig(),[],[],undefined,false,undefined,undefined,false,1,.32,'blank-frame-draw','Blank frame');
  const doc=animationModel.sceneToAnimationDocument(scene,0);
  doc.layers[0].exposures[0].hold=1;
  const layerId=doc.layers[0].id;
  scene.drawings=[{layerId,points:[{x:.1,y:.2},{x:.3,y:.4}],color:'#fff',width:2}];
  const saved=animationModel.mergeSceneIntoAnimationDocument(scene,doc,10);
  const exposure=animationModel.exposureAtFrame(saved.layers[0],10);
  assert.ok(exposure);
  assert.equal(saved.layers[0].cels.find(cel=>cel.id===exposure.sourceCelId).strokes.length,1);
  assert.deepEqual(animationModel.validateAnimationDocument(saved),[]);
});


test('lasso intersection handles outside-to-outside crossings and near-collinear edges',()=>{
  const box=[{x:0.2,y:0.2},{x:0.8,y:0.2},{x:0.8,y:0.8},{x:0.2,y:0.8}];
  assert.deepEqual(advancedDrawing.lassoStrokeIndices([[{x:0.05,y:0.5},{x:0.95,y:0.5}]],box),[0]);
  const almostBoundary=[{x:0.1,y:0.2+1e-12},{x:0.9,y:0.2+1e-12}];
  assert.deepEqual(advancedDrawing.lassoStrokeIndices([almostBoundary],box),[0]);
  assert.deepEqual(advancedDrawing.lassoStrokeIndices([[{x:0.05,y:0.05},{x:0.1,y:0.1}]],box),[]);
  assert.deepEqual(advancedDrawing.lassoStrokeIndices([[{x:0.05,y:0.2},{x:0.15,y:0.2}]],box),[]);
});

test('bone shaft hit testing measures the full segment, including interior points',()=>{
  const start={x:0,y:0},end={x:1,y:0};
  assert.equal(advancedDrawing.distanceToSegment({x:.5,y:.01},start,end),.01);
  assert.ok(Math.abs(advancedDrawing.distanceToSegment({x:.5,y:.2},start,end)-.2)<1e-12);
  assert.ok(Math.abs(advancedDrawing.distanceToSegment({x:1.2,y:0},start,end)-.2)<1e-12);
  assert.equal(advancedDrawing.distanceToSegment({x:0,y:.3},{x:0,y:0},{x:0,y:0}),.3);
});


test('drawing geometry helpers report bounds and length-weighted centroid',()=>{
  const points=[{x:0,y:0},{x:2,y:0},{x:2,y:2}];
  assert.deepEqual(advancedDrawing.strokeBounds(points),{left:0,top:0,right:2,bottom:2,width:2,height:2});
  const center=advancedDrawing.strokeCentroid(points);
  assert.ok(Math.abs(center.x-1.5)<1e-9&&Math.abs(center.y-.5)<1e-9);
  assert.equal(advancedDrawing.strokeBounds([]),null);
  assert.equal(advancedDrawing.strokeCentroid([]),null);
});

test('pressure normalization clamps invalid and out-of-range pen values',()=>{
  assert.equal(advancedDrawing.normalizePressure(-2),0);
  assert.equal(advancedDrawing.normalizePressure(2),1);
  assert.equal(advancedDrawing.normalizePressure(Number.NaN),.5);
  assert.equal(advancedDrawing.normalizePressure(undefined,.25),.25);
});

test('stroke reversal clones points and preserves pressure metadata',()=>{
  const points=[{x:0,y:0,pressure:.2},{x:1,y:1,pressure:.8}];
  const reversed=advancedDrawing.reverseStroke(points);
  assert.deepEqual(reversed,[points[1],points[0]]);
  assert.notEqual(reversed[0],points[1]);
  assert.deepEqual(points[0],{x:0,y:0,pressure:.2});
});

test('stroke mirroring reflects coordinates and bezier handles',()=>{
  const mirrored=advancedDrawing.mirrorStroke([{x:.2,y:.3,handleIn:{x:.1,y:.4},handleOut:{x:.4,y:.2}}],'x',.5);
  assert.deepEqual(mirrored[0],{x:.8,y:.3,handleIn:{x:.9,y:.4},handleOut:{x:.6,y:.2}});
});

test('closing a stroke is idempotent and does not mutate source points',()=>{
  const points=[{x:0,y:0},{x:1,y:0},{x:1,y:1}];
  const closed=advancedDrawing.closeStroke(points);
  assert.equal(closed.length,4);
  assert.deepEqual(closed[3],points[0]);
  assert.equal(advancedDrawing.closeStroke(closed).length,4);
  assert.equal(points.length,3);
});

test('resampling uses arc length spacing and preserves final endpoint',()=>{
  const sampled=advancedDrawing.resampleStroke([{x:0,y:0,pressure:0},{x:1,y:0,pressure:1}],.25);
  assert.equal(sampled.length,5);
  assert.equal(sampled[2].x,.5);
  assert.equal(sampled[2].pressure,.5);
  assert.equal(sampled[4].x,1);
  assert.throws(()=>advancedDrawing.resampleStroke([{x:0,y:0},{x:1,y:0}],0),/Spacing/);
});

test('stroke simplification removes near-collinear intermediate points',()=>{
  const simplified=advancedDrawing.simplifyStroke([{x:0,y:0},{x:.5,y:.001},{x:1,y:0}],.01);
  assert.deepEqual(simplified,[{x:0,y:0},{x:1,y:0}]);
  assert.throws(()=>advancedDrawing.simplifyStroke([], -1),/Tolerance/);
});

test('eraser splits a stroke into independent retained runs',()=>{
  const points=[{x:0,y:0},{x:.2,y:0},{x:.5,y:0},{x:.8,y:0},{x:1,y:0}];
  const runs=advancedDrawing.eraseStrokeAtPoint(points,{x:.5,y:0},.1);
  assert.deepEqual(runs,[[points[0],points[1]],[points[3],points[4]]]);
  assert.equal(advancedDrawing.eraseStrokeAtPoint(points,{x:.5,y:0},2).length,0);
});

test('stroke sampling interpolates by arc distance and returns null for invalid input',()=>{
  const points=[{x:0,y:0,pressure:0},{x:1,y:0,pressure:1},{x:1,y:1,pressure:0}];
  const sample=advancedDrawing.sampleStrokeAtDistance(points,1.5);
  assert.deepEqual(sample,{x:1,y:.5,pressure:.5});
  assert.equal(advancedDrawing.sampleStrokeAtDistance([],1),null);
  assert.equal(advancedDrawing.sampleStrokeAtDistance(points,Number.NaN),null);
});

test('stroke eraser and simplifier leave caller-owned point objects untouched',()=>{
  const points=[{x:0,y:0,pressure:.3},{x:.5,y:.01,pressure:.5},{x:1,y:0,pressure:.7}];
  const snapshot=structuredClone(points);
  advancedDrawing.eraseStrokeAtPoint(points,{x:.5,y:0},.1);
  advancedDrawing.simplifyStroke(points,.02);
  assert.deepEqual(points,snapshot);
});


test('moving a vector node translates its Bézier handles without mutating source',()=>{
  const source=[{x:0,y:0},{x:1,y:1,handleIn:{x:.8,y:.9},handleOut:{x:1.2,y:1.1}}];
  const moved=advancedDrawing.moveStrokeNode(source,1,{x:2,y:3});
  assert.deepEqual(moved[1],{x:2,y:3,handleIn:{x:1.8,y:2.9},handleOut:{x:2.2,y:3.1}});
  assert.deepEqual(source[1].handleIn,{x:.8,y:.9});
  assert.throws(()=>advancedDrawing.moveStrokeNode(source,8,{x:0,y:0}),/index/);
});

test('deleting vector nodes preserves the two-node minimum',()=>{
  const points=[{x:0,y:0},{x:.5,y:.2},{x:1,y:0}];
  assert.deepEqual(advancedDrawing.deleteStrokeNode(points,1),[points[0],points[2]]);
  assert.deepEqual(advancedDrawing.deleteStrokeNode(points.slice(0,2),0),points.slice(0,2));
  assert.throws(()=>advancedDrawing.deleteStrokeNode(points,4),/index/);
});

test('vector node handles can be independently set and cleared',()=>{
  const points=[{x:0,y:0},{x:1,y:1}];
  const set=advancedDrawing.setStrokeNodeHandle(points,1,'in',{x:.8,y:.9});
  assert.deepEqual(set[1].handleIn,{x:.8,y:.9});
  const cleared=advancedDrawing.setStrokeNodeHandle(set,1,'in',null);
  assert.equal(cleared[1].handleIn,undefined);
  assert.throws(()=>advancedDrawing.setStrokeNodeHandle(points,1,'out',{x:Infinity,y:0}),/finite/);
});

test('smooth-node toggle alternates between symmetric handles and sharp corners',()=>{
  const points=[{x:0,y:0},{x:.5,y:.5},{x:1,y:0}];
  const smooth=advancedDrawing.toggleSmoothStrokeNode(points,1);
  assert.ok(smooth[1].handleIn&&smooth[1].handleOut);
  assert.equal(advancedDrawing.toggleSmoothStrokeNode(smooth,1)[1].handleIn,undefined);
  assert.throws(()=>advancedDrawing.toggleSmoothStrokeNode(points,0),/interior/);
});

test('reversing stroke direction swaps Bézier handle roles',()=>{
  const points=[{x:0,y:0,handleOut:{x:.2,y:.1}},{x:1,y:1,handleIn:{x:.8,y:.9}}];
  const reversed=advancedDrawing.reverseStrokeDirection(points);
  assert.deepEqual(reversed[0].handleOut,{x:.8,y:.9});
  assert.deepEqual(reversed[1].handleIn,{x:.2,y:.1});
  assert.deepEqual(points[0].handleOut,{x:.2,y:.1});
});

test('joining strokes chooses nearest endpoints and respects maximum gap',()=>{
  const joined=advancedDrawing.joinStrokes([{x:0,y:0},{x:1,y:0}],[{x:2,y:0},{x:3,y:0}],1.1);
  assert.deepEqual(joined,[{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:3,y:0}]);
  assert.equal(advancedDrawing.joinStrokes([{x:0,y:0}],[{x:2,y:0}],.5),null);
});

test('cubic Bézier sampling clamps parameter and returns exact endpoints',()=>{
  const p0={x:0,y:0},p1={x:0,y:1},p2={x:1,y:1},p3={x:1,y:0};
  assert.deepEqual(advancedDrawing.cubicBezierPoint(p0,p1,p2,p3,0),p0);
  assert.deepEqual(advancedDrawing.cubicBezierPoint(p0,p1,p2,p3,1),p3);
  assert.deepEqual(advancedDrawing.cubicBezierPoint(p0,p1,p2,p3,2),p3);
});

test('stroke length sums segment distances',()=>{
  assert.equal(advancedDrawing.strokeLength([{x:0,y:0},{x:3,y:0},{x:3,y:4}]),7);
  assert.equal(advancedDrawing.strokeLength([]),0);
});

test('extending a stroke projects its final segment direction',()=>{
  assert.deepEqual(advancedDrawing.extendStroke([{x:0,y:0},{x:1,y:0}],2),[{x:0,y:0},{x:1,y:0},{x:3,y:0,handleIn:undefined,handleOut:undefined}]);
  assert.throws(()=>advancedDrawing.extendStroke([{x:0,y:0}],1),/two nodes/);
});

test('trimming a stroke clips exact arc-length boundaries',()=>{
  const trimmed=advancedDrawing.trimStroke([{x:0,y:0},{x:2,y:0},{x:2,y:2}],1,3);
  assert.deepEqual(trimmed,[{x:1,y:0,pressure:.5},{x:2,y:0,pressure:.5},{x:2,y:1,pressure:.5}]);
  assert.deepEqual(advancedDrawing.trimStroke([{x:0,y:0},{x:1,y:0}],2,3),[]);
  assert.throws(()=>advancedDrawing.trimStroke([],3,1),/trim interval/);
});


test('closest-point projection reports nearest segment and clamped parameter',()=>{
  const hit=advancedDrawing.closestPointOnStroke([{x:0,y:0},{x:1,y:0},{x:1,y:1}],{x:.4,y:.2});
  assert.equal(hit.segmentIndex,0);
  assert.equal(hit.t,.4);
  assert.ok(Math.abs(hit.distance-.2)<1e-9);
  assert.equal(advancedDrawing.closestPointOnStroke([],{x:0,y:0}),null);
});

test('duplicate-node cleanup preserves distinct points and validates epsilon',()=>{
  const clean=advancedDrawing.removeDuplicateStrokePoints([{x:0,y:0},{x:0,y:0},{x:1,y:0}]);
  assert.deepEqual(clean,[{x:0,y:0},{x:1,y:0}]);
  assert.throws(()=>advancedDrawing.removeDuplicateStrokePoints([], -1),/Epsilon/);
});

test('polygon signed area identifies winding and degenerate paths',()=>{
  assert.equal(advancedDrawing.polygonSignedArea([{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:0,y:2}]),4);
  assert.equal(advancedDrawing.polygonSignedArea([{x:0,y:0},{x:0,y:2},{x:2,y:2},{x:2,y:0}]),-4);
  assert.equal(advancedDrawing.polygonSignedArea([{x:0,y:0},{x:1,y:1}]),0);
});

test('fit-to-rectangle scales and centres stroke while transforming handles',()=>{
  const fitted=advancedDrawing.fitStrokeToRect([{x:0,y:0,handleOut:{x:1,y:0}},{x:2,y:1}],{x:10,y:20,width:20,height:20});
  assert.deepEqual(fitted[0],{x:10,y:25,handleOut:{x:20,y:25}});
  assert.deepEqual(fitted[1],{x:30,y:35});
});

test('pressure curve validates gamma and applies a deterministic response',()=>{
  const curved=advancedDrawing.applyPressureCurve([{x:0,y:0,pressure:.5}],2);
  assert.equal(curved[0].pressure,.25);
  assert.throws(()=>advancedDrawing.applyPressureCurve([],0),/gamma/);
});

test('stroke taper fades both ends without altering geometry',()=>{
  const tapered=advancedDrawing.taperStroke([{x:0,y:0,pressure:1},{x:5,y:0,pressure:1},{x:10,y:0,pressure:1}],.2,.2);
  assert.equal(tapered[0].pressure,0);
  assert.equal(tapered[1].pressure,1);
  assert.equal(tapered[2].pressure,0);
  assert.equal(tapered[1].x,5);
});

test('stroke offset moves a horizontal path along its normal',()=>{
  const shifted=advancedDrawing.offsetStroke([{x:0,y:0},{x:2,y:0}],1);
  assert.deepEqual(shifted,[{x:0,y:1},{x:2,y:1}]);
  assert.throws(()=>advancedDrawing.offsetStroke([],Infinity),/finite/);
});

test('stroke-rectangle intersection detects crossings and rejects distant paths',()=>{
  const rect={left:0,top:0,right:1,bottom:1};
  assert.equal(advancedDrawing.strokeIntersectsRect([{x:-1,y:.5},{x:2,y:.5}],rect),true);
  assert.equal(advancedDrawing.strokeIntersectsRect([{x:2,y:2},{x:3,y:3}],rect),false);
});

test('stroke intersection supports point and polyline tolerance checks',()=>{
  assert.equal(advancedDrawing.strokesIntersect([{x:0,y:0},{x:1,y:0}],[{x:.5,y:.1},{x:.5,y:1}],.11),true);
  assert.equal(advancedDrawing.strokesIntersect([{x:0,y:0}],[{x:1,y:1}],.1),false);
  assert.throws(()=>advancedDrawing.strokesIntersect([],[], -1),/Tolerance/);
});

test('splitting at an existing node creates two paths with a shared endpoint',()=>{
  const split=advancedDrawing.splitStrokeAtNode([{x:0,y:0},{x:1,y:1},{x:2,y:0}],1);
  assert.deepEqual(split,[[{x:0,y:0},{x:1,y:1}],[{x:1,y:1},{x:2,y:0}]]);
  assert.equal(advancedDrawing.splitStrokeAtNode([{x:0,y:0},{x:1,y:1}],0),null);
});

test('properties inspector exposes contextual tool, object, frame and document controls',()=>{
  assert.match(appSource,/aria-label="Properties context"/);
  assert.match(appSource,/setPropertyTab\('Tool'\)/);
  for(const tab of ['Tool','Object','Frame','Document']) assert.ok(appSource.includes("propertyTab==='"+tab+"'"));
  assert.match(appSource,/onClick=\{createTimelineCel\}/);
  assert.match(appSource,/onClick=\{duplicateTimelineCel\}/);
  assert.match(appSource,/onClick=\{removeTimelineExposure\}/);
});

test('brush opacity and pressure controls connect to drawing and document serialization',()=>{
  for(const label of ['Brush opacity','Pressure curve','Start taper','End taper','Brush preview']) assert.ok(appSource.includes(label));
  assert.match(appSource,/opacity:brushOpacity/);
  assert.match(appSource,/taperStroke\(/);
  assert.match(appSource,/ctx\.globalAlpha\*=clamp\(strokeOpacity/);
});

test('eraser settings are independent and erasing protects other layers',()=>{
  assert.match(appSource,/craftos\.eraser-size/);
  assert.match(appSource,/aria-label="Eraser preset"/);
  assert.match(appSource,/aria-label="Eraser size"/);
  assert.match(appSource,/eraseVectorStroke\(stroke,point/);
  for(const label of ['Eraser shape','Eraser hardness','Eraser opacity','Eraser pressure']) assert.ok(appSource.includes(label));
  assert.match(appSource,/layer\.id!==activeLayerId/);
});

test('mesh pin and corrective authoring are wired to the inspector',()=>{
  assert.match(appSource,/editMeshVertex/);
  assert.match(appSource,/Pin vertex/);
  assert.match(appSource,/Corrective X/);
  assert.match(appSource,/Layer and rig connection graph/);
});
test('GIF export is exposed',()=>{
  assert.match(appSource,/onClick=\{exportGif\}/);
});
