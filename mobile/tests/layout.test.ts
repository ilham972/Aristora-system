// A Stage's road (5 Dec 2026, the 3D map): the stops in the family app's order, their places, and the camera that tilts
// the board: on the pivot line it is a flat page, above it the road goes away (smaller), below it comes near (bigger).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { along, boardMatrix, HEAD, LV_STEP, PIVOT, placeStops, project, roadPath, scrollToCentre, stopsOf, SUB_STEP, visibleRows, type Cam } from "../src/stage/layout";
import type { World } from "../src/lib/today";
import { LESSON_GLYPH, puckOf } from "../src/stage/look";
import { PATHS } from "../src/ui/iconPaths";

type Lv = World["levels"][number];
const lv = (n: number, s: Lv["s"]): Lv => ({ n, max: 20, s }) as Lv;
const stage = (levels: Lv[]) => ({ unitId: "u1", no: 1, ta: "அலகு", en: "Unit", term: 1, book: true, open: true, phone: true, now: true, q: true, allDone: false, levels }) as World;

const video = (id: string) => ({ id, t: "வீடியோ", sec: 60, w: 0, done: false });
const lesson = (id: string, n: number) => ({ id, n, t: "பாடம்", steps: 5, done: false });

test("the stops: a Level's lessons, then its videos (one stop), then the Level; hidden videos left out", () => {
  const w = stage([lv(1, "done"), lv(2, "play"), lv(3, "later")]);
  const videos = { at: [{ n: 2, v: [video("v1"), video("v2")] }, { n: 3, v: [video("v3")] }] };
  const lessons = { at: [lesson("l1", 2), lesson("l0", 0)], hide: ["v3"] };
  const stops = stopsOf(w, videos as never, lessons as never);
  expect(stops.map((s) => s.key)).toEqual(["lv1", "lsl1", "vd2", "lv2", "lv3"]);
  expect(stops[2].k === "video" && stops[2].v.length).toBe(2);
  expect(stopsOf(w, null, null).map((s) => s.key)).toEqual(["lv1", "lv2", "lv3"]);
});

test("the stops' places: down the road, swinging across the middle half, the trophy after the last", () => {
  const w = stage([lv(1, "done"), lv(2, "play"), lv(3, "later")]);
  const stops = stopsOf(w, { at: [{ n: 2, v: [video("v1")] }] } as never, null);
  const { placed, cup, height } = placeStops(stops, 400);
  expect(placed.map((p) => p.y)).toEqual([HEAD, HEAD + LV_STEP, HEAD + LV_STEP + SUB_STEP, HEAD + 2 * LV_STEP + SUB_STEP]);
  for (const p of placed) {
    expect(p.x).toBeGreaterThanOrEqual(100);
    expect(p.x).toBeLessThanOrEqual(300);
  }
  expect(cup.y).toBe(placed[3].y + LV_STEP - 20);
  expect(height).toBeGreaterThan(cup.y);
  expect(placed.map((p) => p.idx)).toEqual([0, 1, 2, 3]);
});

test("the road's curve goes through every stop, and the owl's walk starts and ends on them", () => {
  const pts = [
    { x: 100, y: 0 },
    { x: 300, y: 200 },
    { x: 120, y: 380 },
  ];
  const d = roadPath(pts);
  expect(d.startsWith("M100.0 0.0")).toBe(true);
  expect(d.match(/C/g)?.length).toBe(2);
  expect(d.endsWith("120.0 380.0")).toBe(true);
  expect(along(pts[0], pts[1], 0)).toEqual(pts[0]);
  const end = along(pts[0], pts[1], 1);
  expect(end.x).toBeCloseTo(300);
  expect(end.y).toBeCloseTo(200);
});

test("the camera: flat on the pivot line, far (smaller, toward the middle) above it, near (bigger) below it", () => {
  const c: Cam = { w: 360, h: 800, top: 500 };
  const scroll = 300;
  const m = boardMatrix(scroll, c);
  const pivotY = c.h * PIVOT;
  // The board row that a flat page would put on the pivot line.
  const yOnPivot = pivotY - c.top + scroll;
  const on = project(m, 80, yOnPivot);
  expect(on.x).toBeCloseTo(80);
  expect(on.y).toBeCloseTo(pivotY);
  expect(on.s).toBeCloseTo(1);
  const far = project(m, 80, yOnPivot - 300);
  const near = project(m, 80, yOnPivot + 200);
  expect(far.s).toBeLessThan(1);
  expect(near.s).toBeGreaterThan(1);
  expect(far.y).toBeLessThan(pivotY);
  expect(pivotY - far.y).toBeLessThan(300);
  expect(near.y).toBeGreaterThan(pivotY);
  expect(far.x).toBeGreaterThan(80);
  expect(near.x).toBeLessThan(80);
  // The middle of the screen stays in the middle at any depth.
  expect(project(m, c.w / 2, yOnPivot - 500).x).toBeCloseTo(c.w / 2);
});

test("the jump button's scroll puts his Level on the pivot line; the rows drawn cover the screen", () => {
  const c: Cam = { w: 393, h: 850, top: 520 };
  const y = 1234;
  const s = scrollToCentre(y, c);
  const p = project(boardMatrix(s, c), 200, y);
  expect(p.y).toBeCloseTo(c.h * PIVOT);
  const rows = visibleRows(s, c);
  expect(rows.from).toBeLessThan(y - c.h);
  expect(rows.to).toBeGreaterThan(y + c.h * (1 - PIVOT));
});

test("what the UI thread calls is a worklet (a plain function there closed the app on the emulator, 5 Dec 2026)", () => {
  const src = readFileSync(join(__dirname, "../src/stage/layout.ts"), "utf8");
  for (const name of ["along", "boardMatrix", "project", "scrollToCentre", "visibleRows"]) {
    const at = src.indexOf(`export function ${name}(`);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, src.indexOf("\n}", at))).toContain('"worklet"');
  }
});

test("a lesson's stop has its own sign (never the video's ▶): gold before a Level he reached, white ahead, ✓ when done", () => {
  const w = stage([lv(1, "done"), lv(2, "play"), lv(3, "later")]);
  const videos = { at: [{ n: 3, v: [video("v1")] }] };
  const lessons = { at: [lesson("l1", 1), lesson("l2", 2), lesson("l3", 3), { ...lesson("l4", 3), done: true }], hide: [] };
  const placed = placeStops(stopsOf(w, videos as never, lessons as never), 400).placed;
  const look = (key: string) => puckOf(w, placed.find((p) => p.key === key)!);
  expect(look("lsl1")).toMatchObject({ glyph: "lesson", top: "#ffc23d" });
  expect(look("lsl2")).toMatchObject({ glyph: "lesson", top: "#ffc23d" });
  expect(look("lsl3")).toMatchObject({ glyph: "lesson", top: "#ffffff" });
  expect(look("lsl4")).toMatchObject({ glyph: "check" });
  expect(look("vd3")).toMatchObject({ glyph: "play" });
  // A shut Stage's lessons are "ahead" too (they still open: a lesson is never locked).
  const shut = { ...w, open: false };
  expect(puckOf(shut, placed.find((p) => p.key === "lsl2")!).top).toBe("#ffffff");
  // The sign is the app's own drawing, not one of the family app's icons (no lesson on the web).
  expect(Object.values(PATHS)).not.toContain(LESSON_GLYPH.bubble);
  expect(LESSON_GLYPH.play).not.toBe(PATHS.play);
});
