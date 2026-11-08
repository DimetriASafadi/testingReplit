#!/usr/bin/env python3
"""Rebuild ONLY the cattle-farm quartet: post-and-rail fencing with real gates,
hay manger + water trough, and photographic cattle cutouts instead of 8px dots.

Reuses the canonical farm camera/soil/barn (tools/build_canonical_farms.py) so the
ground, lot edge and barn stay identical to the accepted farm family. Other farms
are not touched. Cows are oriented per view (mirrored with the rotated heading),
so the herd is a physical arrangement seen from four genuine quarter turns.
Run: python3.13 tools/pack_cattle.py
"""
import json, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_canonical_farms as F

ROOT, KIT, OUT = F.ROOT, F.KIT, F.OUT
W, D, project, rotate = F.W, F.D, F.project, F.rotate
FACES = F.FACES
# ~1.4 m at the shoulder: 12 world px = one 3 m storey, slight legibility lift.
COW_H = 9.5
FENCE_H = 5.0
# (u, v, sprite, heading u/v sign): heading +1 = walking toward +u in world.
HERD = [(-.62, .30, 'holstein', 1), (-.22, .52, 'brown', -1), (.30, .46, 'holstein', -1),
        (.05, .16, 'brown', 1), (-.50, .72, 'brown', 1), (.46, .78, 'holstein', 1),
        (.50, -.40, 'brown', -1), (-.30, .05, 'holstein', -1)]


def kit_cow(name):
    """Small retained cutout (keeps art-src light; the 1024 source is cropped once)."""
    small = KIT / f'cow_{name}_kit.png'
    if not small.exists():
        src = Image.open(KIT / f'cow_{name}.png').convert('RGBA')
        src = src.crop(src.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox())
        src.thumbnail((180, 180), Image.Resampling.LANCZOS)
        src.save(small)
    return Image.open(small).convert('RGBA')


def fence_line(d, a, b, turn, gate=None):
    """Post-and-rail fence a->b (lot units); gate=(t0,t1) leaves an opening with
    stout gate posts and a half-open tubular farm gate swung inward."""
    n = max(2, round(abs(b[0]-a[0])/.11 + abs(b[1]-a[1])/.11))
    pt = lambda t: (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t)
    segs = [(0, 1)] if not gate else [(0, gate[0]), (gate[1], 1)]
    for t0, t1 in segs:
        for z, col in [(FENCE_H*.55, '#7a6448'), (FENCE_H, '#8e7656')]:
            d.line([project(*pt(t0), z, turn=turn), project(*pt(t1), z, turn=turn)], fill=col, width=1)
        for i in range(n+1):
            t = i/n
            if t0-1e-6 <= t <= t1+1e-6:
                d.line([project(*pt(t), 0, turn=turn), project(*pt(t), FENCE_H+.6, turn=turn)], fill='#5f4c36', width=1)
    if gate:
        g0, g1 = pt(gate[0]), pt(gate[1])
        for g in (g0, g1):
            p0, p1 = project(*g, 0, turn=turn), project(*g, FENCE_H+2, turn=turn)
            d.line([p0, p1], fill='#4a3c2c', width=2)
        # swung leaf: hinged at g0, opened ~60 degrees into the paddock
        du, dv = (g1[0]-g0[0])*.5, (g1[1]-g0[1])*.5
        inward = (-dv*.9+du*.45, du*.9+dv*.45)
        tip = (g0[0]+inward[0], g0[1]+inward[1])
        for z in (1.2, FENCE_H*.55, FENCE_H):
            d.line([project(*g0, z, turn=turn), project(*tip, z, turn=turn)], fill='#b7b9b0', width=1)
        d.line([project(*tip, 1.2, turn=turn), project(*tip, FENCE_H, turn=turn)], fill='#9a9c94', width=1)


def ibox(d, u, v, w, dd, h, top, side, turn):
    q = [(u-w, v-dd), (u+w, v-dd), (u+w, v+dd), (u-w, v+dd)]
    for i in range(4):
        a, b = q[i], q[(i+1) % 4]
        n = rotate(b[1]-a[1], a[0]-b[0], turn)
        if n[0]+n[1] > 0:
            d.polygon([project(*a, 0, turn=turn), project(*b, 0, turn=turn), project(*b, h, turn=turn), project(*a, h, turn=turn)], fill=side)
    d.polygon([project(*p, h, turn=turn) for p in q], fill=top)


def render(turn, cows, tank):
    image = Image.new('RGBA', (W, F.H))
    F.soil(image, 'cattle', turn)
    d = ImageDraw.Draw(image)
    # trampled paddock + hay strewn along the manger
    pad = Image.new('RGBA', image.size); pd = ImageDraw.Draw(pad)
    pd.polygon([project(u, v, turn=turn) for u, v in [(-.88, -.02), (.66, -.02), (.66, .9), (-.88, .9)]], fill=(124, 104, 72, 70))
    image.alpha_composite(pad.filter(ImageFilter.GaussianBlur(2)))
    rng = random.Random(4417)
    for _ in range(90):
        u, v = rng.uniform(-.8, .05), rng.uniform(-.04, .12)
        p = project(u, v, turn=turn); d.point(p, fill=(206, 182, 108, 200))
    # Painter's order for every object (fences split into world edges).
    E = .92
    edges = [((-E, -E), (E, -E), None), ((E, -E), (E, E), None),
             ((E, E), (-E, E), (.03, .14)),  # main gate opens onto the service path
             ((-E, E), (-E, -E), None),
             ((.70, .92), (.70, -.02), (.30, .52)),  # paddock / service lane divider + gate
             ((.70, -.02), (-.86, -.02), (.0, .02))]  # paddock fence in front of barn
    items = []
    for a, b, gate in edges:
        mid = ((a[0]+b[0])/2, (a[1]+b[1])/2)
        items.append((sum(rotate(*mid, turn)) - .001, 'fence', (a, b, gate)))
    items.append((sum(rotate(-.36, -.41, turn)), 'barn', None))
    items.append((sum(rotate(-.40, .06, turn)), 'manger', None))
    items.append((sum(rotate(-.66, .62, turn)), 'trough', None))
    items.append((sum(rotate(-.77, .80, turn)), 'tank', None))
    for u, v, kind, head in HERD:
        items.append((sum(rotate(u, v, turn)), 'cow', (u, v, kind, head)))
    # soft contact shadows first (fixed screen light, like other farms)
    sh = Image.new('RGBA', image.size); sd = ImageDraw.Draw(sh)
    for u, v, *_ in HERD:
        x, y = project(u, v, turn=turn)
        sd.ellipse((x-7*D*.6, y-1.4*D, x+9*D*.6, y+1.8*D), fill=(36, 32, 22, 85))
    image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(.9)))
    # Long fence edges cannot be depth-sorted as points against the whole lot:
    # back-facing perimeter edges go first, front ones last.
    def key(it):
        k, kind, data = it
        if kind == 'fence':
            a, b, _ = data
            m = max(sum(rotate(*a, turn)), sum(rotate(*b, turn)))
            n = min(sum(rotate(*a, turn)), sum(rotate(*b, turn)))
            if abs(abs(a[0]) - E) < 1e-6 and abs(abs(b[0]) - E) < 1e-6 or abs(abs(a[1]) - E) < 1e-6 and abs(abs(b[1]) - E) < 1e-6:
                return -9 if m+n < 0 else 9
        return k
    for _, kind, data in sorted(items, key=key):
        d = ImageDraw.Draw(image)
        if kind == 'fence':
            fence_line(d, data[0], data[1], turn, data[2])
        elif kind == 'barn':
            F.barn(image, turn)
        elif kind == 'manger':
            ibox(d, -.40, .05, .40, .035, 2.4, '#a8925e', '#5e4c36', turn)
        elif kind == 'trough':
            ibox(d, -.66, .62, .09, .035, 2.4, '#5d8aa0', '#8a8d86', turn)
        elif kind == 'tank':
            t = tank.resize((round(tank.width*7*D/tank.height), round(7*D)), Image.Resampling.LANCZOS)
            x, y = project(-.77, .80, turn=turn); image.alpha_composite(t, (round(x-t.width/2), round(y-t.height)))
        else:
            u, v, sprite, head = data
            # Heading in world (+u or -u); screen direction after rotation.
            hu, hv = rotate(head, 0, turn)
            screen_dx = hu - hv  # >0 means facing screen-right
            src = cows[sprite]
            if screen_dx > 0:
                src = src.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            h = round(COW_H*D); w = round(src.width*h/src.height)
            # Foreshortening: a cow walking toward/away from the camera reads shorter.
            if abs(hu + hv) > 0 and abs(screen_dx) < 1e-6:
                w = round(w*.62)
            c = src.resize((w, h), Image.Resampling.LANCZOS).filter(ImageFilter.UnsharpMask(.5, 90, 2))
            x, y = project(u, v, turn=turn)
            image.alpha_composite(c, (round(x-c.width/2), round(y-c.height*.94)))
    top, bottom = image.getchannel('A').getbbox()[1::2]
    image = image.crop((0, top, W, bottom))
    return image, {'w': W, 'h': image.height, 'ay': round((F.CY-top)/image.height, 6),
                   'ground': {'w': W, 'h': W/2}, 'canonicalFarm': 1, 'cameraGround': 1}


def main():
    cows = {}
    for n in ['holstein', 'brown']:
        c = kit_cow(n)
        cows[n] = ImageEnhance.Color(c).enhance(.92)
    tank = Image.open(KIT / 'tank.png').convert('RGBA')
    paths = [ROOT / 'src/realistic-manifest.json', OUT / 'manifest.json']
    metas = {}
    for turn_i, face in enumerate(FACES):
        key = 'farm_cattle' if face == 'front' else f'cattle_{face}'
        image, meta = render((-turn_i) % 4, cows, tank)
        image.save(OUT / 's' / f'{key}.webp', 'WEBP', quality=90, method=6)
        metas[key] = meta
    for p in paths:
        m = json.loads(p.read_text()); m.update(metas); p.write_text(json.dumps(m))
    print('cattle quartet rebuilt', {k: (v['w'], v['h']) for k, v in metas.items()})


if __name__ == '__main__':
    main()
