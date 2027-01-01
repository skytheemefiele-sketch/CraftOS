import { assertValidAnimationDocument, type AnimationDocument, type AnimationLayer, type DrawingCel } from '../animationDocument';
import { validateAIProjectPatch, type AIProjectPatch } from './contracts';

/**
 * Apply a staged AI patch without mutating or replacing any artist-authored cel.
 * The caller must pass the exact project revision against which the model worked.
 */
export function applyAIProjectPatch(
  source: AnimationDocument,
  patchValue: unknown,
  currentRevision: number
): AnimationDocument {
  assertValidAnimationDocument(source);
  validateAIProjectPatch(patchValue);
  const patch = patchValue as AIProjectPatch;
  if (patch.baseRevision !== currentRevision) throw new Error('ai_patch_stale_revision');

  const layerIds = new Set(source.layers.map(layer => layer.id));
  const celIds = new Set(source.layers.flatMap(layer => layer.cels.map(cel => cel.id)));
  const exposureIds = new Set(source.layers.flatMap(layer => layer.exposures.map(exposure => exposure.id)));
  const newLayers = patch.addLayers as unknown as AnimationLayer[];
  for (const layer of newLayers) {
    if (layerIds.has(layer.id)) throw new Error('ai_patch_duplicate_layer_id');
    layerIds.add(layer.id);
    if (layer.cels.length || layer.exposures.length) throw new Error('ai_patch_new_layer_must_be_empty');
    if (typeof layer.name !== 'string' || typeof layer.visible !== 'boolean' || typeof layer.locked !== 'boolean' ||
        !Number.isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1 ||
        !['vector','raster','group','audio'].includes(layer.type) ||
        !['normal','multiply','screen','add','overlay'].includes(layer.blendMode)) throw new Error('ai_patch_invalid_layer');
  }
  const parentById = new Map<string, string | null>([...source.layers, ...newLayers].map(layer => [layer.id, layer.parentId] as const));
  for (const layer of newLayers) {
    if (layer.parentId && !layerIds.has(layer.parentId)) throw new Error('ai_patch_parent_missing');
    const visited = new Set<string>([layer.id]);
    let parent = layer.parentId;
    while (parent) {
      if (visited.has(parent)) throw new Error('ai_patch_layer_cycle');
      visited.add(parent);
      parent = parentById.get(parent) ?? null;
    }
  }

  const layers = [...source.layers, ...newLayers.map(layer => ({ ...layer, cels: [...layer.cels], exposures: [...layer.exposures] }))];
  for (const item of patch.addCels) {
    const layerIndex = layers.findIndex(layer => layer.id === item.layerId);
    if (layerIndex < 0) throw new Error('ai_patch_target_layer_missing');
    const layer = layers[layerIndex];
    if (layer.locked) throw new Error('ai_patch_target_layer_locked');
    if (layer.type !== 'vector' && layer.type !== 'raster') throw new Error('ai_patch_cels_require_artwork_layer');
    const cel = item.cel as unknown as DrawingCel;
    if (!Array.isArray(cel.strokes) || !Array.isArray(cel.meshes)) throw new Error('ai_patch_invalid_cel');
    if (layer.type === 'raster') {
      if (typeof cel.rasterDataUrl !== 'string' || cel.rasterDataUrl.length > 11 * 1024 * 1024 ||
          !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(cel.rasterDataUrl) ||
          cel.strokes.length || cel.meshes.length) throw new Error('ai_patch_invalid_raster_cel');
    } else if (cel.rasterDataUrl !== undefined) {
      throw new Error('ai_patch_raster_cel_requires_raster_layer');
    }
    const exposure = item.exposure;
    if (typeof cel.id !== 'string' || !cel.id || cel.layerId !== item.layerId || celIds.has(cel.id)) throw new Error('ai_patch_invalid_or_duplicate_cel');
    if (!Number.isInteger(exposure.frame) || exposure.frame >= source.durationFrames || exposure.frame + exposure.hold > source.durationFrames) throw new Error('ai_patch_frame_out_of_range');
    if (exposure.sourceCelId !== cel.id || exposureIds.has(exposure.id)) throw new Error('ai_patch_invalid_or_duplicate_exposure');
    if (layer.exposures.some(existing => existing.frame < exposure.frame + exposure.hold && exposure.frame < existing.frame + existing.hold)) throw new Error('ai_patch_exposure_overlap');
    celIds.add(cel.id);
    exposureIds.add(exposure.id);
    layers[layerIndex] = { ...layer, cels: [...layer.cels, cel], exposures: [...layer.exposures, exposure].sort((a,b)=>a.frame-b.frame) };
  }

  const result = { ...source, layers };
  assertValidAnimationDocument(result);
  return result;
}
