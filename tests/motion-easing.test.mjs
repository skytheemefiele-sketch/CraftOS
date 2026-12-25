import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/rig.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
const {applyMotionEasing} = await import('data:text/javascript;base64,'+Buffer.from(compiled.outputText).toString('base64'));

test('hold keeps the previous value until the next key', () => {
  assert.equal(applyMotionEasing(0,'hold'),0);
  assert.equal(applyMotionEasing(0.999,'hold'),0);
  assert.equal(applyMotionEasing(1,'hold'),1);
});
test('easing is bounded and preserves endpoints', () => {
  for(const easing of ['linear','ease-in','ease-out','ease-in-out','hold']){
    assert.equal(applyMotionEasing(-1,easing),0);
    assert.equal(applyMotionEasing(2,easing),1);
  }
  assert.equal(applyMotionEasing(0.5,'linear'),0.5);
  assert.equal(applyMotionEasing(0.5,'ease-in'),0.25);
  assert.equal(applyMotionEasing(0.5,'ease-out'),0.75);
});
