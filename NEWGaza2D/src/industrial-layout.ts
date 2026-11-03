/** Campus-scale industrial land use. The calibrated plant sprite keeps its
 * door/chimney scale; the remaining parcel becomes real working ground:
 * low annex halls, stock yards and loading pads that fill the bands around
 * the core instead of tiny corner props. Warehouses and recyclers keep both
 * vehicle approaches (front +u and right +v bands) completely clear. */
export type IndustrialKit='equipment'|'recycling'|'water'|'aggregate'|'metal'|'glass'|'lumber'|'packing'|'beverage'|'workers';
export function industrialKit(id:string):IndustrialKit{
  if(id==='equipment_store')return 'equipment';
  if(id==='recycling')return 'recycling';
  if(id==='water_treatment')return 'water';
  if(id==='cement'||id==='asphalt')return 'aggregate';
  if(id==='steel')return 'metal';
  if(id==='glass')return 'glass';
  if(id==='wood_factory')return 'lumber';
  if(id==='drinks_factory'||id==='juice_factory')return 'beverage';
  if(id==='work')return 'workers';
  return 'packing';
}
export type ZoneRole='hall'|'stock'|'loading';
/** Axis-aligned rectangle in unrotated lot coordinates. */
export interface IndustrialZone{u0:number;u1:number;v0:number;v1:number;role:ZoneRole}
/** Tallest baked yard object, px above ground. Main plant visible walls are ~14-114px,
 * (lowest: wood side ~14px), so annexes read as single-storey sheds and never raise the skyline. */
export const MAX_YARD_HEIGHT=12;
/** Clear half-width of the central pedestrian/receiving lane on front bands. */
export const FRONT_LANE=.42;
export const isDepotKit=(k:IndustrialKit)=>k==='equipment'||k==='recycling';
export function industrialZones(radius:number,edge:number,kit:IndustrialKit):IndustrialZone[]{
  const r=Math.max(.18,radius-.04)+.03,o=edge-.08;
  if(o-r<.12)return [];
  const depot=isDepotKit(kit),zones:IndustrialZone[]=[];
  // Rear-left band (-u) owns the shared back corner; rear-right band (-v)
  // runs beside the core. Depots stop at the centre line (rear quadrant only).
  const far=depot?-.04:o;
  zones.push({u0:-o,u1:-r,v0:-o,v1:far,role:kit==='water'?'stock':'hall'});
  zones.push({u0:-r+.02,u1:far,v0:-o,v1:-r,role:'stock'});
  if(!depot){
    // Front bands: loading/storage either side of a broad central lane.
    // +u band owns the front corner; +v band sits between the rear-left band
    // and that corner. Neither band may enter the central lane.
    zones.push({u0:r,u1:o,v0:-r+.02,v1:-FRONT_LANE,role:'loading'},{u0:r,u1:o,v0:FRONT_LANE,v1:o,role:'loading'});
    zones.push({u0:-r+.02,u1:-FRONT_LANE,v0:r,v1:o,role:'loading'},{u0:FRONT_LANE,u1:r-.02,v0:r,v1:o,role:'loading'});
  }
  return zones.filter(z=>z.u1-z.u0>.1&&z.v1-z.v0>.1);
}
export const zoneArea=(z:IndustrialZone)=>(z.u1-z.u0)*(z.v1-z.v0);
