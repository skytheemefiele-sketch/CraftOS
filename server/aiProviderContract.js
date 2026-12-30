const MAX_RASTER_CEL_BYTES = 11 * 1024 * 1024;
const MAX_PATCH_RASTER_BYTES = 11 * 1024 * 1024;
const RASTER_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

function isRasterCel(cel) {
  return !!cel && typeof cel.rasterDataUrl === 'string' &&
    cel.rasterDataUrl.length <= MAX_RASTER_CEL_BYTES &&
    RASTER_DATA_URL.test(cel.rasterDataUrl) &&
    Array.isArray(cel.strokes) && cel.strokes.length === 0 &&
    Array.isArray(cel.meshes) && cel.meshes.length === 0;
}

function isVectorCel(cel) {
  return !!cel && cel.rasterDataUrl === undefined &&
    Array.isArray(cel.strokes) && Array.isArray(cel.meshes);
}

/**
 * Validate the provider-facing envelope before a completed job is persisted.
 * Full document/layer/exposure validation remains in the shared TypeScript
 * project-patch importer; this guard rejects malformed representations and
 * oversized raster payloads at the server boundary.
 */
export function hasValidAIProviderPatch(patch, revision) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch) ||
      patch.schemaVersion !== 1 || typeof patch.id !== 'string' || !patch.id ||
      !Number.isInteger(patch.baseRevision) || patch.baseRevision !== revision ||
      !['native-vector', 'native-raster', 'hybrid'].includes(patch.representation) ||
      typeof patch.operation !== 'string' ||
      !Array.isArray(patch.addLayers) ||
      !Array.isArray(patch.addCels) || patch.addCels.length === 0) return false;

  const rasterCels = patch.addCels.filter(item => isRasterCel(item?.cel));
  const rasterCount = rasterCels.length;
  const rasterPayloadBytes = rasterCels.reduce((total, item) => total + item.cel.rasterDataUrl.length, 0);
  if (rasterPayloadBytes > MAX_PATCH_RASTER_BYTES) return false;

  const vectorCount = patch.addCels.filter(item => isVectorCel(item?.cel)).length;
  if (patch.representation === 'native-vector') {
    return rasterCount === 0 && vectorCount === patch.addCels.length;
  }
  if (patch.representation === 'native-raster') {
    return rasterCount === patch.addCels.length;
  }
  return rasterCount > 0 && vectorCount > 0 && rasterCount + vectorCount === patch.addCels.length;
}
