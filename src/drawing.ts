import type { Vec2 } from './rig';

export type DrawingPoint = Vec2 & { pressure?: number };
export type ShapeTool = 'line' | 'rectangle' | 'ellipse';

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
