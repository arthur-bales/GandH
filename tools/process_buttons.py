#!/usr/bin/env python3
"""
Touch-button pipeline: art/source/ui/buttons.jpg (green screen) -> one transparent
WebP per button in public/assets/ui/btn_<name>.webp (longest side = 256 px).

Buttons are located by their position on the sheet (row-major order), so the
sheet layout below must match. 'gueet' (unknown meaning) is deliberately skipped.
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage
import process_spritesheets as P

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art/source/ui/buttons.jpg")
OUT = os.path.join(ROOT, "public/assets/ui")
MANIFEST = os.path.join(ROOT, "src/config/generated/buttons.json")
SIZE = 256

# row-major: top row then bottom row. None = not used.
LAYOUT = [["pause", "jump", "sniff", "dig"], ["bark", None, "left", "right"]]


def main():
    rgb = np.asarray(Image.open(SRC).convert("RGB")).astype(np.int32)
    clean, _, fg = P.key_out_green(rgb)
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=6))
    blobs = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        m = fg & (lab == i + 1)
        if m.sum() > 20000:
            blobs.append((sl, m))
    assert len(blobs) == 8, f"expected 8 buttons, found {len(blobs)}"
    blobs.sort(key=lambda b: (b[0][0].start // 400, b[0][1].start))  # row, then x
    names = [x for row in LAYOUT for x in row]
    os.makedirs(OUT, exist_ok=True)
    manifest = {}
    for name, (sl, m) in zip(names, blobs):
        if name is None:
            continue
        m = ndimage.binary_fill_holes(m)
        rgba = np.dstack([clean, (m * 255).astype(np.uint8)])[sl]
        im = Image.fromarray(rgba, "RGBA")
        k = SIZE / max(im.size)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        im.save(os.path.join(OUT, f"btn_{name}.webp"), "WEBP", lossless=True, method=6)
        manifest[name] = {"file": f"assets/ui/btn_{name}.webp", "w": im.width, "h": im.height}
        print(name, im.size)
    with open(MANIFEST, "w") as fh:
        json.dump(manifest, fh, indent=2); fh.write("\n")


if __name__ == "__main__":
    main()
