import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import type { AIProjectPatch } from './contracts';

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite';
type SegmentMask = { width: number; height: number; getAsUint8Array(): Uint8Array; close?: () => void };

function makeId(prefix: string): string {
  return prefix + '-' + crypto.randomUUID();
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('cutout_reference_image_load_failed'));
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

export function segmentationMaskToPatch(
  image: HTMLImageElement,
  mask: SegmentMask,
  width: number,
  height: number,
  baseRevision: number,
  frame: number,
  threshold = 96
): AIProjectPatch {
  if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1 ||
      width * height > 4_500_000 || !Number.isInteger(baseRevision) || baseRevision < 1 ||
      !Number.isInteger(frame) || frame < 0 || !Number.isInteger(threshold) || threshold < 1 || threshold > 254 ||
      !mask.width || !mask.height) throw new Error('invalid_cutout_document_dimensions');

  const rect = fitRect(image.naturalWidth, image.naturalHeight, width, height);
  const maskBytes = mask.getAsUint8Array();
  if (maskBytes.length !== mask.width * mask.height) throw new Error('invalid_segmentation_mask');
  const maskSource = document.createElement('canvas');
  maskSource.width = mask.width;
  maskSource.height = mask.height;
  const maskContext = maskSource.getContext('2d');
  if (!maskContext) throw new Error('cutout_canvas_unavailable');
  const maskPixels = maskContext.createImageData(mask.width, mask.height);
  for (let index = 0; index < maskBytes.length; index += 1) {
    const offset = index * 4;
    const alpha = maskBytes[index] >= threshold ? 255 : 0;
    maskPixels.data[offset] = 255;
    maskPixels.data[offset + 1] = 255;
    maskPixels.data[offset + 2] = 255;
    maskPixels.data[offset + 3] = alpha;
  }
  maskContext.putImageData(maskPixels, 0, 0);

  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const context = output.getContext('2d');
  if (!context) throw new Error('cutout_canvas_unavailable');
  context.drawImage(image, rect.x, rect.y, rect.width, rect.height);
  context.globalCompositeOperation = 'destination-in';
  context.filter = 'blur(0.7px)';
  context.drawImage(maskSource, rect.x, rect.y, rect.width, rect.height);
  context.filter = 'none';
  context.globalCompositeOperation = 'source-over';

  const rasterDataUrl = output.toDataURL('image/png');
  if (rasterDataUrl.length > 11 * 1024 * 1024) throw new Error('cutout_output_too_large');
  const layerId = makeId('person-cutout-layer');
  const celId = makeId('person-cutout-cel');
  return {
    schemaVersion: 1,
    id: makeId('person-cutout-patch'),
    baseRevision,
    representation: 'native-raster',
    operation: 'Create editable foreground person cutout',
    addLayers: [{
      id: layerId,
      name: 'Person cutout',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      type: 'raster',
      parentId: null,
      cels: [],
      exposures: []
    }],
    addCels: [{
      layerId,
      cel: { id: celId, layerId, strokes: [], meshes: [], rasterDataUrl },
      exposure: { id: makeId('person-cutout-exposure'), frame, sourceCelId: celId, hold: 1 }
    }],
    warnings: ['Automatic person segmentation is approximate; inspect hair, fingers and edges. The source image remains unchanged.']
  };
}

/** Runs the Apache-2.0 MediaPipe selfie segmenter in the browser; no image is uploaded. */
export async function createLocalPersonCutoutPatch(
  imageUrl: string,
  width: number,
  height: number,
  baseRevision: number,
  frame: number
): Promise<AIProjectPatch> {
  const image = await loadImage(imageUrl);
  if (image.naturalWidth * image.naturalHeight > 24_000_000) throw new Error('cutout_source_image_too_large');
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
  );
  const segmenter = await ImageSegmenter.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
    runningMode: 'IMAGE',
    outputCategoryMask: true,
    outputConfidenceMasks: false
  });
  try {
    const result = segmenter.segment(image);
    const mask = result.categoryMask as SegmentMask | null;
    if (!mask) throw new Error('person_segmentation_mask_unavailable');
    try {
      // Selfie Segmenter category 1 is foreground person; 0 is background.
      const binaryMask = {
        width: mask.width,
        height: mask.height,
        getAsUint8Array: () => Uint8Array.from(mask.getAsUint8Array(), value => value === 1 ? 255 : 0)
      };
      return segmentationMaskToPatch(image, binaryMask, width, height, baseRevision, frame, 128);
    } finally {
      mask.close?.();
    }
  } finally {
    segmenter.close();
  }
}
