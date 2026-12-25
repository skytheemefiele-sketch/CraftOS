const ascii=(s:string)=>Uint8Array.from(s,c=>c.charCodeAt(0));
const u24=(n:number)=>Uint8Array.of(n&255,(n>>8)&255,(n>>16)&255);
const u32=(n:number)=>Uint8Array.of(n&255,(n>>8)&255,(n>>16)&255,(n>>>24)&255);
function join(parts:Uint8Array[]):Uint8Array {
  const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let pos=0;
  for(const p of parts){out.set(p,pos);pos+=p.length;}return out;
}
function chunk(tag:string,data:Uint8Array):Uint8Array {
  return join([ascii(tag),u32(data.length),data,...(data.length%2?[Uint8Array.of(0)]:[])]);
}
const tag=(a:Uint8Array,i:number)=>String.fromCharCode(...a.slice(i,i+4));
const read32=(a:Uint8Array,i:number)=>(a[i]|a[i+1]<<8|a[i+2]<<16|a[i+3]<<24)>>>0;
/** Mux independently encoded full-canvas WebP images into an animated WebP.
 * Input frames must have identical dimensions; each is a standalone WebP.
 */
export async function encodeAnimatedWebp(frames:Blob[],width:number,height:number,fps:number):Promise<Blob>{
  if(!frames.length||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>16383||height>16383||!Number.isFinite(fps)||fps<=0)throw new Error('Invalid WebP dimensions or frame rate');
  const duration=Math.max(1,Math.min(0xffffff,Math.round(1000/fps)));
  const parts:Uint8Array[]=[];let alpha=false;
  for(const frame of frames){
    const a=new Uint8Array(await frame.arrayBuffer());
    if(a.length<12||tag(a,0)!=='RIFF'||tag(a,8)!=='WEBP'||read32(a,4)+8!==a.length)throw new Error('Browser did not produce WebP');
    const payload:Uint8Array[]=[];let image=false;
    for(let i=12;i+8<=a.length;){
      const name=tag(a,i),size=read32(a,i+4),end=i+8+size+(size%2);
      if(end>a.length)throw new Error('Invalid WebP chunk');
      if(name==='ALPH'||name==='VP8 '||name==='VP8L'){
        payload.push(a.slice(i,end));if(name==='VP8 '||name==='VP8L')image=true;
        if(name==='ALPH'||(name==='VP8L'&&size>=5&&(a[i+12]&0x10)))alpha=true;
      }
      if(name==='VP8X'&&size>=10&&(a[i+8]&0x10))alpha=true;
      i=end;
    }
    if(!image)throw new Error('Missing WebP image');
    // No blending: each full-frame image replaces the previous frame.
    parts.push(chunk('ANMF',join([u24(0),u24(0),u24(width-1),u24(height-1),u24(duration),Uint8Array.of(2),...payload])));
  }
  const vp8x=chunk('VP8X',join([Uint8Array.of(0x02|(alpha?0x10:0),0,0,0),u24(width-1),u24(height-1)]));
  const anim=chunk('ANIM',Uint8Array.of(0,0,0,0,0,0));
  const body=join([ascii('WEBP'),vp8x,anim,...parts]);
  return new Blob([ascii('RIFF'),u32(body.length),body],{type:'image/webp'});
}
export function canvasWebp(canvas:HTMLCanvasElement):Promise<Blob>{
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob&&blob.type==='image/webp'?resolve(blob):reject(new Error('WebP encoding is not supported by this browser')),'image/webp',0.9));
}
