import { Capacitor, registerPlugin } from '@capacitor/core';
import { gameClock, isNativeClockSample, type NativeClockSample } from './game-clock';
import { validateSave } from './save';
import { SAVE_KEY } from './engine';

const nativeClock = registerPlugin<{ sample(): Promise<NativeClockSample> }>('NewGazaClock');
let busy = false;
let removeListeners: (() => void) | undefined;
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
  removeListeners?.();
  removeListeners = undefined;
  clockNotice = '';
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
    catch { /* Offline fallback is intentional; lack of a bridge must not pause normal absence. */ }
  }
  gameClock.restore(saved?.lastSeen, saved?.clockAnchor, initial);
  if (gameClock.restoreSource === 'clock-change')
    clockNotice = 'لوحظ تغيير في ساعة الهاتف. تم تجاهل فرق الوقت غير الموثوق؛ تقدمك محفوظ والعدادات مستمرة.';
  else if (saved && gameClock.restoreSource === 'legacy')
    clockNotice = 'تم تحديث حفظ الوقت. سيُحتسب الغياب القادم تلقائيًا دون الحاجة لترك اللعبة مفتوحة.';
  if (typeof document === 'undefined') return;
  const doc = document, win = window;
  let pendingResume = false;
  const refresh = async (resuming = false) => {
    pendingResume ||= resuming;
    if (busy || doc.hidden) return;
    busy = true;
    try {
      let value: NativeClockSample | undefined;
      if (android) { try { value = await sample(); } catch { /* Bounded offline fallback on resume. */ } }
      if (doc.hidden) return;
      if (pendingResume) { gameClock.resume(value); pendingResume = false; }
      else if (value) gameClock.synchronize(value);
      win.dispatchEvent(new Event('game-clock-sync'));
    } finally { busy = false; }
  };
  const visibility = () => { if (doc.hidden) gameClock.suspend(); else void refresh(true); };
  const hide = () => gameClock.suspend();
  const show = (event: PageTransitionEvent) => { if (event.persisted) void refresh(true); };
  doc.addEventListener('visibilitychange', visibility);
  win.addEventListener('pagehide', hide);
  win.addEventListener('pageshow', show);
  // One tiny bridge sample every 15 seconds, not every frame or timer update.
  const interval = android ? setInterval(() => { void refresh(); }, 15000) : undefined;
  removeListeners = () => {
    clearInterval(interval);
    doc.removeEventListener('visibilitychange', visibility);
    win.removeEventListener('pagehide', hide);
    win.removeEventListener('pageshow', show);
  };
  if (doc.hidden) gameClock.suspend();
}
