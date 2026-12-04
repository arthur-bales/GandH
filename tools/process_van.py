#!/usr/bin/env python3
"""
Level 2 vehicle (the family's Renault Trafic):
  art/source/vehicles/trafic.jpg -> public/assets/props/vehicles/trafic.webp

Green screen keyed out; the green seen *through* the windows (holes fully
enclosed by the van) becomes tinted glass instead of transparency; the ground
shadow is dropped (the game draws its own). Lossless WebP, 640 px wide.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art/source/vehicles/trafic.jpg")
OUT = os.path.join(ROOT, "public/assets/props/vehicles/trafic.webp")
WIDTH = 640
GLASS = (54, 70, 92)


def main():
    rgb = np.asarray(Image.open(SRC).convert("RGB")).astype(np.int32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    green = (g - np.maximum(r, b)) > 40
    fg = ~green
    # keep the van only (largest component): drops JPEG specks
    lab, n = ndimage.label(fg, structure=np.ones((3, 3)))
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    fg = lab == (1 + int(np.argmax(sizes)))
    # windows: green areas enclosed by the van -> glass
    filled = ndimage.binary_fill_holes(fg)
    glass = filled & ~fg
    glass = ndimage.binary_opening(glass, iterations=1) | (glass & ndimage.binary_erosion(filled, iterations=3))
    # despill van pixels touching green
    edge = fg & ndimage.binary_dilation(~fg, iterations=3)
    gmax = np.maximum(r, b)
    g2 = np.where(edge & (g > gmax), gmax, g)
    out = np.dstack([r, g2, b, np.where(fg, 255, 0)]).astype(np.uint8)
    # glass: dark blue-grey with a lighter diagonal reflection band
    ys, xs = np.nonzero(glass)
    shade = ((xs + ys) // 40) % 7 == 0
    col = np.array(GLASS)
    out[ys, xs, :3] = np.where(shade[:, None], np.minimum(col + 45, 255), col)
    out[ys, xs, 3] = 235
    alpha_mask = fg | glass
    ys, xs = np.nonzero(alpha_mask)
    m = 4
    out = out[max(0, ys.min() - m): ys.max() + m + 1, max(0, xs.min() - m): xs.max() + m + 1]
    im = Image.fromarray(out, "RGBA")
    im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    im.save(OUT, "WEBP", lossless=True, method=6)
    print("trafic ->", im.size, os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
