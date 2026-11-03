/** Isolated geometry review using the production junction layout, lamp art and completion gate. */
import { cityLayout } from '../../src/city-layout';
import { intersectionLampSpots, streetLightsOn } from '../../src/street-lighting';
import { U } from '../../src/art';
const q = new URLSearchParams(location.search), layout = cityLayout(q.get('district') ?? 'zeitoun');
const complete = q.get('state') === 'complete';
const on = streetLightsOn([{id:'power',status:complete ? 'complete' : 'building'}]);
const cv = document.createElement('canvas'), ctx = cv.getContext('2d')!;
cv.width = innerWidth; cv.height = innerHeight; document.body.append(cv);
const label = document.createElement('p');
label.textContent = `شبكة الكهرباء: ${complete ? 'مكتملة' : 'قيد الإنشاء'} — الأعمدة الظاهرة: ${on ? intersectionLampSpots(layout).length : 0}`;
label.style.cssText = 'position:fixed;inset:8px 8px auto;margin:0;padding:12px;background:#102b46;color:white;direction:rtl;font:16px system-ui';
document.body.append(label);
const lamp = new Image(); lamp.src = `${import.meta.env.BASE_URL}art/life/streetlamp.webp?v=2`;
await lamp.decode();
const zoom = Number(q.get('zoom') ?? 1), cx = layout.roadX[2], cy = layout.roadY[2];
const xy = (x:number,y:number):[number,number] => [innerWidth/2+((x-y)-(cx-cy))*U*zoom,innerHeight/2+((x+y)-(cx+cy))*U/2*zoom];
const box = (x0:number,y0:number,x1:number,y1:number,color:string) => {
  ctx.fillStyle = color; ctx.beginPath();
  [[x0,y0],[x1,y0],[x1,y1],[x0,y1]].forEach(([x,y],i) => { const p=xy(x,y); i ? ctx.lineTo(...p) : ctx.moveTo(...p); });
  ctx.closePath(); ctx.fill();
};
ctx.fillStyle = '#b3aa94'; ctx.fillRect(0,0,cv.width,cv.height);
for(const half of [.60,.43]) {
  const color=half===.60?'#cfc6af':'#394348';
  for(const x of layout.roadX) box(x-half,-1,x+half,layout.extent+.5,color);
  for(const y of layout.roadY) box(-1,y-half,layout.extent+.5,y+half,color);
}
if(on) for(const [x,y] of intersectionLampSpots(layout).sort((a,b)=>a[0]+a[1]-b[0]-b[1])) {
  const p=xy(x,y), w=lamp.width*.34*zoom,h=lamp.height*.34*zoom;
  ctx.drawImage(lamp,p[0]-w*.508,p[1]-h*.88,w,h);
}
document.body.dataset.ready='1';
console.log('junction lamp fixture',complete?'complete':'building','visible',on?intersectionLampSpots(layout).length:0);
