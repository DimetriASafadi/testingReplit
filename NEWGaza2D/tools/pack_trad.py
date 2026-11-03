#!/usr/bin/env python3
"""Pack the Gaza traditional 3-storey family apartment (traditional_housing / trad_*).

Master: art-src/trad/trad_sheet.png (gitignored), ONE generated 2x2 sheet of the same
building: TL=front, TR=right, BL=back, BR=left.
Per face: neutral grey backdrop + cast backdrop shadow are flood-filled away from the
border (warm sandstone/plaster and enclosed roof tanks stay opaque), trimmed, the parcel
wall's ground diamond measured (extreme columns = left/right vertices at the wall BASE,
lowest opaque centre pixel = front vertex), the small residual vertical error corrected to
an exact 2:1 ground, and written as a bounded WebP (<=512 px). Prints manifest entries and
the measured storey pitch (front corner: ground -> parapet base / 3).
Run: python3.13 tools/pack_trad.py
"""
import json, sys
from collections import deque
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art-src/trad/trad_sheet.png'
OUT = ROOT / 'public/art/realistic/s'
FACES = {'front': (0, 0), 'right': (1, 0), 'back': (0, 1), 'left': (1, 1)}
MAX_W = 512

def cut(img):
    w, h = img.size; px = img.load()
    def bg(p): r, g, b = p[:3]; return max(r, g, b) - min(r, g, b) < 22 and min(r, g, b) > 100
    seen = bytearray(w * h); q = deque()
    for x in range(w): q.extend([(x, 0), (x, h - 1)])
    for y in range(h): q.extend([(0, y), (w - 1, y)])
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]: continue
        seen[y * w + x] = 1
        if not bg(px[x, y]): continue
        px[x, y] = (0, 0, 0, 0)
        q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    return img.crop(img.getbbox())

def measure(img):
    w, h = img.size; a = img.getchannel('A').load(); op = lambda x, y: a[x, y] > 40
    def base(x):
        for y in range(h - 1, -1, -1):
            if op(x, y): return y
        return 0
    yl, yr = base(2), base(w - 3)
    bottom = max(base(x) for x in range(w // 2 - 12, w // 2 + 12))
    cy = (yl + yr) / 2; hw = (w - 5) / 2; hh = bottom - cy
    return cy, hw, hh, bottom

CANON_GW = 438  # canonical ground diamond span shared by all faces (front face native)

def main():
    """Uniform (isotropic) resize so every face's measured ground diamond is exactly
    CANON_GW x CANON_GW/2, then pad all four into one common canvas with a common anchor."""
    sheet = Image.open(SRC).convert('RGBA'); S = sheet.width // 2
    faces = {}
    for face, (i, j) in FACES.items():
        img = cut(sheet.crop((i * S, j * S, i * S + S, j * S + S)))
        cy, hw, hh, bottom = measure(img)
        s = CANON_GW / (2 * hw)
        W, H = round(img.width * s), round(img.height * s)
        faces[face] = (img.resize((W, H), Image.LANCZOS), (bottom - hw / 2) * s, s)
    CW = max(f[0].width for f in faces.values()); CW += CW % 2
    above = max(f[1] for f in faces.values()); below = max(f[0].height - f[1] for f in faces.values())
    CH = round(above + below)
    assert CW <= MAX_W and CH <= MAX_W, (CW, CH)
    meta = {}
    for face, (img, gcy, s) in faces.items():
        c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
        c.alpha_composite(img, (round((CW - img.width) / 2), round(above - gcy)))
        c.save(OUT / f'trad_{face}.webp', 'WEBP', quality=80, alpha_quality=90, method=6)
        meta[f'trad_{face}'] = {'w': CW, 'h': CH, 'ay': round(above / CH, 6),
                                'ground': {'w': CANON_GW, 'h': CANON_GW / 2}, 'uniformScale': round(s, 4)}
    print(json.dumps(meta))

if __name__ == '__main__':
    main()
