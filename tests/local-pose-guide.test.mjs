import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/ai/localPoseGuide.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
}).outputText.replace("import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';", '');
const { poseLandmarksToPatch } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

const landmarks = Array.from({ length: 33 }, (_, index) => ({
  x: 0.2 + (index % 5) * 0.1,
  y: 0.1 + Math.floor(index / 5) * 0.1,
  visibility: 0.99,
  presence: 0.99
}));

test('pose landmarks become a separate editable vector layer and cel', () => {
  const patch = poseLandmarksToPatch([landmarks], 1000, 800, 7, 12);
  assert.equal(patch.representation, 'native-vector');
  assert.equal(patch.addLayers.length, 1);
  assert.equal(patch.addCels.length, 1);
  assert.equal(patch.addCels[0].exposure.frame, 12);
  assert.ok(patch.addCels[0].cel.strokes.length > 20);
  assert.ok(patch.addCels[0].cel.strokes.every(stroke => stroke.points.length === 2));
  assert.equal(patch.addCels[0].cel.rasterDataUrl, undefined);
});

test('low-confidence or missing pose landmarks are not drawn', () => {
  const hidden = landmarks.map(point => ({ ...point, visibility: 0.01, presence: 0.01 }));
  assert.throws(() => poseLandmarksToPatch([hidden], 1000, 800, 7, 0), /pose_landmarks_not_visible/);
  assert.throws(() => poseLandmarksToPatch([], 1000, 800, 7, 0), /pose_not_detected/);
});

test('invalid document dimensions and revisions are rejected', () => {
  assert.throws(() => poseLandmarksToPatch([landmarks], 0, 800, 7, 0), /invalid_pose_guide_document_dimensions/);
  assert.throws(() => poseLandmarksToPatch([landmarks], 1000, 800, 0, 0), /invalid_pose_guide_document_dimensions/);
});
