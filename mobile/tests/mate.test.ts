// A classmate's profile on the phone (8 Dec 2026, native): the web's words and rules (src/family/mate.tsx, profile.tsx,
// usage.tsx), the server's word rules copied letter for letter (convex/lib/appTime.ts), the trophies in the server's
// order. Made-up students only: the repo is public.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { RaceRow } from "../../convex/lib/race";
import {
  barsOf,
  dateWords,
  dayWords,
  heatDayWords,
  heatOf,
  isoOf,
  isoWords,
  placesOf,
  ringOf,
  seenNow,
  seenText,
  span,
  spanWords,
  stageDates,
  sumQ,
  TROPHY_ORDER,
  winsWords,
  WEEKS,
} from "../src/mate/rules";

const read = (p: string) => readFileSync(join(__dirname, p), "utf8");
const between = (s: string, a: string, b: string) => {
  const i = s.indexOf(a);
  const j = s.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`missing ${a}`);
  return s.slice(i + a.length, j);
};

const DAY = 86_400_000;
const SL = 330 * 60_000;
/** A Sri Lanka moment: "2026-12-08", "10:30". */
const at = (day: string, hm = "10:00") => Date.parse(`${day}T${hm}:00Z`) - SL;
const dayNo = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY);
const NOW = at("2026-12-08", "14:00"); // a Tuesday

test("the word rules are the server's own, letter for letter; the trophies in its order", () => {
  const mine = between(read("../src/mate/rules.ts"), "// ---- copied from convex/lib/appTime.ts, letter for letter ----", "// ---- end of the copy ----");
  const blocks = mine
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  expect(blocks.length).toBe(3);
  const original = read("../../convex/lib/appTime.ts");
  for (const b of blocks) expect(original).toContain(b);
  const order = read("../../convex/lib/family.ts").match(/export const TROPHIES = \[([^\]]+)\]/)![1];
  expect(TROPHY_ORDER.map((t) => `"${t}"`).join(", ")).toBe(order.trim());
});

test("seen: studying with its Stage, online, a classmate's day only; the beat is fresher", () => {
  expect(seenText({ on: true, lv: true, st: 4, at: null, d: null }, NOW)).toBe("Studying · Stage 4");
  expect(seenText({ on: true, lv: false, st: null, at: null, d: null }, NOW)).toBe("Online");
  expect(seenText({ on: false, lv: false, st: null, at: null, d: dayNo("2026-12-07") }, NOW)).toBe("Seen yesterday");
  expect(seenText({ on: false, lv: false, st: null, at: null, d: dayNo("2026-12-08") }, NOW)).toBe("Seen today");
  expect(seenText({ on: false, lv: false, st: null, at: null, d: dayNo("2026-11-20") }, NOW)).toBe("Seen 20 Nov");
  expect(seenText(undefined, NOW)).toBeNull();
  const old = { on: false, lv: false, st: null, at: null, d: dayNo("2026-12-07") };
  expect(seenNow(old, { show: true, on: ["s1"], study: {} }, "s1")).toMatchObject({ on: true, lv: false });
  expect(seenNow(old, { show: true, on: [], study: { s1: 6 } }, "s1")).toMatchObject({ lv: true, st: 6 });
  // The owner's switch off: the beat shows nobody.
  expect(seenNow(old, { show: false, on: ["s1"], study: { s1: 6 } }, "s1")).toMatchObject({ on: false, lv: false });
  expect(seenNow(undefined, null, "s1")).toBeUndefined();
});

test("his places in his grade: this week and all time; the weeks he won", () => {
  const row = (id: string, g: number, xp: number, t: number): RaceRow => ({ id, n: id, g, xp, y: 0, p: 0, t }) as unknown as RaceRow;
  const rows = [row("a", 8, 50, 900), row("b", 8, 80, 300), row("c", 8, 0, 1200), row("d", 9, 999, 5000)];
  expect(placesOf(rows, "a", 8)).toEqual({ week: 2, ever: 2 });
  expect(placesOf(rows, "c", 8)).toEqual({ week: null, ever: 1 });
  expect(placesOf(null, "a", 8)).toEqual({ week: null, ever: null });
  expect(placesOf(rows, "a", null)).toEqual({ week: null, ever: null });
  expect(winsWords({ g: 3, a: 1 })).toBe("👑 3 weeks won · ARISTORA ×1");
  expect(winsWords({ g: 1, a: 0 })).toBe("👑 1 week won");
  expect(winsWords({ g: 0, a: 2 })).toBe("👑 ARISTORA ×2");
  expect(winsWords({ g: 0, a: 0 })).toBeNull();
});

test("the map of 12 weeks: Monday rows, months over their weeks, before his first day, after today", () => {
  const today = dayNo("2026-12-08");
  const h = heatOf({ today, since: dayNo("2026-11-02"), days: [{ d: today, home: 2, cls: 3, xp: 40, in: true }, { d: dayNo("2026-12-01"), home: 1, cls: 0, xp: 10, in: false }] });
  expect(h.weeks).toHaveLength(WEEKS);
  expect(h.weeks.every((w) => w.length === 7)).toBe(true);
  // The first column starts on a Monday, the last holds this week.
  expect(new Date(h.weeks[0][0].d * DAY).getUTCDay()).toBe(1);
  expect(h.weeks[WEEKS - 1].some((c) => c.d === today)).toBe(true);
  const t = h.weeks[WEEKS - 1].find((c) => c.d === today)!;
  expect(t).toMatchObject({ n: 5, lv: 4, in: true, k: "day" });
  expect(h.weeks[WEEKS - 1].find((c) => c.d === today + 1)!.k).toBe("later");
  expect(h.weeks[0][0].k).toBe("pre");
  expect(h.active).toBe(2);
  expect(h.cls).toBe(1);
  // The first week (21 Sep) would name September, but October's 1st is the next week: October only.
  expect(h.months.map((m) => m.m)).toEqual(["2026-10", "2026-11", "2026-12"]);
  expect(isoOf(today)).toBe("2026-12-08");
  expect(heatDayWords({ home: 2, cls: 3, in: true })).toBe("5 Levels · ⌂ 2 at home · in class");
  expect(heatDayWords(undefined)).toBe("No Level");
});

test("study time: this week Monday to Sunday, the last 30 days; minutes and words", () => {
  const today = dayNo("2026-12-08");
  const u = { today, bars: Array.from({ length: 30 }, (_, i) => ({ d: today - 29 + i, ms: 3_600_000, lv: i === 29 ? 45 * 60_000 : 0 })) };
  const w = barsOf(u, "week");
  expect(w.bars.map((b) => b.label)).toEqual(["M", "T", "W", "T", "F", "S", "S"]);
  expect(w.bars[1]).toMatchObject({ min: 45, today: true, later: false });
  expect(w.bars[2].later).toBe(true);
  expect(w.lv).toBe(45 * 60_000);
  expect(w.ms).toBe(2 * 3_600_000);
  const m = barsOf(u, "month");
  expect(m.bars).toHaveLength(30);
  expect(m.bars[29].label).toBe("8");
  expect(m.bars[28].label).toBe("");
  expect(spanWords(85 * 60_000)).toBe("1 h 25 m");
  expect(span(135)).toBe("2 h 15 min");
  expect(span(0)).toBe("1 min");
});

test("a Stage: marks or Levels done, its dates; the questions summed", () => {
  const st = { got: 30, max: 40, levels: 8, done: 2, given: at("2026-11-04"), start: at("2026-11-05"), end: null } as never;
  expect(ringOf(st, true)).toBe(75);
  expect(ringOf(st, false)).toBe(25);
  expect(ringOf({ got: 0, max: 0, levels: 0, done: 0 } as never, true)).toBeNull();
  expect(stageDates(st)).toBe("Given 4 Nov · Started 5 Nov");
  expect(sumQ([{ right: 3, learned: 1, toLearn: 2 }, { right: 1, learned: 0, toLearn: 1 }])).toEqual({ right: 4, learned: 1, toLearn: 3 });
  expect(dayWords(dayNo("2026-12-08"))).toBe("Tue 8 Dec");
  expect(isoWords("2026-11-03")).toBe("Tue 3 Nov");
  expect(dateWords(at("2026-12-08", "23:50"))).toBe("8 Dec");
});
