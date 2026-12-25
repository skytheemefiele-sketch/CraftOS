import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/animatedWebp.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {encodeAnimatedWebp}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const bytes=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
const u32=n=>Uint8Array.of(n&255,n>>8&255,n>>16&255,n>>24&255);
const frame=()=>new Blob([bytes('RIFF'),u32(16),bytes('WEBPVP8 '),u32(4),Uint8Array.of(1,2,3,4)],{type:'image/webp'});
test('animated WebP muxes two frames with animation and dimensions',async()=>{
 const out=await encodeAnimatedWebp([frame(),frame()],32,16,24);
 const a=new Uint8Array(await out.arrayBuffer()),s=new TextDecoder().decode(a);
 assert.equal(out.type,'image/webp');assert.equal(s.slice(0,4),'RIFF');assert.equal(s.slice(8,12),'WEBP');
 assert.equal(s.slice(12,16),'VP8X');assert.equal(a[20]&2,2);assert.equal(s.split('ANMF').length-1,2);
 assert.ok(s.includes('ANIM'));assert.equal(new DataView(a.buffer).getUint32(4,true),a.length-8);
});
test('rejects invalid WebP inputs',async()=>{
 await assert.rejects(()=>encodeAnimatedWebp([],1,1,24));
 await assert.rejects(()=>encodeAnimatedWebp([new Blob(['bad'])],1,1,24));
});
