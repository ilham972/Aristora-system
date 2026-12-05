# The ARISTORA unit illustrations' toolkit (Blender as a Python module, Cycles on the CPU).
# One look for every unit: simple geometric objects, flat tones (4 a colour: dark side, mid front, light top, a
# highlight), one light from the upper left, an orthographic camera from the front right, a transparent background.
# Every surface is an emission shader whose colour is picked from the surface's angle to the light (a toon ramp), so the
# picture has exact palette colours and crisp bands, never photographic shading.

import math
import os
import sys

sys.path.insert(0, os.environ.get("BPY_PATH", "/home/claude/tools/bpy"))
import bpy  # noqa: E402  (first: it sets up bmesh and mathutils)
import bmesh  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
# The app's own font (digits and letters) and Noto Sans Math (x, y, n in maths italic; √, π, θ): fonts/.
FONT_DIRS = [os.path.join(HERE, "fonts"), os.path.join(ROOT, "mobile", "assets", "fonts")]

# ---- Palette: each colour's four tones (dark side, mid front, light top, highlight), sRGB ----
PAL = {
    "violet": ("#4b3bc9", "#6c5ce7", "#958af5", "#cdc6ff"),
    "deep": ("#2a1f78", "#3a2d9c", "#5547c4", "#7a6ee0"),
    "lav": ("#b7adf5", "#d3ccfc", "#e9e5ff", "#f8f7ff"),
    "gold": ("#e39a00", "#ffc23d", "#ffd86f", "#fff0bf"),
    "cream": ("#f2d27f", "#ffe8a8", "#fff3d2", "#fffbef"),
    "white": ("#d9d4f1", "#efedfa", "#ffffff", "#ffffff"),
    "pink": ("#e03a86", "#ff5ea8", "#ff94c6", "#ffd6ea"),
    "sky": ("#2f7ee0", "#4b9bf5", "#8cc3ff", "#d7ebff"),
    "ink": ("#1d1650", "#251c63", "#2f2479", "#3b2f8c"),
}

# The light: from the upper left and toward the viewer (world space; the camera is at the front right).
LIGHT = Vector((-0.45, -0.55, 0.9)).normalized()
# Where each tone starts on the light's dot product (-1 to 1).
STOPS = (-1.0, 0.16, 0.62, 0.9)

W, H = 780, 660  # final size (3x of 260 x 220 points)
SS = 2  # supersampling


def srgb_to_lin(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hexs: str, a: float = 1.0):
    h = hexs.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255 for i in (0, 2, 4))
    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), a)


_mats: dict = {}


def reset(ortho: float = 5.4, elev: float = 30.0, az: float = 36.0):
    """A clean scene: Cycles on the CPU, exact colours, a transparent background, the camera."""
    _mats.clear()
    _ghosts.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 16
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 0
    sc.cycles.transparent_max_bounces = 8
    sc.cycles.pixel_filter_type = "BLACKMAN_HARRIS"
    sc.cycles.filter_width = 1.2
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0
    sc.view_settings.gamma = 1
    sc.render.resolution_x = W * SS
    sc.render.resolution_y = H * SS
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    world = bpy.data.worlds.new("w")
    sc.world = world
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho
    cam = bpy.data.objects.new("cam", cam_data)
    sc.collection.objects.link(cam)
    e, a = math.radians(elev), math.radians(az)
    d = 30.0
    cam.location = (d * math.cos(e) * math.sin(a), -d * math.cos(e) * math.cos(a), d * math.sin(e))
    cam.rotation_euler = Euler((math.pi / 2 - e, 0, a), "XYZ")
    cam_data.clip_end = 100
    sc.camera = cam
    return cam


def cam_basis():
    """The camera's right, up and toward-the-viewer directions (world space)."""
    bpy.context.view_layer.update()
    cam = bpy.context.scene.camera
    m = cam.matrix_world.to_3x3()
    return m @ Vector((1, 0, 0)), m @ Vector((0, 1, 0)), m @ Vector((0, 0, 1))


def toon(pal: str):
    """The toon material of a palette colour."""
    key = f"toon:{pal}"
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = LIGHT
    nt.links.new(geo.outputs["Normal"], dot.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -1
    mr.inputs["From Max"].default_value = 1
    nt.links.new(dot.outputs["Value"], mr.inputs["Value"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    els = ramp.color_ramp.elements
    tones = PAL[pal]
    els[0].position = 0.0
    els[0].color = rgba(tones[0])
    els[1].position = (STOPS[1] + 1) / 2
    els[1].color = rgba(tones[1])
    for s, t in zip(STOPS[2:], tones[2:]):
        el = els.new((s + 1) / 2)
        el.color = rgba(t)
    nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    _mats[key] = m
    return m


def flat(hexs: str, alpha: float = 1.0):
    """One flat colour (decorations, pips, marks), optionally see-through."""
    key = f"flat:{hexs}:{alpha}"
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = rgba(hexs)
    em.inputs["Strength"].default_value = 1.0
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    if alpha >= 1:
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    else:
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        mix.inputs["Fac"].default_value = alpha
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
    _mats[key] = m
    return m


def tone(pal: str, i: int) -> str:
    return PAL[pal][i]


# ---- Making objects ----


def _link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _mesh_obj(name: str, bm, mat, smooth: bool = False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    _link(obj)
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = smooth
    return obj


def place(obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    obj.location = loc
    obj.rotation_euler = Euler(tuple(math.radians(r) for r in rot), "XYZ")
    if scale is not None:
        obj.scale = scale if isinstance(scale, (tuple, list)) else (scale, scale, scale)
    return obj


def bevel(obj, width: float, segs: int = 4):
    if width <= 0:
        return obj
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width = width
    mod.segments = segs
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(40)
    mod.harden_normals = False
    return obj


def smooth_by_angle(obj, angle: float = 35):
    """Smooth faces, but keep sharp edges sharp (by angle)."""
    for p in obj.data.polygons:
        p.use_smooth = True
    try:
        mod = obj.modifiers.new("smooth", "NODES")
        mod.node_group = _smooth_group(angle)
    except Exception:
        pass
    return obj


_sg: dict = {}


def _smooth_group(angle: float):
    if angle in _sg:
        return _sg[angle]
    ng = bpy.data.node_groups.new(f"smooth{angle}", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    i = ng.nodes.new("NodeGroupInput")
    o = ng.nodes.new("NodeGroupOutput")
    sm = ng.nodes.new("GeometryNodeSetShadeSmooth")
    ea = ng.nodes.new("GeometryNodeInputEdgeAngle") if hasattr(bpy.types, "GeometryNodeInputEdgeAngle") else None
    if ea is not None:
        cmp = ng.nodes.new("FunctionNodeCompare")
        cmp.data_type = "FLOAT"
        cmp.operation = "LESS_THAN"
        cmp.inputs[1].default_value = math.radians(angle)
        ng.links.new(ea.outputs["Unsigned Angle"], cmp.inputs[0])
        sm.domain = "EDGE"
        ng.links.new(cmp.outputs[0], sm.inputs["Shade Smooth"])
    ng.links.new(i.outputs[0], sm.inputs["Geometry"])
    ng.links.new(sm.outputs[0], o.inputs[0])
    _sg[angle] = ng
    return ng


def box(size, loc=(0, 0, 0), rot=(0, 0, 0), pal="violet", bev=0.06, segs=4, name="box"):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    obj = _mesh_obj(name, bm, toon(pal))
    bevel(obj, bev, segs)
    if bev > 0:
        smooth_by_angle(obj, 35)
    return place(obj, loc, rot)


def slab(poly, depth, loc=(0, 0, 0), rot=(0, 0, 0), pal="violet", bev=0.03, segs=3, name="slab", center=True):
    """A flat shape (points in its own x, y) given a thickness along its z: tiles, triangles, arrows."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in poly]
    f = bm.faces.new(vs)
    bmesh.ops.recalc_face_normals(bm, faces=[f])
    if f.normal.z < 0:
        f.normal_flip()
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    nv = [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=nv, vec=(0, 0, depth))
    if center:
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -depth / 2))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = _mesh_obj(name, bm, toon(pal))
    bevel(obj, bev, segs)
    if bev > 0:
        smooth_by_angle(obj, 35)
    return place(obj, loc, rot)


def circle_pts(r, n=96, a0=0.0, a1=360.0, cx=0.0, cy=0.0):
    full = abs(a1 - a0) >= 360
    m = n if full else n + 1
    out = []
    for i in range(m):
        t = math.radians(a0 + (a1 - a0) * i / (n if not full else n))
        out.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return out


def disc(r, depth, loc=(0, 0, 0), rot=(0, 0, 0), pal="gold", bev=0.04, n=96, name="disc"):
    return slab(circle_pts(r, n), depth, loc, rot, pal, bev, 4, name)


def sector(r, a0, a1, depth, loc=(0, 0, 0), rot=(0, 0, 0), pal="gold", bev=0.03, inner=0.0, n=64, name="sector"):
    if inner > 0:
        pts = circle_pts(r, n, a0, a1) + list(reversed(circle_pts(inner, n, a0, a1)))
    else:
        pts = [(0.0, 0.0)] + circle_pts(r, n, a0, a1)
    return slab(pts, depth, loc, rot, pal, bev, 3, name)


def ring(r_out, r_in, depth, loc=(0, 0, 0), rot=(0, 0, 0), pal="violet", bev=0.02, n=96, name="ring"):
    """A flat ring (a washer): built from its outer and inner circles."""
    bm = bmesh.new()
    o = [bm.verts.new((x, y, -depth / 2)) for x, y in circle_pts(r_out, n)]
    i = [bm.verts.new((x, y, -depth / 2)) for x, y in circle_pts(r_in, n)]
    o2 = [bm.verts.new((v.co.x, v.co.y, depth / 2)) for v in o]
    i2 = [bm.verts.new((v.co.x, v.co.y, depth / 2)) for v in i]
    for k in range(n):
        j = (k + 1) % n
        bm.faces.new((o[k], o[j], i[j], i[k]))  # bottom
        bm.faces.new((o2[k], i2[k], i2[j], o2[j]))  # top
        bm.faces.new((o[k], o2[k], o2[j], o[j]))  # outside
        bm.faces.new((i[k], i[j], i2[j], i2[k]))  # inside
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = _mesh_obj(name, bm, toon(pal))
    bevel(obj, bev, 3)
    smooth_by_angle(obj, 35)
    return place(obj, loc, rot)


def cyl(r, h, loc=(0, 0, 0), rot=(0, 0, 0), pal="violet", bev=0.04, n=96, name="cyl"):
    return slab(circle_pts(r, n), h, loc, rot, pal, bev, 4, name)


def cone(r, h, loc=(0, 0, 0), rot=(0, 0, 0), pal="violet", n=96, name="cone"):
    bm = bmesh.new()
    base = [bm.verts.new((x, y, 0)) for x, y in circle_pts(r, n)]
    tip = bm.verts.new((0, 0, h))
    bm.faces.new(list(reversed(base)))
    for k in range(n):
        bm.faces.new((base[k], base[(k + 1) % n], tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = _mesh_obj(name, bm, toon(pal))
    smooth_by_angle(obj, 40)
    return place(obj, loc, rot)


def sphere(r, loc=(0, 0, 0), pal="violet", name="sphere"):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=r)
    obj = _mesh_obj(name, bm, toon(pal), smooth=True)
    return place(obj, loc)


def pyramid(base, h, loc=(0, 0, 0), rot=(0, 0, 0), pal="violet", bev=0.03, name="pyr"):
    """A pyramid on a polygon base (its points in x, y)."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in base]
    tip = bm.verts.new((0, 0, h))
    bm.faces.new(list(reversed(vs)))
    for k in range(len(vs)):
        bm.faces.new((vs[k], vs[(k + 1) % len(vs)], tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = _mesh_obj(name, bm, toon(pal))
    bevel(obj, bev, 3)
    smooth_by_angle(obj, 35)
    return place(obj, loc, rot)


def tube(points, radius, pal="violet", name="tube", caps=True, res=8):
    """A rod along points (world space): needles, arms, wires, curves."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = res
    cu.use_fill_caps = caps
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, c in zip(sp.points, points):
        p.co = (c[0], c[1], c[2], 1)
    obj = bpy.data.objects.new(name, cu)
    _link(obj)
    obj.data.materials.append(toon(pal))
    return obj


def text(s, size=1.0, depth=0.12, loc=(0, 0, 0), rot=(0, 0, 0), pal="gold", font="BalooThambi2-ExtraBold.ttf", align="CENTER", bev=0.015, name="text"):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = s
    path = next((os.path.join(d, font) for d in FONT_DIRS if os.path.exists(os.path.join(d, font))), font)
    cu.font = bpy.data.fonts.load(path, check_existing=True)
    cu.size = size
    cu.extrude = depth / 2
    cu.bevel_depth = bev
    cu.bevel_resolution = 2
    cu.align_x = align
    cu.align_y = "CENTER"
    obj = bpy.data.objects.new(name, cu)
    _link(obj)
    obj.data.materials.append(toon(pal))
    return place(obj, loc, rot)


def flat_shape(poly, loc=(0, 0, 0), rot=(0, 0, 0), color="#e9e5ff", alpha=1.0, name="flat"):
    """A flat 2D shape (decorations: rings, arcs, dots), no thickness."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in poly]
    bm.faces.new(vs)
    obj = _mesh_obj(name, bm, flat(color, alpha))
    return place(obj, loc, rot)


def facing(obj, tilt=(0, 0, 0)):
    """Turn a flat object (made in its x, y) to face the camera, then tilt it a little (degrees about its own x, y, z)."""
    bpy.context.view_layer.update()
    cam = bpy.context.scene.camera
    base = cam.matrix_world.to_3x3().to_euler()
    m = base.to_matrix() @ Euler(tuple(math.radians(t) for t in tilt), "XYZ").to_matrix()
    obj.rotation_euler = m.to_euler()
    return obj


def attach(child, parent, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Puts `child` on `parent`, in the parent's own coordinates (a number on a coin, pips on a die)."""
    child.parent = parent
    child.matrix_parent_inverse = Matrix.Identity(4)
    return place(child, loc, rot)


_ghosts: list = []


def ghost_arc(r, width, a0, a1, at=(0.0, 0.0), color="#fff1c7", alpha=1.0):
    """A pale arc behind the drawing, in the picture's own plane (Brilliant-like air around the objects). Sizes and
    places are fractions of the picture's height, from its centre (x right, y up), so they follow the framing."""
    _ghosts.append(("arc", r, width, a0, a1, at, color, alpha))


def ghost_dot(r, at=(0.0, 0.0), color="#e9e5ff", alpha=1.0):
    _ghosts.append(("dot", r, 0, 0, 360, at, color, alpha))


def _draw_ghosts(cx, cy, view_h):
    r_, u_, t_ = cam_basis()
    cam = bpy.context.scene.camera
    for k, (kind, r, width, a0, a1, at, color, alpha) in enumerate(_ghosts):
        R = r * view_h
        if kind == "arc":
            wv = width * view_h
            pts = circle_pts(R + wv / 2, 72, a0, a1) + list(reversed(circle_pts(R - wv / 2, 72, a0, a1)))
        else:
            pts = circle_pts(R, 64)
        obj = flat_shape(pts, color=color, alpha=alpha, name=f"ghost{k}")
        facing(obj)
        # Far behind everything, toward the camera's back: depth along -t.
        base = r_ * (cx + at[0] * view_h) + u_ * (cy + at[1] * view_h)
        obj.location = base - t_ * (10 + k * 0.01)
        obj["noframe"] = True
    _ghosts.clear()


def board(tilt=(0, 0, 0), at=(0.0, 0.0), depth=0.0, name="board"):
    """An empty that faces the camera (then tilted a little): things attached to it lie in one plane, so what is in
    front stays in front (a Venn diagram, a card on a card)."""
    e = bpy.data.objects.new(name, None)
    _link(e)
    facing(e, tilt)
    e.location = on_screen(at[0], at[1], depth)
    return e


def on_screen(x, y, depth=0.0):
    """A world point at screen offset (x right, y up, in world units from the picture's centre), `depth` toward the
    viewer: for placing flat things in the picture's own plane."""
    r, u, t = cam_basis()
    return tuple(r * x + u * y + t * depth)


def frame(fill: float = 0.86, lift: float = 0.0):
    """Fits the camera to everything drawn: centred, the larger side `fill` of the picture (the same weight for every
    unit); `lift` moves the drawing up (+) or down (-) as a fraction of the picture's height."""
    bpy.context.view_layer.update()
    r, u, _ = cam_basis()
    dg = bpy.context.evaluated_depsgraph_get()
    xs, ys = [], []
    for obj in bpy.context.scene.objects:
        if obj.type not in ("MESH", "CURVE", "FONT") or obj.hide_render or obj.get("noframe"):
            continue
        ev = obj.evaluated_get(dg)
        try:
            me = ev.to_mesh()
        except RuntimeError:
            continue
        mw = ev.matrix_world
        for v in me.vertices:
            w = mw @ v.co
            xs.append(w.dot(r))
            ys.append(w.dot(u))
        ev.to_mesh_clear()
    if not xs:
        return
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    bw, bh = max(xs) - min(xs), max(ys) - min(ys)
    cam = bpy.context.scene.camera
    aspect = W / H
    scale = max(bw, bh * aspect) / fill
    cam.data.ortho_scale = scale
    view_h = scale / aspect
    # The camera's own position along right/up decides the picture's centre.
    pos = cam.location.copy()
    cur_x, cur_y = pos.dot(r), pos.dot(u)
    cam.location = pos + r * (cx - cur_x) + u * (cy - cur_y - lift * view_h)
    return cx, cy, view_h


def render(path: str, fill: float = 0.86, lift: float = 0.0):
    from PIL import Image

    fr = frame(fill, lift)
    if fr:
        cx, cy, view_h = fr
        _draw_ghosts(cx, cy, view_h)

    tmp = path + ".tmp.png"
    bpy.context.scene.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    im = Image.open(tmp).convert("RGBA")
    im = im.resize((W, H), Image.LANCZOS)
    im.save(path)
    os.remove(tmp)
    return path
