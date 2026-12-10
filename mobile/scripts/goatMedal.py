#!/usr/bin/env python3
"""The GOAT medal as a picture (6 Dec 2026): the family app's own drawing (src/family/goat.tsx: the laurel, the gold coin
with depth, its ring, the violet star, the ribbon), without its word and its light, which the app draws over it
(mobile/src/leaderboard/parts.tsx GoatMedal). A picture mounts at once; the live drawing (react-native-svg) made the GOAT card
come late when he switched to the GOAT list (his report: "lagging").

Run: python3 mobile/scripts/goatMedal.py  (needs rsvg-convert and Pillow) → mobile/assets/race/goat-medal.webp
"""

import math
import os
import subprocess
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "assets", "race", "goat-medal.webp")
PX = 330  # shown at most 110 points: 3x on a phone

# goat.tsx: the laurel's leaves on one side (the other is its mirror), a bow of 6 from the ribbon up.
LEAF = "M0-10C5.2-5 5.2 5 0 10C-5.2 5-5.2-5 0-10z"
leaves = []
for i in range(6):
    deg = 218 - i * 20
    a = deg * math.pi / 180
    x = round(60 + 45 * math.cos(a), 1)
    y = round(56 - 45 * math.sin(a), 1)
    r = 20 - deg
    fill = "#f2b21c" if i % 2 == 0 else "#e09400"
    leaves.append(f'<path d="{LEAF}" fill="{fill}" transform="translate({x} {y}) rotate({r})"/>')
    leaves.append(f'<path d="{LEAF}" fill="{fill}" transform="translate({round(120 - x, 1)} {y}) rotate({-r})"/>')

STAR = "M60 35.5l5.6 11.4 12.6 1.8-9.1 8.9 2.1 12.5L60 64.2l-11.2 5.9 2.1-12.5-9.1-8.9 12.6-1.8z"
svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{PX}" height="{PX}">
<defs><radialGradient id="f" cx="40%" cy="32%" r="75%"><stop offset="0" stop-color="#fff2c4"/><stop offset="0.45" stop-color="#ffd25e"/><stop offset="1" stop-color="#f0a400"/></radialGradient></defs>
{''.join(leaves)}
<circle cx="60" cy="56" r="35" fill="#e09400"/>
<circle cx="60" cy="54" r="33" fill="url(#f)"/>
<circle cx="60" cy="54" r="26.5" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.6"/>
<path d="{STAR}" fill="#6c5ce7" stroke="#4636b8" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M22 86l10-4v18l-10 4 5-9z M98 86l-10-4v18l10 4-5-9z" fill="#4636b8"/>
<path d="M28 80h64l-3 9 3 9H28l3-9z" fill="#6c5ce7"/>
</svg>"""

with tempfile.TemporaryDirectory() as d:
    src = os.path.join(d, "medal.svg")
    png = os.path.join(d, "medal.png")
    with open(src, "w") as f:
        f.write(svg)
    subprocess.run(["rsvg-convert", "-w", str(PX), "-h", str(PX), src, "-o", png], check=True)
    Image.open(png).convert("RGBA").save(OUT, "WEBP", quality=92, method=6)
print("wrote", os.path.relpath(OUT), os.path.getsize(OUT), "bytes")
