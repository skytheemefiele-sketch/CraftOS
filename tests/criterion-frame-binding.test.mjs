import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
async function load(path){
 const source=await readFile(new URL(path,import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 return import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
}
const m=await load('../src/animationDocument.ts');
const rig=await load('../src/rig.ts');
test('P2-06: binding generates normalized editable initial weights',()=>{
 const d=m.createAnimationDocument();
 const bones=[m.createBone('a','A',{x:0,y:0},{x:10,y:0}),m.createBone('b','B',{x:0,y:10},{x:10,y:10})];
 const layer=m.createBoundArtworkMesh(d.layers[0],0,'mesh',[{x:0,y:1},{x:10,y:1},{x:0,y:9}],[[0,1,2]],bones);
 const mesh=layer.cels[0].meshes[0];
 assert.equal(mesh.vertices[0].influences[0].boneId,'a');
 assert.equal(mesh.vertices[2].influences[0].boneId,'b');
 for(const v of mesh.vertices)assert.ok(Math.abs(v.influences.reduce((s,i)=>s+i.weight,0)-1)<1e-8);
 const edited=m.paintArtworkMeshVertex(layer,0,'mesh',0,'b',0.5,bones);
 assert.notDeepEqual(edited.cels[0].meshes[0].vertices[0].influences,mesh.vertices[0].influences);
 assert.throws(()=>m.createBoundArtworkMesh(d.layers[0],0,'mesh',[],[],[]));
});
test('P3-02: cels have bounded independent exposure and survive serialization',()=>{
 const d=m.createAnimationDocument(); const layer=m.createBlankCel(d.layers[0],12,6);
 assert.equal(layer.cels.length,2);
 assert.equal(m.exposureAtFrame(layer,11).sourceCelId,layer.cels[0].id);
 assert.equal(m.exposureAtFrame(layer,12).sourceCelId,layer.cels[1].id);
 assert.equal(m.exposureAtFrame(layer,17).sourceCelId,layer.cels[1].id);
 assert.equal(m.exposureAtFrame(layer,18),null);
 const restored=JSON.parse(JSON.stringify({...d,layers:[layer]}));
 assert.deepEqual(m.validateAnimationDocument(restored),[]);
 assert.deepEqual(m.exposureAtFrame(restored.layers[0],12),m.exposureAtFrame(layer,12));
});
test('P3-04 and P3-12: frame evaluation combines independent cel and pose channels deterministically',()=>{
 let d=m.createAnimationDocument('Frame test');
 const bone=m.createBone('arm','Arm',{x:0,y:0},{x:10,y:0});
 d={...d,bones:[bone]};
 const layer=m.createBlankCel(d.layers[0],12,60);
 layer.cels[0].strokes.push({id:'s1',points:[{x:1,y:1}],color:'#ff0000',width:2,tool:'brush'});
 layer.cels[1].strokes.push({id:'s2',points:[{x:2,y:2}],color:'#00ff00',width:2,tool:'brush'});
 d={...d,layers:[layer]};
 d=m.setBonePoseAtFrame(d,'arm',0,0);d=m.setBonePoseAtFrame(d,'arm',24,1);
 const template=rig.createSceneChunk(rig.createBlankRig(),[],[],undefined,false);
 const at=f=>m.animationDocumentFrameToScene(d,template,f);
 const a=at(6),b=at(18);
 assert.equal(a.drawings[0].color,'#ff0000');assert.equal(b.drawings[0].color,'#00ff00');
 assert.ok(Math.abs(a.rig.bones.find(x=>x.id==='arm').angle-0.25)<1e-8);
 assert.ok(Math.abs(b.rig.bones.find(x=>x.id==='arm').angle-0.75)<1e-8);
 const expected=JSON.stringify(at(18));at(0);at(71);at(6);
 assert.equal(JSON.stringify(at(18)),expected);
 assert.equal(d.poseKeyframes.length,2);assert.equal(d.layers[0].cels.length,2);
});
