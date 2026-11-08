import type { DistrictState } from '../src/model';
import { LOT_COUNT } from '../src/city-layout';

/** A feasible mixed city, retaining the first ten depot/engine fixtures. */
export function completionBuilding(id:number) {
  const offset=id-(LOT_COUNT-41);
  return offset<0?'food_factory':offset<25?'housing_complex':offset<29?'school':offset<33?'hospital':offset<34?'mosque':offset<39?'recreation_park':offset<40?'palestine_flag':'food_factory';
}
export function meetNeeds(d:DistrictState) {
  for(const p of d.plots) if(p.id>=10) p.buildingId=completionBuilding(p.id);
}
