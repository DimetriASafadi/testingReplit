#!/usr/bin/env python3
"""Task #106: enlarge the desalination plant's main RO HALL inside its unchanged compound.

Source = the accepted packed faces (art-src/desal-core/water_{face}.webp, copies of the
art published before this task). For each face the hall is isolated (rough hall polygon
AND metal-coloured pixels, closed), its box is measured from the mask (left / front /
right ground corners), and it is scaled UNIFORMLY (3-D similarity about a ground anchor
inside its own footprint, so the enlarged box fully covers the old one) by the largest
factor <= TARGET that keeps the new footprint inside the compound's inner wall line.
The compound ground, walls, tanks, control block, AC unit and pipe runs are NOT scaled:
everything in front of the hall is re-composited on top from the original pixels.
The ground diamond (510x255 on the 512 canvas) is unchanged; only top padding is added
for the taller roof, so ay changes and nothing is truncated.
Run: python3.13 tools/pack_water_core.py
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art-src/desal-core'
OUT = ROOT / 'public/art/realistic/s'
TARGET = 1.42
INNER = .90  # compound inner wall line, fraction of the ground half-diagonal
INNER_FACE = {'back': .95}  # hall abuts the near wall in this view; that wall is re-composited on top
FACES = ['front', 'right', 'back', 'left']
# Rough hull of the hall only (screen px of the 512 canvas) and the objects that stand
# in FRONT of the hall in that view (re-composited above the enlarged hall).
HALL = {
    'front': [(60, 0), (340, 0), (340, 108), (150, 178), (60, 132)],
    'right': [(219, 46), (262, 26), (300, 10), (452, 60), (452, 130), (367, 170), (214, 94)],
    'back': [(156, 128), (345, 40), (436, 84), (436, 140), (245, 230), (156, 188)],
    'left': [(100, 82), (196, 40), (366, 120), (366, 170), (272, 180), (100, 132)],
}
FRONT_OF_HALL = {
    'front': [[(262, 140), (330, 128), (372, 110), (470, 104), (474, 160), (380, 200), (310, 232), (258, 210)],
              [(196, 128), (248, 128), (248, 166), (196, 166)]],
    'right': [[(120, 70), (316, 104), (318, 150), (250, 152), (120, 104)], [(330, 168), (392, 168), (392, 206), (330, 206)],
              [(40, 90), (205, 90), (205, 185), (40, 185)]],
    'back': [[(292, 136), (474, 124), (474, 168), (322, 222), (292, 214)], [(240, 206), (300, 206), (300, 254), (240, 254)]],
    'left': [[(50, 116), (150, 116), (150, 186), (50, 186)], [(130, 160), (260, 160), (260, 248), (130, 248)],
             [(280, 180), (330, 180), (330, 222), (280, 222)]],
}


def lot(cx, cy):
    to_s = lambda u, v: (cx + (u - v) * 127.5, cy + (u + v) * 63.75)
    def to_l(x, y):
        a, b = (x - cx) / 127.5, (y - cy) / 63.75
        return (a + b) / 2, (b - a) / 2
    return to_s, to_l


def hall_mask(img, poly):
    m = Image.new('L', img.size); ImageDraw.Draw(m).polygon(poly, fill=255)
    px = img.load(); mp = m.load()
    for y in range(img.height):
        for x in range(img.width):
            if not mp[x, y]: continue
            r, g, b, a = px[x, y]
            mx, mn = max(r, g, b), min(r, g, b)
            sat = (mx - mn) / max(1, mx)
            sand = r > b + 26 and r > 120  # warm sand / shadowed sand
            if a < 200 or sand or (sat > .35 and not (b > r)):
                mp[x, y] = 0
    m = m.filter(ImageFilter.MinFilter(3))  # drop isolated specks (pipes, sand noise)
    # A metal shed + gable roof is convex on screen: fill the convex hull of the
    # detected metal so sun-warmed gable walls and skylights are kept whole.
    pts = [(x, y) for y in range(img.height) for x in range(img.width) if m.getpixel((x, y))]
    hull = convex_hull(pts)
    out = Image.new('L', img.size); ImageDraw.Draw(out).polygon(hull, fill=255)
    out = out.filter(ImageFilter.MaxFilter(3))
    poly_m = Image.new('L', img.size); ImageDraw.Draw(poly_m).polygon(poly, fill=255)
    return Image.composite(out, Image.new('L', img.size), poly_m)


def convex_hull(pts):
    pts = sorted(set(pts))
    cross = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo, hi = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], p) <= 0: hi.pop()
        hi.append(p)
    return lo[:-1] + hi[:-1]


def corners(mask):
    px = mask.load(); W, H = mask.size
    cols = [x for x in range(W) if any(px[x, y] for y in range(H))]
    low = lambda x: max(y for y in range(H) if px[x, y])
    x0, x1 = cols[0] + 2, cols[-1] - 2
    fx = max(cols, key=low)
    return (x0, low(x0)), (fx, low(fx)), (x1, low(x1))


def plan(L, F, R, to_l, e):
    """Uniform factor and anchor (lot units) keeping the box inside [-e,e]^2."""
    pts = [to_l(*p) for p in (L, F, R)]
    B = (pts[0][0] + pts[2][0] - pts[1][0], pts[0][1] + pts[2][1] - pts[1][1])
    us = [p[0] for p in pts] + [B[0]]; vs = [p[1] for p in pts] + [B[1]]
    k = TARGET
    for lo, hi in ((min(us), max(us)), (min(vs), max(vs))):
        k = min(k, 2 * e / (hi - lo))
    anchor = []
    for lo, hi in ((min(us), max(us)), (min(vs), max(vs))):
        Ln = (hi - lo) * k
        s_min, s_max = max(-e, hi - Ln), min(lo, e - Ln)
        s = min(max(lo - (Ln - (hi - lo)) / 2, s_min), s_max)  # grow evenly where possible
        anchor.append((s - k * lo) / (1 - k))
    return k, tuple(anchor), B


def main():
    manifests = [ROOT / 'src/realistic-manifest.json', ROOT / 'public/art/realistic/manifest.json']
    meta = json.loads(manifests[0].read_text())
    base = json.loads((SRC / 'manifest.json').read_text())
    report = {}
    for face in FACES:
        key = f'water_{face}'; m = base[key]
        img = Image.open(SRC / f'{key}.webp').convert('RGBA')
        cy = m['ay'] * m['h']; to_s, to_l = lot(256, cy)
        mask = hall_mask(img, HALL[face])
        L, F, R = corners(mask)
        k, A, B = plan(L, F, R, to_l, INNER_FACE.get(face, INNER))
        ax, ay_ = to_s(*A)
        # pad the top so the enlarged roof is never truncated
        bb = mask.getbbox(); top_new = ay_ + k * (bb[1] - ay_)
        pad = max(0, int(-top_new) + 3)
        canvas = Image.new('RGBA', (img.width, img.height + pad)); canvas.alpha_composite(img, (0, pad))
        hall = Image.new('RGBA', img.size); hall.paste(img, (0, 0), mask)
        Wk, Hk = round(img.width * k), round(img.height * k)
        big = hall.resize((Wk, Hk), Image.Resampling.LANCZOS)
        ox, oy = round(ax - ax * k), round(ay_ - ay_ * k) + pad
        layer = Image.new('RGBA', canvas.size); layer.alpha_composite(big, (max(0, ox), max(0, oy)),
                                                                      (max(0, -ox), max(0, -oy)))
        canvas.alpha_composite(layer)
        # objects in front of the hall (and both front walls) keep their own pixels on top
        keep = Image.new('L', img.size); kd = ImageDraw.Draw(keep)
        for poly in FRONT_OF_HALL[face]: kd.polygon(poly, fill=255)
        gl, gb, gr = to_s(-1, 1), to_s(1, 1), to_s(1, -1)  # front two compound edges
        for a, b in ((gl, gb), (gb, gr)):
            kd.polygon([(a[0], a[1] - 22), (b[0], b[1] - 22), (b[0], b[1] + 8), (a[0], a[1] + 8)], fill=255)
        # never re-paste the OLD hall itself, nor bare sand, over the enlarged hall
        from PIL import ImageChops
        keep = ImageChops.subtract(keep, mask.filter(ImageFilter.MaxFilter(3)))
        kp = keep.load(); ip = img.load()
        for y in range(img.height):
            for x in range(img.width):
                if kp[x, y] and layer.getpixel((x, y + pad))[3] > 0:
                    r, g, b, a = ip[x, y]
                    if r > b + 26 and r > 120 and r - g < 60 and not (r > 200 and g > 190):
                        kp[x, y] = 0
        front = Image.new('RGBA', img.size); front.paste(img, (0, 0), keep)
        canvas.alpha_composite(front, (0, pad))
        assert canvas.getchannel('A').getbbox()[1] >= 0
        canvas.save(OUT / f'{key}.webp', 'WEBP', quality=88, method=6)
        meta[key] = {**m, 'h': canvas.height, 'ay': round((cy + pad) / canvas.height, 6), 'hallScale': round(k, 3)}
        report[face] = (round(k, 3), pad, L, F, R)
    for p in manifests:
        d = json.loads(p.read_text()); d.update({k: v for k, v in meta.items() if k.startswith('water_')}); p.write_text(json.dumps(d))
    print(report)


if __name__ == '__main__':
    main()
