import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function loadTs(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
}

const interpolation = await loadTs('../src/ai/frameInterpolation.ts');
const contracts = await loadTs('../src/ai/contracts.ts');

test('RIFE input dimensions preserve aspect ratio and pad to multiples of 32', () => {
  assert.deepEqual(interpolation.paddedFrameDimensions(100, 50), {
    contentWidth: 100, contentHeight: 50, width: 128, height: 64
  });
  assert.deepEqual(interpolation.paddedFrameDimensions(1920, 1080, 768), {
    contentWidth: 768, contentHeight: 432, width: 768, height: 448
  });
  assert.throws(() => interpolation.paddedFrameDimensions(0, 100), /invalid_interpolation_frame/);
});

test('RIFE output becomes a validated, separate native-raster cel at the selected frame', () => {
  const patch = interpolation.buildRifeInterpolationPatch({
    frame: 4, durationFrames: 12, baseRevision: 7,
    rasterDataUrl: 'data:image/png;base64,AA==',
    layerId: 'ai-rife-layer-1', celId: 'ai-rife-cel-1',
    exposureId: 'ai-rife-exposure-1', patchId: 'ai-rife-patch-1'
  });
  assert.equal(patch.operation, 'rife-frame-interpolation');
  assert.equal(patch.representation, 'native-raster');
  assert.equal(patch.addLayers.length, 1);
  assert.equal(patch.addCels[0].exposure.frame, 4);
  assert.equal(patch.addCels[0].cel.rasterDataUrl, 'data:image/png;base64,AA==');
  assert.doesNotThrow(() => contracts.validateAIProjectPatch(patch));
});

test('RIFE patch rejects boundary frames, invalid revisions and malformed raster payloads', () => {
  const base = {
    frame: 4, durationFrames: 12, baseRevision: 7,
    rasterDataUrl: 'data:image/png;base64,AA==',
    layerId: 'layer-1', celId: 'cel-1', exposureId: 'exposure-1', patchId: 'patch-1'
  };
  assert.throws(() => interpolation.buildRifeInterpolationPatch({ ...base, frame: 0 }), /invalid_interpolation_patch/);
  assert.throws(() => interpolation.buildRifeInterpolationPatch({ ...base, frame: 11 }), /invalid_interpolation_patch/);
  assert.throws(() => interpolation.buildRifeInterpolationPatch({ ...base, baseRevision: 0 }), /invalid_interpolation_patch/);
  assert.throws(() => interpolation.buildRifeInterpolationPatch({ ...base, rasterDataUrl: 'https://example.com/frame.png' }), /invalid_interpolation_patch/);
});

test('RIFE uses CPU/WASM only and never invokes WebGPU', async () => {
  const source = await readFile(new URL('../src/ai/frameInterpolation.ts', import.meta.url), 'utf8');
  assert.match(source, /executionProviders:\s*\['wasm'\]/);
  assert.doesNotMatch(source, /webgpu|ort\.webgpu|navigator\.gpu/i);
});
