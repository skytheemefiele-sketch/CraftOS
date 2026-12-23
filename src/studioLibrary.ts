import type { Bone, SceneStroke } from './rig';

export type LibraryEntry = { id:string; name:string; kind:'artwork'; strokes:SceneStroke[] } | { id:string; name:string; kind:'rig'; bones:Bone[] };
const key='craft-motion-library-v1';
const validPoint=(p:unknown):boolean=>!!p && typeof p==='object' && Number.isFinite((p as {x:number}).x) && Number.isFinite((p as {y:number}).y);
export function readLibrary():LibraryEntry[] {
  const raw=localStorage.getItem(key);
  if(!raw)return [];
  const data:unknown=JSON.parse(raw);
  if(!Array.isArray(data))throw new Error('Invalid library');
  return data.filter((e):e is LibraryEntry=>{
    if(!e||typeof e.id!=='string'||typeof e.name!=='string')return false;
    if(e.kind==='artwork')return Array.isArray(e.strokes)&&e.strokes.every((s:SceneStroke)=>s&&Array.isArray(s.points)&&s.points.every(validPoint)&&typeof s.color==='string'&&Number.isFinite(s.width));
    if(e.kind==='rig')return Array.isArray(e.bones)&&e.bones.every((b:Bone)=>b&&typeof b.id==='string'&&typeof b.name==='string'&&validPoint(b.start)&&validPoint(b.end)&&Number.isFinite(b.angle)&&Number.isFinite(b.length));
    return false;
  });
}
export function writeLibrary(entries:LibraryEntry[]):void {
  localStorage.setItem(key,JSON.stringify(entries));
}
export function instantiateLibraryRig(bones:Bone[],id:()=>string):Bone[] {
  const ids=new Map(bones.map(b=>[b.id,id()]));
  return bones.map(b=>({...b,id:ids.get(b.id)!,parentId:b.parentId?ids.get(b.parentId)??null:null,start:b.start?{...b.start}:undefined,end:b.end?{...b.end}:undefined,constraint:b.constraint?{...b.constraint}:undefined}));
}
