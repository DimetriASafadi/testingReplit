import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { cityLayout } from '../src/city-layout';
import { DISTRICTS } from '../src/catalog';
import { BESPOKE_PROJECTS, BUILD_PLAN, PROJECT_SITE_ART, PROJECT_STAGES, flagPhase, flagRig, isBespokeProject, projectSiteLayout, projectSiteTexKey, projectStageFor, siteScale, slotsOverlap, zoneReveal } from '../src/project-site-layout';
import { pavedAccessSegments } from '../src/project-site-layout';
test('project roads pave only started drives and the needed shared backbone; park stays independent',()=>{
  const l=siteLayout(cityLayout('zeitoun').extent,cityLayout('zeitoun').roadX,cityLayout('zeitoun').roadY);
  assert.deepEqual(pavedAccessSegments(l,'iiiiii'),[]);
  const water=pavedAccessSegments(l,'biiiii');
  assert.deepEqual(water.filter(s=>s.kind==='drive').map(s=>s.to),['water']);
  assert.ok(water.some(s=>s.kind==='link'));assert.ok(!water.some(s=>s.kind==='branch'));
  assert.deepEqual(pavedAccessSegments(l,'diiiii'),water,'same pavement at construction and completion');
  const backbone=water.find(s=>s.kind==='spine');
  if(backbone){
    const x=l.slots.find(s=>s.id==='water')!.lx;
    assert.equal(backbone.a[0],Math.min(l.linkX,x));assert.equal(backbone.b[0],Math.max(l.linkX,x));
  }
  const park=pavedAccessSegments(l,'iiibii');
  assert.equal(park.length,1);assert.equal(park[0].kind,'branch');
  const all=pavedAccessSegments(l,'bddbdd');
  assert.equal(all.filter(s=>s.kind==='drive').length,5);
  assert.equal(all.filter(s=>s.kind==='link').length,1);
  assert.deepEqual(pavedAccessSegments(l,JSON.parse(JSON.stringify('bddbdd'))),all);
});

test('project sites sit off-grid, on the dry south margin, never overlapping', () => {
  for (const d of [...DISTRICTS, 'rashid']) { const id = typeof d === 'string' ? d : d.id;
    const max = cityLayout(id).extent, slots = projectSiteLayout(max, cityLayout(id).roadX, cityLayout(id).roadY);
    for (const s of slots) {
      assert.ok(s.lx - s.size / 2 > 0, id + ' ' + s.id + ' clear of the coast (negative lx)');
      if (s.id === 'park') assert.ok(s.lx - s.size / 2 > max + .5, id + ' park east of buildable grid');
      else assert.ok(s.ly - s.size / 2 > max + .5, id + ' ' + s.id + ' outside buildable grid');
      assert.ok(s.ly + s.size / 2 < max + 16 && s.lx + s.size / 2 < max + 16, id + ' ' + s.id + ' inside painted ground frame');
    }
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) assert.ok(!slotsOverlap(slots[i], slots[j]), id + ' ' + slots[i].id + '/' + slots[j].id);
    const park = slots.find(s => s.id === 'park')!;
    assert.ok(park.size > Math.max(...slots.filter(s => s.id !== 'park').map(s => s.size)) + 1.5, 'park is substantially bigger');
  }
});

test('flag stays away from project sites', () => {
  const max = 16, flag = [max + 1.2, -1.4];
  for (const s of projectSiteLayout(max)) assert.ok(Math.hypot(s.lx - flag[0], s.ly - flag[1]) > 4);
});

test('build stages and texture keys', () => {
  assert.equal(projectStageFor(0), 0); assert.equal(projectStageFor(.999), PROJECT_STAGES - 1); assert.equal(projectStageFor(1), PROJECT_STAGES - 1);
  for (const id of BESPOKE_PROJECTS) {
    assert.equal(projectSiteTexKey(id, 'idle', 0), '');
    assert.equal(projectSiteTexKey(id, 'done', 0), PROJECT_SITE_ART[id].done.key);
    const keys = new Set([0, 1, 2, 3].map(q => projectSiteTexKey(id, 'building', q))); assert.equal(keys.size, 4);
    // progressive: total reveal strictly grows, stage 0 shows only works, last stage not fully finished
    const sum = (q: number) => BUILD_PLAN[id].reduce((a, z) => a + zoneReveal(z, q), 0);
    assert.equal(sum(0), 0);
    for (let q = 1; q < PROJECT_STAGES; q++) assert.ok(sum(q) > sum(q - 1), id + ' stage ' + q);
  }
  assert.ok(isBespokeProject('housing') && isBespokeProject('park') && !isBespokeProject('recreation_park') && !isBespokeProject('flag'));
});

test('art metadata is ground-aligned and files exist', () => {
  for (const id of BESPOKE_PROJECTS) for (const a of [PROJECT_SITE_ART[id].build, PROJECT_SITE_ART[id].done]) {
    assert.ok(existsSync('public/art/expansion/' + a.file), a.file);
    assert.ok(readFileSync('public/art/expansion/' + a.file).length < 80000, a.file + ' budget');
    assert.ok(a.ox > .45 && a.ox < .55 && a.oy > .3 && a.oy < .85 && a.hw > .45 && a.hw <= .5, a.file);
    // finished and works art map to identical on-screen diamond widths
    assert.ok(Math.abs(siteScale(a, 2.4) * a.hw * a.w - 2.4 * 64) < 1e-6);
  }
});

test('flag build phases: foundation, pole, hoist, done', () => {
  assert.equal(flagPhase(0), 'idle'); assert.equal(flagPhase(.2), 'foundation'); assert.equal(flagPhase(.5), 'pole'); assert.equal(flagPhase(.8), 'hoist'); assert.equal(flagPhase(1), 'done');
  assert.equal(flagRig(.2).pole, 0); assert.ok(flagRig(.6).pole > 0 && flagRig(.6).pole < 1); assert.equal(flagRig(.6).cloth, 0);
  assert.equal(flagRig(.8).pole, 1); assert.ok(flagRig(.9).cloth > 0 && flagRig(.9).cloth < 1); assert.equal(flagRig(1).cloth, 1);
});

import { CIVIC_CORE, SITE_SIZE, siteLayout, segHitsSlot, siteLabelAt, flagAccess, accessBakeBounds, parkBakeBounds, tentSpot as tentSpotY, PARK_FX } from '../src/project-site-layout';
// the SAME pure tent rule district-life/road-animation use (park-aware via the district's roadY)
let curRoadY: readonly number[] = [];
const tentSpot = (i: number, max: number, count: number, coastal: boolean) => tentSpotY(i, max, count, coastal, curRoadY);
const ART_SRC = readFileSync('src/expansion-art.ts', 'utf8');
const ids = () => [...DISTRICTS.map(d => d.id), 'rashid'];

test('access network: link starts at an exact city avenue end, spine + drives form one connected graph', () => {
  for (const id of ids()) { const L = cityLayout(id), l = siteLayout(L.extent, L.roadX, L.roadY); curRoadY = L.roadY;
    assert.ok(L.roadX.includes(l.roadEnd[0]) && l.roadEnd[1] === Math.max(...L.roadY), id + ' link meets the real avenue centre');
    const link = l.segs.find(s => s.kind === 'link')!, spine = l.segs.find(s => s.kind === 'spine')!;
    assert.deepEqual(link.a, l.roadEnd); assert.equal(link.b[1], spine.a[1]); assert.ok(link.b[0] >= spine.a[0] && link.b[0] <= spine.b[0]);
    for (const s of l.slots.filter(s => s.id !== 'park')) { const d = l.segs.find(g => g.kind === 'drive' && g.to === s.id)!;
      assert.ok(d, id + ' drive ' + s.id); assert.equal(d.a[1], l.spineLy); assert.ok(d.a[0] >= spine.a[0] && d.a[0] <= spine.b[0]);
      // driveway ends exactly on its own campus front edge (gate) and enters no other campus
      assert.ok(Math.abs(Math.abs(d.b[1] - s.ly) - s.size / 2) < 1e-9);
      for (const o of l.slots) if (o.id !== s.id) assert.ok(!segHitsSlot(d, o, .1), id + ' ' + s.id + ' drive crosses ' + o.id); }
    for (const g of l.segs.filter(g => g.kind !== 'drive')) for (const o of l.slots.filter(o => o.id !== g.to)) assert.ok(!segHitsSlot(g, o, .05), id + ' ' + g.kind + ' crosses ' + o.id);
    for (const g of l.segs) { assert.ok(Math.min(g.a[0], g.b[0]) - g.half > 0, id + ' off the coast');
      if (g.kind === 'branch') assert.ok(Math.min(g.a[0], g.b[0]) >= Math.max(...L.roadX) - 1e-9, id + ' park branch meets the perimeter');
      else assert.ok(Math.max(g.a[1], g.b[1]) >= L.extent + .4 - 1e-9, id + ' never inside the grid'); }
    for (const coastal of [false, true]) for (let i = 0; i < 28; i++) { const [tx, ty] = tentSpot(i, L.extent, 28, coastal);
      for (const g of l.segs) assert.ok(!segHitsSlot(g, { id: 't', lx: tx, ly: ty, size: 1 }), id + ' tent ' + i); }
  }
});

test('campus footprints never overlap, flag/labels clear, civic campuses substantial', () => {
  for (const id of ids()) { const L = cityLayout(id), l = siteLayout(L.extent, L.roadX, L.roadY), max = L.extent; curRoadY = L.roadY;
    for (let i = 0; i < l.slots.length; i++) for (let j = i + 1; j < l.slots.length; j++) assert.ok(!slotsOverlap(l.slots[i], l.slots[j], .8), id);
    for (const s of l.slots) { assert.ok(Math.hypot(s.lx - max - 1.2, s.ly + 1.4) > 4);
      const [x, y] = siteLabelAt(l, s.id); for (const o of l.slots) assert.ok(!(Math.abs(x - o.lx) < o.size / 2 && Math.abs(y - o.ly) < o.size / 2), id + ' label ' + s.id + ' on ' + o.id); }
  }
  for (const c of ['services', 'commerce']) { assert.ok(SITE_SIZE[c] ** 2 >= 2 * 2 * 3, c + ' land >= 3 residential parcels'); assert.ok(CIVIC_CORE[c] >= 2.1 && CIVIC_CORE[c] < SITE_SIZE[c] - 1, c + ' core leaves a furnished yard');
    const file = new RegExp(c + ": \\{ key: '[^']+', file: '([^']+)'").exec(ART_SRC)?.[1]; assert.ok(file, c + ' has its own art');
    assert.ok(existsSync('public/art/expansion/' + file) && readFileSync('public/art/expansion/' + file).length < 40000, file + ' budget'); }
  // same physical scale: core width proportional to its lots, never stretched to the campus size
  assert.match(ART_SRC, /projectArtScale = \(frameWidth: number, coreLots = 2\) => \(2 \* coreLots \* U \* \.92\)/);
});

test('campus layout is render-only: catalog costs/durations/needs never read layout data', () => {
  const cat = readFileSync('src/catalog.ts', 'utf8'), lay = readFileSync('src/project-site-layout.ts', 'utf8');
  assert.ok(!/project-site-layout|project-sites|SITE_SIZE|CIVIC_CORE/.test(cat));
  assert.ok(!/\b(cost|price|duration|reward|needs?)\s*:/.test(lay));
});

test('flag: own pad + short driveway to its nearest real avenue end, clear of sea/tents/campuses', () => {
  for (const id of ids()) { const L = cityLayout(id), max = L.extent, fa = flagAccess(max, L.roadY), l = siteLayout(max, L.roadX, L.roadY); curRoadY = L.roadY;
    assert.ok(L.roadY.includes(fa.roadEnd[1]) && fa.roadEnd[0] === max + .4, id + ' starts at a real roadY end');
    assert.ok(L.roadY.every(y => Math.abs(y - fa.flag[1]) >= Math.abs(fa.roadEnd[1] - fa.flag[1])), id + ' nearest avenue');
    assert.deepEqual(fa.segs[0].a, fa.roadEnd);
    const last = fa.segs.at(-1)!; const gate = Math.max(Math.abs(last.b[0] - fa.pad.lx), Math.abs(last.b[1] - fa.pad.ly));
    assert.ok(Math.abs(gate - fa.pad.size / 2) < 1e-9 || segHitsSlot(last, fa.pad), id + ' reaches the pad edge');
    for (let i = 1; i < fa.segs.length; i++) assert.deepEqual(fa.segs[i].a, fa.segs[i - 1].b);
    const len = fa.segs.reduce((a, g) => a + Math.abs(g.a[0] - g.b[0]) + Math.abs(g.a[1] - g.b[1]), 0); assert.ok(len < 3, id + ' short');
    for (const g of fa.segs) { assert.ok(Math.min(g.a[0], g.b[0]) > 0);
      for (const s of l.slots) assert.ok(!segHitsSlot(g, s, .5));
      for (const c of [false, true]) for (let i = 0; i < 28; i++) { const [tx, ty] = tentSpot(i, max, 28, c); assert.ok(!segHitsSlot(g, { id: 't', lx: tx, ly: ty, size: 1 }), id + ' tent'); } }
    for (const c of [false, true]) for (let i = 0; i < 28; i++) { const [tx, ty] = tentSpot(i, max, 28, c); assert.ok(!segHitsSlot(fa.segs[0], { id: 't', lx: tx, ly: ty, size: 1.6 }) && Math.hypot(tx - fa.flag[0], ty - fa.flag[1]) > 1.2); }
  }
});

test('campus ground bake is bounded (half-res, <=2048 per side, never city-sized)', () => {
  for (const id of ids()) { const L = cityLayout(id), b = accessBakeBounds(siteLayout(L.extent, L.roadX, L.roadY));
    assert.ok(b.W <= 2048 && b.H <= 2048, id + ' ' + b.W + 'x' + b.H);
    assert.ok(b.bytes <= 6 * 1024 * 1024, id + ' bytes ' + b.bytes);
    const city = (L.extent + 30) * 2 * 64 * (L.extent + 32) * 64; assert.ok(b.W * b.H * 4 < city / 4); }
});

test('civic construction stages share the final art anchor and size (services + commerce)', () => {
  const city = readFileSync('src/scenes/CityScene.ts', 'utf8'), con = readFileSync('src/construction-art.ts', 'utf8');
  // stage canvases are cut from the project's OWN final art, at its native frame size
  assert.match(city, /constructionCanvas\(img, \{ w: img.width, h: img.height, ay: own.oy \}/);
  assert.match(con, /const cv = mk\(meta.w, meta.h\)/);
  // same origin + core scale for finished and staged frames
  assert.match(city, /const art = own \?\? ownStaged; if \(art\) v.img.setOrigin\(art.ox, art.oy\).setScale\(projectArtScale\(v.img.frame.width, core \?\? 2\)\)/);
  for (const c of ['services', 'commerce']) assert.match(ART_SRC, new RegExp(c + ": \\{ key: 'exp:project:"));
  assert.match(ART_SRC, /services: \{[^}]*oy: \.685/);
});

const iso = (lx: number, ly: number) => ({ x: (lx - ly) * 64, y: (lx + ly) * 32 });
test('park: east outskirt, screen right of the city and every other project; slots/size unchanged', () => {
  for (const id of ids()) { const L = cityLayout(id), max = L.extent, l = siteLayout(max, L.roadX, L.roadY), p = l.slots.find(s => s.id === 'park')!;
    assert.equal(p.size, 5.6);
    const old = siteLayout(max, L.roadX); // other campuses never depend on roadY
    for (const s of l.slots.filter(s => s.id !== 'park')) assert.deepEqual(s, old.slots.find(o => o.id === s.id), id + ' ' + s.id + ' unchanged');
    const px = iso(p.lx, p.ly).x, cityX = [iso(0, 0), iso(max, 0), iso(0, max), iso(max, max)].map(q => q.x), center = iso(max / 2, max / 2).x;
    assert.ok(px > center + max * 64 * .5, id + ' park clearly right of town centre');
    assert.ok(iso(p.lx - p.size / 2, p.ly + p.size / 2).x > center, id + ' whole park right of centre');
    assert.ok(px < Math.max(...cityX) + 16 * 64, id + ' near the city edge');
    for (const s of l.slots.filter(s => s.id !== 'park')) assert.ok(px > iso(s.lx, s.ly).x + 64 * 6, id + ' right of ' + s.id);
  }
});
test('park branch: exact nearest roadY end -> exact west gate, straight, connected, no crossings', () => {
  for (const id of ids()) { const L = cityLayout(id), max = L.extent, l = siteLayout(max, L.roadX, L.roadY), p = l.slots.find(s => s.id === 'park')!; curRoadY = L.roadY;
    const br = l.segs.filter(g => g.kind === 'branch'); assert.equal(br.length, 1); const b = br[0];
    assert.ok(L.roadY.includes(l.parkRoadEnd[1]) && l.parkRoadEnd[0] === Math.max(...L.roadX), id + ' real roadY end');
    const inner = L.roadY.filter(y => y > 3 && y < max - 3);
    assert.ok(inner.every(y => Math.abs(y - max / 2) >= Math.abs(l.parkRoadEnd[1] - max / 2)), id + ' nearest mid avenue');
    assert.deepEqual(b.a, l.parkRoadEnd); assert.deepEqual(b.b, l.parkGate);
    assert.equal(b.a[1], b.b[1], 'axis aligned');
    assert.ok(Math.abs(l.parkGate[0] - (p.lx - p.size / 2)) < 1e-9 && Math.abs(l.parkGate[1] - p.ly) < p.size / 2 - .5, id + ' exact west gate');
    assert.ok(Math.abs((b.b[0]-b.a[0])-(max+.4+1.2-Math.max(...L.roadX)))<1e-9, id + ' direct connection without moving park');
    for (const o of l.slots) if (o.id !== 'park') { assert.ok(!segHitsSlot(b, o, .5), id + ' crosses ' + o.id); assert.ok(!segHitsSlot({ ...b, a: [p.lx, p.ly], b: [p.lx, p.ly], half: p.size / 2 }, o, .5), id + ' park overlaps ' + o.id); }
    // never inside the buildable grid, footprint never intrudes the grid
    assert.ok(p.lx - p.size / 2 > max + .4 + 1 && b.a[0] === Math.max(...L.roadX));
    // tents (both regimes) clear of park footprint + branch; flag + its access clear
    for (const c of [false, true]) for (let i = 0; i < 28; i++) { const [tx, ty] = tentSpot(i, max, 28, c); const t = { id: 't', lx: tx, ly: ty, size: 1 };
      assert.ok(!segHitsSlot(b, t) && !(Math.abs(tx - p.lx) < p.size / 2 + .5 && Math.abs(ty - p.ly) < p.size / 2 + .5), id + ' tent ' + i);
      if (c) { // westward resident walk at the tent row never crosses the park
        assert.ok(tx < p.lx - p.size / 2 || Math.abs(ty - p.ly) >= p.size / 2, id + ' resident row ' + i); assert.ok(tx > max + .4 && ty > 0 && ty < max + 1); } }
    const fa = flagAccess(max, L.roadY); assert.ok(!slotsOverlap(fa.pad, p, 1)); for (const g of fa.segs) assert.ok(!segHitsSlot(g, p, .5));
    assert.ok(p.lx - p.size / 2 > 0, 'dry side, not the sea');
    // label clear of footprint and gate
    const [lx, ly] = siteLabelAt(l, 'park'); assert.ok(!(Math.abs(lx - p.lx) < p.size / 2 && Math.abs(ly - p.ly) < p.size / 2)); assert.ok(Math.hypot(lx - l.parkGate[0], ly - l.parkGate[1]) > 2);
    // non-colliding coastal tents unchanged
    for (let i = 0; i < 28; i++) { const raw = tentSpotY(i, max, 28, true), now = tentSpot(i, max, 28, true); if (Math.abs(raw[1] - p.ly) > p.size / 2 + 1.5) assert.deepEqual(now, raw); }
  }
});
test('park bake is a SMALL separate texture; main bake budget unchanged; cache key includes park geometry', () => {
  for (const id of ids()) { const L = cityLayout(id), l = siteLayout(L.extent, L.roadX, L.roadY), m = accessBakeBounds(l), pb = parkBakeBounds(l);
    assert.ok(m.W <= 2048 && m.H <= 2048 && m.bytes <= 6 * 1024 * 1024, id);
    assert.ok(pb.W <= 512 && pb.H <= 320 && pb.bytes <= 640 * 1024, id + ' park ' + pb.W + 'x' + pb.H);
    const p = l.slots.find(s => s.id === 'park')!, c = iso(p.lx, p.ly);
    assert.ok(c.x > pb.X0 && c.x < pb.X0 + pb.W * 2 && c.y > pb.Y0 && c.y < pb.Y0 + pb.H * 2, id + ' park inside its bake');
    const e = iso(...l.parkRoadEnd); assert.ok(e.x >= pb.X0 && e.y >= pb.Y0 && e.y <= pb.Y0 + pb.H * 2); }
  const src = readFileSync('src/project-sites.ts', 'utf8');
  assert.match(src, /s\.ly\.toFixed\(2\)/); assert.match(src, /l\.parkRoadEnd\.join/); assert.match(src, /l\.parkGate\.join/);
  assert.match(src, /siteLayout\(max, roadX, roadY\)/); assert.match(readFileSync('src/scenes/CityScene.ts', 'utf8'), /siteLayout\(this\.maxL, cityLayout\(d\.id\)\.roadX, cityLayout\(d\.id\)\.roadY\)/);
  assert.match(src, /parkGround\.destroy\(\)/);
  // animation anchors are fractions of the park image placed at the slot: they follow the new slot
  assert.ok(PARK_FX.fountain[0] > .4 && PARK_FX.fountain[0] < .6); assert.match(src, /const c = iso\(slot\.lx, slot\.ly\)/);
});
