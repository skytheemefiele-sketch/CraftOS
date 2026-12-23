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
