import type { DistrictState } from '../src/model';
import { LOT_COUNT } from '../src/city-layout';

/** A feasible mixed city, retaining the first ten depot/engine fixtures. */
export function completionBuilding(id:number) {
  const offset=id-(LOT_COUNT-29);
  return offset<0?'food_factory':offset<13?'housing_complex':offset<17?'school':offset<21?'hospital':offset<22?'mosque':offset<27?'recreation_park':offset<28?'palestine_flag':'food_factory';
}
export function meetNeeds(d:DistrictState) {
  for(const p of d.plots) if(p.id>=10) p.buildingId=completionBuilding(p.id);
}
