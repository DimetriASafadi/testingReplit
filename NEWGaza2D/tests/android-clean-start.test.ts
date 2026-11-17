import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareAndroidFreshStart, ANDROID_CLEAN_START_KEY, ANDROID_CLEAN_START_EPOCH } from '../src/android-clean-start';
import { GameStore, newGame, SAVE_KEY, UPGRADE_BACKUP_KEY } from '../src/engine';
import { validateSave } from '../src/save';

const NOW = 1_800_000_000_000;
class Storage {
  values = new Map<string,string>();
  fail = '';
  getItem(key: string) { if(this.fail==='read')throw Error('blocked'); return this.values.get(key)??null; }
  setItem(key: string,value: string) { if(this.fail===key)throw Error('quota'); this.values.set(key,value); }
  removeItem(key: string) { if(this.fail==='remove')throw Error('blocked'); this.values.delete(key); }
}

test('Android update replaces all retired progress and backup with one valid fresh game, retaining preferences', () => {
  const storage=new Storage(),old=newGame(NOW-10000);
  old.coins=987654;old.gems=123;old.inventory.iron=900;
  old.currentDistrict=old.districts[5].id;old.campaignStart=old.currentDistrict;
  old.districts[0].claimed=true;
  storage.values.set(SAVE_KEY,JSON.stringify(old));
  storage.values.set(UPGRADE_BACKUP_KEY,'retired backup');
  storage.values.set('newgaza2d-language','en');
  storage.values.set('newgaza2d-audio-v1','{"enabled":false}');
  assert.equal(prepareAndroidFreshStart('android',storage,NOW),true);
  const fresh=JSON.parse(storage.getItem(SAVE_KEY)!);
  validateSave(fresh);
  assert.deepEqual(fresh,newGame(NOW));
  assert.equal(fresh.coins,350000);assert.equal(fresh.gems,0);
  assert.equal(fresh.currentDistrict,null);assert.equal(fresh.campaignStart,null);
  assert.equal(fresh.districts.some((d:any)=>d.claimed),false);
  assert.equal(storage.getItem(UPGRADE_BACKUP_KEY),null);
  assert.equal(storage.getItem(ANDROID_CLEAN_START_KEY),ANDROID_CLEAN_START_EPOCH);
  assert.equal(storage.getItem('newgaza2d-language'),'en');
  assert.equal(storage.getItem('newgaza2d-audio-v1'),'{"enabled":false}');
});

for(const old of [null,'{broken legacy save'])test(`clean start works for ${old===null?'fresh installation':'damaged retired save'}`, () => {
  const storage=new Storage();
  if(old!==null)storage.values.set(SAVE_KEY,old);
  assert.equal(prepareAndroidFreshStart('android',storage,NOW),true);
  assert.equal(new GameStore(storage,NOW).state.coins,350000);
});

test('reopening or updating again preserves newly earned progress, and later corruption enters recovery instead of resetting', () => {
  const storage=new Storage();
  prepareAndroidFreshStart('android',storage,NOW);
  const store=new GameStore(storage,NOW);
  store.state.coins=456789;store.state.gems=19;
  storage.setItem(SAVE_KEY,store.exportSave());
  const saved=storage.getItem(SAVE_KEY);
  assert.equal(prepareAndroidFreshStart('android',storage,NOW+60000),false);
  assert.equal(storage.getItem(SAVE_KEY),saved);
  assert.equal(new GameStore(storage,NOW+60000).state.coins,456789);
  assert.equal(new GameStore(storage,NOW+60000).state.gems,19);
  storage.setItem(SAVE_KEY,'{damaged new progress');
  assert.equal(prepareAndroidFreshStart('android',storage,NOW+120000),false);
  assert.throws(()=>new GameStore(storage,NOW+120000));
  assert.equal(storage.getItem(SAVE_KEY),'{damaged new progress');
});

for(const previousEpoch of ['2026-11-balance-reset','2026-11-offline-clock-reset'])test(`the requested clean generation resets ${previousEpoch} exactly once`, () => {
  const storage=new Storage(),old=newGame(NOW-60000);
  old.coins=999999;old.gems=99;
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  storage.setItem(UPGRADE_BACKUP_KEY,'previous generation backup');
  storage.setItem(ANDROID_CLEAN_START_KEY,previousEpoch);
  assert.notEqual(ANDROID_CLEAN_START_EPOCH,previousEpoch);
  assert.equal(prepareAndroidFreshStart('android',storage,NOW),true);
  assert.deepEqual(JSON.parse(storage.getItem(SAVE_KEY)!),newGame(NOW));
  assert.equal(storage.getItem(UPGRADE_BACKUP_KEY),null);
  const fresh=JSON.parse(storage.getItem(SAVE_KEY)!);
  fresh.coins=345678;fresh.gems=7;
  storage.setItem(SAVE_KEY,JSON.stringify(fresh));
  assert.equal(prepareAndroidFreshStart('android',storage,NOW+60000),false);
  assert.equal(new GameStore(storage,NOW+60000).state.coins,345678);
  assert.equal(new GameStore(storage,NOW+60000).state.gems,7);
});

test('browser and iOS do not even access storage through the Android reset policy', () => {
  const storage=new Storage();storage.fail='read';
  assert.equal(prepareAndroidFreshStart('web',storage,NOW),false);
  assert.equal(prepareAndroidFreshStart('ios',storage,NOW),false);
  assert.equal(storage.values.size,0);
});

for(const failure of ['read','remove',SAVE_KEY,ANDROID_CLEAN_START_KEY])test(`storage failure ${failure} blocks startup without committing completion; retry succeeds`, () => {
  const storage=new Storage();
  storage.setItem(SAVE_KEY,'retired save');
  storage.setItem(UPGRADE_BACKUP_KEY,'retired backup');
  storage.fail=failure;
  assert.throws(()=>prepareAndroidFreshStart('android',storage,NOW));
  assert.notEqual(storage.values.get(ANDROID_CLEAN_START_KEY),ANDROID_CLEAN_START_EPOCH);
  storage.fail='';
  assert.equal(prepareAndroidFreshStart('android',storage,NOW+1000),true);
  assert.equal(new GameStore(storage,NOW+1000).state.coins,350000);
  assert.equal(storage.getItem(UPGRADE_BACKUP_KEY),null);
});

test('Android clean start executes before store hydration and save-on-exit listeners', () => {
  const source=readFileSync('src/main.ts','utf8');
  const guard=source.indexOf('prepareAndroidFreshStart(Capacitor.getPlatform(), localStorage);');
  assert.ok(guard>=0);
  assert.ok(guard<source.indexOf('store = new GameStore();'));
  assert.ok(guard<source.indexOf("document.addEventListener('visibilitychange'"));
  assert.ok(guard<source.indexOf('setInterval('));
});
