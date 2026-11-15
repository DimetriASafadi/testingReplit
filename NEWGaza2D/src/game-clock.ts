/** Local anti-clock-change policy, not a server-authoritative anti-cheat system.
 * Wall time is used only as an arbitrary epoch for a brand-new game. Existing
 * games advance only with monotonic elapsed time, never Date.now() differences.
 */
export interface ClockAnchor { version: 1; bootCount: number; elapsedMs: number }
export interface NativeClockSample { bootCount: number; elapsedMs: number }
const nonnegativeInteger = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
export function isClockAnchor(a: unknown): a is ClockAnchor {
  if (!a || typeof a !== 'object') return false;
  const v = a as ClockAnchor;
  return v.version === 1 && nonnegativeInteger(v.bootCount) && nonnegativeInteger(v.elapsedMs);
}
export function isNativeClockSample(s: unknown): s is NativeClockSample {
  if (!s || typeof s !== 'object') return false;
  const v = s as NativeClockSample;
  return Number.isSafeInteger(v.bootCount) && v.bootCount >= -1 && nonnegativeInteger(v.elapsedMs);
}

export class OfflineGameClock {
  private logical: number;
  private perfAt: number;
  private highWater: number;
  private native?: NativeClockSample;
  constructor(private readonly monotonic: () => number, epoch: number) {
    if (!nonnegativeInteger(epoch)) throw Error('Invalid clock epoch');
    this.logical = this.highWater = epoch;
    this.perfAt = monotonic();
  }
  now(): number {
    const elapsed = Math.max(0, Math.floor(this.monotonic() - this.perfAt));
    if (Number.isSafeInteger(elapsed) && Number.isSafeInteger(this.logical + elapsed))
      this.highWater = Math.max(this.highWater, this.logical + elapsed);
    return this.highWater;
  }
  /** Configure once before loading GameStore. Unknown absence earns no time. */
  restore(lastSeen?: number, anchor?: ClockAnchor, sample?: NativeClockSample) {
    if (lastSeen !== undefined && !nonnegativeInteger(lastSeen)) throw Error('Invalid saved clock');
    if (sample !== undefined && !isNativeClockSample(sample)) throw Error('Invalid native clock');
    const base = lastSeen ?? this.now();
    const elapsed = lastSeen !== undefined && isClockAnchor(anchor) && sample &&
      anchor.bootCount === sample.bootCount && sample.bootCount >= 0 && sample.elapsedMs >= anchor.elapsedMs
      ? sample.elapsedMs - anchor.elapsedMs : 0;
    if (!Number.isSafeInteger(base + elapsed)) throw Error('Invalid elapsed time');
    this.logical = this.highWater = base + elapsed;
    this.perfAt = this.monotonic();
    this.native = sample;
  }
  /** elapsedRealtime includes Android deep sleep; performance.now may not. */
  synchronize(sample: NativeClockSample) {
    if (!isNativeClockSample(sample)) throw Error('Invalid native clock');
    if (this.native?.bootCount === sample.bootCount && sample.elapsedMs < this.native.elapsedMs) return;
    const current = this.now();
    // Never credit a reboot/reset, a stale response, or a first late sample.
    if (this.native && this.native.bootCount === sample.bootCount && sample.elapsedMs >= this.native.elapsedMs) {
      const target = this.logical + sample.elapsedMs - this.native.elapsedMs;
      if (!Number.isSafeInteger(target)) throw Error('Invalid elapsed time');
      this.logical = Math.max(current, target);
    } else this.logical = current;
    this.highWater = this.logical;
    this.perfAt = this.monotonic();
    this.native = sample;
  }
  /** Written atomically INSIDE the game save, paired with its exact lastSeen.
   * No separate anchor write can accidentally credit an absence twice. */
  checkpoint(lastSeen: number): ClockAnchor | undefined {
    if (!this.native || this.native.bootCount < 0) return undefined;
    const elapsedMs = Math.floor(this.native.elapsedMs + lastSeen - this.logical);
    if (!nonnegativeInteger(lastSeen) || !nonnegativeInteger(elapsedMs)) return undefined;
    return { version: 1, bootCount: this.native.bootCount, elapsedMs };
  }
}

export const gameClock = new OfflineGameClock(() => performance.now(), Date.now());
export const gameNow = () => gameClock.now();
