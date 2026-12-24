import type { LayerTransform, SceneLayer, StudioKey, Vec2 } from './rig';

export const identityLayerTransform = ():LayerTransform => ({x:.5,y:.5,scale:1,rotation:0});
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
function bounds<T>(keys:StudioKey[],frame:number,read:(key:StudioKey)=>T|undefined) {
  const values=keys.filter(k=>read(k)!==undefined).sort((a,b)=>a.frame-b.frame);
  if(!values.length)return undefined;
  const left=[...values].reverse().find(k=>k.frame<=frame)??values[0];
  const right=values.find(k=>k.frame>=frame)??values[values.length-1];
  const t=Math.max(0,Math.min(1,(frame-left.frame)/Math.max(1,right.frame-left.frame)));
  return {a:read(left)!,b:read(right)!,t};
}
export function sampleMesh(keys:StudioKey[],frame:number,fallback:Vec2[]):Vec2[] {
  const pair=bounds(keys,frame,k=>k.mesh?.length===9?k.mesh:undefined);
  if(!pair)return fallback;
  return pair.a.map((p,i)=>({x:lerp(p.x,pair.b[i].x,pair.t),y:lerp(p.y,pair.b[i].y,pair.t)}));
}
export function sampleLayer(keys:StudioKey[],frame:number,layer:SceneLayer):SceneLayer {
  const pair=bounds(keys,frame,k=>k.layers?.[layer.id]);
  if(!pair)return layer;
  const {a,b,t}=pair;
  return {...layer,opacity:lerp(a.opacity,b.opacity,t),layerTransform:{
    x:lerp(a.transform.x,b.transform.x,t),y:lerp(a.transform.y,b.transform.y,t),
    scale:lerp(a.transform.scale,b.transform.scale,t),rotation:lerp(a.transform.rotation,b.transform.rotation,t)
  }};
}
export function sampleEffect(keys:StudioKey[],frame:number,mode:NonNullable<import('./rig').SceneChunk['effectMode']>,amount:number) {
  const pair=bounds(keys,frame,k=>k.effect);
  if(!pair)return {mode,amount};
  return {mode:pair.t>=1?pair.b.mode:pair.a.mode,amount:lerp(pair.a.amount,pair.b.amount,pair.t)};
}
export function putStudioKey(keys:StudioKey[],frame:number,patch:Partial<Omit<StudioKey,'frame'>>):StudioKey[] {
  const previous=keys.find(k=>k.frame===frame);
  return [...keys.filter(k=>k.frame!==frame),{...previous,...patch,frame,
    layers:patch.layers?{...previous?.layers,...patch.layers}:previous?.layers
  }].sort((a,b)=>a.frame-b.frame);
}
