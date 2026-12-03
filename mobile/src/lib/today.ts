// Home's words for today's class and his goal, from what the server sent (family:classes, family:me). Pure, so the
// tests can check every case; the same rules as the family app's Home (src/family/home.tsx TodayCard, next.tsx
// nextPlay). Days and times are Sri Lanka's (Asia/Colombo, UTC+5:30), as on every ARISTORA screen.

import type { FamilyClasses, FamilyMe } from "../../../convex/family";
import type { World } from "../../../convex/lib/family";

export type { FamilyClasses, FamilyMe, World };

const SL = 330 * 60_000;
const DAY = 86_400_000;
/** Days in English, as every phone and calendar shows them (his ask, 4 Nov 2026). */
export const DAY_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Sri Lanka now: the date, minutes after midnight, the weekday (Monday = 0). */
export function slNow(now: number) {
  const d = new Date(now + SL);
  return { day: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes(), wd: (d.getUTCDay() + 6) % 7 };
}
/** Minutes after midnight → "3:30 PM". */
export function clock(min: number): string {
  const h = Math.floor(min / 60) % 24;
  return `${((h + 11) % 12) + 1}:${String(min % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
/** A moment → its time of day in Sri Lanka. */
export const timeOf = (t: number) => clock(Math.floor(((((t + SL) % DAY) + DAY) % DAY) / 60_000));
/** "2 h 10 min" */
export function span(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h} h${m ? ` ${m} min` : ""}` : `${Math.max(1, m)} min`;
}

export type TodayLine = { line: string; note: string | null; live: boolean };

/** Today's class: in class now, today's (done), when it starts, on now, or the next one (his usual days first). */
export function todayLine(cls: FamilyClasses | null, now: number): TodayLine | null {
  if (!cls) return null;
  const t = slNow(now);
  const hours = cls.hours ?? [];
  const h = hours[t.wd] ?? null;
  const came = cls.week?.[t.wd];
  if (cls.inClass) return { line: "In class now", note: `since ${timeOf(cls.inClass)}${h ? ` · till ${clock(h.to)}` : ""}`, live: true };
  if (came?.inAt) return { line: "Today's class ✓", note: `${timeOf(came.inAt)} – ${came.outAt ? timeOf(came.outAt) : "…"}`, live: false };
  if (h && t.min < h.from) return { line: `Today ${clock(h.from)} – ${clock(h.to)}`, note: `in ${span(h.from - t.min)}`, live: false };
  if (h && t.min < h.to) return { line: "Class is on now", note: `till ${clock(h.to)}`, live: false };
  const usual = cls.usual ?? [];
  for (const pass of [true, false]) {
    for (let k = 1; k <= 7; k++) {
      const wd = (t.wd + k) % 7;
      const x = hours[wd];
      if (x && (!pass || usual.includes(wd))) {
        return { line: `Next class: ${k === 1 ? "Tomorrow" : DAY_EN[wd]}`, note: `${clock(x.from)} – ${clock(x.to)}`, live: false };
      }
    }
  }
  return null;
}

/** Levels handed in or marked (the road's dashes). */
export const levelsDone = (w: World) => w.levels.filter((l) => l.s !== "play" && l.s !== "later").length;

/** His Stage now (the teachers' "book now"), as Home's today card shows it. */
export const stageNow = (me: FamilyMe | null): World | null => me?.worlds.find((w) => w.now) ?? null;

/** The Level he plays next (the family app's Continue): his Stage now, then the newest given, then map order. */
export function nextPlay(me: FamilyMe | null): { world: World; n: number; d: number | string } | null {
  if (!me) return null;
  const ws = [...me.worlds].sort((a, b) => Number(b.now) - Number(a.now) || (b.given ?? 0) - (a.given ?? 0));
  for (const w of ws) {
    const l = w.book && w.open && w.phone ? w.levels.find((x) => x.s === "play") : undefined;
    if (l) return { world: w, n: l.n, d: l.nm ?? l.d ?? l.n };
  }
  return null;
}

/** The first name only (students: first name and initial; the app says hello by the first). */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** Late in the day (6 PM in Sri Lanka) with a flame to keep and no Level yet: the flame is at risk. */
export function flameAtRisk(streak: { days: number; today: boolean } | undefined, now: number): boolean {
  const h = new Date(now + SL).getUTCHours();
  return !!streak && !streak.today && streak.days > 0 && h >= 18;
}
