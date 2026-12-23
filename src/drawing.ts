import type { Vec2 } from './rig';

export type DrawingPoint = Vec2 & { pressure?: number; handleIn?: Vec2; handleOut?: Vec2 };
export type ShapeTool = 'line' | 'rectangle' | 'ellipse';

/** Create symmetric absolute Bézier controls at an interior vector node. */
export function setSmoothNodeHandles<T extends DrawingPoint>(points:T[],index:number):T[] {
  if(index<=0||index>=points.length-1)return points;
  const previous=points[index-1],current=points[index],next=points[index+1];
  const dx=(next.x-previous.x)/6,dy=(next.y-previous.y)/6;
  return points.map((point,pointIndex)=>pointIndex===index?{...point,handleIn:{x:current.x-dx,y:current.y-dy},handleOut:{x:current.x+dx,y:current.y+dy}}:point);
}
export function clearNodeHandles<T extends DrawingPoint>(points:T[],index:number):T[] {
  return points.map((point,pointIndex)=>{if(pointIndex!==index)return point;const next={...point};delete next.handleIn;delete next.handleOut;return next as T;});
}

export function shapePoints(tool: ShapeTool, start: Vec2, end: Vec2): DrawingPoint[] {
  if (tool === 'line') return [start, end];
  const left = Math.min(start.x, end.x), right = Math.max(start.x, end.x);
  const top = Math.min(start.y, end.y), bottom = Math.max(start.y, end.y);
  if (tool === 'rectangle') return [{x:left,y:top},{x:right,y:top},{x:right,y:bottom},{x:left,y:bottom},{x:left,y:top}];
  const cx = (left + right) / 2, cy = (top + bottom) / 2;
  const rx = Math.max((right-left)/2, 0.001), ry = Math.max((bottom-top)/2, 0.001);
  return Array.from({length:49}, (_,index) => {
    const angle = index / 48 * Math.PI * 2;
    return {x:cx+Math.cos(angle)*rx,y:cy+Math.sin(angle)*ry};
  });
}

export function smoothStroke(points: DrawingPoint[], amount: number): DrawingPoint[] {
  if (amount <= 0 || points.length < 3) return points;
  const radius = Math.max(1, Math.round(amount / 25));
  return points.map((point,index) => {
    if (index===0 || index===points.length-1) return point;
    const slice=points.slice(Math.max(0,index-radius),Math.min(points.length,index+radius+1));
    return {
      x:slice.reduce((sum,p)=>sum+p.x,0)/slice.length,
      y:slice.reduce((sum,p)=>sum+p.y,0)/slice.length,
      pressure:slice.reduce((sum,p)=>sum+(p.pressure??0.5),0)/slice.length
    };
  });
}

export function isPointInPolygon(point: Vec2, polygon: Vec2[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    const crosses = (a.y > point.y) !== (b.y > point.y);
    if (crosses && point.x < (b.x - a.x) * (point.y - a.y) / ((b.y - a.y) || Number.EPSILON) + a.x) inside = !inside;
  }
  return inside;
}

export function pressureWidth(baseWidth: number, pressure: number): number {
  const normalized = Number.isFinite(pressure) ? Math.max(0.05, Math.min(1, pressure)) : 0.5;
  return baseWidth * (0.35 + 0.65 * normalized);
}


/** Distance from a point to a finite line segment in document coordinates. */
export function distanceToSegment(point: Vec2, start: Vec2, end: Vec2): number {
  const dx=end.x-start.x, dy=end.y-start.y;
  const lengthSquared=dx*dx+dy*dy;
  const t=lengthSquared===0?0:Math.max(0,Math.min(1,((point.x-start.x)*dx+(point.y-start.y)*dy)/lengthSquared));
  return Math.hypot(point.x-(start.x+t*dx),point.y-(start.y+t*dy));
}

/** Screen-aware stroke hit test; tolerance is supplied in normalized document units. */
export function hitTestStroke(point: Vec2, points: Vec2[], tolerance: number): boolean {
  if(points.length===0)return false;
  if(points.length===1)return Math.hypot(point.x-points[0].x,point.y-points[0].y)<=tolerance;
  for(let i=1;i<points.length;i++)if(distanceToSegment(point,points[i-1],points[i])<=tolerance)return true;
  return false;
}

/** Transform an entire vector stroke while retaining per-point pressure metadata. */
export function transformStroke<T extends DrawingPoint>(points:T[], transform:(point:Vec2)=>Vec2):T[] {
  return points.map(point=>({...point,...transform(point),...(point.handleIn?{handleIn:transform(point.handleIn)}:{}),...(point.handleOut?{handleOut:transform(point.handleOut)}:{})}));
}

export function translateStroke<T extends DrawingPoint>(points:T[], delta:Vec2):T[] {
  return transformStroke(points,point=>({x:point.x+delta.x,y:point.y+delta.y}));
}

export function rotateStroke<T extends DrawingPoint>(points:T[], radians:number, origin:Vec2):T[] {
  const cosine=Math.cos(radians),sine=Math.sin(radians);
  return transformStroke(points,point=>{const x=point.x-origin.x,y=point.y-origin.y;return{x:origin.x+x*cosine-y*sine,y:origin.y+x*sine+y*cosine};});
}

export function scaleStroke<T extends DrawingPoint>(points:T[], scaleX:number, scaleY:number, origin:Vec2):T[] {
  if(!Number.isFinite(scaleX)||!Number.isFinite(scaleY)||scaleX===0||scaleY===0)throw new Error('Scale must be finite and non-zero');
  return transformStroke(points,point=>({x:origin.x+(point.x-origin.x)*scaleX,y:origin.y+(point.y-origin.y)*scaleY}));
}

/** Return indices of strokes wholly or partly intersecting a lasso polygon. */
export function lassoStrokeIndices(strokes:Vec2[][],polygon:Vec2[]):number[]{
  if(polygon.length<3)return [];
  const intersects=(a:Vec2,b:Vec2,c:Vec2,d:Vec2)=>{
    const epsilon=1e-10;
    const cross=(p:Vec2,q:Vec2,r:Vec2)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
    const on=(p:Vec2,q:Vec2,r:Vec2)=>Math.min(p.x,r.x)-epsilon<=q.x&&q.x<=Math.max(p.x,r.x)+epsilon&&Math.min(p.y,r.y)-epsilon<=q.y&&q.y<=Math.max(p.y,r.y)+epsilon;
    const sign=(value:number)=>value>epsilon?1:value< -epsilon?-1:0;
    const abC=sign(cross(a,b,c)),abD=sign(cross(a,b,d)),cdA=sign(cross(c,d,a)),cdB=sign(cross(c,d,b));
    if(abC===0&&on(a,c,b))return true;
    if(abD===0&&on(a,d,b))return true;
    if(cdA===0&&on(c,a,d))return true;
    if(cdB===0&&on(c,b,d))return true;
    return abC*abD<0&&cdA*cdB<0;
  };
  return strokes.flatMap((points,index)=>{
    if(points.some(point=>isPointInPolygon(point,polygon))||polygon.some(point=>hitTestStroke(point,points,1e-4)))return [index];
    for(let strokeIndex=1;strokeIndex<points.length;strokeIndex++)for(let edge=0;edge<polygon.length;edge++){
      if(intersects(points[strokeIndex-1],points[strokeIndex],polygon[edge],polygon[(edge+1)%polygon.length]))return [index];
    }
    return [];
  });
}


/** Insert a vector node at the closest segment projection within a normalized tolerance. */
export function insertPointOnStroke<T extends DrawingPoint>(points:T[],point:Vec2,tolerance:number):{points:T[];index:number}|null {
  if(points.length<2||!Number.isFinite(tolerance)||tolerance<0)return null;
  let best:{segment:number;t:number;x:number;y:number;distance:number}|null=null;
  for(let segment=1;segment<points.length;segment++){
    const start=points[segment-1],end=points[segment],dx=end.x-start.x,dy=end.y-start.y,lengthSquared=dx*dx+dy*dy;
    if(lengthSquared<1e-12)continue;
    const t=Math.max(0,Math.min(1,((point.x-start.x)*dx+(point.y-start.y)*dy)/lengthSquared));
    const x=start.x+t*dx,y=start.y+t*dy,distance=Math.hypot(point.x-x,point.y-y);
    if(!best||distance<best.distance)best={segment,t,x,y,distance};
  }
  if(!best||best.distance>tolerance||best.t<0.02||best.t>0.98)return null;
  const start=points[best.segment-1],end=points[best.segment];
  const pressure=(start.pressure??0.5)+((end.pressure??0.5)-(start.pressure??0.5))*best.t;
  const inserted={...start,x:best.x,y:best.y,pressure,handleIn:undefined,handleOut:undefined} as T;
  return {points:[...points.slice(0,best.segment),inserted,...points.slice(best.segment)],index:best.segment};
}

/** Split a vector stroke at its closest segment projection, retaining point metadata. */
export function splitStrokeAtPoint<T extends DrawingPoint>(points:T[],point:Vec2,tolerance:number):[T[],T[]]|null {
  if(points.length<3||!Number.isFinite(tolerance)||tolerance<0)return null;
  let best:{index:number;t:number;distance:number;x:number;y:number}|null=null;
  for(let index=1;index<points.length;index++){
    const start=points[index-1],end=points[index],dx=end.x-start.x,dy=end.y-start.y,lengthSquared=dx*dx+dy*dy;
    const t=lengthSquared===0?0:Math.max(0,Math.min(1,((point.x-start.x)*dx+(point.y-start.y)*dy)/lengthSquared));
    const x=start.x+t*dx,y=start.y+t*dy,distance=Math.hypot(point.x-x,point.y-y);
    if(!best||distance<best.distance)best={index,t,distance,x,y};
  }
  if(!best||best.distance>tolerance)return null;
  const start=points[best.index-1],end=points[best.index];
  if(best.t<=0.02||best.t>=0.98){
    const vertex=best.t<=0.02?best.index-1:best.index;
    if(vertex<=0||vertex>=points.length-1)return null;
    const source=points[vertex],split={...source} as T;
    return [[...points.slice(0,vertex+1),split],[split,...points.slice(vertex+1)]];
  }
  const pressure=(start.pressure??0.5)+((end.pressure??0.5)-(start.pressure??0.5))*best.t;
  const split={...start,x:best.x,y:best.y,pressure} as T;
  const left=[...points.slice(0,best.index),split],right=[split,...points.slice(best.index)];
  return left.length>=2&&right.length>=2?[left,right]:null;
}


/** Clamp untrusted pointer pressure to the supported 0..1 range. */
export function normalizePressure(pressure:number|undefined,fallback=0.5):number {
  const value=Number.isFinite(pressure)?pressure!:fallback;
  return Math.max(0,Math.min(1,Number.isFinite(value)?value:0.5));
}

/** Axis-aligned bounds for a stroke; null is returned for empty input. */
export function strokeBounds(points:Vec2[]):{left:number;top:number;right:number;bottom:number;width:number;height:number}|null {
  if(!points.length)return null;
  const xs=points.map(point=>point.x),ys=points.map(point=>point.y);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  return {left,top,right,bottom,width:right-left,height:bottom-top};
}

/** Length-weighted centre of a polyline, with a point-average fallback. */
export function strokeCentroid(points:Vec2[]):Vec2|null {
  if(!points.length)return null;
  let length=0,x=0,y=0;
  for(let i=1;i<points.length;i++){
    const segment=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
    if(segment){length+=segment;x+=(points[i].x+points[i-1].x)*0.5*segment;y+=(points[i].y+points[i-1].y)*0.5*segment;}
  }
  return length?{x:x/length,y:y/length}:{x:points.reduce((sum,p)=>sum+p.x,0)/points.length,y:points.reduce((sum,p)=>sum+p.y,0)/points.length};
}

/** Reverse point order without mutating the source stroke. */
export function reverseStroke<T extends DrawingPoint>(points:T[]):T[] { return [...points].reverse().map(point=>({...point})); }

/** Reflect stroke points and Bézier handles around a document-space axis. */
export function mirrorStroke<T extends DrawingPoint>(points:T[],axis:'x'|'y',coordinate:number):T[] {
  const reflect=(point:Vec2):Vec2=>axis==='x'?{x:2*coordinate-point.x,y:point.y}:{x:point.x,y:2*coordinate-point.y};
  return points.map(point=>({...point,...reflect(point),...(point.handleIn?{handleIn:reflect(point.handleIn)}:{}),...(point.handleOut?{handleOut:reflect(point.handleOut)}:{})}));
}

/** Close a path by appending its first point when the endpoints are not already joined. */
export function closeStroke<T extends DrawingPoint>(points:T[],epsilon=1e-6):T[] {
  if(points.length<2)return points.map(point=>({...point}));
  const first=points[0],last=points[points.length-1];
  return Math.hypot(first.x-last.x,first.y-last.y)<=epsilon?points.map(point=>({...point})):[...points.map(point=>({...point})),{...first}];
}

/** Sample a polyline at regular arc-length intervals while retaining endpoint metadata. */
export function resampleStroke<T extends DrawingPoint>(points:T[],spacing:number):T[] {
  if(points.length<2)return points.map(point=>({...point}));
  if(!Number.isFinite(spacing)||spacing<=0)throw new Error('Spacing must be a positive finite number');
  const result:T[]=[{...points[0]}];
  let carry=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.y-a.y);
    if(length===0)continue;
    let travelled=spacing-carry;
    while(travelled<=length){
      const t=travelled/length;
      result.push({...a,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,pressure:normalizePressure(a.pressure)+(normalizePressure(b.pressure)-normalizePressure(a.pressure))*t} as T);
      travelled+=spacing;
    }
    carry=(carry+length)%spacing;
  }
  const last=points[points.length-1];
  if(Math.hypot(result[result.length-1].x-last.x,result[result.length-1].y-last.y)>1e-9)result.push({...last});
  return result;
}

/** Ramer-Douglas-Peucker simplification with a non-negative tolerance. */
export function simplifyStroke<T extends DrawingPoint>(points:T[],tolerance:number):T[] {
  if(!Number.isFinite(tolerance)||tolerance<0)throw new Error('Tolerance must be non-negative and finite');
  if(points.length<=2||tolerance===0)return points.map(point=>({...point}));
  const keep=new Set<number>([0,points.length-1]);
  const simplify=(first:number,last:number)=>{
    let max=tolerance,index=-1;
    for(let i=first+1;i<last;i++){const distance=distanceToSegment(points[i],points[first],points[last]);if(distance>max){max=distance;index=i;}}
    if(index>=0){keep.add(index);simplify(first,index);simplify(index,last);}
  };
  simplify(0,points.length-1);
  return points.filter((_,index)=>keep.has(index)).map(point=>({...point}));
}

/** Split a stroke into retained runs after erasing points within a circular brush. */
export function eraseStrokeAtPoint<T extends DrawingPoint>(points:T[],center:Vec2,radius:number):T[][] {
  if(!Number.isFinite(radius)||radius<0)throw new Error('Eraser radius must be non-negative and finite');
  const runs:T[][]=[];let current:T[]=[];
  for(const point of points){
    if(Math.hypot(point.x-center.x,point.y-center.y)<=radius){if(current.length>=2)runs.push(current);current=[];}
    else current.push({...point});
  }
  if(current.length>=2)runs.push(current);
  return runs;
}

/** Interpolate a point and pressure at an arc-length offset along a stroke. */
export function sampleStrokeAtDistance(points:DrawingPoint[],distance:number):DrawingPoint|null {
  if(!points.length)return null;
  if(!Number.isFinite(distance))return null;
  if(points.length===1)return {...points[0]};
  let remaining=Math.max(0,distance);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.y-a.y);
    if(remaining<=length||i===points.length-1){const t=length?Math.max(0,Math.min(1,remaining/length)):0;return {...a,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,pressure:normalizePressure(a.pressure)+(normalizePressure(b.pressure)-normalizePressure(a.pressure))*t};}
    remaining-=length;
  }
  return {...points[points.length-1]};
}


/** Move a single vector node and translate its absolute Bézier handles with it. */
export function moveStrokeNode<T extends DrawingPoint>(points:T[],index:number,position:Vec2):T[] {
  if(!points[index])throw new Error('Node index is outside the stroke');
  if(!Number.isFinite(position.x)||!Number.isFinite(position.y))throw new Error('Node position must be finite');
  const source=points[index],dx=position.x-source.x,dy=position.y-source.y;
  return points.map((point,i)=>i!==index?{...point}:({...point,...position,...(point.handleIn?{handleIn:{x:point.handleIn.x+dx,y:point.handleIn.y+dy}}:{}),...(point.handleOut?{handleOut:{x:point.handleOut.x+dx,y:point.handleOut.y+dy}}:{})}));
}

/** Delete an interior vector node while retaining the minimum two-point stroke. */
export function deleteStrokeNode<T extends DrawingPoint>(points:T[],index:number):T[] {
  if(!Number.isInteger(index)||index<0||index>=points.length)throw new Error('Node index is outside the stroke');
  if(points.length<=2)return points.map(point=>({...point}));
  return points.filter((_,i)=>i!==index).map(point=>({...point}));
}

/** Set or remove one absolute Bézier handle on a vector node. */
export function setStrokeNodeHandle<T extends DrawingPoint>(points:T[],index:number,handle:'in'|'out',position:Vec2|null):T[] {
  if(!points[index])throw new Error('Node index is outside the stroke');
  if(position&&(!Number.isFinite(position.x)||!Number.isFinite(position.y)))throw new Error('Handle position must be finite');
  return points.map((point,i)=>{
    if(i!==index)return {...point};
    const next={...point};
    if(handle==='in'){if(position)next.handleIn={...position};else delete next.handleIn;}
    else {if(position)next.handleOut={...position};else delete next.handleOut;}
    return next as T;
  });
}

/** Toggle a node between a smooth symmetric tangent and a sharp corner. */
export function toggleSmoothStrokeNode<T extends DrawingPoint>(points:T[],index:number):T[] {
  if(index<=0||index>=points.length-1)throw new Error('Only interior nodes can be smoothed');
  return points[index].handleIn||points[index].handleOut?clearNodeHandles(points,index):setSmoothNodeHandles(points,index);
}

/** Reverse a path and swap incoming/outgoing handles so its curve is unchanged. */
export function reverseStrokeDirection<T extends DrawingPoint>(points:T[]):T[] {
  return [...points].reverse().map(point=>({...point,handleIn:point.handleOut?{...point.handleOut}:undefined,handleOut:point.handleIn?{...point.handleIn}:undefined}));
}

/** Join two strokes at their nearest endpoints, reversing either path as needed. */
export function joinStrokes<T extends DrawingPoint>(first:T[],second:T[],maxGap=0.02):T[]|null {
  if(!first.length||!second.length||!Number.isFinite(maxGap)||maxGap<0)return null;
  const candidates=[
    {a:first,b:second,reverseA:false,reverseB:false},
    {a:first,b:reverseStrokeDirection(second),reverseA:false,reverseB:true},
    {a:reverseStrokeDirection(first),b:second,reverseA:true,reverseB:false},
    {a:reverseStrokeDirection(first),b:reverseStrokeDirection(second),reverseA:true,reverseB:true}
  ];
  let best:{a:T[];b:T[];gap:number}|null=null;
  for(const candidate of candidates){const a=candidate.a[aLen(candidate.a)-1],b=candidate.b[0],gap=Math.hypot(a.x-b.x,a.y-b.y);if(!best||gap<best.gap)best={a:candidate.a,b:candidate.b,gap};}
  if(!best||best.gap>maxGap)return null;
  const merged=[...best.a.map(point=>({...point})),...best.b.slice(best.gap<1e-9?1:0).map(point=>({...point}))];
  return merged as T[];
}
function aLen<T>(items:T[]):number{return items.length;}

/** Cubic Bézier point at a clamped parameter value. */
export function cubicBezierPoint(start:Vec2,control1:Vec2,control2:Vec2,end:Vec2,t:number):Vec2 {
  const u=Math.max(0,Math.min(1,t)),v=1-u;
  return {x:v*v*v*start.x+3*v*v*u*control1.x+3*v*u*u*control2.x+u*u*u*end.x,y:v*v*v*start.y+3*v*v*u*control1.y+3*v*u*u*control2.y+u*u*u*end.y};
}

/** Total polyline arc length in document units. */
export function strokeLength(points:Vec2[]):number {
  let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);return length;
}

/** Extend a stroke by projecting its final direction by a requested distance. */
export function extendStroke<T extends DrawingPoint>(points:T[],distance:number):T[] {
  if(points.length<2)throw new Error('At least two nodes are required to extend a stroke');
  if(!Number.isFinite(distance)||distance<0)throw new Error('Extension distance must be non-negative and finite');
  const previous=points[points.length-2],last=points[points.length-1],length=Math.hypot(last.x-previous.x,last.y-previous.y);
  if(length===0||distance===0)return points.map(point=>({...point}));
  return [...points.map(point=>({...point})),{...last,x:last.x+(last.x-previous.x)/length*distance,y:last.y+(last.y-previous.y)/length*distance,handleIn:undefined,handleOut:undefined} as T];
}

/** Trim a polyline to an arc-length interval without changing the original. */
export function trimStroke<T extends DrawingPoint>(points:T[],startDistance:number,endDistance:number):T[] {
  const total=strokeLength(points);
  if(!Number.isFinite(startDistance)||!Number.isFinite(endDistance)||startDistance<0||endDistance<startDistance)throw new Error('Invalid trim interval');
  if(!points.length||startDistance>=total)return [];
  const end=Math.min(total,endDistance),result:T[]=[];
  let travelled=0;
  const sample=(a:T,b:T,t:number)=>({...a,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,pressure:(a.pressure??0.5)+((b.pressure??0.5)-(a.pressure??0.5))*t} as T);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],segment=Math.hypot(b.x-a.x,b.y-a.y),segmentEnd=travelled+segment;
    if(segment>0&&segmentEnd>=startDistance&&travelled<=end){
      const from=Math.max(0,(startDistance-travelled)/segment),to=Math.min(1,(end-travelled)/segment);
      if(to>=from){const p=sample(a,b,from),q=sample(a,b,to);if(!result.length||Math.hypot(result[result.length-1].x-p.x,result[result.length-1].y-p.y)>1e-9)result.push(p);if(Math.hypot(result[result.length-1].x-q.x,result[result.length-1].y-q.y)>1e-9)result.push(q);}
    }
    travelled=segmentEnd;if(travelled>=end)break;
  }
  return result;
}


/** Closest projection on a stroke, including segment, parameter and distance. */
export function closestPointOnStroke(points:Vec2[],target:Vec2):{point:Vec2;segmentIndex:number;t:number;distance:number}|null {
  if(!points.length)return null;
  if(points.length===1)return {point:{...points[0]},segmentIndex:0,t:0,distance:Math.hypot(target.x-points[0].x,target.y-points[0].y)};
  let best:{point:Vec2;segmentIndex:number;t:number;distance:number}|null=null;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
    const t=len?Math.max(0,Math.min(1,((target.x-a.x)*dx+(target.y-a.y)*dy)/len)):0;
    const point={x:a.x+dx*t,y:a.y+dy*t},distance=Math.hypot(target.x-point.x,target.y-point.y);
    if(!best||distance<best.distance)best={point,segmentIndex:i-1,t,distance};
  }
  return best;
}

/** Remove adjacent duplicate nodes without mutating the source. */
export function removeDuplicateStrokePoints<T extends DrawingPoint>(points:T[],epsilon=1e-8):T[] {
  if(!Number.isFinite(epsilon)||epsilon<0)throw new Error('Epsilon must be non-negative and finite');
  return points.filter((point,index)=>index===0||Math.hypot(point.x-points[index-1].x,point.y-points[index-1].y)>epsilon).map(point=>({...point}));
}

/** Signed shoelace area; positive values represent counter-clockwise paths. */
export function polygonSignedArea(points:Vec2[]):number {
  if(points.length<3)return 0;
  let area=0;
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}
  return area/2;
}

/** Normalize a stroke into a target rectangle, preserving aspect ratio when requested. */
export function fitStrokeToRect<T extends DrawingPoint>(points:T[],rect:{x:number;y:number;width:number;height:number},preserveAspect=true):T[] {
  if(![rect.x,rect.y,rect.width,rect.height].every(Number.isFinite)||rect.width<0||rect.height<0)throw new Error('Target rectangle must be finite and non-negative');
  const bounds=strokeBounds(points);
  if(!bounds)return [];
  const sx=bounds.width?rect.width/bounds.width:1,sy=bounds.height?rect.height/bounds.height:1;
  const scale=preserveAspect?Math.min(sx,sy):null;
  const xScale=scale??sx,yScale=scale??sy;
  const renderedWidth=bounds.width*xScale,renderedHeight=bounds.height*yScale;
  const ox=rect.x+(rect.width-renderedWidth)/2,oy=rect.y+(rect.height-renderedHeight)/2;
  return points.map(point=>({...point,x:ox+(point.x-bounds.left)*xScale,y:oy+(point.y-bounds.top)*yScale,
    ...(point.handleIn?{handleIn:{x:ox+(point.handleIn.x-bounds.left)*xScale,y:oy+(point.handleIn.y-bounds.top)*yScale}}:{}),
    ...(point.handleOut?{handleOut:{x:ox+(point.handleOut.x-bounds.left)*xScale,y:oy+(point.handleOut.y-bounds.top)*yScale}}:{})}));
}

/** Apply a gamma pressure response while preserving point metadata. */
export function applyPressureCurve<T extends DrawingPoint>(points:T[],gamma:number):T[] {
  if(!Number.isFinite(gamma)||gamma<=0)throw new Error('Pressure gamma must be positive and finite');
  return points.map(point=>({...point,pressure:Math.pow(normalizePressure(point.pressure),gamma)}));
}

/** Fade pressure toward either or both ends using normalized arc length. */
export function taperStroke<T extends DrawingPoint>(points:T[],startAmount=0,endAmount=0):T[] {
  if(!Number.isFinite(startAmount)||!Number.isFinite(endAmount)||startAmount<0||endAmount<0||startAmount>1||endAmount>1)throw new Error('Taper amounts must be between zero and one');
  const total=strokeLength(points);
  if(!total)return points.map(point=>({...point,pressure:normalizePressure(point.pressure)*(1-Math.max(startAmount,endAmount))}));
  let travelled=0;
  return points.map((point,index)=>{
    if(index)travelled+=Math.hypot(point.x-points[index-1].x,point.y-points[index-1].y);
    const t=travelled/total,startFactor=startAmount===0?1:Math.min(1,t/startAmount),endFactor=endAmount===0?1:Math.min(1,(1-t)/endAmount),factor=Math.min(startFactor,endFactor);
    return {...point,pressure:normalizePressure(point.pressure)*factor};
  });
}

/** Offset a polyline using averaged vertex normals. */
export function offsetStroke<T extends DrawingPoint>(points:T[],distance:number):T[] {
  if(!Number.isFinite(distance))throw new Error('Offset distance must be finite');
  if(points.length<2||distance===0)return points.map(point=>({...point}));
  return points.map((point,index)=>{
    const before=points[Math.max(0,index-1)],after=points[Math.min(points.length-1,index+1)];
    const dx=after.x-before.x,dy=after.y-before.y,length=Math.hypot(dx,dy);
    if(!length)return {...point};
    return {...point,x:point.x-dy/length*distance,y:point.y+dx/length*distance,
      ...(point.handleIn?{handleIn:{x:point.handleIn.x-dy/length*distance,y:point.handleIn.y+dx/length*distance}}:{}),
      ...(point.handleOut?{handleOut:{x:point.handleOut.x-dy/length*distance,y:point.handleOut.y+dx/length*distance}}:{})};
  });
}

/** True when a stroke touches or crosses an axis-aligned rectangle. */
export function strokeIntersectsRect(points:Vec2[],rect:{left:number;top:number;right:number;bottom:number}):boolean {
  if(rect.right<rect.left||rect.bottom<rect.top)return false;
  const inside=(p:Vec2)=>p.x>=rect.left&&p.x<=rect.right&&p.y>=rect.top&&p.y<=rect.bottom;
  if(points.some(inside))return true;
  const corners=[{x:rect.left,y:rect.top},{x:rect.right,y:rect.top},{x:rect.right,y:rect.bottom},{x:rect.left,y:rect.bottom}];
  const cross=(a:Vec2,b:Vec2,c:Vec2)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const intersects=(a:Vec2,b:Vec2,c:Vec2,d:Vec2)=>cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0&&Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x))<=Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x))&&Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y))<=Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y));
  for(let i=1;i<points.length;i++)for(let edge=0;edge<4;edge++)if(intersects(points[i-1],points[i],corners[edge],corners[(edge+1)%4]))return true;
  return false;
}

/** Test whether two open polylines approach within a document-space tolerance. */
export function strokesIntersect(first:Vec2[],second:Vec2[],tolerance=0):boolean {
  if(!Number.isFinite(tolerance)||tolerance<0)throw new Error('Tolerance must be non-negative and finite');
  if(!first.length||!second.length)return false;
  if(first.length===1)return hitTestStroke(first[0],second,tolerance);
  if(second.length===1)return hitTestStroke(second[0],first,tolerance);
  for(const point of first)if(hitTestStroke(point,second,tolerance))return true;
  for(const point of second)if(hitTestStroke(point,first,tolerance))return true;
  return false;
}

/** Split a stroke at an existing interior node, duplicating the shared endpoint. */
export function splitStrokeAtNode<T extends DrawingPoint>(points:T[],index:number):[T[],T[]]|null {
  if(!Number.isInteger(index)||index<=0||index>=points.length-1)return null;
  const shared={...points[index]};
  return [points.slice(0,index+1).map(point=>({...point})), [{...shared},...points.slice(index+1).map(point=>({...point}))]];
}
