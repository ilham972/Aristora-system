# The Learn map's small icons (the family app's own drawings: src/family/ui.tsx PATHS, one rounded stroke style on a
# 24 x 24 grid), as PNGs at 3x. Run when one changes:  python3 mobile/scripts/mapIcons.py   (needs rsvg-convert)
import os, subprocess, tempfile

PATHS = {
    "check": "M5 12.5l4.5 4.5L19 7.5",
    "lock": "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    "star": "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
    "trophy": "M7.5 4h9v4.5a4.5 4.5 0 0 1-9 0zM7.5 6H4.5a3 3 0 0 0 3.2 3.4M16.5 6h3a3 3 0 0 1-3.2 3.4M10.5 13.5h3V17h-3zM8 20h8",
    "play": "M8 5.5v13l10.5-6.5z",
    "next": "M9 5l7 7-7 7",
}
# name: (path, stroke, fill, stroke width)
ICONS = {
    "check-white": ("check", "#ffffff", "none", 3.2),
    "lock-grey": ("lock", "#9d99bf", "none", 2.4),
    "star-white": ("star", "#ffffff", "#ffffff", 1.6),
    "trophy-white": ("trophy", "#ffffff", "none", 2.2),
    "trophy-grey": ("trophy", "#b9b5d6", "none", 2.2),
    "play-gold": ("play", "#6b4500", "#6b4500", 1.6),
    "next-violet": ("next", "#6c5ce7", "none", 2.6),
}
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "..", "assets", "map")
os.makedirs(out, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    for name, (p, stroke, fill, w) in ICONS.items():
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24">'
            f'<path d="{PATHS[p]}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        )
        src = os.path.join(tmp, name + ".svg")
        open(src, "w").write(svg)
        subprocess.run(["rsvg-convert", "-w", "72", "-h", "72", src, "-o", os.path.join(out, name + ".png")], check=True)
print("made", len(ICONS), "icons in", out)
