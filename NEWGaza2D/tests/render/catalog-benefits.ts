/* Visual fixture — in-memory only, never touches saves or starts the game.
 * Uses the ACTUAL catalog card renderer (catalogCardHtml/catalogGridHtml) and the real
 * .sheet > .sheet-body.build(.has-pick) > .build-detail / .build-list wrappers from main.ts,
 * so the game's responsive CSS (portrait, 320/360, short landscape) applies unchanged.
 * Query params:
 *   mode=card|detail|both   (default both: list + selected detail like desktop/landscape)
 *   cat=<category>          list a whole category (default: representative mix)
 *   pick=<buildingId>       detail building (default wheat)
 *   page=<n>                page size slice of the list (default 0, size 6)
 */
import '../../src/style.css';import '../../src/navigation-icons.css';import '../../src/blue-theme.css';
import '../../src/typography.css';import '../../src/community-needs.css';
import { BUILDINGS } from '../../src/catalog';
import { buildingBenefitsHtml } from '../../src/community-needs-ui';
import { catalogCardHtml, catalogGridHtml } from '../../src/catalog-card-ui';
import { previewUrl } from '../../src/realart';
import { formatNumber as fmt } from '../../src/number-format';
const BASE=import.meta.env.BASE_URL;
const q=new URLSearchParams(location.search);
const mode=q.get('mode')??'both',cat=q.get('cat'),page=Number(q.get('page')??0)||0;
const pick=BUILDINGS.find(b=>b.id===(q.get('pick')??'wheat'))??BUILDINGS[0];
const REPS=['traditional_housing','wheat','food_factory','sports_club','school','recycling','supermarket','cafe'];
const list=cat?BUILDINGS.filter(b=>b.category===cat):REPS.map(id=>BUILDINGS.find(b=>b.id===id)!).filter(Boolean);
const visible=list.slice(page*6,page*6+6);
const t=(s:number)=>s>=60?`${fmt(Math.floor(s/60))} د`:`${fmt(s)} ث`;
const cards=catalogGridHtml(visible.map(x=>catalogCardHtml(x,{picked:mode!=='card'&&x.id===pick.id,previewSrc:previewUrl(x.id,0),timeLabel:t(x.duration),assetBase:BASE})).join(''),list.length);
const detail=`<button class="btn ghost catalog-back">رجوع إلى المباني والتصنيفات</button><div class="bd-top"><div class="preview"><span class="ori">الأمام</span><img src="${previewUrl(pick.id,0)}" alt=""/></div>
<div class="bd-info"><h3>${pick.name}</h3><small>${pick.category}</small><dl class="kv"><dt>التكلفة</dt><dd class="num">${fmt(pick.cost)}</dd><dt>المدة</dt><dd>${t(pick.duration)}</dd><dt>الطوابق</dt><dd class="num">${fmt(pick.floors)}</dd><dt>الدخل</dt><dd>${pick.income?`<span class="num">${fmt(pick.income)}</span>`:'لا يوجد'}</dd></dl></div></div>
${buildingBenefitsHtml(pick.id,{assetBase:BASE})}
<div class="row bd-actions"><button class="btn ghost">تدوير</button><button class="btn gold">بناء عادي</button></div><button class="btn gem-build">بناء بنصف الوقت · <span class="num">2</span> جواهر</button>`;
const hasPick=mode!=='card';
document.getElementById('app')?.remove();
const app=document.createElement('div');app.id='app';document.body.append(app);
app.innerHTML=`<div class="sheet-wrap"><aside class="sheet steady" aria-labelledby="sh-t"><div class="sheet-head"><div><h2 id="sh-t">أرض نظيفة</h2><p>جاهزة للبناء · قطعة <span class="num">1</span></p></div><button class="icon-btn" aria-label="إغلاق">×</button></div>
<div class="sheet-body build${hasPick?' has-pick':''}" data-sk="body"><div class="build-detail" data-sk="detail">${hasPick?detail:''}</div>
<div class="build-list"${mode==='detail'?' hidden':''}><div class="cat-filters" role="tablist"><button role="tab" aria-selected="true">كل المباني <span class="cnt num">${fmt(list.length)}</span></button></div>${cards}</div></div></aside></div>`;
void document.fonts.ready.then(()=>requestAnimationFrame(()=>{
  for(const icon of Array.from(app.querySelectorAll<HTMLElement>('.cat-item .cb-chip img'))){
    const box=icon.getBoundingClientRect();
    if(box.width>20||box.height>20)throw new Error('Catalog need icon inherited building-preview dimensions');
  }
  for(const row of Array.from(app.querySelectorAll<HTMLElement>('.cat-item .cb-row'))){
    if(row.scrollWidth>row.clientWidth+2)throw new Error('Catalog contribution text overflows its card');
  }
  console.log('catalog benefits layout verified',innerWidth,innerHeight);
}));
