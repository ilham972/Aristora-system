# The Stage pictures (one for every topic)

Learn's big pictures (5 Dec 2026, his ask with Brilliant's screenshots: "each unit is different ... create that custom
illustration for each unit ... in a consistent way of design"). One picture a **topic**, not a unit: Fractions in Grade 6
and Grade 9 wear the same one; `mobile/src/learn/topics.ts` gives every unit (by its English name, so a renamed unit
still finds its topic) and every O/L topic its key, and `mobile/tests/topics.test.ts` checks that none falls to the
generic picture and that no two Stages of one World share a topic.

The files: `kit.py` (the toolkit: palette, toon material, shapes, the camera and framing), `units.py` (one function a
key: what is drawn), `render.py` (renders, saves `mobile/assets/units/<key>.webp`, writes `mobile/src/learn/artFiles.ts`).
They ship with the app's JavaScript (live update, no new APK).

## The look (keep every new picture to it)

- **Objects, not scenes**: one to four simple objects that say the topic at a glance (a balance for equations, gears
  for proportion, a slide rule for logarithms, a ringed planet for scientific notation). Never a person, a brand or a
  character; no words except a few maths symbols on tiles.
- **Colours**: violet and lavender for the body, **one gold thing** (the answer, the part that matters), sometimes
  white or deep violet; never green (the family app's rule), pink only as a small accent.
- **Light and shading**: every surface is a flat tone picked by its angle to one light from the upper left (dark side,
  mid front, light top, a highlight): `toon()` in `kit.py`. No photographic shading, no shadows on the ground.
- **The camera**: orthographic, 30° above, from the front right (`reset()`); flat things that must read (graphs, tiles,
  diagrams) stand on a `board()` that faces the camera, tilted a little so their thickness shows.
- **Weight**: `frame()` fits every drawing the same way (the larger side 86 % of the picture), so a wide, thin
  drawing looks small: arrange things in two rows or on a diagonal rather than in one long line.
- **Air**: one pale arc and a dot or two behind (`ghost_arc`, `ghost_dot`), in the picture's plane.
- **Size**: 780 × 660 (three times the 260 × 220 points Learn shows), WebP at quality 90 with lossless edges (about
  30–50 KB each).

## Render

Blender as a Python module (Cycles on the CPU, no Blender app):

```sh
pip install bpy==5.3.0 --target /home/claude/tools/bpy      # once (about 400 MB); Pillow too
cd design/units
BPY_PATH=/home/claude/tools/bpy python3 render.py fractions  # one picture (about 25 s)
BPY_PATH=/home/claude/tools/bpy python3 render.py            # all of them (about 45 minutes)
```

Look at them together before committing (a contact sheet: every picture on the page's lavender), on a phone-sized
picture too: a symbol that reads at 780 px may vanish at 260.

## Gotchas

- `import bpy` before `import bmesh` (bmesh is set up by bpy).
- An object's `matrix_world` is stale until `bpy.context.view_layer.update()`: `cam_basis`, `frame` and `facing` call it.
- The arcs and dots behind are placed after `frame()` (their sizes are fractions of the picture's height), at the back.
- Text: Baloo Thambi 2 (the app's font) for digits and Latin letters, `NotoSansMath-Regular.ttf` (OFL, in `fonts/`)
  for 𝑥 𝑦 𝑎 𝑏 (maths italic), √ π θ ≈ ≅ ℝ ℚ ℤ ℕ − × ÷. Neither has a superscript ²: draw a small raised digit.
- Text on a face seen edge-on reads as a stroke: put letters only on faces that face the camera.
- Things in one plane (a Venn diagram, tiles on a card) go on one `board()` with small steps toward the camera, or the
  renderer may show the back one through the front one.
- A new picture: add `@art("<key>")` in `units.py` (the key from `topics.ts`), render it, run `npx jest
  tests/topics.test.ts` in `mobile/` (a picture whose key no unit uses fails it).
