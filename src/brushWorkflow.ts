export type BrushKind='draw'|'pencil'|'sketch';
export type BrushSettings={color:string;width:number;smoothing:number;opacity:number;gamma:number;start:number;end:number;preset:'ink'|'marker'|'fine'|'custom';lag:number;sizeSpace:'document'|'screen';spacing:number;tip:'round'|'square';texture:number};
export const defaultBrush:BrushSettings={color:'#ff5ca8',width:3,smoothing:25,opacity:1,gamma:1,start:0,end:0,preset:'ink',lag:0,sizeSpace:'document',spacing:0,tip:'round',texture:0};
export const brushDefaults=():Record<BrushKind,BrushSettings>=>({draw:{...defaultBrush},pencil:{...defaultBrush,width:2},sketch:{...defaultBrush,width:5,opacity:0.6}});
export function parseBrush(value:unknown, fallback:BrushSettings=defaultBrush):BrushSettings{
  if(!value||typeof value!=='object')throw new Error('Invalid brush preset');
  const v=value as Record<string,unknown>;
  const n=(key:string,min:number,max:number)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):fallback[key as keyof BrushSettings] as number;
  return {color:typeof v.color==='string'&&/^#[0-9a-f]{6}$/i.test(v.color)?v.color:fallback.color,width:n('width',1,24),smoothing:n('smoothing',0,100),opacity:n('opacity',0.05,1),gamma:n('gamma',0.25,3),start:n('start',0,1),end:n('end',0,1),lag:n('lag',0,0.9),sizeSpace:v.sizeSpace==='screen'?'screen':'document',spacing:n('spacing',0,1),tip:v.tip==='square'?'square':'round',texture:n('texture',0,1),preset:v.preset==='ink'||v.preset==='marker'||v.preset==='fine'||v.preset==='custom'?v.preset:fallback.preset};
}
export function stabilizedPoint<T extends {x:number;y:number}>(previous:T|undefined,next:T,lag:number):T{
  const factor=Math.max(0,Math.min(0.9,lag));
  return previous?{...next,x:previous.x*factor+next.x*(1-factor),y:previous.y*factor+next.y*(1-factor)}:next;
}
export function documentBrushWidth(width:number,zoom:number,space:'document'|'screen'):number{
  return space==='screen'?width/Math.max(0.25,zoom/100):width;
}
