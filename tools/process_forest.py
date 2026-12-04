#!/usr/bin/env python3
"""
Forest decor pipeline: green-screen sheets -> transparent, uniform WebP assets.

  art/source/forest/platforms.jpg  8x3 terrain tile grid (256 px cells, top)
                                   + platform props (bottom part)
  art/source/forest/props.jpg      trees, signs, chests, plants, doors...
  art/source/forest/background.jpg full scene backdrop

Outputs
  public/assets/tiles/forest/forest_tiles.webp   uniform tile atlas (TILE px cells)
  public/assets/props/forest/<name>.webp          one trimmed sprite per prop,
                                                  all at the same pixel density
  public/assets/backgrounds/forest_bg.webp
  src/config/generated/forest.assets.json         manifest consumed by the game

Props are found as connected components, then named with a source-pixel
coordinate lying inside each one (see PROPS). Usage:
  python3 tools/process_forest.py            # build everything
  python3 tools/process_forest.py --debug    # also dump every unnamed component
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art/source/forest")
OUT_TILES = os.path.join(ROOT, "public/assets/tiles/forest")
OUT_PROPS = os.path.join(ROOT, "public/assets/props/forest")
OUT_BG = os.path.join(ROOT, "public/assets/backgrounds")
MANIFEST = os.path.join(ROOT, "src/config/generated/forest.assets.json")

GREEN_KEY = 45
TILE_SRC = 256      # cell pitch in the source grid
TILE = 128          # exported tile size (displayed at 64 px in game -> crisp on HiDPI)
PROP_SCALE = 0.5    # every prop exported at the same density (uniform size)
MERGE_GAP = 4

# Terrain grid: (row, col) of the 8x3 grid -> tile name. Column 0 is the left
# edge, column 7 the right edge; rows go top (grass) -> deep dirt.
TILES = {
    "top_l": (0, 0), "top_m1": (0, 1), "top_m2": (0, 6), "top_r": (0, 7),
    "mid_l": (1, 0), "mid_m1": (1, 1), "mid_m2": (1, 6), "mid_r": (1, 7),
    "deep_l": (2, 0), "deep_m1": (2, 1), "deep_m2": (2, 2), "deep_m3": (2, 6), "deep_r": (2, 7),
}

def cell(r, c, top=0.0, bottom=1.0):
    """Rect of grid cell (row r, col c) of platforms.jpg, optionally a vertical slice."""
    y0 = r * TILE_SRC
    return (c * TILE_SRC, round(y0 + top * TILE_SRC), (c + 1) * TILE_SRC, round(y0 + bottom * TILE_SRC))


# Platform props: platforms.jpg is a 256 px grid below the terrain tiles too.
# name -> rect; every blob whose centre lies in the rect belongs to the prop.
PLATFORM_PROPS = {
    "island_s1": cell(3, 0), "island_s2": cell(3, 1), "island_s3": cell(3, 2), "island_s4": cell(3, 3),
    "log_vine1": cell(3, 4), "log_vine2": cell(3, 5), "log_moss1": cell(3, 6), "log_moss2": cell(3, 7),
    "island_wide": cell(4, 0), "log_long1": cell(4, 1), "log_long2": cell(4, 2), "stone_block": cell(4, 3),
    "log_mossy_big": cell(4, 4), "branch_flower": cell(4, 5), "mushroom_teal": cell(4, 6),
    "mushroom_purple_big": cell(4, 7),
    "island_s5": cell(5, 0), "island_vines": cell(5, 1), "branch1": cell(5, 2), "branch2": cell(5, 3),
    "branch_glow": cell(5, 4), "mushroom_pink": cell(5, 5), "mushroom_purple2": cell(5, 6),
    "mushroom_purple3": cell(5, 7),
    # the glowing grass, ferns and flowers of row 6 share one continuous ground strip
    "grass_tuft": cell(6, 0, 0, 0.5), "roots_strip": (256, 1536, 768, 2048),
    "flowers": (768, 1536, 1024, 2048),
    "rocks1": cell(6, 4, 0, 0.5), "rocks_moss1": cell(6, 4, 0.5, 1),
    "rocks2": cell(6, 5, 0, 0.5), "roots_moss": cell(6, 5, 0.5, 1),
    "roots_tangle": cell(6, 6), "leaves": cell(6, 7),
    "mushrooms_brown": cell(7, 0, 0, 0.5), "mushrooms_purple": cell(7, 0, 0.5, 1),
    "vines1": cell(7, 4, -0.1, 1), "vines2": cell(7, 5, -0.1, 1),
    "vines4": cell(7, 7, -0.1, 1),  # (col 6 vines are part of roots_tangle)
}

# props.jpg is not on a grid: name -> a source pixel inside the prop.
PROPS = {
    "tree_fruit": (260, 500), "tree_big": (800, 560),
    "tree_purple": (1300, 560), "tree_small": (1660, 160),
    "bush_round": (1920, 100), "bush": (1660, 400),
    "stump": (1920, 420), "stump_moss": (1650, 660),
    "stump_hollow": (1900, 640),
    "chest": (130, 890), "chest_gold": (380, 890),
    "signpost": (640, 900), "lantern_post": (870, 900),
    "lantern_green": (1140, 900),
    "ladder": (1660, 1100), "rope": (1920, 1050),
    "chest_open": (130, 1170), "sign_warning": (380, 1150),
    "sign_moss": (640, 1150), "statue": (890, 1170),
    "runestone": (1150, 1160),
    "plant_biter": (130, 1420), "mushroom_spiky_purple": (390, 1420),
    "plant_biter_red": (640, 1400), "mushroom_spiky_red": (900, 1430),
    "mushroom_red": (1150, 1440), "flower_pink": (1410, 1430),
    "mushroom_flat": (1670, 1400), "plant_leaves": (1920, 1420),
    "door_wood": (130, 1680), "vine_flower": (380, 1660),
    "door_arch": (410, 1920), "fence1": (640, 1920),
    "fence2": (890, 1920), "fence_small": (1410, 1910),
    "gem_blue": (1085, 1600), "key_gold": (1220, 1600),
    "potion_green": (960, 1740),
}


def key(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    greenness = g - np.maximum(r, b)
    fg = greenness < GREEN_KEY
    fg = ndimage.binary_opening(fg, iterations=1)
    lab, n = ndimage.label(fg)
    if n:
        sizes = ndimage.sum(fg, lab, range(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= 30
        fg = keep[lab]
    out = rgb.copy()
    gmax = np.maximum(r, b)
    # despill: pixels near the key colour keep their hue but lose the green cast
    spill = fg & (g > gmax + 8)
    out[..., 1] = np.where(spill, gmax + 8, g)
    # soft edge: one-pixel feather on the outline
    inner = ndimage.binary_erosion(fg)
    alpha = np.where(inner, 255, np.where(fg, 170, 0)).astype(np.uint8)
    return np.dstack([np.clip(out, 0, 255).astype(np.uint8), alpha]), fg


def trim(rgba):
    a = rgba[..., 3]
    ys, xs = np.nonzero(a)
    return rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def save_scaled(arr, path, scale):
    im = Image.fromarray(arr, "RGBA")
    w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    im = im.resize((w, h), Image.LANCZOS)
    im.save(path, "WEBP", quality=92, method=6, alpha_quality=100)
    return w, h, surface_of(np.asarray(im)[..., 3])


def surface_of(alpha):
    """Fraction of the height where the walkable top starts (first mostly-solid row)."""
    cover = (alpha > 128).mean(1)
    rows = np.nonzero(cover >= 0.5 * cover.max())[0]
    return round(float(rows[0]) / alpha.shape[0], 3)


def build_tiles(rgba):
    names = list(TILES)
    atlas = Image.new("RGBA", (TILE * len(names), TILE), (0, 0, 0, 0))
    frames = {}
    for i, n in enumerate(names):
        r, c = TILES[n]
        # cells are 256 px apart with a ~4 px grid line: take the inner 250 px
        x0, y0 = c * TILE_SRC + 3, r * TILE_SRC + 3
        cell = rgba[y0:y0 + 250, x0:x0 + 250].copy()
        # fill tiles must be fully opaque (no see-through holes from the key)
        if r > 0:
            cell[..., 3] = 255
        im = Image.fromarray(cell, "RGBA").resize((TILE, TILE), Image.LANCZOS)
        atlas.alpha_composite(im, (i * TILE, 0))
        frames[n] = i
    os.makedirs(OUT_TILES, exist_ok=True)
    path = os.path.join(OUT_TILES, "forest_tiles.webp")
    atlas.save(path, "WEBP", quality=94, method=6, alpha_quality=100)
    top = np.asarray(atlas.crop((TILE, 0, 2 * TILE, TILE)))[..., 3]
    return {"file": "assets/tiles/forest/forest_tiles.webp", "tileSize": TILE, "frames": frames,
            "surface": surface_of(top)}


def export(name, rgba, mask, out):
    cut = rgba.copy()
    cut[..., 3] = np.where(mask, cut[..., 3], 0)
    w, h, top = save_scaled(trim(cut), os.path.join(OUT_PROPS, f"{name}.webp"), PROP_SCALE)
    out[name] = {"file": f"assets/props/forest/{name}.webp", "w": w, "h": h, "surface": top}


def build_props(sheets, debug=False):
    os.makedirs(OUT_PROPS, exist_ok=True)
    out = {}
    # --- platforms.jpg: grid cells, blobs assigned by their centre ---
    rgba, fg = sheets["platforms"]
    fg = fg.copy()
    fg[:768] = False
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=2))
    centers = ndimage.center_of_mass(fg, lab, range(1, n + 1))
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    for name, (x0, y0, x1, y1) in PLATFORM_PROPS.items():
        ids = [i + 1 for i, (cy, cx) in enumerate(centers)
               if sizes[i] >= 30 and x0 <= cx < x1 and y0 <= cy < y1]
        if not ids:
            print(f"[WARN] {name}: empty")
            continue
        export(name, rgba, fg & np.isin(lab, ids), out)

    # --- props.jpg: connected components named by a point ---
    rgba, fg = sheets["props"]
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=MERGE_GAP))
    used = {}
    for name, (x, y) in PROPS.items():
        win = lab[max(0, y - 40):y + 40, max(0, x - 40):x + 40]
        l = lab[y, x]
        if l == 0:
            ys, xs = np.nonzero(win)
            if len(ys) == 0:
                print(f"[WARN] {name}: nothing at {x},{y}")
                continue
            k = int(np.argmin((ys - 40) ** 2 + (xs - 40) ** 2))
            l = win[ys[k], xs[k]]
        if l in used:
            print(f"[WARN] {name}: component shared with {used[l]}")
        used[l] = name
        export(name, rgba, fg & (lab == l), out)
    if debug:
        for i, sl in enumerate(ndimage.find_objects(lab)):
            if i + 1 in used:
                continue
            area = int((fg[sl] & (lab[sl] == i + 1)).sum())
            if area > 800:
                print(f"  unnamed x{sl[1].start}-{sl[1].stop} y{sl[0].start}-{sl[0].stop} area {area}")
    return out


def build_traps(out):
    """Wolf traps (traps.jpg): open + snapped, same scale. The ground line joining them is removed."""
    rgb = np.asarray(Image.open(os.path.join(SRC, "traps.jpg")).convert("RGB")).astype(np.int32)
    rgba, fg = key(rgb)
    # the sheet has one black ground line under both traps: find it from the gap between them
    gap = fg[:, 1650:1750]
    line = np.nonzero(gap.sum(1) > 60)[0]
    y0 = int(line.min())
    # keep the trap's own bottom outline (2 rows) only where the trap body is right above it
    body = fg[y0 - 8, :]
    mask = fg.copy()
    mask[y0 + 2:] = False
    mask[y0:y0 + 2] &= body[None, :]
    parts = {"trap_open": (0, 1700), "trap_closed": (1700, rgb.shape[1])}
    k = 256 / 1523  # one scale for both: the open trap is 1523 px wide in the source
    for name, (a, b) in parts.items():
        m = np.zeros_like(mask)
        m[:, a:b] = mask[:, a:b]
        cut = rgba.copy()
        cut[..., 3] = np.where(m, 255, 0)
        w, h, top = save_scaled(trim(cut), os.path.join(OUT_PROPS, f"{name}.webp"), k)
        out[name] = {"file": f"assets/props/forest/{name}.webp", "w": w, "h": h, "surface": top}


def build_background():
    im = Image.open(os.path.join(SRC, "background.jpg")).convert("RGB")
    w = 1920
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    os.makedirs(OUT_BG, exist_ok=True)
    im.save(os.path.join(OUT_BG, "forest_bg.webp"), "WEBP", quality=88, method=6)
    return {"file": "assets/backgrounds/forest_bg.webp", "w": im.width, "h": im.height}


def main():
    debug = "--debug" in sys.argv
    sheets = {}
    for s in ("platforms", "props"):
        rgb = np.asarray(Image.open(os.path.join(SRC, f"{s}.jpg")).convert("RGB")).astype(np.int32)
        sheets[s] = key(rgb)
    props = build_props(sheets, debug)
    build_traps(props)
    manifest = {
        "tiles": build_tiles(sheets["platforms"][0]),
        "props": props,
        "background": build_background(),
    }
    with open(MANIFEST, "w") as fh:
        json.dump(manifest, fh, indent=2)
        fh.write("\n")
    print(f"tiles: {len(manifest['tiles']['frames'])}  props: {len(manifest['props'])}  -> {os.path.relpath(MANIFEST, ROOT)}")


if __name__ == "__main__":
    main()
