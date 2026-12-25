import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const compile=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const url=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const drawing=url(compile(await readFile(new URL('../src/drawing.ts',import.meta.url),'utf8')));
const source=compile(await readFile(new URL('../src/eraserWorkflow.ts',import.meta.url),'utf8')).replace("'./drawing'",JSON.stringify(drawing));
const {eraseVectorStroke}=await import(url(source));
const stroke={points:[{x:0.1,y:0.5},{x:0.9,y:0.5}],width:2,color:'#000000',opacity:1};
const settings={size:20,hardness:1,opacity:1,tip:'round',pressure:false};
test('whole-stroke erasing and zero opacity',()=>{
  assert.deepEqual(eraseVectorStroke(stroke,{x:.5,y:.5},100,100,settings,'stroke'),[]);
  assert.deepEqual(eraseVectorStroke(stroke,{x:.5,y:.5},100,100,{...settings,opacity:0},'stroke'),[stroke]);
});
test('segment erasing preserves both sides without mutating input',()=>{
  const before=JSON.stringify(stroke);
  const result=eraseVectorStroke(stroke,{x:.5,y:.5},100,100,settings,'segment');
  assert.ok(result.length>=2);
  assert.ok(result[0].points[0].x<.4);
  assert.ok(result.at(-1).points.at(-1).x>.6);
  assert.equal(JSON.stringify(stroke),before);
});
test('pressure, opacity and shape change the footprint',()=>{
  const center={x:.5,y:.5};
  const partial=eraseVectorStroke(stroke,center,100,100,{...settings,opacity:.5},'stroke');
  assert.equal(partial[0].opacity,.5);
  const near={x:.5,y:.6};
  const full=eraseVectorStroke(stroke,near,100,100,settings,'stroke');
  const light=eraseVectorStroke(stroke,near,100,100,{...settings,pressure:true},'stroke',.1);
  assert.ok(full.length<light.length);
  const diagonal={x:.5,y:.5};
  const dot={...stroke,points:[{x:.59,y:.59}]};
  assert.equal(eraseVectorStroke(dot,diagonal,100,100,settings,'stroke').length,1);
  assert.equal(eraseVectorStroke(dot,diagonal,100,100,{...settings,tip:'square'},'stroke').length,0);
});
