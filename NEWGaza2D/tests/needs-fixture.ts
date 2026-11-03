import type { DistrictState } from '../src/model';
import { LOT_COUNT } from '../src/city-layout';

/** A feasible mixed city, retaining the first ten depot/engine fixtures. */
export function completionBuilding(id:number) {
  const offset=id-(LOT_COUNT-22);
  return offset<0?'food_factory':offset<13?'housing_complex':offset<16?'school':offset<21?'recreation_park':'palestine_flag';
}
export function meetNeeds(d:DistrictState) {
  for(const p of d.plots) if(p.id>=10) p.buildingId=completionBuilding(p.id);
}
