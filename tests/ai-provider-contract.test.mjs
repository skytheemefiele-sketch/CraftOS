import test from 'node:test';
import assert from 'node:assert/strict';
import { hasValidAIProviderPatch } from '../server/aiProviderContract.js';

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pT8AAAAASUVORK5CYII=';
const vectorCel = (id = 'vector-cel') => ({ id, layerId: 'layer-vector', strokes: [], meshes: [] });
const rasterCel = (id = 'raster-cel', rasterDataUrl = png) => ({ id, layerId: 'layer-raster', strokes: [], meshes: [], rasterDataUrl });
const exposure = (id, sourceCelId, frame = 0) => ({ id, sourceCelId, frame, hold: 1 });
const patch = (representation, addCels) => ({
  schemaVersion: 1, id: 'patch-1', baseRevision: 7, representation,
  operation: 'Generate editable cels', addLayers: [], addCels
});

test('server provider contract accepts native vector patches', () => {
  assert.equal(hasValidAIProviderPatch(patch('native-vector', [
    { layerId: 'layer-vector', cel: vectorCel(), exposure: exposure('exp-1', 'vector-cel') }
  ]), 7), true);
});

test('server provider contract accepts native raster patches', () => {
  assert.equal(hasValidAIProviderPatch(patch('native-raster', [
    { layerId: 'layer-raster', cel: rasterCel(), exposure: exposure('exp-1', 'raster-cel') }
  ]), 7), true);
});

test('server provider contract accepts hybrid patches with both representations', () => {
  assert.equal(hasValidAIProviderPatch(patch('hybrid', [
    { layerId: 'layer-vector', cel: vectorCel(), exposure: exposure('exp-1', 'vector-cel') },
    { layerId: 'layer-raster', cel: rasterCel(), exposure: exposure('exp-2', 'raster-cel', 1) }
  ]), 7), true);
});

test('server provider contract rejects stale revisions and empty output', () => {
  assert.equal(hasValidAIProviderPatch(patch('native-vector', [
    { layerId: 'layer-vector', cel: vectorCel(), exposure: exposure('exp-1', 'vector-cel') }
  ]), 8), false);
  assert.equal(hasValidAIProviderPatch(patch('native-vector', []), 7), false);
});

test('server provider contract rejects malformed raster and representation mismatches', () => {
  assert.equal(hasValidAIProviderPatch(patch('native-raster', [
    { layerId: 'layer-raster', cel: rasterCel('bad', 'data:image/svg+xml;base64,PHN2Zz4='), exposure: exposure('exp-1', 'bad') }
  ]), 7), false);
  assert.equal(hasValidAIProviderPatch(patch('native-vector', [
    { layerId: 'layer-raster', cel: rasterCel(), exposure: exposure('exp-1', 'raster-cel') }
  ]), 7), false);
});

test('server provider contract rejects aggregate raster payload above 11 MiB', () => {
  const large = 'data:image/png;base64,' + 'A'.repeat(6 * 1024 * 1024);
  const value = patch('native-raster', [0, 1].map(index => ({
    layerId: 'layer-raster',
    cel: rasterCel('raster-' + index, large),
    exposure: exposure('exp-' + index, 'raster-' + index, index * 2)
  })));
  assert.equal(hasValidAIProviderPatch(value, 7), false);
});
