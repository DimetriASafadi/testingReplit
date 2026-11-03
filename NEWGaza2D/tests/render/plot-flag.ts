/**
 * Lightweight render fixture for the buildable Palestine flag ('palestine_flag'), without full CityScene boot.
 * Open /tests/render/plot-flag.html  (?zoom=1.6; phone: ?zoom=.9 in a ~400px viewport)
 * Renders: the real services catalog card (catalogCardHtml + previewUrl), flag plots at construction
 * progress 0 (foundation), .4 / .55 (mast erection), .8 (hoisting), 1 (built) plus two built plots in other
 * orientations, and a housing row (small house, house, traditional apartment) on adjacent parcels using
 * production builtScale so plaza/mast/furniture can be compared with real storeys and doors.
 * Geometry/scale identical to CityScene (builtScale(final, ART_SC), anchor ay, iso(p.x+1,p.y+1)).
 * Exposes window.__plotFlag = { cloths, animated, frame, stageTextures, keys } and body[data-ready="1"].
 */
import Phaser from 'phaser';
import '../../src/style.css';
import '../../src/blue-theme.css';
import '../../src/typography.css';
import '../../src/community-needs.css';
import { U } from '../../src/art';
import { ART_SC, builtScale } from '../../src/art-scale';
import { building } from '../../src/catalog';
import { catalogCardHtml, catalogGridHtml } from '../../src/catalog-card-ui';
import { constructionStageFor } from '../../src/construction-art';
import { FLAG_BARE, FLAG_FINAL, FLAG_SITE, FlagPlots, flagConstructionCanvas, preloadFlagCloth } from '../../src/flag-plot';
import type { Orientation, Plot } from '../../src/model';
import { SPR, builtKey, previewUrl, sprUrl } from '../../src/realart';

const def = building('palestine_flag');
const card = document.getElementById('card')!;
card.style.cssText = 'position:fixed;top:8px;right:8px;width:min(360px,92vw);z-index:5';
card.innerHTML = `<div class="sheet-wrap"><div class="build"><div class="build-list">${catalogGridHtml(catalogCardHtml(def, { picked: true, previewSrc: previewUrl(def.id, 0), timeLabel: '4 س', assetBase: import.meta.env.BASE_URL }), 1)}</div></div></div>`;
const iso = (lx: number, ly: number) => ({ x: (lx - ly) * U, y: (lx + ly) * U / 2 });
const now0 = Date.now(), DUR = 1e9;
const plot = (id: number, x: number, y: number, f: number, o: Orientation, buildingId = def.id): Plot => ({
  id, x, y, buildingId, orientation: o, incomeAt: 0,
  status: f >= 1 ? 'built' : 'building', startedAt: now0 - f * DUR, endsAt: now0 - f * DUR + DUR,
} as Plot);
const plots = [plot(0, 0, 0, 0, 0), plot(1, 2, 0, .4, 1), plot(2, 4, 0, .55, 2), plot(3, 6, 0, .8, 3), plot(4, 8, 0, 1, 0),
  plot(5, 0, 2, 1, 1), plot(6, 2, 2, 1, 2)];
const housing = [plot(20, 4, 2, 1, 0, 'small_house'), plot(21, 6, 2, 1, 0, 'medium_house'), plot(22, 8, 2, 1, 0, 'traditional_housing')];

class Fixture extends Phaser.Scene {
  private flags!: FlagPlots; private stages = new Set<string>();
  constructor() { super('plot-flag'); }
  preload() {
    for (const k of [FLAG_FINAL, FLAG_BARE, FLAG_SITE]) this.load.image('s:' + k, sprUrl(k));
    for (const p of housing) { const k = builtKey(p.buildingId, p.orientation); this.load.image('s:' + k, sprUrl(k)); }
    preloadFlagCloth(this, import.meta.env.BASE_URL);
  }
  private tex(p: Plot) {
    if (p.status === 'built') return 's:' + builtKey(p.buildingId, p.orientation);
    const stage = constructionStageFor((Date.now() - p.startedAt) / (p.endsAt - p.startedAt));
    if (stage >= 7) return 's:' + FLAG_FINAL;
    const key = `construction:${p.buildingId}:0:${stage}`;
    if (!this.textures.exists(key)) {
      const src = (k: string) => this.textures.get('s:' + k).getSourceImage() as HTMLImageElement;
      this.textures.addCanvas(key, flagConstructionCanvas(src(FLAG_FINAL), src(FLAG_BARE), src(FLAG_SITE), stage));
    }
    this.stages.add(key); return key;
  }
  create() {
    const g = this.add.graphics().setDepth(-1e6);
    for (const p of [...plots, ...housing]) { const pts = [iso(p.x + .06, p.y + .06), iso(p.x + 1.94, p.y + .06), iso(p.x + 1.94, p.y + 1.94), iso(p.x + .06, p.y + 1.94)];
      g.fillStyle(0xa89878, 1).fillPoints(pts.map(q => new Phaser.Math.Vector2(q.x, q.y)), true); }
    const s = builtScale(FLAG_FINAL, ART_SC);
    for (const p of plots) { const c = iso(p.x + 1, p.y + 1); this.add.image(c.x, c.y, this.tex(p)).setOrigin(.5, SPR[FLAG_FINAL].ay).setScale(s).setDepth(c.y); }
    for (const p of housing) { const k = builtKey(p.buildingId, p.orientation), c = iso(p.x + 1, p.y + 1);
      this.add.image(c.x, c.y, 's:' + k).setOrigin(.5, SPR[k].ay).setScale(builtScale(k, ART_SC)).setDepth(c.y); }
    this.flags = new FlagPlots(this, U, () => s);
    const mid = iso(5, 2); this.cameras.main.setZoom(Number(new URLSearchParams(location.search).get('zoom') ?? 1.2)).centerOn(mid.x, mid.y - 30);
    (window as unknown as Record<string, unknown>).__plotFlag = { cloths: () => this.flags.count, animated: () => this.flags.animatedCount, frame: () => this.flags.lastFrame,
      stageTextures: () => [...this.stages], keys: [...plots, ...housing].map(p => this.tex(p)) };
    document.body.dataset.ready = '1';
  }
  update() { this.flags.update(plots, Date.now(), this.cameras.main.worldView); }
}
new Phaser.Game({ type: Phaser.AUTO, parent: 'stage', backgroundColor: '#cdbb98', scale: { mode: Phaser.Scale.RESIZE, width: innerWidth, height: innerHeight }, scene: [Fixture] });
