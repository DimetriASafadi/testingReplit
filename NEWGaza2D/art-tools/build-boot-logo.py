#!/usr/bin/env python3
"""Cut the NEW GAZA opening logo into animated layers.

Source (exact, never regenerated):  attached_assets/NewGazaImage_1793705914489.jpeg (1354x1161)
Repair pixels only:                 NEWGaza2D/art-tools/sources/boot-clean-plate.webp (AI clean plate,
                                    used solely beneath the masks of separately cut moving parts)
Output:                             public/art/boot-logo/*.webp + manifest.json

Working space is 1024x878 (native-ish downscale of the source). All coordinates below are in it.
Run:  python3.13 art-tools/build-boot-logo.py   (Pillow + numpy)
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'attached_assets/NewGazaImage_1793705914489.jpeg')
PLATE = os.path.join(ROOT, 'NEWGaza2D/art-tools/sources/boot-clean-plate.webp')
OUT = os.path.join(ROOT, 'NEWGaza2D/public/art/boot-logo')
W, H = 1024, 878
os.makedirs(OUT, exist_ok=True)

src = Image.open(SRC).convert('RGB').resize((W, H), Image.LANCZOS)
plate = Image.open(PLATE).convert('RGB').resize((W, H), Image.LANCZOS)
S = np.asarray(src).astype(np.float32)
P = np.asarray(plate).astype(np.float32)
R, G, B = S[..., 0], S[..., 1], S[..., 2]
mx, mn = S.max(-1), S.min(-1)
sat = (mx - mn) / np.maximum(mx, 1)


def poly(points):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon(points, fill=255)
    return np.asarray(m) > 0


def dil(m, px):
    im = Image.fromarray((m * 255).astype(np.uint8))
    while px > 0:
        k = min(px, 4)
        im = im.filter(ImageFilter.MaxFilter(2 * k + 1))
        px -= k
    return np.asarray(im) > 127


def ero(m, px):
    return ~dil(~m, px)


def close(m, px):
    return ero(dil(m, px), px)


def fill_holes(m):
    """Fill enclosed holes (letter counters) via flood fill of the outside."""
    im = Image.fromarray(np.where(m, 0, 255).astype(np.uint8))
    im = im.crop((0, 0, W, H))
    pad = Image.new('L', (W + 2, H + 2), 255)
    pad.paste(im, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    a = np.asarray(pad)[1:-1, 1:-1]
    return a != 128


def keep_large(m, min_px):
    """Drop specks: morphological opening, then geodesic reconstruction inside m."""
    r = 1 if min_px < 100 else (2 if min_px < 1000 else 4)
    seed = dil(ero(m, r), r) & m
    for _ in range(12):
        seed = dil(seed, 2) & m
    return seed


def edge_background(rgb):
    """Edge-connected near-white background; interior whites (flag) are kept."""
    mxx, mnn = rgb.max(-1), rgb.min(-1)
    cand = (mnn > 226) & ((mxx - mnn) < 26)
    im = Image.fromarray(np.where(cand, 255, 0).astype(np.uint8)).copy()
    for x in range(0, W, 3):
        for y in (0, H - 1):
            if im.getpixel((x, y)) == 255:
                ImageDraw.floodfill(im, (x, y), 128)
    for y in range(0, H, 3):
        for x in (0, W - 1):
            if im.getpixel((x, y)) == 255:
                ImageDraw.floodfill(im, (x, y), 128)
    return np.asarray(im) == 128


def soft_alpha(fg, rgb, bg_mask):
    """Anti-aliased alpha: 1px feather, plus whiteness ramp on the boundary band."""
    a = fg.astype(np.float32)
    band = dil(fg, 2) & ~ero(fg, 2)
    whiteness = np.clip((rgb.min(-1) - 200) / 55, 0, 1)
    a = np.where(band & bg_mask, np.minimum(a, 1 - whiteness) * 0 + (1 - whiteness) * 0.0, a)
    a = np.where(band & fg, np.clip(1 - whiteness * 0.85, 0, 1), a)
    im = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    return np.asarray(im).astype(np.float32) / 255 * fg_dilated_guard(fg)


def fg_dilated_guard(fg):
    return dil(fg, 1).astype(np.float32)


def decontaminate(rgb, a):
    """Remove white matte from semi-transparent edge pixels (prevents halos on navy)."""
    a3 = np.clip(a, 1e-3, 1)[..., None]
    out = (rgb - (1 - a3) * 255) / a3
    return np.where(a[..., None] < 0.995, np.clip(out, 0, 255), rgb)


manifest = {'source': 'attached_assets/NewGazaImage_1793705914489.jpeg', 'size': [W, H], 'layers': {}}
total_decoded = 0


def save(name, rgb, alpha, pivot=None, pad=2):
    global total_decoded
    ys, xs = np.nonzero(alpha > 0.01)
    x0, y0 = max(xs.min() - pad, 0), max(ys.min() - pad, 0)
    x1, y1 = min(xs.max() + pad + 1, W), min(ys.max() + pad + 1, H)
    rgba = np.dstack([decontaminate(rgb, alpha), alpha * 255]).astype(np.uint8)
    # Do not let a lossy encoder invent RGB bands underneath transparent pixels.
    # Some image consumers inspect/upload unassociated color before applying alpha.
    # Preserve exact RGBA, including clean zero-color transparent padding.
    rgba[rgba[..., 3] == 0, :3] = 0
    crop = Image.fromarray(rgba, 'RGBA').crop((int(x0), int(y0), int(x1), int(y1)))
    path = os.path.join(OUT, f'{name}.webp')
    crop.save(path, 'WEBP', lossless=True, exact=True, method=6)
    decoded = np.asarray(Image.open(path).convert('RGBA'))
    assert not np.any(decoded[decoded[..., 3] == 0, :3]), f'Hidden RGB contamination: {name}'
    cw, ch = crop.size
    total_decoded += cw * ch * 4
    entry = {'file': f'{name}.webp', 'x': int(x0), 'y': int(y0), 'w': cw, 'h': ch,
             'bytes': os.path.getsize(path),
             'css': {'left': f'{x0 / W * 100:.3f}%', 'top': f'{y0 / H * 100:.3f}%',
                     'width': f'{cw / W * 100:.3f}%'}}
    if pivot:
        entry['pivot'] = {'x': pivot[0], 'y': pivot[1],
                          'origin': f'{pivot[0] / W * 100:.3f}% {pivot[1] / H * 100:.3f}%'}
    manifest['layers'][name] = entry
    print(name, entry['css'], cw, ch, entry['bytes'])


bg_src = edge_background(S)
fg_src = ~bg_src
yellow = (R > 185) & (G > 120) & (B < 140) & (R - B > 90)
dark = mx < 95

# ---- EN title on stone: yellow glyph faces + dark outline/drop shadow
en_box = poly([(130, 368), (950, 368), (950, 572), (130, 572)])
en_core = keep_large(close(yellow & en_box, 2), 400)
en_core = fill_holes(en_core)
en = (dil(en_core, 6) | np.roll(dil(en_core, 5), 7, axis=0)) & en_box
en |= dil(en_core, 10) & en_box & dark & (np.roll(dil(en_core, 1), 8, axis=0))  # shadow below
en = close(en, 2) & fg_src

# ---- AR title on wood: brighter yellow than wood grain
ar_box = poly([(280, 572), (800, 572), (800, 700), (280, 700)])
ar_yel = (R > 215) & (G > 165) & (B < 150) & ar_box
ar_core = fill_holes(keep_large(close(ar_yel, 2), 120))
ar = (dil(ar_core, 4) | np.roll(dil(ar_core, 3), 4, axis=0)) & ar_box & fg_src

# ---- Flag cloth (right of pole); pole stays in base
flag_box = poly([(710, 34), (730, 38), (780, 58), (829, 81), (877, 104),
                 (929, 124), (984, 157), (984, 201), (980, 247), (967, 312),
                 (957, 333), (949, 334), (923, 327), (879, 309), (845, 294),
                 (801, 273), (757, 263), (714, 253), (689, 247)])
pole_band = poly([(707, 8), (734, 8), (662, 360), (636, 360)])
pole = dil(pole_band & (R > 110) & (R - B > 70) & (G > 60), 1) & pole_band
flag = flag_box & ~pole & fg_src
flag = close(keep_large(flag, 2000), 2)
# Keep only the cloth connected to this interior point. An adjacent building
# behind the lower edge is a stationary base detail, not a floating flag pixel.
flag_component = Image.fromarray((flag * 255).astype(np.uint8)).copy()
ImageDraw.floodfill(flag_component, (800, 160), 128)
flag = np.asarray(flag_component) == 128
assert flag.sum() > 40000, 'Flag component must retain the complete cloth'
behind_cloth = poly([(765, 253), (800, 259), (800, 279), (765, 275)])
building_fragment = behind_cloth & (R > G + 15) & (G > B + 5) & (R > 80) & (G > 60) & (B > 40)
flag &= ~dil(building_fragment, 1)

# ---- Excavator arm: nested hinge parts (cab/tracks stationary)
arm_color = ((R > 140) & (R - B > 70)) | (mx < 80)
bucket_poly = poly([(66, 276), (176, 262), (181, 300), (168, 382), (78, 380), (62, 322)])
stick_poly = poly([(150, 160), (198, 158), (190, 214), (174, 276), (150, 290), (128, 268), (136, 222)])
boom_poly = poly([(170, 156), (204, 154), (222, 184), (258, 222), (258, 300), (236, 306), (214, 258), (186, 210)])
not_sky = ~((B > R + 25) & (B > 150))
bucket = bucket_poly & fg_src & not_sky & ~((sat < 0.18) & (mx > 190))
stick = stick_poly & ~bucket_poly & arm_color & fg_src
boom = boom_poly & ~stick_poly & ~bucket_poly & arm_color & fg_src
bucket, stick, boom = (close(keep_large(m, 60), 1) for m in (bucket, stick, boom))

# ---- Leaf sprigs
leafc = (G > R + 8) & (G > B + 5) & (sat > 0.25)
stem = (R > 120) & (G > 90) & (B < 90) & (sat > 0.35)
leafL_box = poly([(8, 405), (180, 405), (180, 625), (8, 625)])
leafR_box = poly([(828, 420), (1022, 420), (1022, 615), (828, 615)])
leaves = dil(leafc, 2) | (stem & dil(leafc, 5))
leafL = close(keep_large(leaves & leafL_box & fg_src, 80), 2) & fg_src
leafR = close(keep_large(leaves & leafR_box & fg_src, 80), 2) & fg_src

moving = {'title-en': en, 'title-ar': ar, 'flag': flag, 'arm-boom': boom, 'arm-stick': stick,
          'arm-bucket': bucket, 'leaves-left': leafL, 'leaves-right': leafR}

# ---- Base: original pixels; clean plate only under (slightly dilated) moving masks
hole = np.zeros((H, W), bool)
for k, m in moving.items():
    hole |= dil(m, {'title-en': 12, 'title-ar': 9}.get(k, 3))
hole &= ~pole  # the original single gold pole is always kept
# The AI plate draws its own pole at a slightly different angle: under the flag, swap
# golden plate pixels for plate sky sampled further right so no second pole appears.
Pm = P.copy()
for shift in (48, 96):
    pg = (Pm[..., 0] > 120) & (Pm[..., 0] - Pm[..., 2] > 60) & dil(flag, 8)
    Pm[pg] = np.roll(P, -shift, axis=1)[pg]
P = Pm
feather = np.asarray(Image.fromarray((hole * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))) / 255.0
base_rgb = S * (1 - feather[..., None]) + P * feather[..., None]
bg_base = edge_background(base_rgb)
# leaves/arm overhung white margin: whatever the plate shows there outside the source silhouette stays transparent
base_fg = ~bg_base & (fg_src | ~hole)
base_fg &= ~(hole & (P.min(-1) > 212) & ((P.max(-1) - P.min(-1)) < 30))
base_fg = keep_large(base_fg, 400)
base_a = soft_alpha(base_fg, base_rgb, bg_base)
save('base', base_rgb, base_a, pad=0)

pivots = {
    'flag': (708, 60),          # top attachment on pole; cloth pivots, pole stays
    'arm-boom': (246, 282),     # boom foot on the cab
    'arm-stick': (178, 176),    # elbow
    'arm-bucket': (150, 284),   # bucket pin
    'leaves-left': (150, 600),  # stem root behind left boulder
    'leaves-right': (856, 600),
    'title-en': (540, 470),
    'title-ar': (540, 636),
}
for k, m in moving.items():
    m = m & ~dil(bg_src, 1)
    a = soft_alpha(m, S, bg_src)
    save(k, S, a, pivot=pivots[k])

manifest['decodedBytes'] = total_decoded
manifest['encodedBytes'] = sum(l['bytes'] for l in manifest['layers'].values())
with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
    json.dump(manifest, f, indent=1)
print('decoded MiB', round(total_decoded / 2**20, 2), 'encoded KiB', manifest['encodedBytes'] // 1024)
