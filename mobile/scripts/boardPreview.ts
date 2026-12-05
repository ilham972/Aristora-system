// A look at the 3D road without a phone (5 Dec 2026): CanvasKit (the same Skia the phone runs, as WebAssembly) draws the
// board as stage/Board.tsx does, from the same layout and camera (stage/layout.ts, stage/look.ts), with simple stand-ins
// for the upright things (names, the owl, the trophy), at a few scroll offsets.
//   npm i --no-save canvaskit-wasm@0.41.0   (once; not one of the app's packages)
//   npx tsx scripts/boardPreview.ts /tmp/board   (writes board-<scroll>.png; a made-up Stage, never a real one; LONG=1: 22 Levels;
//   SCROLLS=900,1400: those scroll offsets)

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { boardMatrix, placeStops, project, roadPath, stopsOf, type Cam } from "../src/stage/layout";
import { LESSON_GLYPH, PUCK, ROAD, puckOf, reachedOf } from "../src/stage/look";
import { PATHS } from "../src/ui/iconPaths";
import type { World } from "../src/lib/today";

const out = process.argv[2] ?? "/tmp/board";
const W = Number(process.env.W ?? 360);
const H = Number(process.env.H ?? 800);
const TOP = Number(process.env.TOP ?? 430);
mkdirSync(out, { recursive: true });

const lv = (n: number, s: World["levels"][number]["s"], got?: number) => ({ n, max: 20, s, ...(got !== undefined ? { got } : {}) });
const w: World = {
  unitId: "u" as World["unitId"],
  no: 4,
  ta: "திசைகொண்ட எண்கள்",
  en: "Directed numbers",
  term: 1,
  book: true,
  open: true,
  phone: true,
  now: true,
  q: true,
  allDone: false,
  levels: process.env.LONG ? Array.from({ length: 22 }, (_, i) => lv(i + 1, i < 3 ? "done" : i === 3 ? "play" : "later", i < 3 ? 17 : undefined)) : [lv(1, "done", 18), lv(2, "done", 20), lv(3, "check", 15), lv(4, "play"), lv(5, "later"), lv(6, "later"), lv(7, "later"), lv(8, "later")],
};
// A lesson done (before Level 2), one before his Level now (gold), one before a Level still to come (white), a tester's.
const lessons = {
  at: [
    { id: "L0", n: 2, t: "நேர் எண்கள்", steps: 5, done: true },
    { id: "L1", n: 4, t: "மறை எண்கள்", steps: 6, done: false },
    { id: "L2", n: 7, t: "பெருக்கல்", steps: 6, done: false, pre: "hidden" },
  ],
  hide: [],
} as never;
const videos = { at: [{ n: 6, v: [{ id: "V1", t: "கூட்டல்", sec: 200, w: 0, done: false }] }] } as never;

async function main() {
  const CanvasKitInit = (await import("canvaskit-wasm")).default as unknown as (o: object) => Promise<any>;
  const dir = join(__dirname, "..", "node_modules", "canvaskit-wasm", "bin");
  const CK = await CanvasKitInit({ locateFile: (f: string) => join(dir, f) });
  const fontData = readFileSync(join(__dirname, "..", "assets", "fonts", "BalooThambi2-ExtraBold.ttf"));
  const face = CK.Typeface.MakeFreeTypeFaceFromData(fontData.buffer.slice(fontData.byteOffset, fontData.byteOffset + fontData.byteLength));
  const stops = stopsOf(w, videos, lessons);
  const { placed, cup, height } = placeStops(stops, W);
  const reached = reachedOf(w, placed);
  const pts = [...placed.map((p) => ({ x: p.x, y: p.y })), cup];
  const down = (q: { x: number; y: number }[]) => q.map((a) => ({ x: a.x, y: a.y + ROAD.edge }));
  const road = CK.Path.MakeFromSVGString(roadPath(pts));
  const roadEdge = CK.Path.MakeFromSVGString(roadPath(down(pts)));
  const donePts = pts.slice(0, Math.min(pts.length, reached + 1));
  const done = reached >= 0 ? CK.Path.MakeFromSVGString(roadPath(donePts)) : null;
  const doneEdge = reached >= 0 ? CK.Path.MakeFromSVGString(roadPath(down(donePts))) : null;
  const cam: Cam = { w: W, h: H, top: TOP };
  const paint = (hex: string, stroke = 0) => {
    const p = new CK.Paint();
    p.setAntiAlias(true);
    p.setColor(CK.parseColorString(hex));
    if (stroke) {
      p.setStyle(CK.PaintStyle.Stroke);
      p.setStrokeWidth(stroke);
      p.setStrokeCap(CK.StrokeCap.Round);
      p.setStrokeJoin(CK.StrokeJoin.Round);
    }
    return p;
  };
  const icon = (name: keyof typeof PATHS, x: number, y: number, size: number, color: string, canvas: any) => {
    const p = CK.Path.MakeFromSVGString(PATHS[name]);
    if (!p) return;
    const k = size / 24;
    canvas.save();
    canvas.translate(x - size / 2, y - size / 2);
    canvas.scale(k, k);
    canvas.drawPath(p, paint(color, 2.6));
    canvas.restore();
  };
  // SCROLLS=900,1400: these offsets instead.
  const scrolls = process.env.SCROLLS ? process.env.SCROLLS.split(",").map(Number) : [0, 260, 600, Math.max(0, TOP + height - H)];
  for (const scroll of scrolls) {
    const surf = CK.MakeSurface(W * 2, H * 2);
    const c = surf.getCanvas();
    c.scale(2, 2);
    c.clear(CK.parseColorString("#f6f5fd"));
    const m = boardMatrix(scroll, cam);
    const m9 = [m[0], m[1], m[3], m[4], m[5], m[7], m[12], m[13], m[15]];
    c.save();
    c.concat(m9);
    // The road: its side, its top, the violet part he has done, the dashes.
    c.drawPath(roadEdge, paint(ROAD.bedEdge, ROAD.width));
    c.drawPath(road, paint(ROAD.bed, ROAD.width));
    if (done) {
      c.drawPath(doneEdge, paint(ROAD.doneEdge, ROAD.width));
      c.drawPath(done, paint(ROAD.done, ROAD.width));
    }
    const dash = paint(ROAD.dash, 3.5);
    dash.setPathEffect(CK.PathEffect.MakeDash([12, 16], 0));
    c.drawPath(road, dash);
    // The pucks.
    const font = new CK.Font(face, 30);
    for (const p of placed) {
      const look = puckOf(w, p);
      const r = look.r;
      const t = PUCK.t * (r / PUCK.r);
      c.drawOval(CK.LTRBRect(p.x - r - 6, p.y - r + 14, p.x + r + 6, p.y + r + t + 18), paint("#2a1f7822"));
      c.drawCircle(p.x, p.y + t, r, paint(look.side));
      c.drawRect(CK.LTRBRect(p.x - r, p.y, p.x + r, p.y + t), paint(look.side));
      c.drawCircle(p.x, p.y, r, paint(look.top));
      if (look.ring) c.drawCircle(p.x, p.y, r + 9, paint(look.ring, 6));
      if (look.glyph === "num" && p.k === "level") {
        const txt = String(p.l.n);
        const ink = paint(look.ink);
        const ww = font.getGlyphWidths(font.getGlyphIDs(txt)).reduce((a: number, b: number) => a + b, 0);
        c.drawText(txt, p.x - ww / 2, p.y + 11, ink, font);
      } else if (look.glyph === "lesson") {
        // As Board.tsx: the bubble as a line, the play triangle filled.
        const size = r * 1.12;
        const k = size / 24;
        c.save();
        c.translate(p.x - size / 2, p.y - size / 2 + r * 0.04);
        c.scale(k, k);
        c.drawPath(CK.Path.MakeFromSVGString(LESSON_GLYPH.bubble), paint(look.ink, 2.3));
        const fill = paint(look.ink);
        c.drawPath(CK.Path.MakeFromSVGString(LESSON_GLYPH.play), fill);
        c.drawPath(CK.Path.MakeFromSVGString(LESSON_GLYPH.play), paint(look.ink, 1.4));
        c.restore();
      } else {
        const name = ({ check: "check", lock: "lock", clock: "clock", home: "home", play: "play", star: "star", num: "star" } as const)[look.glyph];
        icon(name, p.x, p.y, r * 0.95, look.ink, c);
      }
    }
    c.drawOval(CK.LTRBRect(cup.x - 46, cup.y + 10, cup.x + 46, cup.y + 40), paint("#2a1f7826"));
    c.restore();
    // The far road fades into the page (the haze), and the upright things where the camera puts them.
    const fog = new CK.Paint();
    fog.setShader(CK.Shader.MakeLinearGradient([0, 0], [0, H * 0.3], [CK.parseColorString("#f6f5fd"), CK.parseColorString("#f6f5fd00")], null, CK.TileMode.Clamp));
    c.drawRect(CK.LTRBRect(0, 0, W, H * 0.3), fog);
    const lab = new CK.Font(face, 15);
    for (const p of placed) {
      const q = project(m, p.x, p.y);
      if (q.y < -40 || q.y > H + 40) continue;
      const k = Math.max(0.8, Math.min(1.18, q.s));
      const side = p.x < W / 2 ? 1 : -1;
      const text = p.k === "level" ? `Level ${p.l.n}` : p.k === "lesson" ? "Lesson" : "Video";
      lab.setSize(15 * k);
      const ww = lab.getGlyphWidths(lab.getGlyphIDs(text)).reduce((a: number, b: number) => a + b, 0);
      const lx = side > 0 ? q.x + (PUCK.r + 14) * q.s : q.x - (PUCK.r + 14) * q.s - ww;
      c.drawText(text, lx, q.y + 5 * k, paint("#1c1a3a"), lab);
      if (p.k === "level" && p.l.s === "play") {
        c.drawRRect(CK.RRectXY(CK.LTRBRect(q.x - 38 * k, q.y - 92 * k, q.x + 38 * k, q.y - 62 * k), 12, 12), paint("#ffc23d"));
        lab.setSize(14 * k);
        c.drawText("START", q.x - 24 * k, q.y - 71 * k, paint("#6b4500"), lab);
        // the owl stand-in beside his Level
        c.drawCircle(q.x - side * 74 * q.s, q.y - 26 * q.s, 26 * q.s, paint("#b8acff"));
      }
    }
    const cq = project(m, cup.x, cup.y);
    c.drawCircle(cq.x, cq.y - 30 * cq.s, 30 * cq.s, paint("#ffc23d"));
    const img = surf.makeImageSnapshot();
    const png = img.encodeToBytes();
    writeFileSync(join(out, `board-${scroll}.png`), Buffer.from(png));
    surf.delete();
  }
  console.log("written", out, "board height", height);
}

void main();
