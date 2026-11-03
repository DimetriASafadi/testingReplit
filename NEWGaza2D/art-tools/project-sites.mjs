#!/usr/bin/env node
// Ground-align New Gaza project-site masters to the game's 2:1 isometric plane.
// Masters: art-src/projects/*.png + art-src/expansion/sewer_site.png (gitignored).
// Output: public/art/expansion/proj_<name>.webp; prints measured metadata for
// src/project-site-layout.ts (PROJECT_SITE_META). Needs ImageMagick (magick) + cwebp.
// Measurement (alpha>40): left/right vertex = topmost opaque px of the extreme columns;
// soil depth d = opaque run of those columns (cut-away blocks); bottom vertex = lowest
// opaque px near centre column - d. Image is squashed vertically by k=(hw/2)/hh so the
// ground diamond is exactly 2:1; origin = diamond centre after the transform.
// Run: node art-tools/project-sites.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { unlinkSync } from 'node:fs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'public/art/expansion');
const JOBS = [
  ['water_build', 'art-src/projects/water_build.png', 340], ['water_done', 'art-src/projects/water_done.png', 340],
  ['power_build', 'art-src/projects/power_build.png', 340], ['power_done', 'art-src/projects/power_done.png', 340],
  ['sewer_build', 'art-src/projects/sewer_build.png', 340], ['sewer_done', 'art-src/expansion/sewer_site.png', 340],
  ['park_build', 'art-src/projects/park_build.png', 560],
  ['park_done', 'art-src/projects/park_done.png', 560, { fountain: [384, 392], swing: [398, 190],
    walk: [[318, 420], [338, 448], [384, 458], [430, 448], [462, 432], [500, 440], [540, 418]] }],
];
const size = f => execFileSync('magick', ['identify', '-format', '%w %h', f]).toString().split(' ').map(Number);
const meta = {};
for (const [name, src, width, fx = {}] of JOBS) {
  const f = join(ROOT, src); const [W, H] = size(f);
  const raw = execFileSync('magick', [f, '-depth', '8', 'rgba:-'], { maxBuffer: 1 << 28 });
  const op = (x, y) => raw[(y * W + x) * 4 + 3] > 40;
  let xl = 0, xr = W - 1;
  const colHas = x => { for (let y = 0; y < H; y++) if (op(x, y)) return true; return false; };
  while (!colHas(xl)) xl++; while (!colHas(xr)) xr--; xl += 2; xr -= 2;
  const run = x => { let a = 0, b = H - 1; while (!op(x, a)) a++; while (!op(x, b)) b--; return [a, b]; };
  const [yl, yl2] = run(xl), [yr, yr2] = run(xr), d = ((yl2 - yl) + (yr2 - yr)) / 2;
  let bottom = H - 1; outer: for (; bottom > 0; bottom--) for (let x = (W >> 1) - 30; x < (W >> 1) + 30; x++) if (op(x, bottom)) break outer;
  const cx = (xl + xr) / 2, cy = (yl + yr) / 2, hw = (xr - xl) / 2, hh = bottom - d - cy;
  const k = Math.min(1, hw / 2 / Math.max(1, hh)), H2 = Math.round(H * k);
  const tmp = join(OUT, `tmp_${name}.png`);
  execFileSync('magick', [f, '-resize', `${W}x${H2}!`, '-trim', '-format', '%X %Y', 'info:']);
  const offs = execFileSync('magick', [f, '-resize', `${W}x${H2}!`, '-trim', '-format', '%X %Y', 'info:']).toString().trim().split(' ').map(Number);
  execFileSync('magick', [f, '-resize', `${W}x${H2}!`, '-trim', '+repage', '-resize', `${width}x`, tmp]);
  const [w2, h2] = size(tmp); const s = w2 / (W - 0); // trimmed width differs; recompute below
  const trimW = Number(execFileSync('magick', [f, '-resize', `${W}x${H2}!`, '-trim', '-format', '%w', 'info:']).toString());
  const sc = w2 / trimW;
  const tf = ([x, y]) => [+(((x - offs[0]) * sc) / w2).toFixed(4), +(((y * k - offs[1]) * sc) / h2).toFixed(4)];
  execFileSync('cwebp', ['-quiet', '-q', '82', '-alpha_q', '90', tmp, '-o', join(OUT, `proj_${name}.webp`)]); unlinkSync(tmp);
  const [ox, oy] = tf([cx, cy]);
  const m = { w: w2, h: h2, ox, oy, hw: +((hw * sc) / w2).toFixed(4), k: +k.toFixed(3) }; void s;
  for (const [key, v] of Object.entries(fx)) m[key] = Array.isArray(v[0]) ? v.map(tf) : tf(v);
  meta[name] = m;
}
console.log(JSON.stringify(meta));
