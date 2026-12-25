import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/viewport.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {pointerPressure,pointerHitRadius}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('mouse and unsupported pressure fall back predictably',()=>{
 assert.equal(pointerPressure('mouse',0),0.5);
 assert.equal(pointerPressure('',0,1,true),1);
 assert.equal(pointerPressure('pen',0),0.5);
 assert.equal(pointerPressure('pen',NaN),0.5);
 assert.equal(pointerPressure('pen',2),1);
 assert.equal(pointerPressure('pen',0.5,2),0.25);
 assert.equal(pointerPressure('pen',0.5,2,true),0.5);
});
test('touch and stylus hit radii exceed mouse radii',()=>{
 for(const kind of ['joint','shaft','handle']){
  assert.ok(pointerHitRadius('touch',kind)>pointerHitRadius('pen',kind));
  assert.ok(pointerHitRadius('pen',kind)>pointerHitRadius('mouse',kind));
  assert.equal(pointerHitRadius('',kind),pointerHitRadius('mouse',kind));
 }
});
