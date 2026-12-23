export type PixelPoint = { x: number; y: number };

function simplify(points: PixelPoint[], tolerance: number): PixelPoint[] {
  if (points.length <= 3) return points;
  const first = points[0], last = points[points.length - 1];
  const dx = last.x - first.x, dy = last.y - first.y;
  const length2 = dx * dx + dy * dy || 1;
  let best = -1, bestDistance = tolerance * tolerance;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const t = Math.max(0, Math.min(1, ((p.x-first.x)*dx+(p.y-first.y)*dy)/length2));
    const ex = p.x-(first.x+t*dx), ey = p.y-(first.y+t*dy), d = ex*ex+ey*ey;
    if (d > bestDistance) { bestDistance = d; best = i; }
  }
  if (best < 0) return [first, last];
  return [...simplify(points.slice(0,best+1),tolerance).slice(0,-1), ...simplify(points.slice(best),tolerance)];
}

/** Extracts simplified outline paths from dark connected components in a scan. */
export function traceScanContours(data: ImageData, threshold: number, maxComponents = 160): PixelPoint[][] {
  const { width, height, data: pixels } = data;
  const total = width * height, mask = new Uint8Array(total), seen = new Uint8Array(total);
  for (let i=0;i<total;i++) {
    const p=i*4, gray=pixels[p]*.299+pixels[p+1]*.587+pixels[p+2]*.114;
    mask[i]=gray<threshold && pixels[p+3]>40 ? 1 : 0;
  }
  const contours: PixelPoint[][]=[];
  const queue=new Int32Array(total);
  for(let seed=0;seed<total && contours.length<maxComponents;seed++) {
    if(!mask[seed]||seen[seed]) continue;
    let head=0,tail=0;queue[tail++]=seed;seen[seed]=1;
    const boundary:PixelPoint[]=[];let area=0;
    while(head<tail) {
      const index=queue[head++],x=index%width,y=Math.floor(index/width);area++;
      let edge=false;
      for(let oy=-1;oy<=1;oy++) for(let ox=-1;ox<=1;ox++) {
        if(!ox&&!oy)continue;const nx=x+ox,ny=y+oy;
        if(nx<0||ny<0||nx>=width||ny>=height){edge=true;continue;}
        const ni=ny*width+nx;
        if(!mask[ni])edge=true;
        else if(!seen[ni]){seen[ni]=1;queue[tail++]=ni;}
      }
      if(edge)boundary.push({x,y});
    }
    if(area<5||boundary.length<4)continue;
    const cx=boundary.reduce((s,p)=>s+p.x,0)/boundary.length,cy=boundary.reduce((s,p)=>s+p.y,0)/boundary.length;
    boundary.sort((a,b)=>Math.atan2(a.y-cy,a.x-cx)-Math.atan2(b.y-cy,b.x-cx));
    const sampled=boundary.filter((_,i)=>i%Math.max(1,Math.floor(boundary.length/240))===0);
    const closed=[...sampled,sampled[0]];
    const path=simplify(closed,1.6);
    if(path.length>=3)contours.push(path);
  }
  return contours;
}
