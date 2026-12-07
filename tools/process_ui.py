#!/usr/bin/env python3
"""
Title-screen assets:
  art/source/ui/title_bg.jpg    -> public/assets/backgrounds/title_bg.webp   (resized, lossy q90)
  art/source/ui/title_logo.jpg  -> public/assets/ui/title_logo.webp          (green keyed, cropped, lossless)
  art/source/ui/end_forest.jpg  -> public/assets/backgrounds/end_forest.webp  (level 1 end screen, q90)
  art/source/ui/end_trafic.jpg  -> public/assets/backgrounds/end_trafic.webp  (level 2 end screen, q90)
  art/source/ui/end_road.jpg    -> public/assets/backgrounds/end_road.webp    (level 3 end screen, q90)
  art/source/ui/end_level4.jpg  -> public/assets/backgrounds/end_level4.webp  (level 4 end screen, q90)
  art/source/ui/story_level4.jpg -> public/assets/backgrounds/story_level4.webp (comic page shown after level 3, q90)
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art/source/ui")


def process_bg():
    im = Image.open(os.path.join(SRC, "title_bg.jpg")).convert("RGB")
    w = 1920
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    out = os.path.join(ROOT, "public/assets/backgrounds/title_bg.webp")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, "WEBP", quality=90, method=6)
    print("bg  ->", im.size, os.path.getsize(out) // 1024, "KB")


def process_end():
    for name in ("end_forest", "end_trafic", "end_road", "end_level4", "story_level4"):
        im = Image.open(os.path.join(SRC, name + ".jpg")).convert("RGB")
        w = 1920
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        out = os.path.join(ROOT, "public/assets/backgrounds", name + ".webp")
        im.save(out, "WEBP", quality=90, method=6)
        print("end ->", name, im.size, os.path.getsize(out) // 1024, "KB")


def process_logo():
    rgb = np.asarray(Image.open(os.path.join(SRC, "title_logo.jpg")).convert("RGB")).astype(np.int32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    bg = (g - np.maximum(r, b)) > 38           # green screen (logo itself has no green)
    fg = ~bg
    lab, n = ndimage.label(fg, structure=np.ones((3, 3)))   # drop isolated JPEG specks
    if n:
        sizes = ndimage.sum(fg, lab, range(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= 6
        fg = keep[lab]
    # despill: pull residual green out of the edge pixels
    edge = fg & ndimage.binary_dilation(~fg, iterations=2)
    gmax = np.maximum(r, b)
    g2 = np.where(edge & (g > gmax), gmax, g)
    out = np.dstack([r, g2, b, (fg * 255)]).astype(np.uint8)
    ys, xs = np.nonzero(fg)
    m = 4
    out = out[max(0, ys.min() - m): ys.max() + m + 1, max(0, xs.min() - m): xs.max() + m + 1]
    im = Image.fromarray(out, "RGBA")
    path = os.path.join(ROOT, "public/assets/ui/title_logo.webp")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", lossless=True, method=6)
    print("logo ->", im.size)


if __name__ == "__main__":
    process_bg()
    process_logo()
    process_end()
