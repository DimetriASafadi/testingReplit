#!/usr/bin/env python3
"""Canonical four-view zoo: rebuilt habitat (no legacy toy animals) on the true 2:1 plane.

Habitat (sand paths, central pond, four fenced paddocks, shelters, troughs, trees) is
projected from lot coordinates for each quarter turn; upright cutouts (art-src/farm-kit
trees, art-src/zoo-kit semi-realistic animals) stay vertical at metric heights. Each
animal is placed exactly once in a fixed paddock, so all four views show the same zoo.
Light is fixed (shadows to +x/+y) and does not rotate.
Run: python3.13 tools/build_zoo.py
"""
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/art/realistic'
FARM = ROOT / 'art-src/farm-kit'
ZOO = ROOT / 'art-src/zoo-kit'
W, CY = 384, 236
FACES = ['front', 'right', 'back', 'left']
PXM = 7.8  # source px per metre of height (metric x1.2 for phone legibility)

def rotate(u, v, t):
    for _ in range(t % 4): u, v = -v, u
    return u, v

def P(u, v, z=0, t=0):
    u, v = rotate(u, v, t)
    return (W / 2 + 96 * (u - v), CY + 48 * (u + v) - z)

def cut(path, sat=1.0):
    im = Image.open(path).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox())
    return ImageEnhance.Color(im).enhance(sat)

# paddock layout in lot units (quadrants separated by a cross of paths)
PADDOCKS = [(-.93, -.12, -.93, -.12), (.12, .93, -.93, -.12), (-.93, -.12, .12, .93), (.12, .93, .12, .93)]
ANIMALS = [  # name, u, v, height m, flip
    ('giraffe', -.62, -.42, 5.0, 0), ('giraffe', -.36, -.66, 4.6, 1), ('oryx', -.70, -.20, 1.75, 0),
    ('elephant', .52, -.55, 3.2, 1), ('elephant', .30, -.30, 2.6, 0),
    ('zebra', -.62, .40, 1.95, 0), ('zebra', -.40, .62, 1.9, 1), ('zebra', -.28, .36, 1.85, 0), ('ostrich', -.75, .70, 2.6, 1),
    ('lion', .48, .62, 1.35, 1), ('lion', .66, .38, 1.3, 0),
]
TREES = [('palm', -.85, -.85, 64), ('olive', -.22, -.86, 36), ('cypress', .86, -.86, 46), ('olive', .86, -.22, 40),
         ('palm', -.86, .22, 58), ('olive', -.86, .86, 38), ('palm', .86, .86, 60), ('olive', .25, .86, 36),
         ('olive', -.25, -.25, 30), ('cypress', .22, -.86, 44)]
SHELTERS = [(-.80, -.70, (148, 118, 84)), (.80, -.78, (128, 120, 104)), (-.30, .82, (150, 124, 88)), (.80, .20, (136, 112, 82))]

def poly(d, pts, t, fill, z=0, outline=None):
    d.polygon([P(u, v, z, t) for u, v in pts], fill=fill, outline=outline)

def ibox(d, t, u, v, w, dd, h, col):
    q = [(u - w, v - dd), (u + w, v - dd), (u + w, v + dd), (u - w, v + dd)]
    g = [P(*p, 0, t) for p in q]; tp = [P(*p, h, t) for p in q]
    for i in range(4):
        j = (i + 1) % 4; a, b = rotate(*q[i], t), rotate(*q[j], t); nx, ny = b[1] - a[1], a[0] - b[0]
        if nx + ny > 0: d.polygon([g[i], g[j], tp[j], tp[i]], fill=tuple(int(c * (.88 if ny > nx else .68)) for c in col))
    # pitched tin roof
    d.polygon(tp, fill=(118, 122, 112)); d.line(tp + [tp[0]], fill=(84, 86, 78))

def render(t, trees, animals):
    img = Image.new('RGBA', (W, 400)); d = ImageDraw.Draw(img, 'RGBA')
    dia = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    mask = Image.new('L', img.size); ImageDraw.Draw(mask).polygon([P(*q, 0, t) for q in dia], fill=255)
    tex = Image.open(OUT / 'ground-earth.jpg').convert('RGB').resize((W, W))
    tex = Image.blend(ImageEnhance.Color(tex).enhance(.4), Image.new('RGB', (W, W), '#8e8a62'), .62)
    plane = tex.transform(img.size, Image.Transform.AFFINE, (1, 2, -2 * CY, -1, 2, W - 2 * CY), Image.Resampling.BICUBIC).convert('RGBA')
    img.paste(plane, (0, 0), mask)
    # paddock grass / dust beds
    tones = [(128, 140, 84, 200), (164, 146, 108, 190), (120, 138, 82, 200), (176, 154, 104, 190)]
    for (u0, u1, v0, v1), tone in zip(PADDOCKS, tones):
        poly(d, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], t, tone)
    # sand paths (cross + perimeter promenade) and the central pond plaza
    for q in [[(-.1, -1), (.1, -1), (.1, 1), (-.1, 1)], [(-1, -.1), (1, -.1), (1, .1), (-1, .1)]]:
        poly(d, q, t, (214, 196, 158, 255))
    circ = lambda r: [(r * math.cos(a / 40 * 2 * math.pi), r * math.sin(a / 40 * 2 * math.pi)) for a in range(40)]
    poly(d, circ(.3), t, (206, 188, 150, 255)); poly(d, circ(.21), t, (150, 140, 118, 255)); poly(d, circ(.185), t, (78, 132, 146, 255))
    poly(d, [(x * .6 - .05, y * .45 - .05) for x, y in circ(.12)], t, (140, 186, 196, 160))
    # paddock ponds / troughs
    for u, v in [(-.45, -.28), (.62, -.25), (-.68, .62), (.30, .45)]:
        poly(d, [(u + .07 * math.cos(a / 16 * 6.283), v + .045 * math.sin(a / 16 * 6.283)) for a in range(16)], t, (84, 128, 136, 255))
    img.alpha_composite(Image.new('RGBA', img.size))
    # shadows (fixed sun)
    sh = Image.new('RGBA', img.size); sd = ImageDraw.Draw(sh)
    for kind, u, v, h in trees:
        x, y = P(u, v, 0, t); sd.ellipse((x - 3, y - 3, x + h * .55, y + h * .16), fill=(36, 36, 24, 70))
    for name, u, v, hm, f in ANIMALS:
        x, y = P(u, v, 0, t); r = hm * PXM * .5 + 3; sd.ellipse((x - r * .6, y - 2, x + r, y + 3), fill=(36, 36, 24, 80))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(1.2)))
    # depth-sorted uprights: fences, shelters, trees, animals
    items = []
    for (u0, u1, v0, v1) in PADDOCKS:
        for a, b in [((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))]:
            for k in range(6):
                p0 = (a[0] + (b[0] - a[0]) * k / 6, a[1] + (b[1] - a[1]) * k / 6); p1 = (a[0] + (b[0] - a[0]) * (k + 1) / 6, a[1] + (b[1] - a[1]) * (k + 1) / 6)
                items.append((sum(rotate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, t)), 'fence', (p0, p1)))
    for u, v, col in SHELTERS: items.append((sum(rotate(u, v, t)), 'shelter', (u, v, col)))
    for tr in trees: items.append((sum(rotate(tr[1], tr[2], t)) , 'tree', tr))
    for an in ANIMALS: items.append((sum(rotate(an[1], an[2], t)), 'animal', an))
    items.sort(key=lambda i: i[0])
    for _, kind, it in items:
        if kind == 'fence':
            (a, b) = it
            for z in (4, 8): d.line([P(*a, z, t), P(*b, z, t)], fill=(92, 80, 62, 230), width=1)
            pa = P(*a, 0, t); d.line([pa, (pa[0], pa[1] - 9)], fill=(70, 60, 46, 255), width=1)
        elif kind == 'shelter':
            u, v, col = it; ibox(d, t, u, v, .09, .07, 16, col)
        elif kind == 'tree':
            k, u, v, h = it; src = trees_src[k]; im = src.resize((max(1, round(src.width * h / src.height)), h), Image.LANCZOS)
            x, y = P(u, v, 0, t); img.alpha_composite(im, (round(x - im.width / 2), round(y - im.height)))
        else:
            name, u, v, hm, f = it; src = animals[name]
            if (f + t) % 2: src = src.transpose(Image.FLIP_LEFT_RIGHT)
            h = hm * PXM; im = src.resize((max(1, round(src.width * h / src.height)), max(1, round(h))), Image.LANCZOS)
            x, y = P(u, v, 0, t); img.alpha_composite(im, (round(x - im.width / 2), round(y - im.height + 1)))
    # entrance gate on the +v path end
    gx, gy = P(0, 1, 0, t)
    d.line(P(-.1, .98, 0, t) + P(-.1, .98, 18, t), fill=(110, 84, 60), width=2)
    d.line(P(.1, .98, 0, t) + P(.1, .98, 18, t), fill=(110, 84, 60), width=2)
    d.line(P(-.12, .98, 18, t) + P(.12, .98, 18, t), fill=(150, 64, 46), width=3)
    d.line([P(*q, 0, t) for q in dia] + [P(-1, -1, 0, t)], fill=(186, 172, 140), width=1)
    img.putalpha(Image.composite(img.getchannel('A'), Image.new('L', img.size), Image.eval(mask, lambda v: 255) if False else img.getchannel('A')))
    top, bottom = img.getchannel('A').getbbox()[1::2]
    img = img.crop((0, top, W, bottom))
    return img, {'w': W, 'h': img.height, 'ay': round((CY - top) / img.height, 6), 'ground': {'w': W, 'h': W / 2}, 'cameraGround': 1}

trees_src = {}
def main():
    global trees_src
    trees_src = {k: cut(FARM / f'{k}.png') for k in ['olive', 'palm', 'cypress']}
    animals = {n: cut(ZOO / f'{n}.png', .92) for n in ['giraffe', 'zebra', 'elephant', 'lion', 'ostrich', 'oryx']}
    manifests = [ROOT / 'src/realistic-manifest.json', OUT / 'manifest.json']
    ms = [json.loads(p.read_text()) for p in manifests]
    for i, face in enumerate(FACES):
        img, meta = render((-i) % 4, TREES, animals)
        img.save(OUT / 's' / f'zoo_{face}.webp', 'WEBP', quality=93, method=6)
        for m in ms: m[f'zoo_{face}'] = meta
    for p, m in zip(manifests, ms): p.write_text(json.dumps(m))
    print('zoo views rebuilt')

if __name__ == '__main__':
    main()
