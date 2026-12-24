import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/rig.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {applyMotionEasing}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('custom Bezier easing honors endpoints, handles and linear fallback',()=>{
 const curve=[0.25,0.1,0.25,1];
 assert.ok(Math.abs(applyMotionEasing(0,'custom',curve))<1e-5);
 assert.ok(Math.abs(applyMotionEasing(1,'custom',curve)-1)<1e-5);
 assert.ok(applyMotionEasing(.5,'custom',curve)>.7);
 assert.ok(Math.abs(applyMotionEasing(.5,'custom',[0,0,1,1])-.5)<1e-5);
 assert.equal(applyMotionEasing(.5,'hold'),0);
 assert.equal(applyMotionEasing(.5,'custom'),.5);
});
