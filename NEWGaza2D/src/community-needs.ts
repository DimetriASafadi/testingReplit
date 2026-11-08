import { BUILDINGS } from './catalog';
import type { DistrictState } from './model';

/** Fixed district targets, independent of housing/population and difficulty. */
export const NEED_TARGETS=Object.freeze({housing:30000,jobs:2500,services:100,food:1000,leisure:1000});
export const SERVICE_POINTS=10;
export const SERVICE_TYPE_CAP=40;
export interface BuildingBenefits{residents:number;jobs:number;food:number;leisure:number;services:number}
const CAPACITY:Record<string,number>={
  small_house:10,medium_house:25,villa:20,housing_4:160,housing_6:300,
  housing_complex:1200,modern_housing:600,traditional_housing:90,housing_tower:1000,tourist_villa:40,
};
const RESIDENTIAL=new Set(BUILDINGS.filter(b=>b.category==='housing').map(b=>b.id));
const FOOD:Record<string,number>={
  wheat:100,citrus:90,olive:80,vegetables:120,strawberry:80,cattle:140,palms:90,corn:100,grapes:90,
  food_factory:200,food_shop:80,supermarket:140,juice_shop:50,drinks_factory:80,juice_factory:150,
  falafel:35,shawarma:45,western_food:50,luxury_restaurant:60,snack_kiosk:25,cafe:20,
};
const BENEFITS=new Map(BUILDINGS.map(b=>{
  const v:BuildingBenefits={
    residents:CAPACITY[b.id]??0,
    jobs:b.category==='housing'?0:b.category==='industry'?200:b.category==='farm'?40:b.category==='leisure'?35:60,
    food:FOOD[b.id]??0,
    leisure:b.category==='leisure'?80:0,
    services:b.category==='services'||b.id==='municipality'||b.id==='water_treatment'?SERVICE_POINTS:0,
  };
  if(b.id==='protective_trees'||b.id==='ornamental_trees'){v.jobs=15;v.leisure=35;}
  if(b.id==='palestine_flag'){v.jobs=0;v.services=SERVICE_POINTS;}
  if(b.id==='sports_club')v.leisure=160;
  if(b.id==='recreation_park'||b.id==='zoo')v.leisure=200;
  if(b.id==='toy_shop')v.leisure=60;
  return [b.id,Object.freeze(v)] as const;
}));
export function buildingBenefits(id:string):Readonly<BuildingBenefits>{
  const v=BENEFITS.get(id);if(!v)throw new Error('نوع المبنى غير معروف');return v;
}
export interface NeedMeter{value:number;target:number;percent:number}
export interface CommunityNeeds{
  housing:NeedMeter;jobs:NeedMeter;services:NeedMeter;food:NeedMeter;leisure:NeedMeter;residentialBuildings:number;
  serviceTypes:Record<string,number>;
}
export const NEED_KEYS = ['housing','jobs','services','food','leisure'] as const;
export const needsSatisfied = (needs: CommunityNeeds) => NEED_KEYS.every(k => needs[k].value >= needs[k].target);
const meter=(value:number,target:number):NeedMeter=>({value,target,percent:target?Math.min(100,Math.max(0,value/target*100)):100});
export function districtNeeds(d:DistrictState):CommunityNeeds{
  let residents=0,jobs=0,food=0,leisure=0,services=0,residentialBuildings=0;
  const serviceTypes:Record<string,number>={};
  const addService=(type:string,value:number)=>{
    const before=serviceTypes[type]??0,after=Math.min(SERVICE_TYPE_CAP,before+value);
    serviceTypes[type]=after;services+=after-before;
  };
  for(const p of d.plots){
    if(p.status!=='built')continue;
    const v=buildingBenefits(p.buildingId);
    residents+=v.residents;jobs+=v.jobs;food+=v.food;leisure+=v.leisure;
    if(v.services)addService(p.buildingId,v.services);
    if(RESIDENTIAL.has(p.buildingId))residentialBuildings++;
  }
  // These two public buildings are erected through the projects menu, not plots.
  for(const p of d.projects){
    if(p.status!=='complete')continue;
    if(p.id==='commerce'||p.id==='services'){addService(`project:${p.id}`,SERVICE_POINTS);jobs+=60;}
    if(p.id==='park'){leisure+=120;jobs+=20;}
  }
  return {housing:meter(residents,NEED_TARGETS.housing),jobs:meter(jobs,NEED_TARGETS.jobs),
    food:meter(food,NEED_TARGETS.food),leisure:meter(leisure,NEED_TARGETS.leisure),
    services:meter(services,NEED_TARGETS.services),residentialBuildings,serviceTypes};
}
