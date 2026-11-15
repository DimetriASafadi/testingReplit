import { building } from './catalog';
import type { GameState } from './model';
import { buildingWorkDuration, clearingWorkDuration, STREET_WORK_MS } from './construction-rules';
import { effectiveDuration, FINAL_TIMING, setTestTimers, TEST_TIMERS, wheelCooldown } from './timing-settings';
import { incomeClock } from './income-clock';

// Preserve the fixture API; it now toggles the explicitly requested 30s profile.
export { TEST_TIMERS as MINUTE_TEST_TIMERS } from './timing-settings';
export const TEST_MINUTE = 60_000; // legacy profile conversion only
export const setMinuteTestTimers = setTestTimers;
export const activityDuration = effectiveDuration;
export const buildingIncomePeriod = (_buildingId?: string) => FINAL_TIMING.incomeMs;
export const incomeIntervalLabel = (_buildingId?: string) => incomeClock(FINAL_TIMING.incomeMs);
export const timingProfile = () => TEST_TIMERS ? 'test-30s' as const : 'production-v3' as const;

/** Convert the progress of legacy income cycles once, without tying revenue to
 * the temporary construction/work timer profile. Earned payouts stay earned. */
export function migrateBuildingIncomeTiming(state: GameState, now: number) {
  if (state.incomeTimerVersion === 2) return;
  // Historical periods are constants, not today's configuration.
  const oldBase = state.incomeTimerVersion === 1 ? 600_000
    : state.timerProfile === 'minute-test' ? 60_000
    : state.timerProfile === 'test-30s' ? 30_000
      : state.timerProfile === 'production-v2' || state.timerProfile === 'production-v3' ? 600_000
        : 3_600_000;
  const oldFarm = state.incomeTimerVersion === 1 || state.timerProfile === 'production-v3' ? 900_000 : oldBase;
  for (const district of state.districts) for (const plot of district.plots) {
    if (plot.status !== 'built' || building(plot.buildingId).income <= 0) continue;
    const oldPeriod = building(plot.buildingId).category === 'farm' ? oldFarm : oldBase;
    const newPeriod = buildingIncomePeriod(plot.buildingId);
    const elapsed = Math.max(0, now - plot.incomeAt);
    plot.incomeAt = Math.max(0, now - Math.round(Math.min(1, elapsed / oldPeriod) * newPeriod));
  }
  state.incomeTimerVersion = 2;
}

/** Rescale only work spans, never physical travel/unloading. Anchoring the
 * piecewise timeline at now retains the current stage and its progress. */
function timeline(now: number, spans: [number,number,number][]) {
  const transform = (t:number) => t + spans.reduce((sum,[a,b,target])=>
    sum + Math.max(0,Math.min(b-a,t-a))*(target/(b-a)-1),0);
  const offset = now-transform(now);
  return (t:number) => Math.max(0,Math.round(transform(t)+offset));
}
/** One-time balance migration; separate from the unrelated test profile. */
export function migrateBalanceTiming(state: GameState, now: number) {
  if (state.balanceVersion === 1) return;
  for (const d of state.districts) {
    for (const p of d.plots) {
      if (p.status==='building' && p.endsAt>now) {
        const duration = buildingWorkDuration(d,building(p.buildingId).duration*1000)/(p.accelerated?2:1);
        const retime=timeline(now,[[p.startedAt,p.endsAt,duration]]);
        p.startedAt=retime(p.startedAt); p.endsAt=retime(p.endsAt);
      }
    }
    // Definitions are already migrated before this method is called.
    for (const p of d.projects) if(p.status==='building' && p.endsAt>now) {
      // Avoid a catalog import cycle in timing settings; lookup here is safe.
      const def = projectDefinition(d.id,p.id);
      const duration=buildingWorkDuration(d,def.duration*1000);
      const retime=timeline(now,[[p.startedAt,p.endsAt,duration]]);
      p.startedAt=retime(p.startedAt);p.endsAt=retime(p.endsAt);
    }
    for (const w of d.roadWorks??[]) if(w.workEnd>now) {
      const p=w.preparation, total=buildingWorkDuration(d,STREET_WORK_MS);
      const spans:[number,number,number][]=p?[
        [w.arrival,p.sandEnd,total*.25],[p.sandEnd,p.aggregateEnd,total*.25],
        [p.asphaltStart,w.workEnd,total*.5],
      ]:[[w.arrival,w.workEnd,total]];
      const retime=timeline(now,spans);
      for(const k of ['start','arrival','workEnd','returnEnd'] as const)w[k]=retime(w[k]);
      if(p)for(const k of ['sandEnd','aggregateEnd','asphaltStart','dozerReturnEnd'] as const)p[k]=retime(p[k]);
    }
  }
  state.balanceVersion = 1;
}
/** Upgrade unfinished clearing once, preserving stage progress and physical trips.
 * Overdue work must settle normally, never be resurrected by a timing upgrade. */
export function migrateClearingTiming(state: GameState, now: number) {
  if (state.clearingTimerVersion === 1) return;
  for(const j of state.jobs)if(j.workEnd>now) {
    const d=state.districts.find(d=>d.id===j.districtId)!;
    const total=clearingWorkDuration(d,building(d.plots[j.plotId].buildingId).floors);
    const retime=timeline(now,[[j.arrival,j.workEnd,total]]);
    for(const k of ['start','arrival','workEnd','returnEnd','departureAt','returnStartAt','toolsReturnEnd',
      'unloadAt','unloadStartAt','unloadEnd','truckHomeDepartureAt'] as const)if(j[k]!==undefined)j[k]=retime(j[k]!);
  }
  state.clearingTimerVersion = 1;
}
/** Only ad and wheel cooldowns still follow the test-profile switch. */
export function applyTimingProfile(state: GameState, now: number) {
  const wanted = timingProfile();
  if (state.timerProfile === wanted) return;
  const w=state.wheel;
  if(w && w.nextAt>now) {
    const old=state.timerProfile==='test-30s'?30_000:FINAL_TIMING.wheelMs;
    w.nextAt=now+Math.max(1,Math.round(Math.min(1,(w.nextAt-now)/old)*wheelCooldown()));
    w.cooldownMs=w.nextAt-w.startedAt;
  }
  if(state.ads?.batchNextAt && state.ads.batchNextAt>now) {
    const old=state.timerProfile==='test-30s'?30_000:FINAL_TIMING.adBatchMs;
    const remaining=Math.min(1,(state.ads.batchNextAt-now)/old);
    state.ads.batchNextAt=now+Math.max(1,Math.round(remaining*effectiveDuration(FINAL_TIMING.adBatchMs)));
  }
  state.timerProfile = wanted;
}
import { projects } from './catalog';
const projectDefinition=(districtId:string,id:string)=>projects(districtId==='rashid').find(p=>p.id===id)!;
