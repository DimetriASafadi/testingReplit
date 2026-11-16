import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingFootprint, buildingLotDimensions, buildingMaxHeight, buildingRenderScale,buildingYardRadius } from '../src/building-footprint';
import { architecturalReference,architecturalScale,coreEnlargement,STOREY_WORLD_PX } from '../src/architectural-scale';
import { courtyardZones } from '../src/courtyard-layout';
import { LAND_WORLD_EDGE, PLOT_WORLD_W } from '../src/lot-geometry';
import manifest from '../src/realistic-manifest.json';

test('compact houses leave usable land while apartments and factories keep their full footprint', () => {
  assert.equal(buildingFootprint('smallhouse_front').factor, .62);
  assert.ok(buildingFootprint('house_front').factor > buildingFootprint('smallhouse_front').factor);
  assert.ok(buildingFootprint('villa_front').factor > buildingFootprint('house_front').factor);
  for (const key of ['apt4_front','h6_front','complex_front','modern_front','tower_front','recycling_front','steel_front','olive_front']) {
    assert.deepEqual(buildingFootprint(key), { factor: 1, yard: 'none' }, key);
  }
  assert.equal(buildingFootprint('smallhouse_front').yard, 'garden');
  assert.equal(buildingFootprint('kiosk_front').yard, 'patio');
});
test('published four-face sprites share parcel/scale across every family', () => {
  const sprites = manifest as Record<string, { w: number; h: number; ay: number; ground?: { w: number; h: number } }>;
  const fronts = Object.keys(sprites).filter(k => k.endsWith('_front') && !['ind_front', 'shop_front', 'pflag_front'].includes(k));
  fronts.push('farm_cattle');
  assert.equal(fronts.length, 56); // Six new campaign building families.
  const pending: string[] = [];
  for (const front of fronts) {
    const stem = front === 'farm_cattle' ? 'cattle' : front.replace(/_front$/, '');
    const names = [front, ...['right', 'back', 'left'].map(face => `${stem}_${face}`)];
    if (!sprites[names[1]] || !sprites[names[3]]) {
      pending.push(stem);
      for (const key of [front, `${stem}_back`]) {
        assert.ok(sprites[key], key);
        assert.ok(sprites[key].w <= 512 && sprites[key].h <= 512, key);
      }
      continue;
    }
    for (const key of names) {
      assert.ok(sprites[key], key);
      assert.ok(sprites[key].w > 0 && sprites[key].h > 0 && sprites[key].w <= 512 && sprites[key].h <= 512, key);
      assert.ok(sprites[key].ay > 0 && sprites[key].ay <= 1, key);
      assert.deepEqual(buildingFootprint(key), buildingFootprint(front), key);
      assert.equal(buildingMaxHeight(key), buildingMaxHeight(front), key);
      assert.equal(sprites[key].ground?.w, sprites[front].ground?.w, key);
      assert.equal(sprites[key].ground?.h, sprites[front].ground?.h, key);
      assert.equal(buildingRenderScale(key, sprites[key]), buildingRenderScale(front, sprites[front]), key);
    }
  }
  assert.deepEqual(pending, []);
});
test('palestine_flag is the ONLY intentionally rotation-invariant building (vertical pole, round plaza)', () => {
  const sprites = manifest as Record<string, { w: number; h: number; ay: number; ground?: { w: number; h: number } }>;
  assert.ok(sprites.pflag_front && sprites.pflag_site, 'flag final + foundation art');
  for (const face of ['right', 'back', 'left']) assert.equal(sprites[`pflag_${face}`], undefined, 'single shared face, not duplicate decodes');
  assert.equal(sprites.pflag_preview, undefined, 'catalog preview with static cloth is never preloaded/rendered in the city');
  assert.deepEqual(sprites.pflag_front.ground, { w: 196, h: 98 });
});
test('single-floor retail has modest roof height and furnished land in both orientations',()=>{
  for(const stem of ['foodshop','clothes','shoe','falafel','shawarma','western','cafe','kiosk']){
    assert.ok(buildingMaxHeight(stem+'_front')<=86*coreEnlargement(stem));
    assert.equal(buildingMaxHeight(stem+'_front'),buildingMaxHeight(stem+'_back'));
    assert.equal(buildingFootprint(stem+'_front').yard,'patio');
    assert.deepEqual(buildingFootprint(stem+'_front'),buildingFootprint(stem+'_back'));
    assert.ok(buildingMaxHeight(stem+'_front')<buildingMaxHeight('apt4_front'));
  }
  assert.equal(buildingFootprint('muni_back').yard,'service');
});
test('rotation preserves house scale and landscape category', () => {
  for (const stem of ['smallhouse','house','villa','tourist','kiosk','apt4','h6']) {
    assert.deepEqual(buildingFootprint(`${stem}_front`), buildingFootprint(`${stem}_back`));
    const f = buildingFootprint(`${stem}_front`).factor;
    assert.ok(f > 0 && f <= 1);
  }
});
test('every finished face fits the dressed parcel on both ground axes and respects structural height',()=>{
  const sprites=manifest as Record<string,{w:number;h:number;ay:number;ground?:{w:number;h:number}}>;
  for(const [key,m] of Object.entries(sprites)){
    if(!/_(front|back|right|left)$/.test(key)&&key!=='farm_cattle')continue;
    const scale=buildingRenderScale(key,m),target=buildingLotDimensions(key);
    const gw=m.ground?.w??m.w,gh=m.ground?.h??gw/2;
    assert.ok(gw*scale<=target.width+.001,key+' width');
    assert.ok(gh*scale<=target.height+.001,key+' depth');
    assert.ok(gw*scale<=PLOT_WORLD_W*LAND_WORLD_EDGE+.001,key+' parcel width');
    assert.ok(gh*scale<=PLOT_WORLD_W*LAND_WORLD_EDGE/2+.001,key+' parcel depth');
    assert.ok(Math.max(1,m.h*m.ay-gh/2)*scale<=buildingMaxHeight(key)+.001,key+' roof');
  }
});
test('parks, sports fields and farms occupy most of their plot rather than a small central stamp',()=>{
  const sprites=manifest as Record<string,{w:number;h:number;ay:number;ground?:{w:number;h:number}}>;
  for(const stem of ['rpark','club','zoo','wheat','citrus','olive','veg','straw','cattle','palms','corn','trees','orn','grapes']){
    for(const face of ['front','right','back','left']){
      const key=stem==='cattle'&&face==='front'?'farm_cattle':`${stem}_${face}`,m=sprites[key];
      const scale=buildingRenderScale(key,m);
      const farm=!['rpark','club','zoo'].includes(stem);
      assert.ok((m.ground?.w??m.w)*scale>=PLOT_WORLD_W*(farm?.80:.85),key+' coverage');
      if(farm){
        const halfEdge=(m.ground?.w??m.w)*scale/PLOT_WORLD_W;
        assert.ok(halfEdge<=.82+.00001,key+' inside rounded kerb');
        // Production pavement: .12 inset, .2 corner radius. Checking just
        // the rectangular sides missed the soil overhang at the round corners.
        const cornerCentre=1-.12-.2;
        assert.ok(Math.hypot(halfEdge-cornerCentre,halfEdge-cornerCentre)<=.2,
          key+' soil corner remains within the curved pavement');
      }
    }
  }
});
test('every factory, the housing complex and malls cover substantial land like cement',()=>{
  const sprites=manifest as Record<string,{w:number;h:number;ay:number;ground?:{w:number;h:number}}>;
  const width=(stem:string)=>{const m=sprites[stem+'_front'];return m.ground!.w*buildingRenderScale(stem+'_front',m);};
  const cement=width('cement');
  for(const stem of ['food_factory','drinks','juicef','work'])assert.ok(width(stem)>=cement*.97,stem+' matches cement land');
  assert.ok(width('complex')>=PLOT_WORLD_W*.60&&width('complex')>width('apt4')*1.3,'complex spreads over its parcel');
  for(const stem of ['tmall','mmall'])assert.ok(width(stem)>=PLOT_WORLD_W*.72,stem+' land coverage');
  for(const stem of ['food_factory','drinks','juicef','work','complex','tmall','mmall']){
    const m=sprites[stem+'_front'],s=buildingRenderScale(stem+'_front',m),r=architecturalReference(stem)!;
    // pitch = calibrated unit x deliberate task #106 core enlargement (lot cap may bind within 1%)
    assert.ok(Math.abs(r.pixels*m.w/r.width*s/coreEnlargement(stem)-(r.unit==='storey'?STOREY_WORLD_PX:8))<.1,stem+' human-scale pitch');
    assert.ok((m.h*m.ay-m.ground!.h/2)*s<=buildingMaxHeight(stem+'_front')+1e-6,stem+' height cap');
    assert.ok(m.ground!.w*s<=PLOT_WORLD_W*LAND_WORLD_EDGE,stem+' inside parcel');
  }
});
test('restaurant sizes reflect their use while small-house gardens keep their accepted proportions',()=>{
  assert.ok(buildingLotDimensions('western_front').width>buildingLotDimensions('falafel_front').width);
  assert.ok(buildingLotDimensions('luxury_front').width>buildingLotDimensions('western_front').width);
  const m=manifest.western_front,scale=buildingRenderScale('western_front',m);
  assert.ok(m.ground.w*scale>=PLOT_WORLD_W*.30);
  assert.ok(buildingLotDimensions('smallhouse_front').width<PLOT_WORLD_W*.35);
  assert.ok(buildingLotDimensions('villa_front').width>buildingLotDimensions('smallhouse_front').width);
});
test('facade units, not equal PNG width, establish a shared human/architectural scale',()=>{
  const sprites=manifest as Record<string,{w:number;h:number;ay:number;ground?:{w:number;h:number}}>;
  const rises:Record<string,number>={};
  for(const stem of ['smallhouse','house','villa','apt4','h6','complex','modern','trad','tower','tourist']){
    const m=sprites[`${stem}_front`],scale=buildingRenderScale(`${stem}_front`,m),r=architecturalReference(stem)!;
    const floorPitch=r.pixels*m.w/r.width*scale/coreEnlargement(stem);
    assert.ok(floorPitch>=STOREY_WORLD_PX*.85&&floorPitch<=STOREY_WORLD_PX*1.001,stem+' actual floor pitch');
    rises[stem]=(m.h*m.ay-(m.ground?.h??m.w/2)/2)*scale;
    assert.equal(architecturalScale(stem,m.w),architecturalScale(stem,m.w*2)*2);
  }
  assert.ok(rises.trad<rises.apt4,'three-floor facade cannot dominate the four-floor block');
  assert.ok(rises.apt4<rises.h6&&rises.h6<rises.modern&&rises.modern<rises.tower);
  assert.ok(rises.tower>rises.trad*3,'high-rise must visibly read as much taller than three floors');
});
test('courtyard furniture bands stay inside the parcel and outside the actual reserved building',()=>{
  for(const key of ['trad_front','apt4_front','smallhouse_front','house_front','h6_front','tower_front','western_front']){
    const radius=buildingYardRadius(key),zones=courtyardZones(radius,1.30555556);
    if(key==='trad_front'||key==='smallhouse_front')assert.equal(zones.length,4,key+' uses all four free bands');
    for(const z of zones){
      assert.ok(z.x0>=-1.30556&&z.x1<=1.30556&&z.y0>=-1.30556&&z.y1<=1.30556);
      assert.ok(z.x0<z.x1&&z.y0<z.y1);
      assert.ok(z.x1<=-radius||z.x0>=radius||z.y1<=-radius||z.y0>=radius,key+' core clearance');
    }
    assert.equal(radius,buildingYardRadius(key.replace('_front','_right')));
  }
});

test('residential tower is ten percent smaller on all four faces without changing its design or ground anchor',()=>{
  assert.equal(coreEnlargement('tower'),.90);
  const previousScale=1.5701333333333334;
  for(const face of ['front','right','back','left'] as const){
    const key=`tower_${face}` as const,m=manifest[key];
    assert.ok(Math.abs(buildingRenderScale(key,m)-previousScale*.90)<1e-9,key);
    assert.equal(buildingMaxHeight(key),187*.90);
  }
});
test('packing resolution does not change world dimensions of a sprite family',()=>{
  // An unknown family lets the supplied metadata be the sole face. Doubling
  // pixels and the ground diamond must halve scale, not enlarge the building.
  const m={w:196,h:168,ay:119/168,ground:{w:196,h:98}};
  const doubled={w:m.w*2,h:m.h*2,ay:m.ay,ground:{w:m.ground.w*2,h:m.ground.h*2}};
  assert.equal(buildingRenderScale('sample_front',m),buildingRenderScale('sample_front',doubled)*2);
});

test('task #106 core enlargement: listed cores grow, malls/leisure extras and pitch calibration stay',()=>{
  const sprites=manifest as Record<string,{w:number;h:number;ay:number;ground?:{w:number;h:number}}>;
  const minimum:Record<string,number>={food_factory:1.7,drinks:1.7,juicef:1.7,wood:1.9,complex:1.4,house:1.1,villa:1.25,tourist:1.25,trad:1.3,
    school:1.2,church:1.25,falafel:1.25,shawarma:1.25,western:1.2,cafe:1.25,foodshop:1.2,clothes:1.2,shoe:1.2,hshop:1.2,smarket:1.2,toys:1.2,juiceshop:1.2,muni:1.1};
  for(const [stem,min] of Object.entries(minimum)){
    assert.ok(coreEnlargement(stem)>=min,stem);
    for(const face of ['front','right','back','left']){
      const k=`${stem}_${face}`,m=sprites[k];assert.ok(m,k);
      // the enlargement is realised (arch scale binds, not the lot/height cap)
      assert.ok(Math.abs(buildingRenderScale(k,m)-architecturalScale(stem,m.w))<architecturalScale(stem,m.w)*.01,k+' enlargement realised');
      const g=m.ground?.w??m.w;assert.ok(g*buildingRenderScale(k,m)<=PLOT_WORLD_W*LAND_WORLD_EDGE+1e-6,k+' fits lot');
    }
  }
  for(const stem of ['tmall','mmall','kiosk','luxury','work','apt4','h6','mosque','hospital'])assert.equal(coreEnlargement(stem),1,stem);
  // single-core campus packs: one 196px building on a tight ground
  for(const stem of ['food_factory','drinks','juicef','wood'])assert.equal(sprites[`${stem}_front`].w,270);
  assert.equal(sprites.complex_front.w,280);
  assert.equal(sprites.tmall_front.w,392);assert.equal(sprites.mmall_front.w,392);
});
