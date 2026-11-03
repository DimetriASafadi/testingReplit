#!/usr/bin/env node
// Packs the bespoke Gaza desalination plant (catalog building water_treatment).
// Masters: art-src/desal/{water_front,water_back,water_left,water_right,desal_c1..c3}.png (gitignored).
// Measures the parcel diamond (alpha>40): left/right vertices = topmost opaque pixel of the
// extreme columns, bottom vertex = lowest opaque centre pixel minus plinth depth. Only the
// measured ground ratio residual is corrected (k close to 1), so tall parts are not shortened
// beyond the perspective error of the master. Output 512 px wide; ground = measured diamond width x half.
// Run: node art-tools/desal-plant.mjs  -> prints manifest entries for src/realistic-manifest.json
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { unlinkSync } from 'node:fs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'public/art/realistic/s');
const NAMES = ['water_front', 'water_back', 'water_left', 'water_right', 'desal_c1', 'desal_c2', 'desal_c3'];
// Source resolution, not footprint: world size comes from manifest ground + buildingRenderScale.
const W_OUT = Number(process.env.DESAL_W || 512);
const meta = {};
for (const name of NAMES) {
  const src = join(ROOT, 'art-src/desal', name + '.png'), trimmed = join(OUT, `tmp_${name}.png`);
  execFileSync('magick', [src, '-alpha', 'on', '-channel', 'A', '-threshold', '16%', '+channel', '-trim', '+repage', trimmed]);
  const [W, H] = execFileSync('magick', ['identify', '-format', '%w %h', trimmed]).toString().split(' ').map(Number);
  const raw = execFileSync('magick', [trimmed, '-depth', '8', 'rgba:-'], { maxBuffer: 1 << 28 });
  const op = (x, y) => raw[(y * W + x) * 4 + 3] > 40;
  const run = x => { let a = 0, b = H - 1; while (a < H && !op(x, a)) a++; while (b > 0 && !op(x, b)) b--; return [a, b]; };
  const xl = 2, xr = W - 3; const [yl, yl2] = run(xl), [yr, yr2] = run(xr); const d = ((yl2 - yl) + (yr2 - yr)) / 2;
  let bottom = H - 1; outer: for (; bottom > 0; bottom--) for (let x = (W >> 1) - 20; x < (W >> 1) + 20; x++) if (op(x, bottom)) break outer;
  const cy = (yl + yr) / 2, hw = (xr - xl) / 2, hh = bottom - d - cy;
  const k = Math.max(.6, Math.min(1.1, hw / 2 / Math.max(1, hh)));
  const sc = W_OUT / W, h2 = Math.round(H * k * sc);
  const out = join(OUT, `${name}.png`);
  execFileSync('magick', [trimmed, '-resize', `${W_OUT}x${h2}!`, out]);
  execFileSync('cwebp', ['-quiet', '-q', '78', '-alpha_q', '90', out, '-o', join(OUT, `${name}.webp`)]);
  unlinkSync(out); unlinkSync(trimmed);
  const groundCy = cy * k * sc;
  meta[name] = { w: W_OUT, h: h2, ay: +(groundCy / h2).toFixed(6), ground: { w: +(2 * hw * sc).toFixed(1), h: +(hw * sc).toFixed(1) }, k: +k.toFixed(3) };
}
// One shared ground for all faces/stages so rotation never rescales the plant.
const gw = Math.round(Math.max(...Object.values(meta).map(m => m.ground.w)));
for (const m of Object.values(meta)) m.ground = { w: gw, h: gw / 2 };
console.log(JSON.stringify(meta));
