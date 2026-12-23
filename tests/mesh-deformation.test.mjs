import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/animationDocument.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {deformPointWithArtworkMesh}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const bone={id:'b',name:'B',parentId:null,bindStart:{x:0,y:0},bindEnd:{x:1,y:0},angle:0,pivot:{x:0,y:0},visible:true,locked:false,length:1};
const mesh={id:'m',layerId:'l',vertices:[{x:0,y:0},{x:1,y:0},{x:0,y:1}].map(position=>({position,influences:[{boneId:'b',weight:1}]})),triangles:[[0,1,2]]};
const near=(a,b)=>{assert.ok(Math.abs(a.x-b.x)<1e-8);assert.ok(Math.abs(a.y-b.y)<1e-8);};
test('bind pose preserves interior and exterior artwork points',()=>{
  const poses=new Map([['b',{start:{x:0,y:0},end:{x:1,y:0}}]]);
  for(const point of [{x:.2,y:.3},{x:2,y:2}])near(deformPointWithArtworkMesh(point,mesh,[bone],poses),point);
});
test('translated mesh moves interior artwork by the same displacement',()=>{
  const poses=new Map([['b',{start:{x:.2,y:.4},end:{x:1.2,y:.4}}]]);
  near(deformPointWithArtworkMesh({x:.2,y:.3},mesh,[bone],poses),{x:.4,y:.7});
});
