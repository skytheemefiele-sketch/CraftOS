import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/playback.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { playbackFrame } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

test('playback holds the final frame and signals completion only after its duration', () => {
  assert.deepEqual(playbackFrame(0, 0, 24, 3), { frame: 0, finished: false });
  assert.deepEqual(playbackFrame(0, 90, 24, 3), { frame: 2, finished: false });
  assert.deepEqual(playbackFrame(0, 125, 24, 3), { frame: 2, finished: true });
  assert.deepEqual(playbackFrame(1, 5000, 24, 3), { frame: 2, finished: true });
});

test('inclusive work area wraps even after a delayed animation tick', () => {
  const loop = { enabled: true, start: 2, end: 4 };
  assert.deepEqual(playbackFrame(2, 200, 10, 10, loop), { frame: 4, finished: false });
  assert.deepEqual(playbackFrame(2, 300, 10, 10, loop), { frame: 2, finished: false });
  assert.deepEqual(playbackFrame(2, 800, 10, 10, loop), { frame: 4, finished: false });
});

test('single-frame documents and bounded loop ranges', () => {
  assert.deepEqual(playbackFrame(0, 1000, 24, 1), { frame: 0, finished: true });
  assert.deepEqual(playbackFrame(0, 1000, 24, 1, { enabled: true, start: 0, end: 5 }), { frame: 0, finished: false });
});
