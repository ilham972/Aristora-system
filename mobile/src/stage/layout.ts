// A Stage's road, laid out and seen in 3D (5 Dec 2026, his ask: "when we scroll, we can feel the 3D ... don't change our
// design system"). Pure, so the tests and the preview (scripts/boardPreview.ts) draw what the phone draws:
// - the stops in the family app's order (map.tsx StageScreen): a Level's lessons (inside the app), its videos (one
//   stop), then the Level; the trophy last; swinging left and right as the family app's road does;
// - the camera: the road lies on a board tilted away from him (`TILT` about a line `PIVOT` down the screen, seen through
//   `PERSP`), so the near road is big and the far road small, and as he scrolls the road comes toward him. Skia draws
//   the board with this matrix on the GPU; the upright things (names, the owl, chests) stand where `project` puts them.

import type { StageLesson, StageLessons } from "../../../convex/familyLessons";
import type { StageVideo, StageVideos } from "../../../convex/familyVideos";
import type { World } from "../lib/today";

export type { StageLesson, StageLessons, StageVideo, StageVideos };
type Lv = World["levels"][number];

export type Stop =
  | { k: "lesson"; key: string; n: number; l: StageLesson }
  | { k: "video"; key: string; n: number; v: StageVideo[] }
  | { k: "level"; key: string; n: number; l: Lv; i: number };

export type Placed = Stop & { x: number; y: number; idx: number };

/** World units between stops (the board's own points, before the tilt shortens them). */
export const LV_STEP = 210;
export const SUB_STEP = 176;
export const HEAD = 140;
/** How far the road swings from the middle, a share of the width (the family app's 24 %). */
const SWING = 0.25;

/** The road's stops in order (the family app's StageScreen): lessons and a video stop before the Level they lead to. */
export function stopsOf(w: World, videos: StageVideos | null, lessons: StageLessons | null): Stop[] {
  const hide = new Set<string>((lessons?.hide ?? []) as string[]);
  const before = new Map((videos?.at ?? []).map((x) => [x.n, x.v.filter((v) => !hide.has(v.id as string))]));
  const out: Stop[] = [];
  w.levels.forEach((l, i) => {
    for (const ls of lessons?.at ?? []) if (ls.n === l.n && l.n > 0) out.push({ k: "lesson", key: `ls${ls.id}`, n: l.n, l: ls });
    const v = l.n > 0 ? before.get(l.n) : undefined;
    if (v?.length) out.push({ k: "video", key: `vd${l.n}`, n: l.n, v });
    out.push({ k: "level", key: `lv${l.n}`, n: l.n, l, i });
  });
  return out;
}

/** Where each stop sits on the board (x in points of the screen's width, y down the road), and the trophy. */
export function placeStops(stops: Stop[], width: number): { placed: Placed[]; cup: { x: number; y: number }; height: number } {
  const xAt = (i: number) => width * (0.5 + SWING * Math.sin(i * 1.6));
  let y = HEAD;
  const placed = stops.map((s, idx) => {
    const p = { ...s, x: xAt(idx), y, idx } as Placed;
    y += s.k === "level" ? LV_STEP : SUB_STEP;
    return p;
  });
  const last = placed[placed.length - 1];
  const cup = { x: xAt(stops.length), y: (last?.y ?? HEAD) + LV_STEP - 20 };
  return { placed, cup, height: cup.y + 220 };
}

/** The road's line through its stops: the family app's curve (map.tsx roadThrough), as an SVG path. */
export function roadPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const k = (b.y - a.y) * 0.55;
    d += ` C${a.x.toFixed(1)} ${(a.y + k).toFixed(1)} ${b.x.toFixed(1)} ${(b.y - k).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }
  return d;
}

/** A point along the road between two stops (the same curve), t from 0 to 1: the owl walks on it. */
export function along(a: { x: number; y: number }, b: { x: number; y: number }, t: number): { x: number; y: number } {
  "worklet";
  const k = (b.y - a.y) * 0.55;
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * (a.y + k) + 3 * u * t * t * (b.y - k) + t * t * t * b.y,
  };
}

// ---- The camera ----

/** The board's tilt away from him (degrees), the camera's distance (points), and the line the board turns about. */
export const TILT = 40;
export const PERSP = 1500;
export const PIVOT = 0.56;

export type Cam = { w: number; h: number; top: number };

/**
 * The board's matrix (row-major 4 x 4, Skia's Matrix4) for a scroll offset: a board point (x, y) first sits where a
 * flat page would put it (`top` + y - scroll), then the board turns about the pivot line and is seen in perspective.
 */
export function boardMatrix(scroll: number, c: Cam): number[] {
  "worklet";
  const t = (TILT * Math.PI) / 180;
  const cs = Math.cos(t);
  const sn = Math.sin(t);
  const cx = c.w / 2;
  const py = c.h * PIVOT;
  const ty = c.top - scroll - py;
  // M = T(cx, py) · P · Rx · T(-cx, ty): written out (P's last row is [0, 0, -1/PERSP, 1]).
  const q = -1 / PERSP;
  // Rx · T(-cx, ty): rows
  // [1, 0, 0, -cx]
  // [0, cs, -sn, cs*ty]
  // [0, sn, cs, sn*ty]
  // [0, 0, 0, 1]
  // P · that: the last row becomes q * row3 + row4 = [0, q*sn, q*cs, q*sn*ty + 1]
  // T(cx, py) · that: row1 += cx * row4, row2 += py * row4
  const w0 = 0;
  const w1 = q * sn;
  const w2 = q * cs;
  const w3 = q * sn * ty + 1;
  return [
    1 + cx * w0,
    cx * w1,
    cx * w2,
    -cx + cx * w3,
    py * w0,
    cs + py * w1,
    -sn + py * w2,
    cs * ty + py * w3,
    0,
    sn,
    cs,
    sn * ty,
    w0,
    w1,
    w2,
    w3,
  ];
}

/** Where a board point appears on the screen, and how big things there look (1 = as on a flat page). */
export function project(m: number[], x: number, y: number): { x: number; y: number; s: number } {
  "worklet";
  const X = m[0] * x + m[1] * y + m[3];
  const Y = m[4] * x + m[5] * y + m[7];
  const W = m[12] * x + m[13] * y + m[15];
  const w = W > 0.05 ? W : 0.05;
  return { x: X / w, y: Y / w, s: 1 / w };
}

/**
 * The scroll that puts a board point at the pivot line (where the board is as on a flat page): the jump button's aim.
 * On the pivot line the tilt changes nothing, so this is exact.
 */
export function scrollToCentre(y: number, c: Cam): number {
  "worklet";
  return c.top + y - c.h * PIVOT;
}

/** The board's rows that can show on the screen at a scroll (with room on both sides): the rest isn't drawn. */
export function visibleRows(scroll: number, c: Cam): { from: number; to: number } {
  "worklet";
  const rel = scroll - c.top;
  return { from: rel - 1500, to: rel + c.h + 1100 };
}
