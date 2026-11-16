/** Monotonic time first; bounded offline wall time only without native proof.
 * This fallback deliberately favors normal offline play, not perfect anti-cheat. */
export type ClockAnchor =
  | { version: 1; bootCount: number; elapsedMs: number }
  | { version: 2; wallMs: number; wallSuspect: boolean; bootCount?: number; elapsedMs?: number };
export interface NativeClockSample { bootCount: number; elapsedMs: number }
export const MAX_OFFLINE_FALLBACK_MS = 24 * 60 * 60 * 1000;
const WALL_CHANGE_TOLERANCE_MS = 2 * 60 * 1000;
const nonnegativeInteger = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
export function isClockAnchor(a: unknown): a is ClockAnchor {
  if (!a || typeof a !== 'object') return false;
  const v = a as ClockAnchor;
  if (v.version === 1) return nonnegativeInteger(v.bootCount) && nonnegativeInteger(v.elapsedMs);
  return v.version === 2 && nonnegativeInteger(v.wallMs) && typeof v.wallSuspect === 'boolean' &&
    ((v.bootCount === undefined && v.elapsedMs === undefined) ||
      (nonnegativeInteger(v.bootCount) && nonnegativeInteger(v.elapsedMs)));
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
  private wallBase: number;
  private wallSuspect = false;
  private suspended?: { lastSeen: number; anchor: ClockAnchor };
  restoreSource: 'new' | 'native' | 'offline' | 'legacy' | 'clock-change' = 'new';
  constructor(private readonly monotonic: () => number, epoch: number,
      private readonly wall: () => number = () => Date.now()) {
    if (!nonnegativeInteger(epoch)) throw Error('Invalid clock epoch');
    this.logical = this.highWater = epoch;
    this.wallBase = this.wallNow() ?? epoch;
    this.perfAt = monotonic();
  }
  private wallNow() {
    const value = this.wall();
    return nonnegativeInteger(value) ? value : undefined;
  }
  now(): number {
    const elapsed = Math.max(0, Math.floor(this.monotonic() - this.perfAt));
    if (Number.isSafeInteger(elapsed) && Number.isSafeInteger(this.logical + elapsed))
      this.highWater = Math.max(this.highWater, this.logical + elapsed);
    return this.highWater;
  }
  /** Configure before GameStore settlement. Old anchors remain readable. */
  restore(lastSeen?: number, anchor?: ClockAnchor, sample?: NativeClockSample) {
    if (lastSeen !== undefined && !nonnegativeInteger(lastSeen)) throw Error('Invalid saved clock');
    if (anchor !== undefined && !isClockAnchor(anchor)) throw Error('Invalid clock anchor');
    if (sample !== undefined && !isNativeClockSample(sample)) throw Error('Invalid native clock');
    const base = lastSeen ?? this.now();
    const wall = this.wallNow();
    let elapsed = 0;
    this.restoreSource = lastSeen === undefined ? 'new' : 'legacy';
    if (lastSeen !== undefined && anchor && sample && anchor.elapsedMs !== undefined &&
        anchor.bootCount === sample.bootCount && sample.bootCount >= 0 && sample.elapsedMs >= anchor.elapsedMs) {
      elapsed = sample.elapsedMs - anchor.elapsedMs;
      this.restoreSource = 'native';
    } else if (lastSeen !== undefined && anchor?.version === 2) {
      const difference = wall === undefined ? -1 : wall - anchor.wallMs;
      if (!anchor.wallSuspect && difference >= 0) {
        elapsed = Math.min(difference, MAX_OFFLINE_FALLBACK_MS);
        this.restoreSource = 'offline';
      } else this.restoreSource = 'clock-change';
    }
    if (!Number.isSafeInteger(base + elapsed)) throw Error('Invalid elapsed time');
    this.logical = this.highWater = base + elapsed;
    // Rebase even after a backwards clock change: never freeze future sessions
    // waiting for a formerly advanced phone date to catch up.
    this.wallBase = wall ?? this.wallBase;
    this.wallSuspect = wall === undefined;
    this.perfAt = this.monotonic();
    this.native = sample;
    this.suspended = undefined;
  }
  /** elapsedRealtime includes Android deep sleep; performance.now may not. */
  synchronize(sample: NativeClockSample) {
    if (!isNativeClockSample(sample)) throw Error('Invalid native clock');
    if (this.native?.bootCount === sample.bootCount && sample.elapsedMs < this.native.elapsedMs) return;
    const current = this.now();
    const previous = this.logical;
    // Never credit a reboot/reset, a stale response, or a first late sample.
    if (this.native && this.native.bootCount === sample.bootCount && sample.elapsedMs >= this.native.elapsedMs) {
      const target = this.logical + sample.elapsedMs - this.native.elapsedMs;
      if (!Number.isSafeInteger(target)) throw Error('Invalid elapsed time');
      this.logical = Math.max(current, target);
    } else this.logical = current;
    this.highWater = this.logical;
    this.wallBase += this.logical - previous;
    this.perfAt = this.monotonic();
    this.native = sample;
  }
  /** Background suspension needs no worker, keep-alive timer, or running app. */
  suspend() {
    if (this.suspended) return;
    const lastSeen = this.now();
    const anchor = this.checkpoint(lastSeen);
    if (anchor) this.suspended = { lastSeen, anchor };
  }
  resume(sample?: NativeClockSample) {
    if (!this.suspended) { if (sample) this.synchronize(sample); return; }
    const saved = this.suspended, current = this.now();
    this.restore(saved.lastSeen, saved.anchor, sample);
    // Some browsers keep performance.now advancing while hidden. That is
    // stronger evidence than wall time and must not be double-counted.
    if (current > this.logical) {
      this.logical = this.highWater = current;
    }
  }
  /** Written atomically INSIDE the game save, paired with its exact lastSeen.
   * No separate anchor write can accidentally credit an absence twice. */
  checkpoint(lastSeen: number): ClockAnchor | undefined {
    const wallMs = Math.floor(this.wallBase + lastSeen - this.logical);
    if (!nonnegativeInteger(lastSeen) || !nonnegativeInteger(wallMs)) return undefined;
    const wall = this.wallNow(), expectedWall = this.wallBase + this.now() - this.logical;
    if (!this.suspended && (wall === undefined || Math.abs(wall - expectedWall) > WALL_CHANGE_TOLERANCE_MS))
      this.wallSuspect = true;
    const anchor: ClockAnchor = { version: 2, wallMs, wallSuspect: this.wallSuspect };
    const elapsedMs = Math.floor((this.native?.elapsedMs ?? NaN) + lastSeen - this.logical);
    if (this.native && this.native.bootCount >= 0 && nonnegativeInteger(elapsedMs)) {
      anchor.bootCount = this.native.bootCount;
      anchor.elapsedMs = elapsedMs;
    }
    return anchor;
  }
}

export const gameClock = new OfflineGameClock(() => performance.now(), Date.now());
export const gameNow = () => gameClock.now();
