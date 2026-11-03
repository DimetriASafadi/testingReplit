import test from 'node:test';
import { constructionCraneHeight } from '../src/construction-art';
import assert from 'node:assert/strict';
import { CONSTRUCTION_STAGES, constructionStageFor, stageHeight, stageFinish, farmLattice } from '../src/construction-art';

test('stage clamp covers 0..7 for any progress', () => {
  assert.equal(constructionStageFor(-5), 0); assert.equal(constructionStageFor(0), 0);
  assert.equal(constructionStageFor(1), CONSTRUCTION_STAGES - 1); assert.equal(constructionStageFor(9), CONSTRUCTION_STAGES - 1);
  const seen = new Set<number>(); for (let i = 0; i <= 1000; i++) seen.add(constructionStageFor(i / 1000));
  assert.equal(seen.size, CONSTRUCTION_STAGES);
});
test('height and finish are monotonic and bounded', () => {
  for (let s = 1; s < CONSTRUCTION_STAGES; s++) { assert.ok(stageHeight(s) >= stageHeight(s - 1)); assert.ok(stageFinish(s) >= stageFinish(s - 1)); }
  assert.equal(stageHeight(-3), 0); assert.equal(stageHeight(99), 1); assert.equal(stageFinish(99), 1);
  for (let s = 0; s < CONSTRUCTION_STAGES; s++) assert.ok(stageFinish(s) <= stageHeight(s) + 1e-9);
});
test('construction cranes follow actual building height and scale with world density',()=>{
  for(const height of [24,60,120,187]){
    const h=constructionCraneHeight(height);
    assert.ok(h>height&&h<=height+22);
    assert.equal(constructionCraneHeight(height*1.5,1.5),h*1.5);
  }
  assert.equal(constructionCraneHeight(900),240,'a tall catalog/source image cannot produce an enormous mast');
});
test('farm lattice stays inside the plot diamond', () => {
  for (const id of ['wheat', 'olive', 'palms', 'cattle', 'zoo', 'corn']) { const l = farmLattice(id); assert.ok(l.spots.length > 0); for (const [u, v] of l.spots) assert.ok(Math.abs(u) <= 0.7 + 1e-9 && Math.abs(v) <= 0.7 + 1e-9); }
});

// ---- catalog-wide identity: every stage of every building/face derives only from its own final sprite ----
import { constructionCanvas, constructionPlan, constructionTreatment } from '../src/construction-art';
import { BUILDINGS } from '../src/catalog';
import { builtKey, SPR } from '../src/realart';
import type { Orientation } from '../src/model';

type Rec = { w: number; h: number; draws: unknown[] };
const made: Rec[] = [];
function fakeCanvas(): Rec & { getContext(): unknown; width: number; height: number } {
  const draws: unknown[] = [];
  const ctx: Record<string, unknown> = new Proxy({}, { get: (_t, k) => k === 'drawImage' ? (...a: unknown[]) => draws.push(a[0])
    : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => undefined, set: () => true });
  const cv = { width: 0, height: 0, draws, getContext: () => ctx, get w() { return cv.width; }, get h() { return cv.height; } };
  made.push(cv as unknown as Rec); return cv as never;
}
(globalThis as { document?: unknown }).document = { createElement: () => fakeCanvas() };

test('all buildings x 4 faces x 8 stages: own final only, exact handover, no foreign foundation, bounded memory', () => {
  for (const def of BUILDINGS) for (const o of [0, 1, 2, 3] as Orientation[]) {
    const fk = builtKey(def.id, o); const meta = SPR[fk]; assert.ok(meta, fk);
    const final = { tag: fk };
    for (let s = 0; s < 8; s++) {
      made.length = 0;
      const cv = constructionCanvas(final as never, meta, def, s, o) as unknown as Rec & { width: number; height: number };
      assert.equal(cv.width, meta.w, `${fk}:${s} width`); assert.equal(cv.height, meta.h, `${fk}:${s} height`);
      for (const c of made) for (const src of c.draws) assert.ok(src === final || made.includes(src as Rec), `${fk}:${s} draws a foreign image`);
      assert.ok(made.length <= 3, `${fk}:${s} canvases ${made.length}`);
      for (const c of made) if (c !== cv) assert.equal((c as unknown as { width: number }).width, 0, `${fk}:${s} temp canvas freed`);
      if (s === 7) assert.deepEqual(cv.draws, [final], `${fk} handover is exactly the final`);
      if (s === 0 && constructionTreatment(def) !== 'structure' && constructionTreatment(def) !== 'industrial' && constructionTreatment(def) !== 'civic') assert.equal(cv.draws.length, 0, `${fk} stage 0 is ground work only`);
    }
  }
});
test('category-specific treatment', () => {
  const t = (id: string) => constructionTreatment(BUILDINGS.find(b => b.id === id)!);
  for (const id of ['wheat', 'olive', 'cattle', 'zoo', 'grapes']) assert.equal(t(id), 'grow');
  assert.equal(t('recreation_park'), 'landscape');
  for (const id of ['school', 'hospital', 'mosque', 'church', 'municipality']) assert.equal(t(id), 'civic');
  for (const id of ['water_treatment', 'steel', 'recycling', 'equipment_store', 'food_factory']) assert.equal(t(id), 'industrial');
  for (const id of ['housing_tower', 'villa', 'cafe', 'modern_mall']) assert.equal(t(id), 'structure');
  const school = BUILDINGS.find(b => b.id === 'school')!, wheat = BUILDINGS.find(b => b.id === 'wheat')!;
  assert.ok(constructionPlan(school, 4).sheeting && constructionPlan(school, 4).scaffold);
  assert.ok(!constructionPlan(wheat, 4).scaffold && !constructionPlan(wheat, 4).openFrame);
  for (const d of BUILDINGS) { assert.ok(constructionPlan(d, 7).exactFinal); assert.ok(!constructionPlan(d, 6).exactFinal); }
});

// ---- agriculture: land preparation, never building construction ----
import { farmPhase } from '../src/construction-art';
const AG = ['wheat','citrus','olive','vegetables','strawberry','cattle','palms','corn','protective_trees','ornamental_trees','grapes','zoo','recreation_park'];
test('agriculture plans: no slab/scaffold/frame/materials; phased plough -> plant -> grow -> exact final', () => {
  for (const id of AG) { const d = BUILDINGS.find(b => b.id === id)!; assert.ok(d, id);
    for (let s = 0; s < 8; s++) { const p = constructionPlan(d, s); assert.ok(!p.scaffold && !p.openFrame && !p.sheeting && !p.materials, `${id}:${s}`); assert.equal(p.exactFinal, s === 7); } }
  assert.deepEqual([0,1,2,3,4,5,6,7].map(farmPhase), ['plough','plough','plant','plant','grow','grow','grow','final']);
});
test('farm stages 0-3 draw no final art (no early shed/building); growth uses only own final; bounded', () => {
  for (const id of AG.filter(i => i !== 'recreation_park')) { const d = BUILDINGS.find(b => b.id === id)!;
    for (const o of [0,1,2,3] as Orientation[]) { const meta = SPR[builtKey(id, o)]; const final = { id };
      for (let s = 0; s < 8; s++) { made.length = 0; const cv = constructionCanvas(final as never, meta, d, s, o) as unknown as Rec;
        const all = made.flatMap(c => c.draws); if (s < 4) assert.equal(all.length, 0, `${id}:${o}:${s} early final`);
        else assert.ok(all.every(x => x === final || made.includes(x as Rec))); assert.ok(made.length <= 2); } } }
});
test('land crew roles: tool motions while preparing, harvest only when ready', async () => {
  const { landCrewRole, usesLandCrew } = await import('../src/construction-art');
  for (const id of AG) { assert.ok(usesLandCrew(id), id);
    for (let k = 0; k < 1; k += .05) for (let i = 0; i < 4; i++) { const r = landCrewRole(id, true, k, false, i); assert.ok(!['harvest','pick','hammer'].includes(r), `${id}:${k}:${r}`); if (k < .25) assert.equal(r, 'hoe'); }
    assert.ok(!['harvest','pick'].includes(landCrewRole(id, false, 1, false, 0))); }
  assert.equal(landCrewRole('wheat', false, 1, true, 0), 'harvest'); assert.equal(landCrewRole('olive', false, 1, true, 0), 'pick');
  assert.ok(!usesLandCrew('sports_club') && !usesLandCrew('housing_tower'));
});

import { landRouteRadius, landPoint, cropRowPoint, spotVisit, LAND_CLEARANCE } from '../src/construction-art';
test('land routes: rendered-ground radius, inside lot at all farms/faces/densities, not centre-only', () => {
  for (const id of AG) { const lat = farmLattice(id);
    for (const o of [0,1,2,3] as Orientation[]) { const meta = SPR[builtKey(id, o)];
      for (const unitX of [48, 64, 96]) for (const scale of [0.5, 0.88, 1.6]) {
        const R = landRouteRadius(meta, scale * unitX / 64, unitX); // world density scales art and iso unit together
        const R0 = landRouteRadius(meta, 0.88 * unitX / 64, unitX); assert.ok(R0 >= 0.36, `${id} centre-only`);
        const pts: [number, number][] = [];
        for (let t = 0; t < 60000; t += 700) for (let i = 0; i < 4; i++) pts.push(cropRowPoint(lat.rows, t, i, t % 2 === 0));
        for (const s of lat.spots) pts.push(spotVisit(s), [s[0] * .9, s[1] * .9]);
        for (let t = 0; t < 7; t += .3) pts.push([Math.sin(t) * .55, Math.cos(t) * .5]);
        let span = 0;
        for (const [u, v] of pts) { const [x, y] = landPoint(10, 20, u, v, R, o); const dx = x - 11, dy = y - 21;
          assert.ok(Math.abs(dx) <= 0.7 - LAND_CLEARANCE + 1e-9 && Math.abs(dy) <= 0.7 - LAND_CLEARANCE + 1e-9, `${id}:${o}:${unitX}:${scale} overflow`); span = Math.max(span, Math.abs(dx), Math.abs(dy)); }
        assert.ok(span >= R * 0.8, `${id} route covers field`);
      } }
  }
  // resolution independence: same rendered size from a 512 or 196 raster
  const m512 = { w: 512, h: 400, ay: .8, ground: { w: 400, h: 200 } }, m196 = { w: 196, h: 153, ay: .8, ground: { w: 153, h: 77 } };
  assert.ok(Math.abs(landRouteRadius(m512 as never, .5 * 196 / 512 * 1.2, 64) - landRouteRadius(m196 as never, .5 * 1.2, 64)) < .01);
});
