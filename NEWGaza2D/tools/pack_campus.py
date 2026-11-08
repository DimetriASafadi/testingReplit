#!/usr/bin/env python3
"""Grow small-footprint families into real campuses WITHOUT changing their door/floor pitch.

The accepted single-building views (art-src/campus-base/{stem}_{face}.webp, 196px ground)
are composited 1:1 (never rescaled) as three buildings of one complex on a wider ground
diamond; the fourth quadrant becomes the campus yard (loading/stock, mall plaza or the
residential courtyard). Each building keeps a fixed physical rotation, so every view shows
the same layout from a genuine quarter turn: view t of slot rotation r uses face (t+r)%4.
architectural-scale.ts must reference the NEW canvas width with the SAME pixel pitch.
Run: python3.13 tools/pack_campus.py
"""
import json, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / 'art-src/campus-base'
KIT = ROOT / 'art-src/farm-kit'
OUT = ROOT / 'public/art/realistic/s'
FACES = ['front', 'right', 'back', 'left']
# new ground width (px) = calibrated campus land / calibrated px scale
CAMPUS = {'food_factory': (476, 'factory'), 'drinks': (462, 'factory'), 'juicef': (462, 'factory'),
          'work': (420, 'factory'), 'wood': (512, 'lumber'), 'complex': (392, 'housing'), 'tmall': (392, 'mall'), 'mmall': (392, 'mall')}
# Task #106 (user, explicit): enlarge the BUILDING CORE of these families, not the
# yard and never by repeating small halls. One accepted building, composited 1:1
# (same pixels, same design), sits on a tighter ground so the runtime renders the
# whole parcel - and therefore the building - larger. architectural-scale.ts
# CORE_ENLARGE carries the matching factor. Only these stems are regenerated:
# both malls (and 'work') stay byte-for-byte as accepted.
CORE = {'food_factory': 270, 'drinks': 270, 'juicef': 270, 'wood': 270, 'complex': 280}
ONLY = set(CORE)
SRC_G = 196

def rotate(u, v, turn):
    for _ in range(turn % 4): u, v = -v, u
    return u, v

def main():
    manifest = json.loads((ROOT / 'src/realistic-manifest.json').read_text())
    base_meta = json.loads((BASE / 'manifest.json').read_text())  # single-building baseline metadata
    tree = Image.open(KIT / 'olive.png').convert('RGBA')
    for stem, (Wn, kind) in CAMPUS.items():
        if stem not in ONLY: continue
        Wn = CORE.get(stem, Wn)
        c = 1 - SRC_G / Wn  # slot centre (lot units) so each building hugs its corner
        slots = [((-c, -c), 0)] if stem in CORE else [((-c, -c), 0), ((c, -c), 1), ((-c, c), 3)]
        srcs = [Image.open(BASE / f'{stem}_{f}.webp').convert('RGBA') for f in FACES]
        top_need = Wn / 4 + max(s.height * base_meta[f'{stem}_{f}']['ay'] - SRC_G / 4 for s, f in zip(srcs, FACES)) + 8
        CY = round(top_need); H = CY + Wn // 4 + 2
        for t, face in enumerate(FACES):
            turn = (-t) % 4
            P = lambda u, v, z=0: (Wn / 2 + (u - v) * Wn / 4, CY + (u + v) * Wn / 8 - z)
            img = Image.new('RGBA', (Wn, H)); d = ImageDraw.Draw(img)
            dia = [P(*rotate(*q, turn)) for q in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
            ground = {'lumber': (170, 156, 128), 'factory': (164, 158, 142), 'housing': (196, 184, 160), 'mall': (204, 194, 172)}[kind]
            d.polygon(dia, fill=ground + (255,))
            # paving joints along the real lot axes
            for k in range(1, 16):
                a = -1 + k / 8
                for q0, q1 in [((a, -1), (a, 1)), ((-1, a), (1, a))]:
                    d.line([P(*rotate(*q0, turn)), P(*rotate(*q1, turn))], fill=tuple(int(g * .9) for g in ground) + (110,), width=1)
            d.line(dia + [dia[0]], fill=(110, 104, 92, 200), width=1)
            yard(img, d, P, turn, kind, c, tree, stem)
            items = sorted(slots, key=lambda s: sum(rotate(*s[0], turn)))
            for (u, v), r in items:
                face_i = (t + r) % 4; src = srcs[face_i]; meta = base_meta[f'{stem}_{FACES[face_i]}']
                x, y = P(*rotate(u, v, turn))
                img.alpha_composite(src, (round(x - src.width / 2), round(y - src.height * meta['ay'])))
            bbox = img.getchannel('A').getbbox(); top = bbox[1]
            img = img.crop((0, top, Wn, H))
            img.save(OUT / f'{stem}_{face}.webp', 'WEBP', quality=92, method=6)
            manifest[f'{stem}_{face}'] = {'w': Wn, 'h': img.height, 'ay': round((CY - top) / img.height, 6), 'ground': {'w': Wn, 'h': Wn / 2}}
        print(stem, Wn)
    for p in [ROOT / 'src/realistic-manifest.json', ROOT / 'public/art/realistic/manifest.json']:
        m = json.loads(p.read_text()); m.update({k: v for k, v in manifest.items() if k.rsplit('_', 1)[0] in ONLY}); p.write_text(json.dumps(m))

def ibox(d, P, turn, u, v, w, dd, h, col):
    """Isometric box on the lot (sun upper-left: +b face lit, +a face shaded)."""
    q = [(u - w, v - dd), (u + w, v - dd), (u + w, v + dd), (u - w, v + dd)]
    g = [P(*rotate(*p, turn)) for p in q]; tp = [P(*rotate(*p, turn), h) for p in q]
    d.polygon([(x + h * .35, y + h * .2) for x, y in g], fill=(40, 36, 28, 60))
    for i in range(4):
        j = (i + 1) % 4; a, b = rotate(*q[i], turn), rotate(*q[j], turn)
        nx, ny = b[1] - a[1], a[0] - b[0]
        if nx + ny > 0:
            f = .9 if ny > nx else .7
            d.polygon([g[i], g[j], tp[j], tp[i]], fill=tuple(int(cc * f) for cc in col) + (255,))
    d.polygon(tp, fill=col + (255,))

def yard(img, d, P, turn, kind, c, tree, stem):
    r = random.Random(hash(stem) & 0xffff); u0, v0 = c, c; s = 1 - c  # yard quadrant centre / half size
    if kind == 'factory':
        # loading apron lines + palletised goods, process tanks and a covered dock canopy
        for k in range(-2, 3):
            d.line([P(*rotate(u0 + k * s * .3, v0 - s * .85, turn)), P(*rotate(u0 + k * s * .3, v0 - s * .2, turn))], fill=(232, 222, 180, 200), width=1)
        boxes = []
        for i in range(3):
            for j in range(2):
                boxes.append((u0 - s * .55 + i * s * .32, v0 + s * .25 + j * s * .3, s * .1, s * .1, 7 + 3 * ((i + j) % 2),
                               (150, 128, 92) if stem != 'drinks' and stem != 'juicef' else (96, 136, 128)))
        for k in range(2):
            boxes.append((u0 + s * .55, v0 - s * .55 + k * s * .4, s * .13, s * .13, 22, (196, 198, 190)))
        boxes.append((u0 + s * .5, v0 + s * .45, s * .3, s * .22, 12, (128, 138, 132)))
        for b in sorted(boxes, key=lambda b: sum(rotate(b[0], b[1], turn))): ibox(d, P, turn, *b)
    elif kind == 'lumber':
        # timber stock yard: stickered plank stacks, log piles and a drying shed (single storey)
        boxes = []
        for i in range(4):
            for j in range(3):
                boxes.append((u0 - s * .7 + i * s * .3, v0 - s * .7 + j * s * .3, s * .11, s * .08, 7 + 3 * ((i + j) % 2), (186, 146, 96) if (i + j) % 3 else (160, 120, 78)))
        for k in range(4):
            boxes.append((u0 - s * .7 + k * s * .3, v0 + s * .4, s * .11, s * .2, 6, (128, 92, 60)))
        # cross-yard timber run filling the open forecourt between halls
        for k in range(5):
            boxes.append((-c * .2 + k * c * .12, c * .15, c * .04, c * .1, 5, (176, 138, 92)))
        boxes.append((u0 + s * .52, v0 + s * .2, s * .26, s * .4, 11, (150, 140, 120)))
        for b in sorted(boxes, key=lambda b: sum(rotate(b[0], b[1], turn))): ibox(d, P, turn, *b)
    elif kind == 'mall':
        # forecourt plaza: shade sails over seating, planters with trees, parking bays
        for k in range(5):
            a = P(*rotate(u0 + s * .7, v0 - s * .8 + k * s * .4, turn)); b = P(*rotate(u0 + s * .2, v0 - s * .8 + k * s * .4, turn))
            d.line([a, b], fill=(245, 240, 222, 220), width=1)
        trees(img, P, turn, [(u0 - s * .55 + i * s * .37, v0 + s * .6) for i in range(4)] + [(u0 - s * .6, v0 - s * .2)], tree, 20)
        ibox(d, P, turn, u0 - s * .1, v0 - s * .1, s * .22, s * .22, 2, (170, 156, 130))
    else:
        # residential courtyard: lawn, playground and shade trees
        q = [P(*rotate(*p, turn)) for p in [(u0 - s * .85, v0 - s * .85), (u0 + s * .85, v0 - s * .85), (u0 + s * .85, v0 + s * .85), (u0 - s * .85, v0 + s * .85)]]
        d.polygon(q, fill=(118, 150, 76, 255), outline=(214, 200, 170, 255))
        ibox(d, P, turn, u0, v0, s * .2, s * .2, 1, (194, 120, 86))
        trees(img, P, turn, [(u0 - s * .6, v0 - s * .6), (u0 + s * .6, v0 - s * .55), (u0 - s * .55, v0 + s * .6), (u0 + s * .55, v0 + s * .6)], tree, 20)

def trees(img, P, turn, pts, tree, hpx):
    sh = Image.new('RGBA', img.size); sd = ImageDraw.Draw(sh)
    pts = sorted(pts, key=lambda p: sum(rotate(*p, turn)))
    for u, v in pts:
        x, y = P(*rotate(u, v, turn)); sd.ellipse((x - 1, y - 2, x + hpx * .5, y + 3), fill=(40, 38, 28, 70))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(.8)))
    t = tree.resize((round(tree.width * hpx / tree.height), hpx), Image.LANCZOS)
    for u, v in pts:
        x, y = P(*rotate(u, v, turn)); img.alpha_composite(t, (round(x - t.width / 2), round(y - t.height)))

if __name__ == '__main__':
    main()
