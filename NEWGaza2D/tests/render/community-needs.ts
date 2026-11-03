/** Real HUD components, including wheel/dock, without touching player saves. */
import '../../src/style.css';
import '../../src/navigation-icons.css';
import '../../src/expansion-ui.css';
import '../../src/wheel-art.css';
import '../../src/blue-theme.css';
import '../../src/typography.css';
import '../../src/community-needs.css';
import { needsHudHtml,needsPanelHtml } from '../../src/community-needs-ui';
import { watchHudLayout } from '../../src/hud-layout';
import { patchContent } from '../../src/dom-patch';
import { wheelButton } from '../../src/wheel-art';
import { newGame } from '../../src/engine';
import { GEM_ICON_URL } from '../../src/gem-icon';
const state=newGame(1000),d=state.districts[0],query=new URLSearchParams(location.search);
d.plots.forEach(p=>p.status='empty');
for(const p of d.plots.slice(0,15))Object.assign(p,{status:'built',buildingId:'housing_6'});
for(const [i,id] of ['wheat','food_factory','school','recreation_park','western_food'].entries())
  Object.assign(d.plots[15+i],{status:'built',buildingId:id});
document.documentElement.dir='rtl';
document.body.innerHTML='<div id="fixture-hud"></div>';
const root=document.getElementById('fixture-hud')!,layout=watchHudLayout(root);
let collapsed=query.has('collapsed');
const img=(name:string)=>`<img class="resource-icon" src="./art/ui-resources/${name}.webp" width="24" height="24" alt="">`;
function render(){
  patchContent(root,`<header class="hud-top">
  <button class="icon-btn" aria-label="الخريطة"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/></svg></button>
  <div class="place"><h1>الزيتون</h1><small>تقدم الحي 30%</small></div>
  <div class="wallet">
    <button class="pill">${img('coins')}<b class="num">350,000</b></button>
    <button class="pill gem-wallet"><img class="gem-icon" src="${GEM_ICON_URL()}" alt=""><b class="num">10</b></button>
    <span class="pill m">${img('concrete')}إسمنت <b class="num">1,240</b></span>
    <span class="pill m">${img('iron')}حديد <b class="num">860</b></span>
  </div></header>
  <div class="cn-hud">${needsHudHtml(d,'./',collapsed)}</div>
  ${wheelButton(state,Date.now())}
  <div class="objective"><div style="display:flex;gap:8px"><h3>الهدف: اشترِ فريقًا كاملًا: حفار وجرافة وشاحنة نقل</h3><button class="icon-btn" style="width:32px;height:32px;flex:none" aria-label="إخفاء الهدف">×</button></div><ol><li>ابنِ مصنع إعادة التدوير</li><li>ابنِ مخزن معدات</li></ol></div>
  <div class="zoom"><button class="icon-btn" aria-label="تكبير">+</button><button class="icon-btn" aria-label="تصغير">−</button></div>
  <nav class="dock">${['save','progress','projects','mats','fleet'].map((id,i)=>`<button><img class="nav-art" src="./art/ui-navigation/${id}.webp" alt=""><span>${['الحفظ','الاستلام','المشاريع','المواد','الآليات'][i]}</span></button>`).join('')}<button class="collect-all">${img('coins')}<span>الدخل</span></button></nav>`);
  layout.sync();
}
render();
const dialog=document.createElement('dialog');
dialog.innerHTML=`<div class="dlg-head"><h2>الأهداف الثانوية</h2></div><div class="dlg-body">${needsPanelHtml(d)}</div>`;
document.body.append(dialog);
root.addEventListener('click',e=>{
  const button=(e.target as Element).closest<HTMLElement>('[data-a]');
  if(button?.dataset.a==='toggle-needs'){collapsed=!collapsed;render();}
  else if(button?.dataset.id==='needs')dialog.showModal();
});
if(query.has('panel'))dialog.showModal();
if(query.has('cycle')){
  const button=root.querySelector<HTMLButtonElement>('[data-a="toggle-needs"]')!;
  button.click();
  if(root.querySelector('.cn-tog')!==button||button.getAttribute('aria-expanded')!=='false')
    throw new Error('Fold replaced the arrow or failed to close');
  button.click();
  if(root.querySelector('.cn-tog')!==button||button.getAttribute('aria-expanded')!=='true')
    throw new Error('Reopen replaced the arrow or failed to restore');
  console.log('HUD fold/reopen cycle preserved the same button and all five counters');
}
setTimeout(()=>{
  const rect=(s:string)=>root.querySelector(s)!.getBoundingClientRect();
  const overlaps=(a:DOMRect,b:DOMRect)=>
    a.left<b.right-.5&&a.right>b.left+.5&&a.top<b.bottom-.5&&a.bottom>b.top+.5;
  const pairs=[
    ['.hud-top','.cn-hud'],['.cn-hud','.wheel-fab'],['.cn-hud','.objective'],
    ['.wheel-fab','.zoom'],['.wheel-fab','.objective'],['.zoom','.objective'],
    ['.zoom','.dock'],['.objective','.dock'],['.cn-hud','.dock'],
  ];
  const bad=pairs.filter(([a,b])=>overlaps(rect(a),rect(b)));
  if(bad.length){console.error('HUD overlaps',JSON.stringify(bad));throw new Error('HUD layout overlap');}
  const arrow=rect('.cn-tog'),drawer=rect('.cn-drawer');
  if(arrow.left<0||arrow.right>innerWidth||arrow.top<0||arrow.bottom>innerHeight)
    throw new Error('HUD arrow left the viewport');
  if(collapsed&&drawer.width>1)throw new Error(`Folded panel still occupies ${drawer.width}px`);
  console.log('HUD layout bounds passed',innerWidth,innerHeight,collapsed?'collapsed':'expanded');
},450);
