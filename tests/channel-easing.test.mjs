import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/animationDocument.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const model=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const rig={version:1,id:'rig',name:'Rig',root:{x:0.5,y:0.5},target:{x:0.6,y:0.3},bones:[]};
const scene={version:1,id:'test',name:'Test',fps:24,durationFrames:72,rig,updatedAt:0,drawings:[],layers:[],keyframes:[{frame:0,root:rig.root,target:rig.target,easing:'linear',channelEasing:{root:'ease-in',target:'ease-out'}}]};
test('channel easing survives v2 conversion and restore',()=>{
 const doc=model.sceneToAnimationDocument(scene);
 assert.deepEqual(doc.poseKeyframes[0].channelEasing,scene.keyframes[0].channelEasing);
 const restored=model.animationDocumentToScene(doc,scene);
 assert.deepEqual(restored.keyframes[0].channelEasing,scene.keyframes[0].channelEasing);
});
