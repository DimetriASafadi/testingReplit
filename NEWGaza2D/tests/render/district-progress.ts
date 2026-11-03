/** Temporary fixture: real header markup + styles at ?p=18 (default) or ?p=100.
 * Load via a Vite page importing this file; add ?animate to step 18 -> 100 and verify node persistence. */
import '../../src/style.css';
import '../../src/navigation-icons.css';
import '../../src/expansion-ui.css';
import '../../src/wheel-art.css';
import '../../src/blue-theme.css';
import '../../src/typography.css';
import '../../src/community-needs.css';
import '../../src/district-progress.css';
import { needsHudHtml } from '../../src/community-needs-ui';
import { districtProgressHtml } from '../../src/district-progress-ui';
import { watchHudLayout } from '../../src/hud-layout';
import { patchContent } from '../../src/dom-patch';
import { wheelButton } from '../../src/wheel-art';
import { newGame } from '../../src/engine';
import { gemIconHtml } from '../../src/gem-icon';
const state=newGame(1000),d=state.districts[0],q=new URLSearchParams(location.search);
d.plots.forEach(p=>p.status='empty');
document.documentElement.dir='rtl';
document.body.innerHTML='<div id="hud"></div>';
const layout=watchHudLayout(()=>document.getElementById('hud'));
const root=document.getElementById('hud')!;
const img=(n:string)=>`<img class="resource-icon resource-${n}" src="./art/ui-resources/${n}.webp" width="24" height="24" alt="">`;
function render(p:number){
  patchContent(root,`<header class="hud-top">
  <button class="icon-btn" aria-label="الخريطة"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/></svg></button>
  <div class="place"><h1>${q.get('name')??'الشاطئ'}</h1>${districtProgressHtml(p,q.get('name')??'الشاطئ')}</div>
  <div class="wallet"><button class="pill">${img('coins')}<b class="num">350,000</b></button><button class="pill gem-wallet">${gemIconHtml()}<b class="num">3</b></button>
  <span class="pill m">${img('concrete')}إسمنت <b class="num">1,240</b></span><span class="pill m">${img('iron')}حديد <b class="num">860</b></span><span class="pill m">${img('wood')}خشب <b class="num">750</b></span></div></header>
  <div class="cn-hud">${needsHudHtml(d,'./',false)}</div>${wheelButton(state,Date.now())}`);
  layout.sync();
}
const target=Number(q.get('p')??18);
render(q.has('animate')?18:target);
if(q.has('animate')){
  const fill=root.querySelector('.dp-fill');
  setTimeout(()=>{render(100);if(root.querySelector('.dp-fill')!==fill)throw new Error('fill node replaced');console.log('fill node preserved');},300);
}
setTimeout(()=>{
  const r=(s:string)=>root.querySelector(s)!.getBoundingClientRect();
  const a=r('.hud-top'),b=r('.cn-hud');
  if(a.bottom>b.top+.5)throw new Error('header overlaps needs');
  const g=r('.dp-gift'),t=r('.dp-track'),dp=r('.dp');
  if(g.width<16||g.height<16)throw new Error('gift too small');
  if(g.right>t.left+.5)throw new Error('gift not at left finishing end');
  if(g.left<dp.left-.5||g.right>dp.right+.5||g.top<dp.top-.5||g.bottom>dp.bottom+.5)throw new Error('gift outside capsule');
  const hit=(x:DOMRect,y:DOMRect)=>x.left<y.right-.5&&y.left<x.right-.5&&x.top<y.bottom-.5&&y.top<x.bottom-.5;
  for(const s of ['.wallet','.icon-btn','.place h1','.cn-hud'])
    if(hit(dp,r(s)))throw new Error('progress overlaps '+s);
  if(dp.left<0||dp.right>innerWidth)throw new Error('progress off-screen');
  console.log('district progress fixture ok',innerWidth,innerHeight,root.querySelector('.dp')!.getAttribute('aria-valuenow'));
},900);
