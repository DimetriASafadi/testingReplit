import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OfflineGameClock, isClockAnchor, isNativeClockSample, gameNow, MAX_OFFLINE_FALLBACK_MS } from '../src/game-clock';
import { initializeGameClock } from '../src/clock-start';
import { GameStore, SAVE_KEY, newGame } from '../src/engine';
import { building } from '../src/catalog';
import { validateSave } from '../src/save';
import { setTestTimers, wheelCooldown } from '../src/timing-settings';
import { roadsFor } from '../src/roads';
import { adBatchRemaining, AD_BATCH_SIZE } from '../src/ads/ledger';

const BASE=1_800_000_000_000;
class Storage {
  values=new Map<string,string>();
  getItem(k:string){return this.values.get(k)??null;}
  setItem(k:string,v:string){this.values.set(k,v);}
}
function fixture(native=false) {
  let monotonic=1000;
  const clock=new OfflineGameClock(()=>monotonic,BASE);
  clock.restore(BASE,undefined,native?{bootCount:7,elapsedMs:100000}:undefined);
  const storage=new Storage(),store=new GameStore(storage,clock.now(),clock);
  store.dispatch({type:'enter',districtId:'zeitoun'});
  store.dispatch({type:'difficulty',difficulty:'easy'});
  return {clock,store,storage,advance:(ms:number)=>{monotonic+=ms;},monotonic:()=>monotonic};
}

test('wall clock jumps in either direction never complete buildings or grant income, wheel or ad batches',()=>{
  const f=fixture(),{store}=f,d=store.state.districts[0];
  store.dispatch({type:'place',plotId:0,buildingId:'food_shop',orientation:0});
  store.dispatch({type:'spin'});
  store.state.ads={nextAt:BASE+10000,spinCredits:0,batchUsed:5,batchNextAt:BASE+50000};
  const coins=store.state.coins,wheel={...store.state.wheel},realNow=Date.now;
  try {
    for(const jump of [86400000,-86400000,365*86400000,0,1000*365*86400000]) {
      Date.now=()=>BASE+jump;
      store.tick();
      assert.equal(store.state.lastSeen,BASE);
      assert.equal(store.state.districts[0].plots[0].status,'building');
      assert.equal(store.state.coins,coins);
      assert.deepEqual(store.state.wheel,wheel);
      assert.equal(adBatchRemaining(store.state,store.state.lastSeen),0);
      assert.throws(()=>store.dispatch({type:'spin'}));
      assert.throws(()=>store.beginRewardedAd('coins'));
    }
    f.advance(1000);store.tick();
    assert.equal(store.state.lastSeen,BASE+1000,'returning the wall clock does not freeze real elapsed progress');
    f.advance(building('food_shop').duration*1000);store.tick();assert.equal(store.state.districts[0].plots[0].status,'built');
    assert.throws(()=>store.dispatch({type:'collectBuilding',plotId:0}));
    f.advance(360000);store.tick();
    const before=store.state.coins;store.dispatch({type:'collectBuilding',plotId:0});
    assert.equal(store.state.coins-before,building('food_shop').income);
    assert.throws(()=>store.dispatch({type:'collectBuilding',plotId:0}));
    assert.equal(adBatchRemaining(store.state,store.state.lastSeen),AD_BATCH_SIZE);
  } finally {Date.now=realNow;}
});

test('rubble, projects and street stages ignore wall time and still settle exactly once',()=>{
  const {store,advance}=fixture(),d=store.state.districts[0];
  store.state.coins=10000000;
  for(const [i,id] of [[0,'recycling'],[1,'equipment_store'],[2,'asphalt']] as const)
    Object.assign(d.plots[i],{status:'built',buildingId:id});
  for(const kind of ['excavator','bulldozer','truck','bulldozer'] as const)store.dispatch({type:'buy',kind});
  store.dispatch({type:'clear',plotId:3});
  store.dispatch({type:'buyPaver'});
  store.dispatch({type:'pave',roadId:roadsFor(d.id)[0].id});
  store.dispatch({type:'project',projectId:'water'});
  const job={...store.state.jobs[0]},road={...d.roadWorks![0]},project={...d.projects[0]},realNow=Date.now;
  try{
    Date.now=()=>BASE+10*86400000;store.tick();
    assert.equal(store.state.jobs[0].cleared,false);
    assert.equal(store.state.inventory.value,0);
    assert.equal(d.pavedRoads!.length,0);
    assert.equal(d.projects[0].status,'building');
    assert.equal(store.state.jobs[0].workEnd,job.workEnd);
    assert.equal(d.roadWorks![0].workEnd,road.workEnd);
    assert.equal(d.projects[0].endsAt,project.endsAt);
    advance(10000000);store.tick();
    assert.equal(d.plots[3].status,'empty');
    assert.ok(d.pavedRoads!.length>0);
    assert.equal(d.projects[0].status,'complete');
    const stock={...store.state.inventory},gems=store.state.gems;
    Date.now=()=>BASE-86400000;store.tick();store.tick();
    assert.deepEqual(store.state.inventory,stock);assert.equal(store.state.gems,gems);
  }finally{Date.now=realNow;}
});

test('legacy saves without a wall anchor remain readable and never mistake logical epochs for real dates',()=>{
  for(const sample of [undefined,{bootCount:8,elapsedMs:5000},{bootCount:-1,elapsedMs:800000},{bootCount:7,elapsedMs:10}]) {
    const clock=new OfflineGameClock(()=>1000,BASE+10*86400000);
    clock.restore(BASE,{version:1,bootCount:7,elapsedMs:100000},sample);
    assert.equal(clock.now(),BASE);
  }
  const legacy=new OfflineGameClock(()=>1000,BASE+86400000);
  legacy.restore(BASE,undefined,{bootCount:7,elapsedMs:9999999});
  assert.equal(legacy.now(),BASE,'an old save with no anchor cannot credit a wall-clock gap');
});

test('a previously advanced saved epoch keeps progressing instead of freezing until the wall clock catches up',()=>{
  let mono=0;
  const oldFuture=BASE+365*86400000,c=new OfflineGameClock(()=>mono,BASE);
  c.restore(oldFuture);
  assert.equal(c.now(),oldFuture);
  mono=10000;assert.equal(c.now(),oldFuture+10000);
});

test('Android same-boot absence uses elapsedRealtime, includes deep sleep, and cannot be credited twice',()=>{
  const {store,clock,storage,advance}=fixture(true),d=store.state.districts[0];
  store.dispatch({type:'place',plotId:0,buildingId:'recycling',orientation:0});
  advance(10000);store.tick();
  const previous=JSON.parse(storage.getItem(SAVE_KEY)!);
  assert.equal(previous.clockAnchor.elapsedMs,110000);
  let mono=0;
  const restoredClock=new OfflineGameClock(()=>mono,BASE+86400000);
  restoredClock.restore(previous.lastSeen,previous.clockAnchor,{bootCount:7,elapsedMs:1300000});
  const reopened=new GameStore(storage,restoredClock.now(),restoredClock);
  assert.equal(reopened.state.lastSeen,BASE+1200000);
  assert.equal(reopened.state.districts[0].plots[0].status,'built');
  const coins=reopened.state.coins;reopened.dispatch({type:'collectBuilding',plotId:0});
  assert.equal(reopened.state.coins-coins,building('recycling').income);
  const current=JSON.parse(storage.getItem(SAVE_KEY)!);
  const againClock=new OfflineGameClock(()=>0,BASE-86400000);
  againClock.restore(current.lastSeen,current.clockAnchor,{bootCount:7,elapsedMs:1300000});
  const again=new GameStore(storage,againClock.now(),againClock);
  assert.equal(again.state.lastSeen,reopened.state.lastSeen);
  assert.equal(again.state.coins,reopened.state.coins);
  assert.throws(()=>again.dispatch({type:'collectBuilding',plotId:0}));
  // performance.now froze during sleep, native uptime did not.
  clock.synchronize({bootCount:7,elapsedMs:1600000});
  assert.equal(clock.now(),BASE+1500000);
  mono+=1000;reopened.tick();assert.equal(reopened.state.lastSeen,BASE+1201000);
});

test('repeated native refreshes and stale responses do not multiply elapsed time',()=>{
  let mono=0;
  const c=new OfflineGameClock(()=>mono,BASE);
  c.restore(BASE,undefined,{bootCount:7,elapsedMs:100000});
  mono+=5000;c.synchronize({bootCount:7,elapsedMs:105000});
  assert.equal(c.now(),BASE+5000);
  for(let i=0;i<5;i++)c.synchronize({bootCount:7,elapsedMs:105000});
  assert.equal(c.now(),BASE+5000);
  c.synchronize({bootCount:7,elapsedMs:101000});
  c.synchronize({bootCount:7,elapsedMs:106000});
  assert.equal(c.now(),BASE+6000);
  mono-=10000;assert.equal(c.now(),BASE+6000,'monotonic anomalies never roll game time back');
});

test('clock anchor stays paired with lastSeen in exports, ordinary saves and resets',()=>{
  const {store,clock,advance,storage}=fixture(true);
  advance(2500);store.tick(); // no 10-second persistence threshold
  const exported=JSON.parse(store.exportSave());
  assert.equal(exported.clockAnchor.elapsedMs,102500);
  assert.equal(exported.lastSeen,BASE+2500);
  validateSave(exported);
  assert.equal(store.reset(),true);
  const fresh=JSON.parse(storage.getItem(SAVE_KEY)!);
  assert.deepEqual(fresh.clockAnchor,clock.checkpoint(fresh.lastSeen));
  for(const patch of [null,{version:2,bootCount:7,elapsedMs:10},{version:1,bootCount:-1,elapsedMs:10},{version:1,bootCount:7,elapsedMs:NaN}])
    assert.throws(()=>validateSave({...newGame(BASE),clockAnchor:patch}));
});

test('clock inputs reject corrupt data; three-hour free spins stay independent of ad playtests',()=>{
  const c=new OfflineGameClock(()=>0,BASE);
  for(const sample of [null,{bootCount:1,elapsedMs:-1},{bootCount:1.1,elapsedMs:1},{bootCount:1,elapsedMs:Infinity}]) {
    assert.equal(isNativeClockSample(sample),false);
    assert.throws(()=>c.synchronize(sample as any));
  }
  assert.equal(isClockAnchor({version:1,bootCount:0,elapsedMs:0}),true);
  setTestTimers(true);assert.equal(wheelCooldown(),10800000);
  setTestTimers(false);assert.equal(wheelCooldown(),10800000);setTestTimers(true);
});

test('all gameplay timer consumers use one protected source, initialized before store hydration',()=>{
  for(const file of ['engine.ts','main.ts','android-clean-start.ts','scenes/CityScene.ts','wheel-art.ts','store-ui.ts','ads/controller.ts'])
    assert.doesNotMatch(readFileSync(`src/${file}`,'utf8'),/Date\.now\s*\(/,file);
  const entry=readFileSync('src/entry.ts','utf8');
  assert.ok(entry.indexOf('await initializeGameClock()')<entry.indexOf("await import('./main')"));
  const java=readFileSync('android/app/src/main/java/com/newgaza/citygame/NewGazaClockPlugin.java','utf8');
  assert.match(java,/SystemClock\.elapsedRealtime\(\)/);
  assert.match(java,/Settings\.Global\.BOOT_COUNT/);
  assert.doesNotMatch(java,/currentTimeMillis/);
  assert.match(readFileSync('android/app/src/main/java/com/newgaza/citygame/MainActivity.java','utf8'),/registerPlugin\(NewGazaClockPlugin\.class\)/);
});

test('legacy browser bootstrap does not treat logical time as a wall anchor; observed changes are flushed before closing',async()=>{
  const storage=new Storage(),saved=newGame(BASE);
  saved.currentDistrict=saved.campaignStart=saved.districts[0].id;
  saved.districts[0].difficultyChosen=true;
  Object.assign(saved.districts[0].plots[0],{status:'building',buildingId:'small_house',startedAt:BASE-60000,endsAt:BASE+240000});
  storage.setItem(SAVE_KEY,JSON.stringify(saved));
  const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),realNow=Date.now;
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
  try{
    Date.now=()=>BASE+7*86400000;
    await initializeGameClock();
    assert.ok(gameNow()>=BASE && gameNow()<BASE+5000);
    const store=new GameStore(storage);
    assert.equal(store.state.districts[0].plots[0].status,'building');
    assert.equal(store.state.coins,saved.coins);
    Date.now=()=>BASE-7*86400000;store.flush();
    assert.ok(store.state.lastSeen>=BASE && store.state.lastSeen<BASE+5000);
    Date.now=()=>BASE+365*86400000;
    await initializeGameClock();
    const reopened=new GameStore(storage);
    assert.equal(reopened.state.districts[0].plots[0].status,'building');
    assert.ok(reopened.state.lastSeen>=BASE && reopened.state.lastSeen<BASE+5000);
  }finally{
    Date.now=realNow;
    if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});

test('closed browser, rebooted Android and unavailable bridges count two hours offline from the saved wall anchor',()=>{
  let wall=BASE,mono=0;
  const before=new OfflineGameClock(()=>mono,BASE,()=>wall);
  before.restore(BASE,undefined,{bootCount:7,elapsedMs:100000});
  mono=2000;wall+=2000;
  const lastSeen=before.now(),anchor=before.checkpoint(lastSeen)!;
  assert.equal(anchor.version,2);
  wall+=7200000;
  for(const sample of [undefined,{bootCount:8,elapsedMs:5000},{bootCount:-1,elapsedMs:800000}]) {
    const after=new OfflineGameClock(()=>0,BASE,()=>wall);
    after.restore(lastSeen,anchor,sample);
    assert.equal(after.now(),lastSeen+7200000);
    assert.equal(after.restoreSource,'offline');
    const again=new OfflineGameClock(()=>0,BASE,()=>wall);
    again.restore(after.now(),after.checkpoint(after.now()),sample);
    assert.equal(again.now(),after.now(),'reopening at the same time cannot credit the same absence again');
  }
});

test('same-boot Android uptime takes priority over a backwards or years-ahead phone clock',()=>{
  for(const wall of [BASE-86400000,BASE+365*86400000]) {
    const clock=new OfflineGameClock(()=>0,BASE,()=>wall);
    clock.restore(BASE,{version:2,wallMs:BASE,wallSuspect:true,bootCount:7,elapsedMs:100000},
      {bootCount:7,elapsedMs:7300000});
    assert.equal(clock.now(),BASE+7200000);
    assert.equal(clock.restoreSource,'native');
  }
});

test('fallback rejects negative gaps, caps unverifiable absence, and never freezes subsequent honest play',()=>{
  let wall=BASE-86400000,mono=0;
  const c=new OfflineGameClock(()=>mono,BASE,()=>wall);
  c.restore(BASE,{version:2,wallMs:BASE,wallSuspect:false});
  assert.equal(c.now(),BASE);
  assert.equal(c.restoreSource,'clock-change');
  mono=1000;wall+=1000;
  assert.equal(c.now(),BASE+1000);
  const saved=c.checkpoint(c.now())!;
  wall+=600000;
  const next=new OfflineGameClock(()=>0,BASE,()=>wall);
  next.restore(c.now(),saved);
  assert.equal(next.now(),BASE+601000,'a backwards wall change does not freeze later sessions');
  const far=new OfflineGameClock(()=>0,BASE,()=>BASE+365*86400000);
  far.restore(BASE,{version:2,wallMs:BASE,wallSuspect:false});
  assert.equal(far.now(),BASE+MAX_OFFLINE_FALLBACK_MS);
});

test('a wall jump observed while playing is not converted into a fallback reward after closing',()=>{
  let wall=BASE,mono=0;
  const c=new OfflineGameClock(()=>mono,BASE,()=>wall);
  c.restore(BASE);
  wall+=7200000;mono=1000;
  assert.equal(c.now(),BASE+1000);
  const anchor=c.checkpoint(c.now())!;
  assert.equal(anchor.version===2 && anchor.wallSuspect,true);
  const after=new OfflineGameClock(()=>0,BASE,()=>wall);
  after.restore(c.now(),anchor);
  assert.equal(after.now(),BASE+1000);
  assert.equal(after.restoreSource,'clock-change');
  const nextAnchor=after.checkpoint(after.now());
  wall+=600000;
  const next=new OfflineGameClock(()=>0,BASE,()=>wall);
  next.restore(after.now(),nextAnchor);
  assert.equal(next.now(),BASE+601000);
});

test('screen-off resume counts frozen browser time, without double counting when performance time keeps advancing',()=>{
  for(const perfRuns of [true,false]) {
    let wall=BASE,mono=0;
    const c=new OfflineGameClock(()=>mono,BASE,()=>wall);
    c.restore(BASE);
    c.suspend();c.suspend();
    wall+=7200000;
    if(perfRuns)mono+=7200000;
    c.checkpoint(c.now()); // visibility flush must not label a genuine sleep as a wall cheat
    c.resume();
    assert.equal(c.now(),BASE+7200000);
    c.resume();assert.equal(c.now(),BASE+7200000);
    const anchor=c.checkpoint(c.now())!;
    assert.equal(anchor.version===2 && anchor.wallSuspect,false);
    c.suspend();wall+=600000;if(perfRuns)mono+=600000;c.resume();
    assert.equal(c.now(),BASE+7800000);
  }
});

test('offline return settles buildings, rubble, roads, projects and income once without a background process',()=>{
  let mono=0,wall=BASE;
  const c=new OfflineGameClock(()=>mono,BASE,()=>wall);
  c.restore(BASE);
  const storage=new Storage(),store=new GameStore(storage,c.now(),c),d=store.state.districts[0];
  store.dispatch({type:'enter',districtId:d.id});
  store.dispatch({type:'difficulty',difficulty:'easy'});
  store.state.coins=10000000;
  for(const [i,id] of [[0,'recycling'],[1,'equipment_store'],[2,'asphalt']] as const)
    Object.assign(d.plots[i],{status:'built',buildingId:id});
  for(const kind of ['excavator','bulldozer','truck','bulldozer'] as const)store.dispatch({type:'buy',kind});
  store.dispatch({type:'clear',plotId:3});
  d.plots[4].status='empty';
  store.dispatch({type:'place',plotId:4,buildingId:'food_shop',orientation:0});
  store.dispatch({type:'buyPaver'});
  store.dispatch({type:'pave',roadId:roadsFor(d.id)[0].id});
  store.dispatch({type:'project',projectId:'water'});
  mono+=1000;wall+=1000;assert.equal(store.flush(),true);
  const saved=JSON.parse(storage.getItem(SAVE_KEY)!);
  validateSave(saved);
  wall+=3*60*60_000;
  const reopenedClock=new OfflineGameClock(()=>0,BASE,()=>wall);
  reopenedClock.restore(saved.lastSeen,saved.clockAnchor);
  const reopened=new GameStore(storage,reopenedClock.now(),reopenedClock),rd=reopened.state.districts[0];
  assert.equal(rd.plots[3].status,'empty');
  assert.equal(rd.plots[4].status,'built');
  assert.equal(rd.projects.find(p=>p.id==='water')!.status,'complete');
  assert.ok(rd.pavedRoads!.length>0);
  const coins=reopened.state.coins;
  reopened.dispatch({type:'collectBuilding',plotId:4});
  assert.equal(reopened.state.coins-coins,building('food_shop').income);
  assert.throws(()=>reopened.dispatch({type:'collectBuilding',plotId:4}));
  const final=JSON.parse(storage.getItem(SAVE_KEY)!);
  const againClock=new OfflineGameClock(()=>0,BASE,()=>wall);
  againClock.restore(final.lastSeen,final.clockAnchor);
  const again=new GameStore(storage,againClock.now(),againClock);
  assert.equal(again.state.coins,reopened.state.coins);
  assert.deepEqual(again.state.inventory,reopened.state.inventory);
  assert.throws(()=>again.dispatch({type:'collectBuilding',plotId:4}));
});

test('browser startup and visibility events actually use offline progression, not just the clock helper',async()=>{
  const storage=new Storage(),saved=newGame(BASE);
  saved.currentDistrict=saved.campaignStart=saved.districts[0].id;
  saved.districts[0].difficultyChosen=true;
  saved.clockAnchor={version:2,wallMs:BASE,wallSuspect:false};
  Object.assign(saved.districts[0].plots[0],{status:'building',buildingId:'small_house',startedAt:BASE,endsAt:BASE+7200000});
  storage.setItem(SAVE_KEY,JSON.stringify(saved));
  const originals=new Map(['localStorage','document','window'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const doc=new EventTarget(),win=new EventTarget();
  let hidden=false,wall=BASE+3600000;
  Object.defineProperty(doc,'hidden',{get:()=>hidden});
  for(const [key,value] of [['localStorage',storage],['document',doc],['window',win]])
    Object.defineProperty(globalThis,key as string,{value,configurable:true});
  const realNow=Date.now;
  try {
    Date.now=()=>wall;
    await initializeGameClock();
    const store=new GameStore(storage);
    assert.ok(store.state.lastSeen>=BASE+3600000 && store.state.lastSeen<BASE+3605000);
    assert.equal(store.state.districts[0].plots[0].status,'building');
    win.addEventListener('game-clock-sync',()=>store.tick());
    hidden=true;doc.dispatchEvent(new Event('visibilitychange'));store.flush();
    wall+=3600000;
    hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(store.state.districts[0].plots[0].status,'built');
    const before=store.state.lastSeen;
    store.flush();await initializeGameClock();
    const again=new GameStore(storage);
    assert.ok(again.state.lastSeen>=before && again.state.lastSeen<before+5000);
    assert.equal(again.state.districts[0].plots[0].status,'built');
  } finally {
    Date.now=realNow;
    for(const [key,value] of originals) {
      if(value)Object.defineProperty(globalThis,key,value);
      else Reflect.deleteProperty(globalThis,key);
    }
  }
});
