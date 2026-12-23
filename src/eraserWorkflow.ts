import type { SceneStroke } from './rig';
import { resampleStroke } from './drawing';

export type EraserSettings = { size:number; hardness:number; opacity:number; tip:'round'|'square'; pressure:boolean };

// Work in canvas pixels so the brush footprint is independent of document aspect ratio.
export function eraseVectorStroke(stroke:SceneStroke, point:{x:number;y:number}, width:number, height:number, settings:EraserSettings, mode:'stroke'|'segment', pressure=1):SceneStroke[] {
  if(!stroke.points.length||width<=0||height<=0)return [stroke];
  const radius=Math.max(0.5,settings.size/2*(settings.pressure?Math.max(0.1,Math.min(1,pressure)):1));
  const limit=radius+stroke.width/2;
  const pixel=stroke.points.map(p=>({...p,x:p.x*width,y:p.y*height}));
  const samples=resampleStroke(pixel,Math.max(0.5,Math.min(3,limit/5)));
  const strength=(p:{x:number;y:number})=>{
    const dx=Math.abs(p.x-point.x*width),dy=Math.abs(p.y-point.y*height);
    const d=settings.tip==='square'?Math.max(dx,dy):Math.hypot(dx,dy);
    if(d>=limit)return 0;
    const inner=limit*Math.max(0,Math.min(1,settings.hardness));
    const falloff=d<=inner?1:(limit-d)/Math.max(0.001,limit-inner);
    return Math.max(0,Math.min(1,settings.opacity*falloff));
  };
  if(!samples.some(p=>strength(p)>0))return [stroke];
  const opacity=stroke.opacity??1;
  if(mode==='stroke'){
    const amount=Math.max(...samples.map(strength));
    return amount>=0.99?[]:[{...stroke,opacity:opacity*(1-amount)}];
  }
  const result:SceneStroke[]=[];
  let run:typeof samples=[], lastLevel=-1;
  const flush=()=>{if(run.length){result.push({...stroke,opacity:opacity*(1-lastLevel/8),points:run.map(p=>({...p,x:p.x/width,y:p.y/height,handleIn:undefined,handleOut:undefined}))});run=[];}};
  for(let i=0;i<samples.length;i++){
    const level=Math.round(strength(samples[i])*8);
    if(level!==lastLevel){
      if(run.length&&level<8)run.push(samples[i]);
      flush();lastLevel=level;
      if(level<8&&i>0)run.push(samples[i-1]);
    }
    if(level<8)run.push(samples[i]);
  }
  flush();
  return result;
}
