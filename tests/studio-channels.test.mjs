import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../src/studioChannels.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {sampleMesh,sampleLayer,sampleEffect,putStudioKey,identityLayerTransform}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const mesh=(x)=>Array.from({length:9},()=>({x,y:0}));
const layer={id:'ink',name:'Ink',visible:true,opacity:1};
test('mesh interpolates and holds endpoints',()=>{
 const keys=[{frame:0,mesh:mesh(0)},{frame:10,mesh:mesh(1)}];
 assert.equal(sampleMesh(keys,5,mesh(2))[0].x,.5);
 assert.equal(sampleMesh(keys,20,mesh(2))[0].x,1);
 assert.equal(sampleMesh([],5,mesh(2))[0].x,2);
});
test('layer channels interpolate independently and retain mask',()=>{
 const a=identityLayerTransform(),b={...a,x:1,rotation:90,scale:2};
 const keys=[{frame:0,layers:{ink:{transform:a,opacity:1}}},{frame:10,layers:{ink:{transform:b,opacity:0}}}];
 const result=sampleLayer(keys,5,{...layer,maskShape:'ellipse'});
 assert.equal(result.opacity,.5);assert.equal(result.layerTransform.x,.75);
 assert.equal(result.layerTransform.rotation,45);assert.equal(result.maskShape,'ellipse');
 assert.deepEqual(sampleLayer(keys,5,{...layer,id:'other'}),{...layer,id:'other'});
});
test('effects interpolate strength and switch mode at key',()=>{
 const keys=[{frame:0,effect:{mode:'glow',amount:0}},{frame:10,effect:{mode:'mono',amount:1}}];
 assert.deepEqual(sampleEffect(keys,5,'none',1),{mode:'glow',amount:.5});
 assert.deepEqual(sampleEffect(keys,10,'none',1),{mode:'mono',amount:1});
});
test('adding a key preserves other channels and layers',()=>{
 let keys=putStudioKey([],4,{layers:{ink:{transform:identityLayerTransform(),opacity:1}}});
 keys=putStudioKey(keys,4,{layers:{other:{transform:identityLayerTransform(),opacity:.5}},effect:{mode:'glow',amount:1}});
 assert.ok(keys[0].layers.ink);assert.ok(keys[0].layers.other);assert.equal(keys[0].effect.mode,'glow');
});
