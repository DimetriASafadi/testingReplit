/**
 * Render fixture for bespoke project sites + staged flag pole, using the real runtime modules.
 * Query: ?state=idle|building|done (default building) &f=0..1 (build fraction, default .6)
 *        &district=<id> (default rashid = coastal context) &view=sites|park|flag (camera focus)
 *        &zoom=<n> (default 1)
 *        view=park-context: east city edge with the ACTUAL roadX/roadY avenues as native Graphics lines,
 *        the park branch, and every project centre (no terrain bake).
 *        view=campus: camera on the real avenue end + service spine + utility/civic campuses + park.
 *        Use with &real=1 for the production CityScene (actual roads/terrain); &w=&h= set viewport (phone 390x844).
 * Exposes window.__projectSites = { snapshot(), stageTextures } once rendered (data-ready="1" on body).
 */
import Phaser from 'phaser';
import { U } from '../../src/art';
import { frameFor } from '../../src/ground';
import { PROJECT_ART, preloadProjectArt, projectArtScale } from '../../src/expansion-art';
import { cityLayout } from '../../src/city-layout';
import { DistrictLife, preloadLifeArt } from '../../src/district-life';
import { newGame } from '../../src/engine';
import { ProjectSites, preloadProjectSites } from '../../src/project-sites';
import { CIVIC_CORE, projectSiteLayout, siteLayout } from '../../src/project-site-layout';
import { BootScene, CityScene } from '../../src/scenes/CityScene';

const q = new URLSearchParams(location.search);
const state = (q.get('state') ?? 'building') as 'idle' | 'building' | 'done';
const f = Math.max(0, Math.min(1, Number(q.get('f') ?? .6)));
const districtId = q.get('district') ?? 'shati';
const view = q.get('view') ?? 'sites';
const iso = (lx: number, ly: number) => ({ x: (lx - ly) * U, y: (lx + ly) * U / 2 });
const DUR = 1e9, now0 = Date.now();
const status = state === 'idle' ? 'idle' : state === 'building' ? 'building' : 'done';
const project = (id: string) => ({ id, status, startedAt: now0 - f * DUR, endsAt: now0 - f * DUR + DUR, collectedAt: 0 });

class Fixture extends Phaser.Scene {
  private sites!: ProjectSites; private life!: DistrictLife;
  private district!: ReturnType<typeof newGame>['districts'][number];
  constructor() { super('fixture'); }
  preload() { preloadProjectSites(this); preloadLifeArt(this); preloadProjectArt(this); }
  create() {
    const game = newGame(1000);
    this.district = game.districts.find(d => d.id === districtId) ?? game.districts[0];
    const max = cityLayout(this.district.id).extent;
    this.district.projects = ['water', 'housing', 'power', 'park', 'services', 'commerce', 'flag'].map(project) as never;
    const g = this.add.graphics().setDepth(-1e6);
    const quad = (pts: [number, number][], col: number) => g.fillStyle(col, 1).fillPoints(pts.map(([x, y]) => { const s = iso(x, y); return new Phaser.Math.Vector2(s.x, s.y); }), true);
    quad([[-14, -16], [max + 16, -16], [max + 16, max + 16], [-14, max + 16]], 0xb7a684); // dusty ground
    quad([[-.4, -.4], [max + .4, -.4], [max + .4, max + .4], [-.4, max + .4]], 0x9c9078); // buildable grid
    if (districtId === 'rashid' || districtId === 'shati') quad([[-14, -16], [-3, -16], [-3, max + 16], [-14, max + 16]], 0x4f8ea0); // sea strip
    this.sites = new ProjectSites(this); this.life = new DistrictLife(this);
    this.sites.sync(max, this.district.projects, Date.now(), cityLayout(this.district.id).roadX, cityLayout(this.district.id).roadY);
    // Generic civic buildings live in CityScene, not ProjectSites; include their real
    // final art in the isolated campus review rather than showing empty courtyards.
    if (state === 'done') for (const slot of projectSiteLayout(max, cityLayout(this.district.id).roadX, cityLayout(this.district.id).roadY)) {
      const core = CIVIC_CORE[slot.id], art = PROJECT_ART[slot.id];
      if (!core || !art) continue;
      const at = iso(slot.lx, slot.ly - (slot.size - core) / 2 + .1);
      const image = this.add.image(at.x, at.y, art.key).setOrigin(art.ox, art.oy).setDepth(at.y);
      image.setScale(projectArtScale(image.frame.width, core));
    }
    const L = cityLayout(this.district.id), cl = siteLayout(max, L.roadX, L.roadY), park = cl.slots.find(s => s.id === 'park')!;
    if (view === 'park-context') {
      const gl = this.add.graphics().setDepth(-9e5), ln = (a: [number, number], b: [number, number], w: number, col: number) => { const p = iso(...a), r = iso(...b); gl.lineStyle(w, col, 1).lineBetween(p.x, p.y, r.x, r.y); };
      for (const x of L.roadX) ln([x, -.4], [x, max + .4], 10, 0x3b3a38);
      for (const y of L.roadY) ln([-.4, y], [max + .4, y], 10, 0x3b3a38);
      for (const g of cl.segs) ln(g.a, g.b, 4, g.kind === 'branch' ? 0xd23a2a : 0xe8d8a8);
      for (const s of cl.slots) { const c = iso(s.lx, s.ly); gl.fillStyle(0xd23a2a, 1).fillCircle(c.x, c.y, 7); this.add.text(c.x, c.y + 10, s.id, { fontSize: '22px', color: '#1d1a16', backgroundColor: '#f4ead2' }).setOrigin(.5, 0).setDepth(1e6); }
      const cc = iso(max / 2, max / 2); gl.fillStyle(0x1d4f8f, 1).fillCircle(cc.x, cc.y, 10);
    }
    const focus = view === 'campus' ? iso(cl.linkX, cl.spineLy) : view === 'flag' ? iso(max + 1.2, -1.4) : view === 'park' ? iso(park.lx, park.ly) : view === 'park-context' ? iso(max * .75, max * .45) : iso(max / 2, max + 5);
    this.cameras.main.setZoom(Number(q.get('zoom') ?? (view === 'sites' || view === 'campus' ? .55 : view === 'park-context' ? .3 : 1.1))).centerOn(focus.x, focus.y - 30);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.sites.reset(); this.life.reset(); });
    (window as unknown as Record<string, unknown>).__projectSites = { snapshot: () => this.sites.snapshot(), stageTextures: () => this.sites.stageTextureCount, access: () => this.sites.accessInfo };
    this.time.delayedCall(400, () => document.body.dataset.ready = '1');
  }
  update() { const now = Date.now(); this.sites.update(now); this.life.update(this.district, now); }
}

if(q.has('real')){
  // Production loader and CityScene with isolated in-memory state: never read/write player saves.
  const gameState=newGame(Date.now());
  const d=gameState.districts.find(d=>d.id===districtId)??gameState.districts[0];
  gameState.currentDistrict=d.id;d.difficultyChosen=true;
  d.projects.forEach(p=>Object.assign(p,project(p.id)));
  d.plots.forEach(p=>{p.status='empty';});
  // Seed the production camera too: the async world build restores this before its ready hook.
  const initialLayout = siteLayout(cityLayout(d.id).extent, cityLayout(d.id).roadX, cityLayout(d.id).roadY);
  const initialAt = view === 'campus' ? iso(initialLayout.linkX, initialLayout.spineLy - 1) : iso(cityLayout(d.id).extent / 2, cityLayout(d.id).extent + 5);
  d.camera = { x: initialAt.x, y: initialAt.y, zoom: Number(q.get('zoom') ?? .5) };
  let game:Phaser.Game;
  class ReviewBoot extends BootScene {
    preload() {
      super.preload();
      this.load.on('loaderror', (file: Phaser.Loader.File) => console.error('project fixture load error', file.key, file.url));
    }
  }
  // Optional flat terrain isolates the real road/project renderer from the expensive
  // surrounding-farmland bake in software-rendered screenshot browsers. Never used by the app.
  class FlatReviewCity extends CityScene {}
  Object.assign(FlatReviewCity.prototype, {
    async paintGround(this: CityScene, _id: string, max: number, alive: () => boolean) {
      (this as unknown as { frame: ReturnType<typeof frameFor> }).frame = frameFor(-14, -16, max + 16, max + 16);
      return alive();
    },
  });
  game=new Phaser.Game({type:Phaser.AUTO,parent:document.body,width:Number(q.get('w')??innerWidth),height:Number(q.get('h')??innerHeight),
    backgroundColor:'#a39274',scene:[ReviewBoot,q.get('terrain') === 'flat' ? FlatReviewCity : CityScene],
    callbacks:{preBoot(g){g.registry.set('hooks',{
      getState:()=>gameState,onSelect:()=>{},onCamera:()=>{},
      onWorldState:(state:string,message?:string)=>{
        if(state==='error')throw new Error(message);
        if(state==='ready'){
          const scene=g.scene.getScene('city') as CityScene,max=cityLayout(d.id).extent;
          const cl=siteLayout(max,cityLayout(d.id).roadX,cityLayout(d.id).roadY);const pk=cl.slots.find(s=>s.id==='park')!;
          const at=view==='campus'?iso(cl.linkX,cl.spineLy-1):view==='park'?iso(pk.lx,pk.ly):iso(max/2,max+5);
          scene.cameras.main.setZoom(Number(q.get('zoom')??(view==='campus'?.5:.55))).centerOn(at.x,at.y);
          (window as unknown as Record<string,unknown>).__projectSites={access:()=>(scene as unknown as {projectSites:{accessInfo:unknown}}).projectSites.accessInfo,layout:cl};
          document.body.dataset.ready='1';
          console.log('Production CityScene project sites ready',d.id);
        }
      },
    });}}});
  (window as unknown as Record<string,unknown>).__projectGame=game;
}else new Phaser.Game({ type: Phaser.AUTO, parent: document.body, width: innerWidth, height: innerHeight, backgroundColor: '#a39274', scene: Fixture });
