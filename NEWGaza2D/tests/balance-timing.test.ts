import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, building, projects } from '../src/catalog';
import { BUILDING_MINUTES, buildingWorkDuration, STREET_WORK_MS, actualWorkDuration } from '../src/construction-rules';
import { DIFFICULTIES, streetPavingCost, workDuration } from '../src/economy';
import { GameStore, newGame, SAVE_KEY, UPGRADE_BACKUP_KEY } from '../src/engine';
import { buildingIncomePeriod, incomeIntervalLabel } from '../src/game-timing';
import { incomeClock } from '../src/income-clock';
import { buildingIncomeDetails } from '../src/building-income';
import { setTestTimers, wheelCooldown, effectiveDuration, FINAL_TIMING } from '../src/timing-settings';
import { LEGACY_WHEEL_PRIZES, WHEEL_PRIZES, savedWheelPrize, wheelReward } from '../src/rewards';
import { validateSave } from '../src/save';
import { roadsFor } from '../src/roads';

const BASE = 1_800_000_000_000;
class Storage {
  values=new Map<string,string>(); fail=false;
  getItem(k:string){return this.values.get(k)??null;}
  setItem(k:string,v:string){if(this.fail)throw Error('quota');this.values.set(k,v);}
}
beforeEach(()=>setTestTimers(true));

// Independent acceptance table, not derived from the configuration under test.
const EXPECTED = {
  work:1,equipment_store:1,recycling:1,glass:90,cement:90,steel:120,asphalt:30,food_factory:120,water_treatment:120,
  small_house:7,medium_house:17,villa:30,housing_4:40,housing_6:50,housing_complex:120,modern_housing:100,
  traditional_housing:40,housing_tower:110,tourist_villa:50,wheat:30,citrus:40,olive:40,vegetables:35,
  strawberry:35,cattle:70,palms:35,corn:40,protective_trees:25,ornamental_trees:30,
  food_shop:35,clothes_shop:40,shoe_shop:35,traditional_mall:90,modern_mall:120,municipality:30,
  zoo:55,falafel:35,shawarma:45,western_food:75,luxury_restaurant:120,cafe:45,snack_kiosk:30,
  school:90,hospital:120,mosque:90,church:90,sports_club:65,recreation_park:110,wood_factory:75,
  household_shop:50,supermarket:55,toy_shop:50,juice_shop:45,drinks_factory:90,juice_factory:95,grapes:35,palestine_flag:60,
};
test('existing balanced saves retain active deadlines when the construction schedule changes',()=>{
  const state=newGame(BASE),d=state.districts[0],storage=new Storage();
  Object.assign(d.plots[0],{status:'building',buildingId:'glass',startedAt:BASE-60000,endsAt:BASE+29*60000});
  Object.assign(d.projects[0],{status:'building',startedAt:BASE-60000,endsAt:BASE+89*60000});
  storage.setItem(SAVE_KEY,JSON.stringify(state));
  const restored=new GameStore(storage,BASE).state.districts[0];
  assert.equal(restored.plots[0].endsAt,BASE+29*60000);
  assert.equal(restored.projects[0].endsAt,BASE+89*60000);
  validateSave(new GameStore(storage,BASE).state);
});
test('every catalogue building has its exact requested minutes in every difficulty, independent of test mode',()=>{
  assert.deepEqual(BUILDING_MINUTES,EXPECTED);
  assert.deepEqual(BUILDINGS.map(b=>b.id).sort(),Object.keys(EXPECTED).sort());
  for(const mode of [true,false]) {
    setTestTimers(mode);
    const d=newGame(BASE).districts[0];
    for(const [difficulty,policy] of Object.entries(DIFFICULTIES)){
      d.difficulty=difficulty as typeof d.difficulty;
      for(const [id,minutes] of Object.entries(EXPECTED)){
        assert.equal(building(id).duration,minutes*60,id);
        assert.equal(buildingWorkDuration(d,building(id).duration*1000),Math.round(minutes*60000*policy.time),`${id}:${difficulty}`);
      }
      assert.equal(buildingWorkDuration(d,STREET_WORK_MS),Math.round(30*60000*policy.time));
      for(const p of projects()) {
        const minutes={water:150,power:150,housing:160,park:90,services:120,commerce:95,flag:60}[p.id as 'water'];
        assert.equal(p.duration,minutes*60,p.id);
        assert.equal(workDuration(d,p.duration*1000),Math.round(minutes*60000*policy.time));
      }
    }
  }
});
for(const difficulty of ['easy','medium','hard'] as const) {
  test(`actual placement and acceleration use the full table on ${difficulty}`,()=>{
    const store=new GameStore(new Storage(),BASE);
    store.dispatch({type:'enter',districtId:'zeitoun'});
    store.dispatch({type:'difficulty',difficulty});
    store.state.coins=10_000_000; store.state.gems=1000;
    const d=store.state.districts[0];
    // All placements at once are safe: each has its own plot, not a live timer.
    for(const [i,b] of BUILDINGS.entries()){
      d.plots[i].status='empty';
      store.dispatch({type:'place',plotId:i,buildingId:b.id,orientation:0,accelerate:i%2===0});
      const p=d.plots[i];
      assert.equal(p.endsAt-p.startedAt,Math.round(b.duration*1000*DIFFICULTIES[difficulty].time/(i%2===0?2:1)),b.id);
    }
    validateSave(store.state);
  });
}
test('all productive buildings pay once at 240 seconds, without stacked offline income, in all difficulties',()=>{
  for(const difficulty of ['easy','medium','hard'] as const) {
    const d=newGame(BASE).districts[0]; d.difficulty=difficulty;
    for(const [i,b] of BUILDINGS.filter(b=>b.income>0).entries()){
      const p={...d.plots[i],status:'built' as const,buildingId:b.id,incomeAt:BASE,incomeFactor:DIFFICULTIES[difficulty].income};
      assert.equal(buildingIncomePeriod(b.id),240000);
      assert.equal(buildingIncomeDetails(p,BASE+239000).amount,0);
      assert.equal(buildingIncomeDetails(p,BASE+239999).amount,0);
      const expected=Math.floor(b.income*DIFFICULTIES[difficulty].income);
      assert.equal(buildingIncomeDetails(p,BASE+240000).amount,expected);
      assert.equal(buildingIncomeDetails(p,BASE+240000*1000).amount,expected);
    }
  }
});
test('numeric income countdown has stable MM:SS boundaries and no units',()=>{
  assert.equal(incomeIntervalLabel(),'04:00');
  for(const [ms,expected] of [[240000,'04:00'],[239000,'03:59'],[1001,'00:02'],[1000,'00:01'],[1,'00:01'],[0,'00:00'],[-100,'00:00']] as const)
    assert.equal(incomeClock(ms),expected);
});
test('15,000 full-street quote prorates legacy partial streets and accepts zero only for fully paved streets',()=>{
  for(const total of [12,13,14,17]){
    assert.equal(streetPavingCost(total,total),15000);
    assert.equal(streetPavingCost(total,0),0);
    assert.equal(streetPavingCost(total,total-1),Math.round(15000*(total-1)/total));
  }
  for(const [a,b] of [[0,0],[5,-1],[5,6],[5,.5]])assert.throws(()=>streetPavingCost(a,b));
});
test('income migration distinguishes the previous 10/15-minute version from historical 30-second saves',()=>{
  const previous=newGame(BASE); previous.incomeTimerVersion=1;delete previous.balanceVersion;
  const d=previous.districts[0]; d.difficulty='easy';
  for(const [i,id,elapsed] of [[0,'food_shop',300000],[1,'wheat',450000],[2,'cattle',1200000]] as const)
    Object.assign(d.plots[i],{status:'built',buildingId:id,incomeAt:BASE-elapsed});
  const storage=new Storage(),original=JSON.stringify(previous);
  storage.setItem(SAVE_KEY,original);
  const store=new GameStore(storage,BASE),plots=store.state.districts[0].plots;
  assert.equal(plots[0].incomeAt,BASE-120000);
  assert.equal(plots[1].incomeAt,BASE-120000);
  assert.equal(plots[2].incomeAt,BASE-240000);
  assert.equal(storage.getItem(UPGRADE_BACKUP_KEY),original);
  assert.equal(buildingIncomeDetails(plots[2],BASE).amount,building('cattle').income);
  const restored=new GameStore(storage,BASE+1000);
  assert.equal(restored.state.districts[0].plots[0].incomeAt,plots[0].incomeAt);
  assert.equal(storage.getItem(UPGRADE_BACKUP_KEY),original,'reload never replaces the pre-upgrade backup');
  validateSave(restored.state);
});
test('in-progress accelerated construction and projects retain progress; overdue construction is not resurrected',()=>{
  const previous=newGame(BASE);delete previous.balanceVersion;
  const d=previous.districts[0];d.difficulty='hard';
  Object.assign(d.plots[0],{status:'building',buildingId:'housing_6',startedAt:BASE-7500,endsAt:BASE+22500,accelerated:true});
  Object.assign(d.plots[1],{status:'building',buildingId:'small_house',startedAt:BASE-35000,endsAt:BASE-5000});
  Object.assign(d.projects[0],{status:'building',startedAt:BASE-15000,endsAt:BASE+15000});
  const storage=new Storage(); storage.setItem(SAVE_KEY,JSON.stringify(previous));
  const store=new GameStore(storage,BASE),nd=store.state.districts[0],p=nd.plots[0];
  const duration=Math.round(50*60000*1.4)/2;
  assert.equal(p.endsAt-p.startedAt,duration);
  assert.equal(BASE-p.startedAt,duration*.25);
  assert.equal(nd.projects[0].endsAt-BASE,Math.round(150*60000*1.4)*.5);
  assert.equal(nd.plots[1].status,'built');
  assert.equal(nd.plots[1].endsAt,BASE-5000);
  assert.deepEqual(new GameStore(storage,BASE).state,store.state);
  validateSave(store.state);
});
for(const offset of [0,8000,16000,22000,33000,45000]) {
  test(`legacy road migration retains stage and travel at offset ${offset}`,()=>{
    const old=newGame(BASE+offset);delete old.balanceVersion;
    const d=old.districts[0];d.difficulty='medium';d.difficultyChosen=true;old.currentDistrict=d.id;
    Object.assign(d.plots[0],{status:'built',buildingId:'asphalt'});
    Object.assign(d.plots[1],{status:'built',buildingId:'equipment_store'});
    old.units=[{id:'unit-1',kind:'bulldozer',purchasePrice:5000,level:1,home:{districtId:d.id,warehouseId:1}}];
    old.pavers=[{id:'paver-2',cost:10000}];old.sequence=2;
    const roadId=roadsFor(d.id)[0].id;
    const route:[number,number][]=[[0,0],[1,0]];
    d.roadWorks=[{roadId,machineId:'paver-2',factoryId:0,route,start:BASE,arrival:BASE+5000,workEnd:BASE+40000,returnEnd:BASE+50000,
      preparation:{unitId:'unit-1',warehouseId:1,route,sandEnd:BASE+12500,aggregateEnd:BASE+20000,asphaltStart:BASE+25000,dozerReturnEnd:BASE+25000}}];
    old.wheel={startedAt:BASE-5000,nextAt:BASE+25000,cooldownMs:30000,result:1};
    old.ads={nextAt:0,spinCredits:0,batchUsed:5,batchNextAt:BASE+500000};
    const storage=new Storage();storage.setItem(SAVE_KEY,JSON.stringify(old));
    const phase=(w:NonNullable<typeof d.roadWorks>[number],now:number)=>
      now<w.arrival?0:now<w.preparation!.sandEnd?1:now<w.preparation!.aggregateEnd?2:now<w.preparation!.asphaltStart?3:now<w.workEnd?4:5;
    const original=structuredClone(d.roadWorks[0]),now=BASE+offset;
    const store=new GameStore(storage,now),w=store.state.districts[0].roadWorks![0],p=w.preparation!;
    assert.equal(phase(w,now),phase(original,now));
    assert.equal(w.arrival-w.start,5000);
    assert.equal(p.asphaltStart-p.aggregateEnd,5000);
    assert.equal(p.dozerReturnEnd-p.aggregateEnd,5000);
    assert.equal(w.returnEnd-w.workEnd,10000);
    assert.equal(p.aggregateEnd-w.arrival+w.workEnd-p.asphaltStart,offset<40000?30*60000*1.2:30000);
    assert.equal(store.state.wheel!.nextAt,old.wheel.nextAt);
    assert.deepEqual(store.state.ads,old.ads);
    assert.deepEqual(new GameStore(storage,now).state,store.state);
    validateSave(store.state);
  });
}
test('new balance migration does not alter clearing jobs, advertisements or wheel cooldowns',()=>{
  const storage=new Storage(),store=new GameStore(storage,BASE);
  store.dispatch({type:'enter',districtId:'zeitoun'});store.dispatch({type:'difficulty',difficulty:'hard'});
  const d=store.state.districts[0];
  Object.assign(d.plots[0],{status:'built',buildingId:'recycling'});
  Object.assign(d.plots[1],{status:'built',buildingId:'equipment_store'});
  for(const kind of ['bulldozer','excavator','truck'] as const)store.dispatch({type:'buy',kind});
  store.dispatch({type:'clear',plotId:3});
  const old=structuredClone(store.state);delete old.balanceVersion;
  old.wheel={startedAt:BASE-5000,nextAt:BASE+25000,cooldownMs:30000,result:5};
  old.ads={nextAt:BASE+100000,spinCredits:0,batchUsed:0};
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  const migrated=new GameStore(storage,BASE);
  assert.deepEqual(migrated.state.jobs,old.jobs);
  assert.equal(migrated.state.wheel!.nextAt,old.wheel.nextAt);
  assert.deepEqual(migrated.state.ads,old.ads);
  assert.equal(actualWorkDuration(d,180000),30000);
  assert.equal(wheelCooldown(),7200000);
  assert.equal(effectiveDuration(FINAL_TIMING.adBatchMs),30000);
});
test('free wheel waits exactly two hours, including reloads and test-profile changes',()=>{
  for(const testing of [true,false]){
    setTestTimers(testing);
    const storage=new Storage(),store=new GameStore(storage,BASE);
    store.dispatch({type:'spin'});
    const deadline=BASE+7200000;
    assert.equal(store.state.wheel!.nextAt,deadline);
    assert.equal(store.state.wheel!.cooldownMs,7200000);
    setTestTimers(!testing);
    const reopened=new GameStore(storage,BASE+60000);
    assert.equal(reopened.state.wheel!.nextAt,deadline);
    reopened.tick(deadline-1);
    assert.throws(()=>reopened.dispatch({type:'spin'}),/انتظر/);
    reopened.tick(deadline);
    reopened.dispatch({type:'spin'});
    assert.equal(reopened.state.wheel!.nextAt,deadline+7200000);
  }
  setTestTimers(true);
});

test('historical wheel results keep their old rewards and indices without a second grant',()=>{
  for(const [i,prize] of LEGACY_WHEEL_PRIZES.entries()){
    const old=newGame(BASE);old.wheel={startedAt:BASE-5000,nextAt:BASE+25000,cooldownMs:30000,result:i};
    old.coins+=prize.coins;old.gems+=prize.gems;
    old.inventory.iron=prize.iron;old.inventory.wood=prize.wood;old.inventory.value=prize.iron*60+prize.wood*35;
    const storage=new Storage();const original=JSON.stringify(old);storage.setItem(SAVE_KEY,original);
    const migrated=new GameStore(storage,BASE);
    assert.deepEqual(savedWheelPrize(migrated.state.wheel!),wheelReward(prize));
    assert.equal(migrated.state.wheel!.prizeVersion,1);
    assert.equal(migrated.state.coins,old.coins);assert.equal(migrated.state.gems,old.gems);
    assert.deepEqual(migrated.state.inventory,old.inventory);
    assert.equal(storage.getItem(UPGRADE_BACKUP_KEY),original);
    assert.deepEqual(new GameStore(storage,BASE).state,migrated.state);
    validateSave(migrated.state);
  }
  assert.deepEqual(WHEEL_PRIZES.map(p=>p.weight),LEGACY_WHEEL_PRIZES.map(p=>p.weight));
  assert.deepEqual(WHEEL_PRIZES.map(wheelReward),[
    {coins:0,gems:0,iron:250,wood:0,concrete:0},
    {coins:0,gems:0,iron:0,wood:400,concrete:0},
    {coins:0,gems:0,iron:0,wood:0,concrete:300},
    ...[10000,3000,15000,5000].map(coins=>({coins,gems:0,iron:0,wood:0,concrete:0})),
    {coins:0,gems:10,iron:0,wood:0,concrete:0},
    {coins:0,gems:2,iron:0,wood:0,concrete:0},
    {coins:0,gems:0,iron:0,wood:0,concrete:0},
  ]);
});
test('backup failure and damaged new policy fields cannot overwrite the original save',()=>{
  const storage=new Storage(),s=newGame(BASE);delete s.balanceVersion;
  const original=JSON.stringify(s);storage.setItem(SAVE_KEY,original);storage.fail=true;
  assert.throws(()=>new GameStore(storage,BASE),/احتياطية/);
  assert.equal(storage.getItem(SAVE_KEY),original);
  for(const patch of [{balanceVersion:2},{incomeTimerVersion:3},{wheel:{startedAt:BASE,nextAt:BASE+30000,cooldownMs:30000,result:2,prizeVersion:2,prize:wheelReward(LEGACY_WHEEL_PRIZES[2])}}])
    assert.throws(()=>validateSave({...newGame(BASE),...patch}));
});
