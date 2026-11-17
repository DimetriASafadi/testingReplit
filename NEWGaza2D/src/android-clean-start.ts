import { newGame, SAVE_KEY, UPGRADE_BACKUP_KEY } from './engine';
import { gameNow } from './game-clock';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const ANDROID_CLEAN_START_KEY = 'newgaza2d-android-clean-start';
// A content-policy epoch, NOT an APK version: future ordinary updates keep it.
// A fresh reset was explicitly requested with the revised construction schedule.
export const ANDROID_CLEAN_START_EPOCH = '2026-11-construction-schedule-reset';

/**
 * Explicitly approved clean start for this Android save generation.
 * Run before creating GameStore or installing save-on-exit listeners.
 * Reopening, rotating, or updating the APK again must not reset new progress.
 * Browser/iOS saves and language/audio preferences are not touched.
 */
export function prepareAndroidFreshStart(platform: string, storage: Storage, now = gameNow()): boolean {
  if (platform !== 'android') return false;
  if (storage.getItem(ANDROID_CLEAN_START_KEY) === ANDROID_CLEAN_START_EPOCH) return false;
  // Do not leave a historical backup that could restore the retired generation.
  // If the fresh-save write fails, startup stops; we never enter a half-initialized game.
  storage.removeItem(UPGRADE_BACKUP_KEY);
  storage.setItem(SAVE_KEY, JSON.stringify(newGame(now)));
  // Mark only after cleanup succeeds. Failure stops startup, before any new
  // gameplay is possible; retrying is safe. Keep this outside the save so a
  // later damaged save enters normal recovery rather than being silently wiped.
  storage.setItem(ANDROID_CLEAN_START_KEY, ANDROID_CLEAN_START_EPOCH);
  return true;
}
