"""The Android app's font, made from the family app's own (src/family/fonts/baloo-thambi-2.woff2, cut to Tamil + Latin).

Android's font families want one plain file per weight, so the one variable file becomes four (500, 600, 700, 800).
Run again whenever the family app's font changes:  python3 mobile/scripts/fonts.py   (needs fonttools and brotli).
"""

import pathlib
import shutil

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "src/family/fonts/baloo-thambi-2.woff2"
OUT = ROOT / "mobile/assets/fonts"
WEIGHTS = [(500, "Medium"), (600, "SemiBold"), (700, "Bold"), (800, "ExtraBold")]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    axes = {a.axisTag: (a.minValue, a.maxValue) for a in TTFont(SRC)["fvar"].axes}
    lo, hi = axes["wght"]
    for weight, name in WEIGHTS:
        font = TTFont(SRC)
        font.flavor = None
        one = instancer.instantiateVariableFont(font, {"wght": max(lo, min(hi, weight))})
        path = OUT / f"BalooThambi2-{name}.ttf"
        one.save(path)
        print(f"{path.relative_to(ROOT)}  {path.stat().st_size // 1024} KB")
    shutil.copy(ROOT / "src/family/fonts/OFL.txt", OUT / "OFL.txt")


if __name__ == "__main__":
    main()
