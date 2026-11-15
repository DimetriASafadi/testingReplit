import { Capacitor, registerPlugin } from '@capacitor/core';
import { gameClock, isNativeClockSample, type NativeClockSample } from './game-clock';
import { validateSave } from './save';
import { SAVE_KEY } from './engine';

const nativeClock = registerPlugin<{ sample(): Promise<NativeClockSample> }>('NewGazaClock');
let busy = false;
export let clockNotice = '';
async function sample(): Promise<NativeClockSample> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      nativeClock.sample(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Clock bridge timeout')), 5000); }),
    ]);
    if (!isNativeClockSample(value)) throw Error('Invalid native clock');
    return value;
  } finally { clearTimeout(timer); }
}

/** Must finish before any save hydration, settlement, UI or animation begins. */
export async function initializeGameClock() {
  let saved;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw !== null) { const parsed: unknown = JSON.parse(raw); validateSave(parsed); saved = parsed; }
  } catch {
    // GameStore owns the existing explicit recovery UI. Do not overwrite,
    // repair or derive a trusted timestamp from malformed saved data here.
  }
  const android = Capacitor.getPlatform() === 'android' && Capacitor.isNativePlatform();
  let initial: NativeClockSample | undefined;
  if (android) {
    try { initial = await sample(); }
    catch { clockNotice = 'تعذر التحقق من مدة الغياب. استؤنفت العدادات من آخر وقت محفوظ دون حذف تقدمك.'; }
  }
  if (saved && (!initial || !saved.clockAnchor || initial.bootCount < 0 ||
      initial.bootCount !== saved.clockAnchor.bootCount || initial.elapsedMs < saved.clockAnchor.elapsedMs))
    clockNotice = 'تعذر التحقق من مدة الغياب. استؤنفت العدادات من آخر وقت محفوظ دون حذف تقدمك.';
  gameClock.restore(saved?.lastSeen, saved?.clockAnchor, initial);
  if (!android) return;
  const refresh = async () => {
    if (busy || document.hidden) return;
    busy = true;
    try {
      gameClock.synchronize(await sample());
      window.dispatchEvent(new Event('game-clock-sync'));
    } catch {
      // Keep the last monotonic session clock, never fall back to wall time.
    } finally { busy = false; }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  // One tiny bridge sample every 15 seconds, not every frame or timer update.
  setInterval(() => { void refresh(); }, 15000);
}
