export type Vec2 = { x: number; y: number };

export type Bone = {
  id: string;
  name: string;
  parentId: string | null;
  parentJoint?: 'start'|'end';
  length: number;
  angle: number;
  pivot?: Vec2;
  locked?: boolean;
  visible?: boolean;
  color?: string;
  strength?: number;
  /** Relative joint angle limits in radians for IK. */
  constraint?: { min: number; max: number };
  inheritRotation?: boolean;
  stretch?: number;
  pinTarget?: Vec2;
  /** Animated local pose offset in normalized stage coordinates. */
  poseOffset?: Vec2;
  /** Explicit normalized endpoints for user-authored bones. */
  start?: Vec2;
  end?: Vec2;
};

export type CraftRig = {
  version: 1;
  id: string;
  name: string;
  root: Vec2;
  bones: Bone[];
  target: Vec2;
  bend?: 1 | -1;
};

export type LayerTransform = {x:number;y:number;scale:number;rotation:number};
export type StudioKey = {frame:number; mesh?:Vec2[]; layers?:Record<string,{transform:LayerTransform;opacity:number}>; effect?:{mode:NonNullable<SceneChunk['effectMode']>;amount:number}};
export type SceneLayer = { layerEffect?: {mode:'none'|'glow'|'shadow'|'soft'|'mono'|'neon';amount:number}; layerTransform?:LayerTransform; maskShape?:'rect'|'ellipse'; clipRect?: {x:number;y:number;width:number;height:number}; parallax?: number; imageDataUrl?: string; imageTransform?: {x:number;y:number;scale:number;rotation:number}; id: string; name: string; visible: boolean; opacity: number; blendMode?: 'normal' | 'multiply' | 'screen' | 'add' | 'overlay'; locked?: boolean; swapGroup?: string; swapOption?: string };
export type SceneStroke = { points: Array<Vec2 & { pressure?: number; handleIn?: Vec2; handleOut?: Vec2 }>; color: string; width: number; layerId?: string; fillColor?: string; opacity?: number; tip?:'round'|'square'; texture?:number };
export type MotionEasing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'hold' | 'custom';
export type MotionKeyframe = { frame: number; target: Vec2; root?: Vec2; boneAngles?: Record<string, number>; boneOffsets?: Record<string, Vec2>; boneScales?: Record<string, number>; easing: MotionEasing; channelEasing?: Record<string, MotionEasing>; channelCurves?: Record<string, [number,number,number,number]> };

export type SceneChunk = {
  version: 1;
  id: string;
  name: string;
  fps: number;
  width?: number;
  height?: number;
  durationFrames: number;
  rig: CraftRig;
  updatedAt: number;
  drawings: SceneStroke[];
  layers?: SceneLayer[];
  effectMode?: 'none' | 'glow' | 'shadow' | 'soft' | 'mono' | 'neon';
  meshPoints?: Vec2[];
  keyframes: MotionKeyframe[];
  backgroundImage?: string;
  scanCleanup?: boolean;
  audioDataUrl?: string;
  audioName?: string;
  studioKeys?: StudioKey[];
  effectAmount?: number;
  cameraKeys?: Array<{frame:number;x:number;y:number;zoom:number;rotation:number}>;
  audioOffsetFrames?: number;
  audioMarkers?: Array<{ frame: number; label: string }>;
  glowEnabled?: boolean;
  onionRange?: number;
  onionOpacity?: number;
  maxBoneInfluences?: number;
  sceneMarkers?: Array<{frame:number;label:string}>;
  onionSettings?: { drawing: {enabled:boolean; previous:number; next:number; opacity:number; tint:string}; rig: {enabled:boolean; previous:number; next:number; opacity:number; tint:string} };
  customRigBinding?: boolean;
  /** Whether the starter character/rig is visible in this document. */
  showCharacter?: boolean;
  /** Opaque document-stage fill used by preview and non-transparent exports. */
  backgroundColor?: string;
  backgroundTransparent?: boolean;
};

export const createBlankRig = (id = 'blank-rig'): CraftRig => ({
  version: 1,
  id,
  name: 'Blank animation',
  root: { x: 0.5, y: 0.5 },
  bones: [],
  target: { x: 0.5, y: 0.5 },
  bend: 1
});

export const starterRig = (): CraftRig => ({
  version: 1,
  id: 'starter-rig',
  name: 'First Motion',
  root: { x: 0.5, y: 0.52 },
  bones: [
    { id: 'upper', name: 'Upper arm', parentId: null, length: 0.23, angle: -0.7 },
    { id: 'fore', name: 'Forearm', parentId: 'upper', length: 0.2, angle: 1.6 },
    { id: 'left-upper', name: 'Left upper arm', parentId: null, length: 0.18, angle: -2.55 },
    { id: 'left-fore', name: 'Left forearm', parentId: 'left-upper', length: 0.16, angle: 0.35 },
    { id: 'left-thigh', name: 'Left thigh', parentId: null, length: 0.29, angle: 2.0 },
    { id: 'left-shin', name: 'Left shin', parentId: 'left-thigh', length: 0.25, angle: -0.3 },
    { id: 'right-thigh', name: 'Right thigh', parentId: null, length: 0.29, angle: 1.15 },
    { id: 'right-shin', name: 'Right shin', parentId: 'right-thigh', length: 0.25, angle: 0.3 }
  ],
  target: { x: 0.69, y: 0.34 },
  bend: 1
});

export function normalizeRig(rig: CraftRig): CraftRig {
  // Only the canonical legacy starter rig receives legacy default bones.
  // Empty and user-authored rigs must remain exactly as authored.
  if (rig.id !== 'starter-rig') return {...rig, bones: rig.bones.map(bone => ({...bone}))};
  const defaults = starterRig();
  const bones = defaults.bones.map(base => ({...base, ...(rig.bones.find(bone => bone.id === base.id) ?? {})}));
  const known = new Set(defaults.bones.map(bone => bone.id));
  return {...defaults, ...rig, bones: [...bones, ...rig.bones.filter(bone => !known.has(bone.id))]};
}

export function solveTwoBoneIK(root: Vec2, target: Vec2, a: number, b: number, bend = 1) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDistance = Math.hypot(dx, dy);
  const minDistance = Math.abs(a - b) + 0.0001;
  const maxDistance = a + b - 0.0001;
  const distance = Math.max(minDistance, Math.min(maxDistance, rawDistance || 0.0001));
  const direction = Math.atan2(dy, dx);
  const shoulderCos = Math.max(-1, Math.min(1, (a * a + distance * distance - b * b) / (2 * a * distance)));
  const elbowCos = Math.max(-1, Math.min(1, (a * a + b * b - distance * distance) / (2 * a * b)));
  const shoulder = direction - bend * Math.acos(shoulderCos);
  const relativeElbow = bend * (Math.PI - Math.acos(elbowCos));
  return { shoulder, relativeElbow, elbow: shoulder + relativeElbow };
}

export function createSceneChunk(rig: CraftRig, drawings: SceneStroke[] = [], keyframes: MotionKeyframe[] = [], backgroundImage?: string, scanCleanup = false, audioDataUrl?: string, audioName?: string, glowEnabled = false, onionRange = 1, onionOpacity = 0.32, sceneId = 'scene-001', sceneName = 'Untitled scene', layers: SceneLayer[] = [{id:'layer-ink',name:'Ink',visible:true,opacity:1}], effectMode: SceneChunk['effectMode'] = 'none', meshPoints: Vec2[] = defaultMeshPoints(), customRigBinding = false, showCharacter = true, width = 1080, height = 1920): SceneChunk {
  return {
    version: 1,
    id: sceneId,
    name: sceneName,
    fps: 24,
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
    durationFrames: 72,
    rig,
    drawings,
    layers,
    effectMode,
    meshPoints,
    keyframes,
    backgroundImage,
    scanCleanup,
    audioDataUrl,
    audioName,
    glowEnabled,
    onionRange,
    onionOpacity,
    customRigBinding,
    showCharacter,
    updatedAt: Date.now()
  };
}
export function defaultMeshPoints(): Vec2[] { return [0,0.5,1].flatMap(y=>[0,0.5,1].map(x=>({x,y}))); }
export type RigPreset = 'hero' | 'chibi' | 'tall';
export function createRigPreset(preset:RigPreset):CraftRig {
 const rig=starterRig();
 if(preset==='chibi'){rig.name='Chibi';rig.root={x:0.5,y:0.55};rig.bones=rig.bones.map(b=>({...b,length:Number((b.length*0.72).toFixed(3))}));}
 else if(preset==='tall'){rig.name='Tall Hero';rig.root={x:0.5,y:0.48};rig.bones=rig.bones.map(b=>({...b,length:Number((b.length*(b.id.includes('thigh')||b.id.includes('shin')?1.2:1.08)).toFixed(3))}));}
 else {rig.name='Hero';}
 return rig;
}

/** Evaluate the outgoing interpolation of a key, including stepped holds. */
export function applyMotionEasing(value:number,easing:MotionEasing,curve?:[number,number,number,number]):number {
  const t=Math.max(0,Math.min(1,value));
  if(easing==='custom'&&curve&&curve.every(Number.isFinite)){
    const [x1,y1,x2,y2]=curve.map(v=>Math.max(0,Math.min(1,v)));
    const cubic=(u:number,a:number,b:number)=>3*(1-u)*(1-u)*u*a+3*(1-u)*u*u*b+u*u*u;
    let lo=0,hi=1;
    for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(cubic(mid,x1,x2)<t)lo=mid;else hi=mid;}
    return cubic((lo+hi)/2,y1,y2);
  }
  if(easing==='hold')return t>=1?1:0;
  if(easing==='ease-in')return t*t;
  if(easing==='ease-out')return 1-(1-t)*(1-t);
  if(easing==='ease-in-out')return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  return t;
}
