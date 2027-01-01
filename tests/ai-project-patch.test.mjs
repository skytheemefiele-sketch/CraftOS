import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function loadTs(path, replacements = {}) {
  let source = await readFile(new URL(path, import.meta.url), 'utf8');
  for (const [from, to] of Object.entries(replacements)) source = source.replaceAll(from, to);
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import('data:text/javascript;base64,' + Buffer.from(compiled.outputText).toString('base64'));
}
const appSource = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const animationDocumentSource = await readFile(new URL('../src/animationDocument.ts', import.meta.url), 'utf8');
const animationDocumentUrl = 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(animationDocumentSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64');
const contracts = await loadTs('../src/ai/contracts.ts');
const contractsUrl = 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(await readFile(new URL('../src/ai/contracts.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64');
const patches = await loadTs('../src/ai/projectPatch.ts', { "'./contracts'": `'${contractsUrl}'`, "'../animationDocument'": `'${animationDocumentUrl}'` });

const document = () => ({
  schemaVersion: 2, id: 'scene-a', name: 'Test', width: 1080, height: 1920, fps: 24, durationFrames: 48, activeFrame: 0,
  loop: { start: 0, end: 47, enabled: true }, bones: [], poseKeyframes: [],
  layers: [{ id: 'ink', name: 'Ink', visible: true, locked: false, opacity: 1, blendMode: 'normal', type: 'vector', parentId: null,
    cels: [{ id: 'artist-cel', layerId: 'ink', strokes: [], meshes: [] }],
    exposures: [{ id: 'artist-exposure', frame: 0, sourceCelId: 'artist-cel', hold: 1 }] }]
});
const patch = (baseRevision = 3) => ({
  schemaVersion: 1, id: 'patch-1', baseRevision, representation: 'native-vector', operation: 'Add generated inbetween',
  addLayers: [], addCels: [{ layerId: 'ink', cel: { id: 'ai-cel', layerId: 'ink', strokes: [], meshes: [] }, exposure: { id: 'ai-exposure', frame: 12, sourceCelId: 'ai-cel', hold: 1 } }]
});

test('AI patch appends an editable cel without changing artist-authored content', () => {
  const source = document();
  const result = patches.applyAIProjectPatch(source, patch(), 3);
  assert.equal(result.layers[0].cels.length, 2);
  assert.equal(result.layers[0].cels[0].id, 'artist-cel');
  assert.equal(result.layers[0].exposures.length, 2);
  assert.equal(source.layers[0].cels.length, 1, 'source document is immutable');
});

test('AI patch rejects stale project revisions', () => {
  assert.throws(() => patches.applyAIProjectPatch(document(), patch(2), 3), /ai_patch_stale_revision/);
});

test('AI patch rejects overlapping exposures and duplicate cel IDs', () => {
  const source = document();
  const overlapping = patch();
  overlapping.addCels[0].exposure.frame = 0;
  assert.throws(() => patches.applyAIProjectPatch(source, overlapping, 3), /ai_patch_exposure_overlap/);
  const duplicate = patch();
  duplicate.addCels[0].cel.id = 'artist-cel';
  duplicate.addCels[0].exposure.sourceCelId = 'artist-cel';
  assert.throws(() => patches.applyAIProjectPatch(source, duplicate, 3), /ai_patch_invalid_or_duplicate_cel/);
});

test('AI patch rejects locked layers and out-of-range frames', () => {
  const locked = document(); locked.layers[0].locked = true;
  assert.throws(() => patches.applyAIProjectPatch(locked, patch(), 3), /ai_patch_target_layer_locked/);
  const outside = patch(); outside.addCels[0].exposure.frame = 48;
  assert.throws(() => patches.applyAIProjectPatch(document(), outside, 3), /ai_patch_frame_out_of_range/);
});

test('scene plan validates shot bounds and duplicate IDs', () => {
  const scene = { schemaVersion: 1, id: 'scene', title: 'Forest chase', fps: 24, durationFrames: 48, characterReferences: [], notes: [],
    shots: [{ id: 'shot-1', title: 'Run', description: 'Boy runs', startFrame: 0, durationFrames: 24, characterIds: [], propIds: [] }] };
  assert.doesNotThrow(() => contracts.validateScenePlan(scene));
  scene.shots.push({ ...scene.shots[0] });
  assert.throws(() => contracts.validateScenePlan(scene), /invalid_scene_shot/);
});

test('scene plan rejects unknown character references and invalid camera transforms', () => {
  const scene = { schemaVersion: 1, id: 'scene', title: 'Forest chase', fps: 24, durationFrames: 48,
    characterReferences: [], notes: [],
    shots: [{ id: 'shot-1', title: 'Run', description: 'Boy runs', startFrame: 0, durationFrames: 24,
      characterIds: ['missing-character'], propIds: [] }] };
  assert.throws(() => contracts.validateScenePlan(scene), /invalid_scene_shot/);
  scene.shots[0].characterIds = [];
  scene.shots[0].camera = { x: 0, y: 0, zoom: 0, rotation: 0 };
  assert.throws(() => contracts.validateScenePlan(scene), /invalid_scene_camera/);
});

test('scene plan rejects duplicate character IDs and oversized plans', () => {
  const character = { id: 'hero', name: 'Hero', referenceAssetIds: [], canonicalTraits: ['blue jacket'], version: 1 };
  const scene = { schemaVersion: 1, id: 'scene', title: 'Forest chase', fps: 24, durationFrames: 48,
    characterReferences: [character, { ...character }], notes: [],
    shots: [{ id: 'shot-1', title: 'Run', description: 'Hero runs', startFrame: 0, durationFrames: 24,
      characterIds: ['hero'], propIds: [] }] };
  assert.throws(() => contracts.validateScenePlan(scene), /duplicate_scene_character_reference/);
  scene.characterReferences = [];
  scene.shots = Array.from({ length: 201 }, (_, index) => ({
    id: 'shot-' + index, title: 'Shot', description: 'A bounded shot', startFrame: 0, durationFrames: 1,
    characterIds: [], propIds: []
  }));
  assert.throws(() => contracts.validateScenePlan(scene), /scene_plan_limits_exceeded/);
});

test('character reference requires explicit versioned reference assets', () => {
  assert.throws(() => contracts.validateCharacterReference({ id: 'hero', name: 'Hero', referenceAssetIds: [], canonicalTraits: [], version: 0 }), /invalid_character_reference/);
});

test('accepted AI patch is recorded as a dedicated undoable editor transaction', () => {
  const applyStart = appSource.indexOf('const applyAiProjectPatch=');
  const applyEnd = appSource.indexOf('\n  };', applyStart);
  const applyHandler = appSource.slice(applyStart, applyEnd);
  assert.ok(applyHandler.indexOf('flushHistory()') > applyHandler.indexOf('applyAIProjectPatch('));
  assert.ok(applyHandler.indexOf('flushHistory()') < applyHandler.indexOf('setAnimationDocument(next)'));
});

test('AI patch appends a native raster cel to a raster layer without changing artist content', () => {
  const source = document();
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pT8AAAAASUVORK5CYII=';
  source.layers[0].type = 'raster';
  source.layers[0].cels[0].rasterDataUrl = png;
  const raster = patch();
  raster.representation = 'native-raster';
  raster.addCels[0].cel.rasterDataUrl = png;
  const result = patches.applyAIProjectPatch(source, raster, 3);
  assert.equal(result.layers[0].type, 'raster');
  assert.equal(result.layers[0].cels.length, 2);
  assert.equal(result.layers[0].cels[0].rasterDataUrl, png);
  assert.equal(result.layers[0].cels[1].rasterDataUrl, png);
  assert.equal(source.layers[0].cels.length, 1, 'source document remains immutable');
});

test('animation document validation rejects malformed raster cel data URLs', () => {
  const source = document();
  source.layers[0].cels[0].rasterDataUrl = 'data:image/svg+xml;base64,PHN2Zz4=';
  assert.throws(() => patches.applyAIProjectPatch(source, patch(), 3), /rasterDataUrl/);
});

test('canvas renderer loads and draws active raster cels in layer order', () => {
  assert.match(appSource, /celRasterUrls/);
  assert.match(appSource, /timelineCel\?\.rasterDataUrl/);
  assert.match(appSource, /drawRasterLayer\(\{\.\.\.stackLayer,imageDataUrl:timelineCel\.rasterDataUrl/);
});

test('AI patch rejects raster cels on vector layers and oversized or malformed raster data', () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pT8AAAAASUVORK5CYII=';
  const wrongLayer = patch();
  wrongLayer.representation = 'native-raster';
  wrongLayer.addCels[0].cel.rasterDataUrl = png;
  assert.throws(() => patches.applyAIProjectPatch(document(), wrongLayer, 3), /ai_patch_representation_mismatch|ai_patch_raster_cel_requires_raster_layer/);
  const badData = patch();
  badData.representation = 'native-raster';
  badData.addCels[0].cel.rasterDataUrl = 'data:image/svg+xml;base64,PHN2Zz4=';
  assert.throws(() => patches.applyAIProjectPatch(document(), badData, 3), /invalid_ai_patch_raster_data/);
});

test('AI hybrid patches require both vector and raster cels', () => {
  const hybrid = patch();
  hybrid.representation = 'hybrid';
  assert.throws(() => patches.applyAIProjectPatch(document(), hybrid, 3), /ai_patch_representation_mismatch/);
});

test('AI patch rejects empty editable output', () => {
  const empty = patch();
  empty.addCels = [];
  assert.throws(() => patches.applyAIProjectPatch(document(), empty, 3), /invalid_ai_project_patch/);
});


test('AI patch enforces an aggregate raster payload limit across cels', () => {
  const rasterDataUrl = 'data:image/png;base64,' + 'A'.repeat(6 * 1024 * 1024);
  const value = {
    ...patch(),
    representation: 'native-raster',
    addCels: [0, 1].map(index => ({
      layerId: 'raster',
      cel: { id: 'raster-cel-' + index, layerId: 'raster', strokes: [], meshes: [], rasterDataUrl },
      exposure: { id: 'raster-exposure-' + index, frame: index * 2, sourceCelId: 'raster-cel-' + index, hold: 1 }
    }))
  };
  assert.throws(() => contracts.validateAIProjectPatch(value), /ai_patch_raster_payload_too_large/);
});


test('Pollinations native-raster layer patch is accepted as a new editable layer', () => {
  const source = document();
  const layerId = 'pollinations-layer';
  const celId = 'pollinations-cel';
  const raster = 'data:image/png;base64,aGVsbG8=';
  const value = {
    schemaVersion: 1, id: 'pollinations-patch', baseRevision: 3,
    representation: 'native-raster', operation: 'Generate illustration',
    addLayers: [{
      id: layerId, name: 'AI Illustration (Pollinations)', visible: true, locked: false,
      opacity: 1, blendMode: 'normal', type: 'raster', parentId: null, cels: [], exposures: []
    }],
    addCels: [{
      layerId,
      cel: { id: celId, layerId, strokes: [], meshes: [], rasterDataUrl: raster },
      exposure: { id: 'pollinations-exposure', frame: 0, sourceCelId: celId, hold: 1 }
    }]
  };
  const result = patches.applyAIProjectPatch(source, value, 3);
  assert.equal(result.layers.length, 2);
  assert.equal(result.layers[1].type, 'raster');
  assert.equal(result.layers[1].cels[0].rasterDataUrl, raster);
  assert.equal(source.layers.length, 1, 'original document remains unchanged');
});
