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

/** Mirror an entire selected branch, preserving its internal parent links.
 * The new branch is independent of the source's external parent.
 */
export function mirrorRigBranch(bones:Bone[],rootId:string,id:()=>string):Bone[] {
  const root=bones.find(b=>b.id===rootId&&b.start&&b.end);
  if(!root)return [];
  const branch:Bone[]=[root],seen=new Set([root.id]);
  for(let i=0;i<branch.length;i++){
    for(const bone of bones){
      if(bone.parentId===branch[i].id&&bone.start&&bone.end&&!seen.has(bone.id)){
        seen.add(bone.id);branch.push(bone);
      }
    }
  }
  const ids=new Map(branch.map(b=>[b.id,id()]));
  const reflect=(p:{x:number;y:number})=>({...p,x:1-p.x});
  return branch.map(b=>({
    ...b,id:ids.get(b.id)!,name:b.name+' mirrored',
    parentId:b.id===rootId?null:(b.parentId?ids.get(b.parentId)??null:null),
    start:b.start?reflect(b.start):undefined,end:b.end?reflect(b.end):undefined,
    angle:-b.angle,
    pivot:b.pivot?{...b.pivot,x:-b.pivot.x}:undefined,
    constraint:b.constraint?{min:-b.constraint.max,max:-b.constraint.min}:undefined
  }));
}

/** Delete a bone with an explicit policy for its children. */
export function removeRigBone(bones:Bone[], id:string, policy:'descendants'|'detach'|'reparent'):Bone[] {
  const root=bones.find(b=>b.id===id);
  if(!root)return bones;
  const removed=new Set([id]);
  if(policy==='descendants'){
    let changed=true;
    while(changed){changed=false;for(const bone of bones)if(bone.parentId&&removed.has(bone.parentId)&&!removed.has(bone.id)){removed.add(bone.id);changed=true;}}
  }
  return bones.filter(b=>!removed.has(b.id)).map(b=>b.parentId===id?{...b,parentId:policy==='reparent'?root.parentId:null}:b);
}
/** Copy a branch without reflecting it, retaining internal links. */
export function duplicateRigBranch(bones:Bone[], rootId:string, id:()=>string):Bone[] {
  const root=bones.find(b=>b.id===rootId&&b.start&&b.end);
  if(!root)return [];
  const branch=[root],seen=new Set([root.id]);
  for(let i=0;i<branch.length;i++)for(const b of bones)if(b.parentId===branch[i].id&&b.start&&b.end&&!seen.has(b.id)){seen.add(b.id);branch.push(b);}
  const ids=new Map(branch.map(b=>[b.id,id()]));
  return branch.map(b=>({...b,id:ids.get(b.id)!,name:b.name+' copy',parentId:b.id===rootId?root.parentId:(b.parentId?ids.get(b.parentId)??null:null),start:b.start?{...b.start}:undefined,end:b.end?{...b.end}:undefined,constraint:b.constraint?{...b.constraint}:undefined}));
}

/** Move a bind joint and keep attached child joints coincident. */
export function moveRigJoint(bones:Bone[],id:string,joint:'start'|'end',point:{x:number;y:number}):Bone[]{
 const root=bones.find(b=>b.id===id);
 if(!root?.start||!root.end||root.locked)return bones;
 const old=root[joint]!;
 const dx=point.x-old.x,dy=point.y-old.y;
 // Translate attached subtrees, including grandchildren, exactly once.
 const moving=new Set<string>();
 for(const b of bones)if(b.parentId===id&&(b.parentJoint??'end')===joint&&b.start&&b.end)moving.add(b.id);
 let changed=true;
 while(changed){changed=false;for(const b of bones)if(b.parentId&&moving.has(b.parentId)&&!moving.has(b.id)){moving.add(b.id);changed=true;}}
 return bones.map(b=>{
  if(b.id===id&&b.start&&b.end){
   const start=joint==='start'?{...point}:b.start,end=joint==='end'?{...point}:b.end;
   return {...b,start,end,length:Math.max(.001,Math.hypot(end.x-start.x,end.y-start.y))};
  }
  if(moving.has(b.id)&&b.start&&b.end)return {...b,start:b.parentId===id?{...point}:{x:b.start.x+dx,y:b.start.y+dy},end:{x:b.end.x+dx,y:b.end.y+dy}};
  return b;
 });
}

/** Translate selected branches once, even if both parent and child are selected. */
export function translateRigBranches(bones:Bone[],ids:string[],delta:{x:number;y:number}):Bone[]{
 const moving=new Set(ids.filter(id=>bones.some(b=>b.id===id&&!b.locked)));
 let changed=true;
 while(changed){changed=false;for(const b of bones)if(b.parentId&&moving.has(b.parentId)&&!moving.has(b.id)&&!b.locked){moving.add(b.id);changed=true;}}
 return bones.map(b=>moving.has(b.id)&&b.start&&b.end?{...b,start:{x:b.start.x+delta.x,y:b.start.y+delta.y},end:{x:b.end.x+delta.x,y:b.end.y+delta.y}}:b);
}

/** Apply a bind-space rotation or uniform scale to selected branches about a pivot. */
export function transformRigBranches(bones:Bone[],ids:string[],pivot:{x:number;y:number},rotation:number,scale:number):Bone[]{
 const moving=new Set(ids.filter(id=>bones.some(b=>b.id===id&&!b.locked)));
 let changed=true;
 while(changed){changed=false;for(const b of bones)if(b.parentId&&moving.has(b.parentId)&&!moving.has(b.id)&&!b.locked){moving.add(b.id);changed=true;}}
 const c=Math.cos(rotation),s=Math.sin(rotation),k=Math.max(.01,scale);
 const transform=(p:{x:number;y:number})=>({x:pivot.x+k*((p.x-pivot.x)*c-(p.y-pivot.y)*s),y:pivot.y+k*((p.x-pivot.x)*s+(p.y-pivot.y)*c)});
 return bones.map(b=>moving.has(b.id)&&b.start&&b.end?{...b,start:transform(b.start),end:transform(b.end),length:b.length*k}:b);
}

/** Restore the captured geometry without overwriting current bone appearance or adding/deleting bones. */
export function restoreRigBindBones(bones:Bone[],snapshot:Bone[]|undefined,angles:Record<string,number>):Bone[]{
  const saved=new Map((snapshot??[]).map(b=>[b.id,b]));
  return bones.map(b=>{
    const reference=saved.get(b.id);
    if(reference)return {...b,angle:reference.angle,length:reference.length,start:reference.start?{...reference.start}:undefined,end:reference.end?{...reference.end}:undefined,pivot:reference.pivot?{...reference.pivot}:undefined,parentId:reference.parentId,parentJoint:reference.parentJoint};
    return angles[b.id]===undefined?b:{...b,angle:angles[b.id]};
  });
}
