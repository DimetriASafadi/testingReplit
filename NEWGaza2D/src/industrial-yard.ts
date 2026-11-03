// Industrial campus contents baked into a shared ground texture, never live
// vehicles or per-plant scene objects. Ground positions rotate with the lot;
// verticals and the sun (shadows fall to +x/+y) do not.
import { U } from './art';
import { YARD_W } from './lot-geometry';
import { industrialKit,industrialZones,MAX_YARD_HEIGHT,type IndustrialZone } from './industrial-layout';
type Pt=[number,number];
const pr=([u,v]:Pt,z=0):Pt=>[YARD_W/2+(u-v)*U,380+(u+v)*U/2-z];

export function drawIndustrialYard(x:CanvasRenderingContext2D,m:(p:Pt)=>Pt,id:string,radius:number,edge:number){
  const kit=industrialKit(id),zones=industrialZones(radius,edge,kit);
  const H=(h:number)=>Math.min(MAX_YARD_HEIGHT,h);
  const point=(u:number,v:number,z=0)=>pr(m([u,v]),z);
  const poly=(pts:Pt[],color:string,stroke='rgba(67,66,55,.38)')=>{
    x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();x.fillStyle=color;x.fill();
    if(stroke){x.strokeStyle=stroke;x.lineWidth=.65;x.stroke();}
  };
  const line=(a:Pt,b:Pt,color:string,w=1)=>{x.strokeStyle=color;x.lineWidth=w;x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();};
  const rect=(u0:number,v0:number,u1:number,v1:number,z=0):Pt[]=>[point(u0,v0,z),point(u1,v0,z),point(u1,v1,z),point(u0,v1,z)];
  // Draw list sorted back-to-front by rotated ground depth.
  const items:{d:number;f:()=>void}[]=[];
  const at=(u:number,v:number,f:()=>void)=>{const p=m([u,v]);items.push({d:p[0]+p[1],f});};
  const box=(u:number,v:number,w:number,d:number,h:number,color:string,top:string,shade=true)=>{
    h=H(h);
    const ground:Pt[]=[[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]];
    const a=ground.map(p=>pr(m(p))),b=ground.map(p=>pr(m(p),h));
    if(shade)poly(a.map(p=>[p[0]+h*.35,p[1]+h*.22] as Pt),'rgba(36,35,29,.17)','');
    for(let i=0;i<4;i++){
      const j=(i+1)%4,aa=m(ground[i]),bb=m(ground[j]);
      if(bb[1]-aa[1]+aa[0]-bb[0]>0)poly([a[i],a[j],b[j],b[i]],color);
    }
    poly(b,top);
  };
  const tank=(u:number,v:number,s:number,h:number,body='#b4bbb0',cap='#a5b3aa')=>{
    h=H(h);const [px,py]=point(u,v),rx=s*U*.70,ry=rx*.48;
    x.fillStyle='rgba(36,39,34,.18)';x.beginPath();x.ellipse(px+h*.3,py+h*.18,rx+2,ry+1,0,0,7);x.fill();
    const g=x.createLinearGradient(px-rx,0,px+rx,0);g.addColorStop(0,'#747d77');g.addColorStop(.4,body);g.addColorStop(1,'#66766f');
    x.fillStyle=g;x.fillRect(px-rx,py-h,2*rx,h);x.beginPath();x.ellipse(px,py,rx,ry,0,0,7);x.fill();
    x.fillStyle=cap;x.beginPath();x.ellipse(px,py-h,rx,ry,0,0,7);x.fill();
    x.strokeStyle='#687970';x.lineWidth=.7;
    for(const z of [h*.33,h*.66]){x.beginPath();x.ellipse(px,py-z,rx,ry,0,0,Math.PI);x.stroke();}
  };
  const pile=(u:number,v:number,s:number,h:number,lit:string,dark:string)=>{
    h=H(h);
    const base=Array.from({length:10},(_,i)=>point(u+Math.cos(i/10*Math.PI*2)*s*.5,v+Math.sin(i/10*Math.PI*2)*s*.45));
    poly(base,dark);
    // Sun from the upper left in screen space: west-facing slopes are lit.
    const peak=point(u,v,h);
    for(let i=0;i<10;i++){const a=base[i],b=base[(i+1)%10];poly([a,b,peak],(a[0]+b[0])/2<peak[0]?lit:dark,'');}
  };
  // Lay a grid of cells along a zone, leaving a forklift aisle round the edge.
  const cells=(z:IndustrialZone,cell:number,f:(u:number,v:number,su:number,sv:number,i:number)=>void)=>{
    const p=.04,du=z.u1-z.u0-2*p,dv=z.v1-z.v0-2*p;
    const nu=Math.max(1,Math.round(du/cell)),nv=Math.max(1,Math.round(dv/cell));
    const su=du/nu,sv=dv/nv;let i=0;
    for(let a=0;a<nu;a++)for(let b=0;b<nv;b++){
      const u=z.u0+p+su*(a+.5),v=z.v0+p+sv*(b+.5),k=i++;at(u,v,()=>f(u,v,su,sv,k));
    }
  };
  // Low single-storey annex: corrugated roof, roller doors and a dock apron.
  const hall=(z:IndustrialZone,wall:string,roof:string)=>{
    const p=.05,u0=z.u0+p,u1=z.u1-p,v0=z.v0+p,v1=z.v1-p;
    const um=(u0+u1)/2,vm=(v0+v1)/2,w=u1-u0,d=v1-v0,h=11;
    at(um,vm,()=>{
      box(um,vm,w,d,h,wall,roof);
      // roof ribs along the long axis
      const long=w>d;
      for(let t=.1;t<.95;t+=.1){
        const a=long?point(u0+w*t,v0,h):point(u0,v0+d*t,h),b=long?point(u0+w*t,v1,h):point(u1,v0+d*t,h);
        line(a,b,'rgba(80,86,78,.35)',.6);
      }
      // roller doors on whichever long face is visible; doors stay human/truck scale
      const n=Math.max(1,Math.floor((long?w:d)/.32));
      for(let i=0;i<n;i++){
        const c=(i+.5)/n,s=.07;
        const face:Pt[][]=long?[[[u0+w*c-s,v1],[u0+w*c+s,v1]],[[u0+w*c-s,v0],[u0+w*c+s,v0]]]
          :[[[u1,v0+d*c-s],[u1,v0+d*c+s]],[[u0,v0+d*c-s],[u0,v0+d*c+s]]];
        for(const [a,b] of face){
          const A=pr(m(a)),B=pr(m(b));
          // visible only when the face points toward the viewer
          const nrm=long?(a[1]===v1?[0,1]:[0,-1]):(a[0]===u1?[1,0]:[-1,0]);
          const q=m([nrm[0],nrm[1]]);if(q[0]+q[1]<=0)continue;
          poly([A,B,[B[0],B[1]-8],[A[0],A[1]-8]],'#6d726a','rgba(50,52,46,.5)');
          for(let k=2;k<8;k+=2)line([A[0],A[1]-k],[B[0],B[1]-k],'rgba(150,152,140,.5)',.5);
        }
      }
    });
  };
  // Shallow drainage channels and white service markings use actual lot axes.
  for(const u of [-edge+.07,edge-.07])line(point(u,-edge+.12),point(u,edge-.12),'#777e74');
  const lane=Math.max(radius+.02,.52);
  if(lane<edge-.05)for(const u of [-.36,.36])line(point(u,lane),point(u,edge-.05),'#d0c395',1.3);
  // Concrete hardstanding under every working zone, with bay lines.
  for(const z of zones){
    poly(rect(z.u0+.02,z.v0+.02,z.u1-.02,z.v1-.02),z.role==='hall'?'rgba(150,148,134,.55)':'rgba(178,172,152,.5)','rgba(110,106,92,.4)');
  }
  zones.forEach((z,zi)=>{
    const role=z.role;
    if(kit==='water'){
      // Plant art already carries its tanks/manifold: feed-line pipes and
      // valve chambers outside the wall, no extra tanks.
      const long=z.u1-z.u0>z.v1-z.v0,c=long?(z.v0+z.v1)/2:(z.u0+z.u1)/2;
      at(long?z.u0:c,long?c:z.v0,()=>{
        const a=long?point(z.u0+.06,c,1):point(c,z.v0+.06,1),b=long?point(z.u1-.06,c,1):point(c,z.v1-.06,1);
        line(a,b,'#4f7f93',2);line([a[0],a[1]-2],[b[0],b[1]-2],'#7eaabb',.6);
      });
      cells(z,.34,(u,v,su,sv)=>{const s=Math.min(su,sv);box(u,v,s*.34,s*.34,2.2,'#7b8079','#a9ac9f');
        const [cx,cy]=point(u,v,2.2);x.fillStyle='#4c5552';x.beginPath();x.ellipse(cx,cy,s*U*.09,s*U*.045,0,0,7);x.fill();});
      return;
    }
    if(role==='hall'){
      const palette:Record<string,[string,string]>={glass:['#7d8c86','#aab9b0'],aggregate:['#8a8473','#b4ab92'],metal:['#6c7676','#9aa4a0'],
        lumber:['#8a7558','#b9a684'],beverage:['#8c968c','#bdc4b5'],packing:['#8d9384','#bcc0aa'],workers:['#857e6c','#b8ad90'],
        equipment:['#717d73','#9caa9a'],recycling:['#646e59','#8d9576']};
      hall(z,...(palette[kit]??palette.packing));return;
    }
    switch(kit){
      case 'glass':
        // A-frame racks of float-glass sheets plus crated pallets
        cells(z,.30,(u,v,su,sv,i)=>{
          if(i%3===2){box(u,v,su*.6,sv*.6,5,'#8d7a5c','#b9a37a');return;}
          box(u,v,su*.7,sv*.22,2,'#5f6763','#8d9590');
          for(let k=0;k<4;k++){const vv=v-sv*.2+k*sv*.1;
            poly([point(u-su*.32,vv,2),point(u+su*.32,vv,2),point(u+su*.32,vv+sv*.08,14),point(u-su*.32,vv+sv*.08,14)],k%2?'rgba(147,185,180,.85)':'rgba(182,201,187,.85)');}
        });break;
      case 'aggregate':
        // Walled aggregate bins (sand, gravel, bitumen-coated chip) and cement silos
        cells(z,.36,(u,v,su,sv,i)=>{
          if(role==='stock'&&i%3===0){tank(u,v,Math.min(su,sv)*.6,18,'#c3c0b4','#b0ada0');return;}
          const tones=[['#c7b48a','#9b8a66'],['#a9a395','#7d796d'],['#5d5a54','#3f3d39']][i%3];
          box(u-su*.42,v,su*.06,sv*.9,6,'#8f8d80','#b0ad9f');
          pile(u+su*.04,v,Math.min(su,sv)*.8,10,tones[0],tones[1]);
        });break;
      case 'metal':
        // Steel stock: bundled bars and plate stacks on timber bearers
        cells(z,.30,(u,v,su,sv,i)=>{
          const long=su>sv,w=long?su*.85:su*.5,d=long?sv*.5:sv*.85;
          for(let k=0;k<3;k++)box(u,v,w,d,2+k*(i%2?2.4:1.6),'#5b6666','#94a09c',k===0);
          const [a,b]=long?[point(u-w/2,v,7),point(u+w/2,v,7)]:[point(u,v-d/2,7),point(u,v+d/2,7)];
          line(a,b,'#3f4b4a',.7);
        });break;
      case 'lumber':
        // Sawn plank stacks with stickers and stacked log piles
        cells(z,.30,(u,v,su,sv,i)=>{
          if(i%2){
            const [px,py]=point(u,v);const rr=Math.min(su,sv)*U*.11;
            x.fillStyle='rgba(36,35,29,.16)';x.beginPath();x.ellipse(px+4,py+2,rr*4,rr*1.6,0,0,7);x.fill();
            for(let row=0;row<3;row++)for(let k=0;k<4-row;k++){
              const cx=px-rr*(3-row)+k*rr*2,cy=py-rr*(1+row*1.7);
              x.fillStyle='#7a5a39';x.beginPath();x.arc(cx,cy,rr,0,7);x.fill();
              x.fillStyle='#c39d6c';x.beginPath();x.arc(cx-.4,cy-.3,rr*.72,0,7);x.fill();
            }
            return;
          }
          for(let k=0;k<4;k++)box(u,v,su*.8,sv*.55,2+k*2.4,'#84633e','#baa174',k===0);
          for(let k=1;k<4;k++)line(point(u-su*.4,v+sv*.275,k*2.4),point(u+su*.4,v+sv*.275,k*2.4),'#6f5739',.6);
        });break;
      case 'beverage':
      case 'packing':{
        // Process/utility tanks behind, palletised finished goods and a loading pad in front
        const bev=kit==='beverage';
        cells(z,.30,(u,v,su,sv,i)=>{
          if(role==='stock'&&(bev?i%2===0:i%3===0)){tank(u,v,Math.min(su,sv)*.62,17);return;}
          if(role==='loading'&&i%2){box(u,v,su*.7,sv*.7,1,'#9b9684','#c9c2a6');return;}
          for(const [du,dv] of [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]])
            box(u+du*su,v+dv*sv,su*.34,sv*.34,6,bev?'#6f8a86':'#8b7f63',bev?'#a6c0b6':'#c4b48c');
        });break;
      }
      case 'workers':
        cells(z,.32,(u,v,su,sv,i)=>{
          if(i%2)box(u,v,su*.75,sv*.4,4,'#78766a','#b9ad90');
          else{box(u,v,su*.5,sv*.5,7,'#8a7a5b','#bba982');}
        });break;
      default:{
        // Depots: parts racking and skips (equipment) or baled recyclate and bins (recycling)
        const rec=kit==='recycling';
        cells(z,.30,(u,v,su,sv,i)=>{
          if(rec&&i%2){
            for(let k=0;k<2;k++)box(u,v,su*.55,sv*.55,4+k*4,['#7d8a6b','#8d7f68','#6f7d84'][(i+k+zi)%3],['#a8b48e','#b7a88a','#99a8ad'][(i+k+zi)%3],k===0);
            return;
          }
          box(u,v,su*.78,sv*.5,rec?6:11,rec?'#646e59':'#717d73',rec?'#8d9576':'#9caa9a');
          if(!rec)for(const z2 of [4,8])line(point(u-su*.39,v+sv*.25,z2),point(u+su*.39,v+sv*.25,z2),'#c6ba8f',.7);
        });
      }
    }
  });
  items.sort((a,b)=>a.d-b.d).forEach(i=>i.f());
}
