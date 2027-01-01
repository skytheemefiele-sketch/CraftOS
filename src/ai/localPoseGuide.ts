import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { AIProjectPatch } from './contracts';

const POSE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const POSE_EDGES: Array<[number, number]> = [
  [0,1],[1,2],[2,3],[3,7],[0,4],[4,5],[5,6],[6,8],
  [9,10],[11,12],[11,13],[13,15],[15,17],[15,19],[15,21],[17,19],
  [12,14],[14,16],[16,18],[16,20],[16,22],[18,20],
  [11,23],[12,24],[23,24],[23,25],[24,26],[25,27],[26,28],
  [27,29],[28,30],[29,31],[30,32],[27,31],[28,32]
];

type Landmark = { x: number; y: number; visibility?: number; presence?: number };

function id(prefix: string): string {
  return prefix + '-' + crypto.randomUUID();
}

export function poseLandmarksToPatch(
  poses: Landmark[][],
  width: number,
  height: number,
  baseRevision: number,
  frame: number
): AIProjectPatch {
  if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1 ||
      !Number.isInteger(baseRevision) || baseRevision < 1 || !Number.isInteger(frame) || frame < 0) {
    throw new Error('invalid_pose_guide_document_dimensions');
  }
  const landmarks = poses[0];
  if (!landmarks || landmarks.length < 33) throw new Error('pose_not_detected');
  const points = landmarks.map(point => ({
    x: Math.max(0, Math.min(width, point.x * width)),
    y: Math.max(0, Math.min(height, point.y * height)),
    visible: Math.min(point.visibility ?? point.presence ?? 1, point.presence ?? 1) >= 0.35
  }));
  const strokes = POSE_EDGES.flatMap(([start, end]) => {
    const a = points[start], b = points[end];
    if (!a?.visible || !b?.visible) return [];
    return [{
      id: id('pose-stroke'),
      points: [{ x: a.x, y: a.y }, { x: b.x, y: b.y }],
      color: '#65d7ff',
      width: Math.max(2, Math.min(width, height) * 0.0035),
      tool: 'brush' as const,
      opacity: 0.92
    }];
  });
  if (!strokes.length) throw new Error('pose_landmarks_not_visible');
  const layerId = id('pose-guide-layer');
  const celId = id('pose-guide-cel');
  return {
    schemaVersion: 1,
    id: id('pose-guide-patch'),
    baseRevision,
    representation: 'native-vector',
    operation: 'Add editable pose landmark guide',
    addLayers: [{
      id: layerId,
      name: 'Pose guide',
      visible: true,
      locked: false,
      opacity: 0.9,
      blendMode: 'normal',
      type: 'vector',
      parentId: null,
      cels: [],
      exposures: []
    }],
    addCels: [{
      layerId,
      cel: { id: celId, layerId, strokes, meshes: [] },
      exposure: { id: id('pose-exposure'), frame, sourceCelId: celId, hold: 1 }
    }],
    warnings: ['Pose guide is an approximate landmark skeleton, not a character rig. Original artwork is unchanged.']
  };
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('pose_reference_image_load_failed'));
    image.crossOrigin = 'anonymous';
    image.src = url;
  });
}

/** Runs MediaPipe Pose Landmarker locally in the browser; image pixels are not uploaded. */
export async function createLocalPoseGuidePatch(
  imageUrl: string,
  width: number,
  height: number,
  baseRevision: number,
  frame: number
): Promise<AIProjectPatch> {
  const image = await loadImage(imageUrl);
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
  );
  const landmarker = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: 'CPU' },
    runningMode: 'IMAGE',
    numPoses: 1,
    minPoseDetectionConfidence: 0.45,
    minPosePresenceConfidence: 0.45
  });
  try {
    const result = landmarker.detect(image);
    return poseLandmarksToPatch(result.landmarks as Landmark[][], width, height, baseRevision, frame);
  } finally {
    landmarker.close();
  }
}
