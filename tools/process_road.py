#!/usr/bin/env python3
"""
Level 3 (country road) asset pipeline: green-screen sheets -> transparent,
uniform WebP assets + a manifest.

  art/source/road/road_sheet.jpg   road segments, roadside props, clouds
  art/source/road/backgrounds.jpg  4 stacked landscape panels (blue sky, no green screen)
  art/source/road/house.jpg        the house (end of the level)
  art/source/road/villains.jpg     the protester spritesheet (4 poses, irregular layout)

Outputs
  public/assets/road/road_tile.webp     seamless road strip (tiles horizontally)
  public/assets/road/finish_line.webp   checkered line painted on the road
  public/assets/road/verge.webp         grass verge above the road (tiles)
  public/assets/road/soil.webp          grass + soil strip under the road (tiles)
  public/assets/road/bg_*.webp          parallax layers (sky keyed out, seamless)
  public/assets/road/props/<name>.webp  roadside props, all at the same density
  public/assets/road/house.webp
  public/assets/characters/villain/villain.webp  uniform spritesheet (one row)
  src/config/generated/road.assets.json manifest consumed by the game

Usage:  python3 tools/process_road.py [--debug]
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art/source/road")
OUT = os.path.join(ROOT, "public/assets/road")
OUT_VILLAIN = os.path.join(ROOT, "public/assets/characters/villain")
MANIFEST = os.path.join(ROOT, "src/config/generated/road.assets.json")
DEBUG = "--debug" in sys.argv

# The road sheet is pixel art drawn with ~5 px "pixels": everything taken from it
# is exported at x2 (nearest neighbour) and shown 1:1, so road, props and clouds
# keep one common density.
SHEET_SCALE = 2
BG_SCALE = 0.75          # landscape panels (2048 px wide)
HOUSE_SCALE = 0.42
VILLAIN_HEIGHT = 300     # exported cell height (shown at ~0.5 in game: crisp on HiDPI)

# --------------------------------------------------------------------------- helpers

def load(name):
    return np.asarray(Image.open(os.path.join(SRC, name)).convert("RGB")).astype(np.int32)


def bg_mask(rgb, color, tol, border=True):
    """Background = pixels close to `color`; with `border`, only those connected to the image border
    (so green details inside a sprite, enclosed by its outline, are kept)."""
    d = np.sqrt(((rgb - np.array(color)) ** 2).sum(-1))
    m = d < tol
    if not border:
        return m
    lab, _ = ndimage.label(m)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    edge = edge[edge > 0]
    return np.isin(lab, edge)


def green_key(rgb, key=45):
    """Generic green screen: green clearly dominant."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return (g - np.maximum(r, b)) > key


def despill(rgb, fg, ring=2):
    """Pixels of the sprite touching the background lose their green cast."""
    out = rgb.copy()
    edge = fg & ndimage.binary_dilation(~fg, iterations=ring)
    r, g, b = out[..., 0], out[..., 1], out[..., 2]
    cap = np.maximum(r, b) + 6
    out[..., 1] = np.where(edge & (g > cap), cap, g)
    return out


def rgba(rgb, alpha):
    return np.dstack([rgb, alpha]).astype(np.uint8)


def trim(arr, m=2):
    ys, xs = np.nonzero(arr[..., 3] > 0)
    return arr[max(0, ys.min() - m): ys.max() + m + 1, max(0, xs.min() - m): xs.max() + m + 1]


def save(arr, path, scale=1.0, nearest=False):
    im = Image.fromarray(arr, "RGBA") if arr.shape[-1] == 4 else Image.fromarray(arr.astype(np.uint8), "RGB")
    if scale != 1:
        im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.NEAREST if nearest else Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", lossless=True, method=6)
    return im.width, im.height


def seamless(arr, blend):
    """Makes a strip tile horizontally: its last `blend` columns cross-fade into its first ones,
    then they are dropped (the strip gets `blend` px shorter)."""
    a = arr.astype(np.float32)
    w = a.shape[1]
    t = np.linspace(0, 1, blend)[None, :, None]
    head = a[:, :blend]
    tail = a[:, w - blend:]
    out = a[:, : w - blend].copy()
    out[:, :blend] = tail * (1 - t) + head * t
    return np.clip(out, 0, 255).astype(np.uint8)


def rel(p):
    return os.path.relpath(p, os.path.join(ROOT, "public")).replace(os.sep, "/")


manifest = {"scale": SHEET_SCALE, "props": {}, "layers": {}}

# --------------------------------------------------------------------------- road sheet
sheet = load("road_sheet.jpg")
SHEET_BG = (22, 244, 12)
sheet_bg = green_key(sheet, 60) | bg_mask(sheet, SHEET_BG, 70, border=False)

# Road strip: a straight section (y 902-984). Each row's colour is the median over
# the section (flat asphalt, yellow edge lines, shading), the white dashes are
# measured from the same section and repainted at a regular pitch so the strip tiles.
RY0, RY1, RX0, RX1 = 900, 987, 1330, 1960
sec = sheet[RY0:RY1, RX0:RX1]
rows = np.median(sec, axis=1)                       # (h, 3)
bright = sec.mean(-1) > 150
dash_rows = [y for y in range(sec.shape[0]) if bright[y].mean() > 0.2 and abs(rows[y] - [205, 178, 85]).sum() > 120]
dash_col = np.median(sec[dash_rows][bright[dash_rows]], axis=0)
asphalt = np.median(sec[sec.shape[0] // 2 - 8: sec.shape[0] // 2 - 4].reshape(-1, 3), axis=0)
DASH, PITCH = 34, 72
tile = np.repeat(rows[:, None, :], PITCH * 2, axis=1)
for y in dash_rows:
    tile[y, :] = asphalt
    for x0 in (10, 10 + PITCH):
        tile[y, x0: x0 + DASH] = dash_col
# road edges: rows that are still mostly green screen become transparent
alpha = np.full(tile.shape[:2], 255)
for y in range(tile.shape[0]):
    if green_key(rows[y][None, None, :].astype(np.int32), 60)[0, 0]:
        alpha[y] = 0
first_row = int(np.argmax(alpha[:, 0] > 0))
tile = trim(rgba(tile, alpha), 0)
w, h = save(tile, os.path.join(OUT, "road_tile.webp"), SHEET_SCALE, nearest=True)
manifest["road"] = {"file": rel(os.path.join(OUT, "road_tile.webp")), "w": w, "h": h,
                    "srcTop": RY0 + first_row,
                    # dash line (lane centre) as a fraction of the strip height
                    "lane": round(float(np.mean(dash_rows) - first_row) / tile.shape[0], 3)}

# Checkered start / finish line (painted across the road on the "OBSTACLES" row)
fl = sheet[902:985, 228:268]
fla = np.where(green_key(fl, 60), 0, 255)
fl_arr = rgba(fl, fla)
# keep only the checkered columns (black/white, low saturation)
sat = fl.max(-1) - fl.min(-1)
cols = np.nonzero((sat < 40).mean(0) > 0.75)[0]
fl_arr = fl_arr[:, cols.min(): cols.max() + 1]
w, h = save(fl_arr, os.path.join(OUT, "finish_line.webp"), SHEET_SCALE, nearest=True)
manifest["finish"] = {"file": rel(os.path.join(OUT, "finish_line.webp")), "w": w, "h": h}

# Props: name -> source rect (x0, y0, x1, y1). Every blob of the sheet whose centre
# lies in the rect belongs to the prop (blobs are found once on the whole sheet).
PROPS = {
    # above the "OBSTACLES" road
    "bush_pair": (70, 830, 200, 900), "bush3": (200, 830, 270, 900),
    "bush_long": (310, 830, 410, 900), "rocks_big": (415, 800, 532, 900), "rocks_pair": (545, 800, 675, 900),
    "fence_metal": (675, 820, 785, 900), "lamp": (825, 750, 890, 900), "guardrail": (1295, 830, 1435, 900),
    "pines_sign": (1438, 730, 1602, 900), 
    "lamp2": (1602, 750, 1645, 900), "shop": (1645, 770, 1750, 900), "fence_wood": (1750, 840, 1815, 900),
    "tree_pine": (1815, 720, 1980, 900), 
    # above the second road
    "pine4": (70, 990, 155, 1147), "pine5": (155, 990, 220, 1147), "bush4": (220, 1080, 280, 1147),
    "fence_wood2": (430, 1060, 545, 1147), "sign_arrow": (555, 1070, 625, 1147),
    "guardrail2": (625, 1090, 760, 1147), "sign_warning": (760, 1050, 812, 1147),
    "lamp3": (812, 1010, 862, 1147), "pine_bush": (875, 990, 985, 1147),
    "sign_speed": (1365, 1030, 1415, 1147), "lamp4": (1415, 1010, 1480, 1147),
   
}
CLOUDS_RECT = (1430, 60, 1990, 160)

# background = bright green screen connected to the border, or pure green-screen
# colour anywhere (light-green leaves inside the trees are kept)
d_bg = np.sqrt(((sheet - np.array(SHEET_BG)) ** 2).sum(-1))
sheet_bg = bg_mask(sheet, SHEET_BG, 95) | (d_bg < 40) | green_key(sheet, 170)
# screen seen between fence slats / under rails: enclosed, still strongly green
_holes, _nh = ndimage.label(green_key(sheet, 115))
_hs = ndimage.sum(green_key(sheet, 115), _holes, range(1, _nh + 1))
sheet_bg |= np.isin(_holes, 1 + np.nonzero(_hs > 12)[0])
sheet_fg = ndimage.binary_opening(~sheet_bg, iterations=1)
# the props stand on the roads: cut along the (green) line just above each road
sheet_fg[899:902] = False
sheet_fg[1142:1147] = False
lab_all, n_all = ndimage.label(sheet_fg, structure=np.ones((3, 3)))
sizes = ndimage.sum(sheet_fg, lab_all, range(1, n_all + 1))
cents = ndimage.center_of_mass(sheet_fg, lab_all, range(1, n_all + 1))
objs_all = ndimage.find_objects(lab_all)


def blobs_in(rect, min_px=40):
    x0, y0, x1, y1 = rect
    return [k + 1 for k, ((cy, cx), sz) in enumerate(zip(cents, sizes)) if sz >= min_px and x0 <= cx < x1 and y0 <= cy < y1]


def export_blobs(name, ks):
    ys0 = min(objs_all[k - 1][0].start for k in ks); ys1 = max(objs_all[k - 1][0].stop for k in ks)
    xs0 = min(objs_all[k - 1][1].start for k in ks); xs1 = max(objs_all[k - 1][1].stop for k in ks)
    sub = lab_all[ys0:ys1, xs0:xs1]
    m = np.isin(sub, ks)
    if name.startswith(("fence", "guardrail")):
        # green screen seen between the slats: enclosed but clearly green
        m &= ~green_key(sheet[ys0:ys1, xs0:xs1], 50)
    rgb = despill(sheet[ys0:ys1, xs0:xs1], m)
    arr = trim(rgba(rgb, np.where(m, 255, 0)))
    w, h = save(arr, os.path.join(OUT, "props", f"{name}.webp"), SHEET_SCALE, nearest=True)
    manifest["props"][name] = {"file": rel(os.path.join(OUT, "props", f"{name}.webp")), "w": w, "h": h}


os.makedirs(os.path.join(OUT, "props"), exist_ok=True)
for name, rect in PROPS.items():
    ks = blobs_in(rect)
    if not ks:
        print(f"  (prop {name}: merged with a neighbour in the sheet, skipped)")
        continue
    export_blobs(name, ks)

# clouds: every whole, white blob of the clouds area (cut ones and the mountain are skipped)
clouds = []
cx0, cy0, cx1, cy1 = CLOUDS_RECT
for k in blobs_in(CLOUDS_RECT, 400):
    sl = objs_all[k - 1]
    if sl[1].start <= cx0 or sl[1].stop >= min(cx1, 1960) or sl[0].stop >= cy1:
        continue
    col = sheet[sl][lab_all[sl] == k].mean(0)
    if col.min() < 170:
        continue
    name = f"cloud{len(clouds) + 1}"
    export_blobs(name, [k])
    clouds.append(name)
manifest["clouds"] = clouds

# Bump ("dos d'ane"): the raised road piece of the OBSTACLES row. Its surface
# profile (height above the flat road, per exported pixel column) lets the van follow it.
BX0, BX1, BY0, BY1, FLAT_TOP = 852, 1288, 800, 988, 902
crop = sheet[BY0:BY1, BX0:BX1]
m = ~sheet_bg[BY0:BY1, BX0:BX1]
lab, _ = ndimage.label(m, structure=np.ones((3, 3)))
m = lab == lab[950 - BY0, 1070 - BX0]
m = ndimage.binary_fill_holes(m)
arr = rgba(despill(crop, m), np.where(m, 255, 0))
tops = np.array([np.argmax(m[:, x]) if m[:, x].any() else FLAT_TOP - BY0 for x in range(m.shape[1])])
rise = np.maximum(0, (FLAT_TOP - BY0) - tops) * SHEET_SCALE
rise = ndimage.uniform_filter1d(rise.astype(float), 9)  # pixel steps -> smooth ride
w, h = save(arr, os.path.join(OUT, "bump.webp"), SHEET_SCALE, nearest=True)
step = 4
prof = np.interp(np.arange(0, w, step), np.arange(len(rise)) * SHEET_SCALE, rise)
manifest["bump"] = {"file": rel(os.path.join(OUT, "bump.webp")), "w": w, "h": h,
                    # rows of the sprite below the flat road's top line
                    "srcTop": BY0,
                    "step": step, "rise": [round(v, 1) for v in prof.tolist()]}

# The van's wheels (public/assets/props/vehicles/trafic.webp, 640x303): centres and
# radius measured on the sprite, so the game can spin a copy of each wheel.
manifest["traficWheels"] = {"rear": [112, 248], "front": [500, 248], "r": 50}

# --------------------------------------------------------------------------- landscape panels
bg = load("backgrounds.jpg")
SKY = (104, 191, 234)
# 4 panels stacked in the sheet (the dirt-path strip in between is not used: the road replaces it)
PANELS = {
    "bg_clouds": (40, 240),       # clouds on the sky
    "bg_mountains": (250, 686),   # mountains + hills
    "bg_hills": (1440, 1840),     # far hills (bottom panel, without its foreground grass)
    "bg_trees": (686, 1218),      # hills, pine woods, meadow
}
for name, (ya, yb) in PANELS.items():
    rgb = bg[ya:yb]
    sky = bg_mask(rgb, SKY, 30) if name != "bg_clouds" else bg_mask(rgb, SKY, 26, border=False)
    a = np.where(sky, 0, 255)
    # soften: semi-transparent 1 px ring so the keyed edge does not alias
    ring = (a == 255) & ndimage.binary_dilation(a == 0, iterations=1)
    a = np.where(ring, 200, a)
    arr = rgba(rgb, a)
    arr = seamless(arr, 6)  # the panels already wrap (last column ~ first one): just hide the 1 px step
    ys = np.nonzero(arr[..., 3].max(1) > 0)[0]
    arr = arr[ys.min(): ys.max() + 1]
    w, h = save(arr, os.path.join(OUT, f"{name}.webp"), BG_SCALE)
    manifest["layers"][name] = {"file": rel(os.path.join(OUT, f"{name}.webp")), "w": w, "h": h}
manifest["sky"] = "#%02x%02x%02x" % SKY

# Ground strips (shown 1:1 with the road, tiled): grass verge above the road,
# grass + soil below it.
verge = seamless(rgba(bg[1868:1966], np.full((98, 2048), 255)), 6)
w, h = save(verge, os.path.join(OUT, "verge.webp"), BG_SCALE)
manifest["verge"] = {"file": rel(os.path.join(OUT, "verge.webp")), "w": w, "h": h}
soil = seamless(rgba(bg[1936:2048], np.full((112, 2048), 255)), 6)
w, h = save(soil, os.path.join(OUT, "soil.webp"), BG_SCALE)
manifest["soil"] = {"file": rel(os.path.join(OUT, "soil.webp")), "w": w, "h": h}

# --------------------------------------------------------------------------- house
house = load("house.jpg")
hb = bg_mask(house, (33, 228, 32), 85)
fg = ~hb
lab, n = ndimage.label(fg, structure=np.ones((3, 3)))
sizes = ndimage.sum(fg, lab, range(1, n + 1))
fg = lab == (1 + int(np.argmax(sizes)))  # the house only (the green smoke wisp is dropped: the game draws its own)
fg = ndimage.binary_fill_holes(fg)
arr = trim(rgba(despill(house, fg), np.where(fg, 255, 0)))
w, h = save(arr, os.path.join(OUT, "house.webp"), HOUSE_SCALE)
# door: bottom-centre area of the house (the steps), as a fraction of the width
manifest["house"] = {"file": rel(os.path.join(OUT, "house.webp")), "w": w, "h": h, "doorX": 0.5}

# --------------------------------------------------------------------------- villains
vil = load("villains.jpg")
VBG = (41, 170, 50)
vbg = bg_mask(vil, VBG, 58)
# background enclosed between an arm and a sign: very close to the screen colour, big enough
vd = np.sqrt(((vil - np.array(VBG)) ** 2).sum(-1))
holes, nh = ndimage.label(vd < 22)
hs = ndimage.sum(vd < 22, holes, range(1, nh + 1))
vbg |= np.isin(holes, 1 + np.nonzero(hs > 300)[0])
fg = ndimage.binary_opening(~vbg, iterations=1)
lab, n = ndimage.label(fg, structure=np.ones((3, 3)))
sizes = ndimage.sum(fg, lab, range(1, n + 1))
frames = [k + 1 for k in np.argsort(-sizes)[:4]]
objs = ndimage.find_objects(lab)
frames.sort(key=lambda k: objs[k - 1][1].start)
FRAME_NAMES = ["sign_tall", "shout", "push", "sign_small"]
if len(frames) != 4:
    raise SystemExit(f"villains.jpg: expected 4 frames, found {len(frames)}")
crops = []
for k in frames:
    sl = objs[k - 1]
    m = lab[sl] == k
    m = m & ~vbg[sl]
    rgb = despill(vil[sl], m, ring=2)
    arr = rgba(rgb, np.where(m, 255, 0))
    # horizontal anchor: centre of the legs (bottom 18 % of the figure), so poses don't slide
    hh = m.shape[0]
    legs = m[int(hh * 0.82):]
    cx = np.nonzero(legs.any(0))[0].mean()
    crops.append((arr, cx))
scale = VILLAIN_HEIGHT / max(a.shape[0] for a, _ in crops) * 0.97
left = max(cx for _, cx in crops) * scale
right = max((a.shape[1] - cx) for a, cx in crops) * scale
cw = int(np.ceil(left + right)) + 8
cw += cw % 2
ch = VILLAIN_HEIGHT
strip = Image.new("RGBA", (cw * 4, ch), (0, 0, 0, 0))
for i, (arr, cx) in enumerate(crops):
    im = Image.fromarray(arr, "RGBA")
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    x = round(4 + left - cx * scale)
    y = ch - im.height - 2  # feet on the same line
    strip.alpha_composite(im, (i * cw + x, y))
os.makedirs(OUT_VILLAIN, exist_ok=True)
vpath = os.path.join(OUT_VILLAIN, "villain.webp")
strip.save(vpath, "WEBP", lossless=True, method=6)
manifest["villain"] = {
    "file": rel(vpath), "frameWidth": cw, "frameHeight": ch, "frames": FRAME_NAMES,
    "anchor": {"x": round((4 + left) / cw, 3), "y": round((ch - 2) / ch, 3)},
    # poses only: there is no dedicated hit / fall animation in the sheet (fallback in game)
    "facing": 1,
}

with open(MANIFEST, "w") as f:
    json.dump(manifest, f, indent=2)
print("road tile", manifest["road"], "finish", manifest["finish"]["w"], "x", manifest["finish"]["h"])
print("props", len(manifest["props"]), "clouds", clouds)
print("layers", {k: (v["w"], v["h"]) for k, v in manifest["layers"].items()})
print("house", manifest["house"]["w"], manifest["house"]["h"], "villain cell", cw, ch)
