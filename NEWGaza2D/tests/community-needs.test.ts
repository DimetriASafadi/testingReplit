import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame,districtProgress,districtComplete } from '../src/engine';
import { BUILDINGS } from '../src/catalog';
import { buildingBenefits,districtNeeds } from '../src/community-needs';
import { needsHudHtml,needsPanelHtml,needsSummaryHtml,needIconUrl,buildingBenefitsHtml,secondarySummaryHtml } from '../src/community-needs-ui';
import { hudAnchors,watchHudLayout } from '../src/hud-layout';
import { roadsFor } from '../src/roads';
const setup=()=>{const d=newGame(1000).districts[0];d.plots.forEach(p=>p.status='empty');return d;};
test('every catalog building has finite nonnegative benefits, with food/job combinations',()=>{
  for(const b of BUILDINGS){
    for(const v of Object.values(buildingBenefits(b.id)))assert.ok(Number.isFinite(v)&&v>=0,b.id);
    if(b.category==='housing')assert.ok(buildingBenefits(b.id).residents>0);
    else assert.equal(buildingBenefits(b.id).residents,0);
  }
  assert.ok(buildingBenefits('wheat').jobs>0&&buildingBenefits('wheat').food>0);
  assert.ok(buildingBenefits('western_food').jobs>0&&buildingBenefits('western_food').leisure>0);
});
test('only completed residential buildings add population; rubble and construction do not',()=>{
  const d=setup();Object.assign(d.plots[0],{status:'built',buildingId:'small_house'});
  Object.assign(d.plots[1],{status:'building',buildingId:'housing_tower'});
  assert.equal(districtNeeds(d).housing.value,10);
  d.plots[0].status='empty';assert.equal(districtNeeds(d).housing.value,0);
});
test('all service targets remain fixed independently of residential count and population',()=>{
  const d=setup();for(const p of d.plots.slice(0,15))Object.assign(p,{status:'built',buildingId:'small_house'});
  const a=districtNeeds(d);assert.equal(a.services.target,100);assert.equal(a.services.value,0);
  for(const p of d.plots.slice(0,15))p.buildingId='housing_tower';
  const b=districtNeeds(d);assert.equal(b.services.target,100);assert.ok(b.housing.value>a.housing.value);
  assert.equal(a.food.target,b.food.target);assert.equal(a.jobs.target,b.jobs.target);assert.equal(a.leisure.target,b.leisure.target);
  d.plots[0].status='empty';assert.equal(districtNeeds(d).services.target,100);
});
test('services, jobs, and dual benefits recalculate after demolition, reload and district switch',()=>{
  const d=setup();Object.assign(d.plots[0],{status:'built',buildingId:'school'});
  Object.assign(d.plots[1],{status:'built',buildingId:'food_factory'});
  const a=districtNeeds(d);assert.equal(a.services.value,10);assert.ok(a.food.value>0&&a.jobs.value>0);
  assert.deepEqual(districtNeeds(JSON.parse(JSON.stringify(d))),a);
  assert.equal(districtNeeds(setup()).food.value,0);
  d.plots[1].status='empty';assert.equal(districtNeeds(d).food.value,0);assert.ok(districtNeeds(d).jobs.value<a.jobs.value);
});
test('services require diversity: ten completed buildings and three types, cap40 per type',()=>{
  const d=setup();
  d.plots.slice(0,12).forEach(p=>Object.assign(p,{status:'built',buildingId:'school'}));
  assert.equal(districtNeeds(d).services.value,40);
  d.plots.slice(4,8).forEach(p=>p.buildingId='church');
  assert.equal(districtNeeds(d).services.value,80);
  d.plots.slice(8,10).forEach(p=>p.buildingId='municipality');
  const full=districtNeeds(d);
  assert.equal(full.services.value,100);assert.equal(full.services.percent,100);
  assert.deepEqual(full.serviceTypes,{school:40,church:40,municipality:20});
  d.plots[8].status='building';
  assert.equal(districtNeeds(d).services.value,90);
  assert.deepEqual(districtNeeds(JSON.parse(JSON.stringify(d))),districtNeeds(d));
});
test('flag project is an acknowledgement, never a duplicate services contribution',()=>{
  const d=setup();
  Object.assign(d.plots[0],{status:'built',buildingId:'palestine_flag'});
  const before=districtNeeds(d);
  d.projects.find(p=>p.id==='flag')!.status='complete';
  assert.deepEqual(districtNeeds(d),before);
});
test('completed public projects contribute without turning indicators into construction gates',()=>{
  const d=setup();d.projects.find(p=>p.id==='commerce')!.status='complete';
  assert.equal(districtNeeds(d).services.value,10);
  assert.ok(districtNeeds(d).jobs.value>0);
  for(const p of d.plots)Object.assign(p,{status:'built',buildingId:'housing_tower'});
  assert.equal(districtNeeds(d).housing.percent,100);
});
test('all five goals remain visible in the shared dialog without generic list pagination',()=>{
  const html=needsPanelHtml(setup());
  assert.equal((html.match(/role="progressbar"/g)??[]).length,5);
  assert.doesNotMatch(html,/class="list /);
  assert.match(html,/100 نقطة خدمات/);
  assert.match(buildingBenefitsHtml('wheat'),/فرص عمل/);
  assert.match(buildingBenefitsHtml('wheat'),/نقطة غذاء/);
});
test('completion and 100% are blocked while required housing and food remain empty',()=>{
  const d=setup();
  for(const p of d.plots)Object.assign(p,{status:'built',buildingId:'glass'});
  for(const p of d.projects)p.status='complete';
  d.pavedRoads=roadsFor(d.id).map(r=>r.id);d.roadWorks=[];
  assert.equal(districtComplete(d),false);
  assert.ok(districtProgress(d)<100);
  assert.equal(districtNeeds(d).housing.percent,0);
  assert.equal(districtNeeds(d).food.percent,0);
  const html=secondarySummaryHtml(d);
  assert.match(html,/متطلبات إنجاز/);assert.match(html,/0%/);assert.match(html,/شرط/);
});
test('compact HUD shows all five illustrated counters using the artifact asset prefix without mutating saves',()=>{
  const d=setup(),before=JSON.stringify(d),prefix='/game-preview/';
  const html=needsSummaryHtml(d,prefix);
  assert.equal((html.match(/class="cn-gi"/g)??[]).length,5);
  assert.match(html,/data-a="dlg" data-id="needs"/);
  assert.match(html,/متطلبات أساسية/);
  assert.match(html,/الخدمات العامة 0 من 100/);
  for(const key of ['housing','jobs','services','food','leisure'] as const){
    assert.equal(needIconUrl(key,prefix.slice(0,-1)),`${prefix}art/needs/${key}.webp?v=needs-1`);
    assert.ok(html.includes(`src="${needIconUrl(key,prefix)}"`));
    assert.ok(needsPanelHtml(d,prefix).includes(`src="${needIconUrl(key,prefix)}"`));
  }
  assert.equal(JSON.stringify(d),before);
});
test('same arrow defaults expanded, folds accessibly, and reopens without losing counters',()=>{
  const d=setup(),before=JSON.stringify(d),open=needsHudHtml(d),closed=needsHudHtml(d,'./',true);
  for(const html of [open,closed]){
    assert.equal((html.match(/data-a="toggle-needs"/g)??[]).length,1);
    assert.match(html,/data-k="toggle-needs"/);
    assert.match(html,/aria-controls="cn-drawer"/);
    assert.equal((html.match(/class="cn-gi"/g)??[]).length,5);
  }
  assert.match(open,/aria-expanded="true"/);assert.doesNotMatch(open,/ disabled/);
  assert.match(closed,/aria-expanded="false"/);
  assert.match(closed,/aria-hidden="true" inert/);
  assert.match(closed,/disabled tabindex="-1"/);
  assert.equal(needsHudHtml(d,'./',false),open);
  assert.equal(JSON.stringify(d),before);
});
test('HUD anchors reserve actual wrapped header and control heights instead of overlapping fixed offsets',()=>{
  for(const [header,needs,wheel] of [[40,44,80],[98,64,80],[138,64,80],[170,44,95]]){
    const a=hudAnchors(header,needs,wheel);
    assert.ok(a.needsTop>header);
    assert.equal(a.needsBottom,a.needsTop+needs);
    assert.ok(a.wheelBottom-wheel>a.needsBottom);
    assert.ok(a.wheelBottom+8>a.wheelBottom);
  }
});
test('HUD watcher tolerates startup without a region, map removal, and a freshly mounted city region',()=>{
  const keys=['window','document','ResizeObserver','requestAnimationFrame','cancelAnimationFrame'] as const;
  const originals=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const values=new Map<string,string>(),observed:unknown[]=[];
  let disconnects=0,removedListeners=0,current:HTMLElement|null=null;
  try{
    Object.defineProperties(globalThis,{
      window:{configurable:true,value:{addEventListener(){},removeEventListener(){removedListeners++;}}},
      document:{configurable:true,value:{documentElement:{style:{
        getPropertyValue:(k:string)=>values.get(k)??'',
        setProperty:(k:string,v:string)=>values.set(k,v),
      }}}},
      ResizeObserver:{configurable:true,value:class {
        observe(node:unknown){observed.push(node);}
        disconnect(){disconnects++;}
      }},
      requestAnimationFrame:{configurable:true,value:()=>1},
      cancelAnimationFrame:{configurable:true,value:()=>{}},
    });
    const mount=()=>{
      const header={isConnected:true,getBoundingClientRect:()=>({bottom:80})};
      const controls=[{offsetHeight:62},{offsetHeight:80},{offsetWidth:360,offsetHeight:88}];
      return {querySelector:()=>header,querySelectorAll:()=>controls} as unknown as HTMLElement;
    };
    const watcher=watchHudLayout(()=>current);
    assert.doesNotThrow(()=>watcher.sync());
    assert.equal(observed.length,0);
    current=mount();watcher.sync();
    assert.equal(observed.length,4);
    assert.equal(values.get('--city-needs-top'),'86px');
    assert.equal(values.get('--city-needs-bottom'),'148px');
    watcher.sync();
    assert.equal(observed.length,4,'ordinary rerenders do not create new observers');
    current.querySelectorAll=(()=>[{offsetHeight:62},{offsetHeight:80},{offsetWidth:360,offsetHeight:66}]) as unknown as typeof current.querySelectorAll;
    watcher.sync();
    assert.equal(observed.length,8,'a replaced sibling dock is rebound even when the header survives');
    assert.equal(values.get('--city-dock-height'),'66px');
    current=null;assert.doesNotThrow(()=>watcher.sync());
    const afterRemoval=disconnects;
    current=mount();watcher.sync();
    assert.equal(observed.length,12,'replacement region is observed, not the detached old region');
    assert.ok(disconnects>afterRemoval);
    watcher.dispose();
    assert.equal(removedListeners,1);
  }finally{
    for(const key of keys){
      const descriptor=originals.get(key);
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);
      else Reflect.deleteProperty(globalThis,key);
    }
  }
});
import { readFileSync } from 'node:fs';
import { buildingBenefitItems } from '../src/community-needs-ui';
const KEYS=['residents','jobs','food','leisure','services'] as const;
test('catalog statistics show every nonzero contribution for every building, in both card and detail',()=>{
  for(const b of BUILDINGS){
    const v=buildingBenefits(b.id),card=buildingBenefitsHtml(b.id,{compact:true}),full=buildingBenefitsHtml(b.id);
    const nz=KEYS.filter(k=>v[k]>0);
    assert.deepEqual(buildingBenefitItems(b.id).map(i=>[i.key,i.value]),nz.map(k=>[k,v[k]]),b.id);
    for(const k of nz){assert.ok(card.includes(`+${v[k].toLocaleString('en-US')}`)||card.includes(`+${v[k]}`),b.id+k);assert.match(full,new RegExp(`cb-${k}`));}
    assert.doesNotMatch(card,/<(button|ul|li|div|section|p)\b/,'compact is span-only for button content');
    assert.match(full,/بعد اكتمال البناء/);
    if(!nz.length)assert.match(full,/لا مساهمة/);
  }
});
test('labels: homes capacity, farm jobs+food, food industry, leisure, services',()=>{
  assert.match(buildingBenefitsHtml('traditional_housing'),/سعة السكان[\s\S]*\+90[\s\S]*ساكن/);
  const w=buildingBenefitsHtml('wheat');assert.match(w,/فرص عمل/);assert.match(w,/نقطة غذاء/);
  assert.match(buildingBenefitsHtml('food_factory'),/نقطة غذاء[\s\S]*\+200/);
  assert.match(buildingBenefitsHtml('sports_club'),/نقطة ترفيه[\s\S]*\+160/);
  assert.match(buildingBenefitsHtml('school'),/نقاط خدمات عامة/);
  assert.doesNotMatch(buildingBenefitsHtml('school'),/\/\s*\d+|%/,'no denominators/percentages');
});
test('displayed contributions equal actual completed districtNeeds additions',()=>{
  for(const b of BUILDINGS){
    const d=setup();const before=districtNeeds(d);Object.assign(d.plots[0],{status:'built',buildingId:b.id});const a=districtNeeds(d);
    const v=Object.fromEntries(buildingBenefitItems(b.id).map(i=>[i.key,i.value]));
    assert.equal(a.housing.value-before.housing.value,v.residents??0,b.id);assert.equal(a.jobs.value-before.jobs.value,v.jobs??0,b.id);
    assert.equal(a.food.value-before.food.value,v.food??0,b.id);assert.equal(a.leisure.value-before.leisure.value,v.leisure??0,b.id);
    assert.equal(a.services.value-before.services.value,v.services??0,b.id);
  }
});
test('main integrates the shared renderer into catalog cards and selected detail',()=>{
  const src=readFileSync('src/main.ts','utf8');
  assert.match(src,/visible\.map\(x => catalogCardHtml\(/);
  assert.match(src,/buildingBenefitsHtml\(pick\.id,/);
});
import { catalogCardHtml } from '../src/catalog-card-ui';
test('compact card chips carry short VISIBLE Arabic labels, not only aria',()=>{
  const vis=(h:string)=>h.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
  const card=(id:string)=>vis(catalogCardHtml(BUILDINGS.find(b=>b.id===id)!,{picked:false,previewSrc:'x.webp',timeLabel:'1 د',assetBase:'/'}));
  assert.match(card('traditional_housing'),/يسع 90 ساكن/);
  assert.match(card('wheat'),/عمل \+40/);assert.match(card('wheat'),/غذاء \+100/);
  assert.match(card('sports_club'),/ترفيه \+160/);assert.match(card('school'),/خدمات \+10/);
  for(const b of BUILDINGS){const h=catalogCardHtml(b,{picked:true,previewSrc:'',timeLabel:'',assetBase:'/'});
    assert.equal((h.match(/<button/g)??[]).length,1);assert.doesNotMatch(h,/%/);
    for(const i of buildingBenefitItems(b.id))assert.ok(vis(h).includes(i.short),b.id+i.key);}
});
