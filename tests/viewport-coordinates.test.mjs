import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/viewport.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {screenToDocument,zoomAtPoint}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const rect={left:37,top:81,width:640,height:360};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('screen coordinates map to document space with pan and zoom',()=>{
  const p=screenToDocument(357+45,261-20,rect,200,{x:45,y:-20});
  close(p.x,.5);close(p.y,.5);
});
test('coordinates outside stage are not clamped into artwork',()=>{
  const p=screenToDocument(37-64,81+396,rect,100,{x:0,y:0});
  close(p.x,-.1);close(p.y,1.1);
});
test('zoom at pointer preserves the document point at multiple scales',()=>{
  const pointer={x:210,y:170},pan={x:24,y:-13};
  for(const [before,after] of [[100,200],[200,50],[50,400]]){
    const p=screenToDocument(pointer.x,pointer.y,rect,before,pan);
    const next=zoomAtPoint(rect,pointer.x,pointer.y,before,after,pan);
    const q=screenToDocument(pointer.x,pointer.y,rect,after,next);
    close(p.x,q.x);close(p.y,q.y);
  }
});
