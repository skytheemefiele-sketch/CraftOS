import type { Bone, Vec2, MotionEasing, SceneChunk, SceneLayer, MotionKeyframe, CraftRig } from './rig';

/**
 * Craft Motion's editable animation document.
 * Unlike the legacy starter-rig scene, this model is artwork-first:
 * arbitrary bones, explicit cels/exposures, and per-vertex skin weights.
 */
export type Matrix2D = { a: number; b: number; c: number; d: number; tx: number; ty: number };
export type Bone2 = {
  id: string;
  name: string;
  parentId: string | null;
  parentJoint?: 'start'|'end';
  inheritRotation?:boolean; stretch?:number; pinTarget?:Vec2;
  /** Joint position in document coordinates at bind pose. */
  bindStart: Vec2;
  /** End joint in document coordinates at bind pose. */
  bindEnd: Vec2;
  /** Local rotation relative to the parent bone. */
  angle: number;
  poseOffset?: Vec2;
  /** Optional local pivot offset from bindStart. */
  pivot: Vec2;
  visible: boolean;
  locked: boolean;
  length: number;
  color?: string;
  strength?: number;
  constraint?: { min:number; max:number };
};
export type VertexInfluence = { boneId: string; weight: number };
export type MeshVertex = { freeOffset?: Vec2; position: Vec2; influences: VertexInfluence[]; pinned?: boolean; lockedInfluences?: string[]; corrective?: { boneId:string; offset:Vec2; angle:number; name?:string } };
export type ArtworkMesh = { deformation?: { mode:'bone'|'curve'|'envelope'|'freeform'; amount:number; radius:number }; id: string; layerId: string; binding?: 'rigid'|'mesh'; rigidBoneId?: string; bindBones?: Bone2[]; bindAngles?: Record<string,number>; bindRigBones?: Bone[]; vertices: MeshVertex[]; triangles: [number, number, number][] };
export type CelExposure = { id: string; frame: number; sourceCelId: string; hold: number };
export type DrawingCel = {
  id: string;
  layerId: string;
  /** Optional full-canvas raster cel payload, stored as a bounded PNG/JPEG/WebP data URL. */
  rasterDataUrl?: string;
  strokes: Array<{ id: string; points: Array<Vec2 & { pressure?: number; time?: number; handleIn?: Vec2; handleOut?: Vec2 }>; color: string; width: number; tool: 'brush' | 'eraser'; fillColor?: string; opacity?: number; tip?:'round'|'square'; texture?:number }>;
  meshes: ArtworkMesh[];
};
export type AnimationLayer = {
  layerEffect?: SceneLayer['layerEffect'];
  layerTransform?: SceneLayer['layerTransform'];
  maskShape?: SceneLayer['maskShape'];
  clipRect?: {x:number;y:number;width:number;height:number};
  parallax?: number;
  imageDataUrl?: string;
  imageTransform?: {x:number;y:number;scale:number;rotation:number};
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: 'normal' | 'multiply' | 'screen' | 'add' | 'overlay';
  type: 'vector' | 'raster' | 'group' | 'audio';
  parentId: string | null;
  cels: DrawingCel[];
  exposures: CelExposure[];
};
export type BonePose = { boneId: string; angle: number; position?: Vec2; scale?: number };
export type PoseKeyframe = { id: string; frame: number; poses: BonePose[]; easing: MotionEasing; channelEasing?: Record<string, MotionEasing>; channelCurves?: Record<string,[number,number,number,number]> };
export type AnimationDocument = {
  schemaVersion: 2;
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  durationFrames: number;
  layers: AnimationLayer[];
  bones: Bone2[];
  poseKeyframes: PoseKeyframe[];
  activeFrame: number;
  loop: { start: number; end: number; enabled: boolean };
};

export const identityMatrix = (): Matrix2D => ({ a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 });
export const multiplyMatrix = (p: Matrix2D, q: Matrix2D): Matrix2D => ({
  a: p.a * q.a + p.c * q.b,
  b: p.b * q.a + p.d * q.b,
  c: p.a * q.c + p.c * q.d,
  d: p.b * q.c + p.d * q.d,
  tx: p.a * q.tx + p.c * q.ty + p.tx,
  ty: p.b * q.tx + p.d * q.ty + p.ty
});
export const transformPoint = (m: Matrix2D, p: Vec2): Vec2 => ({
  x: m.a * p.x + m.c * p.y + m.tx,
  y: m.b * p.x + m.d * p.y + m.ty
});
export const translationRotation = (x: number, y: number, angle: number): Matrix2D => ({
  a: Math.cos(angle), b: Math.sin(angle), c: -Math.sin(angle), d: Math.cos(angle), tx: x, ty: y
});

export function createBone(id: string, name: string, start: Vec2, end: Vec2, parentId: string | null = null): Bone2 {
  return {
    id, name, parentId, bindStart: { ...start }, bindEnd: { ...end }, angle: 0,
    pivot: { x: 0, y: 0 }, visible: true, locked: false,
    length: Math.hypot(end.x - start.x, end.y - start.y)
  };
}

export function addBone(bones: Bone2[], bone: Bone2): Bone2[] {
  if (bones.some(item => item.id === bone.id)) throw new Error('Bone ID already exists');
  if (bone.parentId && !bones.some(item => item.id === bone.parentId)) throw new Error('Parent bone does not exist');
  return [...bones, bone];
}

export function isDescendant(bones: Bone2[], candidateId: string, ancestorId: string): boolean {
  let current = bones.find(b => b.id === candidateId);
  const visited = new Set<string>();
  while (current?.parentId) {
    if (current.parentId === ancestorId) return true;
    if (visited.has(current.parentId)) return true;
    visited.add(current.parentId);
    current = bones.find(b => b.id === current?.parentId);
  }
  return false;
}

export function reparentBone(bones: Bone2[], boneId: string, parentId: string | null): Bone2[] {
  const bone = bones.find(item => item.id === boneId);
  if (!bone) throw new Error('Bone does not exist');
  if (parentId === boneId || (parentId && !bones.some(item => item.id === parentId))) throw new Error('Invalid parent');
  if (parentId && isDescendant(bones, parentId, boneId)) throw new Error('Parenting would create a cycle');
  return bones.map(item => item.id === boneId ? { ...item, parentId } : item);
}

export function deleteBone(bones: Bone2[], boneId: string, deleteChildren = false): Bone2[] {
  if (!bones.some(item => item.id === boneId)) return bones;
  const removed = new Set([boneId]);
  if (deleteChildren) {
    let changed = true;
    while (changed) {
      changed = false;
      for (const bone of bones) if (bone.parentId && removed.has(bone.parentId) && !removed.has(bone.id)) {
        removed.add(bone.id); changed = true;
      }
    }
  }
  return bones.filter(bone => !removed.has(bone.id)).map(bone =>
    bone.parentId && removed.has(bone.parentId) ? { ...bone, parentId: null } : bone
  );
}

/** Resolve local bone angles into world-space transforms, rejecting cyclic hierarchies. */
export function resolveBoneWorldMatrices(bones: Bone2[]): Map<string, Matrix2D> {
  const byId = new Map(bones.map(bone => [bone.id, bone]));
  const result = new Map<string, Matrix2D>();
  const visiting = new Set<string>();
  const resolve = (id: string): Matrix2D => {
    const cached = result.get(id);
    if (cached) return cached;
    const bone = byId.get(id);
    if (!bone) throw new Error('Missing bone in hierarchy');
    if (visiting.has(id)) throw new Error('Bone hierarchy contains a cycle');
    visiting.add(id);
    const parent = bone.parentId ? resolve(bone.parentId) : identityMatrix();
    const start = bone.parentId ? transformPoint(parent, bone.bindStart) : bone.bindStart;
    const local = translationRotation(start.x + bone.pivot.x, start.y + bone.pivot.y, bone.angle);
    const world = multiplyMatrix(parent, local);
    visiting.delete(id);
    result.set(id, world);
    return world;
  };
  for (const bone of bones) resolve(bone.id);
  return result;
}

export function normalizeInfluences(influences: VertexInfluence[], bones: Bone2[], maxInfluences = 4): VertexInfluence[] {
  const merged = new Map<string,number>();
  for (const item of influences) if (bones.some(bone=>bone.id===item.boneId)&&Number.isFinite(item.weight)&&item.weight>0) merged.set(item.boneId,(merged.get(item.boneId)??0)+item.weight);
  const valid = [...merged].map(([boneId,weight])=>({boneId,weight}))
    .sort((a, b) => b.weight - a.weight).slice(0, maxInfluences);
  const sum = valid.reduce((total, item) => total + item.weight, 0);
  return sum > 0 ? valid.map(item => ({ boneId: item.boneId, weight: item.weight / sum })) : [];
}

export function bindVertexToNearestBones(position: Vec2, bones: Bone2[], count = 4): VertexInfluence[] {
  const distances = bones.map(bone => {
    const ax = bone.bindStart.x, ay = bone.bindStart.y;
    const dx = bone.bindEnd.x - ax, dy = bone.bindEnd.y - ay;
    const t = Math.max(0, Math.min(1, ((position.x - ax) * dx + (position.y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return { boneId: bone.id, distance: Math.hypot(position.x - (ax + t * dx), position.y - (ay + t * dy)) };
  }).sort((a, b) => a.distance - b.distance).slice(0, count);
  const weighted = distances.map(item => ({ boneId: item.boneId, weight: (bones.find(b=>b.id===item.boneId)?.strength??1) / Math.max(0.0001, item.distance * item.distance) }));
  const total = weighted.reduce((sum, item) => sum + item.weight, 0);
  return total ? weighted.map(item => ({ boneId: item.boneId, weight: item.weight / total })) : [];
}

export function insertExposure(layer: AnimationLayer, frame: number, sourceCelId: string, hold = 1): AnimationLayer {
  if (!Number.isInteger(frame) || frame < 0 || !Number.isInteger(hold) || hold < 1) throw new Error('Invalid exposure range');
  if(!layer.cels.some(cel=>cel.id===sourceCelId))throw new Error('Exposure source cel does not exist in this layer');
  const retained=layer.exposures.filter(item=>item.frame!==frame).map(item=>({...item}));
  const previous=[...retained].filter(item=>item.frame<frame).sort((a,b)=>b.frame-a.frame)[0];
  const next=[...retained].filter(item=>item.frame>frame).sort((a,b)=>a.frame-b.frame)[0];
  if(previous&&previous.frame+previous.hold>frame)previous.hold=frame-previous.frame;
  const boundedHold=next?Math.min(hold,next.frame-frame):hold;
  const exposure: CelExposure = { id: cryptoSafeId(), frame, sourceCelId, hold:Math.max(1,boundedHold) };
  return { ...layer, exposures: [...retained, exposure].sort((a, b) => a.frame - b.frame) };
}

export function shiftExposures(layer: AnimationLayer, fromFrame: number, delta: number): AnimationLayer {
  const exposures = layer.exposures.map(item => item.frame >= fromFrame ? { ...item, frame: item.frame + delta } : item)
    .filter(item => item.frame >= 0).sort((a, b) => a.frame - b.frame);
  return { ...layer, exposures };
}

export function duplicateExposure(layer: AnimationLayer, frame: number, destinationFrame: number): AnimationLayer {
  const source = [...layer.exposures].filter(item => item.frame <= frame).sort((a, b) => b.frame - a.frame)[0];
  if (!source) throw new Error('No exposure exists at the source frame');
  return insertExposure(layer, destinationFrame, source.sourceCelId, source.hold);
}


/**
 * Validate the artwork-first document at persistence/import boundaries.
 * Returns actionable paths instead of silently accepting broken references.
 */
export function validateAnimationDocument(value: unknown): string[] {
  const errors: string[] = [];
  const doc = value as Partial<AnimationDocument> | null;
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['document: expected an object'];
  const finitePositive = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0;
  const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  const uniqueIds = (items: Array<{ id?: unknown }> | undefined, path: string) => {
    const seen = new Set<string>();
    (items ?? []).forEach((item, index) => {
      if (typeof item?.id !== 'string' || !item.id.trim()) errors.push(`${path}[${index}].id: required`);
      else if (seen.has(item.id)) errors.push(`${path}[${index}].id: duplicate ${item.id}`);
      else seen.add(item.id);
    });
  };

  if (doc.schemaVersion !== 2) errors.push('schemaVersion: expected 2');
  if (typeof doc.id !== 'string' || !doc.id.trim()) errors.push('id: required');
  if (typeof doc.name !== 'string' || !doc.name.trim()) errors.push('name: required');
  if (!finitePositive(doc.width)) errors.push('width: expected a positive finite number');
  if (!finitePositive(doc.height)) errors.push('height: expected a positive finite number');
  if (!finitePositive(doc.fps)) errors.push('fps: expected a positive finite number');
  if (!Number.isInteger(doc.durationFrames) || (doc.durationFrames ?? 0) < 1) errors.push('durationFrames: expected a positive integer');
  const duration = Number.isInteger(doc.durationFrames) ? doc.durationFrames as number : 0;

  if (!Array.isArray(doc.layers)) errors.push('layers: expected an array');
  if (!Array.isArray(doc.bones)) errors.push('bones: expected an array');
  if (!Array.isArray(doc.poseKeyframes)) errors.push('poseKeyframes: expected an array');
  // Reject malformed nested containers before the semantic pass below. Import and
  // persistence boundaries receive untrusted JSON, so validation itself must never
  // throw while inspecting nulls, primitives, or incorrectly typed collections.
  const isRecord = (item: unknown): item is Record<string, any> =>
    typeof item === 'object' && item !== null && !Array.isArray(item);
  const shapeErrors: string[] = [];
  const inspectRecords = (items: unknown[], path: string, inspect?: (item: Record<string, any>, itemPath: string) => void) => {
    items.forEach((item, index) => {
      const itemPath = `${path}[${index}]`;
      if (!isRecord(item)) {
        shapeErrors.push(`${itemPath}: expected an object`);
        return;
      }
      inspect?.(item, itemPath);
    });
  };
  const inspectArray = (owner: Record<string, any>, key: string, path: string, inspect?: (items: unknown[], path: string) => void, required = false) => {
    if (owner[key] === undefined) {
      if (required) shapeErrors.push(`${path}.${key}: expected an array`);
      return;
    }
    if (!Array.isArray(owner[key])) {
      shapeErrors.push(`${path}.${key}: expected an array`);
      return;
    }
    inspect?.(owner[key], `${path}.${key}`);
  };

  if (Array.isArray(doc.bones)) inspectRecords(doc.bones, 'bones', (bone, path) => {
    if (!isRecord(bone.pivot) || !finite(bone.pivot.x) || !finite(bone.pivot.y)) {
      shapeErrors.push(`${path}.pivot: expected finite x/y coordinates`);
    }
  });
  if (Array.isArray(doc.poseKeyframes)) inspectRecords(doc.poseKeyframes, 'poseKeyframes', (key, path) => {
    inspectArray(key, 'poses', path, (poses, posesPath) => inspectRecords(poses, posesPath), true);
  });
  if (Array.isArray(doc.layers)) inspectRecords(doc.layers, 'layers', (layer, path) => {
    inspectArray(layer, 'cels', path, (cels, celsPath) => inspectRecords(cels, celsPath, (cel, celPath) => {
      if (cel.rasterDataUrl !== undefined && (typeof cel.rasterDataUrl !== 'string' || cel.rasterDataUrl.length > 11 * 1024 * 1024 ||
          !/^data:image\\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(cel.rasterDataUrl))) {
        shapeErrors.push(`${celPath}.rasterDataUrl: expected a bounded PNG/JPEG/WebP base64 data URL`);
      }
      inspectArray(cel, 'meshes', celPath, (meshes, meshesPath) => inspectRecords(meshes, meshesPath, (mesh, meshPath) => {
        inspectArray(mesh, 'vertices', meshPath, (vertices, verticesPath) => inspectRecords(vertices, verticesPath, (vertex, vertexPath) => {
          inspectArray(vertex, 'influences', vertexPath, (influences, influencesPath) => inspectRecords(influences, influencesPath));
        }), true);
        inspectArray(mesh, 'triangles', meshPath, triangles => {
          triangles.forEach((triangle, index) => {
            if (!Array.isArray(triangle) || triangle.length !== 3 || triangle.some(value => !Number.isInteger(value))) {
              shapeErrors.push(`${meshPath}.triangles[${index}]: expected three integer vertex indices`);
            }
          });
        }, true);
      }), true);
      inspectArray(cel, 'strokes', celPath, (strokes, strokesPath) => inspectRecords(strokes, strokesPath, (stroke, strokePath) => {
        inspectArray(stroke, 'points', strokePath, (points, pointsPath) => inspectRecords(points, pointsPath), true);
      }), true);
    }), true);
    inspectArray(layer, 'exposures', path, (exposures, exposuresPath) => inspectRecords(exposures, exposuresPath), true);
  });
  if (doc.loop === undefined || !isRecord(doc.loop)) shapeErrors.push('loop: expected an object');
  if (shapeErrors.length) return [...errors, ...shapeErrors];

  const layers = Array.isArray(doc.layers) ? doc.layers : [];
  const bones = Array.isArray(doc.bones) ? doc.bones : [];
  const keys = Array.isArray(doc.poseKeyframes) ? doc.poseKeyframes : [];
  uniqueIds(layers, 'layers');
  uniqueIds(bones, 'bones');
  uniqueIds(keys, 'poseKeyframes');

  const boneIds = new Set(bones.map(b => b.id));
  const boneById = new Map(bones.map(b => [b.id, b]));
  for (const [index, bone] of bones.entries()) {
    if (bone.parentId !== null && !boneIds.has(bone.parentId)) errors.push(`bones[${index}].parentId: missing bone ${bone.parentId}`);
    if (!finite(bone.bindStart?.x) || !finite(bone.bindStart?.y) || !finite(bone.bindEnd?.x) || !finite(bone.bindEnd?.y)) errors.push(`bones[${index}]: bind endpoints must be finite`);
    if (!finite(bone.angle) || !finitePositive(bone.length)) errors.push(`bones[${index}]: angle and positive length must be finite`);
    if (bone.constraint !== undefined && (!isRecord(bone.constraint) || !finite(bone.constraint.min) || !finite(bone.constraint.max) || bone.constraint.min > bone.constraint.max)) errors.push(`bones[${index}].constraint: expected ordered finite limits`);
    if (!finite(bone.pivot?.x) || !finite(bone.pivot?.y)) errors.push(`bones[${index}].pivot: expected finite x/y coordinates`);
    if (bone.parentId && boneIds.has(bone.parentId)) {
      const visited = new Set<string>([bone.id]);
      let parent: Bone2 | undefined = boneById.get(bone.parentId);
      while (parent) {
        if (visited.has(parent.id)) { errors.push(`bones[${index}].parentId: hierarchy contains a cycle`); break; }
        visited.add(parent.id);
        parent = parent.parentId ? boneById.get(parent.parentId) : undefined;
      }
    }
  }

  const layerIds = new Set(layers.map(layer => layer.id));
  const layerById = new Map(layers.map(layer => [layer.id, layer]));
  for (const [index, layer] of layers.entries()) {
    if (layer.parentId !== null && !layerIds.has(layer.parentId)) errors.push(`layers[${index}].parentId: missing layer ${layer.parentId}`);
    if (layer.parentId && layerIds.has(layer.parentId) && layerById.get(layer.parentId)?.type !== 'group') errors.push(`layers[${index}].parentId: parent must be a group`);
    if (typeof layer.name !== 'string' || !layer.name.trim()) errors.push(`layers[${index}].name: required`);
    if (!['vector', 'raster', 'group', 'audio'].includes(layer.type)) errors.push(`layers[${index}].type: unsupported layer type`);
    if (!finite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1) errors.push(`layers[${index}].opacity: expected 0..1`);
    if (!['normal', 'multiply', 'screen', 'add', 'overlay'].includes(layer.blendMode)) errors.push(`layers[${index}].blendMode: unsupported mode`);
    const celIds = new Set<string>();
    for (const [celIndex, cel] of (Array.isArray(layer.cels) ? layer.cels : []).entries()) {
      if (celIds.has(cel.id)) errors.push(`layers[${index}].cels[${celIndex}].id: duplicate ${cel.id}`);
      celIds.add(cel.id);
      if (typeof cel.id !== 'string' || !cel.id.trim()) errors.push(`layers[${index}].cels[${celIndex}].id: required`);
      if (cel.layerId !== layer.id) errors.push(`layers[${index}].cels[${celIndex}].layerId: does not match owning layer`);
      for (const [strokeIndex, stroke] of (cel.strokes ?? []).entries()) {
        if (typeof stroke.id !== 'string' || !stroke.id.trim()) errors.push(`layers[${index}].cels[${celIndex}].strokes[${strokeIndex}].id: required`);
        if (!Array.isArray(stroke.points) || stroke.points.length < 1 || stroke.points.some(point => !finite(point?.x) || !finite(point?.y))) errors.push(`layers[${index}].cels[${celIndex}].strokes[${strokeIndex}].points: expected finite point coordinates`);
        if (typeof stroke.color !== 'string' || !stroke.color.trim() || !finitePositive(stroke.width)) errors.push(`layers[${index}].cels[${celIndex}].strokes[${strokeIndex}]: invalid color or width`);
        if (stroke.fillColor !== undefined && (typeof stroke.fillColor !== 'string' || !stroke.fillColor.trim())) errors.push(`layers[${index}].cels[${celIndex}].strokes[${strokeIndex}].fillColor: expected a non-empty colour`);
        if (stroke.tool !== 'brush' && stroke.tool !== 'eraser') errors.push(`layers[${index}].cels[${celIndex}].strokes[${strokeIndex}].tool: unsupported tool`);
      }
      for (const [meshIndex, mesh] of (cel.meshes ?? []).entries()) {
        if (mesh.layerId !== layer.id) errors.push(`layers[${index}].cels[${celIndex}].meshes[${meshIndex}].layerId: does not match owning layer`);
        if (meshTopologyErrors(mesh.vertices.map(v=>v.position),mesh.triangles).length) errors.push(`layers[${index}].cels[${celIndex}].meshes[${meshIndex}]: invalid topology`);
        for (const [vertexIndex, vertex] of mesh.vertices.entries()) {
          if (!finite(vertex.position?.x) || !finite(vertex.position?.y)) errors.push(`layers[${index}].cels[${celIndex}].meshes[${meshIndex}].vertices[${vertexIndex}]: invalid position`);
          const influences = vertex.influences ?? [];
          const total = influences.reduce((sum, item) => sum + item.weight, 0);
          if (influences.some(item => !boneIds.has(item.boneId) || !finite(item.weight) || item.weight < 0) || (influences.length > 0 && Math.abs(total - 1) > 0.001)) errors.push(`layers[${index}].cels[${celIndex}].meshes[${meshIndex}].vertices[${vertexIndex}].influences: invalid bone references or weights`);
        }
      }
    }
    const exposures = Array.isArray(layer.exposures) ? [...layer.exposures].sort((a, b) => a.frame - b.frame) : [];
    for (const [exposureIndex, exposure] of exposures.entries()) {
      if (!Number.isInteger(exposure.frame) || exposure.frame < 0 || !Number.isInteger(exposure.hold) || exposure.hold < 1 || exposure.frame + exposure.hold > duration) errors.push(`layers[${index}].exposures[${exposureIndex}]: invalid frame/hold range`);
      if (!celIds.has(exposure.sourceCelId)) errors.push(`layers[${index}].exposures[${exposureIndex}].sourceCelId: missing cel ${exposure.sourceCelId}`);
      const previous = exposures[exposureIndex - 1];
      if (previous && previous.frame + previous.hold > exposure.frame) errors.push(`layers[${index}].exposures[${exposureIndex}]: overlaps previous exposure`);
    }
    const visited = new Set<string>([layer.id]);
    let parent = layer.parentId ? layerById.get(layer.parentId) : undefined;
    while (parent) {
      if (visited.has(parent.id)) { errors.push(`layers[${index}].parentId: hierarchy contains a cycle`); break; }
      visited.add(parent.id);
      parent = parent.parentId ? layerById.get(parent.parentId) : undefined;
    }
  }

  if (!Number.isInteger(doc.activeFrame) || (doc.activeFrame ?? -1) < 0 || (doc.activeFrame ?? duration) >= duration) errors.push('activeFrame: outside document duration');
  if (!doc.loop || !Number.isInteger(doc.loop.start) || !Number.isInteger(doc.loop.end) || doc.loop.start < 0 || doc.loop.end < doc.loop.start || doc.loop.end >= duration) errors.push('loop: invalid playback range');
  for (const [index, key] of keys.entries()) {
    if (!Number.isInteger(key.frame) || key.frame < 0 || key.frame >= duration) errors.push(`poseKeyframes[${index}].frame: outside document duration`);
    const seen = new Set<string>();
    for (const pose of key.poses ?? []) {
      if (!boneIds.has(pose.boneId)) errors.push(`poseKeyframes[${index}].poses: missing bone ${pose.boneId}`);
      if (seen.has(pose.boneId)) errors.push(`poseKeyframes[${index}].poses: duplicate bone ${pose.boneId}`);
      seen.add(pose.boneId);
      if (pose.position!==undefined&&(!finite(pose.position?.x)||!finite(pose.position?.y))) errors.push(`poseKeyframes[${index}].poses: invalid position`);
      if (pose.scale!==undefined&&(!finite(pose.scale)||pose.scale<=0)) errors.push(`poseKeyframes[${index}].poses: invalid scale`);
      if (!finite(pose.angle)) errors.push(`poseKeyframes[${index}].poses: non-finite angle for ${pose.boneId}`);
    }
  }
  return errors;
}

export function assertValidAnimationDocument(value: unknown): asserts value is AnimationDocument {
  const errors = validateAnimationDocument(value);
  if (errors.length) throw new Error(`Invalid animation document:\\n- ${errors.join('\\n- ')}`);
}

function cryptoSafeId(): string {
  return `cel-mxzfbw2f-${Math.random().toString(36).slice(2, 10)}`;
}

export function createAnimationDocument(name = 'Untitled animation', width = 1920, height = 1080, fps = 24): AnimationDocument {
  const layerId = 'layer-1', celId = 'cel-1';
  return {
    schemaVersion: 2, id: cryptoSafeId(), name, width, height, fps, durationFrames: fps * 3,
    layers: [{
      id: layerId, name: 'Drawing 1', visible: true, locked: false, opacity: 1,
      blendMode: 'normal', type: 'vector', parentId: null,
      cels: [{ id: celId, layerId, strokes: [], meshes: [] }],
      exposures: [{ id: 'exposure-1', frame: 0, sourceCelId: celId, hold: fps * 3 }]
    }],
    bones: [], poseKeyframes: [], activeFrame: 0, loop: { start: 0, end: fps * 3 - 1, enabled: true }
  };
}


/**
 * Convert the active legacy studio scene into the artwork-first v2 contract.
 * This is deliberately a lossless-enough parallel representation: the v1
 * scene remains authoritative for legacy-only channels while v2 stores the
 * drawing cels, layer metadata, custom skeleton and pose channels.
 */
export function sceneToAnimationDocument(scene: SceneChunk, activeFrame = 0): AnimationDocument {
  const durationFrames = Math.max(1, scene.durationFrames || 72);
  const sourceLayers:SceneLayer[] = scene.layers?.length ? scene.layers : [{ id: 'layer-ink', name: 'Ink', visible: true, opacity: 1 }];
  const layers: AnimationLayer[] = sourceLayers.map(layer => {
    const celId = `cel-${scene.id}-${layer.id}`;
    return {
      id: layer.id,
      layerTransform:layer.layerTransform,maskShape:layer.maskShape,
      clipRect:layer.clipRect?{...layer.clipRect}:undefined,
      name: layer.name,
      visible: layer.visible,
      locked: layer.locked ?? false,
      opacity: layer.opacity,
      blendMode: layer.blendMode ?? 'normal',
      type: layer.imageDataUrl ? 'raster' as const : 'vector' as const,
      imageDataUrl: layer.imageDataUrl,
      imageTransform: layer.imageTransform ? {...layer.imageTransform} : undefined,
      parallax: layer.parallax,
      layerEffect: layer.layerEffect,
      parentId: null,
      cels: [{
        id: celId,
        layerId: layer.id,
        strokes: scene.drawings.filter(stroke => (stroke.layerId ?? sourceLayers[0].id) === layer.id).map((stroke, index) => ({
          id: `stroke-${scene.id}-${layer.id}-${index}`,
          points: stroke.points.map(point => ({ ...point })),
          color: stroke.color,
          width: stroke.width,
          tool: 'brush' as const,
          fillColor: stroke.fillColor, opacity: stroke.opacity
        })),
        meshes: []
      }],
      exposures: [{ id: `exposure-${scene.id}-${layer.id}`, frame: 0, sourceCelId: celId, hold: durationFrames }]
    };
  });
  const customBones = scene.rig.bones.filter(bone => bone.start && bone.end);
  const bones: Bone2[] = customBones.map(bone => ({
    id: bone.id, name: bone.name, parentId: bone.parentId, parentJoint:bone.parentJoint, inheritRotation:bone.inheritRotation,stretch:bone.stretch,pinTarget:bone.pinTarget?{...bone.pinTarget}:undefined,
    bindStart: { ...bone.start! }, bindEnd: { ...bone.end! },
    angle: bone.angle, poseOffset:bone.poseOffset?{...bone.poseOffset}:undefined, pivot: { ...(bone.pivot ?? { x: 0, y: 0 }) },
    visible: bone.visible!==false, locked: !!bone.locked, color:bone.color, strength:bone.strength, length: bone.length, constraint:bone.constraint?{...bone.constraint}:undefined
  }));
  const poseKeyframes: PoseKeyframe[] = scene.keyframes.map(key => ({
    id: `pose-${scene.id}-${key.frame}`,
    frame: Math.max(0, Math.min(durationFrames - 1, key.frame)),
    poses: bones.map(bone => ({ boneId: bone.id, angle: key.boneAngles?.[bone.id] ?? bone.angle, position:key.boneOffsets?.[bone.id]?{...key.boneOffsets[bone.id]}:undefined, scale:key.boneScales?.[bone.id] })),
    easing: key.easing, channelEasing: key.channelEasing ? {...key.channelEasing} : undefined, channelCurves:key.channelCurves?{...key.channelCurves}:undefined
  }));
  return {
    schemaVersion: 2,
    id: scene.id,
    name: scene.name,
    width: scene.width ?? 1080,
    height: scene.height ?? 1920,
    fps: scene.fps || 24,
    durationFrames,
    layers,
    bones,
    poseKeyframes,
    activeFrame: Math.max(0, Math.min(durationFrames - 1, activeFrame)),
    loop: { start: 0, end: durationFrames - 1, enabled: true }
  };
}

/** Restore a v2 document into a supplied legacy renderer template.
 * The caller supplies the renderer's base rig so this module stays pure and
 * can be tested without a browser/runtime import cycle.
 */
export function animationDocumentToScene(document: AnimationDocument, template: SceneChunk): SceneChunk {
  assertValidAnimationDocument(document);
  for (const layer of document.layers) {
    if (layer.cels.length > 1 || layer.exposures.length > 1 ||
        layer.exposures.some(exposure => exposure.frame !== 0 || exposure.hold < document.durationFrames)) {
      throw new Error('This document contains multi-cel animation and cannot yet be opened by the legacy studio renderer without loss.');
    }
  }
  const layers: SceneLayer[] = document.layers.map(layer => ({
    id: layer.id, name: layer.name, visible: layer.visible, locked: layer.locked,
    opacity: layer.opacity, blendMode: layer.blendMode
  }));
  const drawings = document.layers.flatMap(layer => layer.cels.flatMap(cel => cel.strokes.map(stroke => ({
    points: stroke.points.map(point => ({ ...point })),
    color: stroke.color, width: stroke.width, layerId: layer.id, fillColor: stroke.fillColor, opacity: stroke.opacity
  }))));
  const customBones = document.bones.map(bone => ({
    id: bone.id, name: bone.name, parentId: bone.parentId, length: bone.length, angle: bone.angle,
    poseOffset:bone.poseOffset?{...bone.poseOffset}:undefined, pivot: { ...bone.pivot }, visible:bone.visible,locked:bone.locked,color:bone.color,strength:bone.strength,constraint:bone.constraint,parentJoint:bone.parentJoint, inheritRotation:bone.inheritRotation,stretch:bone.stretch,pinTarget:bone.pinTarget?{...bone.pinTarget}:undefined,start: { ...bone.bindStart }, end: { ...bone.bindEnd }
  }));
  const rig = { ...template.rig, bones: [...template.rig.bones, ...customBones] };
  const keyframes: MotionKeyframe[] = document.poseKeyframes.map(key => ({
    frame: key.frame, target: { ...template.rig.target }, root: { ...template.rig.root },
    boneAngles: Object.fromEntries(key.poses.map(pose => [pose.boneId, pose.angle])),
    boneOffsets:Object.fromEntries(key.poses.filter(p=>p.position).map(p=>[p.boneId,{...p.position!}])), boneScales:Object.fromEntries(key.poses.filter(p=>p.scale!==undefined).map(p=>[p.boneId,p.scale!])),
    easing: key.easing, channelEasing: key.channelEasing ? {...key.channelEasing} : undefined, channelCurves:key.channelCurves?{...key.channelCurves}:undefined
  }));
  return {
    ...template,
    id: document.id, name: document.name, width: document.width, height: document.height,
    fps: document.fps, durationFrames: document.durationFrames,
    rig, drawings, layers: layers.length ? layers : template.layers,
    keyframes: keyframes.length ? keyframes : [{ frame: 0, target: template.rig.target, root: template.rig.root, easing: 'linear' }]
  };
}


/** Layer tree operations used by the layer panel. */
export function reparentLayer(layers:AnimationLayer[],layerId:string,parentId:string|null):AnimationLayer[] {
  const layer=layers.find(item=>item.id===layerId);
  if(!layer)throw new Error('Layer does not exist');
  if(parentId===layerId||(parentId&&!layers.some(item=>item.id===parentId)))throw new Error('Invalid layer parent');
  let cursor=parentId;
  while(cursor){if(cursor===layerId)throw new Error('Layer parenting would create a cycle');cursor=layers.find(item=>item.id===cursor)?.parentId??null;}
  return layers.map(item=>item.id===layerId?{...item,parentId}:item);
}
export function reorderLayer(layers:AnimationLayer[],layerId:string,direction:'up'|'down'):AnimationLayer[] {
  const index=layers.findIndex(item=>item.id===layerId);if(index<0)return layers;
  const next=index+(direction==='up'?-1:1);if(next<0||next>=layers.length)return layers;
  const result=[...layers];[result[index],result[next]]=[result[next],result[index]];return result;
}
export function duplicateLayer(layers:AnimationLayer[],layerId:string,newId:string):AnimationLayer[] {
  const source=layers.find(item=>item.id===layerId);if(!source)throw new Error('Layer does not exist');
  if(layers.some(item=>item.id===newId))throw new Error('Layer ID already exists');
  const celIds=new Map(source.cels.map(cel=>[cel.id,cel.id+'-'+newId]));
  const copy:AnimationLayer={...source,id:newId,name:source.name+' copy',cels:source.cels.map(cel=>({...cel,id:celIds.get(cel.id)!,layerId:newId,strokes:cel.strokes.map(stroke=>({...stroke,id:stroke.id+'-'+newId,points:stroke.points.map(point=>({...point}))})),meshes:cel.meshes.map(mesh=>({...mesh,id:mesh.id+'-'+newId,layerId:newId,vertices:mesh.vertices.map(vertex=>({...vertex,position:{...vertex.position},influences:vertex.influences.map(item=>({...item}))})),triangles:mesh.triangles.map(triangle=>[...triangle] as [number,number,number])}))})),exposures:source.exposures.map(exposure=>({...exposure,id:exposure.id+'-'+newId,sourceCelId:celIds.get(exposure.sourceCelId)??exposure.sourceCelId}))};
  return [...layers,copy];
}

/** Add an independently editable blank cel and expose it at a chosen frame. */
export function createBlankCel(layer:AnimationLayer,frame:number,hold=1):AnimationLayer {
  if(layer.locked)throw new Error('Cannot edit a locked layer');
  if(!Number.isInteger(frame)||frame<0||!Number.isInteger(hold)||hold<1)throw new Error('Invalid cel exposure');
  const id=cryptoSafeId();
  const cel:DrawingCel={id,layerId:layer.id,strokes:[],meshes:[]};
  return insertExposure({...layer,cels:[...layer.cels,cel]},frame,id,hold);
}
export function duplicateCel(layer:AnimationLayer,sourceCelId:string,frame:number):AnimationLayer {
  if(layer.locked)throw new Error('Cannot edit a locked layer');
  const source=layer.cels.find(cel=>cel.id===sourceCelId);if(!source)throw new Error('Source cel does not exist');
  const id=cryptoSafeId();
  const cel:DrawingCel={...source,id,layerId:layer.id,strokes:source.strokes.map(stroke=>({...stroke,id:stroke.id+'-'+id,points:stroke.points.map(point=>({...point}))})),meshes:source.meshes.map(mesh=>({...mesh,id:mesh.id+'-'+id,vertices:mesh.vertices.map(vertex=>({...vertex,position:{...vertex.position},influences:vertex.influences.map(item=>({...item}))})),triangles:mesh.triangles.map(triangle=>[...triangle] as [number,number,number])}))};
  return insertExposure({...layer,cels:[...layer.cels,cel]},frame,id,1);
}
export function removeExposure(layer:AnimationLayer,frame:number):AnimationLayer {
  const active=exposureAtFrame(layer,frame);
  return active?{...layer,exposures:layer.exposures.filter(item=>item.id!==active.id)}:layer;
}
export function exposureAtFrame(layer:AnimationLayer,frame:number):CelExposure|null {
  const ordered=[...layer.exposures].sort((a,b)=>a.frame-b.frame);
  let index=-1;for(let cursor=0;cursor<ordered.length;cursor++){if(ordered[cursor].frame<=frame)index=cursor;else break;}
  if(index<0)return null;
  const exposure=ordered[index],next=ordered[index+1];
  return frame<exposure.frame+exposure.hold&&(!next||frame<next.frame)?exposure:null;
}

/** Paint one bone influence and renormalize the bounded influence set. */
export function paintVertexInfluence(vertex:MeshVertex,boneId:string,amount:number,bones:Bone2[],mode:'add'|'subtract'='add',maxInfluences=4):MeshVertex {
  if(!bones.some(bone=>bone.id===boneId))throw new Error('Bone does not exist');
  if(!Number.isFinite(amount)||amount<0)throw new Error('Influence amount must be non-negative');
  if(vertex.lockedInfluences?.includes(boneId))return vertex;
  const current=vertex.influences.find(item=>item.boneId===boneId)?.weight??0;
  const next=Math.max(0,Math.min(1,current+(mode==='add'?amount:-amount)));
  const values=[...vertex.influences.filter(item=>item.boneId!==boneId),...(next>0?[{boneId,weight:next}]:[])];
  return {...vertex,influences:normalizeInfluences(values,bones,maxInfluences),position:{...vertex.position}};
}
export function mirrorVertexInfluences(vertex:MeshVertex,bonePairs:Record<string,string>,bones:Bone2[]):MeshVertex {
  return {...vertex,influences:normalizeInfluences(vertex.influences.map(item=>({boneId:bonePairs[item.boneId]??item.boneId,weight:item.weight})),bones),position:{...vertex.position}};
}

/** Update a pose key at a frame without disturbing other bone channels. */
export function setBonePoseAtFrame(document:AnimationDocument,boneId:string,frame:number,angle:number):AnimationDocument {
  if(!document.bones.some(bone=>bone.id===boneId))throw new Error('Bone does not exist');
  if(!Number.isInteger(frame)||frame<0||frame>=document.durationFrames||!Number.isFinite(angle))throw new Error('Invalid pose key');
  const existing=document.poseKeyframes.find(key=>key.frame===frame);
  const poseKeyframes=existing?document.poseKeyframes.map(key=>key.id!==existing.id?key:{...key,poses:[...key.poses.filter(pose=>pose.boneId!==boneId),{boneId,angle}]}):[...document.poseKeyframes,{id:cryptoSafeId(),frame,poses:[{boneId,angle}],easing:'linear' as MotionEasing}];
  return {...document,poseKeyframes:poseKeyframes.sort((a,b)=>a.frame-b.frame),activeFrame:frame};
}


/** Build a compatibility scene for one frame without flattening the document. */
export function animationDocumentFrameToScene(document:AnimationDocument,template:SceneChunk,frame:number):SceneChunk {
  assertValidAnimationDocument(document);
  const safeFrame=Math.max(0,Math.min(document.durationFrames-1,Math.floor(frame)));
  const layers:SceneLayer[]=document.layers.filter(layer=>layer.type!=='group').map(layer=>({
    id:layer.id,name:layer.name,visible:layer.visible,locked:layer.locked,opacity:layer.opacity,blendMode:layer.blendMode,parallax:layer.parallax,layerEffect:layer.layerEffect,layerTransform:layer.layerTransform,maskShape:layer.maskShape,clipRect:layer.clipRect?{...layer.clipRect}:undefined,imageDataUrl:layer.imageDataUrl,imageTransform:layer.imageTransform
  }));
  const drawings=document.layers.flatMap(layer=>{
    const exposure=exposureAtFrame(layer,safeFrame);
    const cel=exposure?layer.cels.find(item=>item.id===exposure.sourceCelId):undefined;
    return (cel?.strokes??[]).map(stroke=>({
      points:stroke.points.map(point=>({...point})),color:stroke.color,width:stroke.width,
      layerId:layer.id,fillColor:stroke.fillColor,opacity:stroke.opacity,tip:stroke.tip,texture:stroke.texture
    }));
  });
  const customBones:CraftRig['bones']=document.bones.map(bone=>({
    id:bone.id,name:bone.name,parentId:bone.parentId,parentJoint:bone.parentJoint, inheritRotation:bone.inheritRotation,stretch:bone.stretch,pinTarget:bone.pinTarget?{...bone.pinTarget}:undefined,length:bone.length,angle:bone.angle,
    poseOffset:bone.poseOffset?{...bone.poseOffset}:undefined,pivot:{...bone.pivot},visible:bone.visible,locked:bone.locked,color:bone.color,constraint:bone.constraint?{...bone.constraint}:undefined,start:{...bone.bindStart},end:{...bone.bindEnd}
  }));
  const rig={...template.rig,bones:[...template.rig.bones.filter(bone=>!bone.start&&!bone.end&&!customBones.some(item=>item.id===bone.id)),...customBones]};
  const orderedKeys=[...document.poseKeyframes].sort((a,b)=>a.frame-b.frame);
  rig.bones=rig.bones.map(bone=>{
    const keys=orderedKeys.filter(key=>key.poses.some(pose=>pose.boneId===bone.id));
    if(!keys.length)return bone;
    const left=[...keys].reverse().find(key=>key.frame<=safeFrame)??keys[0];
    const right=keys.find(key=>key.frame>=safeFrame)??keys[keys.length-1];
    const from=left.poses.find(pose=>pose.boneId===bone.id)!.angle;
    const to=right.poses.find(pose=>pose.boneId===bone.id)!.angle;
    let t=Math.max(0,Math.min(1,(safeFrame-left.frame)/Math.max(1,right.frame-left.frame)));
    const easing=left.channelEasing?.[bone.id]??left.easing;
    if(easing==='custom'&&left.channelCurves?.[bone.id]){
      const [x1,y1,x2,y2]=left.channelCurves[bone.id].map(v=>Math.max(0,Math.min(1,v)));
      const cubic=(u:number,a:number,b:number)=>3*(1-u)*(1-u)*u*a+3*(1-u)*u*u*b+u*u*u;
      let lo=0,hi=1;for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(cubic(mid,x1,x2)<t)lo=mid;else hi=mid;}t=cubic((lo+hi)/2,y1,y2);
    }else if(easing==='hold')t=t>=1?1:0;
    else if(easing==='ease-in')t=t*t;
    else if(easing==='ease-out')t=1-(1-t)*(1-t);
    else if(easing==='ease-in-out')t=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
    const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from));
    const angle=from+delta*t;
    const lp=left.poses.find(p=>p.boneId===bone.id)!,rp=right.poses.find(p=>p.boneId===bone.id)!;
    const fromPos=lp.position??bone.poseOffset??{x:0,y:0},toPos=rp.position??fromPos;
    const fromScale=lp.scale??bone.stretch??1,toScale=rp.scale??fromScale;
    return {...bone,poseOffset:{x:fromPos.x+(toPos.x-fromPos.x)*t,y:fromPos.y+(toPos.y-fromPos.y)*t},stretch:fromScale+(toScale-fromScale)*t,angle:bone.constraint?Math.max(bone.constraint.min,Math.min(bone.constraint.max,angle)):angle};
  });
  return {...template,id:document.id,name:document.name,width:document.width,height:document.height,fps:document.fps,durationFrames:document.durationFrames,rig,drawings,layers,keyframes:document.poseKeyframes.map(key=>({frame:key.frame,target:{...template.rig.target},root:{...template.rig.root},boneAngles:Object.fromEntries(key.poses.map(pose=>[pose.boneId,pose.angle])),boneOffsets:Object.fromEntries(key.poses.filter(p=>p.position).map(p=>[p.boneId,{...p.position!}])),boneScales:Object.fromEntries(key.poses.filter(p=>p.scale!==undefined).map(p=>[p.boneId,p.scale!])),easing:key.easing,channelEasing:key.channelEasing ? {...key.channelEasing} : undefined}))};
}

/** Merge the legacy studio's current-frame edits into v2 while preserving every other cel/exposure. */
export function mergeSceneIntoAnimationDocument(scene:SceneChunk,existing:AnimationDocument|undefined,activeFrame:number):AnimationDocument {
  const base=sceneToAnimationDocument(scene,activeFrame);
  const source=existing&&existing.id===scene.id?existing:base;
  const durationFrames=Math.max(1,scene.durationFrames||source.durationFrames);
  const layers:AnimationLayer[]=base.layers.map(baseLayer=>{
    const previous=source.layers.find(layer=>layer.id===baseLayer.id);
    if(!previous)return baseLayer;
    let next=previous;
    const frameDrawings=scene.drawings.filter(stroke=>(stroke.layerId??scene.layers?.[0]?.id)===baseLayer.id);
    let exposure=exposureAtFrame(next,activeFrame);
    // A blank frame must remain blank when saving or seeking. Only create a
    // cel when the user has actually drawn on this previously empty frame.
    if(!exposure && !frameDrawings.length){
      return {...next,name:baseLayer.name,visible:baseLayer.visible,locked:baseLayer.locked,opacity:baseLayer.opacity,blendMode:baseLayer.blendMode,parallax:baseLayer.parallax,layerEffect:baseLayer.layerEffect,clipRect:baseLayer.clipRect,layerTransform:baseLayer.layerTransform,maskShape:baseLayer.maskShape,imageDataUrl:baseLayer.imageDataUrl,imageTransform:baseLayer.imageTransform,type:baseLayer.imageDataUrl?'raster':previous.type};
    }
    if(!exposure){
      const celId=cryptoSafeId();
      const cel:DrawingCel={id:celId,layerId:next.id,strokes:[],meshes:[]};
      next={...next,cels:[...next.cels,cel],exposures:[...next.exposures,{id:cryptoSafeId(),frame:activeFrame,sourceCelId:celId,hold:1}].sort((a,b)=>a.frame-b.frame)};
      exposure=exposureAtFrame(next,activeFrame);
    }
    const celId=exposure!.sourceCelId;
    const strokes=frameDrawings.map((stroke,index)=>({
      id:'stroke-'+scene.id+'-'+baseLayer.id+'-'+activeFrame+'-'+index,
      points:stroke.points.map(point=>({...point})),color:stroke.color,width:stroke.width,
      tool:'brush' as const,fillColor:stroke.fillColor,opacity:stroke.opacity,tip:stroke.tip,texture:stroke.texture
    }));
    return {...next,name:baseLayer.name,visible:baseLayer.visible,locked:baseLayer.locked,opacity:baseLayer.opacity,blendMode:baseLayer.blendMode,parallax:baseLayer.parallax,layerEffect:baseLayer.layerEffect,clipRect:baseLayer.clipRect,layerTransform:baseLayer.layerTransform,maskShape:baseLayer.maskShape,imageDataUrl:baseLayer.imageDataUrl,imageTransform:baseLayer.imageTransform,parentId:previous.parentId,type:baseLayer.imageDataUrl?'raster':previous.type,cels:next.cels.map(cel=>cel.id===celId?{...cel,strokes}:cel)};
  });
  const preservedGroups=source.layers.filter(layer=>layer.type==='group'&&!base.layers.some(item=>item.id===layer.id));
  const bones=base.bones;
  // The studio key list is authoritative: deleted or retimed keys must not reappear on save.
  const poseByFrame=new Map<number,PoseKeyframe>();
  for(const key of base.poseKeyframes)poseByFrame.set(key.frame,{...poseByFrame.get(key.frame),...key,poses:[...key.poses]});
  return {...source,id:scene.id,name:scene.name,width:scene.width??source.width,height:scene.height??source.height,fps:scene.fps||source.fps,durationFrames,layers:[...layers,...preservedGroups],bones,poseKeyframes:[...poseByFrame.values()].filter(key=>key.frame<durationFrames).sort((a,b)=>a.frame-b.frame),activeFrame:Math.max(0,Math.min(durationFrames-1,activeFrame)),loop:{...source.loop,end:Math.min(source.loop.end,durationFrames-1)}};
}


/** Create a triangulated artwork mesh on the cel exposed at frame, binding vertices to nearby bones. */
export function createBoundArtworkMesh(layer:AnimationLayer,frame:number,meshId:string,positions:Vec2[],triangles:[number,number,number][],bones:Bone2[]):AnimationLayer {
  if(layer.locked)throw new Error('Cannot edit a locked layer');
  if(!bones.length)throw new Error('Add at least one bone before binding a mesh');
  if(meshTopologyErrors(positions,triangles).length)throw new Error('Invalid mesh topology');
  let next=layer,exposure=exposureAtFrame(next,frame);
  if(!exposure){next=createBlankCel(next,frame,1);exposure=exposureAtFrame(next,frame);}
  const mesh:ArtworkMesh={id:meshId,layerId:layer.id,vertices:positions.map(position=>({position:{...position},influences:bindVertexToNearestBones(position,bones)})),triangles:triangles.map(face=>[...face] as [number,number,number])};
  return {...next,cels:next.cels.map(cel=>cel.id===exposure!.sourceCelId?{...cel,meshes:[...cel.meshes.filter(item=>item.id!==meshId),mesh]}:cel)};
}

/** Deform an artwork point using nearby mesh vertices and their normalized bone weights. */
export function deformPointWithArtworkMesh(point:Vec2,mesh:ArtworkMesh,bones:Bone2[],poses:Map<string,{start:Vec2;end:Vec2}>):Vec2 {
  bones=mesh.bindBones??bones;
  if(!mesh.vertices.length)return {...point};
  // Interpolate vertex displacement inside a triangle, not absolute vertex
  // positions: the bind pose must leave every artwork point unchanged.
  for(const [ia,ib,ic] of mesh.triangles){
    const a=mesh.vertices[ia],b=mesh.vertices[ib],c=mesh.vertices[ic];
    if(!a||!b||!c)continue;
    const p=a.position,q=b.position,r=c.position;
    const denominator=(q.y-r.y)*(p.x-r.x)+(r.x-q.x)*(p.y-r.y);
    if(Math.abs(denominator)<1e-12)continue;
    const u=((q.y-r.y)*(point.x-r.x)+(r.x-q.x)*(point.y-r.y))/denominator;
    const v=((r.y-p.y)*(point.x-r.x)+(p.x-r.x)*(point.y-r.y))/denominator;
    const w=1-u-v;
    if(u< -1e-8||v< -1e-8||w< -1e-8)continue;
    const result={...point};
    for(const [vertex,weight] of [[a,u],[b,v],[c,w]] as const){
      const posed=deformArtworkVertex(vertex,mesh,bones,poses);
      result.x+=(posed.x-vertex.position.x)*weight;
      result.y+=(posed.y-vertex.position.y)*weight;
    }
    return result;
  }
  // Outside the mesh, blend nearby displacements rather than snapping the
  // artwork to mesh vertices. This also handles meshes without triangles.
  const candidates=mesh.vertices.map(vertex=>({vertex,distance:Math.hypot(vertex.position.x-point.x,vertex.position.y-point.y)})).sort((a,b)=>a.distance-b.distance).slice(0,3);
  let dx=0,dy=0,total=0;
  for(const {vertex,distance} of candidates){
    const weight=1/Math.max(1e-12,distance*distance);
    const posed=deformArtworkVertex(vertex,mesh,bones,poses);
    dx+=(posed.x-vertex.position.x)*weight;dy+=(posed.y-vertex.position.y)*weight;total+=weight;
  }
  return total?{x:point.x+dx/total,y:point.y+dy/total}:{...point};
}
/** Apply a mode-specific displacement after standard skinning. */
export function deformArtworkVertex(vertex:MeshVertex,mesh:ArtworkMesh,bones:Bone2[],poses:Map<string,{start:Vec2;end:Vec2}>):Vec2 {
  const base=deformMeshVertex(vertex,bones,poses), settings=mesh.deformation;
  if(vertex.pinned||!settings||settings.mode==='bone')return base;
  const amount=Math.max(-2,Math.min(2,settings.amount));
  if(settings.mode==='freeform')return {x:base.x+(vertex.freeOffset?.x??0)*amount,y:base.y+(vertex.freeOffset?.y??0)*amount};
  let dx=0,dy=0,total=0;
  for(const bone of bones){
    const pose=poses.get(bone.id);if(!pose)continue;
    const a=bone.bindStart,b=bone.bindEnd,vx=b.x-a.x,vy=b.y-a.y,len2=vx*vx+vy*vy;if(len2<1e-10)continue;
    const t=Math.max(0,Math.min(1,((vertex.position.x-a.x)*vx+(vertex.position.y-a.y)*vy)/len2));
    const dist=Math.hypot(vertex.position.x-a.x-t*vx,vertex.position.y-a.y-t*vy);
    const radius=Math.max(.001,settings.radius);
    const weight=Math.max(0,1-dist/radius);if(!weight)continue;
    if(settings.mode==='envelope'){
      const w=weight*weight;
      dx+=((pose.start.x-a.x)*(1-t)+(pose.end.x-b.x)*t)*w;
      dy+=((pose.start.y-a.y)*(1-t)+(pose.end.y-b.y)*t)*w;total+=w;
    }else{
      const angle=Math.atan2(pose.end.y-pose.start.y,pose.end.x-pose.start.x)-Math.atan2(vy,vx);
      const bend=Math.sin(angle)*4*t*(1-t)*weight*Math.sqrt(len2);
      dx+=-vy/Math.sqrt(len2)*bend;dy+=vx/Math.sqrt(len2)*bend;total+=1;
    }
  }
  if(!total)return base;
  const divisor=settings.mode==='envelope'?Math.max(1,total):total;
  return {x:base.x+amount*dx/divisor,y:base.y+amount*dy/divisor};
}

/** Pins hold a vertex at its bind position. Correctives are driven by the
 * selected bone's change in world angle, reaching full offset at the target angle. */
export function deformMeshVertex(vertex:MeshVertex,bones:Bone2[],poses:Map<string,{start:Vec2;end:Vec2}>):Vec2 {
  if(vertex.pinned)return {...vertex.position};
  const result=deformVertex(vertex.position,vertex.influences,bones,poses);
  const correction=vertex.corrective;
  if(!correction||!Number.isFinite(correction.angle)||Math.abs(correction.angle)<1e-6)return result;
  const bone=bones.find(b=>b.id===correction.boneId),pose=poses.get(correction.boneId);
  if(!bone||!pose)return result;
  const delta=Math.atan2(pose.end.y-pose.start.y,pose.end.x-pose.start.x)-Math.atan2(bone.bindEnd.y-bone.bindStart.y,bone.bindEnd.x-bone.bindStart.x);
  const wrapped=Math.atan2(Math.sin(delta),Math.cos(delta));
  const amount=Math.max(0,Math.min(1,wrapped/correction.angle));
  return {x:result.x+correction.offset.x*amount,y:result.y+correction.offset.y*amount};
}

export function editMeshVertex(layer:AnimationLayer,frame:number,meshId:string,index:number,patch:Partial<Pick<MeshVertex,'pinned'|'corrective'|'lockedInfluences'>>):AnimationLayer {
  if(layer.locked)throw new Error('Cannot edit a locked layer');
  const exposure=exposureAtFrame(layer,frame);
  if(!exposure)throw new Error('No exposed cel');
  const cel=layer.cels.find(c=>c.id===exposure.sourceCelId);
  const mesh=cel?.meshes.find(m=>m.id===meshId);
  if(!mesh||!mesh.vertices[index])throw new Error('Mesh vertex does not exist');
  if(patch.corrective&&(!Number.isFinite(patch.corrective.angle)||Math.abs(patch.corrective.angle)<1e-6||!Number.isFinite(patch.corrective.offset.x)||!Number.isFinite(patch.corrective.offset.y)))throw new Error('Invalid corrective');
  return {...layer,cels:layer.cels.map(c=>c!==cel?c:{...c,meshes:c.meshes.map(m=>m!==mesh?m:{...m,vertices:m.vertices.map((v,i)=>i===index?{...v,...patch}:v)})})};
}

function deformVertex(position:Vec2,influences:VertexInfluence[],bones:Bone2[],poses:Map<string,{start:Vec2;end:Vec2}>):Vec2 {
  let x=0,y=0,total=0;
  for(const influence of influences){
    const bone=bones.find(item=>item.id===influence.boneId),pose=poses.get(influence.boneId);
    if(!bone||!pose||influence.weight<=0)continue;
    const bindAngle=Math.atan2(bone.bindEnd.y-bone.bindStart.y,bone.bindEnd.x-bone.bindStart.x);
    const bindLength=Math.hypot(bone.bindEnd.x-bone.bindStart.x,bone.bindEnd.y-bone.bindStart.y)||1;
    const localX=(position.x-bone.bindStart.x)*Math.cos(bindAngle)+(position.y-bone.bindStart.y)*Math.sin(bindAngle);
    const localY=-(position.x-bone.bindStart.x)*Math.sin(bindAngle)+(position.y-bone.bindStart.y)*Math.cos(bindAngle);
    const poseAngle=Math.atan2(pose.end.y-pose.start.y,pose.end.x-pose.start.x);
    const scale=Math.hypot(pose.end.x-pose.start.x,pose.end.y-pose.start.y)/bindLength;
    x+=(pose.start.x+Math.cos(poseAngle)*localX*scale-Math.sin(poseAngle)*localY)*influence.weight;
    y+=(pose.start.y+Math.sin(poseAngle)*localX*scale+Math.cos(poseAngle)*localY)*influence.weight;
    total+=influence.weight;
  }
  return total?{x:x/total,y:y/total}:{...position};
}

/** Paint one vertex of an exposed artwork mesh and return a new immutable layer. */
export function paintArtworkMeshVertex(layer:AnimationLayer,frame:number,meshId:string,vertexIndex:number,boneId:string,amount:number,bones:Bone2[],mode:'add'|'subtract'='add',maxInfluences=4):AnimationLayer {
  if(layer.locked)throw new Error('Cannot edit a locked layer');
  const exposure=exposureAtFrame(layer,frame);if(!exposure)throw new Error('No cel is exposed at this frame');
  return {...layer,cels:layer.cels.map(cel=>cel.id!==exposure.sourceCelId?cel:{...cel,meshes:cel.meshes.map(mesh=>{
    if(mesh.id!==meshId)return mesh;
    if(!mesh.vertices[vertexIndex])throw new Error('Mesh vertex does not exist');
    return {...mesh,vertices:mesh.vertices.map((vertex,index)=>index===vertexIndex?paintVertexInfluence(vertex,boneId,amount,bones,mode,maxInfluences):vertex)};
  })})};
}


export type BoneAngularConstraint={min:number;max:number};
/** Clamp a local bone angle to an optional angular constraint in radians. */
export function clampBoneAngle(angle:number,constraint?:BoneAngularConstraint):number {
  if(!Number.isFinite(angle))throw new Error('Bone angle must be finite');
  if(!constraint)return angle;
  if(!Number.isFinite(constraint.min)||!Number.isFinite(constraint.max)||constraint.min>constraint.max)throw new Error('Invalid bone angular constraint');
  return Math.max(constraint.min,Math.min(constraint.max,angle));
}

/** FABRIK inverse-kinematics solver for a chain of two or more joints. */
export function solveFabrikChain(points:Vec2[],target:Vec2,iterations=16,tolerance=0.001,constraints: Array<BoneAngularConstraint|undefined>=[]):Vec2[] {
  if(points.length<2)return points.map(point=>({...point}));
  if(!Number.isFinite(target.x)||!Number.isFinite(target.y)||!Number.isInteger(iterations)||iterations<1)throw new Error('Invalid IK target or iteration count');
  const result=points.map(point=>({...point})),root={...points[0]};
  const lengths=points.slice(1).map((point,index)=>Math.max(0.000001,Math.hypot(point.x-points[index].x,point.y-points[index].y)));
  const total=lengths.reduce((sum,length)=>sum+length,0);
  const distance=Math.hypot(target.x-root.x,target.y-root.y);
  if(distance>=total){
    const angle=Math.atan2(target.y-root.y,target.x-root.x);
    for(let index=1;index<result.length;index++)result[index]={x:result[index-1].x+Math.cos(angle)*lengths[index-1],y:result[index-1].y+Math.sin(angle)*lengths[index-1]};
    return result;
  }
  for(let pass=0;pass<iterations;pass++){
    result[result.length-1]={...target};
    for(let index=result.length-2;index>=0;index--){
      const dx=result[index].x-result[index+1].x,dy=result[index].y-result[index+1].y,length=Math.hypot(dx,dy)||1;
      result[index]={x:result[index+1].x+dx/length*lengths[index],y:result[index+1].y+dy/length*lengths[index]};
    }
    result[0]=root;
    for(let index=1;index<result.length;index++){
      const dx=result[index].x-result[index-1].x,dy=result[index].y-result[index-1].y,length=Math.hypot(dx,dy)||1;
      result[index]={x:result[index-1].x+dx/length*lengths[index-1],y:result[index-1].y+dy/length*lengths[index-1]};
      const constraint=constraints[index-1];
      if(constraint&&index<result.length-1){
        const base=Math.atan2(result[index].y-result[index-1].y,result[index].x-result[index-1].x);
        const desired=Math.atan2(result[index+1].y-result[index].y,result[index+1].x-result[index].x);
        const relative=Math.atan2(Math.sin(desired-base),Math.cos(desired-base));
        const clamped=clampBoneAngle(relative,constraint);
        result[index+1]={x:result[index].x+Math.cos(base+clamped)*lengths[index],y:result[index].y+Math.sin(base+clamped)*lengths[index]};
      }
    }
    if(Math.hypot(result[result.length-1].x-target.x,result[result.length-1].y-target.y)<=tolerance)break;
  }
  return result;
}

/** Split each triangle at its centroid, interpolating skin weights at new vertices.
 * Existing vertices and boundary edges are preserved. */
export function refineArtworkMesh(mesh: ArtworkMesh, bones: Bone2[]): ArtworkMesh {
  if (mesh.triangles.length * 3 > 4096) throw new Error('Mesh refinement limit reached');
  const vertices = mesh.vertices.map(vertex => ({...vertex, position: {...vertex.position}, influences: vertex.influences.map(item => ({...item}))}));
  const triangles: [number, number, number][] = [];
  for (const [a,b,c] of mesh.triangles) {
    const corners = [vertices[a],vertices[b],vertices[c]];
    if (new Set([a,b,c]).size !== 3 || corners.some(vertex => !vertex)) throw new Error('Invalid mesh triangle');
    const position = {x: corners.reduce((sum,v)=>sum+v.position.x,0)/3, y: corners.reduce((sum,v)=>sum+v.position.y,0)/3};
    const influences = normalizeInfluences(corners.flatMap(v=>v.influences.map(item=>({boneId:item.boneId,weight:item.weight/3}))), bones);
    const center = vertices.length;
    vertices.push({position,influences});
    triangles.push([a,b,center],[b,c,center],[c,a,center]);
  }
  return {...mesh,vertices,triangles};
}

/** Move an exposure without overwriting another cel or crossing the document boundary. */
export function moveExposure(layer:AnimationLayer,exposureId:string,frame:number,duration:number):AnimationLayer {
  if(layer.locked)throw new Error('Cannot edit a locked layer');
  const exposure=layer.exposures.find(item=>item.id===exposureId);
  if(!exposure)throw new Error('Exposure does not exist');
  if(!Number.isInteger(frame)||frame<0||frame+exposure.hold>duration)throw new Error('Exposure is outside the timeline');
  if(layer.exposures.some(item=>item.id!==exposureId&&frame<item.frame+item.hold&&item.frame<frame+exposure.hold))throw new Error('Exposure overlaps another cel');
  return {...layer,exposures:layer.exposures.map(item=>item.id===exposureId?{...item,frame}:item).sort((a,b)=>a.frame-b.frame)};
}

/** Portable project backup includes the legacy scene metadata (audio, camera,
 * effects and reference images) as well as the complete multi-cel document.
 * Import always assigns a new project identity, never overwriting a project. */
export function restoreProjectBackup(value: unknown, newId: string): { scene: SceneChunk; document: AnimationDocument } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid project backup');
  const backup = value as { format?: unknown; version?: unknown; scene?: SceneChunk; document?: unknown };
  if (backup.format !== 'craft-motion-project' || backup.version !== 1) throw new Error('Unsupported project backup format');
  assertValidAnimationDocument(backup.document);
  const document = backup.document;
  const scene = backup.scene;
  if (!scene || scene.version !== 1 || scene.id !== document.id ||
      !scene.rig || !Array.isArray(scene.rig.bones) || !scene.rig.root || !scene.rig.target ||
      !Array.isArray(scene.drawings) || !Array.isArray(scene.keyframes) ||
      typeof scene.name !== 'string' || !newId.trim()) throw new Error('Invalid project scene');
  const point = (p: unknown) => !!p && typeof p === 'object' &&
    Number.isFinite((p as Vec2).x) && Number.isFinite((p as Vec2).y);
  if (!point(scene.rig.root) || !point(scene.rig.target) ||
      scene.rig.bones.some(b => !b || typeof b.id !== 'string' || !Number.isFinite(b.angle) || !Number.isFinite(b.length))) {
    throw new Error('Invalid project rig');
  }
  return {
    scene: { ...scene, id: newId, updatedAt: Date.now() },
    document: { ...document, id: newId }
  };
}

/** Reject malformed, degenerate and duplicate faces before binding or saving. */
export function meshTopologyErrors(positions:Vec2[], triangles:[number,number,number][]):string[] {
  const errors:string[]=[];
  if(positions.length<3||!triangles.length||positions.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))errors.push('Invalid vertices');
  const seen=new Set<string>();
  for(const face of triangles){
    if(!Array.isArray(face)||face.length!==3||new Set(face).size!==3||face.some(i=>!Number.isInteger(i)||i<0||i>=positions.length)){errors.push('Invalid face indices');continue;}
    const key=[...face].sort((a,b)=>a-b).join(',');
    if(seen.has(key))errors.push('Duplicate face');seen.add(key);
    const [a,b,c]=face.map(i=>positions[i]);
    if(!a||!b||!c||Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))<1e-12)errors.push('Degenerate face');
  }
  return errors;
}
/** Rectangular mesh fitted to the actual artwork extent, with configurable resolution. */
export function artworkBoundsMesh(layer:AnimationLayer,frame:number,resolution=3,imageAspect=1,documentAspect=1):{positions:Vec2[];triangles:[number,number,number][]} {
  const exposure=exposureAtFrame(layer,frame),cel=layer.cels.find(c=>c.id===exposure?.sourceCelId);
  const points=cel?.strokes.flatMap(s=>s.points)??[];
  if(layer.imageDataUrl){
    const t=layer.imageTransform??{x:0.5,y:0.5,scale:1,rotation:0};
    const co=Math.cos(t.rotation*Math.PI/180),si=Math.sin(t.rotation*Math.PI/180);
    const fit=Math.min(documentAspect/imageAspect,1)*t.scale,iw=fit*imageAspect/documentAspect,ih=fit;
    for(const x of [-iw/2,iw/2])for(const y of [-ih/2,ih/2])points.push({x:t.x+x*co-y*si/documentAspect,y:t.y+x*si*documentAspect+y*co});
  }
  if(!points.length)throw new Error('Draw artwork or import an image before binding');
  const n=Math.max(2,Math.min(16,Math.round(resolution)||3));
  let minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
  const pad=Math.max(.005,...(cel?.strokes.map(s=>s.width/2000)??[]));
  minX-=pad;maxX+=pad;minY-=pad;maxY+=pad;
  const positions:Vec2[]=[],triangles:[number,number,number][]=[];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)positions.push({x:minX+(maxX-minX)*x/(n-1),y:minY+(maxY-minY)*y/(n-1)});
  for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){const a=y*n+x;triangles.push([a,a+1,a+n+1],[a,a+n+1,a+n]);}
  return {positions,triangles};
}
/** Preserve locked weights while redistributing the remaining budget. */
export function normalizeWithLocks(values:VertexInfluence[],vertex:MeshVertex,bones:Bone2[],max=4):VertexInfluence[]{
  const locks=new Set(vertex.lockedInfluences??[]);
  const fixed=vertex.influences.filter(i=>locks.has(i.boneId)&&bones.some(b=>b.id===i.boneId));
  const budget=Math.max(0,1-fixed.reduce((sum,i)=>sum+i.weight,0));
  const free=normalizeInfluences(values.filter(i=>!locks.has(i.boneId)),bones,Math.max(0,max-fixed.length));
  return [...fixed.map(i=>({...i})),...free.map(i=>({...i,weight:i.weight*budget}))];
}
export function smoothMeshVertex(mesh:ArtworkMesh,index:number,bones:Bone2[],max=4):ArtworkMesh{
  const v=mesh.vertices[index];if(!v)throw new Error('Missing vertex');
  const neighbors=new Set<number>([index]);
  for(const face of mesh.triangles)if(face.includes(index))face.forEach(i=>neighbors.add(i));
  const values=[...neighbors].flatMap(i=>mesh.vertices[i].influences.map(w=>({...w,weight:w.weight/neighbors.size})));
  return {...mesh,vertices:mesh.vertices.map((item,i)=>i===index?{...item,influences:normalizeWithLocks(values,item,bones,max)}:item)};
}
export function removeArtworkMesh(layer:AnimationLayer,frame:number,meshId:string):AnimationLayer{
  if(layer.locked)throw new Error('Cannot edit a locked layer');
  const exposure=exposureAtFrame(layer,frame);
  return {...layer,cels:layer.cels.map(c=>c.id===exposure?.sourceCelId?{...c,meshes:c.meshes.filter(m=>m.id!==meshId)}:c)};
}

/** Bind an entire layer rigidly to one bone, or deform it with weighted vertices. */
export function bindLayerArtwork(layer:AnimationLayer,frame:number,meshId:string,bones:Bone2[],positions:Vec2[],triangles:[number,number,number][],rigidBoneId?:string):AnimationLayer {
  if(rigidBoneId&&!bones.some(b=>b.id===rigidBoneId))throw new Error('Missing rigid binding bone');
  const next=createBoundArtworkMesh(layer,frame,meshId,positions,triangles,bones);
  const exposure=exposureAtFrame(next,frame);
  return {...next,cels:next.cels.map(c=>c.id!==exposure?.sourceCelId?c:{...c,meshes:c.meshes.filter(m=>m.id===meshId||m!==c.meshes[c.meshes.length-2]).map(m=>m.id!==meshId?m:{...m,binding:rigidBoneId?'rigid':'mesh',rigidBoneId,vertices:m.vertices.map(v=>rigidBoneId?{...v,influences:[{boneId:rigidBoneId,weight:1}]}:v)})})};
}
/** Capture a reference pose for this mesh only, without changing other bindings. */
export function captureMeshBindPose(mesh:ArtworkMesh,bones:Bone2[],poses:Map<string,{start:Vec2;end:Vec2}>):ArtworkMesh {
  const bindBones=bones.map(b=>{const pose=poses.get(b.id);return {...b,bindStart:{...(pose?.start??b.bindStart)},bindEnd:{...(pose?.end??b.bindEnd)},pivot:{...b.pivot}};});
  return {...mesh,bindBones};
}
/** Map an image triangle in source document coordinates to a posed triangle. */
export function triangleAffine(src:[Vec2,Vec2,Vec2],dst:[Vec2,Vec2,Vec2]):Matrix2D|null {
  const [p,q,r]=src,[u,v,w]=dst;
  const x=q.x-p.x,y=q.y-p.y,z=r.x-p.x,t=r.y-p.y,det=x*t-y*z;
  if(Math.abs(det)<1e-12)return null;
  const a=((v.x-u.x)*t-(w.x-u.x)*y)/det,c=((w.x-u.x)*x-(v.x-u.x)*z)/det;
  const b=((v.y-u.y)*t-(w.y-u.y)*y)/det,d=((w.y-u.y)*x-(v.y-u.y)*z)/det;
  return {a,b,c,d,tx:u.x-a*p.x-c*p.y,ty:u.y-b*p.x-d*p.y};
}

/** Evaluate the same parent-first rig pose used by the canvas, in document coordinates. */
export function captureRigPose(bones:CraftRig['bones'],width:number,height:number):Map<string,{start:Vec2;end:Vec2}> {
  const result=new Map<string,{start:Vec2;end:Vec2}>(),visiting=new Set<string>();
  const resolve=(id:string):{start:Vec2;end:Vec2}|undefined=>{
    if(result.has(id))return result.get(id);
    const bone=bones.find(b=>b.id===id);if(!bone?.start||!bone.end||visiting.has(id))return;
    visiting.add(id);
    const parent=bone.parentId?resolve(bone.parentId):undefined;
    const parentBone=bones.find(b=>b.id===bone.parentId);
    const angle=Math.atan2((bone.end.y-bone.start.y)*height,(bone.end.x-bone.start.x)*width);
    let start={...bone.start},world=angle+bone.angle;
    if(parent&&parentBone?.start&&parentBone.end){
      const pa=Math.atan2((parent.end.y-parent.start.y)*height,(parent.end.x-parent.start.x)*width);
      const ba=Math.atan2((parentBone.end.y-parentBone.start.y)*height,(parentBone.end.x-parentBone.start.x)*width);
      start={...(bone.parentJoint==='start'?parent.start:parent.end)};world=pa+angle-ba+bone.angle;
    }
    const base=Math.hypot((bone.end.x-bone.start.x)*width,(bone.end.y-bone.start.y)*height);
    const norm=Math.hypot(bone.end.x-bone.start.x,bone.end.y-bone.start.y);
    const length=base*(norm?bone.length/norm:1);
    const pose={start,end:{x:start.x+Math.cos(world)*length/width,y:start.y+Math.sin(world)*length/height}};
    visiting.delete(id);result.set(id,pose);return pose;
  };
  for(const b of bones)resolve(b.id);return result;
}

/** Merge adjacent, plain vector layers without flattening the timeline.
 * Reject unsupported compositing instead of silently losing artwork or animation.
 */
export function mergeVectorLayerDown(document:AnimationDocument,upperId:string):AnimationDocument {
  const index=document.layers.findIndex(layer=>layer.id===upperId);
  const upper=document.layers[index],lower=document.layers[index-1];
  if(!upper||!lower)throw new Error('Select a layer with a layer directly below it');
  for(const layer of [lower,upper]){
    if(layer.type!=='vector'||layer.clipRect||layer.layerTransform||layer.imageDataUrl||layer.locked||!layer.visible||layer.opacity!==1||layer.blendMode!=='normal'||layer.cels.some(cel=>cel.meshes.length||cel.strokes.some(stroke=>stroke.tool!=='brush')))
      throw new Error('Merge requires visible, unlocked, normal vector layers at full opacity without meshes or erasers');
  }
  if(lower.parentId!==upper.parentId)throw new Error('Layers must belong to the same group');
  const boundaries=new Set<number>([0,document.durationFrames]);
  for(const layer of [lower,upper])for(const exposure of layer.exposures){
    boundaries.add(Math.max(0,Math.min(document.durationFrames,exposure.frame)));
    boundaries.add(Math.max(0,Math.min(document.durationFrames,exposure.frame+exposure.hold)));
  }
  const frames=[...boundaries].sort((a,b)=>a-b),cels:DrawingCel[]=[],exposures:CelExposure[]=[];
  for(let i=0;i<frames.length-1;i++){
    const frame=frames[i],hold=frames[i+1]-frame;
    const active=[lower,upper].map(layer=>{
      const exposure=exposureAtFrame(layer,frame);
      return exposure?layer.cels.find(cel=>cel.id===exposure.sourceCelId):undefined;
    });
    if(!active.some(Boolean)||hold<=0)continue;
    const id=cryptoSafeId();
    const strokes=active.flatMap(cel=>cel?.strokes??[]).map((stroke,n)=>({...stroke,id:id+'-stroke-'+n,points:stroke.points.map(point=>({...point,handleIn:point.handleIn?{...point.handleIn}:undefined,handleOut:point.handleOut?{...point.handleOut}:undefined}))}));
    cels.push({id,layerId:lower.id,strokes,meshes:[]});
    exposures.push({id:cryptoSafeId(),frame,hold,sourceCelId:id});
  }
  const merged={...lower,cels,exposures};
  return {...document,layers:document.layers.filter(layer=>layer.id!==upperId).map(layer=>layer.id===lower.id?merged:layer)};
}
