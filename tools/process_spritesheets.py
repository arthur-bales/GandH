#!/usr/bin/env python3
"""
Spritesheet pipeline: green-screen JPEG/PNG sheets -> uniform transparent WebP strips.

For every source sheet of a character:
  1. Chroma-key the green background (hard key + green despill).
  2. Detect each sprite (connected components, merged per frame), left to right.
  3. Normalise the scale between sheets (the generated sheets are not all drawn
     at the same size) using the sprite area, which is roughly pose-invariant.
  4. Place every frame in a cell of identical size for ALL animations of the
     character, feet on the bottom line, horizontally centred on the body.
  5. Export one horizontal WebP strip per animation (lossless) + a manifest
     (frame count, frame size, anchor) consumed by the game.

Usage:
  python3 tools/process_spritesheets.py dog
  python3 tools/process_spritesheets.py human

Requirements: Pillow (with WebP), numpy, scipy.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------------------
# Per-character configuration. `expected` = number of frames we expect to
# find; the script fails loudly if the detection disagrees.
# `scale` = optional manual correction multiplied on top of the automatic
# normalisation, in case a sheet still looks too big / small in game.
# ---------------------------------------------------------------------------
CHARACTERS = {
    "dog": {
        "source": "art/source/dog",
        "out": "public/assets/characters/dog",
        "manifest": "src/config/generated/dog.sprites.json",
        "reference": "idle",       # sheet whose scale is the reference
        "output_scale": 0.5,       # final down-scale applied to the reference
        "padding": 4,              # transparent margin in each cell (px)
        "sheets": {
            "idle":     {"expected": 6},
            "run":      {"expected": 6},
            "jump":     {"expected": 4},
            "fall":     {"expected": 2},
            "landing":  {"expected": 3},
            "hurt":     {"expected": 3},
            "interact": {"expected": 4},
            "bark":     {"expected": 4},
            "sniff":    {"expected": 5},
            "dig":      {"expected": 5},
        },
    },
    "human": {
        "source": "art/source/human",
        "out": "public/assets/characters/human",
        "manifest": "src/config/generated/human.sprites.json",
        "reference": "idle",
        "output_scale": 0.5,
        "padding": 4,
        "sheets": {
            "idle":     {"expected": 6},
            "run":      {"expected": 8},
            "jump":     {"expected": 4},
            "fall":     {"expected": 2},
            "landing":  {"expected": 3},
            "hurt":     {"expected": 3},
            "interact": {"expected": 4},
            "death":    {"expected": 5},
        },
    },
}

GREEN_KEY = 55        # g - max(r, b) above this => background
MIN_SPRITE_AREA = 3000
MIN_SPECK_AREA = 25   # smaller isolated blobs are JPEG noise
FRAME_MERGE_GAP = 14  # px: blobs closer than that belong to the same frame


def key_out_green(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    greenness = g - np.maximum(r, b)
    fg = greenness < GREEN_KEY
    fg = ndimage.binary_opening(fg, iterations=1)
    # remove tiny specks (JPEG noise)
    lab, n = ndimage.label(fg)
    if n:
        sizes = ndimage.sum(fg, lab, range(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= MIN_SPECK_AREA
        fg = keep[lab]
    # despill: no pixel of the characters should be greener than red/blue
    out = rgb.copy()
    gmax = np.maximum(r, b)
    spill = fg & (g > gmax)
    out[..., 1] = np.where(spill, gmax, g)
    # soften: pixels on the border that still carry a lot of green get darker
    alpha = (fg * 255).astype(np.uint8)
    return out.astype(np.uint8), alpha, fg


def detect_frames(fg):
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=FRAME_MERGE_GAP))
    frames = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        mask = fg & (lab == i + 1)
        area = int(mask.sum())
        if area < MIN_SPRITE_AREA:
            continue
        ys, xs = np.nonzero(mask)
        H, W = fg.shape
        if xs.min() <= 2 or ys.min() <= 2 or xs.max() >= W - 3 or ys.max() >= H - 3:
            continue  # touches the image border: scan/crop artefact, not a sprite
        frames.append({
            "mask": mask,
            "x0": int(xs.min()), "x1": int(xs.max()) + 1,
            "y0": int(ys.min()), "y1": int(ys.max()) + 1,
            "area": area,
        })
    frames.sort(key=lambda f: f["x0"])
    # merge frames whose horizontal extents overlap (e.g. detached effects)
    merged = []
    for f in frames:
        if merged and f["x0"] < merged[-1]["x1"] - 10:
            m = merged[-1]
            m["mask"] = m["mask"] | f["mask"]
            m["x0"], m["x1"] = min(m["x0"], f["x0"]), max(m["x1"], f["x1"])
            m["y0"], m["y1"] = min(m["y0"], f["y0"]), max(m["y1"], f["y1"])
            m["area"] += f["area"]
        else:
            merged.append(f)
    return merged


def body_center_x(mask, x0, x1, y0, y1):
    """Horizontal anchor: centroid of the biggest blob (ignores effects)."""
    sub = mask[y0:y1, x0:x1]
    lab, n = ndimage.label(sub)
    if n > 1:
        sizes = ndimage.sum(sub, lab, range(1, n + 1))
        sub = lab == (int(np.argmax(sizes)) + 1)
    ys, xs = np.nonzero(sub)
    return x0 + xs.mean()


def process(name):
    cfg = CHARACTERS[name]
    src_dir = os.path.join(ROOT, cfg["source"])
    out_dir = os.path.join(ROOT, cfg["out"])
    os.makedirs(out_dir, exist_ok=True)

    sheets = {}
    report = []
    for anim, scfg in cfg["sheets"].items():
        path = None
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            p = os.path.join(src_dir, anim + ext)
            if os.path.exists(p):
                path = p
                break
        if path is None:
            print(f"[WARN] {name}/{anim}: source sheet missing, skipped")
            continue
        img = Image.open(path).convert("RGB")
        rgb = np.asarray(img).astype(np.int32)
        clean, alpha, fg = key_out_green(rgb)
        frames = detect_frames(fg)
        if len(frames) != scfg["expected"]:
            raise SystemExit(
                f"[ERROR] {name}/{anim}: found {len(frames)} frames, expected "
                f"{scfg['expected']}. Fix the sheet or the 'expected' value."
            )
        med_area = float(np.median([f["area"] for f in frames]))
        sheets[anim] = dict(path=path, rgb=clean, alpha=alpha, frames=frames,
                            med_area=med_area, cfg=scfg)
        report.append((anim, img.size, len(frames), med_area))

    if not sheets:
        print(f"No sheet found for {name}.")
        return

    ref_area = sheets[cfg["reference"]]["med_area"]
    out_scale = cfg["output_scale"]
    pad = cfg["padding"]

    # Pass 1: rescale every frame, compute extents relative to the anchor.
    prepared = {}
    max_left = max_right = max_h = 0
    for anim, s in sheets.items():
        k = (ref_area / s["med_area"]) ** 0.5 * s["cfg"].get("scale", 1.0) * out_scale
        s["k"] = k
        rgba = np.dstack([s["rgb"], s["alpha"]])
        items = []
        for f in s["frames"]:
            x0, x1, y0, y1 = f["x0"], f["x1"], f["y0"], f["y1"]
            crop = rgba[y0:y1, x0:x1].copy()
            crop[..., 3] = np.where(f["mask"][y0:y1, x0:x1], crop[..., 3], 0)
            cx = body_center_x(f["mask"], x0, x1, y0, y1) - x0
            im = Image.fromarray(crop, "RGBA")
            w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
            im = im.resize((w, h), Image.LANCZOS)
            a = np.asarray(im).copy()
            al = a[..., 3].astype(int)
            a[..., 3] = np.where(al < 40, 0, np.where(al > 200, 255, al)).astype(np.uint8)
            im = Image.fromarray(a, "RGBA")
            cxs = cx * k
            items.append((im, cxs))
            max_left = max(max_left, cxs)
            max_right = max(max_right, w - cxs)
            max_h = max(max_h, h)
        prepared[anim] = items

    half = int(np.ceil(max(max_left, max_right))) + pad
    cell_w = half * 2
    cell_h = int(np.ceil(max_h)) + pad * 2
    cell_w += cell_w % 2
    cell_h += cell_h % 2

    manifest = {
        "character": name,
        "frameWidth": cell_w,
        "frameHeight": cell_h,
        # anchor in normalised coords: horizontally centred, feet at the bottom margin
        "anchor": {"x": 0.5, "y": round((cell_h - pad) / cell_h, 4)},
        "footPadding": pad,
        "animations": {},
    }

    for anim, items in prepared.items():
        strip = Image.new("RGBA", (cell_w * len(items), cell_h), (0, 0, 0, 0))
        for i, (im, cxs) in enumerate(items):
            x = i * cell_w + int(round(half - cxs))
            y = cell_h - pad - im.height
            strip.alpha_composite(im, (x, y))
        out_path = os.path.join(out_dir, f"{name}_{anim}.webp")
        strip.save(out_path, "WEBP", lossless=True, quality=100, method=6)
        manifest["animations"][anim] = {
            "file": os.path.relpath(out_path, os.path.join(ROOT, "public")).replace(os.sep, "/"),
            "frames": len(items),
            "sheetWidth": strip.width,
            "sheetHeight": strip.height,
            "sourceScale": round(sheets[anim]["k"], 4),
        }

    man_path = os.path.join(ROOT, cfg["manifest"])
    os.makedirs(os.path.dirname(man_path), exist_ok=True)
    with open(man_path, "w") as fh:
        json.dump(manifest, fh, indent=2)
        fh.write("\n")

    print(f"== {name}: cell {cell_w}x{cell_h}")
    for anim, size, n, area in report:
        print(f"  {anim:9s} src {size[0]}x{size[1]}  frames {n}  "
              f"scale {sheets[anim]['k']:.3f}  -> {name}_{anim}.webp "
              f"{manifest['animations'][anim]['sheetWidth']}x{cell_h}")
    print(f"  manifest: {cfg['manifest']}")


if __name__ == "__main__":
    for who in sys.argv[1:] or ["dog"]:
        process(who)
