#!/usr/bin/env python3
"""
Level 4 (boss fight in the living room) assets.

  art/source/boss/chihuahua_sheet.jpg  -> public/assets/characters/chihuahua/chihuahua.webp
  art/source/boss/living_room.jpg      -> public/assets/boss/living_room.webp
                                          public/assets/boss/living_room_side.webp
  manifest                             -> src/config/generated/boss.assets.json

Chihuahua sheet (inspected, 2374x1792 JPEG):
  * 4 rows x 6 columns of framed cells drawn over a fake "transparency" checker
    (two greys, ~#3b3a40 / ~#5a5a5c), cell borders light grey, page #34343e.
    The cells are NOT regular (widths 316..356 px, gaps 50..80 px): the frames
    are found as connected components, never by a grid.
  * row 1 = idle (tail wagging, growl), row 2 = run, row 3 = attack (crouch,
    lunge with claws out, bite with the mouth open, landing, growl),
    row 4 = death (sits down, lies down, falls asleep).
  * The checker is keyed out (low-chroma pixels connected to the page border,
    then low-chroma holes of the checker's brightness enclosed between the legs);
    the dog's dark outline is purple-brown (chroma >= 16), so it is kept.
  * Every frame is placed in one uniform cell: feet on the same baseline, and
    horizontally aligned on the red collar (falls back to the body centre),
    so the animations do not jitter. Same scale for all frames (the sheet was
    drawn at one scale: idle / run heights match within 2 %).

Living room (inspected, 2576x1438 JPEG, ~16:9):
  * floor starts at y=1124 (baseboard 1093..1124), couch from x~300 to ~2330.
  * clean-up: the generator drew a ghost second armrest (with its leg) left of
    the couch's left armrest. It is painted over with the wallpaper (cloned one
    vertical pattern period higher), the baseboard and the floor.
  * a side strip (wallpaper, baseboard, floor) is synthesised to extend the
    room on screens wider than 16:9; it tiles horizontally (2 stripe periods).
"""
import json
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art/source/boss")
OUT_CHAR = os.path.join(ROOT, "public/assets/characters/chihuahua")
OUT_BOSS = os.path.join(ROOT, "public/assets/boss")
MANIFEST = os.path.join(ROOT, "src/config/generated/boss.assets.json")

ANIMS = ["idle", "run", "attack", "death"]
SCALE = 0.5          # source px -> texture px
ROOM_SCALE = 0.5


# ---------------------------------------------------------------- chihuahua
def key_sheet(rgb):
    a = rgb.astype(np.int32)
    chroma = a.max(2) - a.min(2)
    lum = a.mean(2)
    low = chroma < 13
    lab, _ = ndimage.label(low)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~np.isin(lab, list(border))
    # checker squares enclosed between the legs / under the belly
    holes = fg & low & (lum > 40) & (lum < 118)
    hl, hn = ndimage.label(holes)
    if hn:
        sizes = ndimage.sum(holes, hl, range(1, hn + 1))
        big = np.zeros(hn + 1, bool)
        big[1:] = sizes >= 40
        fg &= ~big[hl]
    fg = ndimage.binary_opening(fg, iterations=2)
    # grey JPEG fringe on the silhouette edge
    edge = fg & ~ndimage.binary_erosion(fg)
    fg &= ~(edge & (chroma < 13) & (lum < 118))
    return fg


def find_frames(fg):
    lab, n = ndimage.label(fg)
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    objs = ndimage.find_objects(lab)
    frames = [(i + 1, objs[i]) for i in range(n) if sizes[i] > 3000]
    if len(frames) != 24:
        raise SystemExit(f"expected 24 frames, found {len(frames)}")
    # rows: cluster by top edge, then left to right
    frames.sort(key=lambda f: f[1][0].start)
    rows = [sorted(frames[r * 6:(r + 1) * 6], key=lambda f: f[1][1].start) for r in range(4)]
    return lab, rows


def process_chihuahua():
    src = np.asarray(Image.open(os.path.join(SRC, "chihuahua_sheet.jpg")).convert("RGB"))
    fg = key_sheet(src)
    lab, rows = find_frames(fg)
    cuts = []
    for r, row in enumerate(rows):
        for c, (idx, sl) in enumerate(row):
            ys, xs = sl
            m = lab[ys, xs] == idx
            rgb = src[ys, xs].astype(np.int32)
            collar = m & (rgb[..., 0] > 120) & (rgb[..., 0] - rgb[..., 1] > 70) & (rgb[..., 1] < 80)
            cy, cx = np.nonzero(collar)
            if len(cx) >= 30:
                ax = float(cx.mean())
                how = "collar"
            else:
                ax = float(np.nonzero(m)[1].mean())
                how = "centre"
            bottom = int(np.nonzero(m.any(1))[0].max())
            rgba = np.dstack([src[ys, xs], np.where(m, 255, 0)]).astype(np.uint8)
            cuts.append({"anim": ANIMS[r], "i": c, "img": Image.fromarray(rgba), "ax": ax, "bottom": bottom, "how": how,
                         "w": m.shape[1], "h": bottom + 1})
            print(f"  {ANIMS[r]:6} {c}  {m.shape[1]:3}x{bottom + 1:3}  anchor x {ax:6.1f} ({how})")

    left = max(f["ax"] for f in cuts)
    right = max(f["w"] - f["ax"] for f in cuts)
    height = max(f["h"] for f in cuts)
    pad = 6
    cw = int(np.ceil((left + right) * SCALE)) + 2 * pad
    ch = int(np.ceil(height * SCALE)) + 2 * pad
    ax_px = pad + left * SCALE
    base = ch - pad
    sheet = Image.new("RGBA", (cw * 6, ch * 4), (0, 0, 0, 0))
    for k, f in enumerate(cuts):
        w = max(1, round(f["img"].width * SCALE))
        h = max(1, round(f["img"].height * SCALE))
        im = premul_resize(f["img"], (w, h))
        x = round(ax_px - f["ax"] * SCALE)
        y = round(base - f["h"] * SCALE)
        sheet.alpha_composite(im, ((k % 6) * cw + x, (k // 6) * ch + y))
    os.makedirs(OUT_CHAR, exist_ok=True)
    path = os.path.join(OUT_CHAR, "chihuahua.webp")
    sheet.save(path, "WEBP", quality=92, alpha_quality=100, method=6)
    print(f"chihuahua -> {sheet.size} cells {cw}x{ch} {os.path.getsize(path) // 1024} KB")

    idle = [f for f in cuts if f["anim"] == "idle"]
    return {
        "file": "assets/characters/chihuahua/chihuahua.webp",
        "frameWidth": cw,
        "frameHeight": ch,
        "columns": 6,
        "anchor": {"x": round(ax_px / cw, 4), "y": round(base / ch, 4)},
        "animations": {a: {"start": r * 6, "frames": 6} for r, a in enumerate(ANIMS)},
        # standing size (texture px): for the hitbox and the HUD portrait
        "standing": {"width": round(max(f["w"] for f in idle) * SCALE), "height": round(max(f["h"] for f in idle) * SCALE)},
        "sourceScale": SCALE,
    }


def premul_resize(im, size):
    a = np.asarray(im).astype(np.float32) / 255.0
    rgb = a[..., :3] * a[..., 3:4]
    pm = Image.fromarray((np.dstack([rgb, a[..., 3:4]]) * 255).round().astype(np.uint8), "RGBA")
    pm = pm.resize(size, Image.LANCZOS)
    b = np.asarray(pm).astype(np.float32) / 255.0
    al = b[..., 3:4]
    rgb = np.where(al > 0, b[..., :3] / np.maximum(al, 1e-6), 0)
    al = np.where(al < 0.08, 0, al)
    return Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255).round().astype(np.uint8), "RGBA")


# ---------------------------------------------------------------- room
FLOOR_TOP = 1124
BASEBOARD = (1093, 1124)


def wall_period(a, x0, x1, y0, y1):
    """Best vertical shift (one wallpaper period) to clone the wall from higher up."""
    best = None
    for s in range(40, 60):
        d = np.abs(a[y0:y1, x0:x1] - a[y0 - s:y1 - s, x0:x1]).mean()
        if best is None or d < best[0]:
            best = (d, s)
    return best[1]


SEAM = 575


def rephase(a, x0, x1, period):
    """Wall pixels of the band below the seam, re-cloned in phase with the band above."""
    out = a.copy()
    reg = a[SEAM:BASEBOARD[0], x0:x1]
    r, g, b = reg[..., 0], reg[..., 1], reg[..., 2]
    lum = reg.mean(2)
    obj = (lum < 125) | (b > r - 15) | ((r - b > 95) & (lum < 175)) | (g > r)
    obj = ndimage.binary_closing(obj, iterations=2)
    obj = ndimage.binary_fill_holes(obj)
    obj = ndimage.binary_dilation(obj, iterations=2)
    for i in range(reg.shape[0]):
        y = SEAM + i
        k = (y - SEAM) // period + 1
        row = ~obj[i]
        out[y, x0:x1][row] = a[y - k * period, x0:x1][row]
    return out


def process_room():
    im = Image.open(os.path.join(SRC, "living_room.jpg")).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    W, H = im.size

    period = wall_period(a, 236, 290, 880, 940)

    # --- the generator's seam: below y=575 the wallpaper is shifted sideways (14 px on
    # the left). Every wall pixel of the lower band at both ends of the room is re-cloned
    # from the band above, whole pattern periods higher; furniture stays untouched.
    a = rephase(a, 0, 660, period)
    a = rephase(a, 1960, W, period)

    # --- three grey-blue specks on the wallpaper: copied from one stripe period aside
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    speck = (r - b < 60) & (r > 180)
    speck[580:] = False
    speck[100:350, 1130:1450] = False
    speck = ndimage.binary_dilation(speck, iterations=3)
    sy, sx = np.nonzero(speck)
    a[sy, sx] = a[sy, np.clip(sx + 108, 0, W - 1)]

    # --- ghost armrest on the left of the couch
    poly = [(234, 948), (300, 953), (373, 1030), (373, 1205), (234, 1205)]
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    m = np.asarray(mask) > 0
    fixed = a.copy()
    ys, xs = np.nonzero(m)
    for y, x in zip(ys, xs):
        if y < BASEBOARD[0]:
            sy = y
            while sy >= 815:      # clone from the clean wall above the armrests
                sy -= period
            fixed[y, x] = a[sy, x]
    # baseboard + floor rows: medians of the clean strip between the ghost leg and the couch
    ref = a[:, 342:368]
    for y in range(BASEBOARD[0], 1206):
        row = m[y]
        if row.any():
            fixed[y, row] = np.median(ref[y], axis=0)
    room = Image.fromarray(fixed.round().clip(0, 255).astype(np.uint8))
    print(f"room: wallpaper period {period}px, seam re-phased, {int(speck.sum())} speck px, ghost armrest painted over ({m.sum()} px)")

    # --- side strip: wallpaper (2 stripe periods = 216 px), baseboard, floor
    sw = 216
    strip = np.zeros((H, sw, 3), np.float32)
    # upper band (above the generator's seam at y~575): stripes in phase with x=0 of the room
    for j in range(sw):
        strip[:575, j] = a[:575, 432 + j]
    # lower band: cloned from the upper band, whole periods higher (keeps the pattern's phase)
    for y in range(575, BASEBOARD[0]):
        sy = y
        while sy >= 575:
            sy -= period * 2
        strip[y] = a[max(sy, 0), 432:432 + sw]
    for y in range(BASEBOARD[0], H):
        strip[y] = np.median(a[y, 2:20], axis=0)
    side = Image.fromarray(strip.round().clip(0, 255).astype(np.uint8))

    os.makedirs(OUT_BOSS, exist_ok=True)
    rw, rh = round(W * ROOM_SCALE), round(H * ROOM_SCALE)
    room = room.resize((rw, rh), Image.LANCZOS)
    room.save(os.path.join(OUT_BOSS, "living_room.webp"), "WEBP", quality=92, method=6)
    side = side.resize((round(sw * ROOM_SCALE), rh), Image.LANCZOS)
    side.save(os.path.join(OUT_BOSS, "living_room_side.webp"), "WEBP", quality=92, method=6)
    print(f"room -> {room.size}, side strip -> {side.size}")
    s = ROOM_SCALE
    return {
        "room": {"file": "assets/boss/living_room.webp", "w": rw, "h": rh,
                 # landmarks in texture px
                 "floorTop": round(FLOOR_TOP * s),
                 "tableLeft": round(236 * s), "tableRight": round(2352 * s),
                 "couch": {"left": round(380 * s), "right": round(2310 * s), "seat": round(968 * s)}},
        "side": {"file": "assets/boss/living_room_side.webp", "w": side.width, "h": side.height},
    }


def main():
    print("chihuahua frames:")
    chi = process_chihuahua()
    room = process_room()
    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    with open(MANIFEST, "w") as f:
        json.dump({"chihuahua": chi, **room}, f, indent=2)
    print("manifest ->", os.path.relpath(MANIFEST, ROOT))


if __name__ == "__main__":
    main()
