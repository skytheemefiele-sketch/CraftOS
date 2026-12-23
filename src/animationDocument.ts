import type { Vec2, MotionEasing } from './rig';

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
  /** Joint position in document coordinates at bind pose. */
  bindStart: Vec2;
  /** End joint in document coordinates at bind pose. */
  bindEnd: Vec2;
  /** Local rotation relative to the parent bone. */
  angle: number;
  /** Optional local pivot offset from bindStart. */
  pivot: Vec2;
  visible: boolean;
  locked: boolean;
  length: number;
  color?: string;
};
export type VertexInfluence = { boneId: string; weight: number };
export type MeshVertex = { position: Vec2; influences: VertexInfluence[] };
export type ArtworkMesh = { id: string; layerId: string; vertices: MeshVertex[]; triangles: [number, number, number][] };
export type CelExposure = { id: string; frame: number; sourceCelId: string; hold: number };
export type DrawingCel = {
  id: string;
  layerId: string;
  strokes: Array<{ id: string; points: Array<Vec2 & { pressure?: number; time?: number }>; color: string; width: number; tool: 'brush' | 'eraser' }>;
  meshes: ArtworkMesh[];
};
export type AnimationLayer = {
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
export type BonePose = { boneId: string; angle: number; position?: Vec2 };
export type PoseKeyframe = { id: string; frame: number; poses: BonePose[]; easing: MotionEasing };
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
  const valid = influences.filter(item => bones.some(bone => bone.id === item.boneId) && Number.isFinite(item.weight) && item.weight > 0)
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
  const weighted = distances.map(item => ({ boneId: item.boneId, weight: 1 / Math.max(0.0001, item.distance * item.distance) }));
  const total = weighted.reduce((sum, item) => sum + item.weight, 0);
  return total ? weighted.map(item => ({ boneId: item.boneId, weight: item.weight / total })) : [];
}

export function insertExposure(layer: AnimationLayer, frame: number, sourceCelId: string, hold = 1): AnimationLayer {
  if (!Number.isInteger(frame) || frame < 0 || !Number.isInteger(hold) || hold < 1) throw new Error('Invalid exposure range');
  const exposure: CelExposure = { id: cryptoSafeId(), frame, sourceCelId, hold };
  return { ...layer, exposures: [...layer.exposures.filter(item => item.frame !== frame), exposure].sort((a, b) => a.frame - b.frame) };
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
