import type { BuildingDef, DistrictState } from './model';
import { effectiveWorkDuration, constructionDuration } from './timing-settings';

/** Explicit base minutes; missing definitions must never silently inherit another building's time. */
export const BUILDING_MINUTES: Readonly<Record<string, number>> = {
  work:1, equipment_store:1, recycling:1,
  glass:30, cement:30, steel:35, asphalt:10, food_factory:35, water_treatment:35,
  small_house:5, medium_house:10, villa:15, housing_4:20, housing_6:23,
  housing_complex:45, modern_housing:35, traditional_housing:18, housing_tower:40, tourist_villa:30,
  wheat:10, citrus:17, olive:17, vegetables:15, strawberry:16, cattle:25,
  palms:15, corn:15, protective_trees:10, ornamental_trees:10,
  food_shop:15, clothes_shop:15, shoe_shop:15, traditional_mall:30, modern_mall:40, municipality:15,
  zoo:25, falafel:15, shawarma:20, western_food:30, luxury_restaurant:35, cafe:20, snack_kiosk:10,
  school:30, hospital:40, mosque:45, church:45, sports_club:30, recreation_park:50,
  wood_factory:30, household_shop:20, supermarket:25, toy_shop:25, juice_shop:20,
  drinks_factory:35, juice_factory:35, grapes:15, palestine_flag:55,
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
export const STREET_WORK_MS = 25 * 60_000;
/** Preparation occupies half of the work time (sand, then aggregate).
 * Paver travel after preparation is deliberately outside this budget. */
export const STREET_STAGE_SHARES = { sand: .25, aggregate: .25, asphalt: .5 } as const;
export const actualWorkDuration = (d: DistrictState, ms: number) =>
  effectiveWorkDuration(ms, difficultyOf(d).time);
export const buildingWorkDuration = (d: DistrictState, ms: number) =>
  constructionDuration(ms, difficultyOf(d).time);
