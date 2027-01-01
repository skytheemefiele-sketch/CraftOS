import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/ai/localObjectCutout.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  .outputText.replace("import { FilesetResolver, InteractiveSegmenter } from '@mediapipe/tasks-vision';", '');
const { interactiveMaskToPatch } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

function installCanvasMock() {
  globalThis.document = { createElement() { return {
    width: 0, height: 0,
    getContext() { return {
      createImageData(width,height) { return { data: new Uint8ClampedArray(width*height*4) }; },
      putImageData() {}, drawImage() {}, set globalCompositeOperation(value) {}, set filter(value) {}
    }; },
    toDataURL() { return 'data:image/png;base64,AAAA'; }
  }; } };
}

test('point-prompted object mask becomes a separate transparent raster layer', () => {
  installCanvasMock();
  const image = { naturalWidth: 640, naturalHeight: 480 };
  const mask = { width: 2, height: 2, getAsFloat32Array: () => new Float32Array([0.1,0.9,0.8,0.2]) };
  const patch = interactiveMaskToPatch(image, mask, 1080, 1920, 5, 7, 0.5);
  assert.equal(patch.representation, 'native-raster');
  assert.equal(patch.addLayers[0].name, 'Object cutout');
  assert.equal(patch.addCels[0].exposure.frame, 7);
  assert.match(patch.addCels[0].cel.rasterDataUrl, /^data:image\\/png;base64,/);
  assert.deepEqual(patch.warnings?.length, 1);
});

test('invalid dimensions, non-finite masks and invalid thresholds are rejected', () => {
  installCanvasMock();
  const image = { naturalWidth: 640, naturalHeight: 480 };
  const mask = { width: 2, height: 2, getAsFloat32Array: () => new Float32Array([0,1,1,0]) };
  assert.throws(() => interactiveMaskToPatch(image, mask, 0, 1920, 1, 0), /invalid_object_cutout_document_dimensions/);
  assert.throws(() => interactiveMaskToPatch(image, mask, 1080, 1920, 1, 0, 1), /invalid_object_cutout_document_dimensions/);
  assert.throws(() => interactiveMaskToPatch(image, { ...mask, getAsFloat32Array: () => new Float32Array([0,1,NaN,0]) }, 1080, 1920, 1, 0), /invalid_interactive_segmentation_mask/);
  assert.throws(() => interactiveMaskToPatch(image, { ...mask, width: 3 }, 1080, 1920, 1, 0), /invalid_interactive_segmentation_mask/);
});
