import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/gifExport.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {encodeGif}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('GIF encoder emits looping animation with two image descriptors',async()=>{
  const frame=Uint8ClampedArray.of(255,0,0,255);
  const blob=encodeGif([frame,frame],1,1,12);
  const bytes=new Uint8Array(await blob.arrayBuffer());
  assert.equal(blob.type,'image/gif');
  assert.equal(Buffer.from(bytes.slice(0,6)).toString(),'GIF89a');
  assert.equal(bytes.at(-1),0x3b);
  assert.ok(Buffer.from(bytes).includes(Buffer.from('NETSCAPE2.0')));
  assert.throws(()=>encodeGif([frame],2,1,12),/frame size/);
  assert.throws(()=>encodeGif([frame],1,1,0),/Invalid GIF/);
});
