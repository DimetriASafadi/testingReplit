import type { BuildingDef, Orientation } from './model';
import type { SprMeta } from './realart';
import type { WorkerRole } from './workers';
import { building } from './catalog';
import { rotateLotPoint } from './orientation';

/** Stages 0..7: 0 foundation/excavation, 1-5 rising structure, 6 roof closed, 7 handover (= exact final sprite). */
export const CONSTRUCTION_STAGES = 8;
export const constructionStageFor = (prog: number) => Math.min(CONSTRUCTION_STAGES - 1, Math.max(0, Math.floor(prog * CONSTRUCTION_STAGES)));
/** fraction of the real building height that is standing at a stage */
export const stageHeight = (stage: number) => [0, 0.2, 0.4, 0.58, 0.76, 0.9, 1, 1][Math.min(7, Math.max(0, stage))];
/** fraction of height (from the ground up) already finished (plaster/colour) */
export const stageFinish = (stage: number) => [0, 0, 0, 0.1, 0.28, 0.5, 0.78, 1][Math.min(7, Math.max(0, stage))];
/** Match the rendered building, not catalog floor counts or source-image scale. */
export const constructionCraneHeight = (renderedHeight:number,unit=1) =>
  Math.max(40*unit,Math.min(240*unit,renderedHeight+22*unit));
export const isFarmDef = (def: BuildingDef) => def.category === 'farm' || def.id === 'zoo';
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/**
 * How a building is staged. Every treatment derives ONLY from the selected building's exact final
 * sprite (builtKey(id, orientation)) plus procedural ground work sized to that sprite's own footprint.
 * No other building asset is ever drawn beneath a stage.
 */
export type ConstructionTreatment = 'grow' | 'landscape' | 'civic' | 'industrial' | 'structure';
const LANDSCAPE = new Set(['recreation_park']);
export function constructionTreatment(def: BuildingDef): ConstructionTreatment {
  if (isFarmDef(def)) return 'grow';
  if (LANDSCAPE.has(def.id)) return 'landscape';
  if (def.category === 'services' || def.id === 'municipality') return 'civic';
  if (def.category === 'industry' || def.category === 'equipment') return 'industrial';
  return 'structure';
}
export interface ConstructionPlan {
  treatment: ConstructionTreatment; stage: number;
  /** true only at handover: renderer must show the exact final texture itself */
  exactFinal: boolean;
  rise: number; finish: number; scaffold: boolean; openFrame: boolean; sheeting: boolean; materials: boolean;
  /** columns across the working floor (steel portal frames are wider-spaced) */
  frameBays: number;
}
export function constructionPlan(def: BuildingDef, stageIn: number): ConstructionPlan {
  const stage = Math.min(7, Math.max(0, Math.floor(stageIn))); const t = constructionTreatment(def);
  const ground = t === 'grow' || t === 'landscape';
  return {
    treatment: t, stage, exactFinal: stage >= 7,
    rise: ground ? stage / 7 : stageHeight(stage), finish: ground ? stage / 7 : stageFinish(stage),
    scaffold: !ground && stage >= 1 && stage <= 6,
    openFrame: !ground && stage >= 1 && stage <= 5,
    sheeting: t === 'civic' && stage >= 3 && stage <= 6,
    materials: !ground && stage <= 4,
    frameBays: t === 'industrial' ? 3 : def.floors >= 6 ? 5 : 4,
  };
}

/** Ground diamond of the sprite itself (measured manifest ground when present), centred at the anchor. */
export function footprint(meta: SprMeta) {
  const hw = meta.ground ? meta.ground.w / 2 : Math.min(meta.w * 0.3, 102);
  const hh = meta.ground ? meta.ground.h / 2 : hw * 0.5;
  return { cx: meta.w / 2, cy: meta.h * meta.ay, hw, hh };
}

/** Plot is 1.4 iso units at U=64 and SC=.88: half-diagonal ~102 sprite px. */
export function farmFootprint(meta: SprMeta) { const hw = meta.ground ? meta.ground.w / 2 : Math.min(meta.w * 0.47, 102); return { cx: meta.w / 2, cy: meta.h * meta.ay, hw, hh: hw * 0.5 }; }
const TREES = ['citrus', 'olive', 'palms', 'protective_trees', 'ornamental_trees', 'grapes'];
/** plant lattice in plot-local (u,v) in [-1,1]; shared by canvas stages and SiteAnimation */
export function farmLattice(id: string) {
  const tree = TREES.includes(id), herd = id === 'cattle' || id === 'zoo'; const spots: [number, number][] = [];
  const R = tree ? 3 : herd ? 3 : 6, C = tree ? 3 : herd ? 3 : 7;
  for (let r = 0; r < R; r++) for (let k = 0; k < C; k++) spots.push([-0.7 + 1.4 * k / (C - 1), -0.7 + 1.4 * r / (R - 1)]);
  return { tree, herd, rows: R, cols: C, spots, rx: tree ? 26 : herd ? 24 : 15 };
}

type Ctx = CanvasRenderingContext2D;
const mk = (w: number, h: number) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
const free = (cv: HTMLCanvasElement) => { cv.width = cv.height = 0; };
const diamond = (c: Ctx, cx: number, cy: number, hw: number, hh: number) => { c.beginPath(); c.moveTo(cx, cy - hh); c.lineTo(cx + hw, cy); c.lineTo(cx, cy + hh); c.lineTo(cx - hw, cy); c.closePath(); };

/** Procedural foundation sized to THIS sprite's ground diamond: excavation lip, slab, rebar starters. */
function slab(c: Ctx, cx: number, cy: number, hw: number, hh: number, rebar: boolean) {
  c.fillStyle = 'rgba(92,74,56,.55)'; diamond(c, cx, cy + 2, hw * 1.04, hh * 1.04); c.fill();
  c.fillStyle = 'rgba(158,152,140,.92)'; diamond(c, cx, cy, hw * .94, hh * .94); c.fill();
  c.strokeStyle = 'rgba(70,64,56,.55)'; c.lineWidth = 1.2; diamond(c, cx, cy, hw * .94, hh * .94); c.stroke();
  c.fillStyle = 'rgba(108,102,92,.85)'; c.beginPath(); c.moveTo(cx - hw * .94, cy); c.lineTo(cx, cy + hh * .94); c.lineTo(cx + hw * .94, cy); c.lineTo(cx + hw * .94, cy + 4); c.lineTo(cx, cy + hh * .94 + 4); c.lineTo(cx - hw * .94, cy + 4); c.closePath(); c.fill();
  if (!rebar) return;
  c.strokeStyle = 'rgba(96,58,36,.9)'; c.lineWidth = 1.1;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const u = -0.8 + i * 0.4, v = -0.8 + j * 0.4; const x = cx + (u - v) / 2 * hw * .94, y = cy + (u + v) / 2 * hh * .94; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 8); c.stroke(); }
}

/** Grey raw-concrete version of a region of the exact final sprite (same silhouette and openings). */
function rawConcrete(final: CanvasImageSource, meta: SprMeta, y0: number, y1: number, industrial: boolean) {
  const t = mk(meta.w, meta.h), tc = t.getContext('2d')!;
  tc.beginPath(); tc.rect(0, y0, meta.w, Math.max(0, y1 - y0)); tc.clip();
  tc.filter = 'grayscale(1) contrast(1.3) brightness(.82)'; tc.drawImage(final, 0, 0, meta.w, meta.h); tc.filter = 'none';
  tc.globalCompositeOperation = 'source-atop';
  tc.fillStyle = industrial ? 'rgba(122,128,132,.4)' : 'rgba(150,138,118,.4)'; tc.fillRect(0, 0, meta.w, meta.h);
  tc.fillStyle = 'rgba(30,26,22,.13)'; for (let y = y0 + 5; y < y1; y += 7) tc.fillRect(0, y, meta.w, 1);
  return t;
}

export function constructionCanvas(final: CanvasImageSource, meta: SprMeta, def: BuildingDef, stageIn: number, _orientation: Orientation) {
  const plan = constructionPlan(def, stageIn); const stage = plan.stage;
  const cv = mk(meta.w, meta.h); const c = cv.getContext('2d')!;
  if (plan.exactFinal) { c.drawImage(final, 0, 0, meta.w, meta.h); return cv; }
  const { cx, cy: ground, hw, hh } = footprint(meta);
  if (plan.treatment === 'grow') return growCanvas(cv, final, meta, def, stage);
  if (plan.treatment === 'landscape') return landscapeCanvas(cv, final, meta, stage);
  slab(c, cx, ground, hw, hh, stage <= 1);
  const industrial = plan.treatment === 'industrial';
  // The plinth band of the real building (its own ground silhouette) is cast at stage 0.
  const top = ground - hh; // ground-diamond back vertex
  if (stage === 0) {
    const p = rawConcrete(final, meta, top - 6, meta.h, industrial);
    c.globalAlpha = .9; c.drawImage(p, 0, 0); c.globalAlpha = 1; free(p);
    return cv;
  }
  // Heights measured from the building's own top (y=0) to its ground band.
  const span = Math.max(1, top);
  const cut = top - span * plan.rise;
  const yFin = Math.max(cut, top - span * plan.finish);
  const lvH = span / Math.max(1, def.floors);
  if (yFin > cut) {
    const t = rawConcrete(final, meta, cut, yFin, industrial); const tc = t.getContext('2d')!;
    tc.globalCompositeOperation = 'source-atop';
    for (let y = top - lvH; y > cut - 1; y -= lvH) { tc.fillStyle = 'rgba(205,198,182,.7)'; tc.fillRect(0, y - 2, meta.w, 3.5); tc.fillStyle = 'rgba(40,34,28,.28)'; tc.fillRect(0, y + 1.5, meta.w, 1.5); }
    if (plan.openFrame) { // leading floor is an open frame: columns stand, bays between are empty
      tc.globalCompositeOperation = 'destination-out'; const band = Math.min(lvH * 0.82, yFin - cut - 3);
      const n = plan.frameBays + 1, colW = Math.max(4, hw * (industrial ? .06 : .045));
      for (let i = 0; i < n - 1; i++) { const x0 = cx - hw * .85 + (i / (n - 1)) * hw * 1.7 + colW, x1 = cx - hw * .85 + ((i + 1) / (n - 1)) * hw * 1.7 - colW; if (band > 2) tc.fillRect(x0, cut + 3, x1 - x0, band); }
    }
    c.drawImage(t, 0, 0); free(t);
  }
  c.save(); c.beginPath(); c.rect(0, yFin, meta.w, meta.h - yFin); c.clip(); c.drawImage(final, 0, 0, meta.w, meta.h); c.restore();
  if (stage < 6) { // rebar starters along the standing top edge
    c.strokeStyle = industrial ? 'rgba(60,62,66,.9)' : 'rgba(96,58,36,.9)'; c.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { const x = cx + i * hw * .2; c.beginPath(); c.moveTo(x, cut + 2); c.lineTo(x, cut - 8); c.stroke(); }
  }
  if (plan.scaffold) { // scaffolding on the visible front faces of the real footprint
    const L = [cx - hw * .96, ground + 2], F = [cx, ground + hh * .96 + 2], R = [cx + hw * .96, ground + 2];
    const lv = Math.max(10, lvH); const height = ground - cut;
    c.strokeStyle = 'rgba(88,84,76,.9)'; c.lineWidth = 1.1;
    for (const p of [L, F, R]) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0], Math.max(2, p[1] - height - 10)); c.stroke(); }
    for (let k = 1; k * lv <= height + 1 && k < 16; k++) {
      const dy = k * lv; c.strokeStyle = '#a58d62'; c.lineWidth = 2; c.beginPath(); c.moveTo(L[0], L[1] - dy); c.lineTo(F[0], F[1] - dy); c.lineTo(R[0], R[1] - dy); c.stroke();
      c.strokeStyle = 'rgba(88,84,76,.75)'; c.lineWidth = .8; c.beginPath(); c.moveTo(L[0], L[1] - dy); c.lineTo(F[0], F[1] - dy + lv); c.moveTo(R[0], R[1] - dy); c.lineTo(F[0], F[1] - dy + lv); c.stroke();
    }
    if (plan.sheeting) { // civic: protective mesh over the finishing band, keeps silhouette visible
      const y0 = Math.max(cut, yFin - lvH * 1.5), h = Math.min(height, ground - y0);
      c.fillStyle = 'rgba(64,112,98,.32)';
      c.beginPath(); c.moveTo(L[0], L[1] - (ground - y0)); c.lineTo(F[0], F[1] - (ground - y0)); c.lineTo(F[0], F[1] - (ground - y0) + h * .6); c.lineTo(L[0], L[1] - (ground - y0) + h * .6); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(R[0], R[1] - (ground - y0)); c.lineTo(F[0], F[1] - (ground - y0)); c.lineTo(F[0], F[1] - (ground - y0) + h * .6); c.lineTo(R[0], R[1] - (ground - y0) + h * .6); c.closePath(); c.fill();
    }
  }
  if (plan.materials) { // stacked blocks / steel and a sand heap beside the front corner
    c.fillStyle = industrial ? '#7c8084' : '#a39d90'; for (let i = 0; i < 6; i++) c.fillRect(cx + hw * .45 + (i % 3) * 9, ground + hh * .7 - Math.floor(i / 3) * 5, 8, 4.5);
    c.fillStyle = '#c4a874'; c.beginPath(); c.ellipse(cx - hw * .45, ground + hh * .75, 14, 5, 0, Math.PI, 0); c.fill();
  }
  return cv;
}

/** Agricultural phases: 0-1 clear/plough, 2-3 sow/plant saplings, 4-6 irrigate+grow, 7 exact final. */
export type FarmPhase = 'plough' | 'plant' | 'grow' | 'final';
export const farmPhase = (stage: number): FarmPhase => stage >= 7 ? 'final' : stage >= 4 ? 'grow' : stage >= 2 ? 'plant' : 'plough';
/** y above which the final art is still hidden (tall sheds/canopies appear only near the end) */
export const farmRevealCap = (cy: number, hh: number, stage: number) => { const top = cy - hh; return stage < 4 ? top : top - top * Math.min(1, (stage - 3) / 3.2); };

/** Farms / zoo: soil clearing -> furrows -> saplings/fence posts -> parcel-local growth of the exact final art. No slabs, rebar or scaffolds. */
function growCanvas(cv: HTMLCanvasElement, final: CanvasImageSource, meta: SprMeta, def: BuildingDef, stage: number) {
  const c = cv.getContext('2d')!; const fp = farmFootprint(meta); const lat = farmLattice(def.id); const ph = farmPhase(stage);
  const pt = (u: number, v: number): [number, number] => [fp.cx + (u - v) / 2 * fp.hw, fp.cy + (u + v) / 2 * fp.hh];
  // cleared soil over the whole parcel (constant footprint every stage)
  c.fillStyle = lat.herd ? 'rgba(138,118,74,.6)' : 'rgba(122,92,64,.6)'; diamond(c, fp.cx, fp.cy, fp.hw * .96, fp.hh * .96); c.fill();
  c.lineCap = 'round';
  const done = stage === 0 ? 0.45 : 1; // plough front advances across the parcel
  if (lat.herd) { // pasture: fence line, water trough, feed rack
    c.strokeStyle = 'rgba(92,66,40,.85)'; c.lineWidth = 1.4; const n = 12;
    for (let i = 0; i <= n * done * (stage >= 1 ? 4 : 1) && i <= n * 4; i++) { const side = Math.floor(i / n), k = (i % n) / n; const cs: [number, number][] = [[-.9, -.9], [.9, -.9], [.9, .9], [-.9, .9]]; const a0 = cs[side % 4], a1 = cs[(side + 1) % 4]; const [x, y] = pt(a0[0] + (a1[0] - a0[0]) * k, a0[1] + (a1[1] - a0[1]) * k); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 6); c.stroke(); }
    if (stage >= 2) { const [x, y] = pt(.55, .2); c.fillStyle = 'rgba(70,80,84,.9)'; c.fillRect(x - 9, y - 3, 18, 4); c.fillStyle = 'rgba(120,170,190,.85)'; c.fillRect(x - 8, y - 3, 16, 1.6); const [fx, fy] = pt(-.5, .3); c.fillStyle = 'rgba(196,170,96,.9)'; c.beginPath(); c.ellipse(fx, fy, 8, 3.5, 0, Math.PI, 0); c.fill(); }
    if (stage >= 3) { c.fillStyle = 'rgba(104,140,62,.55)'; for (const [u, v] of lat.spots) { const [x, y] = pt(u, v); c.beginPath(); c.ellipse(x, y, 10, 4.5, 0, 0, 7); c.fill(); } }
  } else if (lat.tree) {
    for (const [u, v] of lat.spots) { const [x, y] = pt(u, v); if ((u + .7) / 1.4 > done + .01) continue; c.fillStyle = 'rgba(58,40,28,.6)'; c.beginPath(); c.ellipse(x, y, 9, 4.2, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(150,118,84,.5)'; c.beginPath(); c.ellipse(x, y - 1, 6, 2.6, 0, 0, 7); c.fill();
      if (ph === 'plant' || ph === 'grow') { c.strokeStyle = 'rgba(96,70,44,.95)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - (ph === 'plant' ? 7 : 11)); c.stroke(); c.fillStyle = 'rgba(92,142,60,.95)'; c.beginPath(); c.ellipse(x, y - (ph === 'plant' ? 8 : 12), ph === 'plant' ? 3 : 4.5, 2.2, 0, 0, 7); c.fill(); } }
  } else for (let j = 0; j < lat.rows; j++) {
    const v = -0.82 + 1.64 * j / (lat.rows - 1); const [x0, y0] = pt(-0.86, v), [x1, y1] = pt(-0.86 + 1.72 * done, v);
    c.strokeStyle = 'rgba(52,36,24,.55)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y0 + 1.5); c.lineTo(x1, y1 + 1.5); c.stroke();
    c.strokeStyle = 'rgba(176,142,104,.55)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x0, y0 - 1); c.lineTo(x1, y1 - 1); c.stroke();
    if (ph === 'plant' || ph === 'grow') { c.fillStyle = 'rgba(104,156,64,.9)'; const n = stage === 2 ? 5 : 9; for (let k = 0; k < n; k++) { const [x, y] = pt(-0.8 + 1.6 * k / (n - 1), v); c.fillRect(x - 1, y - 3, 2, 3); } }
  }
  if (stage < 4) return cv; // planting phases never show any part of the final art (no early sheds)
  const g = (stage - 3) / 4; const t = mk(meta.w, meta.h); const tc = t.getContext('2d')!;
  lat.spots.forEach(([u, v], i) => { // parcel-local soft reveal around each plant spot, growing per stage
    const k = Math.min(1, g * 1.3 - hash(i, 0) * 0.25); if (k < 0.05) return;
    const [x, y] = pt(u, v); const rx = (fp.hw / (lat.cols - 0.6)) * (0.55 + 0.8 * k);
    tc.save(); tc.translate(x, y); tc.scale(1, 0.5);
    const gr = tc.createRadialGradient(0, 0, rx * 0.3, 0, 0, rx); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    tc.fillStyle = gr; tc.beginPath(); tc.arc(0, 0, rx, 0, 7); tc.fill(); tc.restore();
  });
  // grow upward from the soil: only the ground band, cap rises with stage (tall objects last)
  tc.save(); tc.translate(fp.cx, fp.cy); tc.scale(1, 0.5); tc.fillStyle = 'rgba(255,255,255,1)'; tc.globalAlpha = g * 0.6; tc.beginPath(); tc.arc(0, 0, fp.hw * 1.6, 0, 7); tc.fill(); tc.restore(); tc.globalAlpha = 1;
  tc.globalCompositeOperation = 'destination-out'; tc.fillRect(0, 0, meta.w, Math.max(0, farmRevealCap(fp.cy, fp.hh, stage)));
  tc.globalCompositeOperation = 'source-in'; tc.drawImage(final, 0, 0, meta.w, meta.h); c.drawImage(t, 0, 0); free(t);
  return cv;
}

/** Parks: graded ground first, then the park's own paths/planting spread outward from its centre. */
function landscapeCanvas(cv: HTMLCanvasElement, final: CanvasImageSource, meta: SprMeta, stage: number) {
  const c = cv.getContext('2d')!; const { cx, cy, hw, hh } = footprint(meta);
  c.fillStyle = 'rgba(150,126,96,.6)'; diamond(c, cx, cy, hw * .97, hh * .97); c.fill();
  c.strokeStyle = 'rgba(214,204,182,.7)'; c.setLineDash([5, 4]); c.lineWidth = 1.2; diamond(c, cx, cy, hw * .6, hh * .6); c.stroke(); c.setLineDash([]);
  if (stage === 0) return cv;
  const k = stage / 7; const t = mk(meta.w, meta.h); const tc = t.getContext('2d')!;
  // ground-level layer of the real art (paths, lawns) spreads first; tall items only later
  tc.save(); tc.translate(cx, cy); tc.scale(1, .5);
  const r = hw * 2 * Math.min(1, .25 + k * .85); const gr = tc.createRadialGradient(0, 0, r * .55, 0, 0, r);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); tc.fillStyle = gr; tc.beginPath(); tc.arc(0, 0, r, 0, 7); tc.fill(); tc.restore();
  const capY = cy - hh - (cy - hh) * Math.max(0, (k - .3) / .7);
  tc.globalCompositeOperation = 'destination-out'; tc.fillRect(0, 0, meta.w, Math.max(0, capY));
  tc.globalCompositeOperation = 'source-in'; tc.drawImage(final, 0, 0, meta.w, meta.h); c.drawImage(t, 0, 0); free(t);
  return cv;
}

const TREE_IDS = ['citrus', 'olive', 'palms', 'protective_trees', 'ornamental_trees', 'grapes'];
/** Land crew role: plough/hoe -> sow/plant -> water; harvest/pick ONLY for a completed, income-ready farm. */
export function landCrewRole(id: string, building: boolean, progress: number, ready: boolean, i: number): WorkerRole {
  const herd = id === 'cattle' || id === 'zoo';
  if (building) { const ph = farmPhase(constructionStageFor(progress)); if (ph === 'plough') return 'hoe'; if (ph === 'plant') return herd || id === 'recreation_park' ? (i % 2 ? 'hoe' : 'carry') : (i % 2 ? 'water' : 'sow'); return i % 2 && !herd ? 'hoe' : 'water'; }
  if (herd) return 'water';
  if (ready) return TREE_IDS.includes(id) ? 'pick' : 'harvest';
  return 'water';
}
/** project uses the land crew (no crane, no block piles) */
export const usesLandCrew = (id: string) => { const t = constructionTreatment(building(id)); return t === 'grow' || t === 'landscape'; };

/** Lot is 1.4 iso units (half 0.7). Keep worker feet/tools this far inside the kerb. */
export const LAND_CLEARANCE = 0.1;
/** Land-route half-extent in lot units, from the RENDERED ground diamond (ground.w * builtScale) and iso unit;
 *  independent of the source raster resolution. Clamped to the plot minus clearance. */
export function landRouteRadius(meta: SprMeta, scale: number, unitX: number) {
  const gw = meta.ground ? meta.ground.w : Math.min(meta.w * 0.94, 204);
  return Math.max(0.36, Math.min(0.7 - LAND_CLEARANCE, gw * scale / (4 * unitX)));
}
/** plot-local (u,v) in [-1,1] -> world lot coords, in the chosen orientation */
export function landPoint(px: number, py: number, u: number, v: number, R: number, o: Orientation): [number, number] {
  const cu = Math.max(-1, Math.min(1, u)), cv = Math.max(-1, Math.min(1, v)); const q = rotateLotPoint([cu * R, cv * R], o);
  return [px + 1 + q[0], py + 1 + q[1]];
}
/** Crop zig-zag (row by row) and tree/herd spot visits in plot-local (u,v); shared by SiteAnimation and tests. */
export function cropRowPoint(rows: number, now: number, i: number, ready: boolean): [number, number] {
  const row = (Math.floor(now / 6000) + i * 2) % rows; const ph = (now / 6000) % 1; const k = row % 2 ? 1 - ph : ph;
  const rowV = -0.82 + 1.64 * row / (rows - 1); const off = i ? 0.1 : -0.06;
  return ready ? [-0.5 + (i % 2) * 0.9, rowV] : [-0.8 + k * 1.6, rowV + off];
}
export const spotVisit = (s: [number, number]): [number, number] => [s[0] + 0.18, s[1] + 0.2];
