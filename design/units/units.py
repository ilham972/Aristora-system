# Every unit's picture (5 Dec 2026, his ask: "custom illustration for each unit, exactly like Brilliant, in a consistent
# way of design"): one function a topic key (mobile/src/learn/topics.ts gives each unit its key). Each draws with the
# toolkit (kit.py) into an empty scene; render.py frames, renders and saves it for the app. Keep to the look: one to
# three objects, violet and lavender with one gold thing, the same camera and light, pale arcs behind.

import math

from kit import *  # noqa: F401,F403

ARTS: dict = {}


def art(key: str):
    def put(f):
        ARTS[key] = f
        return f

    return put


MATH = "NotoSansMath-Regular.ttf"


def pips(die, s, faces):
    """Dots on a die of side s: faces = {"top": n, "front": n, "right": n}."""
    layout = {
        1: [(0, 0)],
        2: [(-1, -1), (1, 1)],
        3: [(-1, -1), (0, 0), (1, 1)],
        4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
        5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)],
        6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)],
    }
    g = s * 0.26
    r = s * 0.085
    for face, n in faces.items():
        for a, b in layout[n]:
            p = disc(r, 0.02, pal="deep", bev=0.0, n=40)
            if face == "top":
                attach(p, die, (a * g, b * g, s / 2 + 0.005), (0, 0, 0))
            elif face == "front":
                attach(p, die, (a * g, -s / 2 - 0.005, b * g), (90, 0, 0))
            else:
                attach(p, die, (s / 2 + 0.005, a * g, b * g), (0, 90, 0))


@art("probability")
def probability():
    base = disc(1.12, 0.2, pal="deep", bev=0.05)
    facing(base, (-14, 18, 0))
    base.location = (0.55, 0.4, 1.25)
    cols = ["violet", "lav", "violet", "gold", "violet", "lav"]
    for k in range(6):
        a0, a1 = k * 60 + 2, (k + 1) * 60 - 2
        sec = sector(0.98, a0, a1, 0.1, pal=cols[k], bev=0.02)
        attach(sec, base, (0, 0, 0.13))
    hub = cyl(0.16, 0.16, pal="white", bev=0.04)
    attach(hub, base, (0, 0, 0.25))
    needle = slab([(-0.08, -0.12), (0.08, -0.12), (0.03, 0.78), (0.0, 0.86), (-0.03, 0.78)], 0.06, pal="white", bev=0.015)
    attach(needle, base, (0, 0, 0.27), (0, 0, -105))
    die = box((0.95, 0.95, 0.95), loc=(-0.95, -0.55, 0.48), rot=(0, 0, 24), pal="white", bev=0.15, segs=6)
    pips(die, 0.95, {"top": 5, "front": 3, "right": 2})
    ghost_arc(0.43, 0.03, 200, 330, at=(0.08, 0.02), color="#fff0c4")
    ghost_dot(0.025, at=(-0.36, 0.34), color="#e4dfff")
    ghost_dot(0.018, at=(0.42, -0.32), color="#ffe7a3")


@art("fractions")
def fractions():
    lift_k = 6  # 270..315 degrees: the slice that faces the viewer
    for k in range(8):
        a0, a1 = k * 45, (k + 1) * 45
        if k == lift_k:
            continue
        mid = math.radians((a0 + a1) / 2)
        off = 0.03
        sector(1.3, a0 + 1.2, a1 - 1.2, 0.34, loc=(off * math.cos(mid), off * math.sin(mid), 0.17), pal="violet", bev=0.045)
    a0, a1 = lift_k * 45, (lift_k + 1) * 45
    mid = math.radians((a0 + a1) / 2)
    sl = sector(1.3, a0 + 1.2, a1 - 1.2, 0.34, pal="gold", bev=0.045)
    sl.location = (0.62 * math.cos(mid), 0.62 * math.sin(mid), 0.62)
    sl.rotation_euler = Euler((math.radians(10), math.radians(-14), 0), "XYZ")
    ghost_arc(0.45, 0.028, 25, 150, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.022, at=(-0.42, 0.28), color="#ffe7a3")
    ghost_dot(0.016, at=(0.44, -0.3), color="#e4dfff")


MATH = "NotoSansMath-Regular.ttf"


@art("algebra")
def algebra():
    tilt = (-6, 20, 0)
    big = slab([(0, 0), (1.5, 0), (1.5, 1.5), (0, 1.5)], 0.2, pal="violet", bev=0.05)
    facing(big, tilt)
    big.location = on_screen(-1.2, -0.55, 0)
    t = text("\U0001D465", size=0.8, depth=0.05, pal="lav", font=MATH, bev=0.02)
    attach(t, big, (0.66, 0.68, 0.12))
    sq = text("2", size=0.38, depth=0.05, pal="lav", bev=0.008)
    attach(sq, big, (0.98, 0.9, 0.12))
    for i in range(2):
        r = slab([(0, 0), (0.5, 0), (0.5, 1.5), (0, 1.5)], 0.2, pal="lav", bev=0.05)
        facing(r, tilt)
        r.location = on_screen(0.5 + i * 0.36, -0.55 - i * 0.08, 0.35 + i * 0.35)
        tx = text("\U0001D465", size=0.55, depth=0.05, pal="violet", font=MATH, bev=0.016)
        attach(tx, r, (0.25, 0.75, 0.12))
    for i, (x, y) in enumerate([(1.0, -0.95), (1.62, -1.05)]):
        u = slab([(0, 0), (0.5, 0), (0.5, 0.5), (0, 0.5)], 0.2, pal="gold", bev=0.05)
        facing(u, tilt)
        u.location = on_screen(x, y, 1.1 + i * 0.3)
        one = text("1", size=0.36, depth=0.05, pal="cream", bev=0.01)
        attach(one, u, (0.25, 0.24, 0.12))
    ghost_arc(0.45, 0.03, 35, 150, at=(0.0, 0.03), color="#fff0c4")
    ghost_dot(0.02, at=(-0.43, -0.32), color="#e4dfff")


@art("angles")
def angles():
    pro = sector(1.45, 0, 180, 0.12, pal="lav", inner=0.98, bev=0.02)
    facing(pro, (-12, 14, 0))
    pro.location = on_screen(0, -0.25, 0)
    for k in range(19):
        a = math.radians(k * 10)
        L = 0.2 if k % 3 == 0 else 0.11
        tk = slab([(-0.018, 0), (0.018, 0), (0.018, L), (-0.018, L)], 0.03, pal="deep", bev=0.0)
        attach(tk, pro, (1.4 * math.cos(a), 1.4 * math.sin(a), 0.07), (0, 0, k * 10 - 90 + 180))
        tk.location = (1.43 * math.cos(a) - L * math.cos(a) * 0, 1.43 * math.sin(a), 0.07)
        tk.rotation_euler = Euler((0, 0, a + math.pi / 2), "XYZ")
    arc = sector(0.62, 0, 52, 0.06, pal="gold", bev=0.01)
    attach(arc, pro, (0, 0, 0.12))
    a1 = slab([(0, -0.07), (1.7, -0.07), (1.7, 0.07), (0, 0.07)], 0.12, pal="violet", bev=0.04)
    attach(a1, pro, (0, 0, 0.2))
    a2 = slab([(0, -0.07), (1.7, -0.07), (1.7, 0.07), (0, 0.07)], 0.12, pal="violet", bev=0.04)
    attach(a2, pro, (0, 0, 0.2), (0, 0, 52))
    hub = cyl(0.14, 0.18, pal="gold", bev=0.04)
    attach(hub, pro, (0, 0, 0.27))
    ghost_arc(0.44, 0.03, 200, 340, at=(0.0, 0.05), color="#fff0c4")


@art("volume")
def volume():
    s, g = 0.5, 0.04
    for i in range(3):
        for j in range(3):
            for k in range(3):
                if (i, j, k) == (2, 0, 2):
                    continue
                box((s, s, s), loc=((i - 1) * (s + g), (j - 1) * (s + g), k * (s + g) + s / 2), pal="violet", bev=0.05)
    box((s, s, s), loc=(1 * (s + g) + 0.25, -1 * (s + g) - 0.35, 2 * (s + g) + s / 2 + 0.75), rot=(8, -6, 14), pal="gold", bev=0.05)
    ghost_arc(0.44, 0.03, 150, 300, at=(-0.03, 0.0), color="#e7e2ff")
    ghost_dot(0.02, at=(0.4, 0.33), color="#ffe7a3")


@art("sets")
def sets():
    R = 1.0

    def lens():
        # the overlap of two circles at (-d, 0) and (d, 0), radius R
        d = 0.55
        h = math.sqrt(R * R - d * d)
        a = math.degrees(math.atan2(h, d))
        right_arc = circle_pts(R, 40, 180 - a, 180 + a, cx=d)[:-1]  # the right circle's left arc (top to bottom)
        left_arc = circle_pts(R, 40, -a, a, cx=-d)[:-1]  # the left circle's right arc (bottom to top)
        return right_arc + left_arc

    b = board((-10, 16, 0))
    left = disc(R, 0.16, pal="violet", bev=0.04)
    attach(left, b, (-0.55, 0, 0))
    right = disc(R, 0.16, pal="lav", bev=0.04)
    attach(right, b, (0.55, 0, -0.01))
    mid = slab(lens(), 0.16, pal="gold", bev=0.02)
    attach(mid, b, (0, 0, 0.05))
    for x, y, c in [(-0.95, 0.3, "white"), (-0.8, -0.38, "white"), (0.98, 0.32, "violet"), (0.88, -0.34, "violet"), (0, 0.05, "white")]:
        sp = sphere(0.1, pal=c)
        attach(sp, b, (x, y, 0.2))
    ghost_arc(0.47, 0.028, 20, 160, at=(0.0, 0.0), color="#fff0c4")




@art("solids")
def solids():
    # Solids: a cube with a ball on it, a cylinder, a cone.
    box((1.1, 1.1, 1.1), loc=(-0.35, -0.2, 0.55), rot=(0, 0, 18), pal="violet", bev=0.1, segs=5)
    cyl(0.5, 1.5, loc=(1.05, 0.55, 0.75), pal="lav", bev=0.06)
    cone(0.5, 0.95, loc=(1.45, -1.25, 0.0), pal="violet")
    sphere(0.42, loc=(-0.35, -0.2, 1.52), pal="gold")
    ghost_arc(0.45, 0.03, 30, 160, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(-0.42, -0.3), color="#e4dfff")


@art("prediction")
def prediction():
    # The O/L Prediction Paper: a paper (lines of questions) and a target hit in its middle.
    b = board((-8, 18, 0))
    paper = slab([(0, 0), (1.9, 0), (1.9, 2.5), (0, 2.5)], 0.06, pal="white", bev=0.02)
    attach(paper, b, (-1.55, -1.2, 0))
    for i, w in enumerate([1.3, 1.0, 1.25, 0.8, 1.1]):
        ln = slab([(0, 0), (w, 0), (w, 0.13), (0, 0.13)], 0.03, pal="lav", bev=0.0)
        attach(ln, b, (-1.35, 0.95 - i * 0.38, 0.05))
    for k, (r, c) in enumerate([(1.0, "violet"), (0.76, "white"), (0.52, "violet"), (0.28, "gold")]):
        d = disc(r, 0.16, pal=c, bev=0.03)
        attach(d, b, (0.75, -0.45, 0.3 + k * 0.09))
    shaft = tube([(0, 0, 0), (1.35, 0, 0)], 0.045, pal="deep")
    attach(shaft, b, (0.78, -0.42, 0.75), (0, -38, 38))
    tip = cone(0.1, 0.24, pal="deep")
    attach(tip, b, (0.75, -0.45, 0.68), (0, -128, 38))
    for a in (0, 120, 240):
        f = slab([(0, 0), (0.32, 0), (0.42, 0.14), (0.1, 0.14)], 0.02, pal="pink", bev=0.0)
        attach(f, shaft, (1.05, 0, 0), (a, 0, 0))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.02, at=(0.43, 0.33), color="#e4dfff")


# ---- Helpers for the many pictures (5 Dec 2026, the rest of the syllabus) ----

BALOO = "BalooThambi2-ExtraBold.ttf"


def rrect(w, h, r, n=8, x=0.0, y=0.0):
    """A rounded rectangle's outline, its lower left corner at (x, y)."""
    r = max(0.001, min(r, w / 2 - 0.002, h / 2 - 0.002))
    pts = []
    for cx, cy, a0 in [(x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)]:
        for i in range(n + 1):
            t = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


def label(parent, s, x, y, z, size, pal="white", font=BALOO, depth=0.05):
    """Text standing on a board (or a tile), centred at (x, y)."""
    t = text(s, size=size, depth=depth, pal=pal, font=font, bev=min(0.012, size * 0.02))
    attach(t, parent, (x, y - size * 0.05, z))
    return t


def tile(parent, x, y, w, h, pal="violet", depth=0.18, z=0.0, r=0.12, s=None, spal="white", size=None, font=BALOO):
    """A rounded tile on a board, centred at (x, y), with an optional label on its face."""
    t = slab(rrect(w, h, r, x=-w / 2, y=-h / 2), depth, pal=pal, bev=min(0.045, depth * 0.3))
    attach(t, parent, (x, y, z))
    if s:
        label(parent, s, x, y, z + depth / 2 + 0.02, size or h * 0.62, spal, font)
    return t


def arrow(parent, p0, p1, r=0.05, pal="deep", head=0.2, z=0.0):
    """An arrow in a board's plane, from p0 to p1 (its point at p1)."""
    ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
    ca, sa = math.cos(ang), math.sin(ang)
    sh = tube([(p0[0], p0[1], z), (p1[0] - head * 0.8 * ca, p1[1] - head * 0.8 * sa, z)], r, pal=pal)
    attach(sh, parent)
    c = cone(r * 2.6, head, pal=pal, n=48)
    attach(c, parent, (p1[0] - head * ca, p1[1] - head * sa, z), (0, 90, math.degrees(ang)))
    return sh


def rod(parent, p0, p1, r=0.04, pal="deep", z=0.0):
    t = tube([(p0[0], p0[1], z), (p1[0], p1[1], z)], r, pal=pal)
    attach(t, parent)
    return t


def gpos(x, d=0.0, z=0.0, az=36.0):
    """A point on the ground: x along the picture's right, d toward the viewer, z up."""
    a = math.radians(az)
    return (x * math.cos(a) + d * math.sin(a), x * math.sin(a) - d * math.cos(a), z)


def group(rz=18.0, loc=(0, 0, 0), name="grp"):
    """An empty turned about the up axis: things attached to it stand on the ground in its own x (right), y (back)."""
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    e.rotation_euler = Euler((0, 0, math.radians(rz)), "XYZ")
    return e


def gear_pts(R, n, h=0.2):
    pts = []
    da = 2 * math.pi / n
    for i in range(n):
        a = i * da
        for frac, r in [(0.0, R - h), (0.16, R), (0.46, R), (0.62, R - h)]:
            t = a + frac * da
            pts.append((r * math.cos(t), r * math.sin(t)))
    return pts


def poly_pts(n, r, a0=90.0):
    return [(r * math.cos(math.radians(a0 + 360 * i / n)), r * math.sin(math.radians(a0 + 360 * i / n))) for i in range(n)]


# ---- Numbers ----


@art("generic")
def generic():
    # Any topic not drawn yet: a lit bulb (an idea), maths in general.
    sphere(1.0, loc=(0, 0, 2.0), pal="gold")
    cyl(0.5, 0.5, loc=(0, 0, 1.2), pal="gold", bev=0.05)
    for k, z in enumerate((0.95, 0.77, 0.59)):
        cyl(0.53, 0.17, loc=(0, 0, z), pal="violet" if k % 2 == 0 else "deep", bev=0.05)
    sphere(0.2, loc=(0, 0, 0.45), pal="deep")
    b = board((0, 0, 0))
    b.location = (0, 0, 2.0)
    for a in (20, 55, 90, 125, 160):
        t = math.radians(a)
        rod(b, (1.3 * math.cos(t), 1.3 * math.sin(t)), (1.72 * math.cos(t), 1.72 * math.sin(t)), r=0.07, pal="lav")
    ghost_arc(0.44, 0.03, 200, 340, at=(0.0, 0.0), color="#e7e2ff")
    ghost_dot(0.022, at=(-0.4, -0.3), color="#ffe7a3")


@art("placevalue")
def placevalue():
    # An abacus: a column a place (thousands, hundreds, tens, ones), the ones gold.
    g = group(16)
    base = box((3.2, 0.7, 0.34), pal="violet", bev=0.08)
    attach(base, g, (0, 0, 0.17))
    top = box((3.2, 0.5, 0.24), pal="violet", bev=0.07)
    attach(top, g, (0, 0, 2.55))
    for side in (-1, 1):
        post = box((0.24, 0.5, 2.3), pal="deep", bev=0.06)
        attach(post, g, (side * 1.48, 0, 1.4))
    counts = [2, 4, 1, 3]
    for i, n in enumerate(counts):
        x = -1.05 + i * 0.7
        t = tube([(x, 0, 0.3), (x, 0, 2.45)], 0.035, pal="lav")
        attach(t, g)
        for k in range(n):
            bead = sphere(0.24, pal="gold" if i == 3 else ("lav" if i % 2 else "violet"))
            bead.scale = (1, 1, 0.72)
            attach(bead, g, (x, 0, 0.55 + k * 0.36))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(-0.42, -0.3), color="#e4dfff")


@art("wholeops")
def wholeops():
    b = board((-10, 18, 0))
    for (x, y, z), pal, sym, sp in [((-0.62, 0.62, 0.0), "violet", "+", "white"), ((0.62, 0.62, 0.25), "lav", "−", "violet"),
                                    ((-0.62, -0.62, 0.25), "lav", "×", "violet"), ((0.62, -0.62, 0.55), "gold", "÷", "deep")]:
        tile(b, x, y, 1.08, 1.08, pal=pal, depth=0.3, z=z, r=0.22, s=sym, spal=sp, size=0.95, font=MATH)
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.02, at=(0.42, 0.33), color="#e4dfff")


@art("estimation")
def estimation():
    b = board((-8, 20, 0))
    tile(b, -1.0, 0.62, 1.7, 1.2, pal="lav", depth=0.3, s="3.8", spal="violet", size=0.78)
    t = text("≈", size=1.7, depth=0.36, pal="gold", font=MATH, bev=0.02)
    attach(t, b, (0.25, -0.12, 0.3))
    tile(b, 1.3, -0.72, 1.2, 1.2, pal="violet", depth=0.3, z=0.15, s="4", spal="white", size=0.82)
    ghost_arc(0.42, 0.03, 20, 160, at=(0.0, 0.0), color="#e7e2ff")
    ghost_dot(0.022, at=(-0.4, -0.3), color="#ffe7a3")


@art("calculator")
def calculator():
    b = board((-14, 22, 0))
    body = slab(rrect(2.0, 2.8, 0.28, x=-1.0, y=-1.4), 0.34, pal="violet", bev=0.06)
    attach(body, b, (0, 0, 0))
    scr = slab(rrect(1.6, 0.62, 0.1, x=-0.8, y=-0.31), 0.06, pal="deep", bev=0.01)
    attach(scr, b, (0, 0.88, 0.19))
    label(b, "128", 0.3, 0.86, 0.24, 0.42, pal="gold")
    for r in range(4):
        for c in range(4):
            last = (r, c) == (3, 3)
            tile(b, -0.6 + c * 0.4, 0.22 - r * 0.42, 0.32, 0.32, pal="gold" if last else ("lav" if c < 3 else "white"), depth=0.12, z=0.21, r=0.08)
    label(b, "=", 0.6, 0.22 - 3 * 0.42, 0.3, 0.3, pal="white", font=MATH)
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.02, at=(-0.42, -0.32), color="#e4dfff")


@art("directed")
def directed():
    b = board((-10, 16, 0))
    bar = slab(rrect(3.9, 0.24, 0.12, x=-1.95, y=-0.12), 0.16, pal="lav", bev=0.03)
    attach(bar, b, (0, -0.85, 0))
    for k in range(-3, 4):
        h = 0.56 if k == 0 else 0.34
        tk = slab(rrect(0.08, h, 0.03, x=-0.04, y=-h / 2), 0.08, pal="deep", bev=0.0)
        attach(tk, b, (k * 0.58, -0.85, 0.11))
    arrow(b, (-0.05, -0.1), (-1.6, -0.1), r=0.1, pal="violet", head=0.38, z=0.1)
    arrow(b, (0.05, 0.72), (1.6, 0.72), r=0.1, pal="gold", head=0.38, z=0.2)
    d1 = disc(0.46, 0.2, pal="violet", bev=0.05)
    attach(d1, b, (-2.2, -0.1, 0.1))
    label(b, "−", -2.2, -0.1, 0.22, 0.7, pal="white", font=MATH)
    d2 = disc(0.46, 0.2, pal="gold", bev=0.05)
    attach(d2, b, (2.2, 0.72, 0.2))
    label(b, "+", 2.2, 0.72, 0.32, 0.7, pal="white", font=MATH)
    ghost_arc(0.44, 0.03, 200, 330, at=(0.0, 0.03), color="#e7e2ff")


@art("fractions2")
def fractions2():
    # 2/3 of 3/4: a bar of 3 x 4 tiles, the 6 in both gold and lifted.
    b = board((-26, 18, 0))
    for r in range(3):
        for c in range(4):
            both = r < 2 and c < 3
            pal = "gold" if both else ("violet" if r < 2 else ("lav" if c < 3 else "white"))
            tile(b, -1.2 + c * 0.8, 0.8 - r * 0.8, 0.74, 0.74, pal=pal, depth=0.24, z=0.28 if both else 0.0, r=0.1)
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.022, at=(0.42, -0.32), color="#ffe7a3")


@art("decimals")
def decimals():
    b = board((-8, 20, 0))
    tile(b, -1.35, 0.0, 0.95, 1.3, pal="violet", depth=0.28, s="0", spal="white", size=0.9)
    pt = sphere(0.2, pal="gold")
    attach(pt, b, (-0.6, -0.5, 0.25))
    tile(b, 0.15, 0.0, 0.95, 1.3, pal="lav", depth=0.28, z=0.12, s="7", spal="violet", size=0.9)
    tile(b, 1.2, 0.0, 0.95, 1.3, pal="lav", depth=0.28, z=0.24, s="5", spal="violet", size=0.9)
    ghost_arc(0.44, 0.03, 200, 340, at=(0.0, 0.03), color="#fff0c4")
    ghost_dot(0.022, at=(0.42, 0.32), color="#e4dfff")


@art("percent")
def percent():
    sector(1.35, 2, 268, 0.4, loc=(0, 0, 0.2), pal="violet", inner=0.72, bev=0.05)
    g = sector(1.35, 272, 358, 0.4, pal="gold", inner=0.72, bev=0.05)
    mid = math.radians(315)
    g.location = (0.32 * math.cos(mid), 0.32 * math.sin(mid), 0.55)
    t = text("%", size=1.05, depth=0.3, pal="violet", bev=0.02)
    facing(t, (0, 0, 0))
    t.location = (0.0, 0.25, 1.55)
    ghost_arc(0.45, 0.03, 30, 160, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.02, at=(-0.42, 0.3), color="#ffe7a3")


@art("ratio")
def ratio():
    g = group(20)
    s = 0.8
    for k in range(2):
        attach(box((s, s, s), pal="violet", bev=0.08), g, (-1.0, 0, s / 2 + k * (s + 0.05)))
    for k in range(3):
        attach(box((s, s, s), pal="gold", bev=0.08), g, (1.0, 0, s / 2 + k * (s + 0.05)))
    for z in (0.55, 1.15):
        attach(sphere(0.16, pal="lav"), g, (0.0, 0, z))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(-0.42, -0.3), color="#e4dfff")


@art("proportion")
def proportion():
    b = board((-14, 20, 0))
    big = slab(gear_pts(1.25, 14, 0.24), 0.32, pal="violet", bev=0.04)
    attach(big, b, (-0.6, 0.15, 0), (0, 0, 6))
    hub = cyl(0.32, 0.42, pal="lav", bev=0.05)
    attach(hub, b, (-0.6, 0.15, 0.05))
    small = slab(gear_pts(0.72, 8, 0.24), 0.32, pal="gold", bev=0.04)
    attach(small, b, (1.25, -0.55, 0.02), (0, 0, 14))
    hub2 = cyl(0.2, 0.42, pal="white", bev=0.04)
    attach(hub2, b, (1.25, -0.55, 0.07))
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.02, at=(0.42, 0.32), color="#ffe7a3")


@art("factors")
def factors():
    # 12 as 3 rows of 4: one row gold.
    b = board((-18, 16, 0))
    card = slab(rrect(3.4, 2.6, 0.3, x=-1.7, y=-1.3), 0.14, pal="lav", bev=0.03)
    attach(card, b, (0, 0, -0.1))
    for r in range(3):
        for c in range(4):
            sp = sphere(0.27, pal="gold" if r == 0 else "violet")
            attach(sp, b, (-1.11 + c * 0.74, 0.74 - r * 0.74, 0.2))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(-0.42, -0.3), color="#e4dfff")


@art("lcm")
def lcm():
    # Hops of 4 and of 6 land together at 12.
    b = board((-10, 18, 0))
    for k in range(3):
        tile(b, -1.5 + k * 1.02 + 0.5, 0.5, 0.96, 0.66, pal="violet", depth=0.26, r=0.14)
    for k in range(2):
        tile(b, -1.5 + k * 1.53 + 0.75, -0.35, 1.47, 0.66, pal="lav", depth=0.26, z=0.08, r=0.14)
    flag = slab(rrect(0.18, 2.2, 0.08, x=-0.09, y=-1.1), 0.22, pal="gold", bev=0.04)
    attach(flag, b, (1.62, 0.15, 0.24))
    d = disc(0.26, 0.16, pal="gold", bev=0.04)
    attach(d, b, (1.62, 1.35, 0.24))
    ghost_arc(0.44, 0.03, 200, 340, at=(0.0, 0.03), color="#e7e2ff")


@art("patterns")
def patterns():
    # Triangle numbers 1, 3, 6: the new row of each gold.
    b = board((-10, 18, 0))
    R, g = 0.2, 0.46

    def tri(x0, rows):
        for r in range(rows):
            for k in range(r + 1):
                sp = sphere(R, pal="gold" if r == rows - 1 else "violet")
                attach(sp, b, (x0 + (k - r / 2) * g, 0.8 - r * g * 0.88, 0.2))

    tri(-1.7, 1)
    tri(-0.8, 2)
    tri(0.55, 3)
    ghost_arc(0.45, 0.03, 200, 340, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(0.42, 0.32), color="#e4dfff")


@art("binary")
def binary():
    b = board((-10, 20, 0))
    for k, d in enumerate("1011"):
        on = d == "1"
        tile(b, -1.5 + k * 1.0, 0.0, 0.88, 1.2, pal="gold" if on else "lav", depth=0.3, z=0.12 * k, s=d, spal="white" if on else "violet", size=0.85)
    ghost_arc(0.44, 0.03, 30, 150, at=(0.0, 0.03), color="#e7e2ff")
    ghost_dot(0.02, at=(-0.42, -0.3), color="#ffe7a3")


@art("realnumbers")
def realnumbers():
    b = board((-12, 16, 0))
    rings = [(1.75, 0.0, "lav", "ℝ", "violet"), (1.3, -0.38, "violet", "ℚ", "white"), (0.86, -0.72, "lav", "ℤ", "violet"), (0.46, -0.98, "gold", "ℕ", "white")]
    for k, (r, cy, pal, sym, sp) in enumerate(rings):
        d = slab([(x * 1.25, y) for x, y in circle_pts(r, 96)], 0.16, pal=pal, bev=0.03)
        attach(d, b, (0, cy, k * 0.14))
        ly = cy + r - 0.36 if k < 3 else cy
        label(b, sym, 0, ly, k * 0.14 + 0.1, 0.46 if k < 3 else 0.52, pal=sp, font=MATH)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")


@art("sqroot")
def sqroot():
    b = board((-10, 18, 0))
    t = text("√", size=2.4, depth=0.3, pal="violet", font=MATH, bev=0.02)
    attach(t, b, (-1.55, 0.15, 0.1))
    bar = slab(rrect(2.25, 0.16, 0.06, x=0, y=-0.08), 0.24, pal="violet", bev=0.04)
    attach(bar, b, (-0.92, 1.28, 0.1))
    for r in range(3):
        for c in range(3):
            tile(b, -0.45 + c * 0.66, 0.6 - r * 0.66, 0.6, 0.6, pal="gold" if r == 2 else "lav", depth=0.2, z=0.05, r=0.08)
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.022, at=(0.42, 0.32), color="#ffe7a3")


@art("indices")
def indices():
    b = board((-10, 20, 0))
    t = text("2", size=2.6, depth=0.5, pal="violet", bev=0.03)
    attach(t, b, (-0.35, -0.2, 0))
    e = text("5", size=1.25, depth=0.35, pal="gold", bev=0.02)
    attach(e, b, (0.75, 0.95, 0.3))
    ghost_arc(0.43, 0.03, 30, 160, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(-0.4, -0.3), color="#e4dfff")


@art("scinot")
def scinot():
    # Very big and very small: a ringed planet and a tiny moon.
    sphere(1.0, loc=(0, 0, 1.2), pal="violet")
    r = ring(1.75, 1.25, 0.05, loc=(0, 0, 1.2), rot=(24, -16, 0), pal="gold", bev=0.0, n=128)
    sphere(0.22, loc=gpos(-1.9, 0.0, 2.55), pal="lav")
    for x, z, rr in [(1.9, 2.6, 0.08), (2.3, 1.9, 0.05), (-2.1, 0.6, 0.06)]:
        sphere(rr, loc=gpos(x, 0.0, z), pal="gold")
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.0), color="#e7e2ff")


@art("logs")
def logs():
    # A slide rule: two scales, the slide between them, the gold cursor.
    b = board((-14, 18, 0))
    L = 3.6
    for y, pal, dx, z in [(0.62, "lav", 0.0, 0.0), (0.0, "violet", 0.55, 0.06), (-0.62, "lav", 0.0, 0.0)]:
        bar = slab(rrect(L + 0.3, 0.56, 0.1, x=-(L + 0.3) / 2, y=-0.28), 0.2, pal=pal, bev=0.04)
        attach(bar, b, (dx, y, z))
        for k in range(1, 11):
            x = -L / 2 + L * math.log10(k) + dx
            h = 0.26 if k in (1, 10) else 0.17
            yy = y - 0.28 + h / 2 if y >= 0 else y + 0.28 - h / 2
            tk = slab(rrect(0.045, h, 0.02, x=-0.0225, y=-h / 2), 0.04, pal="deep" if pal == "lav" else "white", bev=0.0)
            attach(tk, b, (x, yy, z + 0.11))
    cur = slab(rrect(0.12, 2.3, 0.05, x=-0.06, y=-1.15), 0.12, pal="gold", bev=0.03)
    attach(cur, b, (0.55, 0.0, 0.3))
    for y in (1.12, -1.12):
        cap = slab(rrect(0.5, 0.16, 0.06, x=-0.25, y=-0.08), 0.16, pal="gold", bev=0.04)
        attach(cap, b, (0.55, y, 0.3))
    ghost_arc(0.44, 0.03, 30, 150, at=(0.0, 0.03), color="#fff0c4")


@art("ap")
def ap():
    g = group(20)
    for k in range(5):
        h = 0.45 * (k + 1)
        attach(box((0.62, 0.9, h), pal="gold" if k == 4 else "violet", bev=0.06), g, (-1.3 + k * 0.65, 0, h / 2))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.022, at=(-0.42, -0.3), color="#ffe7a3")


@art("gp")
def gp():
    g = group(10)
    x = -1.6
    rs = [0.22, 0.33, 0.5, 0.75]
    for k, r in enumerate(rs):
        x += r
        attach(sphere(r, pal="gold" if k == 3 else ("lav" if k % 2 == 0 else "violet")), g, (x, 0, r))
        x += r + 0.12
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(0.42, 0.32), color="#e4dfff")


@art("apgp")
def apgp():
    g = group(18)
    for k in range(3):
        h = 0.45 * (k + 1)
        attach(box((0.55, 0.8, h), pal="violet", bev=0.06), g, (-1.6 + k * 0.58, 0, h / 2))
    x = 0.35
    for k, r in enumerate([0.22, 0.36, 0.58]):
        x += r
        attach(sphere(r, pal="gold" if k == 2 else "lav"), g, (x, 0, r))
        x += r + 0.1
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


# ---- Algebra and graphs ----


def card(b, w, h, pal="white", z=-0.1, depth=0.14, r=0.28):
    c = slab(rrect(w, h, r, x=-w / 2, y=-h / 2), depth, pal=pal, bev=0.03)
    attach(c, b, (0, 0, z))
    return c


def grid_lines(b, w, h, step=0.5, z=0.0, pal="lav"):
    nx = int(w / 2 / step)
    ny = int(h / 2 / step)
    for i in range(-nx, nx + 1):
        rod(b, (i * step, -h / 2 + 0.18), (i * step, h / 2 - 0.18), r=0.012, pal=pal, z=z)
    for j in range(-ny, ny + 1):
        rod(b, (-w / 2 + 0.18, j * step), (w / 2 - 0.18, j * step), r=0.012, pal=pal, z=z)


def curve(b, f, x0, x1, n=60, r=0.07, pal="violet", z=0.12):
    pts = [(x0 + (x1 - x0) * i / n, f(x0 + (x1 - x0) * i / n), z) for i in range(n + 1)]
    t = tube(pts, r, pal=pal)
    attach(t, b)
    return t


@art("algsymbols")
def algsymbols():
    g = group(22)
    s = 1.0
    for x, z, pal, ch, sp in [(-0.58, s / 2, "violet", "\U0001d44e", "white"), (0.58, s / 2, "lav", "\U0001d44f", "violet"), (0.0, s * 1.5 + 0.04, "gold", "\U0001d465", "white")]:
        c = box((s, s, s), pal=pal, bev=0.12, segs=5)
        attach(c, g, (x, 0, z))
        t = text(ch, size=0.72, depth=0.05, pal=sp, font=MATH, bev=0.012)
        attach(t, c, (0, -s / 2 - 0.02, -0.05), (90, 0, 0))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(-0.42, -0.3), color="#e4dfff")


@art("substitution")
def substitution():
    b = board((-10, 18, 0))
    tile(b, 0.0, 0.85, 3.0, 0.95, pal="violet", depth=0.26, s="2\U0001d465 + 1", spal="white", size=0.62, font=MATH)
    tile(b, -1.0, -0.6, 0.95, 0.95, pal="lav", depth=0.26, s="\U0001d465", spal="violet", size=0.7, font=MATH)
    arrow(b, (-0.38, -0.6), (0.42, -0.6), r=0.06, pal="deep", head=0.26, z=0.1)
    tile(b, 1.05, -0.6, 0.95, 0.95, pal="gold", depth=0.3, z=0.25, s="3", spal="white", size=0.72)
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.022, at=(0.42, 0.32), color="#ffe7a3")


@art("equations")
def equations():
    # A balance: x and 1 on the left, 3 on the right.
    g = group(10)
    attach(box((1.5, 0.9, 0.22), pal="violet", bev=0.07), g, (0, 0, 0.11))
    attach(cyl(0.12, 2.1, pal="deep", bev=0.03), g, (0, 0, 1.2))
    attach(box((3.7, 0.18, 0.16), pal="violet", bev=0.05), g, (0, 0, 2.28))
    attach(sphere(0.2, pal="gold"), g, (0, 0, 2.3))
    for x in (-1.6, 1.6):
        for dx in (-0.5, 0.5):
            t = tube([(x, 0, 2.25), (x + dx, 0, 1.18)], 0.02, pal="deep")
            attach(t, g)
        attach(disc(0.66, 0.1, pal="lav", bev=0.03), g, (x, 0, 1.15))
    xb = box((0.55, 0.55, 0.55), pal="violet", bev=0.07)
    attach(xb, g, (-1.78, 0, 1.47))
    t = text("\U0001d465", size=0.5, depth=0.04, pal="white", font=MATH, bev=0.01)
    attach(t, xb, (0, -0.29, -0.03), (90, 0, 0))
    attach(box((0.3, 0.3, 0.3), pal="gold", bev=0.05), g, (-1.25, 0, 1.35))
    for x, z in [(1.38, 1.35), (1.76, 1.35), (1.57, 1.67)]:
        attach(box((0.3, 0.3, 0.3), pal="gold", bev=0.05), g, (x, 0, z))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("simultaneous")
def simultaneous():
    b = board((-14, 18, 0))
    card(b, 3.6, 2.8)
    grid_lines(b, 3.6, 2.8)
    curve(b, lambda x: 0.7 * x + 0.1, -1.5, 1.5, n=2, pal="violet")
    curve(b, lambda x: -0.55 * x + 0.35, -1.5, 1.5, n=2, pal="deep", z=0.1)
    x0 = (0.35 - 0.1) / (0.7 + 0.55)
    p = sphere(0.2, pal="gold")
    attach(p, b, (x0, 0.7 * x0 + 0.1, 0.2))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")


@art("quadratic")
def quadratic():
    b = board((-12, 18, 0))
    card(b, 3.6, 2.9)
    arrow(b, (-1.6, -0.3), (1.65, -0.3), r=0.03, pal="deep", head=0.16, z=0.05)
    arrow(b, (0, -1.3), (0, 1.3), r=0.03, pal="deep", head=0.16, z=0.05)
    curve(b, lambda x: 0.55 * x * x - 1.05, -1.45, 1.45, pal="violet")
    r0 = math.sqrt(0.75 / 0.55)
    for x in (-r0, r0):
        p = sphere(0.17, pal="gold")
        attach(p, b, (x, -0.3, 0.2))
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.022, at=(-0.43, -0.32), color="#ffe7a3")


@art("graphs")
def graphs():
    b = board((-12, 20, 0))
    card(b, 3.6, 2.9)
    grid_lines(b, 3.6, 2.9)
    arrow(b, (-1.6, 0), (1.65, 0), r=0.03, pal="deep", head=0.16, z=0.05)
    arrow(b, (0, -1.3), (0, 1.3), r=0.03, pal="deep", head=0.16, z=0.05)
    curve(b, lambda x: 0.32 * x ** 3 - 0.85 * x, -1.5, 1.5, pal="violet")
    x = 1.25
    p = sphere(0.18, pal="gold")
    attach(p, b, (x, 0.32 * x ** 3 - 0.85 * x, 0.2))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")


@art("line")
def line():
    b = board((-12, 18, 0))
    card(b, 3.4, 2.9)
    arrow(b, (-1.4, -1.15), (1.5, -1.15), r=0.03, pal="deep", head=0.16, z=0.05)
    arrow(b, (-1.3, -1.25), (-1.3, 1.3), r=0.03, pal="deep", head=0.16, z=0.05)
    f = lambda x: 0.75 * x - 0.2  # noqa: E731
    curve(b, f, -1.2, 1.35, n=2, pal="violet")
    a, c = -0.45, 0.75
    rod(b, (a, f(a)), (c, f(a)), r=0.05, pal="gold", z=0.1)
    rod(b, (c, f(a)), (c, f(c)), r=0.05, pal="gold", z=0.1)
    for x in (a, c):
        p = sphere(0.15, pal="gold")
        attach(p, b, (x, f(x), 0.2))
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("dtgraph")
def dtgraph():
    b = board((-12, 18, 0))
    card(b, 3.4, 2.9)
    arrow(b, (-1.4, -1.15), (1.5, -1.15), r=0.03, pal="deep", head=0.16, z=0.05)
    arrow(b, (-1.3, -1.25), (-1.3, 1.3), r=0.03, pal="deep", head=0.16, z=0.05)
    pts = [(-1.3, -1.15), (-0.45, 0.05), (0.35, 0.05), (1.3, 1.05)]
    t = tube([(x, y, 0.12) for x, y in pts], 0.07, pal="violet")
    attach(t, b)
    for x, y in pts[1:]:
        p = sphere(0.13, pal="lav")
        attach(p, b, (x, y, 0.2))
    w = disc(0.42, 0.2, pal="gold", bev=0.05)
    attach(w, b, (-0.55, 0.85, 0.3))
    face = disc(0.31, 0.06, pal="white", bev=0.01)
    attach(face, b, (-0.55, 0.85, 0.42))
    rod(b, (-0.55, 0.85), (-0.55, 1.08), r=0.03, pal="deep", z=0.47)
    rod(b, (-0.55, 0.85), (-0.38, 0.85), r=0.03, pal="deep", z=0.47)
    knob = slab(rrect(0.16, 0.14, 0.04, x=-0.08, y=0), 0.14, pal="gold", bev=0.03)
    attach(knob, b, (-0.55, 1.26, 0.3))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")


@art("cartesian")
def cartesian():
    b = board((-16, 18, 0))
    for (p0, p1) in [((-1.8, 0), (1.85, 0)), ((0, -1.4), (0, 1.5))]:
        arrow(b, p0, p1, r=0.08, pal="violet", head=0.32, z=0.0)
    for k in (-3, -2, -1, 1, 2, 3):
        rod(b, (k * 0.5, -0.1), (k * 0.5, 0.1), r=0.03, pal="deep", z=0.05)
        rod(b, (-0.1, k * 0.4), (0.1, k * 0.4), r=0.03, pal="deep", z=0.05)
    px, py = 1.0, 0.8
    for i in range(1, 6):
        attach(sphere(0.035, pal="lav"), b, (px * i / 6, py, 0.05))
        attach(sphere(0.035, pal="lav"), b, (px, py * i / 6, 0.05))
    pin = cone(0.2, 0.5, pal="gold", n=48)
    attach(pin, b, (px, py + 0.5, 0.25), (0, 90, -90))
    attach(sphere(0.3, pal="gold"), b, (px, py + 0.68, 0.25))
    attach(sphere(0.11, pal="white"), b, (px, py + 0.7, 0.53))
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")


@art("numberline")
def numberline():
    b = board((-10, 18, 0))
    bar = slab(rrect(4.6, 0.2, 0.1, x=-2.3, y=-0.1), 0.14, pal="lav", bev=0.03)
    attach(bar, b, (0, -0.5, 0))
    for k in range(-2, 3):
        tk = slab(rrect(0.07, 0.4, 0.03, x=-0.035, y=-0.2), 0.08, pal="deep", bev=0.0)
        attach(tk, b, (k * 1.0, -0.5, 0.1))
        label(b, str(k + 2), k * 1.0, -1.0, 0.05, 0.36, pal="deep")
    for c in (-1.5, -0.5, 0.5):
        arc = sector(0.5, 8, 172, 0.1, pal="violet", inner=0.42, bev=0.0)
        attach(arc, b, (c, -0.35, 0.12))
    attach(sphere(0.24, pal="gold"), b, (1.0, -0.12, 0.25))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.03), color="#fff0c4")


@art("inequalities")
def inequalities():
    b = board((-10, 18, 0))
    bar = slab(rrect(4.4, 0.2, 0.1, x=-2.2, y=-0.1), 0.14, pal="lav", bev=0.03)
    attach(bar, b, (0, -0.55, 0))
    for k in range(-2, 3):
        tk = slab(rrect(0.07, 0.36, 0.03, x=-0.035, y=-0.18), 0.08, pal="deep", bev=0.0)
        attach(tk, b, (k * 0.95, -0.55, 0.1))
    rg = ring(0.22, 0.12, 0.14, pal="violet", bev=0.02)
    attach(rg, b, (-0.95, -0.15, 0.2))
    arrow(b, (-0.7, -0.15), (2.2, -0.15), r=0.085, pal="gold", head=0.34, z=0.2)
    tile(b, -1.5, 0.85, 1.0, 1.0, pal="violet", depth=0.28, z=0.1, s=">", spal="white", size=0.8, font=MATH)
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")


@art("formulae")
def formulae():
    b = board((-10, 18, 0))
    tile(b, -1.6, 0.0, 1.05, 1.15, pal="violet", depth=0.3, s="\U0001d434", spal="white", size=0.8, font=MATH)
    t = text("=", size=1.1, depth=0.3, pal="gold", font=MATH, bev=0.02)
    attach(t, b, (-0.6, -0.05, 0.2))
    tile(b, 0.75, 0.0, 1.9, 1.15, pal="lav", depth=0.3, z=0.15, s="\U0001d459 × \U0001d44f", spal="violet", size=0.7, font=MATH)
    ghost_arc(0.42, 0.03, 30, 150, at=(0.0, 0.03), color="#fff0c4")
    ghost_dot(0.022, at=(-0.4, -0.3), color="#e4dfff")


@art("algfactors")
def algfactors():
    b = board((-10, 18, 0))
    tile(b, 0.0, 0.85, 1.6, 0.85, pal="gold", depth=0.3, z=0.2, s="6\U0001d465\U0001d466", spal="white", size=0.58, font=MATH)
    rod(b, (-0.3, 0.45), (-1.0, -0.35), r=0.05, pal="deep", z=0.05)
    rod(b, (0.3, 0.45), (1.0, -0.35), r=0.05, pal="deep", z=0.05)
    tile(b, -1.1, -0.7, 1.3, 0.85, pal="violet", depth=0.3, s="2\U0001d465", spal="white", size=0.58, font=MATH)
    tile(b, 1.1, -0.7, 1.3, 0.85, pal="lav", depth=0.3, z=0.1, s="3\U0001d466", spal="violet", size=0.58, font=MATH)
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")


@art("quadfactors")
def quadfactors():
    # The X: the product above, the sum below, the two factors at the sides.
    b = board((-12, 18, 0))
    rod(b, (-1.05, -1.05), (1.05, 1.05), r=0.07, pal="deep", z=0.0)
    rod(b, (-1.05, 1.05), (1.05, -1.05), r=0.07, pal="deep", z=0.0)
    tile(b, 0.0, 1.1, 0.9, 0.8, pal="violet", depth=0.26, z=0.1, s="6", spal="white", size=0.6)
    tile(b, 0.0, -1.1, 0.9, 0.8, pal="lav", depth=0.26, z=0.1, s="5", spal="violet", size=0.6)
    tile(b, -1.25, 0.0, 0.9, 0.8, pal="gold", depth=0.3, z=0.2, s="2", spal="white", size=0.6)
    tile(b, 1.25, 0.0, 0.9, 0.8, pal="gold", depth=0.3, z=0.3, s="3", spal="white", size=0.6)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#fff0c4")


@art("binomial")
def binomial():
    # (a + b)²: a², ab, ab and b², b² gold and lifted.
    b = board((-24, 20, 0))
    A, B, gap = 1.6, 0.9, 0.08
    x0, y0 = -(A + B + gap) / 2, (A + B + gap) / 2
    tile(b, x0 + A / 2, y0 - A / 2, A, A, pal="violet", depth=0.26, r=0.12)
    tile(b, x0 + A + gap + B / 2, y0 - A / 2, B, A, pal="lav", depth=0.26, r=0.1)
    tile(b, x0 + A / 2, y0 - A - gap - B / 2, A, B, pal="lav", depth=0.26, r=0.1)
    tile(b, x0 + A + gap + B / 2, y0 - A - gap - B / 2, B, B, pal="gold", depth=0.26, z=0.3, r=0.1)
    label(b, "\U0001d44e", x0 + A / 2, y0 + 0.3, 0.05, 0.46, pal="violet", font=MATH)
    label(b, "\U0001d44f", x0 + A + gap + B / 2, y0 + 0.3, 0.05, 0.46, pal="violet", font=MATH)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#e7e2ff")


@art("algfractions")
def algfractions():
    b = board((-10, 18, 0))
    tile(b, 0.0, 0.62, 2.0, 0.9, pal="lav", depth=0.28, s="\U0001d465 + 1", spal="violet", size=0.62, font=MATH)
    bar = slab(rrect(2.5, 0.2, 0.1, x=-1.25, y=-0.1), 0.24, pal="gold", bev=0.05)
    attach(bar, b, (0.0, -0.05, 0.25))
    tile(b, 0.0, -0.72, 2.0, 0.9, pal="violet", depth=0.28, z=0.1, s="\U0001d465 − 2", spal="white", size=0.62, font=MATH)
    ghost_arc(0.44, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(0.42, -0.3), color="#e4dfff")


@art("lcmalg")
def lcmalg():
    # x·x·y and x·y·y: their LCM takes each the most times it comes, x·x·y·y (gold).
    b = board((-12, 18, 0))
    cols = [(-1.4, "violet", "white", ["\U0001d465", "\U0001d465", "\U0001d466"], 0.0), (-0.35, "lav", "violet", ["\U0001d465", "\U0001d466", "\U0001d466"], 0.1),
            (1.15, "gold", "white", ["\U0001d465", "\U0001d465", "\U0001d466", "\U0001d466"], 0.3)]
    for x, pal, sp, letters, z in cols:
        for k, ch in enumerate(letters):
            tile(b, x, -1.05 + k * 0.7, 0.78, 0.62, pal=pal, depth=0.24, z=z, r=0.1, s=ch, spal=sp, size=0.46, font=MATH)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")


@art("matrices")
def matrices():
    b = board((-12, 18, 0))
    for side in (-1, 1):
        x = side * 1.35
        attach(slab(rrect(0.16, 2.5, 0.07, x=-0.08, y=-1.25), 0.24, pal="deep", bev=0.04), b, (x, 0, 0))
        for y in (1.17, -1.17):
            attach(slab(rrect(0.42, 0.16, 0.07, x=-0.21, y=-0.08), 0.24, pal="deep", bev=0.04), b, (x - side * 0.15, y, 0))
    for (r, c), (pal, s, sp) in {(0, 0): ("violet", "1", "white"), (0, 1): ("lav", "2", "violet"), (1, 0): ("lav", "3", "violet"), (1, 1): ("gold", "4", "white")}.items():
        tile(b, -0.55 + c * 1.1, 0.55 - r * 1.1, 0.95, 0.95, pal=pal, depth=0.26, z=0.2 if pal == "gold" else 0.05, s=s, spal=sp, size=0.62)
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")


@art("axioms")
def axioms():
    # Things equal to the same thing are equal: three equal bars.
    b = board((-10, 18, 0))
    for k, (pal, z) in enumerate([("violet", 0.0), ("lav", 0.12), ("gold", 0.3)]):
        tile(b, 0.0, 0.95 - k * 0.95, 3.0, 0.5, pal=pal, depth=0.26, z=z, r=0.14)
        for dx in (-0.08, 0.08):
            tk = slab(rrect(0.06, 0.3, 0.03, x=-0.03, y=-0.15), 0.06, pal="white" if pal != "lav" else "deep", bev=0.0)
            attach(tk, b, (dx, 0.95 - k * 0.95, z + 0.16), (0, 0, -18))
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.022, at=(0.42, 0.32), color="#ffe7a3")


@art("revision")
def revision():
    # Earlier grades again: a stack of books, a gold bookmark.
    g = group(20)
    for k, (pal, dx, rz) in enumerate([("violet", 0.0, 0), ("lav", 0.12, -6), ("deep", -0.08, 5)]):
        cover = box((2.4, 1.7, 0.36), pal=pal, bev=0.05)
        attach(cover, g, (dx, 0, 0.2 + k * 0.4), (0, 0, rz))
        pages = box((2.25, 1.6, 0.26), pal="white", bev=0.02)
        attach(pages, g, (dx + 0.08, -0.02, 0.2 + k * 0.4), (0, 0, rz))
    mark = slab([(0, 0), (0.34, 0), (0.34, -0.7), (0.17, -0.55), (0, -0.7)], 0.03, pal="gold", bev=0.0)
    attach(mark, g, (0.3, -0.87, 1.0), (90, 0, 0))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#fff0c4")


# ---- Geometry ----


def shape(b, pts, pal="violet", depth=0.2, z=0.0, bev=0.03):
    s = slab(pts, depth, pal=pal, bev=bev)
    attach(s, b, (0, 0, z))
    return s


def edges(b, pts, r=0.05, pal="deep", z=0.0, closed=True):
    ps = list(pts) + ([pts[0]] if closed else [])
    t = tube([(x, y, z) for x, y in ps], r, pal=pal)
    attach(t, b)
    return t


def angle_at(b, at, a0, a1, r=0.42, pal="gold", z=0.12, depth=0.06):
    if a1 < a0:
        a1 += 360
    s = sector(r, a0, a1, depth, pal=pal, bev=0.0)
    attach(s, b, (at[0], at[1], z))
    return s


def deg(p, q):
    return math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))


def ticks(b, p, q, n=1, pal="white", z=0.14, L=0.24):
    """Equal-side marks across the middle of a side."""
    mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
    a = deg(p, q)
    for k in range(n):
        off = (k - (n - 1) / 2) * 0.1
        cx, cy = mx + off * math.cos(math.radians(a)), my + off * math.sin(math.radians(a))
        t = slab(rrect(0.05, L, 0.02, x=-0.025, y=-L / 2), 0.04, pal=pal, bev=0.0)
        attach(t, b, (cx, cy, z), (0, 0, a))


def dot(b, p, r=0.13, pal="gold", z=0.15):
    s = sphere(r, pal=pal)
    attach(s, b, (p[0], p[1], z))
    return s


@art("circle")
def circle():
    b = board((-26, 16, 0))
    d = disc(1.45, 0.3, pal="violet", bev=0.06)
    attach(d, b, (0, 0, 0))
    rod(b, (-1.3, 0), (1.3, 0), r=0.05, pal="lav", z=0.2)
    rod(b, (0, 0), (1.3 * math.cos(math.radians(50)), 1.3 * math.sin(math.radians(50))), r=0.07, pal="gold", z=0.24)
    dot(b, (0, 0), r=0.15, z=0.26)
    dot(b, (1.3 * math.cos(math.radians(50)), 1.3 * math.sin(math.radians(50))), r=0.13, z=0.26)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")
    ghost_dot(0.022, at=(0.42, 0.32), color="#e4dfff")


@art("circumference")
def circumference():
    # A wheel rolls once: the gold strip is how far it went.
    b = board((-10, 18, 0))
    w = disc(0.95, 0.34, pal="violet", bev=0.06)
    attach(w, b, (-1.0, 0.3, 0.1))
    attach(disc(0.32, 0.44, pal="lav", bev=0.05), b, (-1.0, 0.3, 0.12))
    arc = sector(1.2, 30, 150, 0.08, pal="gold", inner=1.1, bev=0.0)
    attach(arc, b, (-1.0, 0.3, 0.05))
    attach(cone(0.1, 0.24, pal="gold", n=40), b, (-1.0 + 1.15 * math.cos(math.radians(30)), 0.3 + 1.15 * math.sin(math.radians(30)), 0.05), (0, 90, -60))
    strip = slab(rrect(3.6, 0.2, 0.08, x=-1.8, y=-0.1), 0.2, pal="lav", bev=0.03)
    attach(strip, b, (0.0, -0.75, 0))
    gs = slab(rrect(2.95, 0.22, 0.08, x=0, y=-0.11), 0.24, pal="gold", bev=0.04)
    attach(gs, b, (-1.0, -0.75, 0.08))
    dot(b, (-1.0, -0.62), r=0.1, pal="violet", z=0.2)
    dot(b, (1.95, -0.62), r=0.1, pal="violet", z=0.2)
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("chords")
def chords():
    b = board((-14, 18, 0))
    attach(ring(1.45, 1.25, 0.2, pal="lav", bev=0.02), b, (0, 0, 0))
    attach(disc(1.25, 0.06, pal="white", bev=0.0), b, (0, 0, -0.06))
    P = lambda a: (1.35 * math.cos(math.radians(a)), 1.35 * math.sin(math.radians(a)))  # noqa: E731
    for a0, a1, pal in [(150, 20, "violet"), (200, 300, "gold")]:
        rod(b, P(a0), P(a1), r=0.06, pal=pal, z=0.12)
        dot(b, P(a0), r=0.11, pal=pal, z=0.14)
        dot(b, P(a1), r=0.11, pal=pal, z=0.14)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("tangents")
def tangents():
    b = board((-14, 18, 0))
    attach(disc(1.2, 0.3, pal="violet", bev=0.06), b, (-0.3, -0.25, 0))
    a = math.radians(45)
    T = (-0.3 + 1.2 * math.cos(a), -0.25 + 1.2 * math.sin(a))
    d = (-math.sin(a), math.cos(a))
    rod(b, (T[0] - 1.7 * d[0], T[1] - 1.7 * d[1]), (T[0] + 1.5 * d[0], T[1] + 1.5 * d[1]), r=0.07, pal="gold", z=0.22)
    rod(b, (-0.3, -0.25), T, r=0.045, pal="lav", z=0.2)
    dot(b, (-0.3, -0.25), r=0.1, pal="lav", z=0.22)
    dot(b, T, r=0.15, pal="gold", z=0.26)
    s = 0.22
    c1 = (T[0] - s * math.cos(a), T[1] - s * math.sin(a))
    rod(b, c1, (c1[0] + s * d[0], c1[1] + s * d[1]), r=0.03, pal="white", z=0.24)
    rod(b, (c1[0] + s * d[0], c1[1] + s * d[1]), (T[0] + s * d[0], T[1] + s * d[1]), r=0.03, pal="white", z=0.24)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


def circle_frame(b, R=1.4):
    attach(ring(R + 0.1, R - 0.1, 0.2, pal="lav", bev=0.02), b, (0, 0, 0))
    attach(disc(R - 0.1, 0.06, pal="white", bev=0.0), b, (0, 0, -0.06))
    return lambda a: (R * math.cos(math.radians(a)), R * math.sin(math.radians(a)))


@art("circleangles")
def circleangles():
    # The angle at the centre is twice the angle at the circle.
    b = board((-14, 18, 0))
    P = circle_frame(b)
    A, B, C = P(215), P(325), P(95)
    for p in (A, B):
        rod(b, (0, 0), p, r=0.05, pal="deep", z=0.12)
        rod(b, C, p, r=0.06, pal="violet", z=0.14)
    angle_at(b, (0, 0), deg((0, 0), A), deg((0, 0), B), r=0.42, pal="gold", z=0.1)
    angle_at(b, C, deg(C, A), deg(C, B), r=0.42, pal="lav", z=0.1)
    for p in (A, B, C):
        dot(b, p, r=0.12, pal="violet", z=0.16)
    dot(b, (0, 0), r=0.11, pal="gold", z=0.16)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("circletheorems")
def circletheorems():
    # The angle in a semicircle is a right angle.
    b = board((-14, 18, 0))
    P = circle_frame(b)
    A, B, C = P(180), P(0), P(118)
    rod(b, A, B, r=0.06, pal="deep", z=0.12)
    rod(b, C, A, r=0.06, pal="violet", z=0.14)
    rod(b, C, B, r=0.06, pal="violet", z=0.14)
    ua = deg(C, A)
    ub = deg(C, B)
    s = 0.3
    p1 = (C[0] + s * math.cos(math.radians(ua)), C[1] + s * math.sin(math.radians(ua)))
    p2 = (C[0] + s * math.cos(math.radians(ub)), C[1] + s * math.sin(math.radians(ub)))
    p3 = (p1[0] + p2[0] - C[0], p1[1] + p2[1] - C[1])
    shape(b, [C, p2, p3, p1], pal="gold", depth=0.06, z=0.12, bev=0.0)
    for p in (A, B, C):
        dot(b, p, r=0.12, pal="violet", z=0.16)
    dot(b, (0, 0), r=0.1, pal="deep", z=0.16)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("cyclicquad")
def cyclicquad():
    # Opposite angles of a cyclic quadrilateral add up to 180°.
    b = board((-14, 18, 0))
    P = circle_frame(b)
    q = [P(200), P(290), P(10), P(120)]
    shape(b, q, pal="violet", depth=0.12, z=0.06, bev=0.02)
    angle_at(b, q[0], deg(q[0], q[1]), deg(q[0], q[3]), r=0.4, pal="gold", z=0.14)
    angle_at(b, q[2], deg(q[2], q[3]), deg(q[2], q[1]), r=0.4, pal="gold", z=0.14)
    for p in q:
        dot(b, p, r=0.12, pal="lav", z=0.17)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("elevation")
def elevation():
    b = board((-10, 22, 0))
    attach(slab(rrect(4.2, 0.2, 0.08, x=-2.1, y=-0.1), 0.5, pal="lav", bev=0.03), b, (0, -1.05, 0))
    attach(slab(rrect(0.9, 2.3, 0.1, x=-0.45, y=0), 0.6, pal="violet", bev=0.05), b, (1.3, -0.95, 0))
    for k in range(3):
        attach(slab(rrect(0.24, 0.3, 0.04, x=-0.12, y=0), 0.06, pal="lav", bev=0.0), b, (1.3, -0.55 + k * 0.6, 0.32))
    attach(cone(0.12, 0.5, pal="gold", n=40), b, (1.3, 1.35, 0.0), (-90, 0, 0))
    O = (-1.5, -0.95)
    top = (1.3, 1.35)
    rod(b, O, top, r=0.05, pal="gold", z=0.1)
    angle_at(b, O, 0, deg(O, top), r=0.8, pal="gold", z=0.05)
    dot(b, O, r=0.2, pal="deep", z=0.12)
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("polygons")
def polygons():
    # A hexagon cut into 4 triangles from one corner: 4 × 180° inside.
    b = board((-16, 18, 0))
    h = poly_pts(6, 1.45, 90)
    shape(b, h, pal="violet", depth=0.24)
    for k in (2, 3, 4):
        rod(b, h[0], h[k], r=0.04, pal="lav", z=0.14)
    shape(b, [h[0], h[1], h[2]], pal="gold", depth=0.1, z=0.2, bev=0.02)
    dot(b, h[0], r=0.12, pal="gold", z=0.2)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("triangleangles")
def triangleangles():
    # A triangle's three angles, torn off, make a straight line (180°).
    b = board((-12, 18, 0))
    T = [(-1.25, 0.15), (1.25, 0.15), (-0.35, 1.75)]
    shape(b, T, pal="violet", depth=0.22)
    cols = ["gold", "lav", "white"]
    spans = []
    for k, p in enumerate(T):
        a = deg(p, T[(k + 1) % 3])
        c = deg(p, T[(k + 2) % 3])
        lo, hi = (a, c) if (c - a) % 360 < 180 else (c, a)
        angle_at(b, p, lo, hi, r=0.45, pal=cols[k], z=0.14)
        spans.append((hi - lo) % 360)
    O = (0.0, -1.35)
    a0 = 0.0
    for k, span in enumerate(spans):
        angle_at(b, O, a0, a0 + span, r=1.05, pal=cols[k], z=0.06 + k * 0.03, depth=0.14)
        a0 += span
    rod(b, (O[0] - 1.35, O[1]), (O[0] + 1.35, O[1]), r=0.045, pal="deep", z=0.05)
    dot(b, O, r=0.1, pal="deep", z=0.2)
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.03), color="#e7e2ff")


@art("parallel")
def parallel():
    b = board((-12, 18, 0))
    for y in (0.65, -0.65):
        rod(b, (-2.0, y), (2.0, y), r=0.09, pal="violet", z=0.0)
    A, B = (-1.05, -1.5), (1.05, 1.5)
    rod(b, A, B, r=0.07, pal="lav", z=0.05)
    for y in (0.65, -0.65):
        x = A[0] + (y - A[1]) / (B[1] - A[1]) * (B[0] - A[0])
        angle_at(b, (x, y), 0, deg(A, B), r=0.45, pal="gold", z=0.1)
        dot(b, (x, y), r=0.1, pal="deep", z=0.14)
    for x in (1.6, 1.75):
        pass
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")


@art("symmetry")
def symmetry():
    # A butterfly and its mirror line.
    b = board((-10, 20, 0))
    for sx, pal, spot in [(-1, "violet", "lav"), (1, "violet", "lav")]:
        up = [(sx * x, y) for x, y in circle_pts(0.8, 64, cx=0.75, cy=0.5)]
        lo = [(sx * x, y) for x, y in circle_pts(0.55, 64, cx=0.6, cy=-0.55)]
        shape(b, up, pal=pal, depth=0.14, z=0.0)
        shape(b, lo, pal=pal, depth=0.14, z=0.02)
        attach(disc(0.22, 0.06, pal=spot, bev=0.0), b, (sx * 0.85, 0.6, 0.1))
        attach(disc(0.14, 0.06, pal="gold", bev=0.0), b, (sx * 0.62, -0.55, 0.1))
        t = tube([(sx * 0.05, 1.0, 0.1), (sx * 0.25, 1.45, 0.1), (sx * 0.45, 1.6, 0.1)], 0.025, pal="deep")
        attach(t, b)
        dot(b, (sx * 0.45, 1.6), r=0.08, pal="gold", z=0.1)
    attach(slab(rrect(0.26, 1.8, 0.12, x=-0.13, y=-0.9), 0.24, pal="deep", bev=0.05), b, (0, 0.05, 0.08))
    for k in range(9):
        y = -1.55 + k * 0.4
        attach(slab(rrect(0.07, 0.22, 0.03, x=-0.035, y=-0.11), 0.04, pal="gold", bev=0.0), b, (0, y, 0.28))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("tessellation")
def tessellation():
    b = board((-24, 18, 0))
    R = 0.62
    w = R * math.sqrt(3)
    cells = [(0, 0)] + [(w * math.cos(math.radians(30 + 60 * k)), w * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
    cols = ["gold", "violet", "lav", "violet", "lav", "violet", "lav"]
    for (x, y), pal in zip(cells, cols):
        h = [(x + px, y + py) for px, py in poly_pts(6, R - 0.04, 90)]
        shape(b, h, pal=pal, depth=0.22, z=0.25 if pal == "gold" else 0.0, bev=0.035)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("congruence")
def congruence():
    # Two triangles the same in every way: the gold copy lifted off the violet one.
    b = board((-12, 18, 0))
    T = [(-1.6, -1.1), (1.2, -1.1), (-0.5, 1.15)]
    shape(b, T, pal="violet", depth=0.22)
    G = [(x + 0.55, y + 0.35) for x, y in T]
    shape(b, G, pal="gold", depth=0.22, z=0.45)
    for tri, z, pal in ((T, 0.14, "white"), (G, 0.59, "white")):
        ticks(b, tri[0], tri[1], 1, z=z, pal=pal)
        ticks(b, tri[1], tri[2], 2, z=z, pal=pal)
        ticks(b, tri[2], tri[0], 3, z=z, pal=pal)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.02), color="#e7e2ff")


@art("similar")
def similar():
    # Equiangular triangles: the same shape in three sizes.
    b = board((-12, 18, 0))
    base = [(0, 0), (1, 0), (0.35, 0.8)]
    for k, (s, pal) in enumerate([(3.2, "lav"), (2.2, "violet"), (1.25, "gold")]):
        pts = [(-1.6 + x * s, -1.1 + y * s) for x, y in base]
        shape(b, pts, pal=pal, depth=0.18, z=k * 0.16)
    angle_at(b, (-1.6, -1.1), 0, deg((0, 0), (0.35, 0.8)), r=0.5, pal="white", z=0.45)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#fff0c4")


@art("midpoint")
def midpoint():
    # The line joining two sides' midpoints is parallel to the third and half its length.
    b = board((-12, 18, 0))
    A, B, C = (-1.8, -1.0), (1.8, -1.0), (-0.2, 1.3)
    shape(b, [A, B, C], pal="violet", depth=0.22)
    M = ((A[0] + C[0]) / 2, (A[1] + C[1]) / 2)
    N = ((B[0] + C[0]) / 2, (B[1] + C[1]) / 2)
    rod(b, M, N, r=0.07, pal="gold", z=0.16)
    dot(b, M, r=0.14, z=0.2)
    dot(b, N, r=0.14, z=0.2)
    ticks(b, A, M, 1, z=0.14)
    ticks(b, M, C, 1, z=0.14)
    ticks(b, B, N, 2, z=0.14)
    ticks(b, N, C, 2, z=0.14)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#e7e2ff")


@art("pythagoras")
def pythagoras():
    b = board((-14, 18, 0))
    a, c = 1.2, 0.9
    O, X, Y = (0.0, 0.0), (a, 0.0), (0.0, c)
    shape(b, [O, X, Y], pal="white", depth=0.2, z=0.05)
    shape(b, [(0, 0), (a, 0), (a, -a), (0, -a)], pal="violet", depth=0.2)
    shape(b, [(0, 0), (0, c), (-c, c), (-c, 0)], pal="lav", depth=0.2)
    shape(b, [X, Y, (c, c + a), (a + c, a)], pal="gold", depth=0.2, z=0.12)
    s = 0.18
    rod(b, (s, 0), (s, s), r=0.025, pal="deep", z=0.18)
    rod(b, (0, s), (s, s), r=0.025, pal="deep", z=0.18)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("trig")
def trig():
    b = board((-12, 18, 0))
    A, B, C = (-1.8, -0.9), (1.4, -0.9), (1.4, 1.2)
    shape(b, [A, B, C], pal="violet", depth=0.24)
    angle_at(b, A, 0, deg(A, C), r=0.9, pal="gold", z=0.15)
    label(b, "\U0001d703", A[0] + 1.25, A[1] + 0.3, 0.16, 0.42, pal="white", font=MATH)
    s = 0.26
    shape(b, [(B[0] - s, B[1]), B, (B[0], B[1] + s), (B[0] - s, B[1] + s)], pal="lav", depth=0.05, z=0.15, bev=0.0)
    dot(b, C, r=0.13, pal="gold", z=0.18)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("theorems")
def theorems():
    # An isosceles triangle: equal sides, equal base angles.
    b = board((-12, 18, 0))
    A, B, C = (-1.4, -1.0), (1.4, -1.0), (0.0, 1.35)
    shape(b, [A, B, C], pal="violet", depth=0.24)
    angle_at(b, A, 0, deg(A, C), r=0.5, pal="gold", z=0.15)
    angle_at(b, B, deg(B, C), 180, r=0.5, pal="gold", z=0.15)
    ticks(b, A, C, 1, z=0.15)
    ticks(b, B, C, 1, z=0.15)
    rod(b, C, (0.0, -1.0), r=0.035, pal="lav", z=0.14)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("rectilinear")
def rectilinear():
    # Plane figures with straight sides: a square, a rectangle, a triangle in front.
    b = board((-12, 18, 0))
    shape(b, rrect(1.6, 1.6, 0.05, x=-1.75, y=-0.35), pal="violet", depth=0.24)
    shape(b, rrect(1.15, 2.1, 0.05, x=0.45, y=-0.6), pal="lav", depth=0.24, z=0.05)
    shape(b, [(-1.05, -1.25), (0.95, -1.25), (-0.05, 0.6)], pal="gold", depth=0.24, z=0.35)
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.03), color="#fff0c4")
    ghost_dot(0.022, at=(-0.42, 0.32), color="#e4dfff")


@art("triangles")
def triangles():
    # Three kinds: right-angled, isosceles, and the equilateral in front.
    b = board((-12, 18, 0))
    shape(b, [(-1.9, -0.6), (-0.3, -0.6), (-1.9, 1.35)], pal="violet", depth=0.22)
    shape(b, [(0.2, -0.6), (1.55, -0.6), (0.875, 1.45)], pal="lav", depth=0.22, z=0.05)
    s = 1.75
    shape(b, [(-0.95, -1.35), (0.8, -1.35), (-0.075, -1.35 + s * math.sqrt(3) / 2)], pal="gold", depth=0.24, z=0.4)
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.03), color="#e7e2ff")


@art("triangles2")
def triangles2():
    # The exterior angle equals the two interior opposite angles.
    b = board((-12, 18, 0))
    A, B, C = (-1.9, -0.9), (0.6, -0.9), (-0.9, 1.0)
    shape(b, [A, B, C], pal="violet", depth=0.22)
    rod(b, B, (2.0, -0.9), r=0.06, pal="lav", z=0.05)
    angle_at(b, B, 0, deg(B, C), r=0.55, pal="gold", z=0.12)
    angle_at(b, A, 0, deg(A, C), r=0.42, pal="lav", z=0.14)
    angle_at(b, C, deg(C, A), deg(C, B), r=0.38, pal="lav", z=0.14)
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.03), color="#fff0c4")


@art("parallelograms")
def parallelograms():
    b = board((-14, 18, 0))
    P = [(-1.9, -0.9), (1.0, -0.9), (1.9, 0.9), (-1.0, 0.9)]
    shape(b, P, pal="violet", depth=0.24)
    rod(b, P[0], P[2], r=0.045, pal="lav", z=0.14)
    rod(b, P[1], P[3], r=0.045, pal="lav", z=0.14)
    dot(b, (0, 0), r=0.15, pal="gold", z=0.18)
    ticks(b, P[0], (0, 0), 1, z=0.16, pal="gold")
    ticks(b, (0, 0), P[2], 1, z=0.16, pal="gold")
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("parallelograms2")
def parallelograms2():
    # A diagonal cuts a parallelogram into two equal triangles.
    b = board((-14, 18, 0))
    P = [(-1.9, -0.9), (1.0, -0.9), (1.9, 0.9), (-1.0, 0.9)]
    shape(b, [P[0], P[1], P[3]], pal="violet", depth=0.24)
    off = (0.22, 0.12)
    shape(b, [(x + off[0], y + off[1]) for x, y in (P[1], P[2], P[3])], pal="gold", depth=0.24, z=0.2)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("areapar")
def areapar():
    # Between the same parallels, on the same base: equal areas.
    b = board((-12, 18, 0))
    for y in (0.85, -0.85):
        rod(b, (-2.3, y), (2.3, y), r=0.05, pal="deep", z=0.0)
    shape(b, [(-1.7, -0.85), (0.0, -0.85), (0.7, 0.85), (-1.0, 0.85)], pal="violet", depth=0.2, z=0.05)
    shape(b, [(0.2, -0.85), (1.9, -0.85), (2.05, 0.85)], pal="gold", depth=0.2, z=0.15)
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("construction")
def construction():
    # A pair of compasses standing on paper, drawing an arc.
    g = group(10)
    attach(box((3.6, 2.6, 0.06), pal="white", bev=0.02), g, (0.4, 0.3, 0.03))
    R = 1.6
    arc = tube([(R * math.cos(math.radians(a)), R * math.sin(math.radians(a)), 0.08) for a in range(-35, 60, 3)], 0.045, pal="gold")
    attach(arc, g)
    hinge = (R / 2, 0.0, 2.1)
    for foot in ((0.0, 0.0, 0.3), (R, 0.0, 0.42)):
        t = tube([foot, hinge], 0.075, pal="violet")
        attach(t, g)
    attach(cone(0.05, 0.3, pal="deep", n=24), g, (0.0, 0.0, 0.32), (180, 0, 0))
    attach(cyl(0.11, 0.36, pal="gold", bev=0.03), g, (R + 0.02, 0.0, 0.42), (0, -21, 0))
    attach(cone(0.11, 0.26, pal="cream", n=24), g, (R + 0.08, 0.0, 0.28), (180, -21, 0))
    attach(cyl(0.2, 0.34, pal="gold", bev=0.05), g, hinge, (90, 0, 0))
    attach(cyl(0.08, 0.5, pal="deep", bev=0.02), g, (hinge[0], 0.0, hinge[2] + 0.4))
    dot_ = sphere(0.06, pal="deep")
    attach(dot_, g, (0.0, 0.0, 0.07))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#e7e2ff")


@art("loci")
def loci():
    # Every point the same distance from the centre: a ring of points.
    b = board((-14, 18, 0))
    dot(b, (0, 0), r=0.22, pal="violet", z=0.1)
    for k in range(22):
        a = math.radians(k * 360 / 22)
        dot(b, (1.4 * math.cos(a), 1.4 * math.sin(a)), r=0.09, pal="lav", z=0.05)
    rod(b, (0, 0), (1.4 * math.cos(math.radians(35)), 1.4 * math.sin(math.radians(35))), r=0.035, pal="deep", z=0.08)
    dot(b, (1.4 * math.cos(math.radians(35)), 1.4 * math.sin(math.radians(35))), r=0.2, pal="gold", z=0.14)
    arc = sector(1.4, 45, 100, 0.06, pal="gold", inner=1.3, bev=0.0)
    attach(arc, b, (0, 0, 0.1))
    attach(cone(0.1, 0.26, pal="gold", n=40), b, (1.35 * math.cos(math.radians(100)), 1.35 * math.sin(math.radians(100)), 0.1), (0, 90, 190))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("scale")
def scale():
    # A map: folds, a winding road to a pin, the scale bar.
    b = board((-24, 18, 0))
    shape(b, rrect(3.8, 2.8, 0.12, x=-1.9, y=-1.4), pal="lav", depth=0.12)
    for x in (-0.63, 0.63):
        rod(b, (x, -1.33), (x, 1.33), r=0.02, pal="violet", z=0.07)
    pts = [(-1.6, -0.85), (-0.9, -0.2), (-0.2, -0.45), (0.4, 0.3), (1.15, 0.55)]
    sm = []
    for k in range(len(pts) - 1):
        for t in range(10):
            u = t / 10
            a, c = pts[k], pts[k + 1]
            sm.append((a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u + 0.08 * math.sin(math.pi * u)))
    sm.append(pts[-1])
    attach(tube([(x, y, 0.1) for x, y in sm], 0.08, pal="violet"), b)
    attach(cone(0.16, 0.5, pal="gold", n=40), b, (1.15, 1.05, 0.2), (0, 90, -90))
    dot(b, (1.15, 1.25), r=0.26, pal="gold", z=0.2)
    dot(b, (1.15, 1.27), r=0.1, pal="white", z=0.44)
    for k in range(4):
        tile(b, -1.35 + k * 0.32, -1.1 + 0.0, 0.32, 0.12, pal="deep" if k % 2 == 0 else "white", depth=0.06, z=0.08, r=0.02)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("directions")
def directions():
    b = board((-42, 12, 0))
    attach(disc(1.5, 0.22, pal="white", bev=0.05), b, (0, 0, 0))
    attach(ring(1.5, 1.32, 0.3, pal="lav", bev=0.03), b, (0, 0, 0.02))
    for a in (0, 90, 180, 270):
        t = slab([(-0.07, 0), (0.07, 0), (0, 0.2)], 0.05, pal="lav", bev=0.0)
        attach(t, b, (1.05 * math.cos(math.radians(a)), 1.05 * math.sin(math.radians(a)), 0.14), (0, 0, a - 90))
    n = slab([(-0.24, 0), (0.24, 0), (0, 1.1)], 0.14, pal="gold", bev=0.03)
    attach(n, b, (0, 0, 0.18))
    s = slab([(-0.24, 0), (0.24, 0), (0, -1.1)], 0.14, pal="violet", bev=0.03)
    attach(s, b, (0, 0, 0.18))
    attach(cyl(0.12, 0.2, pal="deep", bev=0.03), b, (0, 0, 0.26))
    t = text("N", size=0.5, depth=0.12, pal="violet", bev=0.01)
    facing(t, (0, 0, 0))
    t.location = on_screen(0.05, 1.55, 1.0)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


# ---- Measures, money and data ----


def glass(obj, color="#ffffff", alpha=0.32):
    """Makes an object see-through (a beaker, an hourglass)."""
    obj.data.materials.clear()
    obj.data.materials.append(flat(color, alpha))
    return obj


@art("perimeter")
def perimeter():
    # Once round the edge: the gold arrow walks it.
    b = board((-22, 18, 0))
    shape(b, rrect(3.2, 2.0, 0.08, x=-1.6, y=-1.0), pal="lav", depth=0.16)
    edges(b, rrect(3.2, 2.0, 0.08, x=-1.6, y=-1.0, n=2), r=0.09, pal="violet", z=0.1)
    for p in [(-1.6, -1.0), (1.6, -1.0), (1.6, 1.0), (-1.6, 1.0)]:
        dot(b, p, r=0.15, pal="violet", z=0.12)
    arrow(b, (-1.2, -1.42), (1.35, -1.42), r=0.08, pal="gold", head=0.34, z=0.12)
    arrow(b, (2.02, -0.75), (2.02, 0.8), r=0.08, pal="gold", head=0.34, z=0.12)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("area")
def area():
    # Squares counted inside: one unit square lifted off.
    b = board((-26, 18, 0))
    shape(b, rrect(3.0, 2.0, 0.05, x=-1.5, y=-1.0), pal="violet", depth=0.24)
    for k in range(1, 3):
        rod(b, (-1.5 + k * 1.0, -0.95), (-1.5 + k * 1.0, 0.95), r=0.025, pal="white", z=0.13)
    rod(b, (-1.45, 0.0), (1.45, 0.0), r=0.025, pal="white", z=0.13)
    t = slab(rrect(0.96, 0.96, 0.06, x=-0.48, y=-0.48), 0.24, pal="gold", bev=0.04)
    attach(t, b, (1.25, 0.82, 0.75), (14, -10, 8))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("surface")
def surface():
    # A cube's net beside the cube.
    b = board((-30, 18, 0))
    s = 0.72
    cells = [(0, 0), (0, 1), (0, -1), (0, -2), (-1, 0), (1, 0)]
    for k, (c, r) in enumerate(cells):
        pal = "gold" if (c, r) == (0, 1) else "lav"
        tile(b, -0.9 + c * (s + 0.04), 0.35 + r * (s + 0.04), s, s, pal=pal, depth=0.12, z=0.2 if pal == "gold" else 0.0, r=0.05)
    cube = box((1.0, 1.0, 1.0), pal="violet", bev=0.08)
    cube.location = on_screen(1.55, -0.7, 0.6)
    cube.rotation_euler = Euler((0, 0, math.radians(20)), "XYZ")
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("prism")
def prism():
    # A triangular prism, its end gold.
    g = group(-34)
    L = 2.2
    tri = [(0, -1.0), (0, 1.0), (-1.7, 0)]
    body = slab(tri, L, pal="violet", bev=0.05)
    attach(body, g, (0, 0, 0), (0, 90, 0))
    c = (sum(x for x, _ in tri) / 3, 0.0)
    end = slab([(c[0] + 0.8 * (x - c[0]), 0.8 * y) for x, y in tri], 0.05, pal="gold", bev=0.0)
    attach(end, g, (L / 2 + 0.01, 0, 0), (0, 90, 0))
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(-0.42, 0.32), color="#e4dfff")


@art("cylinder")
def cylinder():
    cyl(0.95, 1.9, loc=(0, 0, 0.95), pal="violet", bev=0.07)
    lid = disc(0.95, 0.16, pal="gold", bev=0.05)
    lid.location = (0.2, -0.25, 2.55)
    lid.rotation_euler = Euler((math.radians(-14), math.radians(10), 0), "XYZ")
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")
    ghost_dot(0.022, at=(-0.4, -0.3), color="#ffe7a3")


@art("liquid")
def liquid():
    # A measuring beaker, gold liquid inside.
    g = group(0)
    attach(cyl(0.86, 1.15, pal="gold", bev=0.05), g, (0, 0, 0.62))
    gl = cyl(1.0, 2.3, pal="lav", bev=0.05)
    glass(gl, "#e9e5ff", 0.07)
    attach(gl, g, (0, 0, 1.15))
    attach(ring(1.02, 0.92, 0.1, pal="lav", bev=0.02), g, (0, 0, 2.3))
    attach(ring(1.02, 0.9, 0.12, pal="violet", bev=0.02), g, (0, 0, 0.06))
    for k in range(5):
        tk = slab(rrect(0.3 if k % 2 == 0 else 0.18, 0.05, 0.02), 0.03, pal="deep", bev=0.0)
        facing(tk, (0, 0, 0))
        tk.location = (0.588 * 1.03, -0.809 * 1.03, 0.45 + k * 0.38)
    attach(sphere(0.17, pal="gold"), g, (0.15, 0, 2.95))
    attach(cone(0.15, 0.26, pal="gold", n=40), g, (0.15, 0, 3.0))
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")


@art("mass")
def mass():
    g = group(20)
    big = slab([(-0.9, 0), (0.9, 0), (0.6, 1.4), (-0.6, 1.4)], 0.9, pal="gold", bev=0.06)
    attach(big, g, (-0.55, 0, 0), (90, 0, 0))
    h = ring(0.32, 0.18, 0.16, pal="gold", bev=0.03)
    attach(h, g, (-0.55, 0, 1.6), (90, 0, 0))
    t = text("kg", size=0.5, depth=0.04, pal="white", bev=0.01)
    attach(t, g, (-0.55, -0.47, 0.62), (90, 0, 0))
    small = slab([(-0.55, 0), (0.55, 0), (0.37, 0.85), (-0.37, 0.85)], 0.55, pal="violet", bev=0.05)
    attach(small, g, (1.0, -0.2, 0), (90, 0, 0))
    h2 = ring(0.2, 0.11, 0.1, pal="violet", bev=0.02)
    attach(h2, g, (1.0, -0.2, 0.98), (90, 0, 0))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("length")
def length():
    b = board((-30, 16, 0))
    rl = slab(rrect(4.0, 0.85, 0.1, x=-2.0, y=-0.425), 0.14, pal="lav", bev=0.03)
    attach(rl, b, (0, 0, 0), (0, 0, 12))
    for k in range(21):
        L = 0.34 if k % 5 == 0 else 0.18
        x = -1.85 + k * 0.185
        tk = slab(rrect(0.035, L, 0.015, x=-0.0175, y=0), 0.04, pal="deep", bev=0.0)
        attach(tk, rl, (x, 0.42 - L, 0.08))
    for k in range(5):
        label(rl, str(k), -1.85 + k * 0.925, -0.12, 0.08, 0.24, pal="deep")
    pen = slab(poly_pts(6, 0.16, 0), 2.6, pal="violet", bev=0.02)
    attach(pen, b, (0.2, -0.75, 0.35), (0, 90, -18))
    tipw = cone(0.155, 0.42, pal="cream", n=6)
    attach(tipw, b, (0.2 + 1.3 * math.cos(math.radians(-18)), -0.75 + 1.3 * math.sin(math.radians(-18)), 0.35), (0, 90, -18))
    tipg = cone(0.06, 0.17, pal="deep", n=24)
    attach(tipg, b, (0.2 + 1.6 * math.cos(math.radians(-18)), -0.75 + 1.6 * math.sin(math.radians(-18)), 0.35), (0, 90, -18))
    cap = cyl(0.16, 0.3, pal="gold", bev=0.03)
    attach(cap, b, (0.2 - 1.42 * math.cos(math.radians(-18)), -0.75 - 1.42 * math.sin(math.radians(-18)), 0.35), (0, 90, -18))
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("time")
def time():
    b = board((-10, 18, 0))
    for sx in (-1, 1):
        attach(sphere(0.38, pal="gold"), b, (sx * 0.78, 1.12, -0.15))
        rod(b, (sx * 0.75, -1.0), (sx * 0.95, -1.35), r=0.07, pal="deep", z=-0.05)
    attach(disc(1.3, 0.42, pal="violet", bev=0.07), b, (0, 0, 0))
    attach(disc(1.06, 0.06, pal="white", bev=0.0), b, (0, 0, 0.22))
    for k in range(12):
        a = math.radians(90 - k * 30)
        L = 0.2 if k % 3 == 0 else 0.11
        t = slab(rrect(0.06, L, 0.02, x=-0.03, y=0), 0.03, pal="deep", bev=0.0)
        attach(t, b, (0.88 * math.cos(a), 0.88 * math.sin(a), 0.27), (0, 0, math.degrees(a) + 90))
    rod(b, (0, 0), (0.0, 0.62), r=0.05, pal="deep", z=0.3)
    rod(b, (0, 0), (0.45, -0.22), r=0.06, pal="deep", z=0.33)
    dot(b, (0, 0), r=0.1, pal="gold", z=0.36)
    attach(cyl(0.12, 0.25, pal="gold", bev=0.03), b, (0, 1.4, -0.05), (90, 0, 0))
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("speed")
def speed():
    # A car going fast.
    g = group(18)
    prof = [(-1.3, 0.3), (1.3, 0.3), (1.38, 0.78), (0.7, 0.95), (0.32, 1.48), (-0.48, 1.48), (-0.88, 0.95), (-1.32, 0.86)]
    body = slab(prof, 1.2, pal="gold", bev=0.08)
    attach(body, g, (0, 0, 0), (90, 0, 0))
    win = slab([(-0.72, 0.98), (-0.4, 1.4), (0.24, 1.4), (0.56, 0.98)], 1.24, pal="lav", bev=0.02)
    attach(win, g, (0, 0, 0), (90, 0, 0))
    for x in (-0.78, 0.82):
        w = cyl(0.36, 1.28, pal="deep", bev=0.06)
        attach(w, g, (x, 0, 0.36), (90, 0, 0))
        hub = cyl(0.15, 1.34, pal="lav", bev=0.03)
        attach(hub, g, (x, 0, 0.36), (90, 0, 0))
    for k, (z, L) in enumerate([(1.1, 0.9), (0.75, 1.3), (0.42, 0.8)]):
        ln = box((L, 0.12, 0.12), pal="lav", bev=0.05)
        attach(ln, g, (-1.65 - L / 2 - k * 0.1, -0.2, z))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("rates")
def rates():
    # An hourglass: so much sand a minute.
    g = group(0)
    for z in (0.12, 2.68):
        attach(disc(1.05, 0.24, pal="violet", bev=0.06), g, (0, 0, z))
    for a in (90, 210, 330):
        x, y = 0.88 * math.cos(math.radians(a)), 0.88 * math.sin(math.radians(a))
        attach(cyl(0.07, 2.5, pal="deep", bev=0.02), g, (x, y, 1.4))
    up = cone(0.78, 1.2, pal="lav", n=96)
    glass(up, "#ffffff", 0.28)
    attach(up, g, (0, 0, 2.55), (180, 0, 0))
    dn = cone(0.78, 1.2, pal="lav", n=96)
    glass(dn, "#ffffff", 0.28)
    attach(dn, g, (0, 0, 0.25))
    attach(cone(0.62, 0.55, pal="gold", n=96), g, (0, 0, 0.25))
    attach(cone(0.4, 0.62, pal="gold", n=96), g, (0, 0, 1.98), (180, 0, 0))
    attach(cyl(0.035, 0.9, pal="gold", bev=0.0), g, (0, 0, 1.0))
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")


def coins(g, x, y, n, r=0.62, h=0.17, pal="gold"):
    for k in range(n):
        attach(cyl(r, h, pal=pal, bev=0.05), g, (x + 0.03 * math.sin(k * 2.1), y + 0.03 * math.cos(k * 1.7), h / 2 + k * (h + 0.01)))


@art("interest")
def interest():
    g = group(18)
    coins(g, -0.5, 0, 5)
    coins(g, 0.85, 0.3, 3)
    bd = disc(0.62, 0.22, pal="violet", bev=0.05)
    facing(bd, (0, -12, 0))
    bd.location = gpos(1.25, 0.9, 1.55)
    t = text("%", size=0.7, depth=0.05, pal="white", bev=0.01)
    attach(t, bd, (0, -0.04, 0.13))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("compound")
def compound():
    # Interest on interest: each pile taller than the last.
    g = group(14)
    for k, n in enumerate((2, 4, 7)):
        coins(g, -1.5 + k * 1.45, 0, n, r=0.58)
    b = board((0, 0, 0))
    b.location = gpos(0.0, 0.6, 2.2)
    pts = [(-1.6 + 3.0 * i / 30, 0.0 + 0.9 * (i / 30) ** 2) for i in range(31)]
    t = tube([(x, y, 0) for x, y in pts[:-2]], 0.07, pal="violet")
    attach(t, b)
    arrow(b, pts[-4], (pts[-1][0] + 0.15, pts[-1][1] + 0.12), r=0.07, pal="violet", head=0.34)
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")


@art("taxes")
def taxes():
    # A bill: lines, the tax line in gold, a stamp.
    b = board((-10, 20, 0))
    zig = [(-1.1, -1.4)]
    for k in range(8):
        zig.append((-1.1 + (k + 0.5) * 0.275, -1.55))
        zig.append((-1.1 + (k + 1) * 0.275, -1.4))
    paper = zig + [(1.1, 1.5), (-1.1, 1.5)]
    shape(b, paper, pal="white", depth=0.08)
    for k, (w, pal) in enumerate([(1.4, "lav"), (1.0, "lav"), (1.25, "lav"), (1.6, "gold")]):
        x0 = -0.85
        tl = slab(rrect(w, 0.16 if pal == "lav" else 0.22, 0.07, x=0, y=-0.08), 0.04, pal=pal, bev=0.0)
        attach(tl, b, (x0, 1.0 - k * 0.5 - (0.12 if k == 3 else 0), 0.06))
    st = disc(0.5, 0.22, pal="violet", bev=0.05)
    attach(st, b, (0.95, -0.95, 0.25))
    label(b, "%", 0.95, -0.95, 0.38, 0.55, pal="white")
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("shares")
def shares():
    # The share market: candles rising, the gold arrow.
    b = board((-14, 18, 0))
    card(b, 3.8, 2.8)
    data = [(-1.35, -0.55, 0.5, "violet"), (-0.7, -0.35, 0.45, "lav"), (-0.05, 0.0, 0.6, "violet"), (0.6, 0.2, 0.45, "lav"), (1.25, 0.55, 0.65, "gold")]
    for x, y, h, pal in data:
        rod(b, (x, y - h / 2 - 0.25), (x, y + h / 2 + 0.25), r=0.025, pal="deep", z=0.05)
        tile(b, x, y, 0.34, h, pal=pal, depth=0.2, z=0.1, r=0.06)
    arrow(b, (-1.5, -1.05), (1.55, 1.05), r=0.06, pal="gold", head=0.3, z=0.3)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("stats")
def stats():
    # A histogram and the curve over it.
    b = board((-14, 18, 0))
    hs = [0.55, 1.15, 1.85, 1.45, 0.8, 0.4]
    w = 0.56
    x0 = -w * len(hs) / 2
    for k, h in enumerate(hs):
        tile(b, x0 + w * (k + 0.5), -1.0 + h / 2, w - 0.03, h, pal="gold" if k == 2 else ("violet" if k % 2 else "lav"), depth=0.26, r=0.05)
    pts = [(x0 + w * (k + 0.5), -1.0 + h + 0.12) for k, h in enumerate(hs)]
    sm = []
    for i in range(len(pts) - 1):
        for t in range(8):
            u = t / 8
            sm.append((pts[i][0] * (1 - u) + pts[i + 1][0] * u, pts[i][1] * (1 - u) + pts[i + 1][1] * u + 0.12 * math.sin(math.pi * u) * (0.3 if i in (1, 2) else 0.1)))
    sm.append(pts[-1])
    t = tube([(x, y, 0.2) for x, y in sm], 0.05, pal="deep")
    attach(t, b)
    rod(b, (x0 - 0.15, -1.02), (-x0 + 0.15, -1.02), r=0.04, pal="deep", z=0.05)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("datacollect")
def datacollect():
    # A clipboard with tally marks.
    b = board((-12, 20, 0))
    shape(b, rrect(2.4, 3.0, 0.18, x=-1.2, y=-1.5), pal="violet", depth=0.16)
    shape(b, rrect(2.0, 2.5, 0.06, x=-1.0, y=-1.4), pal="white", depth=0.05, z=0.1)
    tile(b, 0, 1.5, 1.1, 0.4, pal="deep", depth=0.22, z=0.14, r=0.1)
    attach(ring(0.14, 0.07, 0.08, pal="gold", bev=0.0), b, (0, 1.55, 0.28))
    for row, (n, y) in enumerate([(5, 0.55), (3, -0.35)]):
        for k in range(min(n, 4)):
            rod(b, (-0.62 + k * 0.24, y - 0.3), (-0.62 + k * 0.24, y + 0.3), r=0.04, pal="deep", z=0.16)
        if n == 5:
            rod(b, (-0.8, y - 0.2), (0.25, y + 0.22), r=0.045, pal="gold", z=0.2)
    rod(b, (-0.75, -1.0), (0.7, -1.0), r=0.035, pal="lav", z=0.15)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("datainterp")
def datainterp():
    # A pie chart read through a magnifying glass.
    for a0, a1, pal in [(2, 138, "violet"), (142, 248, "lav")]:
        sector(1.3, a0, a1, 0.36, loc=(0, 0, 0.18), pal=pal, bev=0.04)
    gs = sector(1.3, 252, 358, 0.36, pal="gold", bev=0.04)
    mid = math.radians(305)
    gs.location = (0.22 * math.cos(mid), 0.22 * math.sin(mid), 0.3)
    lens = disc(0.62, 0.05, pal="lav", bev=0.0)
    glass(lens, "#ffffff", 0.25)
    rim = ring(0.72, 0.6, 0.16, pal="deep", bev=0.03)
    for o in (lens, rim):
        facing(o, (-30, 0, 0))
        o.location = gpos(0.85, 0.9, 1.45)
    hd = box((0.18, 0.18, 1.0), pal="deep", bev=0.05)
    hd.location = gpos(1.35, 1.25, 0.65)
    hd.rotation_euler = Euler((math.radians(25), math.radians(-30), 0), "XYZ")
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("datarep")
def datarep():
    # A bar chart standing on its base.
    g = group(18)
    attach(box((3.4, 1.2, 0.16), pal="lav", bev=0.05), g, (0, 0, 0.08))
    for k, (h, pal) in enumerate([(1.1, "violet"), (2.1, "gold"), (0.75, "violet"), (1.55, "violet")]):
        attach(box((0.6, 0.6, h), pal=pal, bev=0.06), g, (-1.2 + k * 0.8, 0, 0.16 + h / 2))
    ghost_arc(0.45, 0.03, 200, 330, at=(0.0, 0.02), color="#fff0c4")
    ghost_dot(0.022, at=(-0.42, 0.32), color="#e4dfff")


@art("tree")
def tree():
    # A tree diagram: two branches, then two more on each.
    b = board((-12, 18, 0))
    root = (-1.8, 0.0)
    mids = [(-0.3, 0.85), (-0.3, -0.85)]
    leaves = [(1.4, 1.3), (1.4, 0.45), (1.4, -0.45), (1.4, -1.3)]
    for m in mids:
        rod(b, root, m, r=0.05, pal="deep", z=0.0)
    for k, l in enumerate(leaves):
        rod(b, mids[k // 2], l, r=0.05, pal="deep", z=0.0)
    dot(b, root, r=0.28, pal="violet", z=0.1)
    for m in mids:
        dot(b, m, r=0.24, pal="lav", z=0.1)
    for k, l in enumerate(leaves):
        dot(b, l, r=0.22, pal="gold" if k == 0 else "violet", z=0.1)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")


@art("setsprob")
def setsprob():
    b = board((-12, 18, 0))
    attach(ring(1.0, 0.86, 0.16, pal="violet", bev=0.02), b, (-0.55, 0.2, 0))
    attach(ring(1.0, 0.86, 0.16, pal="lav", bev=0.02), b, (0.55, 0.2, 0.02))
    for x, y in [(-0.95, 0.4), (0.0, 0.25), (1.0, 0.1), (-0.6, -0.2)]:
        dot(b, (x, y), r=0.11, pal="violet", z=0.1)
    c = disc(0.6, 0.16, pal="gold", bev=0.05)
    attach(c, b, (1.25, -1.0, 0.5), (0, -20, 0))
    label(c, "H", 0, 0, 0.1, 0.55, pal="white")
    die = box((0.85, 0.85, 0.85), pal="white", bev=0.14, segs=6)
    die.location = on_screen(-1.35, -1.05, 1.0)
    die.rotation_euler = Euler((0, 0, math.radians(22)), "XYZ")
    pips(die, 0.85, {"top": 3, "front": 1, "right": 4})
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("volumelog")
def volumelog():
    g = group(20)
    attach(box((1.5, 1.5, 1.5), pal="violet", bev=0.1), g, (-0.4, 0, 0.75))
    t = slab(rrect(1.55, 0.85, 0.16, x=-0.775, y=-0.425), 0.22, pal="gold", bev=0.05)
    attach(t, g, (1.05, -0.6, 0.55), (78, 0, -12))
    lg = text("log", size=0.5, depth=0.04, pal="white", bev=0.01)
    attach(lg, t, (0, -0.03, 0.13))
    ghost_arc(0.45, 0.03, 30, 150, at=(0.0, 0.02), color="#e7e2ff")


@art("logs2")
def logs2():
    # The logarithm's curve: slow and slower.
    b = board((-12, 18, 0))
    card(b, 3.6, 2.8)
    arrow(b, (-1.55, -0.6), (1.65, -0.6), r=0.03, pal="deep", head=0.16, z=0.05)
    arrow(b, (-1.4, -1.25), (-1.4, 1.25), r=0.03, pal="deep", head=0.16, z=0.05)
    f = lambda x: 0.75 * math.log(x + 1.47) - 0.6 + 0.0  # noqa: E731
    curve(b, f, -1.1, 1.5, pal="violet")
    dot(b, (-0.47, f(-0.47)), r=0.16, pal="gold", z=0.2)
    ghost_arc(0.46, 0.03, 200, 330, at=(0.0, 0.0), color="#fff0c4")


@art("inverse")
def inverse():
    # Inverse proportion: as one grows the other shrinks (x × y the same).
    b = board((-12, 18, 0))
    card(b, 3.6, 2.8)
    arrow(b, (-1.45, -1.15), (1.65, -1.15), r=0.03, pal="deep", head=0.16, z=0.05)
    arrow(b, (-1.35, -1.25), (-1.35, 1.25), r=0.03, pal="deep", head=0.16, z=0.05)
    f = lambda x: 0.55 / (x + 1.35) - 1.15  # noqa: E731
    curve(b, f, -1.0, 1.5, pal="violet")
    for x, pal in [(-0.65, "lav"), (0.5, "gold")]:
        y = f(x)
        shape(b, [(-1.35, -1.15), (x, -1.15), (x, y), (-1.35, y)], pal=pal, depth=0.04, z=0.02 if pal == "lav" else 0.06, bev=0.0)
        dot(b, (x, y), r=0.13, pal="gold" if pal == "gold" else "violet", z=0.2)
    ghost_arc(0.46, 0.03, 30, 150, at=(0.0, 0.0), color="#e7e2ff")
