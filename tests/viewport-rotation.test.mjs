import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/viewport.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {screenToDocument,zoomAtPoint}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const rect={left:20,top:30,width:800,height:600},pan={x:25,y:-10};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('rotated viewport maps screen points back to document coordinates',()=>{
  const p=screenToDocument(20+25+400,30-10+300+160,rect,100,pan,90);
  close(p.x,.7);close(p.y,.5);
});
test('zoom preserves cursor anchor with rotation',()=>{
  const x=360,y=270,rotation=37;
  const before=screenToDocument(x,y,rect,100,pan,rotation);
  const next=zoomAtPoint(rect,x,y,100,180,pan);
  const after=screenToDocument(x,y,rect,180,next,rotation);
  close(before.x,after.x);close(before.y,after.y);
});
