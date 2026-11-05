import type { AccessSeg } from './project-site-layout';
type Pt=[number,number];
/** Baked once on a project state transition; no per-frame painting/texture work. */
export function paintPavedAccess(c:CanvasRenderingContext2D,segs:readonly AccessSeg[],project:(x:number,y:number)=>Pt){
  const polygon=(s:AccessSeg,grow:number)=>{
    const x0=Math.min(s.a[0],s.b[0])-s.half-grow,x1=Math.max(s.a[0],s.b[0])+s.half+grow;
    const y0=Math.min(s.a[1],s.b[1])-s.half-grow,y1=Math.max(s.a[1],s.b[1])+s.half+grow;
    c.beginPath();[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].forEach(([x,y],i)=>{const p=project(x,y);if(i)c.lineTo(...p);else c.moveTo(...p);});c.closePath();c.fill();
  };
  c.save();
  c.fillStyle='#b4aa96';for(const s of segs)polygon(s,.055);
  c.fillStyle='#3e4847';for(const s of segs)polygon(s,0);
  c.strokeStyle='#e3cf99';c.lineWidth=1;c.setLineDash([5,5]);
  for(const s of segs){const a=project(...s.a),b=project(...s.b);c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();}
  c.restore();
}
