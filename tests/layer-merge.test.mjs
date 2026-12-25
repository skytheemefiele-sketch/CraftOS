import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/animationDocument.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
const {createAnimationDocument,mergeVectorLayerDown,exposureAtFrame}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputText).toString('base64'));
function fixture(){
 const doc=createAnimationDocument();
 const lower=doc.layers[0], upper={...lower,id:'upper',name:'Upper',cels:[{id:'upper-cel',layerId:'upper',strokes:[{id:'u',points:[{x:1,y:1}],color:'#fff',width:2,tool:'brush'}],meshes:[]}],exposures:[{id:'ue',frame:4,hold:3,sourceCelId:'upper-cel'}]};
 lower.cels[0].strokes=[{id:'l',points:[{x:0,y:0}],color:'#000',width:2,tool:'brush'}];
 return {...doc,durationFrames:10,layers:[{...lower,exposures:[{id:'le',frame:0,hold:6,sourceCelId:lower.cels[0].id}]},upper]};
}
test('merge preserves frame-specific content and stack order',()=>{
 const doc=fixture(), result=mergeVectorLayerDown(doc,'upper'), layer=result.layers[0];
 const colors=frame=>{const e=exposureAtFrame(layer,frame);return e?layer.cels.find(c=>c.id===e.sourceCelId).strokes.map(s=>s.color):[]};
 assert.deepEqual(colors(0),['#000']);assert.deepEqual(colors(4),['#000','#fff']);
 assert.deepEqual(colors(6),['#fff']);assert.deepEqual(colors(7),[]);
 assert.equal(result.layers.length,1);assert.equal(doc.layers.length,2);
});
test('merge rejects unsupported or locked layers without changing source',()=>{
 const doc=fixture();doc.layers[1].locked=true;
 assert.throws(()=>mergeVectorLayerDown(doc,'upper'),/unlocked/);
 doc.layers[1].locked=false;doc.layers[1].blendMode='multiply';
 assert.throws(()=>mergeVectorLayerDown(doc,'upper'),/normal/);
 assert.equal(doc.layers.length,2);
});
