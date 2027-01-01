export const AI_TASK_TYPES = ['illustration','component_edit','frame_sequence','scene_animation','continuation','storyboard'] as const;
export type AITaskType = typeof AI_TASK_TYPES[number];
export type AIJobState = 'queued'|'submitted'|'running'|'succeeded'|'failed'|'cancelled';
export type AIRepresentation = 'native-vector'|'native-raster'|'hybrid'|'reference-only';

export type AICharacterReference = {
  id: string;
  name: string;
  referenceAssetIds: string[];
  canonicalTraits: string[];
  palette?: string[];
  styleNotes?: string;
  lockedTraits?: string[];
  version: number;
};

export type AISceneShot = {
  id: string;
  title: string;
  description: string;
  startFrame: number;
  durationFrames: number;
  camera?: { x: number; y: number; zoom: number; rotation: number };
  characterIds: string[];
  propIds: string[];
};

export type AIScenePlan = {
  schemaVersion: 1;
  id: string;
  title: string;
  fps: number;
  durationFrames: number;
  characterReferences: AICharacterReference[];
  shots: AISceneShot[];
  notes: string[];
};

export type AIProjectPatch = {
  schemaVersion: 1;
  id: string;
  baseRevision: number;
  representation: AIRepresentation;
  operation: string;
  addLayers: Array<Record<string, unknown>>;
  addCels: Array<{
    layerId: string;
    cel: Record<string, unknown>;
    exposure: { id: string; frame: number; sourceCelId: string; hold: number };
  }>;
  warnings?: string[];
};

export type AIJob = {
  id: string;
  status: AIJobState;
  progress: number;
  taskType: AITaskType;
  outputUrl?: string | null;
  errorMessage?: string;
  projectPatch?: AIProjectPatch | null;
  creditsRequired?: number;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function validateCharacterReference(value: unknown): asserts value is AICharacterReference {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim() ||
      typeof value.name !== 'string' || !value.name.trim() ||
      !Array.isArray(value.referenceAssetIds) || value.referenceAssetIds.some(id => typeof id !== 'string') ||
      !Array.isArray(value.canonicalTraits) || value.canonicalTraits.some(trait => typeof trait !== 'string') ||
      !Number.isInteger(value.version) || Number(value.version) < 1) {
    throw new Error('invalid_character_reference');
  }
  if (value.palette !== undefined && (!Array.isArray(value.palette) || value.palette.some(item => typeof item !== 'string'))) throw new Error('invalid_character_palette');
  if (value.lockedTraits !== undefined && (!Array.isArray(value.lockedTraits) || value.lockedTraits.some(item => typeof item !== 'string'))) throw new Error('invalid_character_locked_traits');
  if (value.styleNotes !== undefined && typeof value.styleNotes !== 'string') throw new Error('invalid_character_style_notes');
}

export function validateScenePlan(value: unknown): asserts value is AIScenePlan {
  if (!isRecord(value) || value.schemaVersion !== 1 || typeof value.id !== 'string' || !value.id ||
      typeof value.title !== 'string' || !value.title || !Number.isInteger(value.fps) || Number(value.fps) < 1 || Number(value.fps) > 120 ||
      !Number.isInteger(value.durationFrames) || Number(value.durationFrames) < 1 ||
      !Array.isArray(value.characterReferences) || !Array.isArray(value.shots) || !Array.isArray(value.notes)) {
    throw new Error('invalid_scene_plan');
  }
  const characterReferences = value.characterReferences as unknown[];
  const shots = value.shots as unknown[];
  if (characterReferences.length > 50 || shots.length > 200 ||
      (value.notes as unknown[]).length > 100 ||
      (value.notes as unknown[]).some(note => typeof note !== 'string' || note.length > 1000)) {
    throw new Error('scene_plan_limits_exceeded');
  }
  characterReferences.forEach(validateCharacterReference);
  const characterIds = new Set<string>();
  for (const reference of characterReferences) {
    const id = (reference as AICharacterReference).id;
    if (characterIds.has(id)) throw new Error('duplicate_scene_character_reference');
    characterIds.add(id);
  }
  const shotIds = new Set<string>();
  for (const shot of shots) {
    if (!isRecord(shot) || typeof shot.id !== 'string' || !shot.id || shotIds.has(shot.id) ||
        typeof shot.title !== 'string' || !shot.title.trim() || shot.title.length > 160 ||
        typeof shot.description !== 'string' || !shot.description.trim() || shot.description.length > 4000 ||
        !Number.isInteger(shot.startFrame) || Number(shot.startFrame) < 0 ||
        !Number.isInteger(shot.durationFrames) || Number(shot.durationFrames) < 1 ||
        Number(shot.startFrame) + Number(shot.durationFrames) > Number(value.durationFrames) ||
        !Array.isArray(shot.characterIds) || shot.characterIds.some(id => typeof id !== 'string' || !characterIds.has(id)) ||
        new Set(shot.characterIds as string[]).size !== (shot.characterIds as string[]).length ||
        !Array.isArray(shot.propIds) || shot.propIds.some(id => typeof id !== 'string' || !id.trim()) ||
        new Set(shot.propIds as string[]).size !== (shot.propIds as string[]).length) {
      throw new Error('invalid_scene_shot');
    }
    if (shot.camera !== undefined) {
      const camera = shot.camera;
      if (!isRecord(camera) || !Number.isFinite(camera.x) || !Number.isFinite(camera.y) ||
          !Number.isFinite(camera.zoom) || Number(camera.zoom) <= 0 || Number(camera.zoom) > 100 ||
          !Number.isFinite(camera.rotation) || Math.abs(Number(camera.x)) > 1000000 ||
          Math.abs(Number(camera.y)) > 1000000 || Math.abs(Number(camera.rotation)) > 3600) {
        throw new Error('invalid_scene_camera');
      }
    }
    shotIds.add(shot.id);
  }
}

export function validateAIProjectPatch(value: unknown): asserts value is AIProjectPatch {
  if (!isRecord(value) || value.schemaVersion !== 1 || typeof value.id !== 'string' || !value.id ||
      !Number.isInteger(value.baseRevision) || Number(value.baseRevision) < 1 ||
      !['native-vector','native-raster','hybrid'].includes(String(value.representation)) ||
      typeof value.operation !== 'string' || !value.operation ||
      !Array.isArray(value.addLayers) || !Array.isArray(value.addCels) || value.addCels.length===0) throw new Error('invalid_ai_project_patch');
  const addLayers = value.addLayers as unknown[];
  const addCels = value.addCels as unknown[];
  for (const layer of addLayers) {
    if (!isRecord(layer) || typeof layer.id !== 'string' || !layer.id || !Array.isArray(layer.cels) || !Array.isArray(layer.exposures)) throw new Error('invalid_ai_patch_layer');
  }
  let rasterCount = 0;
  let vectorCount = 0;
  let rasterPayloadBytes = 0;
  const maxRasterPayloadBytes = 11 * 1024 * 1024;
  for (const item of addCels) {
    if (!isRecord(item) || typeof item.layerId !== 'string' || !isRecord(item.cel) || !isRecord(item.exposure)) throw new Error('invalid_ai_patch_cel');
    if (!Array.isArray(item.cel.strokes) || !Array.isArray(item.cel.meshes)) throw new Error('invalid_ai_patch_cel_content');
    if (item.cel.rasterDataUrl !== undefined) {
      const rasterDataUrl = item.cel.rasterDataUrl;
      if (typeof rasterDataUrl !== 'string' || rasterDataUrl.length > 11 * 1024 * 1024 ||
          !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(rasterDataUrl)) throw new Error('invalid_ai_patch_raster_data');
      if (item.cel.strokes.length || item.cel.meshes.length) throw new Error('ai_patch_raster_cel_must_not_contain_vector_content');
      rasterCount += 1;
      rasterPayloadBytes += rasterDataUrl.length;
      if (rasterPayloadBytes > maxRasterPayloadBytes) throw new Error('ai_patch_raster_payload_too_large');
    } else {
      vectorCount += 1;
    }
    const exposure = item.exposure;
    if (typeof exposure.id !== 'string' || !exposure.id || typeof exposure.sourceCelId !== 'string' ||
        !Number.isInteger(exposure.frame) || Number(exposure.frame) < 0 ||
        !Number.isInteger(exposure.hold) || Number(exposure.hold) < 1) throw new Error('invalid_ai_patch_exposure');
  }
  if (value.representation === 'native-vector' && rasterCount > 0) throw new Error('ai_patch_representation_mismatch');
  if (value.representation === 'native-raster' && (rasterCount !== addCels.length || vectorCount > 0)) throw new Error('ai_patch_representation_mismatch');
  if (value.representation === 'hybrid' && (rasterCount === 0 || vectorCount === 0)) throw new Error('ai_patch_representation_mismatch');
}
