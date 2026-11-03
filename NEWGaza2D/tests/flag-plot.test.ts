import test from 'node:test';
import assert from 'node:assert/strict';

test('shared cloth frames register once with stable string names, avoiding redundant frame swaps', async () => {
  const { ensureClothAtlas, CLOTH_ATLAS } = await import('../src/flag-plot');
  const names: (string | number)[] = [];
  const texture = { has: (name: string) => names.includes(name), add: (name: string | number) => names.push(name) };
  const scene = { textures: { exists: () => true, get: () => texture } } as unknown as Parameters<typeof ensureClothAtlas>[0];
  ensureClothAtlas(scene); ensureClothAtlas(scene);
  assert.equal(names.length, CLOTH_ATLAS.frames);
  assert.ok(names.every((name, i) => name === String(i)));
});
import { readFileSync } from 'node:fs';
import {
  CLOTH_ATLAS, CLOTH_ATTACH_X, CLOTH_ATTACH_Y, CLOTH_FPS_MS, CLOTH_H_M, CLOTH_L_M, FLAG_ANCHOR_Y, FLAG_CX, FLAG_H, FLAG_POLE_BASE_Y, FLAG_POLE_TOP_Y, FLAG_W,
  KV, KX, MAX_ANIMATED_CLOTHS, MAX_POOLED_CLOTHS, POLE_CLIP, POLE_M, clothDisplacement, clothFrameAt, clothHoistY, clothPhaseOffset,
  flagBuildPhase, flagClothHoist, flagIntersects, flagPoleCut, flagPoleRise,
} from '../src/flag-plot';
import { buildingRenderScale } from '../src/building-footprint';
import { STOREY_WORLD_PX } from '../src/architectural-scale';
import { PLOT_WORLD_W, LAND_WORLD_EDGE } from '../src/lot-geometry';
// Mirrors construction-art constructionStageFor (that module's type graph needs import.meta).
const constructionStageFor = (p: number) => Math.min(7, Math.max(0, Math.floor(p * 8)));
import manifest from '../src/realistic-manifest.json';
const m = manifest as Record<string, { w: number; h: number; ay: number; ground?: { w: number; h: number } }>;

test('flag stages: foundation -> pole erection -> hoisting -> complete', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(flagBuildPhase), ['foundation', 'foundation', 'foundation', 'pole', 'pole', 'hoist', 'hoist', 'complete']);
  assert.equal(flagBuildPhase(constructionStageFor(0)), 'foundation');
  assert.equal(flagBuildPhase(constructionStageFor(.5)), 'pole');
  assert.equal(flagBuildPhase(constructionStageFor(1)), 'complete');
  assert.ok(flagPoleRise(3) > 0 && flagPoleRise(3) < flagPoleRise(4) && flagPoleRise(4) < 1 && flagPoleRise(5) === 1);
  assert.equal(flagClothHoist(.5), 0); assert.ok(flagClothHoist(.8) > 0 && flagClothHoist(.8) < 1); assert.equal(flagClothHoist(1), 1);
  // erection cut climbs the mast monotonically and the column stays inside the canvas
  assert.ok(flagPoleCut(3) < FLAG_POLE_BASE_Y && flagPoleCut(4) < flagPoleCut(3) && flagPoleCut(5) <= FLAG_POLE_TOP_Y);
  assert.ok(POLE_CLIP.x >= 0 && POLE_CLIP.x + POLE_CLIP.w <= FLAG_W && Math.abs(POLE_CLIP.x + POLE_CLIP.w / 2 - FLAG_CX) < .01);
});

test('final, bare-mast and foundation sprites share one canvas/anchor/ground (1:1 stages)', () => {
  for (const k of ['pflag_front', 'pflag_bare', 'pflag_site']) {
    assert.equal(m[k].w, FLAG_W, k); assert.equal(m[k].h, FLAG_H, k);
    assert.ok(Math.abs(m[k].ay * FLAG_H - FLAG_ANCHOR_Y) < .01, k);
    assert.deepEqual(m[k].ground, { w: 196, h: 98 });
    // ground diamond bottom sits on the canvas bottom (1px slab-edge slack): grounded, no parcel overflow
    assert.ok(FLAG_H - (FLAG_ANCHOR_Y + 98 / 2) >= 0 && FLAG_H - (FLAG_ANCHOR_Y + 98 / 2) <= 1);
  }
  assert.equal(m.pflag_preview, undefined);
});

test('metric camera: 2:1 iso, storey-calibrated height, proportionate mast and 1:2 cloth', () => {
  const s = buildingRenderScale('pflag_front', m.pflag_front);
  assert.ok(Math.abs(s - PLOT_WORLD_W * .82 / 196) < 1e-6, `scale ${s}`);
  assert.ok(196 * s <= PLOT_WORLD_W * LAND_WORLD_EDGE, 'inside the parcel');
  assert.ok(Math.abs(KV * s * 3 - STOREY_WORLD_PX) < 1e-6, 'one 3 m storey = 12 world px, same as housing');
  const mastWorld = (FLAG_POLE_BASE_Y - FLAG_POLE_TOP_Y) * s;
  assert.ok(Math.abs(mastWorld / STOREY_WORLD_PX - POLE_M / 3) < 1e-6, '18 m = 6 storeys');
  assert.ok(mastWorld < 187, 'below the tallest housing tower cap');
  assert.equal(CLOTH_L_M / CLOTH_H_M, 2);
  assert.ok(KX > 0 && FLAG_POLE_TOP_Y > 2, 'finial inside canvas');
});

test('cloth is exactly periodic with a fixed hoist edge', () => {
  for (const v of [0, .3, .7, 1]) for (const u of [0, .25, .5, 1]) {
    const a = clothDisplacement(u, v, 0), b = clothDisplacement(u, v, 1);
    assert.ok(Math.abs(a.normal - b.normal) < 1e-9 && Math.abs(a.sag - b.sag) < 1e-9 && Math.abs(a.along - b.along) < 1e-9, 'loop wrap joins');
  }
  for (let ph = 0; ph < 1; ph += 1 / 60) for (const v of [0, .5, 1]) {
    const d = clothDisplacement(0, v, ph);
    assert.ok(Math.abs(d.normal) < 1e-12 && Math.abs(d.sag) < 1e-12 && Math.abs(d.along) < 1e-12);
  }
  // smooth: consecutive frames move the fly edge by a small fraction of the flag
  let maxStep = 0;
  for (let k = 0; k < 60; k++) maxStep = Math.max(maxStep, Math.abs(clothDisplacement(1, .5, (k + 1) / 60).normal - clothDisplacement(1, .5, k / 60).normal));
  assert.ok(maxStep < .25, `step ${maxStep}`);
  // frame sequence wraps continuously and phase offsets are deterministic
  assert.equal(clothFrameAt(CLOTH_ATLAS.cycleMs, 0), clothFrameAt(0, 0));
  assert.equal(clothPhaseOffset(5), clothPhaseOffset(5));
  for (let id = 0; id < 200; id++) assert.ok(clothPhaseOffset(id) >= 0 && clothPhaseOffset(id) < CLOTH_ATLAS.frames);
  assert.notEqual(clothPhaseOffset(0), clothPhaseOffset(1));
});

test('cloth anchors: hoist edge on the mast, raised top under the finial, lowered above the plinth', () => {
  assert.ok(Math.abs(CLOTH_ATTACH_X - FLAG_CX) < 1.5);
  assert.ok(CLOTH_ATTACH_Y > FLAG_POLE_TOP_Y && CLOTH_ATTACH_Y - FLAG_POLE_TOP_Y < 2);
  assert.ok(Math.abs(clothHoistY(1) + FLAG_ANCHOR_Y - CLOTH_ATTACH_Y) < 1e-9);
  assert.ok(clothHoistY(0) + FLAG_ANCHOR_Y + CLOTH_H_M * KV < FLAG_POLE_BASE_Y);
  assert.ok(clothHoistY(.5) > clothHoistY(1) && clothHoistY(0) > clothHoistY(.5));
});

test('shared cloth GRID atlas fits the low-end budget', () => {
  assert.ok(CLOTH_ATLAS.width <= 2048 && CLOTH_ATLAS.height <= 2048);
  assert.ok(CLOTH_ATLAS.bytes <= 2.1 * 1024 * 1024, `atlas ${CLOTH_ATLAS.bytes}`);
  assert.ok(CLOTH_ATLAS.cols * CLOTH_ATLAS.rows >= CLOTH_ATLAS.frames && CLOTH_ATLAS.rows > 1);
  const fps = 1000 / CLOTH_FPS_MS; assert.ok(fps >= 24 && fps <= 30);
  assert.ok(CLOTH_ATLAS.cycleMs >= 2000, 'slow natural cycle');
  // the published webp matches the declared grid (RIFF/VP8X canvas size)
  const buf = readFileSync('public/art/realistic/pflag-cloth.webp');
  assert.equal(buf.subarray(0, 4).toString(), 'RIFF');
  if (buf.subarray(12, 16).toString() === 'VP8X') {
    const w = 1 + buf.readUIntLE(24, 3), h = 1 + buf.readUIntLE(27, 3);
    assert.equal(w, CLOTH_ATLAS.width); assert.equal(h, CLOTH_ATLAS.height);
  }
  assert.ok(MAX_ANIMATED_CLOTHS === 32 && MAX_POOLED_CLOTHS >= MAX_ANIMATED_CLOTHS);
});

test('culling uses plaza + mast bbox, not the anchor point', () => {
  assert.ok(flagIntersects(100, 560, 1, 0, 0, 400, 500)); // anchor below, mast reaches in
  assert.ok(!flagIntersects(100, 700, 1, 0, 0, 400, 500));
  assert.ok(flagIntersects(-60, 100, 1, 0, 0, 400, 500)); // plaza/cloth reach right into view
  assert.ok(!flagIntersects(-200, 100, 1, 0, 0, 400, 500));
});
