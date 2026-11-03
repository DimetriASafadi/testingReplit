// Visual fixture for the Gaza City selection map. In-memory newGame only: never reads or writes saves.
// Usage: load as a Vite module entry on a page with <div id="app"></div>; params: ?selected=<districtId>&claimed=<n>
import '../../src/style.css';
import '../../src/blue-theme.css';
import '../../src/world-map.css';
import '../../src/typography.css';
import { DISTRICTS } from '../../src/catalog';
import { newGame } from '../../src/engine';
import { cityView, worldMapHtml, attachLabelLayout } from '../../src/world-map-layout';

const q = new URLSearchParams(location.search);
const st = newGame(0);
const claimed = Number(q.get('claimed') ?? 0);
st.districts.forEach(d => { const i = DISTRICTS.findIndex(x => x.id === d.id); if (i >= 0 && i < claimed) { d.claimed = true; d.unlocked = true; } if (i === claimed) d.unlocked = true; });
let sel = DISTRICTS.some(d => d.id === q.get('selected')) ? q.get('selected')! : DISTRICTS[0].id;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const view = cityView(DISTRICTS.map(d => d.id));
const app = document.getElementById('app')!;
function render() {
  const pins = DISTRICTS.map((d, i) => { const ds = st.districts.find(x => x.id === d.id); const s = ds?.claimed ? 'claimed' as const : ds?.unlocked ? 'open' as const : 'locked' as const;
    return { id: d.id, name: d.name, n: String(i + 1), state: s, sel: sel === d.id, label: `${i + 1}. ${d.name}` }; });
  const def = DISTRICTS.find(d => d.id === sel)!;
  app.innerHTML = `<div id="world"><section class="world" aria-label="خريطة أحياء مدينة غزة"><div class="world-map">
    <header class="cm-head"><h1>مدينة غزة</h1><p>أحياء مدينة غزة · اختر حيًا.</p></header>
    <div class="cm-stage">${worldMapHtml('/', view, pins, esc)}</div></div>
    <aside class="world-side"><div class="district-card"><small>المرحلة ${DISTRICTS.indexOf(def) + 1} من ${DISTRICTS.length}</small><h2>${esc(def.name)}</h2><button class="btn gold" style="width:100%" data-a="enter">دخول الحي (عرض فقط)</button></div>
    <h3>مسار الإعمار</h3><ol class="ladder">${pins.map(p => `<li class="${p.state}"><button data-a="pick-d" data-id="${p.id}"><span>${p.n}. ${esc(p.name)}</span></button></li>`).join('')}</ol></aside></section></div>`;
}
app.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a="pick-d"]'); if (b) { sel = b.dataset.id!; render(); } });
render();
attachLabelLayout(app);

/** DOM check after layout + fonts: actual marker hit rects (44px buttons, incl. selected ring) never overlap,
 * labels never cover a marker. Logs `[city-map] PASS …` or `[city-map] FAIL …`; result also on window.__cityMapResult. */
function checkDom() {
  const pins = Array.from(app.querySelectorAll<HTMLElement>('.cm-pin'));
  const rects = pins.map(p => { const r = p.getBoundingClientRect(); const dot = p.querySelector('.cm-dot')!.getBoundingClientRect();
    return { id: p.dataset.id!, r, ring: { l: dot.left - 5, t: dot.top - 5, rr: dot.right + 5, b: dot.bottom + 5 } }; });
  const ov = (a: { left: number; top: number; right: number; bottom: number }, b: typeof a) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const errs: string[] = [];
  for (let i = 0; i < rects.length; i++) {
    // Fractional CSS translations can report 43.99999999999997 for a 44px box.
    if (rects[i].r.width < 44 - .001 || rects[i].r.height < 44 - .001) errs.push(`${rects[i].id} hit<44`);
    for (let j = i + 1; j < rects.length; j++) if (ov(rects[i].r, rects[j].r)) errs.push(`${rects[i].id}/${rects[j].id} hit overlap`);
    for (let j = 0; j < rects.length; j++) if (j !== i) { const g = rects[i].ring; if (ov({ left: g.l, top: g.t, right: g.rr, bottom: g.b }, rects[j].r)) errs.push(`${rects[i].id} ring into ${rects[j].id}`); }
  }
  const legend = app.querySelector('.cm-frame')!.classList.contains('legend');
  if (!legend) app.querySelectorAll<HTMLElement>('.cm-label').forEach(l => { const lr = l.getBoundingClientRect(); rects.forEach(m => { if (ov(lr, m.r)) errs.push(`label ${l.dataset.for} covers ${m.id}`); }); });
  const result = { viewport: `${innerWidth}x${innerHeight}`, selected: sel, legend, errors: errs };
  (window as unknown as { __cityMapResult: unknown }).__cityMapResult = result;
  console.log(`[city-map] ${errs.length ? 'FAIL' : 'PASS'} ${JSON.stringify(result)}`);
}
document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(checkDom)));
app.addEventListener('click', () => requestAnimationFrame(() => requestAnimationFrame(checkDom)));
