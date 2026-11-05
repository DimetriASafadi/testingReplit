import test from 'node:test';
import assert from 'node:assert/strict';
import { industrialKit,industrialZones,zoneArea,MAX_YARD_HEIGHT,FRONT_LANE,isDepotKit,type IndustrialKit } from '../src/industrial-layout';
import { buildingRenderScale,buildingYardRadius } from '../src/building-footprint';
import manifest from '../src/realistic-manifest.json';

test('desalination plant is calibrated by its control-block storey, comparable to a depot',()=>{
  for(const face of ['front','back','left','right'] as const){
    const water=manifest[`water_${face}`],warehouse=manifest[`equip_${face}`];
    const width=water.ground.w*buildingRenderScale(`water_${face}`,water);
    const depotWidth=warehouse.ground.w*buildingRenderScale(`equip_${face}`,warehouse);
    assert.ok(width>=depotWidth*.8&&width<=depotWidth*1.2,'water facility comparable in width to a depot');
  }
});
const KITS=['water','equipment','recycling','aggregate','metal','glass','lumber','packing','beverage','workers'] as IndustrialKit[];
const edge=.84/.72;
test('industrial zones stay inside the parcel, outside the calibrated core, never overlap',()=>{
  for(const kit of KITS)for(const radius of [.45,.72,1.01,1.1]){
    const r=Math.max(.18,radius-.04),zs=industrialZones(radius,edge,kit);
    zs.forEach((z,i)=>{
      assert.ok(Math.max(-z.u0,z.u1,-z.v0,z.v1)<edge,'inside parcel');
      assert.ok(z.u1<=-r||z.u0>=r||z.v1<=-r||z.v0>=r,`${kit} zone outside core`);
      for(const w of zs.slice(i+1))assert.ok(z.u1<=w.u0+1e-9||w.u1<=z.u0+1e-9||z.v1<=w.v0+1e-9||w.v1<=z.v0+1e-9,'no overlap');
    });
  }
});
test('depots keep both vehicle approaches; factories keep a central receiving lane',()=>{
  for(const kit of KITS)for(const radius of [.45,.72,1.01]){
    for(const z of industrialZones(radius,edge,kit)){
      if(isDepotKit(kit))assert.ok(z.u1<0&&z.v1<0,'depot contents confined to rear quadrant');
      else{
        if(z.u0>0&&z.v1>-radius)assert.ok(z.v0>=FRONT_LANE||z.v1<=-FRONT_LANE,'+u lane clear');
        if(z.v0>0&&z.u1>-radius)assert.ok(z.u0>=FRONT_LANE||z.u1<=-FRONT_LANE,'+v lane clear');
      }
    }
  }
});
const STEMS:[string,string][]=[['glass','glass'],['cement','cement'],['steel','steel'],['asphalt','asphalt'],['food_factory','food_factory'],
  ['drinks','drinks_factory'],['juicef','juice_factory'],['wood','wood_factory'],['work','work'],['equip','equipment_store'],['recycling','recycling'],['water','water_treatment']];
test('every factory campus fills its parcel: plant footprint plus working zones',()=>{
  for(const [stem,id] of STEMS){
    const kit=industrialKit(id),radius=buildingYardRadius(`${stem}_front`),r=Math.max(.18,radius-.04);
    const used=industrialZones(radius,edge,kit).reduce((s,z)=>s+zoneArea(z),0);
    const covered=((2*r)**2+used)/(2*edge)**2;
    assert.ok(covered>(isDepotKit(kit)?.7:.62),`${stem} campus covers ${(covered*100).toFixed(1)}% of parcel`);
    if(radius<.9&&!isDepotKit(kit)&&kit!=='water')assert.ok(industrialZones(radius,edge,kit).some(z=>z.role==='hall'),`${stem} low annex hall`);
  }
});
test('campus fill never inflates heights: annexes stay single-storey, plant scale unchanged',()=>{
  assert.ok(MAX_YARD_HEIGHT<=12);
  // Campus families (pack_campus.py) may show their open yard at the rear in one
  // view, so the rear-edge rise is judged over the whole quarter-turn family.
  for(const [stem] of STEMS.filter(([s])=>s!=='water')){
    let rise=0;
    for(const face of ['front','right','back','left']){
      const k=`${stem}_${face}`,v=(manifest as Record<string,{w:number;h:number;ay:number;ground?:{w:number;h:number}}>)[k];if(!v)continue;
      const gh=v.ground?.h??v.w/2,elev=v.h*v.ay-gh/2;
      rise=Math.max(rise,elev*buildingRenderScale(k,v));
    }
    assert.ok(rise>MAX_YARD_HEIGHT*1.1,`${stem} plant dominates yard annex`);
  }
  assert.notEqual(industrialKit('wood_factory'),industrialKit('water_treatment'));
  assert.notEqual(industrialKit('glass'),industrialKit('steel'));
});
test('every catalog industry occupies near-cement land at unchanged human pitch',async()=>{
  const { BUILDINGS }=await import('../src/catalog');
  const STEM:Record<string,string>={water_treatment:'water',wood_factory:'wood',drinks_factory:'drinks',juice_factory:'juicef'};
  const M=manifest as Record<string,{w:number;h:number;ay:number;ground?:{w:number;h:number}}>;
  const width=(s:string)=>{const v=M[`${s}_front`];return (v.ground?.w??v.w)*buildingRenderScale(`${s}_front`,v)};
  const cement=width('cement');
  for(const b of BUILDINGS.filter(b=>b.category==='industry')){
    const s=STEM[b.id]??b.id;
    assert.ok(width(s)>=cement*.9,`${b.id} ${width(s).toFixed(1)} vs cement ${cement.toFixed(1)}`);
  }
  // wood campus = single 196px building at its original pitch: 512px canvas (atlas max), same px->world as before
  const wsc=buildingRenderScale('wood_front',M.wood_front);
  assert.ok(M.wood_front.ground!.w===512&&Math.abs(wsc*512-width('wood'))<1e-6);
  for(const s of ['equip','recycling'])assert.equal(M[`${s}_front`].ground?.w??M[`${s}_front`].w,196,`${s} depot art untouched`);
});
