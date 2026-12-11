#!/usr/bin/env python3
"""The bottom bar's icons (10 Dec 2026, his ask: "just navigation icons ... outline ... if we switch, then that's not
look like outline"): each page an outline (not chosen) and a filled shape (chosen, white on the black pill), drawn as
plain filled paths in a 24 x 24 box, so both have the same outer edge and nothing needs a mask on the phone.

- home: a house, its door cut out at the bottom (the home page, was Learn).
- chat: two speech bubbles (his ask: "like a Telegram chat page icon"): the front one bigger, its tail down-left; the
  one behind lower right, its tail down-right, kept apart from the front one by a gap (the chat page, was Us).
- leaderboard: a podium, the winner's block in the middle and tallest (his ask: "don't use that cup icon").
The profile page's icon is his own photo (ui/TabBar.tsx).

Writes mobile/src/ui/tabIcons.ts. Run again after changing a shape (needs shapely: pip install shapely):

    python3 mobile/scripts/tabIcons.py      (from anywhere)
"""

import os

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "ui", "tabIcons.ts")
LINE = 1.8  # the outline's line: Telegram's tab icons draw about 1.7 dp on a 24 dp icon
Q = 24  # segments a quarter circle: smooth at any size the bar uses


def opened(g, r):
    """Rounds the convex corners by r."""
    return g.buffer(-r, quad_segs=Q).buffer(r, quad_segs=Q)


def rounded(g, r):
    """Rounds the concave corners (closing) and then the convex ones (opening) by r."""
    return opened(g.buffer(r, quad_segs=Q).buffer(-r, quad_segs=Q), r)


def ring(g):
    """The outline of a shape, as a filled shape (round joins)."""
    rings = [g.exterior, *g.interiors]
    return unary_union([LineString(r.coords).buffer(LINE / 2, quad_segs=Q, join_style="round") for r in rings])


def solid(g):
    """The filled shape with the outline's outer edge."""
    return g.buffer(LINE / 2, quad_segs=Q)


def path(g):
    polys = [g] if isinstance(g, Polygon) else list(g.geoms)
    out = []
    for p in polys:
        p = p.simplify(0.03, preserve_topology=True)
        for r in [p.exterior, *p.interiors]:
            pts = [f"{x:.2f} {y:.2f}" for x, y in list(r.coords)[:-1]]
            out.append("M" + pts[0] + "L" + " ".join(pts[1:]) + "Z")
    return "".join(out).replace(".00", "").replace(" -", "-")


def bubble(cx, cy, r, a, b, tip):
    return rounded(unary_union([Point(cx, cy).buffer(r, quad_segs=Q), Polygon([a, tip, b])]), 0.7)


house = opened(Polygon([(12, 3.4), (19.6, 10.0), (19.6, 20.6), (4.4, 20.6), (4.4, 10.0)]), 1.6)
door = opened(box(9.7, 14.2, 14.3, 23), 1.3)

front = bubble(10.2, 10.0, 7.3, (4.6, 13.8), (8.8, 17.2), (2.9, 19.4))
back = bubble(16.0, 14.6, 5.7, (16.8, 19.9), (21.2, 16.6), (21.8, 21.6))
apart = front.buffer(LINE / 2 + 1.25, quad_segs=Q)

pod = opened(unary_union([box(3.4, 11.2, 9.0, 20.6), box(9.0, 4.6, 15.0, 20.6), box(15.0, 13.6, 20.6, 20.6)]), 1.5)
steps = ((9.0, 11.2), (15.0, 13.6))

ICONS = {
    "home": (
        ring(house.difference(door)),
        solid(house).difference(opened(box(10.15, 14.65, 13.85, 23), 1.0)),
    ),
    "chat": (
        unary_union([ring(front), ring(back).difference(apart)]),
        unary_union([solid(front), solid(back).difference(apart)]),
    ),
    "leaderboard": (
        unary_union([ring(pod)] + [LineString([(x, y), (x, 20.6)]).buffer(LINE / 2, cap_style="flat") for x, y in steps]),
        solid(pod).difference(unary_union([LineString([(x, y - LINE / 2), (x, 22)]).buffer(0.72, cap_style="flat") for x, y in steps])),
    ),
}

lines = [
    "// The bottom bar's icons, made by mobile/scripts/tabIcons.py (10 Dec 2026): each page's outline (not chosen) and its",
    "// filled shape (chosen), plain filled paths in a 24 x 24 box (fill-rule evenodd). Don't edit by hand: change the",
    "// script and run it again.",
    "",
    "export const TAB_ICONS = {",
]
for name, (off, on) in ICONS.items():
    lines += [f"  {name}: {{", f'    off: "{path(off)}",', f'    on: "{path(on)}",', "  },"]
lines += ["} as const;", "", "export type TabIconName = keyof typeof TAB_ICONS;", ""]
with open(OUT, "w") as f:
    f.write("\n".join(lines))
print("wrote", OUT, sum(len(path(a)) + len(path(b)) for a, b in ICONS.values()), "characters of paths")
