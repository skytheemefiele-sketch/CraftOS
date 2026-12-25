import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/animationDocument.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {artworkBoundsMesh,meshTopologyErrors,normalizeInfluences,normalizeWithLocks,smoothMeshVertex,removeArtworkMesh,createBoundArtworkMesh}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const bones=[{id:'a',bindStart:{x:0,y:0},bindEnd:{x:1,y:0}},{id:'b',bindStart:{x:0,y:1},bindEnd:{x:1,y:1}}];
const layer={id:'l',locked:false,cels:[{id:'c',layerId:'l',strokes:[{points:[{x:.2,y:.3},{x:.4,y:.6}],width:2}],meshes:[]}],exposures:[{id:'e',frame:0,hold:1,sourceCelId:'c'}]};
test('artwork bounds and resolution generate valid mesh',()=>{
 const {positions,triangles}=artworkBoundsMesh(layer,0,4);
 assert.equal(positions.length,16);assert.equal(triangles.length,18);
 assert.ok(positions[0].x<.2&&positions.at(-1).y>.6);
 assert.deepEqual(meshTopologyErrors(positions,triangles),[]);
 assert.throws(()=>artworkBoundsMesh({...layer,cels:[{...layer.cels[0],strokes:[]}]},0));
});
test('invalid and duplicate faces are rejected',()=>{
 const p=[{x:0,y:0},{x:1,y:0},{x:0,y:1}];
 assert.ok(meshTopologyErrors(p,[[0,1,2],[2,1,0]]).length);
 assert.ok(meshTopologyErrors(p,[[0,0,2]]).length);
 assert.ok(meshTopologyErrors(p,[[0,1,9]]).length);
 assert.throws(()=>createBoundArtworkMesh(layer,0,'m',p,[[0,1,9]],bones));
});
test('binding and unbinding preserve original strokes and locked layers',()=>{
 const {positions,triangles}=artworkBoundsMesh(layer,0,3);
 const bound=createBoundArtworkMesh(layer,0,'m',positions,triangles,bones);
 assert.equal(bound.cels[0].meshes[0].vertices.length,9);
 assert.deepEqual(removeArtworkMesh(bound,0,'m').cels[0].strokes,layer.cels[0].strokes);
 assert.equal(removeArtworkMesh(bound,0,'m').cels[0].meshes.length,0);
 assert.throws(()=>removeArtworkMesh({...bound,locked:true},0,'m'));
});
test('normalization combines duplicate influences and preserves locked weights',()=>{
 assert.deepEqual(normalizeInfluences([{boneId:'a',weight:.2},{boneId:'a',weight:.3},{boneId:'b',weight:.5}],bones),[{boneId:'a',weight:.5},{boneId:'b',weight:.5}]);
 const v={position:{x:0,y:0},influences:[{boneId:'a',weight:.3},{boneId:'b',weight:.7}],lockedInfluences:['a']};
 const out=normalizeWithLocks([{boneId:'a',weight:.9},{boneId:'b',weight:.1}],v,bones);
 assert.equal(out[0].weight,.3);assert.ok(Math.abs(out[1].weight-.7)<1e-9);
});
test('smoothing averages adjacent vertex influences without mutating input',()=>{
 const mesh={id:'m',layerId:'l',vertices:[{position:{x:0,y:0},influences:[{boneId:'a',weight:1}]},{position:{x:1,y:0},influences:[{boneId:'b',weight:1}]},{position:{x:0,y:1},influences:[{boneId:'b',weight:1}]}],triangles:[[0,1,2]]};
 const out=smoothMeshVertex(mesh,0,bones);
 assert.ok(Math.abs(out.vertices[0].influences.find(i=>i.boneId==='b').weight-2/3)<1e-9);
 assert.equal(mesh.vertices[0].influences.length,1);
});
