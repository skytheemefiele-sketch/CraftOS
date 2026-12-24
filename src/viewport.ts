import type { Vec2 } from './rig';

export type ViewportRect = { left: number; top: number; width: number; height: number };

function rotate(x:number,y:number,degrees:number):Vec2 {
  const a=degrees*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);
  return {x:x*cos-y*sin,y:x*sin+y*cos};
}

export function screenToDocument(clientX:number,clientY:number,rect:ViewportRect,zoom:number,pan:Vec2,rotation=0):Vec2 {
  const scale=Math.max(0.01,zoom/100);
  const local=rotate(clientX-rect.left-pan.x-rect.width/2,clientY-rect.top-pan.y-rect.height/2,-rotation);
  return {x:0.5+local.x/(rect.width*scale),y:0.5+local.y/(rect.height*scale)};
}

export function zoomAtPoint(rect:ViewportRect,clientX:number,clientY:number,currentZoom:number,nextZoom:number,pan:Vec2,rotation=0):Vec2 {
  const ratio=Math.max(0.01,nextZoom/100)/Math.max(0.01,currentZoom/100);
  const x=clientX-rect.left-rect.width/2,y=clientY-rect.top-rect.height/2;
  return {x:x-(x-pan.x)*ratio,y:y-(y-pan.y)*ratio};
}
