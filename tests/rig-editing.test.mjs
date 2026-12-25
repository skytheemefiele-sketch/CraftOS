import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/studioLibrary.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {removeRigBone,duplicateRigBranch,mirrorRigBranch,moveRigJoint,translateRigBranches,transformRigBranches}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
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

test('joint movement preserves attached branches and changes bone length',()=>{
 const input=[bone('root'),bone('end','root'),{...bone('start','root'),parentJoint:'start'}];
 const moved=moveRigJoint(input,'root','end',{x:.6,y:.7});
 assert.deepEqual(moved[0].end,{x:.6,y:.7});
 assert.ok(Math.abs(moved[1].start.x-.6)<1e-8 && Math.abs(moved[1].start.y-.7)<1e-8);
 assert.deepEqual(moved[2].start,input[2].start);
 assert.equal(input[0].end.x,.4);
 const base=moveRigJoint(input,'root','start',{x:.1,y:.2});
 assert.deepEqual(base[0].end,input[0].end);
 assert.ok(Math.abs(base[2].start.x-.1)<1e-8 && Math.abs(base[2].start.y-.2)<1e-8);
});

test('translation moves a selected branch only once and respects locked bones',()=>{
 const input=[bone('root'),bone('child','root'),bone('other'),{...bone('locked','root'),locked:true}];
 const moved=translateRigBranches(input,['root','child'],{x:.1,y:.2});
 assert.ok(Math.abs(moved[0].start.x-.3)<1e-8);
 assert.ok(Math.abs(moved[1].start.x-.3)<1e-8);
 assert.deepEqual(moved[2],input[2]);assert.deepEqual(moved[3],input[3]);
});

test('joint movement propagates through descendants without moving unrelated branches',()=>{
 const input=[bone('root'),{...bone('child','root'),start:{x:.4,y:.5},end:{x:.6,y:.7}},{...bone('grandchild','child'),start:{x:.6,y:.7},end:{x:.8,y:.9}},{...bone('base','root'),parentJoint:'start'},bone('other')];
 const moved=moveRigJoint(input,'root','end',{x:.6,y:.7});
 for(const i of [1,2]){
  assert.ok(Math.abs(moved[i].start.x-input[i].start.x-.2)<1e-8);
  assert.ok(Math.abs(moved[i].end.y-input[i].end.y-.2)<1e-8);
 }
 assert.deepEqual(moved[3],input[3]);assert.deepEqual(moved[4],input[4]);
});

test('rotate and scale selected branches around a shared pivot without double transforms',()=>{
 const input=[{...bone('root'),start:{x:0,y:0},end:{x:1,y:0},length:1},
 {...bone('child','root'),start:{x:1,y:0},end:{x:2,y:0},length:1},bone('other')];
 const out=transformRigBranches(input,['root','child'],{x:0,y:0},Math.PI/2,2);
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
 near(out[0].end.x,0);near(out[0].end.y,2);
 near(out[1].start.x,0);near(out[1].start.y,2);near(out[1].end.y,4);
 near(out[1].length,2);assert.deepEqual(out[2],input[2]);
 assert.deepEqual(input[0].end,{x:1,y:0});
});

test('independent facial and finger chains retain hierarchy under branch edits',()=>{
 const make=(id,parentId,x,y,ex,ey)=>({...bone(id,parentId),start:{x,y},end:{x:ex,y:ey},length:Math.hypot(ex-x,ey-y)});
 const input=[
  make('hand',null,.1,.2,.2,.2),
  make('index','hand',.2,.2,.25,.2),
  make('index-tip','index',.25,.2,.3,.2),
  make('thumb','hand',.2,.2,.23,.25),
  make('face',null,.6,.2,.7,.2),
  make('brow','face',.7,.2,.75,.2),
  make('helper','brow',.75,.2,.8,.2)
 ];
 const moved=translateRigBranches(input,['hand'],{x:.1,y:.1});
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
 for(let i=0;i<4;i++){near(moved[i].start.x,input[i].start.x+.1);near(moved[i].end.y,input[i].end.y+.1);assert.equal(moved[i].parentId,input[i].parentId);}
 for(let i=4;i<7;i++)assert.deepEqual(moved[i],input[i]);
 const face=moveRigJoint(moved,'face','end',{x:.8,y:.3});
 near(face[6].end.x,.9);near(face[6].end.y,.3);
 assert.deepEqual(face[2],moved[2]);
});

const {restoreRigBindBones}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('bind pose restores geometry, hierarchy and pivot without overwriting appearance',()=>{
 const original={id:'a',name:'A',parentId:null,length:.3,angle:.2,start:{x:.1,y:.2},end:{x:.4,y:.2},pivot:{x:.01,y:.02}};
 const changed={...original,name:'Renamed',length:.6,angle:1,start:{x:.4,y:.5},end:{x:.9,y:.8},parentId:'b',locked:true};
 const restored=restoreRigBindBones([changed], [original], {a:.2})[0];
 assert.deepEqual(restored.start,original.start);assert.deepEqual(restored.end,original.end);assert.deepEqual(restored.pivot,original.pivot);
 assert.equal(restored.length,.3);assert.equal(restored.angle,.2);assert.equal(restored.parentId,null);
 assert.equal(restored.name,'Renamed');assert.equal(restored.locked,true);
 assert.notEqual(restored.start,original.start);
 assert.equal(restoreRigBindBones([changed],undefined,{a:.4})[0].angle,.4);
 assert.equal(restoreRigBindBones([changed],[],{})[0],changed);
});
