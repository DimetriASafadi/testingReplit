import test from 'node:test';
import assert from 'node:assert/strict';
import { projectIncome } from '../src/economy';
import { GameStore, newGame, SAVE_KEY, UPGRADE_BACKUP_KEY } from '../src/engine';
import { BUILDINGS, building, projects } from '../src/catalog';
import { buildingIncomePeriod, activityDuration, setMinuteTestTimers } from '../src/game-timing';
import { districtIncome } from '../src/district-income';
import { validateSave } from '../src/save';
import { buildingIncomeDetails } from '../src/building-income';
import { buildingAccruedIncome } from '../src/building-disposal';

test('factory, farm, commercial and leisure payouts stay within their new base ranges', () => {
  const groups = [
    { ids: ['glass','cement','steel','asphalt','food_factory','water_treatment','wood_factory','drinks_factory','juice_factory','recycling'], min: 900, max: 1200 },
    { ids: ['wheat','citrus','olive','vegetables','strawberry','cattle','palms','corn','grapes'], min: 200, max: 400 },
    { ids: ['food_shop','clothes_shop','shoe_shop','traditional_mall','modern_mall','zoo','falafel','shawarma','western_food','luxury_restaurant','cafe','snack_kiosk','sports_club','recreation_park','household_shop','supermarket','toy_shop','juice_shop'], min: 300, max: 500 },
  ];
  for (const group of groups) {
    const values = group.ids.map(id => building(id).income);
    assert.equal(Math.min(...values), group.min);
    assert.equal(Math.max(...values), group.max);
    assert.ok(values.every(value => value >= group.min && value <= group.max));
  }
  for (const id of ['protective_trees','ornamental_trees','school','hospital','mosque','church','palestine_flag','municipality','work','equipment_store']) {
    assert.equal(building(id).income, 0, `${id} remains non-income-generating`);
  }
});

class Storage {
  value: string | null = null;
  getItem() { return this.value; }
  setItem(_key: string, value: string) { this.value = value; }
}
test('legacy 30-second income progress is migrated once to 10-minute buildings and 15-minute farms', () => {
  setMinuteTestTimers(true);
  const now = Date.now() + 1_000_000;
  const previous = newGame(now);
  previous.timerProfile = 'test-30s';
  delete previous.incomeTimerVersion;
  const district = previous.districts[0];
  district.difficulty = 'easy';
  Object.assign(district.plots[0], { status: 'built', buildingId: 'food_shop', incomeAt: now - 15_000 });
  Object.assign(district.plots[1], { status: 'built', buildingId: 'wheat', incomeAt: now - 40_000 });
  const original = JSON.stringify(previous);
  class MigrationStorage {
    values = new Map<string, string>();
    getItem(key: string) { return this.values.get(key) ?? null; }
    setItem(key: string, value: string) { this.values.set(key, value); }
  }
  const storage = new MigrationStorage();
  storage.setItem(SAVE_KEY, original);
  const migrated = new GameStore(storage, now);
  const plots = migrated.state.districts[0].plots;
  assert.equal(storage.getItem(UPGRADE_BACKUP_KEY), original);
  assert.equal(plots[0].incomeAt, now - 300_000, 'commercial income keeps its relative cycle progress');
  assert.equal(plots[1].incomeAt, now - 900_000, 'a payout already earned under the old timer remains ready');
  assert.equal(buildingIncomeDetails(plots[0], now).amount, 0);
  assert.equal(buildingIncomeDetails(plots[1], now).amount, building('wheat').income);
  assert.equal(migrated.state.incomeTimerVersion, 1);
  validateSave(migrated.state);
});
for(const testMode of [true,false]){
  test(`desalination income survives reload, waits for collection, and never accumulates cycles (${testMode?'test':'final'} timers)`,()=>{
    setMinuteTestTimers(testMode);
    const now=Date.now()+600000,storage=new Storage(),store=new GameStore(storage,now);
    store.dispatch({type:'enter',districtId:'zeitoun'});
    store.dispatch({type:'difficulty',difficulty:'medium'});
    const d=store.state.districts[0],p=d.plots[0],def=building('water_treatment'),period=buildingIncomePeriod();
    assert.equal(def.name,'محطة تحلية المياه');
    assert.ok(def.income>0);
    assert.equal(projects(false).find(p=>p.id==='water')!.income,0,'network remains distinct from the revenue-producing plant');
    Object.assign(p,{status:'building',buildingId:def.id,startedAt:now,endsAt:now+period,incomeAt:0});
    assert.equal(buildingIncomeDetails(p,now+period*100).amount,0,'no income during construction');
    Object.assign(p,{status:'built',startedAt:now-period*200,endsAt:now-period*199,
      incomeAt:now-period*100,incomeFactor:.8});
    const payout=Math.floor(def.income*.8);
    assert.equal(buildingIncomeDetails(p,now).amount,payout);
    assert.equal(buildingIncomeDetails(p,now+period*100).amount,payout);
    storage.setItem('newgaza2d-save-v1',JSON.stringify(store.state));
    const restored=new GameStore(storage,now),coins=restored.state.coins;
    assert.equal(districtIncome(restored.state.districts[0],now).total,payout);
    restored.dispatch({type:'collectBuilding',plotId:p.id});
    assert.equal(restored.state.coins,coins+payout);
    assert.throws(()=>restored.dispatch({type:'collectBuilding',plotId:p.id}),/يجهز الدخل/);
    const again=new GameStore(storage,now);
    assert.equal(buildingIncomeDetails(again.state.districts[0].plots[0],now).nextAt,now+period);
    again.tick(now+period-1);
    assert.equal(districtIncome(again.state.districts[0],again.state.lastSeen).total,0);
    again.tick(now+period);
    again.dispatch({type:'collectAllIncome'});
    assert.equal(again.state.coins,coins+payout*2);
    validateSave(again.state);
  });
}
for (const testMode of [true, false]) {
  test(`displayed building payout equals single, bulk and disposal calculation (${testMode ? 'minute' : 'normal'})`, () => {
    setMinuteTestTimers(testMode);
    const now = Date.now() + 600000, storage = new Storage(), store = new GameStore(storage, now);
    store.dispatch({ type: 'enter', districtId: 'zeitoun' });
    store.dispatch({type:'difficulty',difficulty:'medium'});
    const d = store.state.districts[0], plot = d.plots[0], period = buildingIncomePeriod();
    Object.assign(plot, { status: 'built', buildingId: 'food_shop', startedAt: now - period * 6,
      endsAt: now - period * 5, incomeAt: now - period * 3.25 });
    const shown = buildingIncomeDetails(plot, now);
    assert.equal(shown.periods, 1);
    assert.equal(shown.amount, building(plot.buildingId).income);
    assert.ok(shown.nextAt <= now);
    assert.equal(buildingIncomeDetails(plot, now + period * 100).amount, shown.amount);
    assert.equal(districtIncome(d, now).total, shown.amount);
    assert.equal(buildingAccruedIncome(plot, now), shown.amount);
    const before = store.state.coins;
    store.dispatch({ type: 'collectBuilding', plotId: plot.id });
    assert.equal(store.state.coins - before, shown.amount);
    assert.equal(buildingIncomeDetails(plot, now).amount, 0);
    assert.equal(buildingIncomeDetails(plot, now).nextAt, now + period);
    assert.equal(buildingIncomeDetails(plot, now + period - 1).amount, 0);
    assert.equal(buildingIncomeDetails(plot, now + period).amount, Math.floor(shown.perPeriod*.8));
    assert.equal(buildingIncomeDetails({ ...plot, status: 'building' }, now + period).amount, 0);
    validateSave(store.state);
  });
}
for (const testMode of [true, false]) {
  test(`collect all is district-scoped, persistent and exactly once (${testMode ? 'minute' : 'normal'} timers)`, () => {
    setMinuteTestTimers(testMode);
    const now = Date.now() + 600000, storage = new Storage(), store = new GameStore(storage, now);
    store.dispatch({ type: 'enter', districtId: 'zeitoun' });
    store.dispatch({type:'difficulty',difficulty:'easy'});
    const d = store.state.districts[0], other = store.state.districts[1];
    const period = buildingIncomePeriod();
    const home = building('food_shop');
    for (const [i, age] of [[0, 3.25], [1, .5]] as const) Object.assign(d.plots[i], {
      status: 'built', buildingId: home.id, startedAt: now - period * 5, endsAt: now - period * 4,
      incomeAt: now - period * age,
    });
    Object.assign(d.plots[2], { status: 'building', buildingId: home.id, startedAt: now - 1000, endsAt: now + 60000, incomeAt: 0 });
    Object.assign(other.plots[0], { status: 'built', buildingId: home.id, startedAt: now - period * 5, endsAt: now - period * 4, incomeAt: now - period * 3 });
    const definitions = projects(false);
    for (const id of ['power', 'services', 'commerce']) {
      const p = d.projects.find(p => p.id === id)!;
      const def = definitions.find(p => p.id === id)!;
      Object.assign(p, { status: def.income > 0 && !def.period ? 'ready' : 'complete',
        startedAt: now - period * 5, endsAt: now - period * 4,
        incomeAt: id === 'commerce' ? now - activityDuration(def.period * 1000) * 2.5 : now - period * 4 });
    }
    const inventory = structuredClone(store.state.inventory), outside = structuredClone(other);
    validateSave(store.state);
    const before = store.state.coins, available = districtIncome(d, now);
    const expected = home.income;
    assert.equal(available.total, expected);
    assert.equal(available.count, 1);
    store.dispatch({ type: 'collectAllIncome' });
    assert.equal(store.state.coins, before + expected);
    assert.equal(d.plots[0].incomeAt, now);
    assert.equal(d.projects.find(p => p.id === 'commerce')!.status, 'complete');
    assert.deepEqual(store.state.districts[1], outside);
    assert.deepEqual(store.state.inventory, inventory);
    assert.equal(districtIncome(d, now).total, 0);
    assert.throws(() => store.dispatch({ type: 'collectAllIncome' }), /لا يوجد دخل جاهز/);
    const restored = new GameStore(storage, now);
    assert.equal(restored.state.coins, before + expected);
    assert.throws(() => restored.dispatch({ type: 'collectBuilding', plotId: 0 }), /يجهز الدخل/);
    restored.tick(now + period / 2);
    assert.equal(districtIncome(restored.state.districts[0], restored.state.lastSeen).plots.length, 1);
    restored.dispatch({ type: 'map' });
    assert.throws(() => restored.dispatch({ type: 'collectAllIncome' }), /اختر حيًا/);
    validateSave(restored.state);
  });
}
test('only economic producers earn income; saved homes cannot pay through any collection path', () => {
  const producers = [
    'glass','cement','steel','asphalt','food_factory','water_treatment','recycling',
    'wheat','citrus','olive','vegetables','strawberry','cattle','palms','corn',
    'food_shop','clothes_shop','shoe_shop','traditional_mall','modern_mall',
    'falafel','shawarma','western_food','luxury_restaurant','cafe','snack_kiosk',
    'sports_club','recreation_park','wood_factory','household_shop','zoo',
    'supermarket','toy_shop','juice_shop','drinks_factory','juice_factory','grapes',
  ];
  assert.deepEqual(BUILDINGS.filter(b => b.income > 0).map(b => b.id).sort(), producers.sort());
  setMinuteTestTimers(true);
  const now = Date.now() + 600000, storage = new Storage(), store = new GameStore(storage, now);
  store.dispatch({ type: 'enter', districtId: 'zeitoun' });
  store.dispatch({type:'difficulty',difficulty:'easy'});
  const d = store.state.districts[0], homes = BUILDINGS.filter(b => b.category === 'housing');
  for (const [i, def] of homes.entries()) Object.assign(d.plots[i], {
    status: 'built', buildingId: def.id, startedAt: now - 360000, endsAt: now - 300000, incomeAt: now - 240000,
  });
  const before = store.state.coins;
  storage.setItem('newgaza2d-save-v1', JSON.stringify(store.state));
  const restored = new GameStore(storage, now + 1000);
  for (const [i, def] of homes.entries()) {
    const plot = restored.state.districts[0].plots[i];
    assert.equal(plot.buildingId, def.id);
    assert.equal(buildingIncomeDetails(plot, restored.state.lastSeen).amount, 0);
    assert.equal(buildingAccruedIncome(plot, restored.state.lastSeen), 0);
    assert.throws(() => restored.dispatch({ type: 'collectBuilding', plotId: plot.id }), /لا ينتج دخلًا/);
  }
  assert.equal(districtIncome(restored.state.districts[0], restored.state.lastSeen).total, 0);
  assert.throws(() => restored.dispatch({ type: 'collectAllIncome' }), /لا يوجد دخل جاهز/);
  assert.equal(restored.state.coins, before);
  const plot = restored.state.districts[0].plots[0];
  const sale = Math.floor(building(plot.buildingId).cost / 2);
  restored.dispatch({ type: 'sellBuilding', plotId: plot.id });
  assert.equal(restored.state.coins, before + sale);
});
