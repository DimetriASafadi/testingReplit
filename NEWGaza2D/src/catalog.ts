import type { BuildingDef, EquipmentKind, ProjectDef } from './model';
import { constructionSeconds } from './construction-rules';
import { FINAL_TIMING } from './timing-settings';
export const EQUIPMENT: Record<EquipmentKind, { name: string; cost: number }> = {
  excavator: { name: 'حفار', cost: 8000 }, bulldozer: { name: 'جرافة', cost: 5000 }, truck: { name: 'شاحنة نقل', cost: 6000 },
};
export const LEGACY_DISTRICTS = [
  ['shujaiya','الشجاعية'],['tuffah','التفاح'],['sheikh-radwan','الشيخ رضوان'],['daraj','الدرج'],
  ['karama','الكرامة'],['old-city','البلدة القديمة'],['nasr','النصر'],['sabra','الصبرة'],
 ['zeitoun','الزيتون'],['rimal','الرمال'],['tel-al-hawa','تل الهوا'],['sheikh-ijlin','الشيخ عجلين'],['shati','حي الشاطئ'],['rashid','شارع الرشيد'],
].map(([id,name],i)=>({id,name,reward:id==='rashid'?1000000:100000+([0,1,2,3,3,4,5,5,6,7,8,9,10][i])*25000}));
export const DISTRICTS = ['zeitoun','shujaiya','tuffah','daraj','old-city','sabra','tel-al-hawa','rimal','nasr','sheikh-radwan','shati','karama']
  .map(id=>({...LEGACY_DISTRICTS.find(d=>d.id===id)!,...(id==='tel-al-hawa'?{name:'تل الهوى'}:{}),reward:100000}));
const rows: Array<[BuildingDef['category'], string[], string[], number[], number[]]> = [
 ['equipment',['work','equipment_store','recycling'],['مبنى عمل','مخزن معدات','مصنع إعادة التدوير'],[2,1,2],[2000,4000,15000]],
 ['industry',['glass','cement','steel','asphalt','food_factory','water_treatment'],['مصنع زجاج','مصنع أسمنت','مصنع الحديد والصلب','مصنع أسفلت','مصنع الأغذية','محطة تحلية المياه'],[2,2,2,2,2,2],[9000,10000,11000,12000,13000,14000]],
 ['housing',['small_house','medium_house','villa','housing_4','housing_6','housing_complex','modern_housing','traditional_housing','housing_tower','tourist_villa'],['منزل صغير','منزل متوسط','فيلا سكنية','عمارة 4 طوابق','عمارة 6 طوابق','مجمع سكني','عمارة حديثة','عمارة تقليدية','برج سكني','فيلا سياحية'],[1,2,2,4,6,6,8,3,14,3],[2500,5000,7500,10000,12500,20000,17500,7500,22500,25000]],
 ['farm',['wheat','citrus','olive','vegetables','strawberry','cattle','palms','corn','protective_trees','ornamental_trees'],['أرض قمح','أرض حمضيات','أرض زيتون','أرض خضروات','أرض فراولة','مزرعة أبقار','أرض نخيل','أرض ذرة','أشجار حماية','أشجار زينة'],[1,1,1,1,1,1,1,1,1,1],[500,700,900,1100,1300,1500,1700,1900,2100,2300]],
 ['commerce',['food_shop','clothes_shop','shoe_shop','traditional_mall','modern_mall','municipality'],['محل أغذية','محل ملابس','محل أحذية','مجمع تجاري تقليدي','مجمع تجاري حديث','بلدية المنطقة'],[1,1,1,3,3,3],[3000,6000,9000,12000,15000,18000]],
 ['leisure',['zoo','falafel','shawarma','western_food','luxury_restaurant','cafe','snack_kiosk'],['حديقة حيوان','مطعم فلافل','مطعم شاورما','مطعم وجبات غربية','مطعم فاخر','كافيه','كشك مسليات'],[1,1,1,1,1,1,1],[20000,2000,3000,4000,5000,6000,7000]],
 ['services',['school','hospital','mosque','church'],['مدرسة تعليمية','مستشفى طبي','مسجد','كنيسة'],[3,4,2,2],[12000,20000,10000,10000]],
 ['leisure',['sports_club','recreation_park'],['نادي رياضي','منتزه ترفيهي'],[2,1],[8000,6000]],
 ['industry',['wood_factory'],['مصنع أخشاب'],[2],[12000]],
 ['commerce',['household_shop'],['متجر أدوات منزلية'],[1],[6500]],
 ['commerce',['supermarket','toy_shop','juice_shop'],['سوبر ماركت','محل ألعاب','محل عصائر'],[1,1,1],[9000,6000,4500]],
 ['industry',['drinks_factory','juice_factory'],['مصنع مشروبات','مصنع عصائر'],[2,2],[14000,13000]],
 ['farm',['grapes'],['أرض عنب'],[1],[1600]],
 // Public flag plaza: same cost as the former flag project; completing one auto-completes project 'flag'.
 ['services',['palestine_flag'],['سارية علم فلسطين'],[1],[3000]],
];
// Base coin payout per four-minute collection. Difficulty factors remain applied
// separately when a building is placed.
const BUILDING_INCOME: Record<string, number> = {
 glass:900, cement:1000, steel:1200, asphalt:940, food_factory:1150,
 water_treatment:1080, wood_factory:960, drinks_factory:1100, juice_factory:1020,
 recycling:900,
 wheat:200, citrus:300, olive:280, vegetables:350, strawberry:400,
 cattle:380, palms:250, corn:220, grapes:320,
 food_shop:300, clothes_shop:340, shoe_shop:320, traditional_mall:480, modern_mall:500,
 zoo:500, falafel:310, shawarma:330, western_food:360, luxury_restaurant:400,
 cafe:320, snack_kiosk:300, sports_club:430, recreation_park:380,
 household_shop:340, supermarket:460, toy_shop:350, juice_shop:310,
};
export const BUILDINGS: BuildingDef[] = rows.flatMap(([category,ids,names,floors,costs]) => ids.map((id,i)=>({
 id,name:names[i],category,floors:floors[i],cost:costs[i],duration:constructionSeconds(id),income:BUILDING_INCOME[id] ?? 0,
})));
export function building(id:string): BuildingDef { const def=BUILDINGS.find(b=>b.id===id); if(!def)throw new Error('نوع المبنى غير معروف'); return def }
/** Immutable legacy definitions are needed to validate and settle older saves. */
export function legacyProjects(finale=false): ProjectDef[] {
 return [
  {id:'water',name:'شبكة المياه',cost:18000,duration:3600,income:0,period:0},
  {id:'power',name:'شبكة الكهرباء',cost:22000,duration:5400,income:0,period:0},
  {id:'housing',name:'مشروع الإسكان',cost:25000,duration:7200,prerequisite:'water',income:0,period:0},
  {id:'road',name:finale?'طريق الكورنيش':'الطريق الرئيسي',cost:150000,duration:64800,prerequisite:'water',income:0,period:0},
  {id:'park',name:finale?'منتزه الكورنيش':'حديقة الحي',cost:12000,duration:3600,prerequisite:'road',income:0,period:0},
  {id:'services',name:'مركز الخدمات',cost:30000,duration:10800,prerequisite:'power',income:0,period:0},
  {id:'farm',name:'زراعة موسمية',cost:500,duration:300,income:1500,period:0},
  {id:'commerce',name:finale?'فندق الضيافة الساحلي':'سوق الحي',cost:finale?60000:10000,duration:finale?14400:3600,prerequisite:'services',income:finale?8000:3000,period:3600},
  {id:'industry',name:'دفعة ورشة التدوير',cost:3000,duration:900,prerequisite:'power',income:4500,period:0},
  {id:'flag',name:'سارية علم فلسطين',cost:3000,duration:300,income:0,period:0},
 ];
}
export function projects(finale=false): ProjectDef[] {
 return legacyProjects(finale).filter(p=>!['road','farm','industry'].includes(p.id)).map(p=>{
  if(p.id==='water') return {...p,duration:FINAL_TIMING.waterSeconds};
  if(p.id==='power') return {...p,duration:FINAL_TIMING.powerSeconds};
  if(p.id==='flag') return {...p,duration:FINAL_TIMING.flagSeconds};
  if(p.id==='housing') return {...p,name:'شبكة الصرف الصحي',duration:FINAL_TIMING.sewerSeconds};
  if(p.id==='commerce') return {...p,name:'مبنى الأمن',duration:FINAL_TIMING.securitySeconds,income:0,period:0};
  if(p.id==='park') return {...p,duration:FINAL_TIMING.parkSeconds,prerequisite:'water'};
  if(p.id==='services') return {...p,duration:FINAL_TIMING.servicesSeconds};
  return p;
 });
}
