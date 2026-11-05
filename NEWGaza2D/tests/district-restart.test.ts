import test from 'node:test';
import assert from 'node:assert/strict';
import { GameStore, districtComplete, districtProgress } from '../src/engine';
import { districtNeeds, NEED_KEYS } from '../src/community-needs';
import { DIFFICULTIES, workDuration } from '../src/economy';
import { actualWorkDuration } from '../src/construction-rules';
import { setTestTimers } from '../src/timing-settings';
import { validateSave } from '../src/save';
import { roadsFor } from '../src/roads';
import { meetNeeds } from './needs-fixture';

class MemoryStorage {
  data=new Map<string,string>(); fail=false;
  getItem(k:string){return this.data.get(k)??null;}
  setItem(k:string,v:string){if(this.fail)throw new Error('full');this.data.set(k,v);}
}
function fixture() {
  const storage=new MemoryStorage(),now=Date.now()+600000,store=new GameStore(storage,now);
  store.dispatch({type:'enter',districtId:'zeitoun'});
  store.dispatch({type:'difficulty',difficulty:'easy'});
  const d=store.state.districts[0];
  for(const [id,buildingId] of [[0,'recycling'],[1,'equipment_store']] as const)
    Object.assign(d.plots[id],{status:'built',buildingId,startedAt:now,endsAt:now,incomeAt:now,incomeFactor:.7});
  for(const kind of ['bulldozer','excavator','truck'] as const)store.dispatch({type:'buy',kind});
  store.state.gems=7;store.state.inventory.wood=23;store.state.inventory.value=23*35;
  store.state.districts[1].unlocked=true;
  return {store,storage};
}
function finished(store:GameStore, mixed=true) {
  const d=store.state.districts[0];
  store.state.jobs=[];
  for(const p of d.plots)Object.assign(p,{status:'built',buildingId:'glass'});
  for(const p of d.projects)Object.assign(p,{status:'complete',gemRewarded:true});
  d.pavedRoads=roadsFor(d.id).map(r=>r.id);d.roadWorks=[];
  if(mixed)meetNeeds(d);
  return d;
}

test('restart cancels only this district, keeps the shared wallet/fleet/access, and persists chosen difficulty',()=>{
  const {store,storage}=fixture(),d=store.state.districts[0];
  store.dispatch({type:'clear',plotId:d.plots.find(p=>p.status==='rubble')!.id});
  assert.equal(store.state.jobs.length,1);
  const coins=store.state.coins,gems=store.state.gems,inventory=structuredClone(store.state.inventory);
  const units=store.state.units.map(u=>({id:u.id,kind:u.kind,level:u.level}));
  const other=structuredClone(store.state.districts[1]);
  store.dispatch({type:'restartDistrict',districtId:d.id,expectedRun:0,difficulty:'hard'});
  const fresh=store.state.districts[0];
  assert.equal(fresh.restartCount,1);assert.equal(fresh.difficulty,'hard');assert.equal(fresh.difficultyChosen,true);
  assert.ok(fresh.plots.some(p=>p.status==='rubble'));
  assert.ok(fresh.plots.every(p=>p.status==='rubble'||p.status==='empty'));
  assert.ok(fresh.projects.every(p=>p.status==='idle'));
  assert.equal(fresh.pavedRoads!.length,0);assert.equal(fresh.roadWorks!.length,0);assert.equal(fresh.camera,null);
  assert.equal(districtProgress(fresh),0);
  assert.equal(store.state.jobs.length,0);
  assert.equal(store.state.coins,coins);assert.equal(store.state.gems,gems);
  assert.deepEqual(store.state.inventory,inventory);
  assert.deepEqual(store.state.units.map(u=>({id:u.id,kind:u.kind,level:u.level})),units);
  assert.deepEqual(store.state.districts[1],other);
  validateSave(store.state);
  const loaded=new GameStore(storage,store.state.lastSeen);
  assert.equal(loaded.state.districts[0].restartCount,1);
  assert.equal(loaded.state.districts[0].difficulty,'hard');
  assert.equal(loaded.state.coins,coins);
  const before=structuredClone(store.state);
  assert.throws(()=>store.dispatch({type:'restartDistrict',districtId:d.id,expectedRun:0,difficulty:'easy'}),/تغيّر/);
  assert.deepEqual(store.state,before);
});
test('invalid or failed-persistence restart never discards progress or currency',()=>{
  const {store,storage}=fixture(),before=structuredClone(store.state);
  assert.throws(()=>store.dispatch({type:'restartDistrict',districtId:'shujaiya',expectedRun:0,difficulty:'hard'}));
  assert.deepEqual(store.state,before);
  storage.fail=true;
  assert.throws(()=>store.dispatch({type:'restartDistrict',districtId:'zeitoun',expectedRun:0,difficulty:'medium'}));
  assert.deepEqual(store.state,before);
});
test('every need gates completion, payout and claim; replay never duplicates already earned rewards',()=>{
  const {store}=fixture();let d=finished(store,false);
  const coins=store.state.coins,gems=store.state.gems;
  assert.equal(districtComplete(d),false);assert.ok(districtProgress(d)<100);
  store.tick(store.state.lastSeen);
  assert.equal(store.state.coins,coins);assert.equal(store.state.gems,gems);
  assert.throws(()=>store.dispatch({type:'claim'}),/عدادات/);
  d=store.state.districts[0];meetNeeds(d);
  const needs=districtNeeds(d);
  assert.ok(districtComplete(d));assert.equal(districtProgress(d),100);
  for(const key of NEED_KEYS)assert.equal(districtComplete(d,{...needs,[key]:{value:0,target:1,percent:0}}),false,key);
  store.tick(store.state.lastSeen);
  assert.equal(store.state.coins,coins+100000);assert.equal(store.state.gems,gems+10);
  store.tick(store.state.lastSeen);assert.equal(store.state.coins,coins+100000);
  d.claimed=true;
  store.dispatch({type:'restartDistrict',districtId:d.id,expectedRun:0,difficulty:'medium'});
  d=finished(store);
  assert.equal(d.replayRewardClaimed,true);
  store.tick(store.state.lastSeen);
  assert.equal(store.state.coins,coins+100000);assert.equal(store.state.gems,gems+10);
  store.dispatch({type:'celebrated'});assert.equal(d.celebrated,true);
});
test('difficulty changes only returns and production time; all test durations remain 30 seconds',()=>{
  const {store}=fixture(),d=store.state.districts[0],needs=districtNeeds(d);
  for(const difficulty of ['easy','medium','hard'] as const){
    d.difficulty=difficulty;assert.deepEqual(districtNeeds(d),needs);
  }
  assert.ok(Math.abs(DIFFICULTIES.medium.income/DIFFICULTIES.easy.income-.8)<1e-12);
  assert.ok(Math.abs(DIFFICULTIES.hard.income/DIFFICULTIES.easy.income-.6)<1e-12);
  try {
    setTestTimers(false);
    for(const [difficulty,mult] of [['easy',1],['medium',1.2],['hard',1.4]] as const){
      d.difficulty=difficulty;assert.equal(workDuration(d,100000),Math.round(100000*mult));
      assert.equal(actualWorkDuration(d,100000),Math.round(100000*mult));
    }
    setTestTimers(true);
    for(const difficulty of ['easy','medium','hard'] as const){
      d.difficulty=difficulty;assert.equal(workDuration(d,100000),30000);assert.equal(actualWorkDuration(d,100000),30000);
    }
  }finally{setTestTimers(true);}
});
