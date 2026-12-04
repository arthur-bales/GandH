#!/usr/bin/env python3
"""Contact sheet of a character's processed strips (checkerboard, cell borders, foot line).
Usage: python3 tools/preview_sprites.py human out.png"""
import json, os, sys
from PIL import Image, ImageDraw
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
who, out = sys.argv[1], sys.argv[2]
m = json.load(open(os.path.join(ROOT, f"src/config/generated/{who}.sprites.json")))
names = list(m["animations"]); H = m["frameHeight"]; FW = m["frameWidth"]
W = max(a["sheetWidth"] for a in m["animations"].values())
img = Image.new("RGBA", (W + 100, H * len(names)), (255, 255, 255, 255)); d = ImageDraw.Draw(img)
for i, n in enumerate(names):
    for x in range(0, W + 100, 16):
        for y in range(0, H, 16):
            if (x // 16 + y // 16) % 2: d.rectangle([x, i*H+y, x+15, i*H+y+15], fill=(225, 225, 235))
    img.alpha_composite(Image.open(os.path.join(ROOT, "public", m["animations"][n]["file"])), (100, i * H))
    d.text((5, i * H + H // 2), n, fill=(0, 0, 0))
    d.line([100, i*H + H - m["footPadding"], W + 100, i*H + H - m["footPadding"]], fill=(255, 0, 0))
    for k in range(m["animations"][n]["frames"] + 1):
        d.line([100 + k*FW, i*H, 100 + k*FW, i*H + H], fill=(0, 0, 255))
img.convert("RGB").save(out)
