// How the board draws (pure: the phone's Board.tsx and the preview script draw the same): the road's colours, each
// stop's disc (a thick puck: its top and its side), its sign, and the states, in the family app's meanings (gold = START
// and what he wins, violet = done, blue = right; no green).

import type { World } from "../lib/today";
import type { Placed } from "./layout";
import { C } from "../ui/theme";

/** A Level's disc: radius and thickness (board points), and the smaller stops' (a lesson, a video). */
export const PUCK = { r: 40, t: 15, small: 0.74 };

export const ROAD = {
  width: 34,
  edge: 10,
  bed: "#e8e4fb",
  bedEdge: "#d2cbf3",
  done: "#a79cf6",
  doneEdge: "#7d6fe9",
  dash: "#ffffff",
};

export type Glyph = "num" | "check" | "lock" | "clock" | "home" | "play" | "bulb" | "star";

export type PuckLook = {
  top: string;
  side: string;
  /** The ring round the top (his Level now: gold). */
  ring?: string;
  ink: string;
  glyph: Glyph;
  r: number;
};

type Lv = World["levels"][number];

/** His Level to play here now (the family app's `live`). */
export const liveLevel = (w: World, l: Lv) => l.s === "play" && w.book && w.open && w.phone;

export function puckOf(w: World, p: Placed): PuckLook {
  const R = PUCK.r;
  if (p.k === "lesson") {
    return p.l.done
      ? { top: C.goldSoft, side: C.gold, ink: C.gold3d, glyph: "check", r: R * PUCK.small }
      : { top: C.gold, side: C.gold3d, ink: "#ffffff", glyph: "bulb", r: R * PUCK.small };
  }
  if (p.k === "video") {
    const all = p.v.every((v) => v.done);
    const again = p.v.some((v) => v.again);
    return all
      ? { top: C.brandSoft, side: C.brandMid, ink: C.brand, glyph: "check", r: R * PUCK.small }
      : { top: "#ffffff", side: C.brandMid, ink: C.brand, glyph: "play", r: R * PUCK.small, ...(again ? { ring: C.gold } : {}) };
  }
  const l = p.l;
  if (liveLevel(w, l)) return { top: C.gold, side: C.gold3d, ink: C.goldInk, glyph: "num", ring: C.gold, r: R };
  if (!w.open && l.s !== "done" && l.s !== "check" && l.s !== "pre" && l.s !== "class") return { top: "#efedf7", side: "#d9d5ea", ink: C.ink3, glyph: "lock", r: R };
  switch (l.s) {
    case "done":
      return { top: C.brand, side: C.brand3, ink: "#ffffff", glyph: l.got !== undefined && l.got >= l.max ? "star" : "check", r: R };
    case "check":
      return { top: C.brand, side: C.brand3, ink: "#ffffff", glyph: "home", r: R };
    case "pre":
      return { top: C.brand2, side: C.brand3, ink: "#ffffff", glyph: "check", r: R };
    case "class":
      return { top: "#ffffff", side: C.brandMid, ink: C.brand, glyph: "clock", r: R };
    case "play":
      // Its turn, but the phone can't mark it here (paper in class): a white disc with its number.
      return { top: "#ffffff", side: C.brandMid, ink: C.brand, glyph: "num", r: R };
    default:
      return { top: "#efedf7", side: "#d9d5ea", ink: C.ink3, glyph: "lock", r: R };
  }
}

/** The stop the road's violet reaches: his Level now, or past every finished one (the cup when all are done). */
export function reachedOf(w: World, placed: Placed[]): number {
  const levels = placed.filter((p) => p.k === "level");
  if (w.allDone) return placed.length;
  const live = levels.find((p) => p.k === "level" && p.l.s === "play");
  if (live) return live.idx;
  let last = -1;
  for (const p of levels) if (p.k === "level" && p.l.s !== "later" && p.l.s !== "play") last = p.idx;
  return last;
}

/** Where the owl stands: his Level now, else the first Level after the done ones, else the cup (every Level done). */
export function owlStop(w: World, placed: Placed[]): number {
  if (w.allDone) return placed.length;
  const live = placed.find((p) => p.k === "level" && p.l.s === "play");
  if (live) return live.idx;
  const next = placed.find((p) => p.k === "level" && p.l.s === "later");
  return next ? next.idx : placed.length;
}
