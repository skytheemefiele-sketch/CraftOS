import type { Vec2 } from './rig';

export type SkinBoneTransform = { id: string; start: Vec2; end: Vec2; angle: number };
export type SkinInfluence = { boneId: string; weight: number; local: Vec2 };
export type SkinVertex = { influences: SkinInfluence[] };
export type SkinMesh = { vertices: SkinVertex[]; triangles: [number,number,number][] };

const rotate=(point:Vec2,angle:number):Vec2=>({x:point.x*Math.cos(angle)-point.y*Math.sin(angle),y:point.x*Math.sin(angle)+point.y*Math.cos(angle)});
const inverseLocal=(point:Vec2,bone:SkinBoneTransform):Vec2=>rotate({x:point.x-bone.start.x,y:point.y-bone.start.y},-bone.angle);
const transformLocal=(point:Vec2,bone:SkinBoneTransform):Vec2=>{const p=rotate(point,bone.angle);return{x:bone.start.x+p.x,y:bone.start.y+p.y};};

/** Build a tapered two-bone strip with blended weights at the shared joint. */
export function buildWeightedLimbMesh(first:SkinBoneTransform,second:SkinBoneTransform,radius:number):SkinMesh{
 const firstAngle=first.angle,secondAngle=second.angle;
 const joint={x:(first.end.x+second.start.x)/2,y:(first.end.y+second.start.y)/2};
 const midAngle=firstAngle+Math.atan2(Math.sin(secondAngle-firstAngle),Math.cos(secondAngle-firstAngle))*.5;
 const sections=[{center:first.start,angle:firstAngle,weights:[[first,1]] as [SkinBoneTransform,number][]},{center:joint,angle:midAngle,weights:[[first,.5],[second,.5]] as [SkinBoneTransform,number][]},{center:second.end,angle:secondAngle,weights:[[second,1]] as [SkinBoneTransform,number][]}];
 const vertices:SkinVertex[]=[];
 for(const section of sections){
  const normal={x:-Math.sin(section.angle),y:Math.cos(section.angle)};
  for(const side of [-1,1]){
   const point={x:section.center.x+normal.x*radius*side,y:section.center.y+normal.y*radius*side};
   vertices.push({influences:section.weights.map(([bone,weight])=>({boneId:bone.id,weight,local:inverseLocal(point,bone)}))});
  }
 }
 return{vertices,triangles:[[0,2,1],[1,2,3],[2,4,3],[3,4,5]]};
}

/** Linear-blend skinning: each vertex follows its weighted bone transforms. */
export function deformSkinMesh(mesh:SkinMesh,poses:Map<string,SkinBoneTransform>):Vec2[]{
 return mesh.vertices.map(vertex=>{
  let x=0,y=0,total=0;
  for(const influence of vertex.influences){
   const pose=poses.get(influence.boneId);if(!pose||influence.weight<=0)continue;
   const point=transformLocal(influence.local,pose);x+=point.x*influence.weight;y+=point.y*influence.weight;total+=influence.weight;
  }
  return total?{x:x/total,y:y/total}:{x:0,y:0};
 });
}
