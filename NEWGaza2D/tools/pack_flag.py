#!/usr/bin/env python3
"""Procedural, reproducible art for the buildable Palestine flag plaza ('palestine_flag').

Outputs (all deterministic, no AI/raster sources needed):
  public/art/realistic/s/pflag_front.webp    finished civic plaza + rigid pole (no cloth)
  public/art/realistic/s/pflag_bare.webp     same plaza, mast not yet erected (pole stages)
  public/art/realistic/s/pflag_site.webp     foundation stage, SAME canvas/anchor (no stretching)
  public/art/realistic/s/pflag_preview.webp  catalog preview = plaza + cloth frame 0
  public/art/realistic/pflag-cloth.webp      ONE shared GRID atlas of the periodic cloth cycle
  art-src/flag/*.png                         lossless review masters (same render)

Metric camera (must match src/flag-plot.ts and the city's 2:1 iso + calibrated storeys):
  plaza square side 2*S metres fills the 196x98 ground diamond, KX px per metre along an
  iso axis horizontally (KY = KX/2 vertically), KV px per metre of height. With the plot's
  render scale 256*.82/196 = 1.071 world px per source px, KV*1.071 = 4.0 world px/m,
  i.e. one 3 m storey = 12 world px = STOREY_WORLD_PX (architectural-scale.ts).
  Pole: 24 m steel mast (8 storeys) on a stepped granite dais; cloth 3.75 x 7.5 m (1:2 Palestinian
  ratio, red triangle apex at 1/3 of the length). Wind blows along +a (city shadow direction).
Run: python3.13 tools/pack_flag.py
"""
import math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT_S = ROOT / 'public/art/realistic/s'
OUT_ATLAS = ROOT / 'public/art/realistic/pflag-cloth.webp'
MASTER = ROOT / 'art-src/flag'

# ---- shared geometry (mirror of src/flag-plot.ts) ----
W, H, AY, CX = 196, 150, 101, 98          # canvas, anchor (plaza centre on ground), centre x
S = 15.8                                  # plaza half side (m) -> exact 196x98 diamond
KX = 98 / (2 * S); KY = KX / 2; KV = 4.0 / (256 * .82 / 196)
SLAB, STEP, PLINTH, POLE, FINIAL = .3, .2, .8, 24.0, .5
POLE_BASE_H = SLAB + 2 * STEP + PLINTH
POLE_TOP_H = POLE_BASE_H + POLE
CLOTH_L, CLOTH_HM = 7.5, 3.75
# cloth atlas
FRAMES, COLS, RES = 60, 20, 3
PAD_L, PAD_T, FW1, FH1 = 4, 4, 32, 36
SS = 4                                   # supersampling for the plaza
SHADOW_K = .56 * KV / KX                  # metres along +a per metre of height (CITY_SHADOW)

def P(a, b, h=0.0, ss=SS):
    return ((CX + (a - b) * KX) * ss, (AY + (a + b) * KY - h * KV) * ss)

def shade(col, f):
    return tuple(max(0, min(255, int(c * f))) for c in col[:3]) + ((col[3],) if len(col) > 3 else (255,))

def poly(d, pts, col):
    d.polygon([tuple(p) for p in pts], fill=col)

def box(d, a0, b0, a1, b1, h0, h1, top, side=None):
    side = side or top
    poly(d, [P(a1, b0, h0), P(a1, b1, h0), P(a1, b1, h1), P(a1, b0, h1)], shade(side, .72))   # +a face (shade side)
    poly(d, [P(a0, b1, h0), P(a1, b1, h0), P(a1, b1, h1), P(a0, b1, h1)], shade(side, .9))    # +b face (sunlit side)
    poly(d, [P(a0, b0, h1), P(a1, b0, h1), P(a1, b1, h1), P(a0, b1, h1)], top)

def disc_pts(r, h, n=64, ca=0.0, cb=0.0):
    return [P(ca + r * math.cos(2 * math.pi * i / n), cb + r * math.sin(2 * math.pi * i / n), h) for i in range(n)]

def drum(d, r, h0, h1, top, side):
    # visible front half of a vertical cylinder (angles where a+b grows)
    n = 64; front = [i for i in range(n + 1) if math.cos(2 * math.pi * i / n) + math.sin(2 * math.pi * i / n) >= -1e-9]
    for i in range(n):
        t0, t1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        tm = (t0 + t1) / 2
        if math.cos(tm) + math.sin(tm) < 0: continue
        lit = .7 + .25 * max(0, -math.cos(tm) + .6 * math.sin(tm)) / 1.17
        poly(d, [P(r * math.cos(t0), r * math.sin(t0), h0), P(r * math.cos(t1), r * math.sin(t1), h0),
                 P(r * math.cos(t1), r * math.sin(t1), h1), P(r * math.cos(t0), r * math.sin(t0), h1)], shade(side, lit))
    poly(d, disc_pts(r, h1), top)

def shadow_seg(sd, a, b, h0, h1, width, alpha):
    p0, p1 = P(a + SHADOW_K * h0, b, SLAB), P(a + SHADOW_K * h1, b, SLAB)
    sd.line([p0, p1], fill=alpha, width=max(1, int(width * SS)))

def olive(d, sd, a, b, base_h, rnd, height=5.0, spread=2.1):
    # shadow (on paving) first
    for _ in range(14):
        ra, rb, rh = rnd.uniform(-spread, spread), rnd.uniform(-spread, spread), rnd.uniform(2.6, height)
        x, y = P(a + ra * .7 + SHADOW_K * rh, b + rb * .7, SLAB)
        r = rnd.uniform(.9, 1.5) * KX * SS
        sd.ellipse([x - r, y - r / 2, x + r, y + r / 2], fill=70)
    # trunk: twisted grey-brown
    x0, y0 = P(a, b, base_h); x1, y1 = P(a + .2, b - .1, base_h + 2.4)
    d.line([(x0, y0), (x1, y1)], fill=(92, 78, 62, 255), width=int(.55 * SS * 2))
    d.line([(x1, y1), P(a - .6, b + .2, base_h + 3.2)], fill=(92, 78, 62, 255), width=int(.35 * SS * 2))
    d.line([(x1, y1), P(a + .7, b - .3, base_h + 3.3)], fill=(92, 78, 62, 255), width=int(.35 * SS * 2))
    blobs = []
    for _ in range(46):
        th = rnd.uniform(0, 2 * math.pi); rr = spread * math.sqrt(rnd.random())
        ba, bb = a + rr * math.cos(th), b + rr * math.sin(th)
        bh = base_h + 2.6 + rnd.uniform(0, height - 2.6) * (1 - .45 * rr / spread)
        blobs.append((ba + bb, ba, bb, bh))
    blobs.sort()
    for _, ba, bb, bh in blobs:
        x, y = P(ba, bb, bh); r = rnd.uniform(.55, .95) * KX * SS
        lit = .78 + .32 * max(0, (-(ba - a) + (bb - b) * .4) / spread) + .1 * (bh - base_h) / height
        g = shade((118, 132, 92), lit + rnd.uniform(-.06, .06))
        d.ellipse([x - r, y - r * .8, x + r, y + r * .8], fill=g)
        if lit > 1.0: d.ellipse([x - r * .45 - r * .2, y - r * .6, x + r * .1, y - r * .1], fill=shade((176, 184, 150), 1))

def paving(d, rnd, top_h):
    base, band, walk, joint = (214, 198, 166), (184, 160, 124), (229, 219, 199), (170, 152, 122)
    poly(d, [P(-S, -S, top_h), P(S, -S, top_h), P(S, S, top_h), P(-S, S, top_h)], band + (255,))
    i = S - 1.3
    poly(d, [P(-i, -i, top_h), P(i, -i, top_h), P(i, i, top_h), P(-i, i, top_h)], base + (255,))
    # tile joints every 1.5 m
    k = -i
    while k <= i + 1e-6:
        d.line([P(k, -i, top_h), P(k, i, top_h)], fill=joint + (120,), width=1)
        d.line([P(-i, k, top_h), P(i, k, top_h)], fill=joint + (120,), width=1)
        k += 1.5
    # four axial walkways from every edge to the dais (clear access), pale granite
    for ax in (0, 1):
        q = [(-S, -1.7), (S, -1.7), (S, 1.7), (-S, 1.7)]
        poly(d, [P(*(p if ax == 0 else p[::-1]), top_h) for p in q], walk + (255,))
        for t in [x * .75 for x in range(-21, 22)]:
            a0, b0, a1, b1 = (t, -1.7, t, 1.7) if ax == 0 else (-1.7, t, 1.7, t)
            d.line([P(a0, b0, top_h), P(a1, b1, top_h)], fill=joint + (70,), width=1)
        for e in (-1.7, 1.7):
            a0, b0, a1, b1 = (-S, e, S, e) if ax == 0 else (e, -S, e, S)
            d.line([P(a0, b0, top_h), P(a1, b1, top_h)], fill=(150, 132, 104, 200), width=SS // 2)
    # subtle travertine mottling
    for _ in range(900):
        a, b = rnd.uniform(-i, i), rnd.uniform(-i, i); x, y = P(a, b, top_h); r = rnd.uniform(1, 3)
        d.ellipse([x - r, y - r / 2, x + r, y + r / 2], fill=shade(base, rnd.uniform(.9, 1.07))[:3] + (90,))

def slab_sides(d, col, h):
    poly(d, [P(S, -S, 0), P(S, S, 0), P(S, S, h), P(S, -S, h)], shade(col, .66))
    poly(d, [P(-S, S, 0), P(S, S, 0), P(S, S, h), P(-S, S, h)], shade(col, .86))

def finish(img, seed, out_png, out_webp):
    small = img.resize((W, H), Image.LANCZOS)
    px = small.load()  # position-hashed grain: identical in every variant sharing a seed
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if a > 0:
                j = (((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)) % 1001) / 100 - 5; px[x, y] = (max(0, min(255, int(r + j))), max(0, min(255, int(g + j))), max(0, min(255, int(b + j * .9))), a)
    MASTER.mkdir(parents=True, exist_ok=True); small.save(MASTER / out_png)
    small.save(OUT_S / out_webp, 'WEBP', quality=90, method=6)
    return small

def layer():
    return Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))

def apply_shadow(img, mask, strength=.42):
    mask = mask.filter(ImageFilter.GaussianBlur(SS * .6))
    tint = Image.new('RGBA', img.size, (46, 38, 52, 0)); tint.putalpha(mask.point(lambda v: int(v * strength)))
    alpha = img.getchannel('A'); img.alpha_composite(tint); img.putalpha(alpha)

def plaza(with_pole=True):
    rnd = random.Random(1948)
    img = layer(); d = ImageDraw.Draw(img)
    stone = (196, 178, 146)
    slab_sides(d, stone, SLAB); paving(d, rnd, SLAB)
    sm = Image.new('L', img.size, 0); sd = ImageDraw.Draw(sm)
    # cast shadows on paving: pole, plinth, dais, planters, trees
    if with_pole: shadow_seg(sd, 0, 0, POLE_BASE_H, POLE_TOP_H, .5, 150)
    planters = [(-9.6, -9.6), (9.6, -9.6), (-9.6, 9.6), (9.6, 9.6)]
    for pa, pb in planters:
        poly(sd, [P(pa + 3.25, pb - 3.25, SLAB), P(pa + 3.25 + .45, pb - 3.25, SLAB), P(pa + 3.25 + .45, pb + 3.25, SLAB), P(pa + 3.25, pb + 3.25, SLAB)], 140)
    trees = []
    for k, (pa, pb) in enumerate(planters):
        trees.append((pa, pb, random.Random(300 + k)))
    for pa, pb, _ in trees:
        x, y = P(pa + SHADOW_K * 4.2, pb, SLAB + .55); r = 2.3 * KX * SS * 1.3
        sd.ellipse([x - r, y - r / 2, x + r, y + r / 2], fill=120)
    apply_shadow(img, sm)
    d = ImageDraw.Draw(img)
    # stepped circular granite dais
    gran = (160, 152, 140)
    drum(d, 5.2, SLAB, SLAB + STEP, shade(gran, 1.1), gran)
    drum(d, 3.9, SLAB + STEP, SLAB + 2 * STEP, shade(gran, 1.18), gran)
    # inlaid compass ring
    poly(d, disc_pts(2.9, SLAB + 2 * STEP), (205, 195, 176, 255))
    poly(d, disc_pts(2.45, SLAB + 2 * STEP), shade(gran, 1.18))
    # planters + benches + trees in painter order (depth = a + b)
    items = []
    for pa, pb, r in trees: items.append((pa + pb, 'planter', pa, pb, r))
    for qa in (-1, 1):
        for qb in (-1, 1):
            items.append((qa * 6.6 + qb * 9.6, 'bench_b', qa * 6.0, qb * 9.6, None))   # along b, facing path a=0 side
            items.append((qa * 9.6 + qb * 6.6, 'bench_a', qa * 9.6, qb * 6.0, None))
    for e in (-1, 1):
        for side in (-1, 1):
            items.append((e * (S - .8) + side * 2.3, 'bollard', e * (S - .8), side * 2.3, None))
            items.append((e * (S - .8) + side * 2.3, 'bollard', side * 2.3, e * (S - .8), None))
    items.append((0.0, 'pole', 0, 0, None))
    items.sort(key=lambda t: t[0])
    for _, kind, a, b, r in items:
        if kind == 'planter':
            box(d, a - 3.25, b - 3.25, a + 3.25, b + 3.25, SLAB, SLAB + .55, (204, 188, 156, 255), (198, 180, 148, 255))
            poly(d, [P(a - 2.95, b - 2.95, SLAB + .55), P(a + 2.95, b - 2.95, SLAB + .55), P(a + 2.95, b + 2.95, SLAB + .55), P(a - 2.95, b + 2.95, SLAB + .55)], (104, 98, 66, 255))
            for _ in range(60):  # low rosemary / lantana bedding
                ga, gb = a + r.uniform(-2.7, 2.7), b + r.uniform(-2.7, 2.7); x, y = P(ga, gb, SLAB + .75); rr = r.uniform(1.6, 3.2)
                d.ellipse([x - rr, y - rr * .7, x + rr, y + rr * .7], fill=shade((112, 132, 84), r.uniform(.85, 1.15)))
            for _ in range(10):
                ga, gb = a + r.uniform(-2.6, 2.6), b + r.uniform(-2.6, 2.6); x, y = P(ga, gb, SLAB + .9)
                d.ellipse([x - 1.6, y - 1.2, x + 1.6, y + 1.2], fill=(196, 74, 72, 255) if r.random() < .5 else (232, 196, 92, 255))
            olive(d, ImageDraw.Draw(Image.new('L', (1, 1))), a, b, SLAB + .55, r)
        elif kind in ('bench_a', 'bench_b'):
            if kind == 'bench_b': a0, b0, a1, b1 = a - .3, b - 1.1, a + .3, b + 1.1
            else: a0, b0, a1, b1 = a - 1.1, b - .3, a + 1.1, b + .3
            box(d, a0 + .1, b0 + .1, a1 - .1, b1 - .1, SLAB, SLAB + .3, (178, 170, 158, 255))
            box(d, a0, b0, a1, b1, SLAB + .3, SLAB + .45, (150, 104, 66, 255))
        elif kind == 'bollard':
            box(d, a - .22, b - .22, a + .22, b + .22, SLAB, SLAB + .9, (208, 200, 186, 255))
        elif kind == 'pole':
            box(d, -.6, -.6, .6, .6, SLAB + 2 * STEP, POLE_BASE_H, (74, 72, 74, 255), (64, 62, 66, 255))
            px0, py0 = P(.6, .6, POLE_BASE_H - .25); d.rectangle([px0 - 3 * SS * .5, py0 - SS, px0 - SS * .2, py0], fill=(186, 152, 82, 255))  # bronze plaque
            if not with_pole: continue
            # tapered satin-steel mast: lit on the sun (left) side
            bx, by = P(0, 0, POLE_BASE_H); tx, ty = P(0, 0, POLE_TOP_H)
            rb, rt = .2 * KX * SS * 1.6, .12 * KX * SS * 1.6
            poly(d, [(bx - rb, by), (bx + rb, by), (tx + rt, ty), (tx - rt, ty)], (150, 154, 160, 255))
            poly(d, [(bx - rb, by), (bx - rb * .1, by), (tx - rt * .1, ty), (tx - rt, ty)], (222, 226, 230, 255))
            d.line([(bx + rb * .55, by), (tx + rt * .55, ty)], fill=(108, 112, 120, 255), width=max(1, SS // 3))
            # base collar + truck + gilded finial
            d.ellipse([bx - rb * 1.9, by - rb * .9, bx + rb * 1.9, by + rb * .5], fill=(120, 122, 126, 255))
            d.rectangle([tx - rt * 1.6, ty - SS * .6, tx + rt * 1.6, ty], fill=(132, 134, 140, 255))
            fx, fy = P(0, 0, POLE_TOP_H + FINIAL / 2); fr = FINIAL * KV * SS * .62
            d.ellipse([fx - fr, fy - fr, fx + fr, fy + fr], fill=(196, 160, 76, 255))
            d.ellipse([fx - fr * .6, fy - fr * .7, fx - fr * .05, fy - fr * .15], fill=(246, 222, 150, 255))
            # halyard pair down the lee side
            d.line([(tx + rt * 1.4, ty), (bx + rb * 1.3, by - 2.2 * KV * SS)], fill=(236, 236, 230, 150), width=1)
    return finish(img, 7, 'pflag_front.png' if with_pole else 'pflag_bare.png', 'pflag_front.webp' if with_pole else 'pflag_bare.webp')

def site():
    rnd = random.Random(1967)
    img = layer(); d = ImageDraw.Draw(img)
    earth, gravel = (196, 172, 128), (170, 160, 142)
    slab_sides(d, earth, .12)
    poly(d, [P(-S, -S, .12), P(S, -S, .12), P(S, S, .12), P(-S, S, .12)], earth + (255,))
    i = S - 1.3
    poly(d, [P(-i, -i, .12), P(i, -i, .12), P(i, i, .12), P(-i, i, .12)], gravel + (255,))
    for _ in range(1400):
        a, b = rnd.uniform(-S, S), rnd.uniform(-S, S); x, y = P(a, b, .12); r = rnd.uniform(.8, 2.4)
        d.ellipse([x - r, y - r / 2, x + r, y + r / 2], fill=shade(gravel if max(abs(a), abs(b)) < i else earth, rnd.uniform(.82, 1.12))[:3] + (110,))
    # marked walkway setting-out lines
    for e in (-1.7, 1.7):
        d.line([P(-i, e, .12), P(i, e, .12)], fill=(238, 232, 214, 200), width=SS // 2)
        d.line([P(e, -i, .12), P(e, i, .12)], fill=(238, 232, 214, 200), width=SS // 2)
    sm = Image.new('L', img.size, 0); sd = ImageDraw.Draw(sm)
    for a, b, hh in [(9, -9, 1), (-9, 7.5, .5), (7.5, 9, .9)]:
        poly(sd, [P(a + .7, b - .8, .12), P(a + .7 + SHADOW_K * hh, b - .8, .12), P(a + .7 + SHADOW_K * hh, b + .8, .12), P(a + .7, b + .8, .12)], 150)
    apply_shadow(img, sm); d = ImageDraw.Draw(img)
    # dais footing: blinded concrete disc + timber formwork ring + rebar mesh + anchor cage
    drum(d, 5.2, .12, .3, (178, 176, 170, 255), (150, 146, 140))
    n = 16
    for k in range(n):
        t0, t1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        if math.cos((t0 + t1) / 2) + math.sin((t0 + t1) / 2) < -.2: continue
        poly(d, [P(5.3 * math.cos(t0), 5.3 * math.sin(t0), .3), P(5.3 * math.cos(t1), 5.3 * math.sin(t1), .3),
                 P(5.3 * math.cos(t1), 5.3 * math.sin(t1), .6), P(5.3 * math.cos(t0), 5.3 * math.sin(t0), .6)], shade((168, 124, 78), .8 + .2 * (k % 2)))
    for k in [x * .8 for x in range(-6, 7)]:
        w = math.sqrt(max(0, 4.9 ** 2 - k * k))
        d.line([P(k, -w, .32), P(k, w, .32)], fill=(132, 70, 44, 230), width=1)
        d.line([P(-w, k, .32), P(w, k, .32)], fill=(132, 70, 44, 230), width=1)
    for ca, cb in [(-.45, -.45), (.45, -.45), (-.45, .45), (.45, .45)]:
        d.line([P(ca, cb, .3), P(ca, cb, 1.6)], fill=(122, 66, 42, 255), width=SS // 2 + 1)
    # stacked paving pallets, cement bags, pole sections on timber dunnage, mixer, barrier
    for a, b in [(8.4, -9.4), (9.8, -8.0), (8.4, -8.0)]:
        box(d, a - .6, b - .6, a + .6, b + .6, .12, .27, (150, 112, 72, 255))
        box(d, a - .55, b - .55, a + .55, b + .55, .27, 1.0, (224, 212, 188, 255))
    for k in range(5):
        box(d, -9.6 + k * .55, 7.2, -9.1 + k * .55, 7.9, .12, .42, (226, 222, 210, 255))
    for k, off in enumerate((-.5, 0, .5)):
        b = 10.6 + off * 1.3
        box(d, -12, b - .2, 0 - 12 + .3, b + .2, .12, .3, (140, 104, 66, 255)) if k == 0 else None
    for k in range(3):
        bb = 9.4 + k * .8; h = .5
        x0, y0 = P(-12.5, bb, h); x1, y1 = P(-4.0 + k * 1.3, bb, h)
        d.line([(x0, y0), (x1, y1)], fill=(126, 130, 138, 255), width=int(.5 * KX * SS))
        d.line([(x0, y0 - SS * .5), (x1, y1 - SS * .5)], fill=(214, 218, 224, 255), width=max(1, SS // 2))
    box(d, 7.4, 7.6, 8.8, 9.0, .12, .7, (90, 92, 96, 255))
    mx, my = P(8.1, 8.3, 1.4); d.ellipse([mx - 2.6 * SS, my - 2.2 * SS, mx + 2.6 * SS, my + 2.2 * SS], fill=(218, 112, 44, 255))
    d.ellipse([mx - 2.2 * SS, my - 2.0 * SS, mx - .6 * SS, my - .6 * SS], fill=(246, 168, 96, 255))
    stakes = []
    e = S - .5
    for t in [x * 2.6 for x in range(-6, 7)]:
        stakes += [(t, e), (e, t)]
    stakes.sort(key=lambda p: p[0] + p[1])
    for a, b in stakes:
        x0, y0 = P(a, b, .12); x1, y1 = P(a, b, 1.1)
        d.line([(x0, y0), (x1, y1)], fill=(232, 228, 220, 255), width=SS // 2 + 1)
    for line in ([P(t, e, 1.0) for t in [x * 2.6 for x in range(-6, 7)]], [P(e, t, 1.0) for t in [x * 2.6 for x in range(-6, 7)]]):
        for k in range(len(line) - 1):
            d.line([line[k], line[k + 1]], fill=(206, 52, 46, 230) if k % 2 == 0 else (240, 236, 228, 230), width=SS // 2)
    return finish(img, 11, 'pflag_site.png', 'pflag_site.webp')

# ---- cloth (mirror of clothDisplacement in src/flag-plot.ts; integer harmonics => exact loop) ----
def cloth_disp(u, v, phase):
    t = phase * 2 * math.pi
    env = u ** 1.15
    n = env * (.62 * math.sin(2 * math.pi * 1.1 * u - t + .55 * v)
               + .2 * math.sin(2 * math.pi * 2.25 * u - 2 * t + 1.2 * v + .8)
               + .07 * math.sin(2 * math.pi * 3.6 * u - 3 * t + 2.1 * v + 2.1))
    sag = .22 * u * u + .07 * u * math.sin(2 * math.pi * .7 * u - t + 1.3)
    along = u * CLOTH_L * (1 - .035 * (1 + math.sin(2 * math.pi * u - t)) * u)
    return along, n, sag

def cloth_point(u, v, phase, scale):
    along, n, sag = cloth_disp(u, v, phase)
    h = -v * CLOTH_HM - sag
    x = (along - n) * KX; y = (along + n) * KY - h * KV
    return ((PAD_L + x) * scale, (PAD_T + y) * scale)

FLAG = {'k': (30, 32, 34), 'w': (240, 237, 228), 'g': (18, 122, 58), 'r': (200, 22, 44)}
def cloth_color(u, v):
    if u * 3 <= (.5 - abs(v - .5)) * 2: return FLAG['r']   # triangle base at hoist, apex at 1/3 length
    return FLAG['k'] if v < 1 / 3 else FLAG['w'] if v < 2 / 3 else FLAG['g']

def cloth_frame(phase):
    sc = RES * 4; NU, NV = 72, 36
    im = Image.new('RGBA', (FW1 * sc, FH1 * sc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    L = (-.62, .38, .69); ln = math.sqrt(sum(c * c for c in L)); L = tuple(c / ln for c in L)
    pts = [[cloth_point(i / NU, j / NV, phase, sc) for j in range(NV + 1)] for i in range(NU + 1)]
    quads = []
    for i in range(NU):
        for j in range(NV):
            u, v = (i + .5) / NU, (j + .5) / NV; du = 1 / NU
            a0, n0, _ = cloth_disp(max(0, u - du), v, phase); a1, n1, _ = cloth_disp(min(1, u + du), v, phase)
            dn_da = (n1 - n0) / max(1e-6, a1 - a0)
            _, nv0, _ = cloth_disp(u, max(0, v - .03), phase); _, nv1, _ = cloth_disp(u, min(1, v + .03), phase)
            dn_dh = -(nv1 - nv0) / (.06 * CLOTH_HM)
            N = (-dn_da, 1.0, -dn_dh); nl = math.sqrt(sum(c * c for c in N)); N = tuple(c / nl for c in N)
            lam = sum(a * b for a, b in zip(N, L))
            f = .62 + .55 * max(0, lam) - .12 * max(0, -lam)
            depth = pts[i][j][0] + pts[i][j][1] * .01
            quads.append((u + v * .0001, [pts[i][j], pts[i + 1][j], pts[i + 1][j + 1], pts[i][j + 1]], shade(cloth_color(u, v), f)))
    for _, q, col in quads: d.polygon(q, fill=col)
    # hoist hem
    d.line([pts[0][0], pts[0][NV]], fill=(214, 210, 200, 255), width=sc // 3)
    return im.resize((FW1 * RES, FH1 * RES), Image.LANCZOS)

def atlas():
    rows = math.ceil(FRAMES / COLS); FW, FH = FW1 * RES, FH1 * RES
    at = Image.new('RGBA', (FW * COLS, FH * rows), (0, 0, 0, 0)); frames = []
    for k in range(FRAMES):
        f = cloth_frame(k / FRAMES); frames.append(f)
        at.paste(f, ((k % COLS) * FW, (k // COLS) * FH))
    at.save(MASTER / 'pflag_cloth.png'); at.save(OUT_ATLAS, 'WEBP', quality=88, method=6)
    return frames[0], at.size

if __name__ == '__main__':
    MASTER.mkdir(parents=True, exist_ok=True)
    final = plaza(); plaza(False); site()
    f0, size = atlas()
    prev = final.copy()
    small = f0.resize((FW1, FH1), Image.LANCZOS)
    ax = round(CX + .12 * KX * 1.6) - PAD_L; ay = round(AY - (POLE_TOP_H - .35) * KV) - PAD_T
    prev.alpha_composite(small, (ax, ay))
    prev.save(MASTER / 'pflag_preview.png'); prev.save(OUT_S / 'pflag_preview.webp', 'WEBP', quality=90, method=6)
    print('manifest pflag_front/site: w=%d h=%d ay=%.6f ground 196x98' % (W, H, AY / H))
    print('atlas', size, 'frames', FRAMES, 'frame', FW1 * RES, FH1 * RES, 'decoded bytes', size[0] * size[1] * 4)
    print('pole base y %.2f top y %.2f' % (AY - POLE_BASE_H * KV, AY - POLE_TOP_H * KV))
