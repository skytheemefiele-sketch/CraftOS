import type { TextSplitterStream as KokoroTextSplitterStream } from 'kokoro-js';

export type KokoroBackend = 'wasm';
export type KokoroVoice = 'af_heart' | 'af_bella' | 'af_nicole' | 'am_michael' | 'am_fenrir' | 'bf_emma' | 'bm_george';

export const KOKORO_VOICES: Array<{id:KokoroVoice;label:string}> = [
  {id:'af_heart',label:'American female · Heart'},
  {id:'af_bella',label:'American female · Bella'},
  {id:'af_nicole',label:'American female · Nicole'},
  {id:'am_michael',label:'American male · Michael'},
  {id:'am_fenrir',label:'American male · Fenrir'},
  {id:'bf_emma',label:'British female · Emma'},
  {id:'bm_george',label:'British male · George'}
];

const KOKORO_MODEL_ID='onnx-community/Kokoro-82M-v1.0-ONNX';
const KOKORO_MODEL_REVISION='468588286ebb2dd77c25b9771e5d165896538cce';
const MAX_DIALOGUE_CHARACTERS=1200;

type KokoroAudio={audio:Float32Array; sampling_rate:number};
type KokoroStreamChunk={text:string;phonemes:string;audio:KokoroAudio};
type KokoroSplitter=KokoroTextSplitterStream;
type KokoroInstance={stream:(text:KokoroSplitter,options:{voice:string;speed:number})=>AsyncIterable<KokoroStreamChunk>};
type KokoroModule={KokoroTTS:{from_pretrained:(model:string,options:Record<string,unknown>)=>Promise<KokoroInstance>};TextSplitterStream:new()=>KokoroSplitter};

let modulePromise:Promise<KokoroModule>|null=null;
const instancePromises=new Map<KokoroBackend,Promise<KokoroInstance>>();

export function encodePcm16Wav(samples:Float32Array,sampleRate:number):Blob {
  if(!(samples instanceof Float32Array)||samples.length===0||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>96000)throw new Error('invalid_kokoro_audio');
  if(samples.length>sampleRate*180)throw new Error('kokoro_audio_too_long');
  const dataLength=samples.length*2;
  const buffer=new ArrayBuffer(44+dataLength);
  const view=new DataView(buffer);
  const writeText=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));};
  writeText(0,'RIFF');view.setUint32(4,36+dataLength,true);writeText(8,'WAVE');writeText(12,'fmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);
  view.setUint16(32,2,true);view.setUint16(34,16,true);writeText(36,'data');view.setUint32(40,dataLength,true);
  for(let i=0;i<samples.length;i++){
    const value=Math.max(-1,Math.min(1,samples[i]));
    view.setInt16(44+i*2,value<0?Math.round(value*32768):Math.round(value*32767),true);
  }
  return new Blob([buffer],{type:'audio/wav'});
}

export function combineKokoroAudioChunks(chunks:KokoroStreamChunk[]):{
  samples:Float32Array;sampleRate:number;markers:Array<{timeSeconds:number;label:string}>
} {
  if(!chunks.length)throw new Error('kokoro_audio_output_invalid');
  const sampleRate=chunks[0].audio.sampling_rate;
  if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>96000)throw new Error('invalid_kokoro_audio');
  let totalSamples=0;
  const pauseSamples=Math.round(sampleRate*0.12);
  const markers:Array<{timeSeconds:number;label:string}>=[];
  for(let index=0;index<chunks.length;index++){
    const chunk=chunks[index];
    if(!(chunk.audio.audio instanceof Float32Array)||chunk.audio.sampling_rate!==sampleRate)throw new Error('invalid_kokoro_audio');
    markers.push({timeSeconds:totalSamples/sampleRate,label:chunk.text.trim()||'Dialogue'});
    totalSamples+=chunk.audio.audio.length+(index<chunks.length-1?pauseSamples:0);
  }
  if(totalSamples===0||totalSamples>sampleRate*180)throw new Error('kokoro_audio_too_long');
  const samples=new Float32Array(totalSamples);
  let offset=0;
  for(let index=0;index<chunks.length;index++){
    const chunk=chunks[index];
    samples.set(chunk.audio.audio,offset);offset+=chunk.audio.audio.length;
    if(index<chunks.length-1)offset+=pauseSamples;
  }
  return {samples,sampleRate,markers};
}

export function sentenceMarkersToSrt(markers:Array<{timeSeconds:number;label:string}>,durationSeconds:number):string {
  const pad=(value:number,width=2)=>String(value).padStart(width,'0');
  const timestamp=(seconds:number)=>{
    const totalMs=Math.max(0,Math.round(seconds*1000));
    const hours=Math.floor(totalMs/3600000);
    const minutes=Math.floor((totalMs%3600000)/60000);
    const wholeSeconds=Math.floor((totalMs%60000)/1000);
    const milliseconds=totalMs%1000;
    return pad(hours)+':'+pad(minutes)+':'+pad(wholeSeconds)+','+pad(milliseconds,3);
  };
  return markers.map((marker,index)=>{
    const start=Math.max(0,marker.timeSeconds);
    const nextStart=markers[index+1]?.timeSeconds??durationSeconds;
    const end=Math.min(durationSeconds,Math.max(start+0.2,nextStart));
    const text=marker.label.replace(/\r\n/g,'\n').trim();
    return String(index+1)+'\n'+timestamp(start)+' --> '+timestamp(end)+'\n'+text+'\n';
  }).filter(Boolean).join('\n');
}

function validateDialogue(text:string,voice:string):void {
  if(typeof text!=='string'||text.trim().length<10)throw new Error('kokoro_text_too_short');
  if(text.length>MAX_DIALOGUE_CHARACTERS)throw new Error('kokoro_text_too_long');
  if(!KOKORO_VOICES.some(item=>item.id===voice))throw new Error('kokoro_voice_not_supported');
}

async function loadModule():Promise<KokoroModule>{
  if(!modulePromise){
    modulePromise=import('kokoro-js') as Promise<KokoroModule>;
    modulePromise=modulePromise.catch(error=>{modulePromise=null;throw new Error('kokoro_runtime_download_failed',{cause:error});});
  }
  return modulePromise;
}

async function loadInstance(backend:KokoroBackend):Promise<KokoroInstance>{
  let pending=instancePromises.get(backend);
  if(!pending){
    pending=(async()=>{
      const module=await loadModule();
      return module.KokoroTTS.from_pretrained(KOKORO_MODEL_ID,{
        dtype:'q8',device:backend,revision:KOKORO_MODEL_REVISION
      });
    })().catch(error=>{
      instancePromises.delete(backend);
      throw new Error('kokoro_model_load_failed',{cause:error});
    });
    instancePromises.set(backend,pending);
  }
  return pending;
}

async function generateWithBackend(text:string,voice:KokoroVoice,backend:KokoroBackend,speed:number){
  const tts=await loadInstance(backend);
  const module=await loadModule();
  const splitter=new module.TextSplitterStream();
  const stream=tts.stream(splitter,{voice,speed});
  splitter.push(text);
  splitter.close();
  const chunks:KokoroStreamChunk[]=[];
  for await(const chunk of stream)chunks.push(chunk);
  const combined=combineKokoroAudioChunks(chunks);
  const blob=encodePcm16Wav(combined.samples,combined.sampleRate);
  return {blob,durationSeconds:combined.samples.length/combined.sampleRate,sampleRate:combined.sampleRate,markers:combined.markers,backend};
}

export async function generateKokoroSpeech(text:string,voice:KokoroVoice,speed=1):Promise<{
  blob:Blob;durationSeconds:number;sampleRate:number;markers:Array<{timeSeconds:number;label:string}>;backend:KokoroBackend
}> {
  validateDialogue(text,voice);
  return generateWithBackend(text.trim(),voice,'wasm',Math.max(0.6,Math.min(1.5,speed)));
}
