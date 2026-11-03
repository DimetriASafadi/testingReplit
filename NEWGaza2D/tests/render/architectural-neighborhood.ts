/** Actual CityScene plot renderer, isolated state, no storage or gameplay writes.
 * Review adjacent catalog types in a real district, not separate thumbnails. */
import Phaser from 'phaser';
import { CityScene } from '../../src/scenes/CityScene';
import { builtKey,sprUrl,GROUND_KEYS,groundUrl } from '../../src/realart';
import type { Plot } from '../../src/model';
import { preloadFarmCanopies } from '../../src/farm-canopies';
import { newGame } from '../../src/engine';
import { roadsFor } from '../../src/roads';
import { cityLayout } from '../../src/city-layout';
import { roundRect } from '../../src/ground';
import { SiteAnimation } from '../../src/site-animation';
import { ART_SC } from '../../src/art-scale';
const state=newGame(Date.now()),district=state.districts[0];
state.currentDistrict=district.id;
district.difficultyChosen=true;
const xs=[...new Set(district.plots.map(p=>p.x))].sort((a,b)=>a-b).slice(0,4);
const ys=[...new Set(district.plots.map(p=>p.y))].sort((a,b)=>a-b).slice(0,4);
const reviewParams=new URLSearchParams(location.search);
// ?desal: desalination plant in all four faces, its three bespoke build stages,
// beside the warehouse (equipment_store) and recycler for scale comparison.
const desal=reviewParams.has('desal');
// ?stages: identity contact sheet. Columns = 0/25/55/85/100% (100 = built), rows = varied types and faces.
const stages=reviewParams.has('stages');
const STAGE_PROG=[0,.25,.55,.85,1];
// ?agriculture[&prog=0..1]: crops/trees/herd/park; columns 0/30/60/90/100% unless prog fixes all.
const agri=reviewParams.has('agriculture');const AG_PROG=reviewParams.has('prog')?Number(reviewParams.get('prog')):null;
// ?traditional[&close]: Gaza 3-storey trad in all four faces + begin/middle/finish,
// beside apt4 / h6 / medium house / villa at the same world scale.
const trad=reviewParams.has('traditional');
const TRAD_PROG=[1,1,1,1, .05,.45,.85,1, 1,1,1,1, .05,.45,.85,1];
const ids=trad?[
  'traditional_housing','traditional_housing','traditional_housing','traditional_housing',
  'traditional_housing','traditional_housing','traditional_housing','housing_4',
  'housing_6','medium_house','villa','housing_4',
  'traditional_housing','traditional_housing','traditional_housing','traditional_housing',
]:agri?[
  'wheat','corn','vegetables','strawberry',
  'olive','citrus','palms','grapes',
  'protective_trees','ornamental_trees','cattle','zoo',
  'recreation_park','wheat','olive','cattle',
]:stages?[
  'housing_tower','water_treatment','school','wheat',
  'modern_mall','recreation_park','olive','steel',
  'villa','hospital','zoo','food_factory',
  'housing_6','mosque','cafe','water_treatment',
]:desal?[
  'water_treatment','water_treatment','water_treatment','water_treatment',
  'water_treatment','water_treatment','water_treatment','equipment_store',
  'recycling','water_treatment','equipment_store','recycling',
  'cement','steel','work','glass',
]:reviewParams.has('campus')?[
  // ?campus: small-footprint factories whose parcels carry annex halls and
  // stock zones; ?face=N rotates them all to check rotation fit.
  'food_factory','drinks_factory','juice_factory','wood_factory',
  'work','food_factory','drinks_factory','juice_factory',
  'wood_factory','work','equipment_store','recycling',
  'glass','cement','steel','asphalt',
]:reviewParams.has('industry')?[
  'equipment_store','water_treatment','recycling','cement',
  'glass','steel','asphalt','food_factory',
  'drinks_factory','juice_factory','wood_factory','work',
  'traditional_housing','housing_6','villa','small_house',
]:reviewParams.has('farms')?[
  'housing_tower','housing_6','medium_house','palms',
  'olive','citrus','protective_trees','ornamental_trees',
  'wheat','corn','vegetables','strawberry',
  'cattle','grapes','villa','small_house',
]:[
  'housing_tower','modern_housing','housing_6','housing_4',
  'traditional_housing','medium_house','villa','housing_complex',
  'school','hospital','western_food','cafe',
  'small_house','tourist_villa','mosque','recreation_park',
];
district.plots=district.plots.filter(p=>xs.includes(p.x)&&ys.includes(p.y));
district.plots.sort((a,b)=>a.y-b.y||a.x-b.x).forEach((p,i)=>{
  p.status='built';p.buildingId=ids[i%ids.length];p.orientation=(Number(reviewParams.get('face'))||0) as 0|1|2|3;
  if(stages){
    p.orientation=((i*3)%4) as 0|1|2|3;
    const prog=STAGE_PROG[(i+Math.floor(i/4))%5];
    if(prog<1){const dur=60000000;p.status='building';p.startedAt=Date.now()-dur*prog;p.endsAt=p.startedAt+dur;}
  }
  if(agri){
    p.orientation=(i%4) as 0|1|2|3;
    const prog=AG_PROG??[0,.3,.6,.9,1][(i+Math.floor(i/4))%5];
    if(prog<1){const dur=60000000;p.status='building';p.startedAt=Date.now()-dur*prog;p.endsAt=p.startedAt+dur;}
  }
  if(trad){
    p.orientation=(i<4?i:i>=12?i-12:0) as 0|1|2|3;
    const prog=TRAD_PROG[i];
    if(prog<1){const dur=60000000;p.status='building';p.startedAt=Date.now()-dur*prog;p.endsAt=p.startedAt+dur;}
  }
  if(desal){
    if(i<4)p.orientation=i as 0|1|2|3;
    const prog=[0,0,0,0,.3,.55,.8][i];
    if(prog){const dur=60000000;p.status='building';p.startedAt=Date.now()-dur*prog;p.endsAt=p.startedAt+dur;}
  }
});
district.pavedRoads=roadsFor(district.id).map(r=>r.id);
const width=window.innerWidth,height=window.innerHeight;
const cx=(xs[0]+xs.at(-1)!)/2+1,cy=(ys[0]+ys.at(-1)!)/2+1;
const camera=()=>{
  const scene=game.scene.getScene('city') as CityScene;
  const span=(xs.at(-1)!-xs[0]+ys.at(-1)!-ys[0]+4)*64;
  if(new URLSearchParams(location.search).has('close')){
    const x=width<600?xs[1]+1:(xs[0]+xs[1])/2+1,y=reviewParams.has('industry')||reviewParams.has('campus')?ys[0]+1:width<600?ys[1]+1:(ys[1]+ys[2])/2+1;
    scene.cameras.main.centerOn((x-y)*64,(x+y)*32-15).setZoom(width<600?1.65:1.25);
  }else scene.cameras.main.centerOn((cx-cy)*64,(cx+cy)*32-35)
    .setZoom(width<600?.7:Math.min(.8,(width-30)/span));
  document.documentElement.dataset.ready='true';
  document.getElementById('loading')?.remove();
};
class ReviewCity extends CityScene{
  preload(){
    const keys=new Set([...district.plots.map(p=>builtKey(p.buildingId,p.orientation)),'orn_front','citrus_front','olive_front',]);
    for(const key of keys)this.load.image('s:'+key,sprUrl(key));
    for(const key of GROUND_KEYS)this.load.image('g:'+key,groundUrl(key));
    preloadFarmCanopies(this);
  }
  create(){
    // Render only the measured neighborhood. Use the real plot/yard/shadow
    // implementation without unrelated terrain generation or life simulation.
    this.hooks=this.registry.get('hooks');
    const graphics=this.add.graphics().setDepth(-300000);
    const iso=(a:number,b:number)=>new Phaser.Math.Vector2((a-b)*64,(a+b)*32);
    const quad=(a:number,b:number,c:number,d:number)=>{
      graphics.fillStyle(0x39433f).fillPoints([iso(a,b),iso(c,b),iso(c,d),iso(a,d)],true);
      graphics.lineStyle(1.5,0xc8beab).strokePoints([iso(a,b),iso(c,b),iso(c,d),iso(a,d)],true);
    };
    for(let i=0;i<3;i++){
      quad(xs[i]+2,ys[0]-.35,xs[i+1],ys.at(-1)!+2.35);
      quad(xs[0]-.35,ys[i]+2,xs.at(-1)!+2.35,ys[i+1]);
    }
    // Use the production block kerb dimensions/rounded corners, not only broad
    // rectangular roads: the previous overview concealed farmland overhang.
    for(const block of cityLayout(district.id).blocks){
      const points=roundRect(block.x0+.12,block.y0+.12,block.x1-.12,block.y1-.12,.2).map(([x,y])=>iso(x,y));
      graphics.fillStyle(0xa89f8e).fillPoints(points,true)
        .lineStyle(1.3,0xc3b8a2).strokePoints(points,true);
    }
    const actual=this as unknown as {syncPlot(p:Plot,now:number):void};
    for(const p of district.plots)actual.syncPlot(p,Date.now());
    if(stages||agri||trad){ // real pooled crews/cranes for the building plots
      const workers=new SiteAnimation(this,(a,b)=>({x:(a-b)*64,y:(a+b)*32}),ART_SC);
      workers.update(district.plots,Date.now());
      if(agri)this.events.on('update',()=>workers.update(district.plots,Date.now()));
    }
    camera();
  }
}
const game=new Phaser.Game({
  type:Phaser.CANVAS,width,height,parent:'render',backgroundColor:'#998b75',
  scene:[ReviewCity],banner:false,audio:{noAudio:true},
  callbacks:{preBoot:g=>g.registry.set('hooks',{
    getState:()=>state,onSelect:()=>{},onCamera:()=>{},
    onWorldState:(phase:string)=>{if(phase==='ready')camera();},
  })},
});
