# Renders the unit pictures for the app: `python3 design/units/render.py [key ...]` (all when no key).
# Each picture: units.py draws it, kit.py frames it (the same weight for every unit) and renders it with Cycles at twice
# the size, then it is made small (780 x 660, three times the 260 x 220 points it is shown at) and saved as WebP
# (lossy colour, lossless edges' transparency) in mobile/assets/units/. Then mobile/src/learn/artFiles.ts is written
# again from the files there (the app's list of pictures).
# Needs Blender as a Python module (pip install bpy==5.3.0 --target <dir>; BPY_PATH=<dir>) and Pillow: README.md.

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import kit  # noqa: E402
from units import ARTS  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "mobile", "assets", "units")
LIST = os.path.join(ROOT, "mobile", "src", "learn", "artFiles.ts")


def one(key: str) -> str:
    from PIL import Image

    kit.reset()
    opts = ARTS[key]() or {}
    png = os.path.join(OUT, f"{key}.tmp.png")
    kit.render(png, fill=opts.get("fill", 0.86), lift=opts.get("lift", 0.0))
    im = Image.open(png).convert("RGBA")
    out = os.path.join(OUT, f"{key}.webp")
    im.save(out, "WEBP", quality=90, method=6, alpha_quality=100)
    os.remove(png)
    return out


def write_list() -> None:
    keys = sorted(f[:-5] for f in os.listdir(OUT) if f.endswith(".webp"))
    lines = [
        "// Written by design/units/render.py from mobile/assets/units/: every unit picture the app has. Never by hand.",
        "",
        "export const ART: Record<string, number> = {",
        *[f'  {k}: require("../../assets/units/{k}.webp") as number,' for k in keys],
        "};",
        "",
    ]
    with open(LIST, "w") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    keys = sys.argv[1:] or sorted(ARTS)
    for k in keys:
        if k not in ARTS:
            print("no drawing for", k)
            continue
        print("drawn", k, os.path.getsize(one(k)) // 1024, "KB", flush=True)
    write_list()
