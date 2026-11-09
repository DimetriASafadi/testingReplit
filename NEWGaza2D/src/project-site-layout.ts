// Pure (Phaser/DOM-free) metadata and helpers for the bespoke neighbourhood-project sites.
// Water network ('water'), sewer network ('housing'), electricity network ('power') and the
// large neighbourhood park ('park'). Asset metadata is MEASURED by art-tools/project-sites.mjs
// (ground diamond reprojected to the game's 2:1 plane); do not hand-edit origins.

export const LOT_PX = 64; // same as art.ts U; duplicated so this module stays import-free
export const BESPOKE_PROJECTS = ['water', 'housing', 'power', 'park'] as const;
export type BespokeProject = typeof BESPOKE_PROJECTS[number];
export const isBespokeProject = (id: string): id is BespokeProject => (BESPOKE_PROJECTS as readonly string[]).includes(id);

/** ox/oy = ground-diamond centre (fraction of frame); hw = diamond half-width / frame width. */
export interface SiteArt { key: string; file: string; w: number; h: number; ox: number; oy: number; hw: number }
const a = (key: string, file: string, w: number, h: number, ox: number, oy: number, hw: number): SiteArt => ({ key, file, w, h, ox, oy, hw });
export const PROJECT_SITE_ART: Record<BespokeProject, { build: SiteArt; done: SiteArt }> = {
  water: { build: a('proj:water:build', 'proj_water_build.webp', 340, 169, .4987, .4337, .4947), done: a('proj:water:done', 'proj_water_done.webp', 340, 238, .4993, .633, .494) },
  housing: { build: a('proj:sewer:build', 'proj_sewer_build.webp', 340, 184, .4993, .4223, .494), done: a('proj:sewer:done', 'proj_sewer_done.webp', 340, 217, .4995, .5221, .4954) },
  power: { build: a('proj:power:build', 'proj_power_build.webp', 340, 171, .4993, .4543, .494), done: a('proj:power:done', 'proj_power_done.webp', 340, 238, .4993, .6121, .4926) },
  park: { build: a('proj:park:build', 'proj_park_build.webp', 560, 298, .5, .4904, .4947), done: a('proj:park:done', 'proj_park_done.webp', 560, 294, .5, .4858, .4947) },
};
/** Park animation anchors as fractions of the finished park frame (measured from the master). */
export const PARK_FX = {
  fountain: [.5007, .5102] as const,
  swing: [.5193, .229] as const,
  /** Paved fountain ring front arc + east path; nothing in the art stands in front of it. */
  walk: [[.413, .5492], [.4396, .5881], [.5007, .602], [.5618, .5881], [.6042, .5659], [.6547, .577], [.7078, .5464]] as [number, number][],
};

export interface SiteSlot { id: string; lx: number; ly: number; size: number }
/** Campus footprint (lot units, diamond side). Civic campuses are larger in LAND, not taller art. */
export const SITE_SIZE: Record<string, number> = { water: 2.4, housing: 2.4, power: 2.4, services: 3.6, commerce: 3.8, park: 5.6 };
/** Civic building core size (lots) at the same physical scale as plot buildings (2-lot parcel art). */
export const CIVIC_CORE: Record<string, number> = { services: 2.25, commerce: 2.15 };
const ROW = ['water', 'housing', 'power', 'services', 'commerce'];
const GAP = 1.2, LINK_CLEAR = .9;
/** Compacted-sand access widths (half-widths, lots). */
export const SPINE_HALF = .32, DRIVE_HALF = .24;
export interface AccessSeg { kind: 'link' | 'spine' | 'drive' | 'branch'; to: string; a: [number, number]; b: [number, number]; half: number }
/** parkRoadEnd = exact east end of the roadY avenue feeding the park; parkGate = park west-edge entrance. */
export interface SiteLayout { slots: SiteSlot[]; spineLy: number; linkX: number; roadEnd: [number, number]; parkRoadEnd: [number, number]; parkGate: [number, number]; segs: AccessSeg[] }
const layoutCache = new Map<string, SiteLayout>();
/** Park branch: clearance between the avenue end (max+.4) and the park's west edge. */
export const PARK_APPROACH = 1.2;
/**
 * Neighbourhood park on the dry EAST outskirt (positive lx, screen right of the city), centred on the
 * real roadY avenue nearest mid-city so its own straight branch leaves that avenue's exact end.
 */
export function parkSlot(max: number, roadY: readonly number[] = [max / 2]) {
  const ys = roadY.filter(y => y > 3 && y < max - 3);
  const y = (ys.length ? ys : [max / 2]).slice().sort((p, q) => Math.abs(p - max * .5) - Math.abs(q - max * .5))[0];
  const h = SITE_SIZE.park / 2;
  const slot: SiteSlot = { id: 'park', lx: max + .4 + PARK_APPROACH + h, ly: y, size: SITE_SIZE.park };
  return { slot, roadEnd: [max + .4, y] as [number, number], gate: [slot.lx - h, y] as [number, number] };
}
/** Exclusion band (ly) around the park that east-side tents/fringe must leave clear. */
export const PARK_CLEAR = .9;
/**
 * Shared exterior tent placement (lot coords). Coastal camps sit east (lx>=max+3.5); any tent whose
 * row falls inside the park band is deterministically moved to just outside the band, further east,
 * so its westward walk to the city passes beside (never through) the park.
 */
export function tentSpot(i: number, max: number, count = 28, coastal = false, roadY?: readonly number[]): [number, number] {
  const t = (i + 1) / (count + 1);
  if (!coastal) return i % 2 ? [-3.5 - (i % 3) * 1.6, t * max] : [t * max, -4 - (i % 3) * 1.4];
  const ly = t * max, x = max + 3.5 + (i % 3) * 1.6;
  if (!roadY) return [x, ly];
  const p = parkSlot(max, roadY).slot, lo = p.ly - p.size / 2 - PARK_CLEAR, hi = p.ly + p.size / 2 + PARK_CLEAR;
  if (ly <= lo - .5 || ly >= hi + .5) return [x, ly];
  const below = ly < p.ly;
  return [p.lx + p.size / 2 + 1.1 + (i % 3) * 1.2, below ? lo - .1 - (i % 2) * .6 : hi + .1 + (i % 2) * .6];
}
/** Is an east-fringe decoration rectangle clear of the park footprint (+clearance)? */
export function clearOfPark(max: number, roadY: readonly number[], x0: number, y0: number, x1: number, y1: number) {
  const p = parkSlot(max, roadY).slot, h = p.size / 2 + PARK_CLEAR;
  return x1 < p.lx - h || x0 > p.lx + h || y1 < p.ly - h || y0 > p.ly + h;
}
/**
 * Off-grid campuses south of the buildable grid. One compacted-sand service spine (constant ly)
 * runs south of the utility/civic row; a single link joins it to the EXACT end of a real city
 * avenue (roadX at ly=max+.4). Each campus gets a short driveway to its front (south) edge. The park
 * is independent: east outskirt, own 'branch' from the nearest roadY avenue end to its west gate.
 */
export function siteLayout(max: number, roadX: readonly number[] = [max / 2], roadY?: readonly number[]): SiteLayout {
  const ck = max + ':' + roadX.join(',') + ':' + (roadY ?? []).join(','); const hit = layoutCache.get(ck); if (hit) return hit;
  const sz = ROW.map(id => SITE_SIZE[id]);
  const left = sz[0] + sz[1] + sz[2] + 2 * GAP, right = sz[3] + sz[4] + GAP;
  const ok = (x: number) => x - LINK_CLEAR - left >= .6 && x + LINK_CLEAR + right <= max + 3;
  const linkX = roadX.filter(x => x > 0 && ok(x)).sort((p, q) => Math.abs(p - max * .55) - Math.abs(q - max * .55))[0] ?? Math.max(...roadX);
  const B = max + 4.7, spineLy = B + .35 + .9;
  const slots: SiteSlot[] = []; let x = linkX - LINK_CLEAR - left;
  ROW.forEach((id, i) => { if (i === 3) x = linkX + LINK_CLEAR; slots.push({ id, lx: x + sz[i] / 2, ly: B - sz[i] / 2, size: sz[i] }); x += sz[i] + GAP; });
  const pk = parkSlot(max, roadY);
  // Join actual perimeter-road centres, including rectangular district layouts.
  // The former max+.4 endpoints left a gap once the decorative stubs were removed.
  pk.roadEnd[0]=Math.max(...roadX);
  slots.push(pk.slot);
  const roadEnd: [number, number] = [linkX, roadY?.length ? Math.max(...roadY) : max + .4];
  const x0 = slots[0].lx - .3, x1 = slots[4].lx + .3;
  const segs: AccessSeg[] = [
    { kind: 'link', to: 'road', a: roadEnd, b: [linkX, spineLy], half: SPINE_HALF },
    { kind: 'spine', to: 'spine', a: [x0, spineLy], b: [x1, spineLy], half: SPINE_HALF },
    ...slots.filter(s => s.id !== 'park').map(s => ({ kind: 'drive' as const, to: s.id, a: [s.lx, spineLy] as [number, number], b: [s.lx, s.ly + s.size / 2] as [number, number], half: DRIVE_HALF })),
    { kind: 'branch', to: 'park', a: pk.roadEnd, b: pk.gate, half: SPINE_HALF },
  ];
  const out = { slots, spineLy, linkX, roadEnd, parkRoadEnd: pk.roadEnd, parkGate: pk.gate, segs }; layoutCache.set(ck, out); return out;
}
export function projectSiteLayout(max: number, roadX?: readonly number[], roadY?: readonly number[]): SiteSlot[] { return siteLayout(max, roadX, roadY).slots; }
export const ACCESS_PROJECT_IDS=['water','housing','power','park','services','commerce'] as const;
/** Only shared portions needed by started projects are paved. Idle drives stay sand.
 * Derive from saved status, so reloading needs neither a new save field nor a raster. */
export function pavedAccessSegments(layout:SiteLayout,views:string):AccessSeg[]{
  const active=new Set(ACCESS_PROJECT_IDS.filter((_,i)=>views[i]&&views[i]!=='i'));
  const out=layout.segs.filter(s=>(s.kind==='drive'||s.kind==='branch')&&active.has(s.to as typeof ACCESS_PROJECT_IDS[number]));
  const campus=layout.slots.filter(s=>s.id!=='park'&&active.has(s.id as typeof ACCESS_PROJECT_IDS[number]));
  if(campus.length){
    const link=layout.segs.find(s=>s.kind==='link');if(link)out.push(link);
    const xs=[layout.linkX,...campus.map(s=>s.lx)],lo=Math.min(...xs),hi=Math.max(...xs);
    if(hi>lo)out.push({kind:'spine',to:'spine',a:[lo,layout.spineLy],b:[hi,layout.spineLy],half:SPINE_HALF});
  }
  return out;
}
export const slotsOverlap = (p: SiteSlot, q: SiteSlot, margin = .5) =>
  Math.abs(p.lx - q.lx) < (p.size + q.size) / 2 + margin && Math.abs(p.ly - q.ly) < (p.size + q.size) / 2 + margin;
/** Does an axis-aligned access segment (with half-width) intrude into a slot footprint? */
export function segHitsSlot(seg: AccessSeg, s: SiteSlot, margin = 0) {
  const h = s.size / 2 + margin;
  const sx0 = Math.min(seg.a[0], seg.b[0]) - seg.half, sx1 = Math.max(seg.a[0], seg.b[0]) + seg.half;
  const sy0 = Math.min(seg.a[1], seg.b[1]) - seg.half, sy1 = Math.max(seg.a[1], seg.b[1]) + seg.half;
  return sx1 > s.lx - h && sx0 < s.lx + h && sy1 > s.ly - h && sy0 < s.ly + h;
}
/** Label anchor (lot coords): campuses just south of the spine beside their driveway; the park label sits
 *  off its south-west (screen bottom-left) edge, away from its west gate/branch. */
export function siteLabelAt(l: SiteLayout, id: string): [number, number] {
  const s = l.slots.find(q => q.id === id)!;
  return id === 'park' ? [s.lx, s.ly + s.size / 2 + .55] : [s.lx + .55, l.spineLy + SPINE_HALF + .45];
}

/** Flag pole (DistrictLife) at [max+1.2,-1.4]: its own small pad + short driveway to the NEAREST real
 *  avenue end on that edge (roadY line ends at lx=max+.4). Independent of the campus spine. */
export const FLAG_PAD = 1.1;
export function flagAccess(max: number, roadY: readonly number[]) {
  const flag: [number, number] = [max + 1.2, -1.4];
  const y = [...roadY].sort((p, q) => Math.abs(p - flag[1]) - Math.abs(q - flag[1]))[0];
  const roadEnd: [number, number] = [max + .4, y];
  const pad: SiteSlot = { id: 'flag', lx: flag[0], ly: flag[1], size: FLAG_PAD };
  const segs: AccessSeg[] = [{ kind: 'link', to: 'road', a: roadEnd, b: [flag[0], y], half: DRIVE_HALF }];
  const edge = y > flag[1] ? flag[1] + FLAG_PAD / 2 : flag[1] - FLAG_PAD / 2;
  if (Math.abs(y - flag[1]) > FLAG_PAD / 2) segs.push({ kind: 'drive', to: 'flag', a: [flag[0], y], b: [flag[0], edge], half: DRIVE_HALF });
  return { flag, pad, roadEnd, segs };
}
/** Campus ground bake: half-res, bounded to campus+access footprints (never city-sized). */
export const ACCESS_RES = .5;
const boundsOf = (pts: [number, number][], pad: number) => {
  const xs = pts.map(([a, b]) => (a - b) * LOT_PX), ys = pts.map(([a, b]) => (a + b) * LOT_PX / 2);
  const X0 = Math.min(...xs) - pad, Y0 = Math.min(...ys) - pad;
  const W = Math.ceil((Math.max(...xs) + pad - X0) * ACCESS_RES), H = Math.ceil((Math.max(...ys) + pad - Y0) * ACCESS_RES);
  return { X0, Y0, W, H, bytes: W * H * 4 };
};
const corners = (s: { lx: number; ly: number; size: number }, k: number): [number, number][] => { const h = s.size / 2 + k; return [[s.lx - h, s.ly - h], [s.lx + h, s.ly + h], [s.lx + h, s.ly - h], [s.lx - h, s.ly + h]]; };
/** Main campus bake (utilities + civic + spine): the park has its own small bake (parkBakeBounds). */
export function accessBakeBounds(l: SiteLayout, extra: { lx: number; ly: number; size: number }[] = []) {
  const pts: [number, number][] = [];
  for (const s of [...l.slots.filter(s => s.id !== 'park'), ...extra]) pts.push(...corners(s, .4));
  pts.push(l.roadEnd);
  return boundsOf(pts, 8);
}
/** Separate small park pad + branch bake (east outskirt), half-res. */
export function parkBakeBounds(l: SiteLayout) {
  const p = l.slots.find(s => s.id === 'park')!;
  return boundsOf([...corners(p, .4), l.parkRoadEnd], 10);
}
/** 4 build stages: 0 excavation/foundation, 1 laying, 2 installing/raising, 3 commissioning. */
export const PROJECT_STAGES = 4;
export const projectStageFor = (f: number) => Math.min(PROJECT_STAGES - 1, Math.max(0, Math.floor(f * PROJECT_STAGES)));
export type SiteView = 'idle' | 'building' | 'done';
export const siteView = (status: string): SiteView => status === 'idle' ? 'idle' : status === 'building' ? 'building' : 'done';
export function projectSiteTexKey(id: BespokeProject, view: SiteView, stage: number) {
  return view === 'idle' ? '' : view === 'done' ? PROJECT_SITE_ART[id].done.key : `proj:${id}:stage:${stage}`;
}
/** Display scale so the art's ground diamond spans `size` lot units (2*size*U px wide). */
export const siteScale = (art: SiteArt, size: number) => (size * LOT_PX) / Math.max(1, art.hw * art.w);

/**
 * Per-project build plan: which part of the finished facility appears when.
 * u,v in [-1,1] diamond coords (u -> screen down-right, v -> down-left), r = ground radius
 * (fraction of half-diagonal), tall = rises from its base toward the frame top, from/to = stage window.
 */
export interface BuildZone { u: number; v: number; r: number; tall: boolean; from: number; to: number }
export const BUILD_PLAN: Record<BespokeProject, BuildZone[]> = {
  // pipes first, pump house next, elevated tank last
  water: [{ u: .35, v: .45, r: .5, tall: false, from: 1, to: 2 }, { u: .45, v: -.35, r: .45, tall: true, from: 2, to: 3 }, { u: -.35, v: -.1, r: .5, tall: true, from: 2, to: 4 }, { u: 0, v: 0, r: 1.1, tall: false, from: 3, to: 4 }],
  // trench + pipes, then manholes, then pump station
  housing: [{ u: -.1, v: .4, r: .55, tall: false, from: 1, to: 2 }, { u: -.45, v: -.2, r: .45, tall: false, from: 2, to: 3 }, { u: .3, v: -.35, r: .5, tall: true, from: 2, to: 4 }, { u: 0, v: 0, r: 1.1, tall: false, from: 3, to: 4 }],
  // fence/ground, transformers, then pylon raised
  power: [{ u: 0, v: .6, r: .55, tall: false, from: 1, to: 2 }, { u: -.2, v: .1, r: .5, tall: true, from: 1, to: 3 }, { u: .45, v: -.45, r: .45, tall: true, from: 2, to: 4 }, { u: 0, v: 0, r: 1.1, tall: true, from: 3, to: 4 }],
  // paths + fountain ring, lawns, then trees/pergola/playground
  park: [{ u: 0, v: 0, r: .45, tall: false, from: 1, to: 2 }, { u: .2, v: .55, r: .55, tall: false, from: 1, to: 3 }, { u: -.4, v: -.3, r: .6, tall: true, from: 2, to: 4 }, { u: 0, v: 0, r: 1.15, tall: true, from: 3, to: 4 }],
};
/** Reveal of a zone (0..1) at a stage; the final stage never fully completes (handover = done art). */
export const zoneReveal = (z: BuildZone, stage: number) => Math.max(0, Math.min(1, (stage + .85 - z.from) / Math.max(.5, z.to - z.from)));

/** Flag-pole build phases (DistrictLife): foundation, pole raising, cloth hoisting. */
export type FlagPhase = 'idle' | 'foundation' | 'pole' | 'hoist' | 'done';
export function flagPhase(f: number): FlagPhase {
  return f <= 0 ? 'idle' : f >= 1 ? 'done' : f < .4 ? 'foundation' : f < .75 ? 'pole' : 'hoist';
}
/** Pole height fraction standing (0..1) and cloth hoist fraction (0..1) for a build fraction. */
export function flagRig(f: number) {
  const ph = flagPhase(f);
  return { phase: ph, pole: ph === 'idle' || ph === 'foundation' ? 0 : ph === 'pole' ? (f - .4) / .35 : 1, cloth: ph === 'done' ? 1 : ph === 'hoist' ? (f - .75) / .25 : 0 };
}
/** Audio-only stand-in building ids so existing construction cues play for bespoke sites. */
export const PROJECT_AUDIO_BUILDING: Record<BespokeProject, string> = { water: 'water_treatment', housing: 'water_treatment', power: 'work', park: 'ornamental_trees' };
