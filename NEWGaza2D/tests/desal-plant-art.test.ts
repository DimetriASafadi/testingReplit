import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import manifest from '../src/realistic-manifest.json';
import { DESAL_FACES, DESAL_STAGES, bespokeConstructKey, desalScaleKey, spriteScaleKey } from '../src/desal-plant';
import { buildingRenderScale, buildingLotDimensions } from '../src/building-footprint';
import { architecturalReference, STOREY_WORLD_PX } from '../src/architectural-scale';
import { PLOT_WORLD_W, LAND_WORLD_EDGE } from '../src/lot-geometry';

test('bespoke stages resolve their scale without being parsed as generic construction keys',()=>{
  const calls:[string,number][]=[];
  const generic=(id:string,orientation:0|1|2|3)=>{
    assert.ok(id,'an undefined building ID would crash live construction');
    calls.push([id,orientation]);return `${id}_${orientation}`;
  };
  for(const key of DESAL_STAGES)assert.equal(spriteScaleKey(key,generic),'water_front');
  for(const key of DESAL_FACES)assert.equal(spriteScaleKey(key,generic),key);
  assert.deepEqual(calls,[]);
  assert.equal(spriteScaleKey('construction:food_shop:2:4',generic),'food_shop_2');
  assert.deepEqual(calls,[['food_shop',2]]);
  assert.match(readFileSync(join(process.cwd(),'src/scenes/CityScene.ts'),'utf8'),/const scaleKey = spriteScaleKey\(raw, builtKey\)/);
});

type Meta = { w: number; h: number; ay: number; ground: { w: number; h: number } };
const M = manifest as unknown as Record<string, Meta>;
// same as construction-art constructionStageFor (that module type-imports Vite-only realart)
const stageFor = (p: number) => Math.min(7, Math.max(0, Math.floor(p * 8)));
const src = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');

test('packed plant keeps master detail and a measured 2:1 ground diamond', () => {
  for (const k of [...DESAL_FACES, ...DESAL_STAGES]) {
    const m = M[k]; assert.ok(m, k);
    assert.ok(m.w >= 480, `${k} packed at source resolution, not nominal footprint`);
    assert.ok(Math.abs(m.ground.w / m.ground.h - 2) < .01, `${k} ground is 2:1`);
    assert.ok(m.ground.w <= m.w + .5 && m.ground.w >= m.w * .95, `${k} diamond spans frame width`);
    assert.ok(m.h * (1 - m.ay) >= m.ground.h / 2 - 1, `${k} front vertex inside frame`);
  }
});
test('all faces share one world scale that fits the lot with nothing overflowing', () => {
  const s = DESAL_FACES.map(k => buildingRenderScale(k, M[k]));
  for (const v of s) assert.ok(Math.abs(v - s[0]) < 1e-9);
  const lot = buildingLotDimensions('water_front');
  for (const k of DESAL_FACES) {
    const gw = M[k].ground.w * s[0];
    assert.ok(gw <= lot.width + .5 && gw <= PLOT_WORLD_W * LAND_WORLD_EDGE, `${k} ground fits plot`);
    assert.ok(gw >= lot.width * .95, `${k} uses its parcel`);
  }
});
test('control-block storey is calibrated in world units, not massively shortened', () => {
  const ref = architecturalReference('water')!; assert.equal(ref.unit, 'storey');
  const s = buildingRenderScale('water_front', M.water_front);
  const storey = ref.pixels * (M.water_front.w / ref.width) * s;
  assert.ok(storey <= STOREY_WORLD_PX + .01 && storey >= STOREY_WORLD_PX * .7, `storey ${storey.toFixed(1)} world px`);
});
test('plant construction derives from the selected face, not orientation-0 packed stages', () => {
  for (let st = 0; st < 8; st++) for (const id of ['water_treatment', 'recycling', 'steel', 'cement', 'equipment_store']) assert.equal(bespokeConstructKey(id, st), null);
  for (const k of DESAL_STAGES) assert.equal(desalScaleKey(k), 'water_front');
  assert.ok(M.ind_c1 && M.ind_c2, 'shared industry stage sprites untouched for project sites');
  const scene = src('src/scenes/CityScene.ts');
  assert.doesNotMatch(scene, /bespokeConstructKey|constructKey\(/);
  assert.match(scene, /if \(stage >= 7\) return 's:' \+ finalKey;/);
  assert.match(scene, /constructionCanvas\(final, meta, building\(id\), stage, orientation\)/);
  void stageFor;
});
test('plant stays distinct from the water network project; only plant sprites cache-bust', () => {
  const realart = src('src/realart.ts');
  assert.match(realart, /const SITE: Record<string, string> = \{ water: 'ind'/);
  // Desal override is isolated: only DESAL_KEYS get DESAL_VERSION, the trad faces have their own
  // targeted override, and everything else still falls back to ART_VERSION.
  assert.match(realart, /DESAL_KEYS\.has\(k\) \? DESAL_VERSION :/);
  assert.match(realart, /: ART_VERSION\}`;/);
  assert.equal((realart.match(/DESAL_VERSION/g) ?? []).length, 2, 'declared once, used once');
  assert.match(src('src/project-site-layout.ts'), /proj_water_done\.webp/);
});

test('task #106: desal RO hall enlarged inside the unchanged 510px compound ground, cache-busted', () => {
  const M = manifest as unknown as Record<string, { w: number; h: number; ay: number; hallScale?: number; ground: { w: number; h: number } }>;
  const base = JSON.parse(readFileSync('art-src/desal-core/manifest.json', 'utf8')) as typeof M;
  for (const face of ['front', 'right', 'back', 'left']) {
    const k = `water_${face}`, m = M[k], b = base[k];
    assert.ok((m.hallScale ?? 1) >= 1.3 && (m.hallScale ?? 1) <= 1.5, `${k} hall x${m.hallScale}`);
    assert.deepEqual(m.ground, b.ground, `${k} same compound ground`);
    assert.equal(m.w, b.w);
    // canvas only grows upward (roof padding); the ground centre keeps its distance to the bottom
    assert.ok(m.h >= b.h);
    assert.ok(Math.abs(m.h * (1 - m.ay) - b.h * (1 - b.ay)) < .6, `${k} ground anchored`);
  }
  const realart = readFileSync('src/realart.ts', 'utf8');
  assert.match(realart, /CORE_VERSION = 'gaza-core-scale-/);
  assert.match(realart, /\(cattle\|food_factory\|wood\|drinks\|juicef\|complex\|water\)/);
});
