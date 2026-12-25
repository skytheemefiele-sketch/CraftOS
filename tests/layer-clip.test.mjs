import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const src=await readFile(new URL('../src/animationDocument.ts',import.meta.url),'utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {createAnimationDocument,animationDocumentFrameToScene,sceneToAnimationDocument,mergeVectorLayerDown}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('rectangular clip survives scene conversion and prevents unsafe merge',()=>{
 const doc=createAnimationDocument();doc.layers[0].clipRect={x:.1,y:.2,width:.5,height:.6};
 const rig={version:1,id:'r',name:'r',root:{x:.5,y:.5},target:{x:.5,y:.5},bones:[]};
 const template={version:1,id:doc.id,name:'Test',fps:24,durationFrames:72,updatedAt:0,rig,drawings:[],keyframes:[]};
 const scene=animationDocumentFrameToScene(doc,template,0);
 assert.deepEqual(scene.layers[0].clipRect,doc.layers[0].clipRect);
 assert.deepEqual(sceneToAnimationDocument(scene).layers[0].clipRect,doc.layers[0].clipRect);
 const upper={...doc.layers[0],id:'upper',clipRect:undefined};
 assert.throws(()=>mergeVectorLayerDown({...doc,layers:[doc.layers[0],upper]},'upper'),/Merge requires/);
});
