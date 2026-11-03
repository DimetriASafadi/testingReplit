import { districtNeeds, buildingBenefits, NEED_TARGETS, type NeedMeter } from './community-needs';
import type { DistrictState } from './model';
import { formatNumber } from './number-format';

type Key='housing'|'jobs'|'services'|'food'|'leisure';
const ORDER:Key[]=['housing','jobs','services','food','leisure'];
const LABEL:Record<Key,string>={housing:'السكن',jobs:'فرص العمل',services:'الخدمات العامة',food:'الغذاء',leisure:'الترفيه'};
const UNIT:Record<Key,string>={housing:'ساكن',jobs:'فرصة عمل',services:'خدمة عامة',food:'نقاط غذاء',leisure:'نقاط ترفيه'};
const n=(v:number)=>`<bdi class="num">${formatNumber(v)}</bdi>`;
const SHORT:Record<Key,string>={housing:'السكن',jobs:'العمل',services:'الخدمات',food:'الغذاء',leisure:'الترفيه'};
const base=(b:string)=>b?(b.endsWith('/')?b:b+'/'):'./';
export const needIconUrl=(k:Key,assetBase='./')=>`${base(assetBase)}art/needs/${k}.webp?v=needs-1`;
const img=(k:Key,cls:string,size:number,ab='./')=>`<img class="${cls}" src="${needIconUrl(k,ab)}" alt="" width="${size}" height="${size}" decoding="async" draggable="false">`;

const done=(m:NeedMeter)=>m.target===0||m.value>=m.target;
const shownPercent=(m:NeedMeter)=>done(m)?100:Math.min(99,Math.floor(m.percent));
const noNeed=(k:Key,m:NeedMeter)=>k==='services'&&m.target===0;

function chip(k:Key,m:NeedMeter,ab:string):string{
  const none=noNeed(k,m),pct=shownPercent(m);
  const val=none?`<bdi class="num">${formatNumber(m.value)}</bdi>`:k==='services'?`<bdi class="num">${formatNumber(m.value)}/${formatNumber(m.target)}</bdi>`:`<bdi class="num">${formatNumber(pct)}%</bdi>`;
  const fill=none?0:pct;
  return `<span class="cn-g${done(m)?' ok':''}${none?' none':''}" style="--p:${fill}%">${img(k,'cn-gi',28,ab)}<span class="cn-gt"><span class="cn-gl">${SHORT[k]}</span><span class="cn-gv">${val}</span></span><i class="cn-gb" aria-hidden="true"></i></span>`;
}

export function needsSummaryHtml(d:DistrictState,assetBase='./',disabled=false):string{
  const c=districtNeeds(d);
  const met=ORDER.filter(k=>done(c[k])).length;
  const parts=ORDER.map(k=>{const m=c[k];return noNeed(k,m)?`${LABEL[k]} ${formatNumber(m.value)}، لا احتياج حالي`:k==='services'?`${LABEL[k]} ${formatNumber(m.value)} من ${formatNumber(m.target)}`:`${LABEL[k]} ${formatNumber(shownPercent(m))}٪`;}).join('، ');
  return `<button type="button" class="cn-sum"${disabled?' disabled tabindex="-1" aria-hidden="true"':''} data-a="dlg" data-id="needs" data-k="needs-open" aria-label="متطلبات أساسية لإنجاز الحي: ${parts}. تحقق ${formatNumber(met)} من 5. فتح التفاصيل"><span class="cn-tag" aria-hidden="true"><span>الأهداف</span><bdi class="num">${formatNumber(met)}/5</bdi></span><span class="cn-goals" aria-hidden="true">${ORDER.map(k=>chip(k,c[k],assetBase)).join('')}</span><small class="cn-pop" hidden>${n(c.housing.value)}/${n(NEED_TARGETS.housing)}</small></button>`;
}

/** HUD: persistent chevron toggle + clipped sliding drawer. Same DOM shape open/shut. */
export function needsHudHtml(d:DistrictState,assetBase='./',collapsed=false):string{
  const label=collapsed?'إظهار متطلبات الحي':'طي متطلبات الحي';
  // Chevron: open → points left (inward, fold toward edge-free side); shut → points right (outward).
  const chev=`<svg class="cn-chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `<div class="cn-hud-in${collapsed?' is-collapsed':''}"><button type="button" class="cn-tog" data-a="toggle-needs" data-k="toggle-needs" aria-expanded="${collapsed?'false':'true'}" aria-controls="cn-drawer" aria-label="${label}" title="${label}">${chev}</button><div class="cn-drawer" id="cn-drawer"${collapsed?' aria-hidden="true" inert':''}><div class="cn-drawer-in">${needsSummaryHtml(d,assetBase,collapsed)}</div></div></div>`;
}

function row(k:Key,m:NeedMeter,extra='',ab='./'):string{
  const none=noNeed(k,m);
  const pct=shownPercent(m);
  const status=none?'لا احتياج حالي':done(m)?'مكتمل':`${pct}%`;
  const val=none?`${n(m.value)} ${UNIT[k]}`:`${n(m.value)} / ${n(m.target)} ${UNIT[k]}`;
  return `<li class="cn-row${done(m)?' ok':''}"><div class="cn-head">${img(k,'cn-ri',32,ab)}<b id="cn-l-${k}">${LABEL[k]}</b><span class="cn-st">${status}</span></div>
<div class="cn-bar" role="progressbar" aria-labelledby="cn-l-${k}" aria-valuemin="0" aria-valuemax="${none?0:m.target}" aria-valuenow="${none?0:Math.min(m.value,m.target)}" aria-valuetext="${none?'لا احتياج حالي':`${formatNumber(m.value)} من ${formatNumber(m.target)}`}"><i style="width:${none?100:pct}%"></i></div>
<div class="cn-val">${val}</div>${extra}</li>`;
}

export function needsPanelHtml(d:DistrictState,assetBase='./'):string{
  const c=districtNeeds(d);
  const r=c.residentialBuildings,next=(Math.floor(r/5)+1)*5;
  const svc=`<p class="cn-why">مبنى خدمة لكل 5 مبانٍ سكنية؛ 3 خدمات لكل 15. لديك ${n(r)} مبنى سكني ← المطلوب ${n(c.services.target)}. عند ${n(next)} مبنى سكني يصبح المطلوب ${n(Math.floor(next/5))}.</p><p class="cn-why">الخدمات: مدرسة، مستشفى، مسجد، كنيسة، بلدية، محطة مياه، ومبنيا الأمن ومركز الخدمات من المشاريع.</p>`;
  return `<div class="cn-panel"><p class="note"><b>متطلبات أساسية لإنجاز الحي.</b> أكمل العدادات الخمسة مع المباني والطرق والمشاريع لفتح الإنجاز والمكافأة. تختلف الصعوبة في العوائد والوقت فقط، وليس الأهداف.</p><p class="cn-why">الإسكان والعمل والغذاء والترفيه لها أهداف ثابتة. احتياج الخدمات يتغير فقط بعدد المباني السكنية، وليس السكان.</p>
<ul class="cn-list">${ORDER.map(k=>row(k,c[k],k==='services'?svc:'',assetBase)).join('')}</ul></div>`;
}

/** Required needs summary, shared by the completion dialog and success card. */
export function secondarySummaryHtml(d:DistrictState,collapsible=true):string{
  const c=districtNeeds(d),met=ORDER.filter(k=>done(c[k])).length;
  const title=`متطلبات إنجاز الحي · ${n(met)} / ${n(ORDER.length)}`;
  return `${collapsible?`<details class="cn-secondary"><summary>${title}</summary>`:`<section class="cn-secondary"><h3>${title}</h3>`}
<p>إكمال العدادات الخمسة شرط لإنجاز الحي واستلامه.</p>
<div class="cn-secondary-values">${ORDER.map(k=>`<span>${LABEL[k]} <bdi class="num">${c[k].target?`${formatNumber(shownPercent(c[k]))}%`:'لا احتياج حالي'}</bdi></span>`).join('')}</div>${collapsible?'</details>':'</section>'}`;
}

type BenefitKey='residents'|'jobs'|'food'|'leisure'|'services';
const BENEFIT:[BenefitKey,Key,string,string,string][]=[
  ['residents','housing','سعة السكان','ساكن','يسع'],['jobs','jobs','فرص عمل','فرصة','عمل'],
  ['food','food','نقطة غذاء','نقطة','غذاء'],['leisure','leisure','نقطة ترفيه','نقطة','ترفيه'],['services','services','مبنى خدمات عامة','مبنى','خدمات'],
];
/** Nonzero contributions, sourced only from buildingBenefits(id). */
export function buildingBenefitItems(id:string){
  const b=buildingBenefits(id);
  return BENEFIT.filter(([k])=>b[k]>0).map(([k,need,label,unit,short])=>({key:k,need,label,unit,short,value:b[k]}));
}
/** Shared renderer. compact → inline spans only (valid inside <button>); full → labelled stats block. */
export function buildingBenefitsHtml(id:string,opts:{compact?:boolean;assetBase?:string}={}):string{
  const items=buildingBenefitItems(id),ab=opts.assetBase??'./';
  const aria=items.length?items.map(i=>`+${formatNumber(i.value)} ${i.label}`).join('، '):'لا مساهمة في الاحتياجات';
  if(opts.compact){
    const inner=items.length?items.map(i=>`<span class="cb-chip cb-${i.key}">${img(i.need,'cb-ic',16,ab)}<span class="cb-cl">${i.short}</span><bdi class="num">${i.key==='residents'?'':'+'}${formatNumber(i.value)}</bdi>${i.key==='residents'?'<span class="cb-cl">ساكن</span>':''}</span>`).join(''):'<span class="cb-chip cb-none">بلا مساهمة</span>';
    return `<span class="cb-row" aria-label="مساهمة بعد الاكتمال: ${aria}">${inner}</span>`;
  }
  const rows=items.length?items.map(i=>`<span class="cb-stat cb-${i.key}">${img(i.need,'cb-ic',22,ab)}<span class="cb-l">${i.label}</span><span class="cb-v"><bdi class="num">+${formatNumber(i.value)}</bdi> ${i.unit}</span></span>`).join(''):'<span class="cb-stat cb-none"><span class="cb-l">لا مساهمة في الاحتياجات</span><span class="cb-v"><bdi class="num">0</bdi></span></span>';
  return `<section class="cb-panel" aria-label="مساهمة المبنى: ${aria}"><span class="cb-h">إحصاءات المساهمة في احتياجات الحي <small>· تُضاف بعد اكتمال البناء</small></span><span class="cb-grid">${rows}</span></section>`;
}
