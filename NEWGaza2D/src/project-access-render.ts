import type { AccessSeg } from './project-site-layout';
type Pt=[number,number];
/** Baked once on a project state transition; no per-frame painting/texture work. */
export function paintPavedAccess(c:CanvasRenderingContext2D,segs:readonly AccessSeg[],project:(x:number,y:number)=>Pt){
  const polygon=(s:AccessSeg,grow:number)=>{
    let x0=Math.min(s.a[0],s.b[0])-s.half-grow,x1=Math.max(s.a[0],s.b[0])+s.half+grow;
    let y0=Math.min(s.a[1],s.b[1])-s.half-grow,y1=Math.max(s.a[1],s.b[1])+s.half+grow;
    // At the city mouth only asphalt enters the junction: a shoulder across
    // the avenue reads as a broken road/step. Other joins share the full union.
    if(grow && s.kind==='link')y0=s.a[1]+.35;
    if(grow && s.kind==='branch')x0=s.a[0]+.35;
    c.beginPath();[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].forEach(([x,y],i)=>{const p=project(x,y);if(i)c.lineTo(...p);else c.moveTo(...p);});c.closePath();c.fill();
  };
  c.save();
  c.fillStyle='#b4aa96';for(const s of segs)polygon(s,.055);
  c.fillStyle='#3e4847';for(const s of segs)polygon(s,0);
  c.strokeStyle='#e3cf99';c.lineWidth=1;c.setLineDash([5,5]);
  for(const s of segs){
    const vertical=s.a[0]===s.b[0],lo=vertical?Math.min(s.a[1],s.b[1]):Math.min(s.a[0],s.b[0]),hi=vertical?Math.max(s.a[1],s.b[1]):Math.max(s.a[0],s.b[0]);
    let spans:[number,number][]=[[lo+.4,hi-.4]];
    for(const cross of segs.filter(o=>(o.a[0]===o.b[0])!==vertical)){
      const at=vertical?cross.a[1]:cross.a[0],fixed=vertical?s.a[0]:s.a[1];
      const a=vertical?Math.min(cross.a[0],cross.b[0]):Math.min(cross.a[1],cross.b[1]),b=vertical?Math.max(cross.a[0],cross.b[0]):Math.max(cross.a[1],cross.b[1]);
      if(fixed<a-.001||fixed>b+.001)continue;
      const keep=cross.half+.15;
      spans=spans.flatMap(([a,b]):[number,number][]=>b<=at-keep||a>=at+keep?[[a,b]]:[[a,Math.min(b,at-keep)],[Math.max(a,at+keep),b]]);
    }
    for(const [lo,hi] of spans)if(hi>lo){
      const a=project(vertical?s.a[0]:lo,vertical?lo:s.a[1]),b=project(vertical?s.a[0]:hi,vertical?hi:s.a[1]);
      c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
    }
  }
  c.restore();
}
