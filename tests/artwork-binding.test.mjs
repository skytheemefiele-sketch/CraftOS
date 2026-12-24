import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/animationDocument.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {createBone,bindLayerArtwork,captureMeshBindPose,exposureAtFrame,removeArtworkMesh,deformPointWithArtworkMesh,triangleAffine,artworkBoundsMesh}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const layer=(id,type='vector')=>({id,name:id,type,visible:true,locked:false,opacity:1,blendMode:'normal',parentId:null,cels:[],exposures:[]});
const bones=[createBone('a','A',{x:0,y:0},{x:1,y:0}),createBone('b','B',{x:0,y:1},{x:1,y:1})];
const positions=[{x:0,y:0},{x:1,y:0},{x:0,y:1}];
const faces=[[0,1,2]];
const meshOf=l=>l.cels.find(c=>c.id===exposureAtFrame(l,0).sourceCelId).meshes.at(-1);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
const poses=new Map(bones.map(b=>[b.id,{start:{...b.bindStart},end:{...b.bindEnd}}]));
test('bind multiple independent artwork layers without preset data',()=>{
 const layers=['one','two'].map(id=>bindLayerArtwork(layer(id),0,'mesh-'+id,bones,positions,faces));
 assert.equal(meshOf(layers[0]).layerId,'one');assert.equal(meshOf(layers[1]).layerId,'two');
 assert.notEqual(meshOf(layers[0]).id,meshOf(layers[1]).id);
 assert.throws(()=>bindLayerArtwork({...layer('locked'),locked:true},0,'m',bones,positions,faces));
});
test('capture reference pose and unbind without mutating artwork',()=>{
 const bound=bindLayerArtwork(layer('one'),0,'m',bones,positions,faces);
 const m=meshOf(bound), captured=captureMeshBindPose(m,bones,poses);
 assert.deepEqual(captured.bindBones[0].bindStart,bones[0].bindStart);
 assert.notEqual(captured.bindBones[0].bindStart,bones[0].bindStart);
 const removed=removeArtworkMesh(bound,0,'m');
 assert.equal(removed.cels[0].meshes.length,0);assert.equal(bound.cels[0].meshes.length,1);
});
test('rigid binding uses one bone, weighted binding uses generated influences',()=>{
 const rigid=meshOf(bindLayerArtwork(layer('r'),0,'r',bones,positions,faces,'a'));
 assert.equal(rigid.binding,'rigid');assert.ok(rigid.vertices.every(v=>v.influences.length===1&&v.influences[0].boneId==='a'&&v.influences[0].weight===1));
 const weighted=meshOf(bindLayerArtwork(layer('w'),0,'w',bones,positions,faces));
 assert.equal(weighted.binding,'mesh');assert.ok(weighted.vertices.every(v=>v.influences.length>0));
 assert.throws(()=>bindLayerArtwork(layer('r'),0,'r',bones,positions,faces,'missing'));
});
test('raster mesh bounds and affine triangle mapping',()=>{
 const image={...layer('image','raster'),imageDataUrl:'data:image/png;base64,AA==',imageTransform:{x:.5,y:.5,scale:1,rotation:0}};
 const grid=artworkBoundsMesh(image,0,3,2,1);
 assert.equal(grid.positions.length,9);assert.equal(grid.triangles.length,8);
 const m=triangleAffine(positions,[{x:2,y:3},{x:4,y:3},{x:2,y:6}]);
 assert.ok(m);near(m.a,2);near(m.d,3);near(m.tx,2);near(m.ty,3);
 assert.equal(triangleAffine([{x:0,y:0},{x:0,y:0},{x:1,y:1}],positions),null);
});
test('captured bind pose preserves points and rigid translation follows bone',()=>{
 const m=meshOf(bindLayerArtwork(layer('r'),0,'r',bones,positions,faces,'a'));
 const p={x:.2,y:.3},rest=deformPointWithArtworkMesh(p,m,bones,poses);near(rest.x,p.x);near(rest.y,p.y);
 const moved=new Map(poses);moved.set('a',{start:{x:.25,y:.1},end:{x:1.25,y:.1}});
 const q=deformPointWithArtworkMesh(p,m,bones,moved);near(q.x,.45);near(q.y,.4);
});
