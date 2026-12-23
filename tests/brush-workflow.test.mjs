import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/brushWorkflow.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {brushDefaults,parseBrush,stabilizedPoint,documentBrushWidth}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('independent brush defaults and validated presets',()=>{
 const d=brushDefaults();d.sketch.width=12;assert.equal(d.draw.width,3);assert.equal(d.pencil.width,2);
 const p=parseBrush({width:100,lag:1,sizeSpace:'screen',color:'bad'});assert.equal(p.width,24);assert.equal(p.lag,0.9);assert.equal(p.sizeSpace,'screen');assert.equal(p.color,d.draw.color);
 assert.throws(()=>parseBrush(null));
});
test('live stabilization preserves pressure and bounds lag',()=>{
 const next={x:10,y:20,pressure:0.7};
 assert.deepEqual(stabilizedPoint({x:0,y:0},next,0.5),{x:5,y:10,pressure:0.7});
 assert.deepEqual(stabilizedPoint(undefined,next,0.5),next);
 assert.deepEqual(stabilizedPoint({x:0,y:0},next,0),next);
});
test('screen-space brush width compensates for zoom',()=>{
 assert.equal(documentBrushWidth(8,200,'screen'),4);
 assert.equal(documentBrushWidth(8,200,'document'),8);
 assert.equal(documentBrushWidth(8,25,'screen'),32);
});

test('brush texture, tip and spacing survive preset validation',()=>{
 const p=parseBrush({tip:'square',texture:0.7,spacing:0.3});
 assert.equal(p.tip,'square');assert.equal(p.texture,0.7);assert.equal(p.spacing,0.3);
 assert.equal(parseBrush({tip:'invalid',texture:2,spacing:-1}).tip,'round');
 assert.equal(parseBrush({texture:2}).texture,1);
});
