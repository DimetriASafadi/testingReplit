// Palestine flag as a buildable public-services plot ('palestine_flag').
// Art (tools/pack_flag.py, reproducible, metric 2:1 camera): a paved civic plaza with four
// axial walkways, olive planters, benches, a stepped granite dais and a 24 m rigid steel mast.
// Three same-size sprites share ONE anchor so nothing is ever stretched:
//   pflag_front (finished, bare mast), pflag_bare (plaza, mast not yet erected), pflag_site (foundation).
// The cloth is ONE pre-baked GRID atlas (pflag-cloth.webp, 60 frames, 2.4 s periodic cycle at 25 fps)
// loaded at boot; each visible flag plot owns a pooled Image that only swaps frames.
import type Phaser from 'phaser';
import type { Plot } from './model';
import { LOT_COUNT } from './city-layout';

export const FLAG_BUILDING = 'palestine_flag';
export const FLAG_FINAL = 'pflag_front';
export const FLAG_BARE = 'pflag_bare';
export const FLAG_SITE = 'pflag_site';
/** Selective cache version for every flag raster (plaza, bare, site, preview, cloth atlas). */
export const FLAG_VERSION = 'gaza-flag-plaza-20261106';
export const isFlagBuilding = (id: string) => id === FLAG_BUILDING;

// ---- metric camera, mirror of tools/pack_flag.py ----
/** Plaza half side (m); the 2S square exactly fills the 196x98 ground diamond. */
export const PLAZA_HALF_M = 15.8;
/** source px per metre: along an iso axis (horizontal), and per metre of height */
export const KX = 98 / (2 * PLAZA_HALF_M), KV = 4 / (256 * .82 / 196);
export const FLAG_W = 196, FLAG_H = 150, FLAG_ANCHOR_Y = 101, FLAG_CX = 98;
const SLAB = .3, STEP = .2, PLINTH = .8;
export const POLE_M = 24, CLOTH_L_M = 7.5, CLOTH_H_M = 3.75;
export const POLE_BASE_H = SLAB + 2 * STEP + PLINTH, POLE_TOP_H = POLE_BASE_H + POLE_M;
/** Source-px y of the mast foot (on the plinth) and mast top (below the finial). */
export const FLAG_POLE_BASE_Y = FLAG_ANCHOR_Y - POLE_BASE_H * KV;
export const FLAG_POLE_TOP_Y = FLAG_ANCHOR_Y - POLE_TOP_H * KV;
/** Fixed hoist point of the cloth (top of the hoist edge) when fully raised, source px. */
export const CLOTH_ATTACH_X = FLAG_CX + .12 * KX * 1.6, CLOTH_ATTACH_Y = FLAG_ANCHOR_Y - (POLE_TOP_H - .35) * KV;

export type FlagBuildPhase = 'foundation' | 'pole' | 'hoist' | 'complete';
export function flagBuildPhase(stage: number): FlagBuildPhase {
  return stage >= 7 ? 'complete' : stage >= 5 ? 'hoist' : stage >= 3 ? 'pole' : 'foundation';
}
/** Standing mast fraction for a construction stage. */
export const flagPoleRise = (stage: number) => stage <= 2 ? 0 : stage === 3 ? .35 : stage === 4 ? .7 : 1;
/** Cloth hoist fraction (0..1) for build progress; cloth appears only in the hoist phase (stages 5-6). */
export const flagClothHoist = (progress: number) => Math.max(0, Math.min(1, (progress - .625) / .375));
/** Mast column used by the erection stages (covers the finial; everything else equals pflag_bare). */
export const POLE_CLIP = { x: FLAG_CX - 5, w: 10 } as const;
/** y above which the mast is not yet erected for a construction stage (source px). */
export const flagPoleCut = (stage: number) => FLAG_POLE_BASE_Y + (FLAG_POLE_TOP_Y - 3 - FLAG_POLE_BASE_Y) * flagPoleRise(stage);

/** Stage canvas: same size/anchor as the final sprite, 1:1 drawImage (no scaling). Stage 7 uses the final texture. */
export function flagConstructionCanvas(final: CanvasImageSource, bare: CanvasImageSource, site: CanvasImageSource, stage: number) {
  const cv = document.createElement('canvas'); cv.width = FLAG_W; cv.height = FLAG_H; const c = cv.getContext('2d')!;
  const ph = flagBuildPhase(stage);
  if (ph === 'foundation') { c.drawImage(site, 0, 0); return cv; }
  if (ph !== 'pole') { c.drawImage(final, 0, 0); return cv; }
  c.drawImage(bare, 0, 0);
  const cut = Math.floor(flagPoleCut(stage)), bottom = Math.ceil(FLAG_POLE_BASE_Y + 3);
  c.drawImage(final, POLE_CLIP.x, cut, POLE_CLIP.w, bottom - cut, POLE_CLIP.x, cut, POLE_CLIP.w, bottom - cut);
  return cv;
}

// ---- cloth: periodic travelling wave, hoist edge fixed (mirror of cloth_disp in pack_flag.py) ----
/** u: 0 hoist .. 1 fly, v: 0 top .. 1 bottom, phase 0..1. Returns metres: along (+a), normal (+b), sag (down). */
export function clothDisplacement(u: number, v: number, phase: number) {
  const t = phase * Math.PI * 2, env = Math.pow(u, 1.15), TAU = Math.PI * 2;
  const normal = env * (.62 * Math.sin(TAU * 1.1 * u - t + .55 * v)
    + .2 * Math.sin(TAU * 2.25 * u - 2 * t + 1.2 * v + .8)
    + .07 * Math.sin(TAU * 3.6 * u - 3 * t + 2.1 * v + 2.1));
  const sag = .22 * u * u + .07 * u * Math.sin(TAU * .7 * u - t + 1.3);
  const along = u * CLOTH_L_M * (1 - .035 * (1 + Math.sin(TAU * u - t)) * u);
  return { along, normal, sag };
}
const FRAMES = 60, COLS = 20, RES = 3, PAD_L = 4, PAD_T = 4, FW1 = 32, FH1 = 36;
const FW = FW1 * RES, FH = FH1 * RES, ROWS = Math.ceil(FRAMES / COLS);
export const CLOTH_FPS_MS = 40; // 25 fps sampling; 60 frames => 2.4 s natural cycle
export const CLOTH_ATLAS = {
  key: 'pflag:cloth', frames: FRAMES, cols: COLS, rows: ROWS, frameW: FW, frameH: FH, res: RES,
  width: FW * COLS, height: FH * ROWS, bytes: FW * COLS * FH * ROWS * 4, cycleMs: FRAMES * CLOTH_FPS_MS,
  /** hoist-top pixel inside a frame */
  originX: PAD_L * RES, originY: PAD_T * RES,
} as const;
export const clothAtlasUrl = (base: string) => `${base}art/realistic/pflag-cloth.webp?v=${FLAG_VERSION}`;
/** base = import.meta.env.BASE_URL (passed in so this module stays CommonJS-testable). */
export function preloadFlagCloth(scene: Phaser.Scene, base: string) {
  if (!scene.textures.exists(CLOTH_ATLAS.key)) scene.load.image(CLOTH_ATLAS.key, clothAtlasUrl(base));
}
/** Registers the 60 grid frames once on the pre-baked atlas (no canvas work). Null if the atlas is unavailable. */
export function ensureClothAtlas(scene: Phaser.Scene): string | null {
  const t = scene.textures; if (!t.exists(CLOTH_ATLAS.key)) return null;
  const tex = t.get(CLOTH_ATLAS.key);
   if (!tex.has('0')) for (let i = 0; i < FRAMES; i++) tex.add(String(i), 0, (i % COLS) * FW, Math.floor(i / COLS) * FH, FW, FH);
  return CLOTH_ATLAS.key;
}
/** Deterministic, allocation-free per-flag frame offset so neighbouring flags are not in lockstep. */
export const clothPhaseOffset = (id: number) => ((id * 37 + 11) % FRAMES + FRAMES) % FRAMES;
export const clothFrameAt = (now: number, id: number) => (Math.floor(now / CLOTH_FPS_MS) + clothPhaseOffset(id)) % FRAMES;

/** Animated cloth budget; further visible flags show a static frame (never a bare pole). */
export const MAX_ANIMATED_CLOTHS = 32;
/** Hard cap on pooled cloth images (only visible flags are pooled; others are evicted). */
export const MAX_POOLED_CLOTHS = LOT_COUNT;
/** Screen-space bbox of plaza + mast + cloth around anchor (cx, cy) at scale s; allocation-free. */
export function flagIntersects(cx: number, cy: number, s: number, vx: number, vy: number, vw: number, vh: number) {
  const x0 = cx - FLAG_CX * s, x1 = cx + (FLAG_W - FLAG_CX) * s, y0 = cy - (FLAG_ANCHOR_Y + 2) * s, y1 = cy + (FLAG_H - FLAG_ANCHOR_Y) * s;
  return x1 >= vx && x0 <= vx + vw && y1 >= vy && y0 <= vy + vh;
}
/** Hoist-top y offset from the anchor (source px) for a hoist fraction; hoist edge rides the fixed mast x. */
export function clothHoistY(hoist: number) {
  const lowest = FLAG_POLE_BASE_Y - 1.2 * KV - CLOTH_H_M * KV;
  return CLOTH_ATTACH_Y + (1 - hoist) * (lowest - CLOTH_ATTACH_Y) - FLAG_ANCHOR_Y;
}
interface Cloth { img: Phaser.GameObjects.Image; s: number; hoist: number; anim: boolean }
/** Waving cloth for every placed, visible flag plot (built, or hoisting). Bounded pool, shared atlas. */
export class FlagPlots {
  private pool = new Map<number, Cloth>();
  private seen = new Set<number>();
  private frame = -1;
  constructor(private scene: Phaser.Scene, private U: number, private scaleOf: () => number) {}
  update(plots: readonly Plot[], now: number, view?: { x: number; y: number; width: number; height: number }) {
    const tick = Math.floor(now / CLOTH_FPS_MS), s = this.scaleOf(), seen = this.seen; seen.clear();
    let animated = 0; const key = ensureClothAtlas(this.scene);
    if (key) for (const p of plots) {
      if (!isFlagBuilding(p.buildingId) || (p.status !== 'built' && p.status !== 'building')) continue;
      const hoist = p.status === 'built' ? 1 : flagClothHoist((now - p.startedAt) / Math.max(1, p.endsAt - p.startedAt));
      if (hoist <= 0) continue;
      const cx = (p.x - p.y) * this.U, cy = (p.x + p.y + 2) * this.U / 2;
      if (view && !flagIntersects(cx, cy, s, view.x, view.y, view.width, view.height)) continue;
      let cl = this.pool.get(p.id);
      if (!cl) { if (this.pool.size >= MAX_POOLED_CLOTHS) continue;
        cl = { img: this.scene.add.image(0, 0, key, clothPhaseOffset(p.id)).setOrigin(CLOTH_ATLAS.originX / FW, CLOTH_ATLAS.originY / FH), s: -1, hoist: -1, anim: false }; this.pool.set(p.id, cl); }
      seen.add(p.id);
      if (cl.s !== s || cl.hoist !== hoist) { // geometry only on new/changed scale or hoist
        cl.img.setScale(s / RES).setPosition(cx + (CLOTH_ATTACH_X - FLAG_CX) * s, cy + clothHoistY(hoist) * s).setDepth(cy + 1);
        cl.s = s; cl.hoist = hoist;
      }
      const anim = animated < MAX_ANIMATED_CLOTHS; if (anim) animated++;
      const want = anim ? (tick + clothPhaseOffset(p.id)) % FRAMES : clothPhaseOffset(p.id);
      if (cl.img.frame.name !== String(want)) cl.img.setFrame(want);
      cl.anim = anim;
    }
    for (const [id, cl] of this.pool) if (!seen.has(id)) { cl.img.destroy(); this.pool.delete(id); }
    this.frame = tick % FRAMES;
  }
  get count() { return this.pool.size; }
  get animatedCount() { let n = 0; for (const c of this.pool.values()) if (c.anim) n++; return n; }
  get lastFrame() { return this.frame; }
  /** Call after scene.children.removeAll(true) or on shutdown. */
  reset() { for (const c of this.pool.values()) if (c.img.active) c.img.destroy(); this.pool.clear(); this.frame = -1; }
}
