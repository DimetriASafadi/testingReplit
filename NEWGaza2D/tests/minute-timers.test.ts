import test from 'node:test';
import assert from 'node:assert/strict';
import { GameStore, SAVE_KEY, UPGRADE_BACKUP_KEY } from '../src/engine';
import { BUILDINGS, building, projects } from '../src/catalog';
import { activityDuration, buildingIncomePeriod, setMinuteTestTimers } from '../src/game-timing';
import { validateSave } from '../src/save';
import { outgoingTravelDuration, returnTravelDuration } from '../src/fleet-motion';
import { projectIncome } from '../src/economy';
import { clearingSeconds, clearingWorkDuration } from '../src/construction-rules';
import { readFileSync } from 'node:fs';

class MemoryStorage {
  value: string | null = null;
  getItem() { return this.value; }
  setItem(_key: string, value: string) { this.value = value; }
}
function setup() {
  const storage = new MemoryStorage(), store = new GameStore(storage);
  store.state.coins=1000000;store.state.districts[0].difficulty='easy';
  store.dispatch({ type: 'enter', districtId: 'zeitoun' });
  store.dispatch({type:'difficulty',difficulty:'easy'});
  return { store, storage };
}
test('construction and projects use final durations while all income waits four minutes', () => {
  assert.equal(buildingIncomePeriod(), 240000);
  assert.equal(buildingIncomePeriod('wheat'), 240000);
  for (const b of BUILDINGS) {
    const { store } = setup(), p = store.state.districts[0].plots[0];
    store.dispatch({ type: 'place', plotId: p.id, buildingId: b.id, orientation: 0 });
    assert.equal(p.endsAt - p.startedAt, b.duration * 1000);
    store.tick(p.endsAt - 1); assert.equal(p.status, 'building');
    store.tick(p.endsAt); assert.equal(p.status, 'built');
    if (b.income) {
      const period = buildingIncomePeriod(b.id);
      assert.throws(() => store.dispatch({ type: 'collectBuilding', plotId: p.id }), /04:00/);
      store.tick(p.incomeAt + period);
      const coins = store.state.coins;
      store.dispatch({ type: 'collectBuilding', plotId: p.id });
      assert.equal(store.state.coins - coins, b.income);
    }
    validateSave(store.state);
  }
  for (const finale of [false, true]) {
    const { store } = setup(), d = store.state.districts[0];
    for (const def of projects(finale)) {
      assert.equal(activityDuration(def.duration * 1000), 30000);
      if (def.period) assert.equal(activityDuration(def.period * 1000), 30000);
      if (finale) continue; // Coastal catalog uses the same centralized override.
      if (def.id === 'flag') {
        const plot = d.plots.find(p => p.status === 'empty')!;
        store.dispatch({ type: 'place', plotId: plot.id, buildingId: 'palestine_flag', orientation: 0 });
        assert.equal(plot.endsAt - plot.startedAt, building('palestine_flag').duration * 1000);
        store.tick(plot.endsAt);
        assert.equal(d.projects.find(p => p.id === 'flag')!.status, 'complete');
        continue;
      }
      store.dispatch({ type: 'project', projectId: def.id });
      const p = d.projects.find(x => x.id === def.id)!;
      assert.equal(p.endsAt - p.startedAt, def.duration * 1000);
      store.tick(p.endsAt);
      if (def.income) {
        if (def.period) store.tick(p.incomeAt + 60000);
        const before = store.state.coins;
        store.dispatch({ type: 'collectProject', projectId: def.id });
        assert.equal(store.state.coins - before, projectIncome(d,def));
      }
    }
    validateSave(store.state);
  }
});
test('convoy travel follows route distance while clearing uses size, with offline settlement exactly once', () => {
  const { store, storage } = setup(), d = store.state.districts[0], p = d.plots[0];
  store.dispatch({ type: 'place', plotId: 0, buildingId: 'recycling', orientation: 0 });
  store.tick(p.endsAt);
  store.dispatch({ type: 'place', plotId: 1, buildingId: 'equipment_store', orientation: 0 });
  store.tick(d.plots[1].endsAt);
  for (const kind of ['excavator', 'bulldozer', 'truck'] as const) store.dispatch({ type: 'buy', kind });
  const target = d.plots.find(x => x.status === 'rubble')!;
  store.dispatch({ type: 'clear', plotId: target.id });
  const j = store.state.jobs[0];
  const travel = outgoingTravelDuration(d.plots[1], target);
  assert.equal(j.arrival - j.departureAt!, travel);
  assert.ok(travel < 60000);
   assert.equal(j.workEnd - j.arrival, clearingSeconds(building(target.buildingId).floors)*1000);
  assert.equal(j.toolsReturnEnd! - j.returnStartAt!, returnTravelDuration(d.plots[1], target, travel));
  const restored = new GameStore(storage, j.workEnd);
  assert.equal(restored.state.districts[0].plots[target.id].status, 'empty');
  assert.equal(restored.state.inventory.value, 0);
  restored.tick(j.returnEnd);
  const value = restored.state.inventory.value;
  assert.ok(value > 0); assert.equal(restored.state.jobs.length, 0);
  const again = new GameStore(storage, j.returnEnd + 60000);
  assert.equal(again.state.inventory.value, value);
  validateSave(again.state);
});
test('existing counters retain deadlines and earned income without resetting on reload', () => {
  setMinuteTestTimers(false);
  const { store, storage } = setup(), d = store.state.districts[0];
  store.dispatch({ type: 'place', plotId: 0, buildingId: 'food_shop', orientation: 0 });
  store.tick(d.plots[0].endsAt);
  store.dispatch({ type: 'project', projectId: 'water' });
  const now = store.state.lastSeen + 7200000 + 30000;
  // Keep a long in-progress utility fixture and two accrued commercial periods.
  const ps = d.projects.find(p => p.id === 'water')!;
  ps.startedAt = now - 30000; ps.endsAt = now + 3570000;
  store.state.lastSeen = now;
  d.plots[0].incomeAt = now - 7200000;
  storage.setItem(SAVE_KEY, JSON.stringify(store.state));
  setMinuteTestTimers(true);
  const migrated = new GameStore(storage, now);
  const mp = migrated.state.districts[0].projects.find(p => p.id === 'water')!;
  assert.equal(mp.endsAt - mp.startedAt, 3600000);
  assert.equal(mp.endsAt - now, 3570000, 'unrelated test-profile changes never retime current construction');
  const coins = migrated.state.coins;
  migrated.dispatch({ type: 'collectBuilding', plotId: 0 });
  assert.equal(migrated.state.coins - coins, building('food_shop').income);
  const reloaded = new GameStore(storage, now + 1000);
  assert.equal(reloaded.state.districts[0].projects.find(p => p.id === 'water')!.endsAt, mp.endsAt);
  validateSave(reloaded.state);
});

test('small, medium and large rubble use final work times in every difficulty and timer profile', () => {
  try {
    for(const mode of [true,false]) for(const [difficulty,mult] of [['easy',1],['medium',1.2],['hard',1.4]] as const)
      for(const [id,seconds] of [['small_house',120],['medium_house',180],['housing_tower',180]] as const) {
        setMinuteTestTimers(mode);
        const {store}=setup(),d=store.state.districts[0];
        d.difficulty=difficulty;
        Object.assign(d.plots[0],{status:'built',buildingId:'recycling'});
        Object.assign(d.plots[1],{status:'built',buildingId:'equipment_store'});
        for(const kind of ['excavator','bulldozer','truck'] as const)store.dispatch({type:'buy',kind});
        const p=d.plots.find(p=>p.status==='rubble')!;p.buildingId=id;
        store.dispatch({type:'clear',plotId:p.id});
        const j=store.state.jobs[0],expected=Math.round(seconds*1000*mult);
        assert.equal(clearingWorkDuration(d,building(id).floors),expected);
        assert.equal(j.workEnd-j.arrival,expected);
        assert.equal(j.arrival-j.departureAt!,outgoingTravelDuration(d.plots[1],p));
        store.tick(j.workEnd-1);assert.equal(p.status,'rubble');
        store.tick(j.workEnd);assert.equal(p.status,'empty');
        validateSave(store.state);
      }
  } finally {setMinuteTestTimers(true);}
  const main=readFileSync('src/main.ts','utf8');
  assert.ok(main.includes('dur(clearingWorkDuration(d,b.floors))'),'quote uses the same production clearing duration as dispatch');
});

for(const stage of ['travel','work','return','offline'] as const) test(`legacy clearing upgrades once during ${stage} without duplicate materials`,()=>{
  setMinuteTestTimers(true);
  const {store}=setup(),d=store.state.districts[0];
  Object.assign(d.plots[0],{status:'built',buildingId:'recycling'});
  Object.assign(d.plots[1],{status:'built',buildingId:'equipment_store'});
  for(const kind of ['excavator','bulldozer','truck'] as const)store.dispatch({type:'buy',kind});
  const p=d.plots.find(p=>p.status==='rubble')!;p.buildingId='medium_house';
  store.dispatch({type:'clear',plotId:p.id});
  const s=structuredClone(store.state),j=s.jobs[0];
  delete s.clearingTimerVersion;
  const delta=j.workEnd-j.arrival-30000;
  for(const k of ['workEnd','returnEnd','returnStartAt','toolsReturnEnd','unloadAt','unloadStartAt','unloadEnd','truckHomeDepartureAt'] as const)
    if(j[k]!==undefined)j[k]-=delta;
  const now=stage==='travel'?j.start+1:stage==='work'?j.arrival+15000:stage==='return'?j.workEnd+1:j.returnEnd+60000;
  s.lastSeen=now;
  const values=new Map<string,string>(),original=JSON.stringify(s);
  values.set(SAVE_KEY,original);
  const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};
  const restored=new GameStore(storage,now),r=restored.state.jobs[0];
  assert.equal(values.get(UPGRADE_BACKUP_KEY),original);
  assert.equal(restored.state.clearingTimerVersion,1);
  if(stage==='travel'||stage==='work'){
    assert.equal(r.workEnd-r.arrival,180000);
    assert.equal(r.arrival-r.departureAt!,j.arrival-j.departureAt!);
    assert.equal(r.unloadAt!-r.workEnd,j.unloadAt!-j.workEnd);
    assert.equal(r.unloadEnd!-r.unloadStartAt!,6000);
    assert.equal(r.returnEnd-r.truckHomeDepartureAt!,j.returnEnd-j.truckHomeDepartureAt!);
    if(stage==='work')assert.equal((now-r.arrival)/(r.workEnd-r.arrival),.5);
    else assert.equal(r.arrival,j.arrival);
  }else if(stage==='return'){
    assert.equal(r.workEnd,j.workEnd,'finished work is never resurrected');
    assert.equal(restored.state.districts[0].plots[p.id].status,'empty');
  }else assert.equal(restored.state.jobs.length,0);
  const reloaded=new GameStore(storage,now);
  assert.deepEqual(reloaded.state,restored.state);
  assert.equal(values.get(UPGRADE_BACKUP_KEY),original);
  restored.tick(Math.max(now,r?.returnEnd??now)+60000);
  const inventory={...restored.state.inventory};
  assert.ok(inventory.value>0);
  assert.deepEqual(new GameStore(storage,restored.state.lastSeen+60000).state.inventory,inventory);
  validateSave(restored.state);
});

test('clearing timing upgrade rejects unknown versions and cannot replace the save if its backup fails',()=>{
  const {store}=setup(),s=structuredClone(store.state);
  assert.throws(()=>validateSave({...s,clearingTimerVersion:2}));
  delete s.clearingTimerVersion;
  const original=JSON.stringify(s);
  const storage={getItem:()=>original,setItem:()=>{throw Error('quota');}};
  assert.throws(()=>new GameStore(storage,s.lastSeen),/احتياطية/);
  assert.equal(storage.getItem(),original);
});
