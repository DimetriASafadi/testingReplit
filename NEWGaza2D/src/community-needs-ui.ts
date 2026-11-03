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
const noNeed=(k:Key,m:NeedMeter)=>k==='services'&&m.target===0;

function chip(k:Key,m:NeedMeter,ab:string):string{
  const none=noNeed(k,m),pct=Math.round(m.percent);
  const val=none?`<bdi class="num">${formatNumber(m.value)}</bdi>`:k==='services'?`<bdi class="num">${formatNumber(m.value)}/${formatNumber(m.target)}</bdi>`:`<bdi class="num">${formatNumber(pct)}%</bdi>`;
  const fill=none?0:pct;
  return `<span class="cn-g${done(m)?' ok':''}${none?' none':''}" style="--p:${fill}%">${img(k,'cn-gi',28,ab)}<span class="cn-gt"><span class="cn-gl">${SHORT[k]}</span><span class="cn-gv">${val}</span></span><i class="cn-gb" aria-hidden="true"></i></span>`;
}

export function needsSummaryHtml(d:DistrictState,assetBase='./',disabled=false):string{
  const c=districtNeeds(d);
  const met=ORDER.filter(k=>done(c[k])).length;
  const parts=ORDER.map(k=>{const m=c[k];return noNeed(k,m)?`${LABEL[k]} ${formatNumber(m.value)}، لا احتياج حالي`:k==='services'?`${LABEL[k]} ${formatNumber(m.value)} من ${formatNumber(m.target)}`:`${LABEL[k]} ${formatNumber(Math.round(m.percent))}٪`;}).join('، ');
  return `<button type="button" class="cn-sum"${disabled?' disabled tabindex="-1" aria-hidden="true"':''} data-a="dlg" data-id="needs" data-k="needs-open" aria-label="أهداف ثانوية اختيارية، لا تؤثر على إنجاز الحي: ${parts}. تحقق ${formatNumber(met)} من 5. فتح التفاصيل"><span class="cn-tag" aria-hidden="true"><span>ثانوي</span><bdi class="num">${formatNumber(met)}/5</bdi></span><span class="cn-goals" aria-hidden="true">${ORDER.map(k=>chip(k,c[k],assetBase)).join('')}</span><small class="cn-pop" hidden>${n(c.housing.value)}/${n(NEED_TARGETS.housing)}</small></button>`;
}

/** HUD: persistent chevron toggle + clipped sliding drawer. Same DOM shape open/shut. */
export function needsHudHtml(d:DistrictState,assetBase='./',collapsed=false):string{
  const label=collapsed?'إظهار الأهداف الثانوية':'طي الأهداف الثانوية';
  // Chevron: open → points left (inward, fold toward edge-free side); shut → points right (outward).
  const chev=`<svg class="cn-chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `<div class="cn-hud-in${collapsed?' is-collapsed':''}"><button type="button" class="cn-tog" data-a="toggle-needs" data-k="toggle-needs" aria-expanded="${collapsed?'false':'true'}" aria-controls="cn-drawer" aria-label="${label}" title="${label}">${chev}</button><div class="cn-drawer" id="cn-drawer"${collapsed?' aria-hidden="true" inert':''}><div class="cn-drawer-in">${needsSummaryHtml(d,assetBase,collapsed)}</div></div></div>`;
}

function row(k:Key,m:NeedMeter,extra='',ab='./'):string{
  const none=noNeed(k,m);
  const pct=Math.round(m.percent);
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
  return `<div class="cn-panel"><p class="note"><b>أهداف ثانوية اختيارية لتنوع الحي.</b> لا تدخل في نسبة إنجاز الإعمار، ولا تؤثر على المكافأة أو تسليم الحي.</p><p class="cn-why">الإسكان والعمل والغذاء والترفيه لها أهداف ثابتة. احتياج الخدمات يتغير فقط بعدد المباني السكنية، وليس السكان.</p>
<ul class="cn-list">${ORDER.map(k=>row(k,c[k],k==='services'?svc:'',assetBase)).join('')}</ul></div>`;
}

/** Separate from primary reconstruction progress, including on the success card. */
export function secondarySummaryHtml(d:DistrictState,collapsible=true):string{
  const c=districtNeeds(d),met=ORDER.filter(k=>done(c[k])).length;
  const title=`أهداف التنوع الثانوية · ${n(met)} / ${n(ORDER.length)}`;
  return `${collapsible?`<details class="cn-secondary"><summary>${title}</summary>`:`<section class="cn-secondary"><h3>${title}</h3>`}
<p>اختيارية؛ لا تغيّر إنجاز الحي أو مكافأته أو إمكانية تسليمه.</p>
<div class="cn-secondary-values">${ORDER.map(k=>`<span>${LABEL[k]} <bdi class="num">${c[k].target?`${formatNumber(Math.round(c[k].percent))}%`:'لا احتياج حالي'}</bdi></span>`).join('')}</div>${collapsible?'</details>':'</section>'}`;
}

export function buildingBenefitsHtml(id:string):string{
  const b=buildingBenefits(id);
  const map:[keyof typeof b,string][]=[['residents','ساكن'],['jobs','فرصة عمل'],['food','نقاط غذاء'],['leisure','نقاط ترفيه'],['services','خدمة عامة']];
  const items=map.filter(([k])=>b[k]>0).map(([k,u])=>`<li class="cn-badge cn-${k}">+${n(b[k])} ${u}</li>`).join('');
  return items?`<ul class="cn-badges" aria-label="مساهمة المبنى">${items}</ul>`:'';
}
