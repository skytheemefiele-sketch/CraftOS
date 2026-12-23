import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source=await readFile(new URL('../src/studioLibrary.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {mirrorRigBranch,instantiateLibraryRig}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));

test('mirroring a branch reflects geometry and preserves internal hierarchy',()=>{
  const bones=[
    {id:'parent',name:'Parent',parentId:null,start:{x:.2,y:.3},end:{x:.3,y:.4},angle:.2,length:.14,constraint:{min:-.3,max:.8}},
    {id:'child',name:'Child',parentId:'parent',start:{x:.3,y:.4},end:{x:.4,y:.6},angle:-.1,length:.22},
    {id:'other',name:'Other',parentId:null,start:{x:.6,y:.2},end:{x:.7,y:.2},angle:0,length:.1}
  ];
  let n=0;const mirrored=mirrorRigBranch(bones,'parent',()=>`new-${++n}`);
  assert.equal(mirrored.length,2);
  assert.equal(mirrored[0].parentId,null);
  assert.equal(mirrored[1].parentId,mirrored[0].id);
  assert.equal(mirrored[0].start.x,.8);
  assert.equal(mirrored[0].angle,-.2);
  assert.deepEqual(mirrored[0].constraint,{min:-.8,max:.3});
  assert.equal(bones[0].start.x,.2);
  assert.deepEqual(mirrorRigBranch(bones,'missing',()=>''),[]);
  const copy=instantiateLibraryRig(mirrored,()=>`copy-${++n}`);
  assert.equal(copy[1].parentId,copy[0].id);
});
