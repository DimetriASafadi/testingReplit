import Phaser from 'phaser';
import { t as translate, localizeTree, chooseLanguage } from './i18n';
import { Capacitor } from '@capacitor/core';
import { prepareAndroidFreshStart } from './android-clean-start';
import './style.css';
import './navigation-icons.css';
import './blue-theme.css';
import './world-map.css';
import './typography.css';
import { buildingIncomePeriod, incomeIntervalLabel } from './game-timing';
import { incomeClock } from './income-clock';
import { gameNow } from './game-clock';
import { clockNotice } from './clock-start';
import { BUILDINGS, DISTRICTS, EQUIPMENT, building, projects } from './catalog';
import { GameStore, SAVE_KEY, districtProgress, districtComplete, jobPhase, factoryRotationBlocked, canEnterDistrict, nextUnfinishedDistrict } from './engine';
import { difficultyOf, projectIncome, workDuration } from './economy';
import { COIN_PACKS, savedWheelPrize } from './rewards';
import { PROJECT_GEMS } from './gems';
import { roadsFor } from './roads';
import { difficultyHtml, wheelButton, wheelHtml, wheelSpinning, mountWheel, coinStoreHtml, gemStoreHtml, exchangeHtml, paverSection, roadHtml, roadWorkPhase, celebrate } from './expansion-ui';
import type { Category, DistrictState, EquipmentKind, GameState, Plot, Orientation } from './model';
import { BootScene, CityScene } from './scenes/CityScene';
import { machinePreview } from './fleet-animation';
import { equipmentWarehouses, unitInJob } from './fleet-depots';
import { clearingWorkDuration, buildingWorkDuration } from './construction-rules';
import { roadUnitBusy } from './warehouse-capacity';
import { needsHudHtml,needsPanelHtml,buildingBenefitsHtml,secondarySummaryHtml } from './community-needs-ui';
import { catalogCardHtml, catalogGridHtml } from './catalog-card-ui';
import { watchHudLayout } from './hud-layout';
import './community-needs.css';
import './district-progress.css';
import './bottom-toolbar.css';
import { districtProgressHtml } from './district-progress-ui';
import { fleetPurchaseHtml, streetsHtml } from './reconstruction-ui';
import { previewUrl, SPR, builtKey } from './realart';
import { ORIENTATION_CYCLE, ORIENTATION_LABELS, nextOrientation } from './orientation';
import { patchContent } from './dom-patch';
import { dialogLayout, dialogPageSize, pageControls, pageSize, splitActions } from './ui-layout';
import { gameAudio } from './game-audio';
import { finishBootScreen } from './boot-screen';
import { buildingAccruedIncome, buildingSaleValue } from './building-disposal';
import { districtIncome } from './district-income';
import { buildingIncomeDetails } from './building-income';
import { formatNumber as fmt, formatCompactNumber } from './number-format';
import { AdsController } from './ads/controller';
import { DEVICE_RENDER_PROFILE, PIXEL_DENSITY as DENSITY } from './render-quality';
import { isAdPlacement } from './ads/config';
import { connectDiagnostics, diagnosticEvent, openDiagnostics } from './performance-diagnostics';
import { progressFingerprint } from './performance-samples';
import { gemIconHtml } from './gem-icon';
import { closeCelebration } from './expansion-ui';
import { cityView, worldMapHtml, attachLabelLayout } from './world-map-layout';
const CITY_VIEW = cityView(DISTRICTS.map(d => d.id));
let worldLayoutCleanup: (() => void) | null = null;

const app = document.getElementById('app')!;
const stage = document.getElementById('stage')!;
const cityStatus = document.createElement('section');
let bootLoading = true, cityLoading = false;
function syncMusic() { gameAudio.musicPhase(bootLoading || cityLoading ? 'loading' : S().currentDistrict ? 'play' : 'menu'); }
cityStatus.id = 'city-status'; cityStatus.hidden = true;
cityStatus.setAttribute('role', 'status'); cityStatus.setAttribute('aria-live', 'polite');
document.body.append(cityStatus);
function showCityStatus(status: 'loading' | 'ready' | 'error', message = '') {
  const percent = message.match(/(\d+)%/);
  if (!percent || Number(percent[1]) % 10 === 0)
    diagnosticEvent(`city:${status}:${message}`, status !== 'loading');
  cityLoading = status === 'loading';
  syncMusic();
  cityStatus.hidden = status === 'ready' || !S().currentDistrict;
  if (status === 'ready') return;
  cityStatus.innerHTML = status === 'loading'
    ? `<div class="city-status-card"><h2>تجهيز الحي…</h2><p>${esc(message || 'جارٍ رسم الأرض والمباني. انتظر قليلًا.')}</p></div>`
    : `<div class="city-status-card"><h2>تعذر عرض الحي</h2><p>إعادة المحاولة لا تحذف تقدمك.</p><p class="note">${esc(message)}</p><div class="row"><button class="btn gold" data-a="retry-city">إعادة المحاولة</button><button class="btn" data-a="map">خريطة الأحياء</button></div></div>`;
  localizeTree(cityStatus);
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
let incompleteArtNotice = false;
window.addEventListener('city-art-incomplete', () => {
  if (incompleteArtNotice) return;
  incompleteArtNotice = true;
  setTimeout(() => toast('بعض زوايا المباني غير مكتملة؛ نعرض نفس المبنى بوجه متاح دون تغيير حفظك.', true), 0);
});
function dur(ms: number) { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${fmt(h)} س ${fmt(m)} د` : m ? `${fmt(m)} د ${fmt(x)} ث` : `${fmt(x)} ث`; }
const secs = (s: number) => dur(cur()?buildingWorkDuration(cur()!,s*1000):s*1000);
const gemIcon = gemIconHtml();
const resourceIcon = (name: 'iron' | 'concrete' | 'wood' | 'coins' | 'other') =>
  `<img class="resource-icon resource-${name}" src="${import.meta.env.BASE_URL}art/ui-resources/${name}.webp" width="160" height="160" alt="" aria-hidden="true" draggable="false"/>`;
const navigationIcon = (name: 'fleet' | 'mats' | 'projects' | 'progress' | 'save') =>
  `<img class="nav-art" src="${import.meta.env.BASE_URL}art/ui-navigation/${name}.webp" width="256" height="256" alt="" aria-hidden="true" draggable="false"/>`;
const I = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  close: I('<path d="M6 6l12 12M18 6L6 18"/>'), map: I('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'), minus: I('<path d="M5 12h14"/>'), rotate: I('<path d="M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5"/>'),
};
const CAT: Record<string, string> = { equipment: 'معدات وورش', industry: 'مصانع', services: 'خدمات عامة', housing: 'سكن', farm: 'زراعة', commerce: 'تجارة', leisure: 'ترفيه ومطاعم' };
const PHASE = { travel: 'في الطريق عبر الشوارع', work: 'تعمل في الموقع', return: 'عائدة إلى المصنع محمّلة' };

// ---------- store (with explicit recovery) ----------
let store: GameStore;
try { prepareAndroidFreshStart(Capacitor.getPlatform(), localStorage); store = new GameStore(); }
catch (e) { showRecovery(e instanceof Error ? e.message : String(e)); throw e; }
const ads=new AdsController(store,busy=>{
  app.inert=busy;stage.inert=busy;gameAudio.pauseForAd(busy);
  if(scene?.input)scene.input.enabled=!busy;
  if(busy)dlg?.close();else render();
},toast);

function showRecovery(msg: string) {
  finishBootScreen();
  const raw = (() => { try { return localStorage.getItem(SAVE_KEY) ?? ''; } catch { return ''; } })();
  app.innerHTML = `<div class="recovery" role="alertdialog" aria-labelledby="rh"><div class="card">
    <h2 id="rh">تعذر قراءة الحفظ</h2><p>${esc(msg)}</p>
    <p class="note">لم نحذف أي شيء. الحفظ مخزن محليًا على هذا الجهاز فقط تحت المفتاح <bdi class="num">${SAVE_KEY}</bdi>. نزّل النسخة الأصلية قبل أي قرار.</p>
    <textarea readonly aria-label="نص الحفظ الأصلي">${esc(raw)}</textarea>
    <div class="row"><button class="btn" id="rx">تنزيل الحفظ الأصلي</button><button class="btn sumac" id="rr">بدء لعبة جديدة (يحذف الحفظ)</button></div></div></div>`;
  localizeTree(app);
  document.getElementById('rx')!.onclick = () => download(raw, 'newgaza2d-corrupt-save.json');
  document.getElementById('rr')!.onclick = () => { if (confirm(translate('سيحذف هذا الحفظ التالف نهائيًا من هذا الجهاز. هل أنت متأكد؟'))) { localStorage.removeItem(SAVE_KEY); location.reload(); } };
}
function download(text: string, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

// ---------- UI state ----------
const ui = { selDistrict: null as string | null, plot: null as number | null, cat: 'all' as Category | 'all', catPage: 0, dialogTab: 0, dialogPage: 0, pick: null as string | null, orient: 0 as Orientation, dialog: null as null | 'needs' | 'fleet' | 'mats' | 'projects' | 'progress' | 'save' | 'audio' | 'building-disposal' | 'difficulty' | 'restart' | 'wheel' | 'coins' | 'gems' | 'exchange' | 'accelerate' | 'road', objectiveHidden: false, road: null as string | null, diffPick: '' as string, restartRun: 0, exchangePack: 0, exchangeReq: '' };
const announcedSpin = new Set<number>(); const celebratedNow = new Set<string>();
// Seed from loaded receipts: only newly earned project gems trigger a notice.
const announcedProjectRewards = new Set(store.state.districts.flatMap(d=>d.projects.filter(p=>p.gemRewarded).map(p=>`${d.id}:${p.id}`)));
let needsCollapsed=false;
const hudLayout=watchHudLayout(()=>document.getElementById('hud'));
let accelerating: {districtId:string;plotId:number;startedAt:number}|null=null;
const hasAsphalt = (d: DistrictState) => d.plots.some(p => p.buildingId === 'asphalt' && p.status === 'built');
const uuid = () => (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ?? `${gameNow().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
let disposal: { districtId: string; plotId: number; buildingId: string; startedAt: number; mode: 'sellBuilding' | 'removeBuilding' } | null = null;
let toastTimer = 0;
function toast(msg: string, err = false) { document.querySelector('.toast')?.remove(); const box = document.createElement('div'); box.className = 'toast' + (err ? ' err' : ''); box.setAttribute('role', err ? 'alert' : 'status'); box.textContent = translate(msg); document.body.appendChild(box); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => box.remove(), 3200); }
function act(a: Parameters<GameStore['dispatch']>[0], ok?: string) { try { store.dispatch(a); gameAudio.click(true); if (ok) toast(ok); return true; } catch (e) { gameAudio.click(); toast(e instanceof Error ? e.message : 'تعذر تنفيذ الإجراء', true); return false; } }

const S = () => store.state;
const cur = (): DistrictState | undefined => S().districts.find(d => d.id === S().currentDistrict);
const dName = (id: string) => DISTRICTS.find(d => d.id === id)?.name ?? id;
const hasRecycler = (st: GameState) => st.districts.some(d => d.id === st.currentDistrict && d.plots.some(p => p.buildingId === 'recycling' && p.status === 'built'));
const hasWarehouse = (st: GameState) => st.districts.some(d => d.id === st.currentDistrict && equipmentWarehouses(d).length > 0);
const recyclerStarted = (st: GameState) => st.districts.some(d => d.id === st.currentDistrict && d.plots.some(p => p.buildingId === 'recycling' && (p.status === 'built' || p.status === 'building')));
const busy = (st: GameState) => new Set(st.units.filter(u => roadUnitBusy(st,u.id) || st.jobs.some(j => unitInJob(j, u, st.lastSeen))).map(u => u.id));

// ---------- focus-preserving region renderer ----------
const regions = new Map<string, string>();
const resetKeys = new Set<string>();
const snap = (el: HTMLElement) => { const m = new Map<string, number>(); el.querySelectorAll<HTMLElement>('[data-sk]').forEach(n => m.set(n.dataset.sk!, n.scrollTop)); return m; };
const restore = (el: HTMLElement, m: Map<string, number>) => el.querySelectorAll<HTMLElement>('[data-sk]').forEach(n => { const k = n.dataset.sk!; const v = m.get(k); if (resetKeys.has(k)) n.scrollTop = 0; else if (v !== undefined && n.scrollTop !== v) n.scrollTop = v; });
const resetScroll = (...k: string[]) => k.forEach(x => resetKeys.add(x));
function region(id: string, html: string, cls = '') {
  let el = document.getElementById(id);
  if (!html) { el?.remove(); regions.delete(id); return; }
  if (!el) { el = document.createElement('div'); el.id = id; app.appendChild(el); }
  if (cls) el.className = cls;
  if (regions.get(id) === html) return;
  const f = document.activeElement as HTMLElement | null; const key = f && el.contains(f) ? f.dataset.k : undefined;
  const pos = snap(el);
  patchContent(el, html);
  regions.set(id, html); restore(el, pos);
  if (key) (el.querySelector(`[data-k="${CSS.escape(key)}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
}

// ---------- WORLD SCREEN ----------
function renderWorld() {
  const st = S(); const base = import.meta.env.BASE_URL;
  const sel = DISTRICTS.some(d=>d.id===ui.selDistrict) ? ui.selDistrict! : DISTRICTS.find(def=>st.districts.some(d=>d.id===def.id && d.unlocked && !d.claimed))?.id ?? DISTRICTS[0].id;
  ui.selDistrict = sel;
  const pins = DISTRICTS.map((d, i) => { const ds = st.districts.find(x => x.id === d.id); const s = !ds ? 'locked' as const : ds.claimed ? 'claimed' as const : canEnterDistrict(st,d.id) ? 'open' as const : 'locked' as const;
    return { id: d.id, name: d.name, n: fmt(i + 1), state: s, sel: sel === d.id, label: `${fmt(i + 1)}. ${d.name}، ${s === 'claimed' ? 'مكتمل' : s === 'open' ? 'متاح' : 'مقفل'}` }; });
  const ds = st.districts.find(x => x.id === sel); const def = DISTRICTS.find(d => d.id === sel)!; const idx = DISTRICTS.indexOf(def);
  const available=canEnterDistrict(st,sel);
  const status = (st.campaignStart===null ? 'اختر أي حي للبداية. يُثبت اختيارك بعد تأكيد مستوى الصعوبة.' : !available ? 'مقفل. أكمل الحي المتاح أولًا لمتابعة مسار الإعمار.' : ds?.claimed ? 'تم استلامه. يمكنك العودة إليه وجمع الدخل.' : 'متاح للإعمار الآن.') + (def.id === 'shati' ? '<br>حي ساحلي شمال غرب مدينة غزة.' : '');
  if (!worldLayoutCleanup) queueMicrotask(() => { const w = document.getElementById('world'); if (w && !worldLayoutCleanup) worldLayoutCleanup = attachLabelLayout(w); });
  region('world', `<section class="world" aria-label="خريطة أحياء مدينة غزة">
    <div class="world-map">
      <header class="cm-head"><h1>مدينة غزة</h1><button type="button" class="btn sm" data-a="language">العربية / English</button><p>اختر حي البداية بحرية. بعد إنجازه نعود إلى أول حي غير منجز، ثم نكمل الأحياء حسب الترتيب.</p></header>
      <div class="cm-stage">${worldMapHtml(base, CITY_VIEW, pins, esc)}</div>
    </div>
    <aside class="world-side" data-sk="world">
      <div class="chip-row"><button class="chip" data-a="dlg" data-id="coins" data-k="w-coins" aria-label="الرصيد: ${fmt(st.coins)}، فتح متجر المال">${resourceIcon('coins')} <b class="num">${fmt(st.coins)}</b></button><button class="chip gem-wallet" data-a="dlg" data-id="gems" data-k="w-gems" aria-label="الجواهر: ${fmt(st.gems)}، فتح متجر الجواهر">${gemIcon}<b class="num">${fmt(st.gems)}</b></button><span class="chip">أحياء مستلمة <b class="num">${fmt(DISTRICTS.filter(def=>st.districts.some(d=>d.id===def.id&&d.claimed)).length)}/${fmt(DISTRICTS.length)}</b></span></div>
      <div class="district-card"><small>المرحلة ${fmt(idx + 1)} من ${fmt(DISTRICTS.length)}</small><h2>${esc(def.name)}</h2><p>${status}</p>
        ${ds ? `<div class="meter" aria-label="تقدم الحي"><i style="transform:scaleX(${districtProgress(ds) / 100})"></i></div><p class="num" style="font-size:.85rem">${fmt(districtProgress(ds))}٪</p>` : ''}
        <p>مكافأة الاستلام: <b class="num">${fmt(def.reward)}</b>${ds?.difficultyChosen ? ` · الصعوبة: ${difficultyOf(ds).name}` : ''}</p>
        <button class="btn gold" style="width:100%" data-a="enter" data-id="${sel}" data-k="enter" ${available ? '' : 'disabled'}>${available ? 'دخول الحي' : 'مقفل'}</button></div>
      <h3>مسار الإعمار</h3>
      <ol class="ladder">${DISTRICTS.map((d, i) => { const x = st.districts.find(y => y.id === d.id); const s = x?.claimed ? 'claimed' : canEnterDistrict(st,d.id) ? 'open' : 'locked'; return `<li class="${s}"><button data-a="pick-d" data-id="${d.id}" data-k="l-${d.id}"><span>${fmt(i + 1)}. ${esc(d.name)}</span><span class="tag ${s === 'claimed' ? 'olive' : s === 'open' ? 'gold' : ''}">${s === 'claimed' ? 'مستلم' : s === 'open' ? 'متاح' : 'مقفل'}</span></button></li>`; }).join('')}</ol>
      <p class="save-note">التقدم محفوظ على هذا الجهاز وهذا المتصفح فقط. <button class="btn ghost sm" data-a="dlg" data-id="save" data-k="savebtn">الحفظ والتصدير</button></p>
    </aside></section>`);
}

// ---------- CITY SCREEN ----------
function objective(st: GameState, d: DistrictState) {
  if (ui.objectiveHidden) return '';
  const steps = [
    { t: `اختر أرضًا نظيفة وابنِ مصنع إعادة التدوير (15,000، المدة ${secs(building('recycling').duration)})`, ok: recyclerStarted(st) },
    { t: 'انتظر اكتمال المصنع', ok: hasRecycler(st) },
    { t: 'ابنِ مخزن معدات وانتظر اكتماله ليكون مقر انطلاق الآليات وعودتها', ok: hasWarehouse(st) },
    { t: 'اشترِ فريقًا كاملًا: حفار وجرافة وشاحنة نقل', ok: (['excavator', 'bulldozer', 'truck'] as const).every(k => st.units.some(u => u.kind === k)) },
    { t: 'اختر أرض أنقاض وأرسل الآليات: سفر ثم إزالة حسب حجم الركام والصعوبة ثم عودة', ok: st.jobs.length > 0 || d.plots.filter(p => p.status === 'rubble').length < 53 },
    { t: 'بِع المواد المستعادة وابدأ مشاريع الحي', ok: d.projects.some(p => p.status !== 'idle') },
  ];
  const next = steps.find(s => !s.ok); if (!next) return '';
  return `<div class="objective" role="region" aria-label="الهدف الحالي"><div style="display:flex;gap:8px"><h3>الهدف: ${esc(next.t)}</h3><button class="icon-btn" style="width:32px;height:32px;box-shadow:none;margin-inline-start:auto;flex:none" data-a="hide-obj" aria-label="إخفاء الهدف">${IC.close}</button></div><ol>${steps.map(s => `<li class="${s.ok ? 'done' : ''}">${esc(s.t)}</li>`).join('')}</ol></div>`;
}

function renderCity() {
  const st = S(); const d = cur()!; const now = gameNow(); const def = DISTRICTS.find(x => x.id === d.id)!;
  const inv = st.inventory; const readyProj = d.projects.filter(p => p.status === 'ready' || (p.status === 'complete' && p.id === 'commerce' && p.incomeAt && now >= p.incomeAt + buildingIncomePeriod())).length;
  const income = districtIncome(d, Math.max(now, st.lastSeen));
  const compactIncome = formatCompactNumber(income.total);
  region('hud', `<header class="hud-top">
    <button class="icon-btn" data-a="map" data-k="tomap" aria-label="العودة إلى خريطة غزة">${IC.map}</button>
    <div class="place"><h1>${esc(def.name)}</h1>${districtProgressHtml(districtProgress(d), def.name)}</div>
    <div class="wallet"><button class="pill" data-a="dlg" data-id="coins" data-k="h-coins" aria-label="الرصيد: ${fmt(st.coins)}، فتح متجر المال">${resourceIcon('coins')}<b class="num">${fmt(st.coins)}</b></button>
      <button class="pill gem-wallet" data-a="dlg" data-id="gems" data-k="h-gems" aria-label="الجواهر: ${fmt(st.gems)}، فتح متجر الجواهر">${gemIcon}<b class="num">${fmt(st.gems)}</b></button>
      <span class="pill m" aria-label="إسمنت: ${fmt(inv.concrete)}" title="إسمنت">${resourceIcon('concrete')}<span class="resource-label">إسمنت</span><b class="num">${fmt(inv.concrete)}</b></span>
      <span class="pill m" aria-label="حديد: ${fmt(inv.iron)}" title="حديد">${resourceIcon('iron')}<span class="resource-label">حديد</span><b class="num">${fmt(inv.iron)}</b></span>
      <span class="pill m" aria-label="خشب: ${fmt(inv.wood)}" title="خشب">${resourceIcon('wood')}<span class="resource-label">خشب</span><b class="num">${fmt(inv.wood)}</b></span></div>
  </header>
  <div class="cn-hud">${needsHudHtml(d,import.meta.env.BASE_URL,needsCollapsed)}</div>
  ${wheelButton(st, now)}
  ${objective(st, d)}
  ${store.storageError ? `<div class="banner" role="alert"><span>${esc(store.storageError)}</span><button class="btn gold sm" data-a="export" data-k="exp-b">تصدير</button></div>` : ''}
  <div class="zoom"><button class="icon-btn" data-a="zin" aria-label="تكبير">${IC.plus}</button><button class="icon-btn" data-a="zout" aria-label="تصغير">${IC.minus}</button></div>
  <nav class="dock" aria-label="أدوات الحي">
    <button class="collect-all" data-a="collect-all" data-k="collect-all" aria-label="الدخل: جمع ${fmt(income.total)} عملة من ${fmt(income.count)} مصادر في الحي" title="الدخل المتاح: ${fmt(income.total)} عملة">${resourceIcon('coins')}<span>الدخل</span>${income.total > 0 ? `<span class="badge num">${compactIncome}</span>` : ''}</button>
    <button data-a="dlg" data-id="fleet" data-k="d-fleet" aria-expanded="${ui.dialog === 'fleet'}">${navigationIcon('fleet')}<span>الآليات</span>${st.jobs.length ? `<span class="badge num">${fmt(st.jobs.length)}</span>` : ''}</button>
    <button data-a="dlg" data-id="mats" data-k="d-mats" aria-expanded="${ui.dialog === 'mats'}">${navigationIcon('mats')}<span>المواد</span></button>
    <button data-a="dlg" data-id="projects" data-k="d-proj" aria-expanded="${ui.dialog === 'projects'}">${navigationIcon('projects')}<span>المشاريع</span>${readyProj ? `<span class="badge num">${fmt(readyProj)}</span>` : ''}</button>
    <button data-a="dlg" data-id="progress" data-k="d-prog" aria-expanded="${ui.dialog === 'progress'}">${navigationIcon('progress')}<span>الاستلام</span></button>
    <button data-a="dlg" data-id="save" data-k="d-save" aria-expanded="${ui.dialog === 'save'}">${navigationIcon('save')}<span>الحفظ</span></button>
  </nav>`);
  region('sheet', ui.plot != null ? plotSheet(st, d, now) : '', 'sheet-wrap');
}

function jobFor(st: GameState, d: DistrictState, p: Plot) { return st.jobs.find(j => j.districtId === d.id && j.plotId === p.id); }
function jobDisplay(j: Parameters<typeof jobPhase>[0], now: number) {
  if (j.recyclingPlotId !== undefined && now >= j.workEnd) {
    if (now < j.unloadAt!) return { label: 'الشاحنة محمّلة في الطريق إلى مصنع إعادة التدوير؛ الحفار والجرافة يعودان للمخزن', end: j.unloadAt!, span: j.unloadAt! - j.workEnd };
    if (now < j.unloadStartAt!) return { label: 'الشاحنة تنتظر دور التفريغ في المصنع', end: j.unloadStartAt!, span: j.unloadStartAt! - j.unloadAt! };
    if (now < j.unloadEnd!) return { label: j.insideUnloading ? 'الشاحنة تفرّغ الركام داخل مصنع إعادة التدوير' : 'الشاحنة تفرّغ الركام في مصنع إعادة التدوير', end: j.unloadEnd!, span: j.unloadEnd! - j.unloadStartAt! };
    if (now < j.truckHomeDepartureAt!) return { label: 'تم التفريغ؛ الشاحنة تنتظر طريق العودة للمخزن', end: j.truckHomeDepartureAt!, span: j.truckHomeDepartureAt! - j.unloadEnd! };
    return { label: 'الشاحنة فارغة في طريق العودة إلى مخزن المعدات', end: j.returnEnd, span: j.returnEnd - j.truckHomeDepartureAt! };
  }
  const ph = jobPhase(j, now);
  if (ph === 'travel' && now < (j.departureAt ?? j.start))
    return { label: j.recyclingPlotId === undefined ? 'انتظار دور الخروج من المصنع' : 'انتظار دور الخروج من مخزن المعدات', end: j.departureAt!, span: j.departureAt! - j.start };
  if (ph === 'return' && now < (j.returnStartAt ?? j.workEnd))
    return { label: 'انتظار دور العودة إلى المصنع', end: j.returnStartAt!, span: j.returnStartAt! - j.workEnd };
  return { label: PHASE[ph], end: ph === 'travel' ? j.arrival : ph === 'work' ? j.workEnd : j.returnEnd,
    span: ph === 'travel' ? j.arrival - (j.departureAt ?? j.start) : ph === 'work' ? j.workEnd - j.arrival : j.returnEnd - (j.returnStartAt ?? j.workEnd) };
}
function jobHtml(st: GameState, d: DistrictState, p: Plot, now: number) {
  const j = jobFor(st, d, p); if (!j) return '';
  const { label, end, span } = jobDisplay(j, now);
  return `<div class="note"><b>${label}</b> — متبقٍ <span class="num">${dur(end - now)}</span><div class="meter" style="margin-top:6px"><i style="transform:scaleX(${Math.min(1, 1 - (end - now) / Math.max(1, span))})"></i></div><small>الآليات: ${j.unitIds.map(id => EQUIPMENT[st.units.find(u => u.id === id)?.kind ?? 'truck'].name).join('، ')} — ${j.recyclingPlotId === undefined ? 'محجوزة حتى العودة. تُضاف المواد عند وصولها للمصنع.' : 'كل آلية تصبح متاحة بعد عودتها للمخزن. تُضاف المواد عند انتهاء تفريغ الشاحنة في المصنع.'}</small></div>`;
}

const previews = new Map<string, string>();
const prev = (id: string, o: Orientation) => { const k = id + o; if (!previews.has(k)) previews.set(k, previewUrl(id, o)); return previews.get(k)!; };
const fourFacesReady = (id: string) => ORIENTATION_CYCLE.every(o => !!SPR[builtKey(id, o)]);
const nextVisibleFace = (id: string, o: Orientation): Orientation => fourFacesReady(id) ? nextOrientation(o) : o === 0 ? 1 : 0;
const rotateLabel = (id: string) => fourFacesReady(id) ? 'تدوير ربع دورة' : 'تبديل أمام / خلف';
const pendingFaceNote = (id: string) => fourFacesReady(id) ? '' : '<p class="note">الأمام والخلف متاحان. رسومات اليمين واليسار لهذا النوع لم تُعتمد بعد، حتى لا يظهر بزاوية أو شكل غير صحيح.</p>';

/** Project 'flag' completes automatically when a 'palestine_flag' services plot finishes (engine-owned).
 * No start button, no price/timer charge; only a shortcut to the services catalog. */
function flagProjectRow(d: DistrictState, name: string, status: string, rewarded: boolean, now: number) {
  const building = d.plots.filter(p => p.buildingId === 'palestine_flag' && p.status === 'building').sort((a, b) => a.endsAt - b.endsAt)[0];
  let info: string, btn = '<span></span>';
  if (status === 'complete') info = 'مكتمل';
  else if (building) info = `قيد بناء السارية · متبقٍ <span class="num">${dur(building.endsAt - now)}</span>`;
  else { info = 'يُنجز تلقائيًا بعد اكتمال بناء سارية علم فلسطين من مباني الخدمات العامة'; btn = `<button class="btn ghost sm" data-a="flag-catalog" data-k="p-flag-catalog">مباني الخدمات</button>`; }
  return `<div class="item ${status === 'complete' ? 'complete' : building ? 'building' : 'idle'}"><span class="st"></span><div><h3>${esc(name)}</h3><p>${info}</p><small class="project-gems">${gemIcon} <span class="num">${PROJECT_GEMS}</span> جوهرة · ${rewarded ? 'تمت مكافأة الإنجاز الأول' : 'مكافأة أول إنجاز فقط'}</small></div>${btn}</div>`;
}

function plotSheet(st: GameState, d: DistrictState, now: number) {
  const p = d.plots.find(x => x.id === ui.plot); if (!p) return '';
  const b = building(p.buildingId);
  let title = '', sub = '', body = '', bodyCls = '', incomeBadge = '';
  if (p.status === 'rubble') {
    title = `أنقاض ${b.name}`; sub = 'أرض مغطاة بالركام';
    const free = st.units.filter(u => !busy(st).has(u.id));
    const j = jobFor(st, d, p);
    body = j ? jobHtml(st, d, p, now) : `<p>تنطلق الآليات من مخزن المعدات عبر الشوارع، ثم <b class="num">${dur(clearingWorkDuration(d,b.floors))}</b> عمل في الموقع حسب الحجم والصعوبة. يعود الحفار والجرافة للمخزن، وتذهب الشاحنة محمّلة إلى مصنع إعادة التدوير للتفريغ ثم تعود فارغة للمخزن. تصبح الأرض نظيفة عند انتهاء العمل.</p>
      ${!hasRecycler(st) ? '<p class="note">يلزم أولًا بناء مصنع إعادة التدوير على أرض نظيفة.</p>' : !hasWarehouse(st) ? '<p class="note">ابنِ مخزن معدات مكتملًا ليكون مقر الآليات.</p>' : !st.units.length ? '<p class="note">لا توجد آليات بعد. اشترِ آلية من لوحة الآليات.</p>' : `<p class="note">آليات متاحة: <b class="num">${fmt(free.length)}</b> من ${fmt(st.units.length)}</p>`}
      <button class="btn gold" data-a="clear" data-k="clear" ${hasRecycler(st) && hasWarehouse(st) && free.length ? '' : 'disabled'}>إرسال الآليات لإزالة الأنقاض</button>`;
  } else if (p.status === 'empty') {
    title = 'أرض نظيفة'; sub = 'جاهزة للبناء';
    const cats = ['all', ...Object.keys(CAT).filter(c => BUILDINGS.some(x => x.category === c))] as Array<Category | 'all'>;
    const cnt = (c: Category | 'all') => c === 'all' ? BUILDINGS.length : BUILDINGS.filter(x => x.category === c).length;
    const list = ui.cat === 'all' ? BUILDINGS : BUILDINGS.filter(x => x.category === ui.cat);
    // One native touch-scroll catalog, not viewport-dependent hidden pages.
    // Lazy thumbnails keep the full catalog cheap to mount.
    const visible = list;
    const pick = ui.pick ? building(ui.pick) : null;
    bodyCls = 'build' + (pick ? ' has-pick' : '');
    const detail = pick ? `<button class="btn ghost catalog-back" data-a="back-catalog" data-k="back-catalog">رجوع إلى المباني والتصنيفات</button><div class="bd-top" data-sk="detail-top"><div class="preview"><span class="ori">${ORIENTATION_LABELS[ui.orient]}</span><img src="${prev(pick.id, ui.orient)}" alt="معاينة ${esc(pick.name)}: ${ORIENTATION_LABELS[ui.orient]}"/></div>
        <div class="bd-info"><h3>${esc(pick.name)}</h3><small>${CAT[pick.category]}</small><dl class="kv"><dt>التكلفة</dt><dd class="num">${fmt(pick.cost)}</dd><dt>مواد البناء</dt><dd>غير مطلوبة</dd><dt>المدة</dt><dd>${secs(pick.duration)}</dd><dt>الطوابق</dt><dd class="num">${fmt(pick.floors)}</dd><dt>الدخل</dt><dd>${pick.income ? `<span class="num">${fmt(Math.floor(pick.income * difficultyOf(d).income))}</span> كل <bdi class="num income-clock">${incomeIntervalLabel()}</bdi>` : 'لا يوجد'}</dd></dl></div></div>
        ${buildingBenefitsHtml(pick.id,{assetBase:import.meta.env.BASE_URL})}
        <div class="row bd-actions"><button class="btn ghost" data-a="rot" data-k="rot" aria-label="${rotateLabel(pick.id)}">${IC.rotate} ${rotateLabel(pick.id)}</button><button class="btn gold" data-a="place" data-k="place" ${st.coins >= pick.cost ? '' : 'disabled'}>${st.coins >= pick.cost ? 'بناء عادي' : 'الرصيد غير كافٍ'}</button></div>
        <button class="btn gem-build" data-a="place-half" data-k="place-half" ${st.coins >= pick.cost && st.gems >= 2 ? '' : 'disabled'}>${gemIcon} بناء بنصف الوقت · <span class="num">2</span> جواهر · <span class="num">${dur(buildingWorkDuration(d,pick.duration * 1000) / 2)}</span></button>
        <small class="gem-help">الجواهر إضافية لسعر البناء. رصيدك: <span class="num">${fmt(st.gems)}</span> · كل مشروع أول مرة: <span class="num">1</span> جوهرة.</small>${pendingFaceNote(pick.id)}`
      : '<p class="note">اختر مبنى لمعاينة جهاته المتوفرة ثم ابنِه.</p>';
    body = `<div class="build-detail" data-sk="detail">${!recyclerStarted(st) ? '<p class="note">ابدأ بمصنع إعادة التدوير لاستلام الركام، ثم ابنِ مخزن المعدات لانطلاق الآليات.</p>' : ''}${detail}</div>
      <div class="build-list"><div class="cat-filters" role="tablist" aria-label="فئات المباني">${cats.map(c => `<button role="tab" aria-selected="${ui.cat === c}" data-a="cat" data-id="${c}" data-k="t-${c}">${c === 'all' ? 'كل المباني' : CAT[c]} <span class="cnt num">${fmt(cnt(c))}</span></button>`).join('')}</div>
      ${catalogGridHtml(visible.map(x => catalogCardHtml(x,{picked:ui.pick === x.id,previewSrc:prev(x.id, 0),timeLabel:secs(x.duration),assetBase:import.meta.env.BASE_URL})).join(''),list.length)}</div>`;
  } else if (p.status === 'building') {
    title = b.name; sub = `قيد الإنشاء · ${ORIENTATION_LABELS[p.orientation]}`;
    const f = Math.min(1, (now - p.startedAt) / Math.max(1, p.endsAt - p.startedAt));
    body = `<div class="meter"><i style="transform:scaleX(${f})"></i></div><dl class="kv"><dt>المرحلة</dt><dd>${b.category==='farm'?(f<.3?'حراثة وتسوية الأرض':f<.68?'غرس وزراعة':'نمو وتجهيز المحصول'):(f < 0.3 ? 'الأساسات وحديد التسليح' : f < 0.68 ? 'الهيكل والسقالات' : 'الجدران والتشطيب')}</dd><dt>متبقٍ</dt><dd class="num">${dur(p.endsAt - now)}</dd><dt>المدة الكلية</dt><dd>${dur(p.endsAt-p.startedAt)}</dd></dl><p class="note">البناء يستمر بالوقت الحقيقي حتى عند إغلاق اللعبة.</p>`;
    body += p.accelerated ? '<p class="note">تم استخدام تسريع الجواهر لهذا البناء.</p>' :
      `<button class="btn gem-build" data-a="speed-ask" data-k="speed-ask" ${st.gems<2?'disabled':''}>${gemIcon} تسريع المتبقي للنصف · <bdi class="num">2</bdi> جواهر</button>${st.gems<2?'<p class="note">تحتاج إلى جوهرتين للتسريع.</p>':''}`;
  } else {
    title = b.name; sub = `${CAT[b.category]} · ${ORIENTATION_LABELS[p.orientation]}`;
    const incomeNow = Math.max(now, st.lastSeen);
    const income = buildingIncomeDetails(p, incomeNow);
    const ready = income.amount > 0;
    // Keep the countdown visible even when a short landscape panel must scroll its artwork/details.
    if(b.income) incomeBadge = `<bdi class="num income-clock income-head-clock" data-income-header aria-label="المتبقي للدخل">${incomeClock(income.nextAt-incomeNow)}</bdi>`;
    body = `<div class="preview"><img src="${prev(b.id, p.orientation)}" alt=""/></div>
      ${b.income ? `<dl class="kv" data-sk="income-summary"><dt>دخل الدفعة</dt><dd><span class="num">${fmt(income.perPeriod)}</span> كل <bdi class="num income-clock">${incomeIntervalLabel()}</bdi></dd><dt>المتاح للجمع</dt><dd data-income-total="${income.amount}"><span class="num">${fmt(income.amount)}</span> عملة</dd><dt>المتبقي للدخل</dt><dd><bdi class="num income-clock" data-income-clock>${incomeClock(income.nextAt - incomeNow)}</bdi></dd><dt>حالة الدخل</dt><dd>${ready ? 'جاهز للجمع · يبدأ العداد بعد الجمع' : 'قيد التجهيز'}</dd></dl>
        ` : `<p class="note">${b.id === 'recycling' ? `محطة تفريغ الركام: تأتي إليها الشاحنة محمّلة ثم تعود فارغة إلى مخزن المعدات. الآليات المخصصة لخدمة المصنع: <b class="num">${fmt(st.units.filter(u => u.depotIds?.[d.id] === p.id).length)}</b>. تتوزع فرق الخدمة عند اكتمال مصنع جديد.` : b.id === 'equipment_store' ? 'مقر الآليات: تنطلق منه إلى الركام، ويعود إليه الحفار والجرافة مباشرة، والشاحنة بعد تفريغها في المصنع.' : b.category === 'housing' ? 'مبنى سكني؛ لا ينتج دخلًا.' : 'هذا المبنى لا ينتج دخلًا.'}</p>`}`;
    body += `<div class="row">${b.income ? `<button class="btn gold" data-a="collectB" data-k="collectB" data-income-amount="${income.amount}" ${ready ? '' : 'disabled'}>جمع الدخل · <span class="num">${fmt(income.amount)}</span></button>` : ''}<button class="btn ghost" data-a="rotate-building" data-k="rotate-building" ${factoryRotationBlocked(st, p.id) ? 'disabled' : ''}>${IC.rotate} ${rotateLabel(b.id)}</button></div>${pendingFaceNote(b.id)}`;
    if (factoryRotationBlocked(st, p.id)) body += `<p class="note">${b.id === 'asphalt' ? 'يمكن تدوير مصنع الأسفلت بعد عودة آلية السفلتة.' : 'يمكن تدوير المصنع بعد عودة آلياته؛ يبقى مدخل الفريق ثابتًا أثناء المهمة.'}</p>`;
  }
  if (p.status === 'building') body += `<button class="btn ghost" data-a="rotate-building" data-k="rotate-building">${IC.rotate} ${rotateLabel(b.id)}</button>${pendingFaceNote(b.id)}`;
  if (p.status === 'built' || p.status === 'building') {
    const blocked = factoryRotationBlocked(st, p.id);
    body += `<div class="row"><button class="btn" data-a="dispose-building" data-id="sellBuilding" data-k="sell-building" ${blocked ? 'disabled' : ''}>بيع · <span class="num">${fmt(buildingSaleValue(p))}</span></button><button class="btn sumac" data-a="dispose-building" data-id="removeBuilding" data-k="remove-building" ${blocked ? 'disabled' : ''}>إزالة المبنى</button></div><p class="note">البيع يعيد 50% من سعر البناء؛ الإزالة دون تعويض. ${blocked ? 'انتظر عودة جميع آليات المصنع أولًا.' : 'تعود القطعة نظيفة ومتاحة للبناء.'}</p>`;
  }
  const layout = splitActions(body);
  if(p.status==='built'||p.status==='building')layout.body+=`${p.status==='building'?'<p class="note">تُضاف المساهمة التالية بعد اكتمال البناء.</p>':''}${buildingBenefitsHtml(b.id,{assetBase:import.meta.env.BASE_URL})}`;
  return `<aside class="sheet${p.status==='rubble'?' rubble-sheet':''}" aria-labelledby="sh-t"><div class="sheet-head"><div><h2 id="sh-t">${esc(title)}</h2><p>${esc(sub)} · قطعة <span class="num">${fmt(p.id + 1)}</span></p></div>${incomeBadge}<button class="icon-btn" data-a="close-sheet" data-k="close-sheet" aria-label="إغلاق اللوحة">${IC.close}</button></div><div class="sheet-body ${bodyCls}" data-sk="body">${layout.body}</div>${layout.footer ? `<footer class="sheet-footer">${layout.footer}</footer>` : ''}</aside>`;
}

// ---------- dialogs ----------
const dlg = document.createElement('dialog'); dlg.setAttribute('aria-labelledby', 'dlg-t'); document.body.appendChild(dlg);
const soundControl=document.createElement('button');
soundControl.className='icon-btn sound-toggle';soundControl.dataset.a='dlg';soundControl.dataset.id='audio';
soundControl.setAttribute('aria-label',translate('إعدادات الصوت'));soundControl.setAttribute('aria-haspopup','dialog');
soundControl.innerHTML=I('<path d="M4 9h4l5-4v14l-5-4H4zM17 8c3 2 3 6 0 8M20 5c5 4 5 10 0 14"/>');
document.body.appendChild(soundControl);
dlg.addEventListener('close', () => { ui.dialog = null; resetScroll('dlg'); regions.delete('dlg'); render(); });
function dialogHtml(st: GameState, now: number): [string, string] {
  if(ui.dialog==='needs'){
    const district=st.districts.find(d=>d.id===st.currentDistrict);
    return ['متطلبات إنجاز الحي',district?needsPanelHtml(district,import.meta.env.BASE_URL):'<p class="note">اختر حيًا أولًا.</p>'];
  }
  if (ui.dialog === 'building-disposal') {
    const choice = disposal, d = st.districts.find(d => d.id === choice?.districtId);
    const p = d?.plots.find(p => p.id === choice?.plotId);
    if (!choice || !p || st.currentDistrict !== choice.districtId || p.buildingId !== choice.buildingId ||
        p.startedAt !== choice.startedAt || (p.status !== 'building' && p.status !== 'built')) {
      return ['المبنى تغيّر', '<p>لم ننفّذ أي بيع أو إزالة. أغلق النافذة وافتح تفاصيل المبنى مجددًا.</p><button class="btn" data-a="close-dlg">إغلاق</button>'];
    }
    const selling = choice.mode === 'sellBuilding', blocked = factoryRotationBlocked(st, p.id);
    const income = buildingAccruedIncome(p, now);
    return [selling ? 'تأكيد بيع المبنى' : 'تأكيد إزالة المبنى',
      `<p>هل تريد ${selling ? 'بيع' : 'إزالة'} <b>${esc(building(p.buildingId).name)}</b> من القطعة <span class="num">${fmt(p.id + 1)}</span>؟</p>
      <dl class="kv"><dt>${selling ? 'مبلغ البيع · 50%' : 'التعويض عن المبنى'}</dt><dd class="num">${fmt(selling ? buildingSaleValue(p) : 0)}</dd>${income ? `<dt>اجمع الدخل أولًا قبل البيع أو الإزالة</dt><dd class="num">${fmt(income)}</dd>` : ''}</dl>
      <p class="note">سيختفي المبنى وتصبح القطعة نظيفة ومتاحة للبناء. ${p.status === 'building' ? 'سيُلغى الإنشاء الحالي نهائيًا. ' : ''}لا يمكن التراجع عن هذه العملية.</p>
      ${['recycling','equipment_store'].includes(p.buildingId) ? `<p class="note">لن تُحذف آلياتك. تحتاج المهام الجديدة إلى مخزن معدات ومصنع إعادة تدوير مكتملين، ولا يمكن تغيير مبنى تستخدمه مهمة جارية.</p>` : ''}
      ${blocked ? '<p role="alert">انتظر عودة جميع آليات هذا المصنع أولًا.</p>' : ''}
      <div class="row"><button class="btn ghost" data-a="close-dlg" data-k="cancel-disposal">إلغاء</button><button class="btn ${selling ? 'gold' : 'sumac'}" data-a="confirm-disposal" data-k="confirm-disposal" ${blocked ? 'disabled' : ''}>${selling ? 'تأكيد البيع' : 'تأكيد الإزالة'}</button></div>`];
  }
  if (ui.dialog === 'difficulty') { const d = cur(); if (!d) return ['', '']; return ['مستوى صعوبة الحي', difficultyHtml(d, dName(d.id), ui.diffPick)]; }
  if (ui.dialog === 'restart') { const d=cur(); if(!d)return['','']; return ['إعادة بدء الحي',difficultyHtml(d,dName(d.id),ui.diffPick,true)]; }
  if (ui.dialog === 'wheel') return ['دولاب الحظ', wheelHtml(st, now)];
  if (ui.dialog === 'coins') return ['متجر المال', coinStoreHtml(st)];
  if (ui.dialog === 'gems') return ['متجر الجواهر', gemStoreHtml(st)];
  if (ui.dialog === 'exchange') return ['تأكيد التحويل', exchangeHtml(st, ui.exchangePack)];
  if(ui.dialog==='accelerate') {
    const c=accelerating,d=st.districts.find(d=>d.id===c?.districtId),p=d?.plots.find(p=>p.id===c?.plotId);
    if(!c||!p||st.currentDistrict!==c.districtId||p.startedAt!==c.startedAt||p.status!=='building'||p.accelerated)
      return ['تسريع البناء','<p class="note">اكتمل البناء أو تغيرت حالته. افتح تفاصيل المبنى مجددًا.</p><button class="btn" data-a="close-dlg">إغلاق</button>'];
    return ['تأكيد تسريع البناء',`<p>خفض الوقت المتبقي لبناء ${esc(building(p.buildingId).name)} للنصف مقابل ${gemIcon} <bdi class="num">2</bdi> جواهر. يُستخدم مرة واحدة لكل بناء.</p><dl class="kv"><dt>المتبقي الآن</dt><dd class="num">${dur(p.endsAt-now)}</dd><dt>بعد التسريع</dt><dd class="num">${dur((p.endsAt-now)/2)}</dd></dl><button class="btn gold" data-a="speed-confirm" data-k="speed-confirm" ${st.gems<2?'disabled':''}>تأكيد خصم جوهرتين والتسريع</button>`];
  }
  if (ui.dialog === 'road') { const d = cur(); if (!d) return ['', '']; return ['الطريق الرئيسي · تطوير الشوارع', ui.road?roadHtml(st, d, ui.road, hasAsphalt(d), now):streetsHtml(d)]; }
  if(ui.dialog==='audio'){
    const p=gameAudio.prefs;
    const rows=([['master','الصوت العام'],['effects','الآليات والعمل والأزرار'],['ambience','أجواء المدينة والطبيعة']] as const)
      .map(([key,label])=>`<label class="audio-row" for="audio-${key}"><span>${label}<b class="num">${fmt(p[key]*100)}٪</b></span><input id="audio-${key}" data-pref="${key}" data-k="audio-${key}" type="range" min="0" max="100" step="1" value="${Math.round(p[key]*100)}"/></label>`).join('');
    return ['الصوتيات',`<p class="note" role="status">${esc(gameAudio.status)}</p>${rows}
      <p class="note audio-help">يعلو صوت المواقع القريبة عند التكبير، ويتلاشى عند إبعاد الكاميرا. يبدأ بعد أول لمسة ويتوقف عند مغادرة الصفحة.</p>
      <p class="note audio-music">النغمة المرفقة: 40% في التحميل والرئيسية، و15% داخل الحي، مع انتقال تدريجي. ${esc(gameAudio.theme.status)}</p>
      <div class="row"><button class="btn gold" data-a="audio-toggle" data-k="audio-toggle" aria-pressed="${p.enabled}">${p.enabled?'كتم جميع الأصوات':'تشغيل الصوت'}</button><button class="btn" data-a="audio-test">تجربة الصوت</button>${gameAudio.status.includes('تعذّر')||gameAudio.theme.status.includes('تعذّر')?'<button class="btn" data-a="audio-retry">إعادة المحاولة</button>':''}</div>`];
  }
  const d = cur();
  if (ui.dialog === 'fleet') {
    const b = busy(st);
    return ['الآليات', `${!hasRecycler(st) ? '<p class="note">شراء الآليات يتطلب مصنع إعادة تدوير مكتملًا.</p>' : ''}
      <h3>شراء</h3>${fleetPurchaseHtml(st,d,hasRecycler(st))}
      <h3>أسطولك (${fmt(st.units.length)})</h3>${st.units.length ? `<div class="list">${st.units.map(u => { const cost = Math.floor(u.purchasePrice / 2); return `<div class="item"><span class="st" style="background:${b.has(u.id) ? 'var(--ochre)' : 'var(--olive)'}"></span><div><h3>${EQUIPMENT[u.kind].name} · مستوى <span class="num">${fmt(u.level)}</span>/4</h3><p>${b.has(u.id) ? 'في مهمة' : 'متاحة'} · ${u.home?esc(dName(u.home.districtId)):'بانتظار مخزن'} · الترقية تسرّع السفر، ولا تختصر وقت العمل</p></div><button class="btn ghost sm" data-a="upg" data-id="${u.id}" data-k="u-${u.id}" ${b.has(u.id)||u.level >= 4 || st.coins < cost ? 'disabled' : ''}>${u.level >= 4 ? 'أقصى مستوى' : `ترقية <span class="num">${fmt(cost)}</span>`}</button></div>`; }).join('')}</div>` : '<p class="note">لا توجد آليات بعد.</p>'}
      ${paverSection(st, !!d && hasAsphalt(d), now)}
      <h3>المهام الجارية</h3>${(() => { const rw = st.districts.flatMap(x => (x.roadWorks ?? []).filter(w => w.returnEnd > now).map(w => ({ x, w }))); return rw.length ? `<p class="note">سفلتة جارية: ${rw.map(({ x, w }) => `${esc(dName(x.id))} · ${roadWorkPhase(w, now).label} · ${dur(roadWorkPhase(w, now).end - now)}`).join(' — ')}</p>` : ''; })()}${st.jobs.length ? `<div class="list">${st.jobs.map(j => { const { label, end } = jobDisplay(j, now); return `<div class="item building"><span class="st"></span><div><h3>${esc(dName(j.districtId))} · قطعة <span class="num">${fmt(j.plotId + 1)}</span></h3><p>${label} · متبقٍ <span class="num">${dur(end - now)}</span></p></div><span></span></div>`; }).join('')}</div>` : '<p class="note">لا توجد مهام الآن.</p>'}`];
  }
  if (ui.dialog === 'mats') {
    const i = st.inventory;
    return ['مخزن المواد', `<div class="mats"><div class="mat" style="--c:#e99c24"><span class="mat-title">${resourceIcon('concrete')}إسمنت وخرسانة</span><b class="num">${fmt(i.concrete)}</b></div><div class="mat" style="--c:#258ecc"><span class="mat-title">${resourceIcon('iron')}حديد</span><b class="num">${fmt(i.iron)}</b></div><div class="mat" style="--c:#68a62c"><span class="mat-title">${resourceIcon('wood')}خشب</span><b class="num">${fmt(i.wood)}</b></div><div class="mat" style="--c:#398bce"><span class="mat-title">${resourceIcon('other')}مواد أخرى</span><b class="num">${fmt(i.other)}</b></div></div>
      <p>القيمة الفعلية المخزنة</p><div class="big-num num">${fmt(i.value)}</div><p class="note">تُضاف المواد فقط عند عودة الآليات إلى المصنع. البيع يحوّل كامل المخزون بقيمته الدقيقة.</p>
      <button class="btn gold" data-a="sell" data-k="sell" ${i.value > 0 ? '' : 'disabled'}>بيع كل المواد مقابل <span class="num">${fmt(i.value)}</span></button>`];
  }
  if (ui.dialog === 'projects' && d) {
    const defs = projects(d.id === 'rashid');
    return ['مشاريع الحي', `<button class="btn gold" data-a="roads" data-k="main-road">تطوير الشوارع · تجهيز وسفلتة</button><p class="note">مدد البناء والمشاريع والرصف الأساسية تزيد حسب الصعوبة. لا تنتج مشاريع الخدمات دخلًا؛ الدخل من المباني المنتجة فقط، دفعة واحدة كل <bdi class="num income-clock">${incomeIntervalLabel()}</bdi>.</p><div class="list">${defs.map(def => { const ps = d.projects.find(x => x.id === def.id)!; const pre = def.prerequisite ? d.projects.find(x => x.id === def.prerequisite) : null; const locked = pre && pre.status !== 'complete';
      const repeat = def.id === 'farm' || def.id === 'industry'; let btn = '', info = '';
      if (def.id === 'flag') return flagProjectRow(d, def.name, ps.status, !!ps.gemRewarded, now);
      if (ps.status === 'idle') { info = locked ? `يتطلب: ${esc(defs.find(x => x.id === def.prerequisite)!.name)}` : `<span class="num">${fmt(def.cost)}</span> · ${dur(workDuration(d,def.duration*1000))}${def.income ? ` · عائد <span class="num">${fmt(projectIncome(d, def))}</span>` : ''}`; btn = `<button class="btn sm" data-a="proj" data-id="${def.id}" data-k="p-${def.id}" ${locked || st.coins < def.cost ? 'disabled' : ''}>بدء</button>`; }
      else if (ps.status === 'building') { info = `قيد التنفيذ · متبقٍ <span class="num">${dur(ps.endsAt - now)}</span>`; }
      else if (ps.status === 'ready') { info = `جاهز · عائد <span class="num">${fmt(projectIncome(d, def))}</span>`; btn = `<button class="btn gold sm" data-a="cproj" data-id="${def.id}" data-k="c-${def.id}">جمع</button>`; }
      else { if (def.period && ps.incomeAt) { const next = ps.incomeAt + buildingIncomePeriod(); const r = now >= next; info = `الدخل التالي <bdi class="num income-clock">${incomeClock(next - now)}</bdi>${r ? ' · الدخل جاهز للجمع' : ''}`; btn = `<button class="btn gold sm" data-a="cproj" data-id="${def.id}" data-k="c-${def.id}" ${r ? '' : 'disabled'}>جمع</button>`; } else if (repeat) { info = 'مكتمل · يمكن تكرار الدورة'; btn = `<button class="btn ghost sm" data-a="proj" data-id="${def.id}" data-k="p-${def.id}" ${st.coins < def.cost ? 'disabled' : ''}>دورة جديدة</button>`; } else info = 'مكتمل'; }
      return `<div class="item ${ps.status}"><span class="st"></span><div><h3>${esc(def.name)}</h3><p>${info}</p><small class="project-gems">${gemIcon} <span class="num">${PROJECT_GEMS}</span> جوهرة · ${ps.gemRewarded ? 'تمت مكافأة الإنجاز الأول' : 'مكافأة أول إنجاز فقط'}</small></div>${btn || '<span></span>'}</div>`; }).join('')}</div>`];
  }
  if (ui.dialog === 'progress' && d) {
    const rub = d.plots.filter(p => p.status === 'rubble').length, built = d.plots.filter(p => p.status === 'built').length;
    const done = d.projects.filter(p => p.status === 'complete').length;
    const roads = roadsFor(d.id).length, paved = d.pavedRoads?.length ?? 0;
    const jobs = st.jobs.filter(j => j.districtId === d.id).length + (d.roadWorks ?? []).filter(w => w.returnEnd > now).length;
    const complete = districtComplete(d), ok = complete && !jobs && !d.claimed; const def = DISTRICTS.find(x => x.id === d.id)!;
    const next = nextUnfinishedDistrict(st,d.id), last = !next;
    const pct = districtProgress(d), shown = complete ? pct : Math.min(99, pct);
    return ['استلام الحي', `<div class="big-num num">${fmt(shown)}٪</div><div class="meter"><i style="transform:scaleX(${shown / 100})"></i></div>
      <p class="note">الصعوبة: ${difficultyOf(d).name}</p>
      <div class="check ${!rub ? 'ok' : ''}"><i></i>إزالة الأنقاض: متبقٍ <span class="num">${fmt(rub)}</span></div>
      <div class="check ${built === d.plots.length ? 'ok' : ''}"><i></i>القطع المبنية بالكامل: <span class="num">${fmt(built)}/${fmt(d.plots.length)}</span></div>
      <div class="check ${paved >= roads ? 'ok' : ''}"><i></i>مقاطع الشوارع المسفلتة: <span class="num">${fmt(paved)}/${fmt(roads)}</span></div>
      <div class="check ${done === d.projects.length ? 'ok' : ''}"><i></i>المشاريع المكتملة: <span class="num">${fmt(done)}/${fmt(d.projects.length)}</span></div>
      <div class="check ${!jobs ? 'ok' : ''}"><i></i>لا مهام إزالة أو سفلتة جارية في الحي</div>
      <p>${d.replayRewardClaimed?'مكافأة مستلمة سابقًا، لا تُكرر عند إعادة اللعب:':d.completionRewarded ? 'أُضيفت مكافأة الإنجاز إلى رصيدك:' : 'مكافأة الإنجاز:'} <b class="num">${fmt(def.reward)}</b> عملة + ${gemIcon} <b class="num">10</b> جواهر</p>
      ${secondarySummaryHtml(d,false)}
      <p class="note">إكمال عدادات الإسكان والعمل والخدمات والغذاء والترفيه شرط لاستلام الحي، مع إنهاء الإعمار والمشاريع والطرق.</p>
      <button class="btn" data-a="restart-open" data-k="restart-open">إعادة بدء الحي واختيار الصعوبة</button>
      <p class="note">${last ? 'هذا الحي الختامي: يعرض الاستلام خاتمة الرحلة.' : `بعد الاستلام تنتقل مباشرة إلى حي ${esc(next!.name)}.`}</p>
      <button class="btn gold" data-a="claim" data-k="claim" ${ok ? '' : 'disabled'}>${d.claimed ? 'تم الاستلام' : last ? 'استلام الحي الختامي' : 'استلام الحي والانتقال للتالي'}</button>`];
  }
  if (ui.dialog === 'save') {
    return ['الحفظ', `<p>يُحفظ التقدم تلقائيًا <b>على هذا الجهاز وهذا المتصفح فقط</b>. لا توجد مزامنة سحابية.</p>${store.storageError ? `<p class="note" role="alert">${esc(store.storageError)}</p>` : ''}
      <div class="row"><button class="btn" data-a="export" data-k="exp">تنزيل نسخة الحفظ</button></div>
      <div class="row"><button class="btn" data-a="diagnostics" data-k="diagnostics">تشخيص الأداء الاختياري</button></div>
      <p class="note">إعادة الضبط تحذف كل التقدم من هذا الجهاز ولا يمكن التراجع عنها.</p><button class="btn sumac" data-a="reset" data-k="reset">إعادة ضبط اللعبة</button>`];
  }
  return ['', ''];
}
function renderDialog() {
  if(ads.busy){if(dlg.open)dlg.close();return;}
  if (!ui.dialog) { if (dlg.open) dlg.close(); return; }
  const [t, body] = dialogHtml(S(), gameNow()); if (!t) { dlg.close(); return; }
  const layout = dialogLayout(body, ui.dialogTab, ui.dialogPage);
  const html = `<div class="dlg-head"><h2 id="dlg-t">${t}</h2><button class="icon-btn" data-a="close-dlg" data-k="close-dlg" aria-label="إغلاق">${IC.close}</button></div>${layout.tabs}<div class="dlg-body" data-sk="dlg">${layout.body}</div>${layout.footer ? `<footer class="dlg-footer">${layout.footer}</footer>` : ''}`;
  if (regions.get('dlg') !== html) { const f = document.activeElement as HTMLElement | null; const k = f && dlg.contains(f) ? f.dataset.k : undefined; const pos = snap(dlg); patchContent(dlg, html); regions.set('dlg', html); restore(dlg, pos); if (k) (dlg.querySelector(`[data-k="${CSS.escape(k)}"]`) as HTMLElement | null)?.focus({ preventScroll: true }); }
  dlg.classList.toggle('wheel-modal', ui.dialog === 'wheel');
  mountWheel(dlg, S);
  if (!dlg.open) dlg.showModal();
}
function dismissDialog(){
  const choosing=ui.dialog==='difficulty';
  ui.dialog=null;ui.diffPick='';
  if(choosing){ui.plot=null;act({type:'map'});}
  dlg.close();render();
}
dlg.addEventListener('cancel', e => { e.preventDefault();dismissDialog(); });
/** Forced difficulty, wheel result announcement and one-time celebration. */
function expansionChecks() {
  const st = S(), d = cur(), now = gameNow();
  let projectGems=0;
  for(const district of st.districts)for(const p of district.projects) {
    const key=`${district.id}:${p.id}`;
    if(p.gemRewarded&&!announcedProjectRewards.has(key)) {
      announcedProjectRewards.add(key);projectGems+=PROJECT_GEMS;
    }
  }
  if(projectGems)toast(`مكافأة إنجاز المشاريع: +${fmt(projectGems)} جوهرة`);
  if (d && !d.claimed && !d.difficultyChosen) { if (ui.dialog !== 'difficulty') { ui.dialog = 'difficulty'; ui.dialogTab = 0; ui.dialogPage = 0; ui.diffPick = d.difficulty ?? ''; resetScroll('dlg'); } }
  else if (ui.dialog === 'difficulty') ui.dialog = null;
  const w = st.wheel;
  if (w?.startedAt && !wheelSpinning(st, now) && announcedSpin.has(-w.startedAt)) {
    announcedSpin.delete(-w.startedAt); announcedSpin.add(w.startedAt);
    const p = savedWheelPrize(w); toast(p.coins ? `ربحت ${fmt(p.coins)} عملة` : p.gems ? `ربحت ${fmt(p.gems)} جواهر` : p.iron ? `ربحت ${fmt(p.iron)} وحدة حديد` : p.wood ? `ربحت ${fmt(p.wood)} وحدة خشب` : p.concrete ? `ربحت ${fmt(p.concrete)} وحدة إسمنت` : 'حظًا أوفر في الدورة القادمة');
  }
  if (d && !d.claimed && !d.celebrated && !celebratedNow.has(d.id) && districtComplete(d)) {
    celebratedNow.add(d.id); celebrate(dName(d.id),DISTRICTS.find(def=>def.id===d.id)!.reward,10,d);
    try { store.dispatch({ type: 'celebrated' }); } catch { /* ack retried next session */ }
  }
}

// ---------- master render ----------
let scene: CityScene | null = null;
let celebrationDistrict: string | null = null;
// Consent update is asynchronous and never blocks the opening game screen.
// Native consent/ad initialization is deferred until the player requests an ad.
// Offline startup must never depend on a network SDK.
function render() {
  const st = S();
  if(celebrationDistrict!==st.currentDistrict){closeCelebration();celebrationDistrict=st.currentDistrict;}
  // Hiding the canvas DOM element does not stop Phaser rendering its display
  // list. Disable scene visibility while the world map owns the screen.
  scene?.sys.setVisible(!!st.currentDistrict);
  if(!st.currentDistrict)cityLoading=false;
  syncMusic();
  gameAudio.mode(st);
  soundControl.style.bottom=st.currentDistrict?'var(--sound-city-bottom,112px)':'18px';
  soundControl.hidden=ui.plot!==null||ui.dialog!==null;
  soundControl.dataset.muted=String(!gameAudio.prefs.enabled);
  soundControl.setAttribute('aria-expanded',String(ui.dialog==='audio'));
  expansionChecks();
  if (st.currentDistrict) { stage.classList.remove('hidden'); region('world', ''); worldLayoutCleanup?.(); worldLayoutCleanup = null; renderCity(); scene?.sync(); }
  else { cityStatus.hidden = true; stage.classList.add('hidden'); region('hud', ''); region('sheet', ''); ui.plot = null; renderWorld(); }
  hudLayout.sync();
  renderDialog();
  resetKeys.clear();
}

// ---------- events ----------
function closePlotSheet() {
  resetScroll('body', 'cat', 'detail');
  ui.plot = null;
  ui.pick = null;
  scene?.select(null);
}
document.addEventListener('click', e => {
  if(ads.busy)return;
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!t || (t as HTMLButtonElement).disabled) return;
  if(!['enter','map','place','clear','buy','upg','sell','proj','cproj','collectB','collect-all','claim','spin','exch-confirm','buy-paver','pave','diff-confirm'].includes(t.dataset.a??''))gameAudio.click();
  const id = t.dataset.id ?? ''; const st = S();
  switch (t.dataset.a) {
    case 'reward-ad': if(isAdPlacement(id))ads.request(id);return;
    case 'ad-privacy': void ads.privacy();return;
    case 'audio-toggle': gameAudio.setPreference('enabled',!gameAudio.prefs.enabled); break;
    case 'audio-test': void gameAudio.unlock().then(()=>gameAudio.click(true)); break;
    case 'audio-retry': gameAudio.retry(); break;
    case 'pick-d': ui.selDistrict = id; resetScroll('world'); break;
    case 'enter': ui.objectiveHidden = false; act({ type: 'enter', districtId: id }); break;
    case 'map': resetScroll('body', 'cat', 'detail', 'world'); ui.plot = null; scene?.select(null); act({ type: 'map' }); break;
    case 'close-sheet': closePlotSheet(); break;
    case 'cat': ui.cat = id as Category | 'all'; ui.catPage = 0; ui.pick = null; resetScroll('cat', 'detail', 'detail-top'); break;
    case 'flag-catalog': {
      ui.cat = 'services'; ui.catPage = 0; ui.orient = 0; resetScroll('cat', 'detail', 'detail-top');
      const dd = cur(), plot = ui.plot != null ? dd?.plots.find(x => x.id === ui.plot) : undefined;
      if (plot?.status === 'empty') ui.pick = 'palestine_flag'; else { ui.pick = null; toast('اختر أرضًا نظيفة لتظهر مباني الخدمات العامة وسارية علم فلسطين.'); }
      dlg?.close(); break;
    }
    case 'catalog-page': ui.catPage = Math.max(0, Number(id)); resetScroll('cat'); break;
    case 'dialog-tab': ui.dialogTab = Number(id); ui.dialogPage = 0; resetScroll('dlg'); break;
    case 'dialog-page': ui.dialogPage = Math.max(0, Number(id)); resetScroll('dlg'); break;
    case 'pickb': ui.pick = id; ui.orient = 0; resetScroll('detail', 'detail-top'); break;
    case 'back-catalog': ui.pick = null; resetScroll('detail', 'detail-top'); break;
    case 'rot': if (ui.pick) ui.orient = nextVisibleFace(ui.pick, ui.orient); break;
    case 'rotate-building': {
      const p = store.state.districts.find(d => d.id === store.state.currentDistrict)?.plots.find(p => p.id === ui.plot);
      if (p) act({ type: 'rotateBuilding', plotId: p.id, orientation: nextVisibleFace(p.buildingId, p.orientation) });
      break;
    }
    case 'dispose-building': {
      const p = st.districts.find(d => d.id === st.currentDistrict)?.plots.find(p => p.id === ui.plot);
      if (p && st.currentDistrict && (id === 'sellBuilding' || id === 'removeBuilding')) {
        disposal = { districtId: st.currentDistrict, plotId: p.id, buildingId: p.buildingId, startedAt: p.startedAt, mode: id };
        ui.dialog = 'building-disposal'; ui.dialogTab = 0; ui.dialogPage = 0; resetScroll('dlg');
      }
      break;
    }
    case 'confirm-disposal': {
      const choice = disposal;
      if (choice && choice.districtId === st.currentDistrict &&
          act({ type: choice.mode, plotId: choice.plotId, expected: { buildingId: choice.buildingId, startedAt: choice.startedAt } },
            choice.mode === 'sellBuilding' ? 'تم بيع المبنى وأصبحت القطعة متاحة للبناء' : 'تمت إزالة المبنى وأصبحت القطعة متاحة للبناء')) {
        disposal = null; ui.dialog = null; ui.pick = null;
      }
      break;
    }
    case 'place':
    case 'place-half': if (ui.plot != null && ui.pick && act({ type: 'place', plotId: ui.plot, buildingId: ui.pick, orientation: ui.orient, accelerate: t.dataset.a === 'place-half' }, `بدأ إنشاء ${building(ui.pick).name}${t.dataset.a === 'place-half' ? ' بنصف الوقت مقابل جوهرتين' : ''}`)) closePlotSheet(); break;
    case 'clear': if (ui.plot != null && act({ type: 'clear', plotId: ui.plot }, 'انطلقت الآليات من مخزن المعدات')) closePlotSheet(); break;
    case 'speed-ask': {
      const d=cur(),p=d?.plots.find(p=>p.id===ui.plot);
      if(d&&p&&p.status==='building'&&!p.accelerated) {
        accelerating={districtId:d.id,plotId:p.id,startedAt:p.startedAt};
        ui.dialog='accelerate';ui.dialogPage=0;ui.dialogTab=0;resetScroll('dlg');
      }
      break;
    }
    case 'speed-confirm': {
      const c=accelerating;
      if(c&&c.districtId===st.currentDistrict&&act({type:'accelerateBuilding',plotId:c.plotId,expectedStartedAt:c.startedAt},'تم تسريع الوقت المتبقي للنصف مقابل جوهرتين')) {
        accelerating=null;ui.dialog=null;
      }
      break;
    }
    case 'collectB': {
      if (ui.plot != null) {
        const previousCoins = S().coins;
        if (act({ type: 'collectBuilding', plotId: ui.plot })) toast(`تم جمع ${fmt(S().coins - previousCoins)} عملة من دخل المبنى`);
      }
      break;
    }
    case 'collect-all': {
      const district = st.districts.find(d => d.id === st.currentDistrict);
      if (!district || districtIncome(district, gameNow()).total <= 0) {
        gameAudio.click();
        toast('لا يوجد شيء لجمعه');
        break;
      }
      const previousCoins = S().coins;
      if (act({ type: 'collectAllIncome' })) toast(`تم جمع ${fmt(S().coins - previousCoins)} عملة من دخل الحي`);
      break;
    }
    case 'buy': act({ type: 'buy', kind: id as EquipmentKind }, `تم شراء ${EQUIPMENT[id as EquipmentKind].name}`); break;
    case 'upg': act({ type: 'upgrade', unitId: id }, 'تمت الترقية'); break;
    case 'sell': { const v = st.inventory.value; act({ type: 'sell' }, `تم البيع مقابل ${fmt(v)}`); break; }
    case 'proj': act({ type: 'project', projectId: id }, 'بدأ المشروع'); break;
    case 'cproj': act({ type: 'collectProject', projectId: id }, 'تم الجمع'); break;
    case 'claim': {
      const from = st.currentDistrict;
      if (act({ type: 'claim' })) {
        ui.dialog = null; ui.plot = null; scene?.select(null); resetScroll('body', 'cat', 'detail', 'dlg');
        const to = S().currentDistrict;
        toast(!to ? 'اكتمل إعمار أحياء غزة من الزيتون حتى الكرامة. شكرًا لصبرك.' : to !== from ? `تم الاستلام · مرحبًا في ${dName(to)}` : 'تم استلام الحي');
      }
      break;
    }
    case 'diff-pick': ui.diffPick = id; break;
    case 'restart-open': if(cur()){ui.restartRun=cur()!.restartCount??0;ui.diffPick='';ui.dialog='restart';} break;
    case 'restart-confirm': if(cur() && ui.diffPick && act({type:'restartDistrict',districtId:cur()!.id,expectedRun:ui.restartRun,difficulty:ui.diffPick as 'easy'|'medium'|'hard'},'بدأ الحي من جديد')){ui.dialog=null;ui.diffPick='';ui.plot=null;ui.pick=null;ui.road=null;} break;
    case 'diff-confirm': if (ui.diffPick && act({ type: 'difficulty', difficulty: ui.diffPick as 'easy' | 'medium' | 'hard' }, 'تم حفظ مستوى الصعوبة لهذا الحي')) { ui.dialog = null; ui.diffPick = ''; } break;
    case 'spin': { if (act({ type: 'spin' }) && S().wheel?.startedAt) announcedSpin.add(-S().wheel!.startedAt); break; }
    case 'exch-ask': ui.exchangePack = Number(id); ui.exchangeReq = uuid(); ui.dialog = 'exchange'; ui.dialogTab = 0; ui.dialogPage = 0; resetScroll('dlg'); break;
    case 'exch-confirm': {
      const p = COIN_PACKS[ui.exchangePack];
      if (p && ui.exchangeReq && act({ type: 'exchange', pack: ui.exchangePack, requestId: ui.exchangeReq }, `تم تحويل ${fmt(p.gems)} جواهر إلى ${fmt(p.coins)} عملة`)) { ui.exchangeReq = ''; ui.dialog = 'coins'; }
      break;
    }
    case 'buy-paver': act({ type: 'buyPaver' }, 'تم شراء آلية سفلتة'); break;
    case 'roads': ui.road=null;ui.dialog='road';ui.dialogPage=0;resetScroll('dlg');break;
    case 'road-pick': ui.road=id;ui.dialog='road';ui.dialogPage=0;resetScroll('dlg');break;
    case 'pave': if (act({ type: 'pave', roadId: id }, 'انطلقت الجرافة لتجهيز الشارع قبل السفلتة')) { ui.dialog = null; ui.road = null; } break;
    case 'noop': break;
    case 'dlg': resetScroll('dlg'); ui.dialogTab = 0; ui.dialogPage = 0; ui.dialog = id as typeof ui.dialog; break;
    case 'close-dlg': dismissDialog(); return;
    case 'hide-obj': ui.objectiveHidden = true; break;
    case 'toggle-needs': needsCollapsed=!needsCollapsed; break;
    case 'zin': scene?.zoomBy(1.2); scene?.saveCam(); break;
    case 'zout': scene?.zoomBy(1 / 1.2); scene?.saveCam(); break;
    case 'diagnostics': ui.dialog = null; dlg.close(); openDiagnostics(); return;
    case 'export': download(store.exportSave(), `newgaza2d-save-${new Date().toISOString().slice(0, 10)}.json`); break;
    case 'language': void chooseLanguage().then(()=>location.reload()); return;
    case 'reset': if (confirm(translate('حذف كل التقدم من هذا الجهاز نهائيًا؟')) && confirm(translate('تأكيد أخير: إعادة الضبط لا يمكن التراجع عنها.')) && store.reset()) location.reload(); return;
    case 'retry-city': scene?.retryWorld(); break;
  }
  render();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open && ui.plot != null) { ui.plot = null; scene?.select(null); render(); } });
document.addEventListener('input',e=>{
  const input=e.target as HTMLInputElement;
  if(['master','effects','ambience'].includes(input.dataset.pref??'')){
    gameAudio.setPreference(input.dataset.pref as 'master'|'effects'|'ambience',Number(input.value)/100);
    renderDialog();
  }
});

// ---------- Phaser ----------
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: stage, backgroundColor: '#d9c39a',
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / DENSITY, width: Math.round(window.innerWidth * DENSITY), height: Math.round(window.innerHeight * DENSITY) },
  loader: { maxParallelDownloads: DEVICE_RENDER_PROFILE.parallelDownloads, timeout: 20000, maxRetries: 2 },
  scene: [BootScene, CityScene], fps: { target: 30 }, render: { antialias: true }, input: { activePointers: 3 },
});
connectDiagnostics(() => {
  const renderer = game.renderer;
  const gl = renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer ? renderer.gl : null;
  const extension = gl?.getExtension('WEBGL_debug_renderer_info');
  const textures = game.textures.getTextureKeys().map(key => game.textures.get(key));
  const sources = textures.flatMap(texture => texture.source);
  const d = cur();
  return {
    build: '1.9-offline-diagnostics', runtime: Capacitor.getPlatform(),
    renderer: gl ? 'WebGL' : 'Canvas', gpu: gl ? String(gl.getParameter(extension?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)) : null,
    maxTextureSize: gl?.getParameter(gl.MAX_TEXTURE_SIZE) ?? null, contextLost: gl?.isContextLost() ?? null,
    renderProfile: DEVICE_RENDER_PROFILE, framebuffer: [game.canvas.width, game.canvas.height],
    cameraZoom: scene?.cameras.main.zoom ?? null, textureCount: textures.length,
    rgbaTextureEstimateBytes: sources.reduce((n, source) => n + source.width * source.height * 4, 0),
    largestTextureEdge: Math.max(0, ...sources.map(source => Math.max(source.width, source.height))),
    farmTextures: textures.filter(texture => texture.key.startsWith('farmyard:')).length,
    district: d?.id ?? null, built: d?.plots.filter(p => p.status === 'built').length ?? 0,
    plots: d?.plots.length ?? 0, progress: d ? districtProgress(d) : null,
    construction: d?.plots.filter(p => p.status === 'building').length ?? 0,
    pavedRoads: d?.pavedRoads?.length ?? 0, projects: d?.projects.filter(p => p.status === 'complete').length ?? 0,
    progressFingerprint: d ? progressFingerprint(d) : null, coins: S().coins, gems: S().gems,
    builtTypes: d ? Object.fromEntries([...new Set(d.plots.filter(p => p.status === 'built').map(p => p.buildingId))]
      .map(id => [id, d.plots.filter(p => p.status === 'built' && p.buildingId === id).length])) : {},
    loading: cityLoading, bootLoading, storageError: Boolean(store.storageError),
  };
}, frame => {
  game.events.on('poststep', frame);
  return () => { game.events.off('poststep', frame); };
});
// Development-only inspection for the isolated art regression browser.
if (import.meta.env.DEV) {
  Object.defineProperty(window, '__newgazaArtScene', {
    configurable: true, get: () => game.scene.getScene('city'),
  });
  Object.defineProperty(window, '__newgazaRenderProfile', {
    configurable: true, value: DEVICE_RENDER_PROFILE,
  });
}
game.registry.set('hooks', {
  getState: () => store.state,
  onWorldState: showCityStatus,
  onSelect: (id: number | null) => { if (id === null && ui.plot !== null) return; resetScroll('body', 'cat', 'detail'); ui.catPage = 0; ui.plot = id; ui.pick = null; if (id != null) scene?.focusPlot(id); render(); },
  onRoadSelect: (roadId: string) => { if (ui.dialog === 'difficulty') return; if (ui.plot !== null) closePlotSheet(); ui.road = roadId; ui.dialog = 'road'; ui.dialogTab = 0; ui.dialogPage = 0; resetScroll('dlg'); render(); },
  onCamera: (c: { x: number; y: number; zoom: number }) => { try { store.dispatch({ type: 'camera', camera: c }); } catch { /* camera save is best-effort */ } },
});
game.events.once('booted', () => {
  bootLoading = false;
  if(store.migrationNotice){toast(store.migrationNotice);store.migrationNotice=null;}
  else if(clockNotice)toast(clockNotice);
  scene = game.scene.getScene('city') as CityScene;
  finishBootScreen();
  render();
});
store.subscribe(() => render());
// DOM text swaps automatically; already-rasterized canvas labels need a refresh
// if the locally hosted font arrives after the scene has started.
void document.fonts.load('900 16px "Cairo Black Numbers", "Cairo Black"', 'نيو غزة إعادة إعمار الأحياء 0123456789 %,/()').then(() => {
  for (const current of game.scene.scenes) {
    if (!current.sys.isActive()) continue;
    for (const child of current.children.list) {
      if (child instanceof Phaser.GameObjects.Text) child.updateText();
    }
  }
}).catch(() => toast('تعذّر تحميل خط Cairo Black؛ تحقق من الاتصال وأعد فتح اللعبة.', true));
let viewportFrame = 0, previousPageSize = pageSize(), previousDialogPageSize = dialogPageSize();
const refreshViewport = () => {
  cancelAnimationFrame(viewportFrame);
  viewportFrame = requestAnimationFrame(() => {
    game.scale.resize(Math.round(window.innerWidth * DENSITY), Math.round(window.innerHeight * DENSITY));
    game.canvas.style.width=`${window.innerWidth}px`;
    game.canvas.style.height=`${window.innerHeight}px`;
    const size = pageSize();
    if (size !== previousPageSize) {
      // Keep the same catalog/list position when the number of visible rows
      // changes. Never dismiss a dialog or clear a selected building.
      ui.catPage = Math.floor(ui.catPage * previousPageSize / size);
      previousPageSize = size;
    }
    const dialogSize = dialogPageSize();
    if (dialogSize !== previousDialogPageSize) {
      ui.dialogPage = Math.floor(ui.dialogPage * previousDialogPageSize / dialogSize);
      previousDialogPageSize = dialogSize;
    }
    render();
  });
};
window.addEventListener('resize', refreshViewport);
window.visualViewport?.addEventListener('resize', refreshViewport);
// tick already notifies the UI. Do not rebuild it twice every half second.
setInterval(() => { if(!document.hidden)store.tick(); }, 500);
document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); else store.tick(); });
window.addEventListener('pagehide', () => { store.flush(); });
window.addEventListener('game-clock-sync', () => { store.tick(); });
render();
