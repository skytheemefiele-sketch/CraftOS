import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/animationDocument.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {bindLayerArtwork,captureMeshBindPose,captureRigPose,triangleAffine,deformPointWithArtworkMesh,artworkBoundsMesh,createBone}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const bones=[createBone('b','Bone',{x:0,y:0},{x:1,y:0})];
const layer={id:'l',locked:false,cels:[{id:'c',layerId:'l',strokes:[],meshes:[]}],exposures:[{id:'e',frame:0,hold:1,sourceCelId:'c'}],imageDataUrl:'data:image/png;base64,AA',imageTransform:{x:.5,y:.5,scale:1,rotation:0}};
const {positions,triangles}=artworkBoundsMesh(layer,0,3,2,1);
test('rigid binding uses one selected bone; missing bone rejected',()=>{
 const bound=bindLayerArtwork(layer,0,'m',bones,positions,triangles,'b');
 const mesh=bound.cels[0].meshes[0];assert.equal(mesh.binding,'rigid');assert.ok(mesh.vertices.every(v=>v.influences.length===1&&v.influences[0].boneId==='b'));
 assert.throws(()=>bindLayerArtwork(layer,0,'m',bones,positions,triangles,'missing'));
});
test('capture reference pose makes current pose an identity deformation',()=>{
 const mesh=bindLayerArtwork(layer,0,'m',bones,positions,triangles,'b').cels[0].meshes[0];
 const poses=new Map([['b',{start:{x:.2,y:.3},end:{x:.2,y:1.3}}]]);
 const captured=captureMeshBindPose(mesh,bones,poses);
 const point={x:.4,y:.4},out=deformPointWithArtworkMesh(point,captured,bones,poses);
 assert.ok(Math.hypot(out.x-point.x,out.y-point.y)<1e-8);
});
test('image bounds account for aspect and rotation',()=>{
 assert.ok(Math.abs(positions[0].x+0.005)<1e-8);assert.ok(Math.abs(positions[0].y-.245)<1e-8);
 const rotated=artworkBoundsMesh({...layer,imageTransform:{...layer.imageTransform,rotation:90}},0,3,2,1);
 assert.ok(rotated.positions[0].x>.24&&rotated.positions[0].y<.01);
});
test('triangle affine maps all three corners',()=>{
 const src=[{x:0,y:0},{x:1,y:0},{x:0,y:1}],dst=[{x:2,y:3},{x:4,y:3},{x:2,y:6}];
 const m=triangleAffine(src,dst);assert.deepEqual(m,{a:2,b:0,c:0,d:3,tx:2,ty:3});
 assert.equal(triangleAffine([src[0],src[0],src[2]],dst),null);
});
test('capture rig pose follows parent rotation',()=>{
 const rig=[{id:'a',parentId:null,start:{x:0,y:0},end:{x:1,y:0},length:1,angle:Math.PI/2},{id:'b',parentId:'a',start:{x:1,y:0},end:{x:2,y:0},length:1,angle:0}];
 const poses=captureRigPose(rig,100,100);assert.ok(Math.abs(poses.get('b').start.y-1)<1e-8);assert.ok(Math.abs(poses.get('b').end.y-2)<1e-8);
});
