/** Gaza 3-storey traditional family apartment (traditional_housing / trad_*).
 * Bundled with esbuild in run.mjs: construction-art type-imports realart (import.meta). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import manifest from '../src/realistic-manifest.json';
import { building, BUILDINGS } from '../src/catalog';
import { buildingBenefits } from '../src/community-needs';
import { architecturalReference, coreEnlargement, STOREY_WORLD_PX } from '../src/architectural-scale';
import { buildingRenderScale, buildingLotDimensions, buildingMaxHeight, buildingFootprint, buildingYardRadius } from '../src/building-footprint';
import { PLOT_WORLD_W } from '../src/lot-geometry';
import { sprUrl } from '../src/realart';
import { constructionCanvas, constructionPlan, footprint } from '../src/construction-art';
import { builtKey } from '../src/realart';
import type { Orientation } from '../src/model';

type Meta = { w: number; h: number; ay: number; ground: { w: number; h: number } };
const M = manifest as unknown as Record<string, Meta>;
const FACES = ['trad_front', 'trad_right', 'trad_back', 'trad_left'];
const rise = (k: string) => { const m = M[k]; return (m.h * m.ay - m.ground.h / 2) * buildingRenderScale(k, m); };

test('3-floor traditional housing: 7500 coins, 90 residents, no income, better value than 4-floor', () => {
  const t = building('traditional_housing'), a = building('housing_4');
  assert.equal(t.cost, 7500); assert.equal(t.floors, 3); assert.equal(t.income, 0);
  assert.equal(buildingBenefits('traditional_housing').residents, 90);
  assert.ok(t.cost < a.cost, 'cheaper than the 4-floor block');
  assert.ok(buildingBenefits('housing_4').residents > 90, '4-floor stays the denser investment');
  assert.ok(90 / t.cost > buildingBenefits('housing_4').residents / a.cost * .5);
  assert.ok(90 / t.cost > 0.0045 * 2.5, 'better residents per coin than the old 20000 price');
  // durations stay the catalog rule (not changed by the price)
  assert.equal(t.duration, BUILDINGS.find(b => b.id === 'traditional_housing')!.duration);
});

test('four distinct packed faces: bounded WebP with alpha, measured 2:1 ground inside frame', () => {
  const sizes = new Set<number>();
  for (const k of FACES) {
    const m = M[k]; assert.ok(m, k);
    assert.ok(m.w <= 512 && m.h <= 512 && m.w >= 380, `${k} bounded 512px`);
    assert.ok(Math.abs(m.ground.w / m.ground.h - 2) < .01, `${k} ground 2:1`);
    assert.ok(m.ground.w <= m.w && m.ground.w >= m.w * .95, `${k} ground spans parcel wall`);
    assert.ok(m.h * (1 - m.ay) >= m.ground.h / 2 - 2, `${k} front vertex inside frame`);
    const f = readFileSync(join(process.cwd(), `public/art/realistic/s/${k}.webp`));
    assert.equal(f.subarray(0, 4).toString(), 'RIFF'); assert.equal(f.subarray(12, 16).toString(), 'VP8X');
    assert.ok(f[20] & 0x10, `${k} has an alpha cutout`);
    assert.equal(1 + f.readUIntLE(24, 3), m.w); assert.equal(1 + f.readUIntLE(27, 3), m.h);
    sizes.add(statSync(join(process.cwd(), `public/art/realistic/s/${k}.webp`)).size);
  }
  assert.equal(sizes.size, 4, 'four genuine faces, not mirrored copies');
});

test('calibrated storey: ~12 world px, one scale for all faces, shorter than apt4/h6, fits the lot', () => {
  const r = architecturalReference('trad')!; assert.equal(r.unit, 'storey'); assert.notEqual(r.width, 196);
  const s = FACES.map(k => buildingRenderScale(k, M[k]));
  for (const v of s) assert.ok(Math.abs(v - s[0]) < 1e-9);
  for (const k of FACES) {
    const pitch = r.pixels * M[k].w / r.width * s[0] / coreEnlargement('trad');
    assert.ok(pitch >= STOREY_WORLD_PX * .9 && pitch <= STOREY_WORLD_PX * 1.05, `${k} storey ${pitch}`);
    assert.ok(M[k].ground.w * s[0] <= buildingLotDimensions(k).width, `${k} parcel inside lot`);
    assert.ok(rise(k) < buildingMaxHeight(k));
    assert.ok(rise(k) < rise('apt4_front') && rise(k) < rise('h6_front'), `${k} below 4/6-storey`);
    assert.ok(rise(k) * 2 < rise('tower_front'), 'tower stays far taller');
  }
});

test('construction start/middle/completion derive only from the selected new trad face', () => {
  const draws: unknown[] = [];
  const ctx = new Proxy({}, { get: (_t, k) => k === 'drawImage' ? (...a: unknown[]) => draws.push(a[0])
    : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => undefined, set: () => true });
  (globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  const def = building('traditional_housing');
  for (const o of [0, 1, 2, 3] as Orientation[]) {
    const key = builtKey('traditional_housing', o); assert.ok(FACES.includes(key), key);
    const meta = M[key], final = { tag: key };
    const fp = footprint(meta); assert.equal(fp.hw * 2, meta.ground.w);
    for (const stage of [0, 3, 7]) {
      draws.length = 0; constructionCanvas(final as never, meta as never, def, stage, o);
      const own = draws.filter(d => d === final).length;
      assert.ok(draws.every(d => d === final || (d as { getContext?: unknown }).getContext), 'no foreign asset');
      if (stage === 7) { assert.ok(constructionPlan(def, 7).exactFinal); assert.equal(own, 1); }
      else assert.ok(draws.length > 0);
    }
    assert.equal(constructionPlan(def, 3).frameBays, 4);
  }
});

test('trad parcel: garden courtyard fills the lot beyond the small measured core on every face', () => {
  const r = buildingYardRadius('trad_front');
  for (const k of FACES) {
    const f = buildingFootprint(k); assert.notEqual(f.yard, 'none'); assert.equal(f.yard, 'garden');
    assert.equal(buildingYardRadius(k), r, `${k} same reserved core`);
    const core = M[k].ground.w * buildingRenderScale(k, M[k]);
    assert.ok(r * PLOT_WORLD_W * .72 >= core, `${k} core (with its wall/entry) stays clear`);
    assert.ok(r < 1.0, `${k} outer courtyard band remains to furnish`);
    assert.ok(buildingLotDimensions(k).width > core * 1.4, 'parcel much larger than core: outer yard needed');
  }
  for (const k of FACES) assert.match(sprUrl(k), /v=gaza-trad-3storey/);
  assert.doesNotMatch(sprUrl('apt4_front'), /gaza-trad/);
});
