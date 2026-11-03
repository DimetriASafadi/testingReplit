import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICTS, LEGACY_DISTRICTS } from '../src/catalog';
import { PIN, cityView, project, imageStyle, layoutLabels, overlap, relaxMarkers, MARKER_HIT, MARKER_SEP } from '../src/world-map-layout';

const ids = DISTRICTS.map(d => d.id);
const view = cityView(ids);
const retired = LEGACY_DISTRICTS.map(d => d.id).filter(id => !ids.includes(id));

test('city crop is a real zoom containing all 12 active anchors with margin', () => {
  assert.equal(ids.length, 12);
  assert.ok(view.w < 80 && view.h < 85, 'crop zooms into the city');
  for (const id of ids) { const [x, y] = project(view, PIN[id]); assert.ok(x > 4 && x < 96 && y > 4 && y < 96, id); }
});
test('retired IDs stay archived in PIN but are not active pins', () => {
  assert.deepEqual(retired.sort(), ['rashid', 'sheikh-ijlin']);
  for (const id of retired) { assert.ok(PIN[id]); assert.ok(!ids.includes(id)); }
});
test('image and markers share one transform (route/pin alignment)', () => {
  const m = imageStyle(view).match(/width:([\d.]+)%;height:([\d.]+)%;left:(-?[\d.]+)%;top:(-?[\d.]+)%/)!.slice(1).map(Number);
  for (const id of ids) {
    const [px, py] = project(view, PIN[id]);
    // image pixel position of anchor, in frame percent
    assert.ok(Math.abs(m[2] + PIN[id][0] / 100 * m[0] - px) < .01);
    assert.ok(Math.abs(m[3] + PIN[id][1] / 100 * m[1] - py) < .01);
  }
  assert.ok(Math.abs(m[0] / m[1] - view.h / view.w) < .01, 'no stretch: frame aspect = crop aspect');
});
// mirrors world-map.css sizing (header/aside excluded from the frame)
function frame(W: number, H: number) {
  const ar = view.w / view.h; let sw: number, sh: number;
  if (H <= 520 && W > H) { const side = Math.min(360, Math.max(250, W * .36)); sw = W - side - 16; sh = H - 12 - 26; }
  else if (W <= 800) { const rows = Math.min(H * .6, W * 1.15 + 70); sw = W - 20; sh = rows - 18 - 30; }
  else { sw = W - 360 - 40; sh = H - 32 - 50; }
  const w = Math.min(sw, sh * ar); return [w, w / ar];
}
for (const [W, H] of [[320, 640], [390, 844], [740, 360], [1280, 800], [1280, 600], [390, 600]]) test(`labels collision-free or legend at ${W}x${H}`, () => {
  const [fw, fh] = frame(W, H); assert.ok(fw > 150 && fh > 150);
  const anchors = ids.map(id => project(view, PIN[id]).map((v, i) => v / 100 * (i ? fh : fw)) as [number, number]);
  const pts = relaxMarkers(anchors, fw, fh, MARKER_SEP);
  const hit = pts.map(([x, y]) => ({ x: x - MARKER_HIT / 2, y: y - MARKER_HIT / 2, w: MARKER_HIT, h: MARKER_HIT }));
  for (let i = 0; i < hit.length; i++) {
    assert.ok(hit[i].x >= 0 && hit[i].y >= 0 && hit[i].x + MARKER_HIT <= fw && hit[i].y + MARKER_HIT <= fh, ids[i] + ' inside');
    assert.ok(Math.hypot(pts[i][0] - anchors[i][0], pts[i][1] - anchors[i][1]) < 60, ids[i] + ' bounded nudge');
    for (let j = i + 1; j < hit.length; j++) assert.ok(Math.max(Math.abs(pts[i][0] - pts[j][0]), Math.abs(pts[i][1] - pts[j][1])) >= MARKER_SEP - .01, `${ids[i]}/${ids[j]} separated`);
  }
  const sizes = DISTRICTS.map(d => [d.name.length * 7 + 16, 20] as [number, number]);
  const r = layoutLabels(pts, sizes, fw, fh, MARKER_HIT / 2);
  if (!r) return; // legend mode: numbers + aside ladder
  for (let i = 0; i < r.length; i++) { assert.ok(r[i].x >= 0 && r[i].y >= 0 && r[i].x + r[i].w <= fw && r[i].y + r[i].h <= fh);
    for (const h of hit) assert.ok(!overlap(r[i], h, 0), 'label clears every marker');
    for (let j = i + 1; j < r.length; j++) assert.ok(!overlap(r[i], r[j], 0)); }
});
for (const [W, H] of [[740, 360], [320, 640]]) test(`selected Shati and Sheikh Radwan hit areas + 38px ring clear at ${W}x${H}`, () => {
  const [fw, fh] = frame(W, H);
  const pts = relaxMarkers(ids.map(id => project(view, PIN[id]).map((v, i) => v / 100 * (i ? fh : fw)) as [number, number]), fw, fh, MARKER_SEP);
  const a = pts[ids.indexOf('shati')], b = pts[ids.indexOf('sheikh-radwan')];
  const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  // 44px hit squares don't overlap (worst case diagonal-free: need >= 44 on an axis or >= 50 euclid)
  assert.ok(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) >= MARKER_HIT, `hit boxes apart (d=${d.toFixed(1)})`);
  assert.ok(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) >= 19 + 22 + 4, 'selected ring (r19) clears neighbour hit area');
});
