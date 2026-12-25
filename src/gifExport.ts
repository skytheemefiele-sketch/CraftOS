/** GIF89a encoder using a fixed RGB332 palette and bounded 9-bit LZW blocks.
 * Frames are opaque; transparent export is deliberately not supported.
 */
export function encodeGif(frames: Uint8ClampedArray[], width:number, height:number, fps:number): Blob {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>65535||height>65535||!Number.isFinite(fps)||fps<=0||!frames.length) throw new Error('Invalid GIF dimensions or frame rate');
  if(frames.some(f=>f.length!==width*height*4)) throw new Error('Invalid GIF frame size');
  const parts:Uint8Array[]=[];
  const word=(n:number)=>[n&255,(n>>8)&255];
  const ascii=(s:string)=>Array.from(s,c=>c.charCodeAt(0));
  const header=[...ascii('GIF89a'),...word(width),...word(height),0xf7,0,0];
  for(let i=0;i<256;i++)header.push(Math.round(((i>>5)&7)*255/7),Math.round(((i>>2)&7)*255/7),Math.round((i&3)*255/3));
  header.push(0x21,0xff,0x0b,...ascii('NETSCAPE2.0'),3,1,0,0,0);
  parts.push(Uint8Array.from(header));
  const delay=Math.max(1,Math.min(65535,Math.round(100/fps)));
  for(const frame of frames){
    const bytes:number[]=[];let bits=0,buffer=0;
    const emit=(code:number)=>{buffer|=code<<bits;bits+=9;while(bits>=8){bytes.push(buffer&255);buffer>>>=8;bits-=8;}};
    // Clear before the dictionary reaches the 10-bit boundary.
    for(let i=0;i<frame.length;i+=4){
      if((i/4)%200===0)emit(256);
      emit((frame[i]&0xe0)|((frame[i+1]&0xe0)>>3)|(frame[i+2]>>6));
    }
    emit(257);if(bits)bytes.push(buffer&255);
    const blocks:number[]=[0x21,0xf9,4,4,...word(delay),0,0,0x2c,0,0,0,0,...word(width),...word(height),0,8];
    parts.push(Uint8Array.from(blocks));
    for(let i=0;i<bytes.length;i+=255){const block=bytes.slice(i,i+255);parts.push(Uint8Array.of(block.length),Uint8Array.from(block));}
    parts.push(Uint8Array.of(0));
  }
  parts.push(Uint8Array.of(0x3b));
  return new Blob(parts as BlobPart[],{type:'image/gif'});
}
