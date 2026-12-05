#!/usr/bin/env python3
"""The owl's faces on Us's cards (mobile/assets/us/owl-*.png), drawn once from the family app's own owl.

The family app draws a line's owl live (src/family/us.tsx OwlFace: public/splash.html's owl, a mood's marks from
src/family/owl.tsx, family.css's colours, in a 42 px circle at 118 %, 9 % lower). The Android app shows the same faces
as pictures (5 Dec 2026, his ask: "build exactly like previous"): many living owls in a list cost a phone its
smoothness. Run again when the splash's owl, a mood's marks or the colours change:

    python3 mobile/scripts/owl-faces.py      (from the repo's root; needs rsvg-convert and the root's node_modules)
"""

import json
import os
import re
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "mobile", "assets", "us")
MOODS = ["cheer", "party", "star", "wave", "cool", "strong"]

# family.css and owl.css, for the light owl and these moods' marks (the family app's own values).
CSS = """
.owl .owl-white{fill:#b8acff}
.owl-wing-l .owl-white,.owl-wing-r .owl-white{fill:#a191fb}
.owl-look-l .owl-white,.owl-look-r .owl-white{fill:#ffffff}
.owl .owl-dark{fill:#2b2270}
.owl-cap .owl-white{fill:#1d1848}
.owl-cap .owl-tassel .owl-white{fill:#ffc23d}
.mood-happy .owl-look-l,.mood-happy .owl-look-r,.mood-cheer .owl-look-l,.mood-cheer .owl-look-r,
.mood-party .owl-look-l,.mood-party .owl-look-r,.mood-star .owl-look-l,.mood-star .owl-look-r,
.mood-champ .owl-look-l,.mood-champ .owl-look-r{display:none}
.om{fill:none;stroke-linecap:round;stroke-linejoin:round}
.om-smile{stroke:#ffffff;stroke-width:20}
.om-brow{stroke:#2b2270;stroke-width:18}
.om-shades{fill:#15122e}
.om-glint{fill:none;stroke:#ffffff;stroke-width:9;stroke-linecap:round;opacity:.5}
.om-smirk{fill:none;stroke:#2b2270;stroke-width:10;stroke-linecap:round}
.om-star{fill:#ffc23d;stroke:#ffffff;stroke-width:5;stroke-linejoin:round}
.om-mouth{fill:#2b2270}
.om-tongue{fill:#ff5a9e}
.om-blush{fill:#ff7eb6;opacity:.75}
.om-band{fill:#2f2380}
.om-hornc{fill:#ff58a6}
.om-horns{fill:none;stroke:#ffffff;stroke-width:6}
.om-hornb{fill:#ffc23d}
"""


def marks() -> dict:
    """owl.tsx's HEAD marks per mood (its constants run on their own: no browser, no sound)."""
    src = open(os.path.join(ROOT, "src", "family", "owl.tsx")).read()
    src = re.sub(r'^import .*$', "", src, flags=re.M)
    src = src[: src.index("let owlSeq")] + "\nconsole.log(JSON.stringify(HEAD));\n"
    with tempfile.TemporaryDirectory(dir=ROOT) as d:
        f = os.path.join(d, "owl.ts")
        open(f, "w").write(src)
        out = subprocess.run(["npx", "tsx", f], cwd=ROOT, check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def main() -> None:
    page = open(os.path.join(ROOT, "public", "splash.html")).read()
    owl = re.search(r'<svg class="owl".*?</svg>', page, re.S).group(0)
    vb = re.search(r'viewBox="([^"]+)"', owl).group(1)
    _, _, w, h = [float(v) for v in vb.split()]
    head = marks()
    S = 126.0  # 42 dp at 3x
    box = S * 1.18  # the owl's box: 118 % of the circle
    scale = box / h
    ox = -(box - S) / 2 + (box - w * scale) / 2
    oy = -(box - S) / 2 + (S * 0.09) / 2  # 9 % lower (a grid centres the margin too: half of it shows)
    os.makedirs(OUT, exist_ok=True)
    for mood in MOODS:
        o = owl.replace('<g class="owl-cap">', head[mood] + '<g class="owl-cap">', 1)
        o = re.sub(
            r"^<svg[^>]*>",
            f'<svg x="{ox:.3f}" y="{oy:.3f}" width="{w * scale:.3f}" height="{box:.3f}" viewBox="{vb}" overflow="visible" class="owl mood-{mood}">',
            o,
            count=1,
        )
        face = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{S:.0f}" height="{S:.0f}" viewBox="0 0 {S:.0f} {S:.0f}">
<style>{CSS}</style>
<defs><radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="{S / 2}" cy="{S * 0.4}" r="{S * 0.781}"><stop offset="0" stop-color="#ffffff"/><stop offset="0.72" stop-color="#efecff"/></radialGradient>
<clipPath id="c"><circle cx="{S / 2}" cy="{S / 2}" r="{S / 2}"/></clipPath></defs>
<circle cx="{S / 2}" cy="{S / 2}" r="{S / 2}" fill="url(#bg)"/>
<circle cx="{S / 2}" cy="{S / 2}" r="{S / 2 - 2.25}" fill="none" stroke="#e6e1ff" stroke-width="4.5"/>
<g clip-path="url(#c)">{o}</g>
</svg>"""
        with tempfile.NamedTemporaryFile("w", suffix=".svg", delete=False) as t:
            t.write(face)
        subprocess.run(["rsvg-convert", t.name, "-o", os.path.join(OUT, f"owl-{mood}.png")], check=True)
        os.unlink(t.name)
        print(f"owl-{mood}.png")


if __name__ == "__main__":
    main()
