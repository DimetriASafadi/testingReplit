// Runtime for bespoke neighbourhood-project sites (see project-site-layout.ts for pure data).
// Budget: 8 preloaded WebP sprites (<=560px), at most 12 composited stage canvases (built once,
// removed on reset), fixed pools: 3 crew + 1 motif per building site, 10 fountain drops,
// 5 park visitors, 1 swing child. Person frames are pre-warmed once; per frame only
// transforms/alpha/frame swaps happen.
import Phaser from 'phaser';
import { pavedAccessSegments } from './project-site-layout';
import { paintPavedAccess } from './project-access-render';
import { U } from './art';
import { WK_FOOT, WK_FRAMES, WK_H, WK_W, drawWorker } from './workers';
import { BESPOKE_PROJECTS, BUILD_PLAN, PARK_FX, PROJECT_SITE_ART, ACCESS_RES, accessBakeBounds, parkBakeBounds, siteLayout, type SiteLayout, projectSiteTexKey, projectStageFor, siteScale, siteView, zoneReveal, type BespokeProject, type SiteArt, type SiteSlot } from './project-site-layout';

export { isBespokeProject, projectSiteLayout, siteLayout, siteLabelAt } from './project-site-layout';
const V = 'proj-2';
const url = (f: string) => `${import.meta.env.BASE_URL}art/expansion/${f}?v=${V}`;
export function preloadProjectSites(scene: Phaser.Scene) {
  for (const p of Object.values(PROJECT_SITE_ART)) for (const art of [p.build, p.done])
    if (!scene.textures.exists(art.key)) scene.load.image(art.key, url(art.file));
}

const MAX_DROPS = 10, MAX_VISITORS = 5, MAX_CREW = 3;
const iso = (lx: number, ly: number) => ({ x: (lx - ly) * U, y: (lx + ly) * U / 2 });
interface StageMeta { ox: number; oy: number; hwPx: number }
interface Site { id: BespokeProject; slot: SiteSlot; img: Phaser.GameObjects.Image; key: string; crew: Phaser.GameObjects.Image[]; motif?: Phaser.GameObjects.Image }

export class ProjectSites {
  private sites = new Map<string, Site>();
  private stageTex = new Map<string, StageMeta>();
  private drops: Phaser.GameObjects.Image[] = [];
  private visitors: Phaser.GameObjects.Image[] = [];
  private swing?: Phaser.GameObjects.Image;
  private parkDone = false;
  private workerKeys: string[][] = []; private civilianKeys: string[][] = [];
  constructor(private scene: Phaser.Scene) {}

  /** Pre-warm bounded person frames (shared keys with DistrictLife): 3 worker + 5 civilian variants. */
  private warm() {
    if (this.workerKeys.length) return;
    const t = this.scene.textures;
    const make = (outfit: 'worker' | 'civilian', v: number) => Array.from({ length: WK_FRAMES }, (_, f) => {
      const key = `life:${outfit}:${v}:${f}`;
      if (!t.exists(key)) { const cv = document.createElement('canvas'); cv.width = WK_W; cv.height = WK_H; drawWorker(cv.getContext('2d')!, 'walk', f, v, outfit); t.addCanvas(key, cv); }
      return key;
    });
    for (let v = 0; v < 3; v++) this.workerKeys.push(make('worker', v));
    for (let v = 0; v < 5; v++) this.civilianKeys.push(make('civilian', v));
    const tex = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { if (!t.exists(key)) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); t.addCanvas(key, cv); } };
    tex('proj:drop', 6, 6, c => { c.fillStyle = 'rgba(214,236,244,.95)'; c.beginPath(); c.arc(3, 3, 2.4, 0, 7); c.fill(); });
    tex('proj:swing', 12, 26, c => { c.strokeStyle = '#3f4348'; c.lineWidth = 1; c.beginPath(); c.moveTo(3, 0); c.lineTo(3, 20); c.moveTo(9, 0); c.lineTo(9, 20); c.stroke();
      c.fillStyle = '#b8462a'; c.fillRect(1.5, 19.5, 9, 2.5); c.fillStyle = '#2f6f8f'; c.fillRect(4.2, 13.5, 3.6, 6); c.fillStyle = '#c99a72'; c.beginPath(); c.arc(6, 11.6, 2.3, 0, 7); c.fill(); c.fillStyle = '#3a2a1e'; c.fillRect(3.8, 9, 4.4, 1.8); });
    // construction motifs: pipe segment (water blue / sewer concrete), cable drum, sapling root ball
    const pipe = (key: string, body: string, rim: string) => tex(key, 40, 14, c => { c.fillStyle = 'rgba(20,14,8,.25)'; c.fillRect(4, 11, 34, 3); c.fillStyle = body; c.fillRect(4, 2, 30, 9); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(4, 3, 30, 2); c.fillStyle = rim; c.beginPath(); c.ellipse(35, 6.5, 3.5, 4.8, 0, 0, 7); c.fill(); c.fillStyle = '#2a2622'; c.beginPath(); c.ellipse(35, 6.5, 2, 3, 0, 0, 7); c.fill(); });
    pipe('proj:motif:water', '#2f6fa8', '#5d93c4'); pipe('proj:motif:housing', '#9b978e', '#c4c0b6');
    tex('proj:motif:power', 22, 22, c => { c.fillStyle = '#8a6239'; c.beginPath(); c.arc(11, 11, 10, 0, 7); c.fill(); c.fillStyle = '#1d1d1f'; c.beginPath(); c.arc(11, 11, 7, 0, 7); c.fill(); c.fillStyle = '#6b4b2b'; c.beginPath(); c.arc(11, 11, 2.6, 0, 7); c.fill(); c.strokeStyle = '#a57b4c'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(11, 1); c.lineTo(11, 21); c.moveTo(1, 11); c.lineTo(21, 11); c.stroke(); });
    tex('proj:motif:park', 18, 30, c => { c.fillStyle = '#8b6a43'; c.beginPath(); c.ellipse(9, 25, 6, 4, 0, 0, 7); c.fill(); c.fillStyle = '#5b4026'; c.fillRect(8.3, 10, 1.6, 14); c.fillStyle = '#4f8a3a'; c.beginPath(); c.ellipse(9, 9, 7, 7, 0, 0, 7); c.fill(); c.fillStyle = '#6faa4a'; c.beginPath(); c.ellipse(7, 7, 4, 4, 0, 0, 7); c.fill(); });
  }

  /** Works art + per-project progressive reveal of the finished facility (zones rise from their base). */
  private stageTexture(id: BespokeProject, stage: number) {
    const key = projectSiteTexKey(id, 'building', stage); const t = this.scene.textures;
    if (t.exists(key) && this.stageTex.has(key)) return key;
    const { build: ba, done: da } = PROJECT_SITE_ART[id];
    const b = t.get(ba.key).getSourceImage() as HTMLImageElement, d = t.get(da.key).getSourceImage() as HTMLImageElement;
    // Align both diamonds: finished art scaled to the works' diamond width, origins coincident.
    const hw = ba.hw * b.width, k = hw / (da.hw * d.width);
    const bx = ba.ox * b.width, by = ba.oy * b.height, dx = da.ox * d.width * k, dy = da.oy * d.height * k;
    const above = Math.ceil(Math.max(by, dy)), below = Math.ceil(Math.max(b.height - by, (d.height - da.oy * d.height) * k));
    const W = b.width, H = above + below, cx = bx, cy = above;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!;
    c.drawImage(b, cx - bx, cy - by);
    const m = document.createElement('canvas'); m.width = W; m.height = H; const mc = m.getContext('2d')!;
    mc.filter = 'blur(6px)'; mc.fillStyle = '#fff';
    let any = false;
    for (const z of BUILD_PLAN[id]) {
      const r = zoneReveal(z, stage); if (r <= 0) continue; any = true;
      const gx = cx + (z.u - z.v) * hw / 2, gy = cy + (z.u + z.v) * hw / 4, rx = z.r * hw * .55, ry = rx / 2;
      mc.globalAlpha = Math.min(1, .35 + r);
      mc.beginPath(); mc.ellipse(gx, gy, rx, ry, 0, 0, Math.PI * 2); mc.fill();
      const rise = z.tall ? gy * r : ry * 2 * r; // tall zones grow upward from their base
      mc.fillRect(gx - rx * .85, gy - rise, rx * 1.7, rise);
    }
    if (any) {
      mc.filter = 'none'; mc.globalAlpha = 1; mc.globalCompositeOperation = 'source-in';
      mc.drawImage(d, cx - dx, cy - dy, d.width * k, d.height * k);
      c.drawImage(m, 0, 0);
    }
    m.width = m.height = 0;
    if (t.exists(key)) t.remove(key);
    t.addCanvas(key, cv); this.stageTex.set(key, { ox: cx / W, oy: cy / H, hwPx: hw }); return key;
  }

  sync(max: number, projects: { id: string; status: string; startedAt: number; endsAt: number }[], now: number, roadX?: readonly number[], roadY?: readonly number[]) {
    this.warm();
    const full = siteLayout(max, roadX, roadY); const layout = full.slots;
    this.syncAccess(full, projects);
    // Legacy off-grid flag pad retired: the flag is a buildable plot (see flag-plot.ts).
    for (const id of BESPOKE_PROJECTS) {
      const ps = projects.find(p => p.id === id); const slot = layout.find(s => s.id === id)!;
      const view = siteView(ps?.status ?? 'idle');
      const f = ps && view === 'building' ? Phaser.Math.Clamp((now - ps.startedAt) / Math.max(1, ps.endsAt - ps.startedAt), 0, 1) : 0;
      const key = view === 'building' ? this.stageTexture(id, projectStageFor(f)) : projectSiteTexKey(id, view, 0);
      let s = this.sites.get(id);
      if (!key) { if (s) this.dropSite(s); continue; }
      if (!this.scene.textures.exists(key)) throw new Error(`Missing project artwork: ${key}`);
      const c = iso(slot.lx, slot.ly);
      if (!s) { s = { id, slot, img: this.scene.add.image(c.x, c.y, key).setDepth(c.y), key: '', crew: [] }; this.sites.set(id, s); }
      if (s.key !== key) {
        s.img.setTexture(key);
        const sm = this.stageTex.get(key);
        if (sm) s.img.setOrigin(sm.ox, sm.oy).setScale((slot.size * U) / sm.hwPx);
        else { const art: SiteArt = PROJECT_SITE_ART[id].done; s.img.setOrigin(art.ox, art.oy).setScale(siteScale(art, slot.size)); }
        s.key = key;
      }
      const building = view === 'building';
      while (s.crew.length < (building ? MAX_CREW : 0)) s.crew.push(this.scene.add.image(0, 0, this.workerKeys[s.crew.length][0]).setOrigin(.5, WK_FOOT / WK_H).setScale(.3));
      while (s.crew.length > (building ? MAX_CREW : 0)) s.crew.pop()!.destroy();
      if (building && !s.motif) s.motif = this.scene.add.image(c.x, c.y, `proj:motif:${id}`).setScale(.9);
      if (!building && s.motif) { s.motif.destroy(); s.motif = undefined; }
    }
    const park = this.sites.get('park'); const done = !!park && park.key === PROJECT_SITE_ART.park.done.key;
    if (done !== this.parkDone) { this.parkDone = done; this.setParkLife(done); }
  }

  private dropSite(s: Site) { s.img.destroy(); s.crew.forEach(c => c.destroy()); s.motif?.destroy(); this.sites.delete(s.id); }
  private setParkLife(on: boolean) {
    this.drops.forEach(d => d.destroy()); this.visitors.forEach(v => v.destroy()); this.swing?.destroy();
    this.drops = []; this.visitors = []; this.swing = undefined;
    if (!on) return;
    for (let i = 0; i < MAX_DROPS; i++) this.drops.push(this.scene.add.image(0, 0, 'proj:drop').setScale(.7));
    for (let i = 0; i < MAX_VISITORS; i++) this.visitors.push(this.scene.add.image(0, 0, this.civilianKeys[i % 5][0]).setOrigin(.5, WK_FOOT / WK_H).setScale(.26));
    this.swing = this.scene.add.image(0, 0, 'proj:swing').setOrigin(.5, 0).setScale(.8);
  }

  update(now: number) {
    for (const s of this.sites.values()) {
      const h = s.slot.size * .3;
      s.crew.forEach((w, i) => {
        const ph = (now / (4200 + i * 700) + i * .37) % 2, k = Phaser.Math.Easing.Sine.InOut(ph < 1 ? ph : 2 - ph);
        const ax = s.slot.lx - h + i * .3, ay = s.slot.ly + h - i * .25, bx = s.slot.lx + h * .4, by = s.slot.ly - h * .2 + i * .3;
        const p = iso(ax + (bx - ax) * k, ay + (by - ay) * k);
        const moving = Math.abs((ph < 1 ? ph : 2 - ph) - .5) < .44;
        w.setTexture(this.workerKeys[i][moving ? Math.floor(now / 120 + i * 3) % WK_FRAMES : 0]).setPosition(p.x, p.y).setDepth(s.img.y + 4 + i).setFlipX(ph >= 1);
      });
      const m = s.motif; if (!m) continue;
      const base = iso(s.slot.lx + h * .35, s.slot.ly + h * .55), cyc = (now % 6000) / 6000;
      if (s.id === 'water' || s.id === 'housing') { // pipe segment lowered into the trench, then reset
        const k = Math.min(1, cyc * 1.6); m.setPosition(base.x - 6 + k * 4, base.y - 26 * (1 - k)).setAlpha(cyc > .9 ? (1 - cyc) * 10 : 1).setAngle(-8);
      } else if (s.id === 'power') { m.setPosition(base.x, base.y - 8).setAngle((now / 14) % 360).setAlpha(1); } // cable drum paying out
      else { const k = Math.min(1, cyc * 1.4); m.setPosition(base.x, base.y - 18 * (1 - k)).setScale(.75 + .15 * k).setAlpha(cyc > .9 ? (1 - cyc) * 10 : 1); } // sapling set into its pit
      m.setDepth(s.img.y + 3);
    }
    const park = this.sites.get('park'); if (!park || !this.parkDone) return;
    const img = park.img, W = img.displayWidth, H = img.displayHeight, x0 = img.x - W * img.originX, y0 = img.y - H * img.originY;
    const fx = x0 + W * PARK_FX.fountain[0], fy = y0 + H * PARK_FX.fountain[1], sc = img.scaleX;
    this.drops.forEach((d, i) => { const t = (now / 1100 + i / MAX_DROPS) % 1, ang = i * 2.4;
      d.setPosition(fx + Math.cos(ang) * 9 * sc * t, fy - 12 * sc * Math.sin(Math.PI * t) + 2 * sc * t).setAlpha(.85 * (1 - t * .8)).setDepth(img.y + 2); });
    this.swing?.setPosition(x0 + W * PARK_FX.swing[0], y0 + H * PARK_FX.swing[1]).setAngle(Math.sin(now / 560) * 22).setDepth(img.y + 1);
    const loop = PARK_FX.walk, n = loop.length - 1;
    this.visitors.forEach((v, i) => {
      const ph = (now / 52000 + i / MAX_VISITORS) % 2, u = (ph < 1 ? ph : 2 - ph) * n, j = Math.min(n - 1, Math.floor(u)), f = u - j;
      const a = loop[j], b = loop[j + 1];
      const x = x0 + W * (a[0] + (b[0] - a[0]) * f), y = y0 + H * (a[1] + (b[1] - a[1]) * f);
      const dir = (b[0] - a[0]) * (ph < 1 ? 1 : -1);
      v.setTexture(this.civilianKeys[i % 5][Math.floor(now / 150 + i * 2) % WK_FRAMES]).setPosition(x, y).setDepth(img.y + 3).setFlipX(dir < 0);
    });
  }

  private access?: { key: string; ground: Phaser.GameObjects.Image; parkGround: Phaser.GameObjects.Image; props: Phaser.GameObjects.Image[]; texKeys: string[] };
  accessBakes = 0;
  /** Bake campus grounds + access roads (one half-res ground canvas, one props canvas per civic campus).
   *  Rebuilt ONLY when layout geometry or the civic/utility view set changes, never per frame or per stage. */
  private syncAccess(l: SiteLayout, projects: { id: string; status: string }[]) {
    const views = ['water', 'housing', 'power', 'park', 'services', 'commerce'].map(id => siteView(projects.find(p => p.id === id)?.status ?? 'idle')[0]).join('');
    const key = `${l.linkX}:${l.spineLy}:${l.slots.map(s => s.lx.toFixed(2) + '/' + s.ly.toFixed(2)).join(',')}:${l.parkRoadEnd.join(',')}>${l.parkGate.join(',')}:${views}`;
    if (this.access?.key === key) return;
    this.dropAccess(); this.accessBakes++;
    const bake = bakeAccess(l, views, this.accessBakes);
    const t = this.scene.textures, texKeys: string[] = [];
    const gk = `proj:access:${this.accessBakes}`; t.addCanvas(gk, bake.ground.cv); texKeys.push(gk);
    const ground = this.scene.add.image(bake.ground.x, bake.ground.y, gk).setOrigin(0, 0).setScale(1 / ACCESS_RES).setDepth(-7.9e5);
    const pb = bakePark(l, views[3]), pk = `proj:access:${this.accessBakes}:park`; t.addCanvas(pk, pb.cv); texKeys.push(pk);
    const parkGround = this.scene.add.image(pb.x, pb.y, pk).setOrigin(0, 0).setScale(1 / ACCESS_RES).setDepth(-7.9e5);
    const props = bake.props.map((p, i) => { const k = `proj:access:${this.accessBakes}:p${i}`; t.addCanvas(k, p.cv); texKeys.push(k); return this.scene.add.image(p.x, p.y, k).setOrigin(0, 0).setDepth(p.depth); });
    this.access = { key, ground, parkGround, props, texKeys };
  }
  private flag?: { key: string; img: Phaser.GameObjects.Image; tex: string };
  private dropFlag() { if (!this.flag) return; this.flag.img.destroy(); if (this.scene.textures.exists(this.flag.tex)) this.scene.textures.remove(this.flag.tex); this.flag = undefined; }
  private dropAccess() {
    if (!this.access) return;
    this.access.ground.destroy(); this.access.parkGround.destroy(); this.access.props.forEach(p => p.destroy());
    for (const k of this.access.texKeys) if (this.scene.textures.exists(k)) this.scene.textures.remove(k);
    this.access = undefined;
  }
  get accessInfo() { return this.access ? { key: this.access.key, bakes: this.accessBakes, textures: this.access.texKeys.length } : null; }
  /** Destroy all objects and composited stage textures (district switch / shutdown). Save data untouched. */
  reset() {
    this.dropAccess(); this.dropFlag();
    for (const s of [...this.sites.values()]) this.dropSite(s);
    this.setParkLife(false); this.parkDone = false;
    for (const k of this.stageTex.keys()) if (this.scene.textures.exists(k)) this.scene.textures.remove(k);
    this.stageTex.clear();
  }
  /** Debug snapshot (call on demand / throttled, not per frame). */
  snapshot(): { id: string; key: string; x: number; y: number; crew: number; motif: boolean }[] {
    const out = [...this.sites.values()].map(s => ({ id: s.id as string, key: s.key, x: Math.round(s.img.x), y: Math.round(s.img.y), crew: s.crew.length, motif: !!s.motif }));
    if (this.parkDone) out.push({ id: 'park-life', key: `drops:${this.drops.length},visitors:${this.visitors.length},swing:${this.swing ? 1 : 0}`, x: 0, y: 0, crew: 0, motif: false });
    return out;
  }
  get stageTextureCount() { return this.stageTex.size; }
}

type Pt = [number, number];
const seeded = (n: number) => () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };
/** Pure canvas bake of the access network and campus grounds (exported for budget tests). */
export function bakeAccess(l: SiteLayout, views: string, seed = 1) {
  const all = l.slots.filter(s => s.id !== 'park'), segsMain = l.segs.filter(g => g.kind !== 'branch');
  const { X0, Y0, W, H } = accessBakeBounds(l);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!;
  const P = (lx: number, ly: number): Pt => [((lx - ly) * U - X0) * ACCESS_RES, ((lx + ly) * U / 2 - Y0) * ACCESS_RES];
  const quad = (x0: number, y0: number, x1: number, y1: number) => { const q = [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)]; c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
  const r = seeded(seed * 7 + 11);
  const segBox = (s: { a: Pt; b: Pt; half: number; kind?:string }, grow = 0): [number, number, number, number] => [Math.min(s.a[0], s.b[0]) - s.half - grow, s.kind==='link'?s.a[1]+.35:Math.min(s.a[1], s.b[1]) - s.half - grow, Math.max(s.a[0], s.b[0]) + s.half + grow, Math.max(s.a[1], s.b[1]) + s.half + grow];
  // 1) campus pads: compacted earth, feathered edge (blurred), role tint
  const tint: Record<string, string> = { water: '#b9ab8e', housing: '#b3a68c', power: '#aea692', services: '#c9b995', commerce: '#b8ad98', park: '#b0a47f' };
  c.save(); c.filter = `blur(${Math.round(6 * ACCESS_RES * 2)}px)`;
  for (const s of all) { const h = s.size / 2 + .12; c.fillStyle = tint[s.id] ?? '#b5a88c'; c.globalAlpha = .9; quad(s.lx - h, s.ly - h, s.lx + h, s.ly + h); c.fill(); }
  // 2) compacted sand roads: soft shoulder first, then bed
  c.globalAlpha = .55; c.fillStyle = '#cbb894';
  for (const sg of segsMain) { const [a, b, x, y] = segBox(sg, .14); quad(a, b, x, y); c.fill(); }
  c.restore();
  c.fillStyle = '#d2c09a';
  for (const sg of segsMain) { const [a, b, x, y] = segBox(sg); quad(a, b, x, y); c.fill(); }
  // tyre ruts along road axes + gravel speckle (bounded count)
  c.strokeStyle = 'rgba(120,98,70,.28)'; c.lineWidth = 1.4;
  for (const sg of segsMain) for (const o of [-.4, .4]) {
    const v = sg.a[0] === sg.b[0]; const off = o * sg.half;
    const A = P(sg.a[0] + (v ? off : 0), sg.a[1] + (v ? 0 : off)), B = P(sg.b[0] + (v ? off : 0), sg.b[1] + (v ? 0 : off));
    c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
  }
  for (let i = 0; i < 900; i++) { const sg = segsMain[i % segsMain.length]; const [a, b, x, y] = segBox(sg, .1); const p = P(a + r() * (x - a), b + r() * (y - b));
    c.fillStyle = r() > .5 ? 'rgba(110,96,78,.35)' : 'rgba(236,224,198,.45)'; c.fillRect(p[0], p[1], 1 + r() * 1.5, 1); }
  paintPavedAccess(c,pavedAccessSegments(l,views).filter(s=>s.kind!=='branch'),P);
  // 3) role-specific ground dressing (flat; anything tall goes to the props canvases)
  const slot = (id: string) => all.find(s => s.id === id)!;
  const sv = slot('services'), sec = slot('commerce');
  const done = (id: string) => views['wahpsc'.indexOf({ water: 'w', housing: 'a', power: 'h', park: 'p', services: 's', commerce: 'c' }[id]!)] === 'd';
  // services forecourt paving + parking bays (front/south band)
  c.fillStyle = 'rgba(222,212,188,.95)'; quad(sv.lx - sv.size / 2 + .2, sv.ly + .55, sv.lx + sv.size / 2 - .2, sv.ly + sv.size / 2 - .05); c.fill();
  c.strokeStyle = 'rgba(160,148,124,.6)'; c.lineWidth = 1;
  for (let k = -1.5; k <= 1.5; k += .3) { const A = P(sv.lx + k, sv.ly + .55), B = P(sv.lx + k, sv.ly + sv.size / 2 - .05); if (Math.abs(k) < sv.size / 2 - .2) { c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); } }
  c.fillStyle = 'rgba(92,86,78,.85)'; quad(sv.lx + .45, sv.ly + .9, sv.lx + sv.size / 2 - .15, sv.ly + sv.size / 2 - .1); c.fill();
  c.strokeStyle = 'rgba(236,230,214,.85)'; c.lineWidth = 1.2;
  for (let k = .45; k <= sv.size / 2 - .1; k += .38) { const A = P(sv.lx + k, sv.ly + .9), B = P(sv.lx + k, sv.ly + sv.size / 2 - .1); c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); }
  // security: compacted yard + equipment bays + back/left boundary wall footing
  c.fillStyle = 'rgba(160,152,138,.9)'; quad(sec.lx - sec.size / 2 + .2, sec.ly + .7, sec.lx + sec.size / 2 - .2, sec.ly + sec.size / 2 - .2); c.fill();
  c.strokeStyle = 'rgba(236,230,214,.7)';
  for (let k = -sec.size / 2 + .3; k < sec.size / 2 - .5; k += .55) { const A = P(sec.lx + k, sec.ly + .75), B = P(sec.lx + k, sec.ly + 1.35); c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); }
  // utilities: sewer manhole line, water manifold trench, power gravel clearance pad
  const hs = slot('housing'), wt = slot('water'), pw = slot('power');
  for (let k = 0; k < 4; k++) { const p = P(hs.lx - .9 + k * .6, l.spineLy - .32 - .2); c.fillStyle = 'rgba(70,66,60,.85)'; c.beginPath(); c.ellipse(p[0], p[1], 5 * ACCESS_RES * 2, 2.5 * ACCESS_RES * 2, 0, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(47,111,168,.55)'; c.lineWidth = 2; { const A = P(wt.lx, wt.ly + wt.size / 2), B = P(wt.lx, l.spineLy - .32); c.beginPath(); c.moveTo(A[0] + 6, A[1]); c.lineTo(B[0] + 6, B[1]); c.stroke(); }
  c.fillStyle = 'rgba(140,136,128,.55)'; quad(pw.lx - pw.size / 2 - .25, pw.ly - pw.size / 2 - .25, pw.lx + pw.size / 2 + .25, pw.ly + pw.size / 2 + .25); c.fill();
  const ground = { cv, x: X0, y: Y0 };
  // 4) props canvases (full-res, small, in front of each civic core): only when the campus is finished
  const props: { cv: HTMLCanvasElement; x: number; y: number; depth: number }[] = [];
  const propCanvas = (s: SiteSlot, draw: (c: CanvasRenderingContext2D, p: (lx: number, ly: number) => Pt) => void) => {
    const h = s.size / 2, top = (s.lx + s.ly - 2 * h) * U / 2 - 70, left = (s.lx - s.ly - 2 * h) * U - 10;
    const w = Math.ceil(s.size * 2 * U + 20), ht = Math.ceil(s.size * U + 90);
    const pc = document.createElement('canvas'); pc.width = w; pc.height = ht; const x = pc.getContext('2d')!;
    draw(x, (lx, ly) => [(lx - ly) * U - left, (lx + ly) * U / 2 - top]);
    props.push({ cv: pc, x: left, y: top, depth: (s.lx + s.ly + h) * U / 2 + 1 });
  };
  const tree = (x: CanvasRenderingContext2D, [px, py]: Pt, k = 1) => {
    x.fillStyle = 'rgba(40,30,20,.22)'; x.beginPath(); x.ellipse(px + 8 * k, py + 2, 13 * k, 5 * k, 0, 0, 7); x.fill();
    x.fillStyle = '#6b4c30'; x.fillRect(px - 1.5 * k, py - 16 * k, 3 * k, 16 * k);
    for (const [dx, dy, rr, col] of [[0, -24, 11, '#4e7a3a'], [-5, -27, 7, '#6a9a48'], [5, -20, 7, '#3f6a30']] as const) { x.fillStyle = col; x.beginPath(); x.arc(px + dx * k, py + dy * k, rr * k, 0, 7); x.fill(); }
  };
  const bench = (x: CanvasRenderingContext2D, [px, py]: Pt) => { x.fillStyle = 'rgba(40,30,20,.25)'; x.fillRect(px - 9, py + 1, 18, 3); x.fillStyle = '#8a6a48'; x.fillRect(px - 9, py - 5, 18, 3); x.fillStyle = '#5a4630'; x.fillRect(px - 8, py - 2, 2, 4); x.fillRect(px + 6, py - 2, 2, 4); };
  const vehicle = (x: CanvasRenderingContext2D, [px, py]: Pt, body: string) => {
    x.fillStyle = 'rgba(30,24,18,.3)'; x.beginPath(); x.ellipse(px + 3, py + 3, 15, 6, 0, 0, 7); x.fill();
    x.fillStyle = body; x.beginPath(); x.moveTo(px - 14, py - 2); x.lineTo(px, py - 9); x.lineTo(px + 14, py - 2); x.lineTo(px, py + 5); x.closePath(); x.fill();
    x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.moveTo(px - 14, py - 2); x.lineTo(px, py + 5); x.lineTo(px, py + 9); x.lineTo(px - 14, py + 2); x.closePath(); x.fill();
    x.fillStyle = 'rgba(60,80,96,.85)'; x.beginPath(); x.moveTo(px - 5, py - 7); x.lineTo(px + 2, py - 10); x.lineTo(px + 7, py - 7); x.lineTo(px, py - 4); x.closePath(); x.fill();
  };
  if (done('services')) propCanvas(sv, (x, p) => {
    const h = sv.size / 2;
    tree(x, p(sv.lx - h + .35, sv.ly + h - .35)); tree(x, p(sv.lx - h + .35, sv.ly + .7), .85); tree(x, p(sv.lx - .25, sv.ly + h - .3), .9);
    bench(x, p(sv.lx - .7, sv.ly + h - .55)); bench(x, p(sv.lx - h + .7, sv.ly + 1.1));
    vehicle(x, p(sv.lx + .62, sv.ly + h - .45), '#e8e2d6'); vehicle(x, p(sv.lx + 1.38, sv.ly + h - .45), '#7a8a96');
  });
  if (views[5] !== 'i') propCanvas(sec, (x, p) => {
    const h = sec.size / 2 - .08, gate0 = -.45, gate1 = .45, built = done('commerce');
    // perimeter wall: front (south) + east/west sides, gate opening on the driveway axis
    const wall = (a: Pt, b: Pt, hgt: number) => { x.fillStyle = '#d8cdb7'; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(b[0], b[1] - hgt); x.lineTo(a[0], a[1] - hgt); x.closePath(); x.fill(); x.strokeStyle = 'rgba(80,70,58,.6)'; x.lineWidth = 1; x.stroke(); x.fillStyle = '#efe6d2'; x.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]) - hgt - 1, Math.abs(b[0] - a[0]), 1.5); };
    const H = built ? 9 : 4;
    wall(p(sec.lx - h, sec.ly + .4), p(sec.lx - h, sec.ly + h), H);
    wall(p(sec.lx - h, sec.ly + h), p(sec.lx + gate0, sec.ly + h), H);
    wall(p(sec.lx + gate1, sec.ly + h), p(sec.lx + h, sec.ly + h), H);
    wall(p(sec.lx + h, sec.ly + h), p(sec.lx + h, sec.ly + .4), H);
    if (!built) return;
    // gate posts + barrier arm + guard booth
    for (const g of [gate0, gate1]) { const q = p(sec.lx + g, sec.ly + h); x.fillStyle = '#9e9384'; x.fillRect(q[0] - 2, q[1] - 14, 4, 14); }
    { const a = p(sec.lx + gate0, sec.ly + h), b = p(sec.lx + gate1, sec.ly + h); x.strokeStyle = '#c23a2a'; x.lineWidth = 2; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(a[0], a[1] - 8); x.lineTo(b[0], b[1] - 8); x.stroke(); x.setLineDash([]); }
    { const q = p(sec.lx + gate1 + .3, sec.ly + h - .3); x.fillStyle = '#cfc4ae'; x.fillRect(q[0] - 6, q[1] - 14, 12, 14); x.fillStyle = '#5d7486'; x.fillRect(q[0] - 4, q[1] - 11, 8, 4); x.fillStyle = '#8e8270'; x.fillRect(q[0] - 7, q[1] - 16, 14, 2.5); }
    // Palestinian flag on the forecourt mast (civil station)
    { const q = p(sec.lx - h + .45, sec.ly + h - .45); x.fillStyle = '#c9c6bf'; x.fillRect(q[0] - 1, q[1] - 46, 2, 46);
      const fx = q[0] + 1, fy = q[1] - 46; x.fillStyle = '#111'; x.fillRect(fx, fy, 16, 3.3); x.fillStyle = '#f2efe6'; x.fillRect(fx, fy + 3.3, 16, 3.3); x.fillStyle = '#1f7a3a'; x.fillRect(fx, fy + 6.6, 16, 3.4); x.fillStyle = '#c8202a'; x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + 6, fy + 5); x.lineTo(fx, fy + 10); x.closePath(); x.fill(); }
    // equipment parking: two civil patrol pickups + a water-tender (unbranded)
    vehicle(x, p(sec.lx - 1, sec.ly + 1.05), '#e9e6de'); vehicle(x, p(sec.lx - .45, sec.ly + 1.05), '#e9e6de'); vehicle(x, p(sec.lx + 1.1, sec.ly + 1.05), '#8a9aa6');
  });
  return { ground, props };
}
/** Small separate park pad + its own sand branch from the roadY avenue end to the west gate (half-res). */
export function bakePark(l: SiteLayout, view: string) {
  const { X0, Y0, W, H } = parkBakeBounds(l), p = l.slots.find(s => s.id === 'park')!, br = l.segs.find(g => g.kind === 'branch')!;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!;
  const P = (lx: number, ly: number): Pt => [((lx - ly) * U - X0) * ACCESS_RES, ((lx + ly) * U / 2 - Y0) * ACCESS_RES];
  const quad = (x0: number, y0: number, x1: number, y1: number) => { const q = [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)]; c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
  const box = (k: number) => quad(Math.min(br.a[0], br.b[0]) - k, Math.min(br.a[1], br.b[1]) - br.half - k, Math.max(br.a[0], br.b[0]) + k, Math.max(br.a[1], br.b[1]) + br.half + k);
  const h = p.size / 2 + .12;
  c.save(); c.filter = `blur(${Math.round(6 * ACCESS_RES * 2)}px)`; c.globalAlpha = .9; c.fillStyle = '#b0a47f'; quad(p.lx - h, p.ly - h, p.lx + h, p.ly + h); c.fill();
  c.globalAlpha = .55; c.fillStyle = '#cbb894'; box(.14); c.fill(); c.restore();
  c.fillStyle = view === 'd' ? '#d8c8a2' : '#d2c09a'; box(0); c.fill();
  c.strokeStyle = 'rgba(120,98,70,.28)'; c.lineWidth = 1.4;
  for (const o of [-.4, .4]) { const A = P(br.a[0], br.a[1] + o * br.half), B = P(br.b[0], br.b[1] + o * br.half); c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); }
  if(view!=='i')paintPavedAccess(c,[br],P);
  return { cv, x: X0, y: Y0 };
}
