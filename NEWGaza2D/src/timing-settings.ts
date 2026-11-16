/** Production values never change when enabling the temporary playtest profile. */
export const FINAL_TIMING = {
  waterSeconds: 90 * 60,
  powerSeconds: 90 * 60,
  flagSeconds: 55 * 60,
  incomeMs: 4 * 60_000,
  farmIncomeMs: 4 * 60_000,
  wheelMs: 2 * 60 * 60_000,
  adBatchMs: 5 * 60 * 60_000,
} as const;
export const TEST_DURATION_MS = 30_000;
export let TEST_TIMERS = true;
export function setTestTimers(enabled: boolean) { TEST_TIMERS = enabled; }
export const effectiveDuration = (normalMs: number) => TEST_TIMERS ? TEST_DURATION_MS : normalMs;
export const effectiveWorkDuration = (normalMs: number, multiplier: number) =>
  TEST_TIMERS ? TEST_DURATION_MS : Math.round(normalMs * multiplier);
// Free spins use their live two-hour cooldown, independently of ad playtests.
export const wheelCooldown = () => FINAL_TIMING.wheelMs;

/** Construction, clearing and free spins are live; ad test timers stay separate. */
export const constructionDuration = (normalMs: number, multiplier: number) =>
  Math.round(normalMs * multiplier);
