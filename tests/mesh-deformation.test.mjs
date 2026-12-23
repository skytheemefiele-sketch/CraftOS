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

test('custom bone constraints survive scene/document round trips',()=>{
  const scene={id:'test',name:'Test',width:100,height:100,fps:24,durationFrames:12,layers:[],drawings:[],keyframes:[],rig:{root:{x:0,y:0},target:{x:1,y:0},bones:[{id:'b',name:'B',parentId:null,start:{x:0,y:0},end:{x:1,y:0},angle:0,length:1,constraint:{min:-.4,max:.6}}]}};
  return import('data:text/javascript;base64,'+Buffer.from(js).toString('base64')).then(model=>{
    const doc=model.sceneToAnimationDocument(scene);
    assert.deepEqual(doc.bones[0].constraint,{min:-.4,max:.6});
    assert.deepEqual(model.animationDocumentFrameToScene(doc,scene,0).rig.bones[0].constraint,{min:-.4,max:.6});
    doc.bones[0].constraint={min:1,max:-1};
    assert.ok(model.validateAnimationDocument(doc).some(error=>error.includes('constraint')));
  });
});

test('document pose sampling interpolates channels and respects hold and limits',async()=>{
  const model=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
  const scene={id:'test',name:'Test',width:100,height:100,fps:24,durationFrames:12,layers:[],drawings:[],keyframes:[],rig:{root:{x:0,y:0},target:{x:1,y:0},bones:[{id:'b',name:'B',parentId:null,start:{x:0,y:0},end:{x:1,y:0},angle:0,length:1,constraint:{min:-.5,max:.5}}]}};
  const doc=model.sceneToAnimationDocument(scene);
  doc.poseKeyframes=[{id:'a',frame:0,poses:[{boneId:'b',angle:0}],easing:'linear'},{id:'z',frame:10,poses:[{boneId:'b',angle:1}],easing:'linear'}];
  assert.equal(model.animationDocumentFrameToScene(doc,scene,5).rig.bones[0].angle,.5);
  doc.poseKeyframes[0].channelEasing={b:'hold'};
  assert.equal(model.animationDocumentFrameToScene(doc,scene,5).rig.bones[0].angle,0);
  assert.equal(model.animationDocumentFrameToScene(doc,scene,10).rig.bones[0].angle,.5);
});
