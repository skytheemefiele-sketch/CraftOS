import { FilesetResolver, InteractiveSegmenter } from '@mediapipe/tasks-vision';
import type { AIProjectPatch } from './contracts';

const MODEL_URL = 'https://huggingface.co/litert-community/MediaPipe-InteractiveSegmenter-MagicTouch/resolve/main/interactive_segmentation.task';
type InteractiveMask = { width: number; height: number; getAsFloat32Array(): Float32Array; close?: () => void };
type InteractiveResult = { confidenceMasks?: InteractiveMask[]; categoryMask?: InteractiveMask };
export type ObjectPrompt = { x: number; y: number; mode: 'positive' | 'negative' };

function makeId(prefix: string): string { return prefix + '-' + crypto.randomUUID(); }

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('object_segmentation_reference_image_load_failed'));
    image.crossOrigin = 'anonymous';
    image.src = url;
  });
}

function fitRect(sourceWidth: number, sourceHeight: number, width: number, height: number) {
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const fittedWidth = sourceWidth * scale;
  const fittedHeight = sourceHeight * scale;
  return { x: (width - fittedWidth) / 2, y: (height - fittedHeight) / 2, width: fittedWidth, height: fittedHeight };
}

export function interactiveMaskToPatch(
  image: HTMLImageElement,
  mask: { width: number; height: number; getAsFloat32Array(): Float32Array },
  width: number,
  height: number,
  baseRevision: number,
  frame: number,
  threshold = 0.5
): AIProjectPatch {
  if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1 ||
      width * height > 4_500_000 || !Number.isInteger(baseRevision) || baseRevision < 1 ||
      !Number.isInteger(frame) || frame < 0 || !Number.isFinite(threshold) || threshold <= 0 || threshold >= 1 ||
      !Number.isInteger(mask.width) || mask.width < 1 || !Number.isInteger(mask.height) || mask.height < 1) {
    throw new Error('invalid_object_cutout_document_dimensions');
  }
  const values = mask.getAsFloat32Array();
  if (values.length !== mask.width * mask.height || values.some(value => !Number.isFinite(value))) {
    throw new Error('invalid_interactive_segmentation_mask');
  }
  const binaryBytes = Uint8Array.from(values, value => value >= threshold ? 255 : 0);
  const rect = fitRect(image.naturalWidth, image.naturalHeight, width, height);
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = mask.width; maskCanvas.height = mask.height;
  const maskContext = maskCanvas.getContext('2d');
  if (!maskContext) throw new Error('object_cutout_canvas_unavailable');
  const pixels = maskContext.createImageData(mask.width, mask.height);
  for (let i = 0; i < binaryBytes.length; i += 1) {
    const offset = i * 4;
    pixels.data[offset] = 255; pixels.data[offset + 1] = 255; pixels.data[offset + 2] = 255;
    pixels.data[offset + 3] = binaryBytes[i];
  }
  maskContext.putImageData(pixels, 0, 0);
  const output = document.createElement('canvas');
  output.width = width; output.height = height;
  const context = output.getContext('2d');
  if (!context) throw new Error('object_cutout_canvas_unavailable');
  context.drawImage(image, rect.x, rect.y, rect.width, rect.height);
  context.globalCompositeOperation = 'destination-in';
  context.filter = 'blur(0.65px)';
  context.drawImage(maskCanvas, rect.x, rect.y, rect.width, rect.height);
  context.filter = 'none'; context.globalCompositeOperation = 'source-over';
  const rasterDataUrl = output.toDataURL('image/png');
  if (rasterDataUrl.length > 11 * 1024 * 1024) throw new Error('object_cutout_output_too_large');
  const layerId = makeId('object-cutout-layer');
  const celId = makeId('object-cutout-cel');
  return {
    schemaVersion: 1, id: makeId('object-cutout-patch'), baseRevision,
    representation: 'native-raster', operation: 'Create artist-selected object cutout',
    addLayers: [{ id: layerId, name: 'Object cutout', visible: true, locked: false, opacity: 1, blendMode: 'normal', type: 'raster', parentId: null, cels: [], exposures: [] }],
    addCels: [{ layerId, cel: { id: celId, layerId, strokes: [], meshes: [], rasterDataUrl }, exposure: { id: makeId('object-cutout-exposure'), frame, sourceCelId: celId, hold: 1 } }],
    warnings: ['Interactive object selection is an approximate mask. Refine positive and negative points, then inspect edges before final use.']
  };
}

/** Point-prompted MagicTouch segmentation runs entirely in the browser. */
export async function createLocalObjectCutoutPatch(
  imageUrl: string, prompts: ObjectPrompt[], documentWidth: number, documentHeight: number, baseRevision: number, frame: number
): Promise<AIProjectPatch> {
  if (!prompts.length || prompts.length > 64 || prompts.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1 || !['positive','negative'].includes(p.mode))) {
    throw new Error('invalid_object_segmentation_prompts');
  }
  const image = await loadImage(imageUrl);
  if (image.naturalWidth * image.naturalHeight > 24_000_000) throw new Error('object_cutout_source_image_too_large');
  const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  const segmenter = await InteractiveSegmenter.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
    outputConfidenceMasks: true,
    outputCategoryMask: false
  });
  try {
    let maskWidth = 0;
    let maskHeight = 0;
    let positiveMask: Float32Array | null = null;
    let negativeMask: Float32Array | null = null;
    for (const prompt of prompts) {
      const result = segmenter.segment(image, { keypoint: { x: prompt.x, y: prompt.y } }) as InteractiveResult;
      const mask = result.confidenceMasks?.[0] || result.categoryMask;
      if (!mask) throw new Error('interactive_object_mask_unavailable');
      try {
        if (!maskWidth) { maskWidth = mask.width; maskHeight = mask.height; }
        if (mask.width !== maskWidth || mask.height !== maskHeight) throw new Error('inconsistent_interactive_mask_dimensions');
        const values = Float32Array.from(mask.getAsFloat32Array());
        const target = prompt.mode === 'positive' ? (positiveMask ||= new Float32Array(values.length)) : (negativeMask ||= new Float32Array(values.length));
        for (let i = 0; i < values.length; i += 1) target[i] = Math.max(target[i], values[i]);
      } finally { mask.close?.(); }
    }
    if (!positiveMask) throw new Error('object_segmentation_positive_prompt_required');
    const combined = negativeMask
      ? Float32Array.from(positiveMask, (value, index) => value * (1 - negativeMask![index]))
      : positiveMask;
    return interactiveMaskToPatch(image, { width: maskWidth, height: maskHeight, getAsFloat32Array: () => combined }, documentWidth, documentHeight, baseRevision, frame);
  } finally { segmenter.close(); }
}
