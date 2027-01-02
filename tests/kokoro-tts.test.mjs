import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/ai/kokoroTTS.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const kokoro = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('Kokoro WAV encoder writes a valid mono PCM16 RIFF header', async () => {
  const blob = kokoro.encodePcm16Wav(new Float32Array([0, 0.5, -0.5, 1]), 24000);
  assert.equal(blob.type, 'audio/wav');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), 'RIFF');
  assert.equal(new TextDecoder().decode(bytes.slice(8, 12)), 'WAVE');
  assert.equal(view.getUint32(24, true), 24000);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 8);
  assert.equal(bytes.length, 52);
});

test('Kokoro WAV encoder rejects invalid samples and sample rates', () => {
  assert.throws(() => kokoro.encodePcm16Wav(new Float32Array(), 24000), /invalid_kokoro_audio/);
  assert.throws(() => kokoro.encodePcm16Wav(new Float32Array([0]), 0), /invalid_kokoro_audio/);
});

test('Kokoro generation validates dialogue and voice before downloading a model', async () => {
  await assert.rejects(kokoro.generateKokoroSpeech('', 'af_heart'), /kokoro_text_too_short/);
  await assert.rejects(kokoro.generateKokoroSpeech('x'.repeat(1201), 'af_heart'), /kokoro_text_too_long/);
  await assert.rejects(kokoro.generateKokoroSpeech('A sufficiently long dialogue line.', 'not-a-voice'), /kokoro_voice_not_supported/);
});

test('Kokoro exposes clearly labelled English voice presets', () => {
  assert.ok(kokoro.KOKORO_VOICES.some(voice => voice.id === 'af_heart' && voice.label.includes('American female')));
  assert.ok(kokoro.KOKORO_VOICES.some(voice => voice.id === 'bf_emma' && voice.label.includes('British female')));
});


test('Kokoro sentence chunks are joined with pauses and timeline markers', () => {
  const result = kokoro.combineKokoroAudioChunks([
    {text:'First sentence.',phonemes:'fɜːst',audio:{audio:new Float32Array([0.1,0.2]),sampling_rate:24000}},
    {text:'Second sentence.',phonemes:'sɛkənd',audio:{audio:new Float32Array([0.3,0.4]),sampling_rate:24000}}
  ]);
  assert.equal(result.sampleRate, 24000);
  assert.equal(result.samples.length, 2 + Math.round(24000 * 0.12) + 2);
  assert.equal(result.samples[2], 0, 'sentence pause should be silent');
  assert.equal(result.markers.length, 2);
  assert.equal(result.markers[0].label, 'First sentence.');
  assert.ok(result.markers[1].timeSeconds > 0.12);
});


test('Kokoro sentence markers export valid SRT cue boundaries', () => {
  const srt = kokoro.sentenceMarkersToSrt([
    {timeSeconds:0,label:'Hello there.'},
    {timeSeconds:1.25,label:'Welcome to CraftOS.'}
  ], 2.5);
  assert.ok(srt.includes('1\\n00:00:00,000 --> 00:00:01,250\\nHello there.'));
  assert.ok(srt.includes('2\\n00:00:01,250 --> 00:00:02,500\\nWelcome to CraftOS.'));
});
