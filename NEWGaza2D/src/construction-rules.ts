import type { BuildingDef, DistrictState } from './model';
import { effectiveWorkDuration, constructionDuration } from './timing-settings';

/** Explicit base minutes; missing definitions must never silently inherit another building's time. */
export const BUILDING_MINUTES: Readonly<Record<string, number>> = {
  work:1, equipment_store:1, recycling:1,
  glass:90, cement:90, steel:120, asphalt:30, food_factory:120, water_treatment:120,
  small_house:7, medium_house:17, villa:30, housing_4:40, housing_6:50,
  housing_complex:120, modern_housing:100, traditional_housing:40, housing_tower:110, tourist_villa:50,
  wheat:30, citrus:40, olive:40, vegetables:35, strawberry:35, cattle:70,
  palms:35, corn:40, protective_trees:25, ornamental_trees:30,
  food_shop:35, clothes_shop:40, shoe_shop:35, traditional_mall:90, modern_mall:120, municipality:30,
  zoo:55, falafel:35, shawarma:45, western_food:75, luxury_restaurant:120, cafe:45, snack_kiosk:30,
  school:90, hospital:120, mosque:90, church:90, sports_club:65, recreation_park:110,
  wood_factory:75, household_shop:50, supermarket:55, toy_shop:50, juice_shop:45,
  drinks_factory:90, juice_factory:95, grapes:35, palestine_flag:60,
};
export function constructionSeconds(id: string, _category?: BuildingDef['category'], _floors?: number) {
  if (!Object.hasOwn(BUILDING_MINUTES, id)) throw Error(`Missing construction duration: ${id}`);
  return BUILDING_MINUTES[id] * 60;
}
import { DIFFICULTIES, difficultyOf } from './economy';
// A two-floor medium house is medium rubble, not a small one-floor house.
export const clearingSeconds = (floors: number) => floors <= 1 ? 120 : 180;
/** Clearing is live even while wheel/ad timers retain their playtest profile. */
export const clearingWorkDuration = (d: DistrictState, floors: number) =>
  constructionDuration(clearingSeconds(floors) * 1000, difficultyOf(d).time);
// Current policy plus historical budgets: queued work must remain loadable after a policy change.
const acceptedClearingTimes=new Set([30000,60000,...[60000,120000,180000,clearingSeconds(2)*1000,clearingSeconds(6)*1000]
  .flatMap(base=>[1,1.15,1.3,...Object.values(DIFFICULTIES).map(d=>d.time)].map(mult=>Math.round(base*mult)))]);
export const validClearingDuration=(ms:number)=>acceptedClearingTimes.has(ms);
export const STREET_WORK_MS = 30 * 60_000;
/** Preparation occupies half of the work time (sand, then aggregate).
 * Paver travel after preparation is deliberately outside this budget. */
export const STREET_STAGE_SHARES = { sand: .25, aggregate: .25, asphalt: .5 } as const;
export const actualWorkDuration = (d: DistrictState, ms: number) =>
  effectiveWorkDuration(ms, difficultyOf(d).time);
export const buildingWorkDuration = (d: DistrictState, ms: number) =>
  constructionDuration(ms, difficultyOf(d).time);
