/**
 * Browser-local RIFE v4.9 frame interpolation.
 *
 * The model and ONNX Runtime are fetched on first use; source frames are never
 * uploaded. The 21.5 MB model is integrity-checked before inference.
 */
const ORT_VERSION = '1.21.0';
const ORT_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
const MODEL_URL = 'https://huggingface.co/edgetools/rife/resolve/main/rife49.onnx';
const MODEL_SHA256 = '76e4cef9ab42fa7dd4e8f6e4aba47462051e3faa969e4bca6479784fbab0ac6f';
const MODEL_MAX_SIDE = 768;
const PAD_MULTIPLE = 32;

type OrtTensor = { data: Float32Array | Float64Array; dims: number[] };
type OrtSession = {
  inputNames: string[];
  outputNames: string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, OrtTensor>>;
};
type OrtRuntime = {
  env: { wasm: { wasmPaths?: string; numThreads?: number } };
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => unknown;
  InferenceSession: { create(model: Uint8Array, options: Record<string, unknown>): Promise<OrtSession> };
};
declare global {
  interface Window { ort?: OrtRuntime }
}

let runtimePromise: Promise<OrtRuntime> | null = null;
let modelBytesPromise: Promise<Uint8Array> | null = null;
let sessionPromise: Promise<{ session: OrtSession; runtime: OrtRuntime; backend: 'webgpu' | 'wasm' }> | null = null;

function loadRuntime(): Promise<OrtRuntime> {
  if (window.ort) return Promise.resolve(window.ort);
  if (runtimePromise) return runtimePromise;
  runtimePromise = new Promise<OrtRuntime>((resolve, reject) => {
    const webGpu = 'gpu' in navigator;
    const src = ORT_CDN + (webGpu ? 'ort.webgpu.min.js' : 'ort.min.js');
    const existing = document.querySelector<HTMLScriptElement>('script[data-craftos-ort]');
    const script = existing ?? document.createElement('script');
    const finish = () => {
      if (window.ort) {
        window.ort.env.wasm.wasmPaths = ORT_CDN;
        window.ort.env.wasm.numThreads = 1;
        resolve(window.ort);
      } else reject(new Error('onnx_runtime_unavailable'));
    };
    if (existing) {
      script.addEventListener('load', finish, { once: true });
      script.addEventListener('error', () => reject(new Error('onnx_runtime_download_failed')), { once: true });
      if (window.ort) finish();
      return;
    }
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.craftosOrt = 'true';
    script.onload = finish;
    script.onerror = () => reject(new Error('onnx_runtime_download_failed'));
    document.head.appendChild(script);
  }).catch(error => {
    runtimePromise = null;
    document.querySelector('script[data-craftos-ort]')?.remove();
    throw error;
  });
  return runtimePromise;
}

async function loadModelBytes(): Promise<Uint8Array> {
  if (!modelBytesPromise) {
    modelBytesPromise = (async () => {
      const response = await fetch(MODEL_URL, { credentials: 'omit', cache: 'force-cache' });
      if (!response.ok) throw new Error('rife_model_download_failed');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength < 1_000_000 || bytes.byteLength > 40_000_000) throw new Error('rife_model_size_invalid');
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const hash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
      if (hash !== MODEL_SHA256) throw new Error('rife_model_integrity_failed');
      return bytes;
    })().catch(error => {
      modelBytesPromise = null;
      throw error;
    });
  }
  return modelBytesPromise;
}

async function loadSession(): Promise<{ session: OrtSession; runtime: OrtRuntime; backend: 'webgpu' | 'wasm' }> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const [runtime, model] = await Promise.all([loadRuntime(), loadModelBytes()]);
      if ('gpu' in navigator) {
        try {
          const session = await runtime.InferenceSession.create(model, { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' });
          return { session, runtime, backend: 'webgpu' as const };
        } catch {
          // WebGPU can be exposed by a browser while the device/driver lacks a
          // required operator. Fall back to the portable single-thread WASM EP.
        }
      }
      const session = await runtime.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      return { session, runtime, backend: 'wasm' as const };
    })().catch(error => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

type PreparedFrame = { tensor: Float32Array; width: number; height: number; contentWidth: number; contentHeight: number };

async function prepareFrame(blob: Blob): Promise<PreparedFrame> {
  const bitmap = await createImageBitmap(blob);
  try {
    if (!bitmap.width || !bitmap.height) throw new Error('invalid_interpolation_frame');
    const scale = Math.min(1, MODEL_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const contentWidth = Math.max(1, Math.round(bitmap.width * scale));
    const contentHeight = Math.max(1, Math.round(bitmap.height * scale));
    const width = Math.ceil(contentWidth / PAD_MULTIPLE) * PAD_MULTIPLE;
    const height = Math.ceil(contentHeight / PAD_MULTIPLE) * PAD_MULTIPLE;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('image_processing_unavailable');
    context.drawImage(bitmap, 0, 0, contentWidth, contentHeight);
    // Replicate edge pixels into the padded area to avoid a black border bias.
    if (width > contentWidth) context.drawImage(canvas, contentWidth - 1, 0, 1, contentHeight, contentWidth, 0, width - contentWidth, contentHeight);
    if (height > contentHeight) context.drawImage(canvas, 0, contentHeight - 1, contentWidth, 1, 0, contentHeight, contentWidth, height - contentHeight);
    if (width > contentWidth && height > contentHeight) context.drawImage(canvas, contentWidth - 1, contentHeight - 1, 1, 1, contentWidth, contentHeight, width - contentWidth, height - contentHeight);
    const rgba = context.getImageData(0, 0, width, height).data;
    const plane = width * height;
    const tensor = new Float32Array(plane * 3);
    for (let i = 0; i < plane; i++) {
      tensor[i] = rgba[i * 4] / 255;
      tensor[plane + i] = rgba[i * 4 + 1] / 255;
      tensor[plane * 2 + i] = rgba[i * 4 + 2] / 255;
    }
    return { tensor, width, height, contentWidth, contentHeight };
  } finally {
    bitmap.close();
  }
}

/** Generate the midpoint between two full-frame images as a PNG Blob. */
export async function interpolateRifeFrames(first: Blob, second: Blob, documentWidth: number, documentHeight: number): Promise<{ blob: Blob; backend: 'webgpu' | 'wasm'; modelWidth: number; modelHeight: number }> {
  if (!(first instanceof Blob) || !(second instanceof Blob) ||
      !Number.isInteger(documentWidth) || !Number.isInteger(documentHeight) ||
      documentWidth < 1 || documentHeight < 1 || documentWidth > 8192 || documentHeight > 8192) {
    throw new Error('invalid_interpolation_input');
  }
  const [a, b] = await Promise.all([prepareFrame(first), prepareFrame(second)]);
  if (a.width !== b.width || a.height !== b.height || a.contentWidth !== b.contentWidth || a.contentHeight !== b.contentHeight) {
    throw new Error('interpolation_frame_dimensions_mismatch');
  }
  const { session, runtime, backend } = await loadSession();
  const makeTensor = (data: Float32Array) => new runtime.Tensor('float32', data, [1, 3, a.height, a.width]);
  const result = await session.run({
    img0: makeTensor(a.tensor),
    img1: makeTensor(b.tensor),
    timestep: new runtime.Tensor('float32', new Float32Array([0.5]), [1])
  });
  const output = result[session.outputNames[0]];
  const expected = a.width * a.height * 3;
  if (!output || output.data.length !== expected) throw new Error('rife_model_output_invalid');
  const rgba = new Uint8ClampedArray(a.width * a.height * 4);
  const plane = a.width * a.height;
  for (let i = 0; i < plane; i++) {
    rgba[i * 4] = Math.max(0, Math.min(255, Math.round(output.data[i] * 255)));
    rgba[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(output.data[plane + i] * 255)));
    rgba[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(output.data[plane * 2 + i] * 255)));
    rgba[i * 4 + 3] = 255;
  }
  const modelCanvas = document.createElement('canvas');
  modelCanvas.width = a.width;
  modelCanvas.height = a.height;
  const modelContext = modelCanvas.getContext('2d');
  if (!modelContext) throw new Error('image_processing_unavailable');
  modelContext.putImageData(new ImageData(rgba, a.width, a.height), 0, 0);
  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = documentWidth;
  outputCanvas.height = documentHeight;
  const outputContext = outputCanvas.getContext('2d');
  if (!outputContext) throw new Error('image_processing_unavailable');
  outputContext.imageSmoothingEnabled = true;
  outputContext.imageSmoothingQuality = 'high';
  outputContext.drawImage(modelCanvas, 0, 0, a.contentWidth, a.contentHeight, 0, 0, documentWidth, documentHeight);
  const blob = await new Promise<Blob>((resolve, reject) => outputCanvas.toBlob(value => value ? resolve(value) : reject(new Error('interpolation_export_failed')), 'image/png'));
  return { blob, backend, modelWidth: a.contentWidth, modelHeight: a.contentHeight };
}
