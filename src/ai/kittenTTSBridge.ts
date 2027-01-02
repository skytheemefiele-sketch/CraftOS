export type KittenVoiceEntry = { key: string; name: string; description: string; language: string };
export type KittenVoiceCatalog = { model: string; sample_rate: number; languages: string[]; voices: KittenVoiceEntry[]; voice_count: number };

const LOCAL_BRIDGE = 'http://127.0.0.1:8765';
const MAX_DIALOGUE_CHARACTERS = 1200;

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try { return await response.json() as Record<string, unknown>; }
  catch { throw new Error('kitten_bridge_invalid_response'); }
}

export async function loadKittenVoiceCatalog(): Promise<KittenVoiceCatalog> {
  let response: Response;
  try {
    response = await fetch(LOCAL_BRIDGE + '/voices', {
      method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
  } catch (error) {
    throw new Error('kitten_bridge_unavailable', { cause: error });
  }
  if (!response.ok) {
    const data = await readJson(response);
    throw new Error(String(data.detail || 'kitten_voice_catalog_failed'));
  }
  const data = await readJson(response);
  if (!Array.isArray(data.voices) || !Array.isArray(data.languages) || typeof data.voice_count !== 'number') {
    throw new Error('kitten_bridge_invalid_response');
  }
  return data as unknown as KittenVoiceCatalog;
}

export async function generateKittenSpeech(
  text: string, voice: string, language: string, speed: number
): Promise<{ blob: Blob; durationSeconds: number; sampleRate: number; markers: Array<{ timeSeconds: number; label: string }> }> {
  if (text.trim().length < 10) throw new Error('kokoro_text_too_short');
  if (text.length > MAX_DIALOGUE_CHARACTERS) throw new Error('kokoro_text_too_long');
  let response: Response;
  try {
    response = await fetch(LOCAL_BRIDGE + '/synthesize', {
      method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text, voice, language, speed })
    });
  } catch (error) {
    throw new Error('kitten_bridge_unavailable', { cause: error });
  }
  const data = await readJson(response);
  if (!response.ok) {
    const detail = String(data.detail || 'kitten_synthesis_failed');
    if (detail.startsWith('model_load_failed')) throw new Error('kitten_model_load_failed');
    if (detail.startsWith('synthesis_failed')) throw new Error('kitten_synthesis_failed');
    throw new Error(detail);
  }
  if (typeof data.audio_base64 !== 'string' || data.sample_rate !== 24000 ||
      typeof data.duration_seconds !== 'number' || !Array.isArray(data.markers)) {
    throw new Error('kitten_bridge_invalid_response');
  }
  let raw: string;
  try { raw = atob(data.audio_base64); }
  catch { throw new Error('kitten_bridge_invalid_response'); }
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index++) bytes[index] = raw.charCodeAt(index);
  const blob = new Blob([bytes], { type: 'audio/wav' });
  if (blob.size < 44 || blob.size > 20 * 1024 * 1024) throw new Error('kitten_bridge_invalid_response');
  const markers = data.markers.map((marker: unknown) => {
    const item = marker as { time_seconds?: unknown; label?: unknown };
    if (typeof item.time_seconds !== 'number' || typeof item.label !== 'string') throw new Error('kitten_bridge_invalid_response');
    return { timeSeconds: item.time_seconds, label: item.label };
  });
  return { blob, durationSeconds: data.duration_seconds, sampleRate: 24000, markers };
}


export async function downloadKittenVoicePack(language: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${LOCAL_BRIDGE}/voice-packs/${encodeURIComponent(language)}`, {
      method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store'
    });
  } catch (error) {
    throw new Error('kitten_bridge_unavailable', { cause: error });
  }
  if (!response.ok) {
    const data = await readJson(response);
    throw new Error(String(data.detail || 'kitten_voice_pack_download_failed'));
  }
  const blob = await response.blob();
  if (!blob.size || blob.size > 50 * 1024 * 1024) throw new Error('kitten_bridge_invalid_response');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `kitten-tts-2-mini-voices-${language}.npz`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
