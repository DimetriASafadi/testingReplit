import type { BuildingDef, DistrictState } from './model';
import { effectiveWorkDuration } from './timing-settings';

/** Seconds. Explicit exceptions precede the size bands, so factories never
 * accidentally inherit the time of a two-storey house. */
export function constructionSeconds(id: string, category: BuildingDef['category'], floors: number) {
  if (id === 'recycling' || id === 'equipment_store') return 120;
  if (category === 'industry') return 1800;
  if (id === 'housing_complex' || floors >= 10) return 1800;
  if (floors >= 8) return 1500;
  if (floors >= 6) return 1200;
  if (floors >= 3) return 900;
  return floors >= 2 ? 600 : 300;
}
import { DIFFICULTIES, difficultyOf } from './economy';
export const clearingSeconds = (floors: number) => floors <= 2 ? 120 : 180;
// Current policy plus historical budgets: queued work must remain loadable after a policy change.
const acceptedClearingTimes=new Set([30000,60000,...[60000,120000,180000,clearingSeconds(2)*1000,clearingSeconds(6)*1000]
  .flatMap(base=>[1,1.15,1.3,...Object.values(DIFFICULTIES).map(d=>d.time)].map(mult=>Math.round(base*mult)))]);
export const validClearingDuration=(ms:number)=>acceptedClearingTimes.has(ms);
export const STREET_WORK_MS = 8 * 60_000;
/** Preparation occupies half of the work time (sand, then aggregate).
 * Paver travel after preparation is deliberately outside this budget. */
export const STREET_STAGE_SHARES = { sand: .25, aggregate: .25, asphalt: .5 } as const;
export const actualWorkDuration = (d: DistrictState, ms: number) =>
  effectiveWorkDuration(ms, difficultyOf(d).time);
