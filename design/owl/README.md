# ARISTORA's owl, redrawn (take 3, 4 Dec 2026)

The students' app's character: soft like a toy, funny, built to move. Not an app change: nothing here ships until a
design chat builds the owl into `mobile/` (aristora-android-app §11). On the design canvas, page 3 "The owl, redrawn":
https://claude.ai/artifact/JMhpRCLkH5Y84Mxkd5Dgkh#page-owl (artboards `OwlMoments.dc.html`, `OwlMoves.dc.html`).

## How we got here (his words)

- Take 1 (the logo's flat owl on a body; `src/family/owlBody.tsx`): "a flat logo drawing; it can't act".
- Take 2 (rigid parts turning at pivots, dark logo masks): "still ugly, not soft ... the cap also ugly"; "the wings are
  moving but static, I want natural smooth flow"; "it's need to be very funny".
- Take 3 (this folder): "Super, I can see good improvement"; then "hands like Duolingo, more signs" and "the cap looks a
  little 2D", both done. Next: his changes (a new chat).
- His rule stays: feel like the Duolingo bird, never look like it. Inspiration for the acting only.

## The rules of soft (why take 3 works)

1. One round inflated body (head and body one mass), nothing sharp anywhere.
2. Huge white eyes that almost touch; the logo's dark mask kept only as a soft purple tone around them (the dark mask
   was the main reason takes 1–2 looked hard). The darkest thing on the owl is the pupils.
3. Low-contrast light: a shadow base, a mid copy nudged toward the light, a big soft light up top, a gloss; always
   clipped to the body so the outline stays crisp.
4. Wings are fat soft arms on a curved line (a pose = where the hand goes); they swing on an arc (angle + length),
   never along a straight line (the arm collapses mid-way).
5. Hands = chunky rounded feather fingers (20–25 wide); thin fingers read as claws.
6. A 3D toy cap: thick board with lit edges, round skull cap, gold ball, the thread lying on the board and draping
   over the edge, a tassel with strands. The tassel, tufts and cap follow every move on springs.
7. Funny at the owl's own expense (its sweat, flying cap, snot bubble), never at the student.

What keeps it ours: purple, the logo's mask (as a tone), ear tufts that act (perk up, flop down), the cap and its gold
tassel, owl chest scallops. Closest to Duolingo: the gold beak and feet (change them first if "purple Duolingo" is ever
said).

## Files

- `owl.mjs`: the rig. `owl(pose, id)` returns the owl's SVG markup, `svg(pose, id, w, h, viewBox)` a whole picture.
  Colours: `C` at the top. Comic props at the end: `sweat`, `spark`, `puff`, `zee`, `lines`, `envelope`, `medal`,
  `bubble`. It stands on y = 442, its middle is x = 200.
- `poses.mjs`: the 8 moments, each tied to one app moment: hello, psst (a hint), think, won (Won back, the signature
  moment), champ, oops, carry (to the teacher), sleep (quiet hours).
- `hello.mjs`: the hello clip's timeline, 30 frames a second, 3.4 s, loops: anticipation (squash), pop (stretch + a
  hop), the wave (the arm swings and bends, the body sways against it, the head tilts), follow-through (springs on the
  tufts, cap, tassel), settle (overshoot), a blink.
- `tools/render.mjs`: pictures and the clip (`sheet`, `pngs [--save]`, `one <moment>`, `clip`; output in `$OUT`,
  default `/tmp/owl`). Needs Playwright, Chrome and ffmpeg (all in a Claude chat's machine).
- `png/`: the 8 moments as transparent PNGs (560 x 616), the ones on the canvas.

## A pose (every field optional)

- `body`: `sy`/`sx` squash and stretch (1 = rest), `lean` and `bend` (the spine, about -0.1 to 0.2), `lift` (a jump, px),
  `topW`/`botW` (wider at the top/bottom), `spin` (degrees), `dx`.
- `tufts`: `both`, `l`, `r` from -1 (flopped) to 1.5 (straight up).
- `face`: `turn` (-1 to 1, a three-quarter look), `tilt` (degrees), `beak` (closed, smile, grin, o, frown, wobble, open,
  shout, whistle) and `open`, `blush`, `extra` (markup in the face's frame), `eyes`.
- `eyes`: `mode` (open, happy, closed, squeeze, spiral, star, heart; `modeL`/`modeR` for one eye), `look` [-1..1, -1..1],
  `lid` (0 open to 1 shut; `lidL`/`lidR`), `lidTilt`, `squint`, `pupil` (0.45 = shocked, 1.2 = cute), `size`, `glossy`,
  `tears`, the brows: `stern`, `sternL`/`sternR`, `raiseL`/`raiseR`.
- `wl`, `wr` (the wings): `to` [dx, dy] from the shoulder to the hand, `bend` (the elbow; + bows outward), `hand` (mitt,
  open, flat, point, fist, thumb, peace), `bump` (a flexed bicep), `thick`, `back` (behind the body).
- `fl`, `fr` (the feet): `dx`, `dy`, `rot`.
- `cap`: `rot`, `dx`, `dy` (it flies), `tassel` (degrees), `off`.
- `front`, `behind`: props in the owl's coordinates.

## Change it, check it, publish it

1. Change `owl.mjs` / `poses.mjs` / `hello.mjs`.
2. Look at every change before showing him: `node design/owl/tools/render.mjs one <moment>` (large), `sheet`, `clip`
   (and its `hello-contact.png`, every 6th frame). He judges on his phone: send him the sheet and the clip.
3. Canvas page 3: `pngs`, upload the new PNGs and `hello.webp` to the canvas (upload_asset), put their `/_blob/` ids into
   `project/OwlMoments.dc.html` and `project/OwlMoves.dc.html` (read them first), publish. Pages 1 and 2 stay.
4. `pngs --save`, commit this folder to main (outside `mobile/`: no APK, no live update).

## Gotchas (learned the hard way)

- An SVG arc's sweep flag decides whether a round end bulges out or bites in: the arm's ends and each finger's tip
  use `0 0 0` here; `0 0 1` drew claws and holes.
- Blurred light layers outside the body's clip make the outline fuzzy: keep them inside `clip-path="url(#<id>bc)"`.
- A cylinder-like light stripe on an even-width arm makes a tube or a sleeve; a wing needs a leaf width (wide middle,
  palm at the end) and flat light.
- Give every owl on one page its own `id` (gradients, clips and filters are named by it).
- In `hello.mjs` the wave is `w`: the picture's size is `width`/`height` (a clash drew empty frames).
- The canvas shows pictures, not live SVG: render, upload, point the artboards at the new blobs.

## Later, in the app

The rig is numbers, so the app can draw and move it with the same maths (Skia paths in TypeScript, Reanimated driving
the pose's numbers on the UI thread). A Rive animator only after students love it, to polish the moments.
