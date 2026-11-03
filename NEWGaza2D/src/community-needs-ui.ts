import { districtNeeds, buildingBenefits, NEED_TARGETS, type NeedMeter } from './community-needs';
import type { DistrictState } from './model';
import { formatNumber } from './number-format';

type Key='housing'|'jobs'|'services'|'food'|'leisure';
const ORDER:Key[]=['housing','jobs','services','food','leisure'];
const LABEL:Record<Key,string>={housing:'السكن',jobs:'فرص العمل',services:'الخدمات العامة',food:'الغذاء',leisure:'الترفيه'};
const UNIT:Record<Key,string>={housing:'ساكن',jobs:'فرصة عمل',services:'خدمة عامة',food:'نقاط غذاء',leisure:'نقاط ترفيه'};
const n=(v:number)=>`<bdi class="num">${formatNumber(v)}</bdi>`;
const ICON='<svg class="cn-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>';

const done=(m:NeedMeter)=>m.target===0||m.value>=m.target;

export function needsSummaryHtml(d:DistrictState):string{
  const c=districtNeeds(d);
  const met=ORDER.filter(k=>done(c[k])).length;
  const dots=ORDER.map(k=>`<i class="cn-dot${done(c[k])?' ok':''}" title="${LABEL[k]}"></i>`).join('');
  return `<button type="button" class="cn-sum" data-a="dlg" data-id="needs" data-k="needs-open" aria-label="أهداف ثانوية اختيارية: السكان ${formatNumber(c.housing.value)} من ${formatNumber(NEED_TARGETS.housing)}، تحقق ${met} من 5 أهداف">${ICON}<span class="cn-lbl">أهداف ثانوية</span><span class="cn-pop">${n(c.housing.value)}<small>/${n(NEED_TARGETS.housing)}</small></span><span class="cn-dots" aria-hidden="true">${dots}</span></button>`;
}

function row(k:Key,m:NeedMeter,extra=''):string{
  const none=k==='services'&&m.target===0;
  const pct=Math.round(m.percent);
  const status=none?'لا احتياج حالي':done(m)?'مكتمل':`${pct}%`;
  const val=none?`${n(m.value)} ${UNIT[k]}`:`${n(m.value)} / ${n(m.target)} ${UNIT[k]}`;
  return `<li class="cn-row${done(m)?' ok':''}"><div class="cn-head"><b id="cn-l-${k}">${LABEL[k]}</b><span class="cn-st">${status}</span></div>
<div class="cn-bar" role="progressbar" aria-labelledby="cn-l-${k}" aria-valuemin="0" aria-valuemax="${none?0:m.target}" aria-valuenow="${none?0:Math.min(m.value,m.target)}" aria-valuetext="${none?'لا احتياج حالي':`${formatNumber(m.value)} من ${formatNumber(m.target)}`}"><i style="width:${none?100:pct}%"></i></div>
<div class="cn-val">${val}</div>${extra}</li>`;
}

export function needsPanelHtml(d:DistrictState):string{
  const c=districtNeeds(d);
  const r=c.residentialBuildings,next=(Math.floor(r/5)+1)*5;
  const svc=`<p class="cn-why">مبنى خدمة لكل 5 مبانٍ سكنية؛ 3 خدمات لكل 15. لديك ${n(r)} مبنى سكني ← المطلوب ${n(c.services.target)}. عند ${n(next)} مبنى سكني يصبح المطلوب ${n(Math.floor(next/5))}.</p><p class="cn-why">الخدمات: مدرسة، مستشفى، مسجد، كنيسة، بلدية، محطة مياه، ومبنيا الأمن ومركز الخدمات من المشاريع.</p>`;
  return `<div class="cn-panel"><p class="note"><b>أهداف ثانوية اختيارية لتنوع الحي.</b> لا تدخل في نسبة إنجاز الإعمار، ولا تؤثر على المكافأة أو تسليم الحي.</p><p class="cn-why">الإسكان والعمل والغذاء والترفيه لها أهداف ثابتة. احتياج الخدمات يتغير فقط بعدد المباني السكنية، وليس السكان.</p>
<ul class="cn-list">${ORDER.map(k=>row(k,c[k],k==='services'?svc:'')).join('')}</ul></div>`;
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
