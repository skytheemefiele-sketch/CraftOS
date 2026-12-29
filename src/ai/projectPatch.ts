import type { AnimationDocument, AnimationLayer, DrawingCel } from '../animationDocument';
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
    if (layer.parentId && !layerIds.has(layer.parentId) && !source.layers.some(item => item.id === layer.parentId)) throw new Error('ai_patch_parent_missing');
  }

  const layers = [...source.layers, ...newLayers.map(layer => ({ ...layer, cels: [...layer.cels], exposures: [...layer.exposures] }))];
  for (const item of patch.addCels) {
    const layerIndex = layers.findIndex(layer => layer.id === item.layerId);
    if (layerIndex < 0) throw new Error('ai_patch_target_layer_missing');
    const layer = layers[layerIndex];
    if (layer.locked) throw new Error('ai_patch_target_layer_locked');
    const cel = item.cel as unknown as DrawingCel;
    const exposure = item.exposure;
    if (typeof cel.id !== 'string' || !cel.id || cel.layerId !== item.layerId || celIds.has(cel.id)) throw new Error('ai_patch_invalid_or_duplicate_cel');
    if (!Number.isInteger(exposure.frame) || exposure.frame >= source.durationFrames || exposure.frame + exposure.hold > source.durationFrames) throw new Error('ai_patch_frame_out_of_range');
    if (exposure.sourceCelId !== cel.id || exposureIds.has(exposure.id)) throw new Error('ai_patch_invalid_or_duplicate_exposure');
    if (layer.exposures.some(existing => existing.frame < exposure.frame + exposure.hold && exposure.frame < existing.frame + existing.hold)) throw new Error('ai_patch_exposure_overlap');
    celIds.add(cel.id);
    exposureIds.add(exposure.id);
    layers[layerIndex] = { ...layer, cels: [...layer.cels, cel], exposures: [...layer.exposures, exposure].sort((a,b)=>a.frame-b.frame) };
  }

  return { ...source, layers };
}
