import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/studioLibrary.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {removeRigBone,duplicateRigBranch,mirrorRigBranch}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const bone=(id,parentId=null)=>({id,name:id,parentId,start:{x:.2,y:.3},end:{x:.4,y:.5},length:.28,angle:0});
const bones=[bone('root'),bone('child','root'),bone('tip','child'),bone('other')];
test('safe deletion detaches, reparents or removes descendants',()=>{
 const detach=removeRigBone(bones,'child','detach');
 assert.equal(detach.find(b=>b.id==='tip').parentId,null);
 const reparent=removeRigBone(bones,'child','reparent');
 assert.equal(reparent.find(b=>b.id==='tip').parentId,'root');
 assert.deepEqual(removeRigBone(bones,'child','descendants').map(b=>b.id),['root','other']);
 assert.equal(bones[2].parentId,'child');
});
test('duplicate and mirror preserve branch links without mutating source',()=>{
 let n=0;const copy=duplicateRigBranch(bones,'child',()=>String(++n));
 assert.equal(copy.length,2);assert.equal(copy[0].parentId,'root');assert.equal(copy[1].parentId,copy[0].id);
 assert.notEqual(copy[0].start,bones[1].start);
 n=0;const mirror=mirrorRigBranch(bones,'child',()=>String(++n));
 assert.equal(mirror[0].parentId,null);assert.equal(mirror[1].parentId,mirror[0].id);
 assert.equal(mirror[0].start.x,.8);
});
