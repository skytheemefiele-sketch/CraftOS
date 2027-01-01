import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/ai/localPersonCutout.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
}).outputText.replace("import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';", '');
const { segmentationMaskToPatch } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

function installCanvasMock() {
  globalThis.document = {
    createElement() {
      const canvas = {
        width: 0,
        height: 0,
        getContext() {
          return {
            createImageData(width, height) { return { data: new Uint8ClampedArray(width * height * 4) }; },
            putImageData() {},
            drawImage() {},
            set globalCompositeOperation(value) {},
            set filter(value) {}
          };
        },
        toDataURL() { return 'data:image/png;base64,AAAA'; }
      };
      return canvas;
    }
  };
}

test('person segmentation becomes a separate transparent raster layer', () => {
  installCanvasMock();
  const image = { naturalWidth: 640, naturalHeight: 480 };
  const mask = { width: 2, height: 2, getAsUint8Array: () => new Uint8Array([0, 1, 1, 0]) };
  const patch = segmentationMaskToPatch(image, mask, 1080, 1920, 4, 3, 128);
  assert.equal(patch.representation, 'native-raster');
  assert.equal(patch.addLayers.length, 1);
  assert.equal(patch.addLayers[0].type, 'raster');
  assert.equal(patch.addLayers[0].name, 'Person cutout');
  assert.equal(patch.addCels[0].exposure.frame, 3);
  assert.equal(patch.addCels[0].cel.strokes.length, 0);
  assert.equal(patch.addCels[0].cel.meshes.length, 0);
  assert.match(patch.addCels[0].cel.rasterDataUrl, /^data:image\/png;base64,/);
});

test('invalid dimensions, masks and thresholds are rejected', () => {
  installCanvasMock();
  const image = { naturalWidth: 640, naturalHeight: 480 };
  const mask = { width: 2, height: 2, getAsUint8Array: () => new Uint8Array([0, 1, 1, 0]) };
  assert.throws(() => segmentationMaskToPatch(image, mask, 0, 1920, 4, 0), /invalid_cutout_document_dimensions/);
  assert.throws(() => segmentationMaskToPatch(image, mask, 1080, 1920, 4, 0, 0), /invalid_cutout_document_dimensions/);
  assert.throws(() => segmentationMaskToPatch(image, { ...mask, width: 3 }, 1080, 1920, 4, 0), /invalid_segmentation_mask/);
  assert.throws(() => segmentationMaskToPatch(image, mask, 3000, 3000, 4, 0), /invalid_cutout_document_dimensions/);
});
