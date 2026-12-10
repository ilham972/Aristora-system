// A classmate's profile on the phone (8 Dec 2026, native; it was the family app's profile over the app, with its purple
// head: his "please remove that purple color ... every single component ... native"). The web's own words and rules
// (src/family/mate.tsx, profile.tsx, usage.tsx, goat.tsx), pure and tested (mobile/tests/mate.test.ts). The three word
// rules of convex/lib/appTime.ts are copied letter for letter (Metro can't reach files outside mobile/). The numbers
// are the server's (family:mate, online:usage): nothing here decides who sees what.

import type { FamilyProfile } from "../../../convex/family";
import type { Seen } from "../../../convex/online";
import type { DayBar } from "../../../convex/lib/appTime";
import type { Trophy } from "../../../convex/lib/family";
import type { QCounts, StageLine } from "../../../convex/lib/profile";
import { placed, placedEver, type RaceRow } from "../leaderboard/rules";

/**
 * The trophies: names (game words: English), the medal's mark, how to win one (a sentence: Tamil), in the server's
 * order (convex/lib/family.ts TROPHIES; the test checks it). The web's own (src/family/ui.tsx TROPHY).
 */
export const TROPHY: Record<Trophy, { glyph: string; name: string; how: string }> = {
  first: { glyph: "1", name: "First Level", how: "ஒரு Level முடி" },
  streak3: { glyph: "3", name: "3-day streak", how: "3 நாள் தொடர்ந்து ஒரு Level" },
  streak7: { glyph: "7", name: "7-day streak", how: "ஒரு வாரம் முழுதும்" },
  streak30: { glyph: "30", name: "30-day streak", how: "ஒரு மாதம் முழுதும்" },
  perfect: { glyph: "✓", name: "Perfect", how: "ஒரு Level இல் எல்லா XP உம்" },
  perfect5: { glyph: "5✓", name: "5 × Perfect", how: "5 Levels இல் எல்லா XP உம்" },
  world: { glyph: "★", name: "Stage clear", how: "ஒரு Stage முழுதும் முடி" },
  xp100: { glyph: "100", name: "100 XP week", how: "ஒரு வாரத்தில் 100 XP" },
  xp300: { glyph: "300", name: "300 XP week", how: "ஒரு வாரத்தில் 300 XP" },
};
export const TROPHY_ORDER = Object.keys(TROPHY) as Trophy[];

export const DAY_MS = 86_400_000;
const SL_OFFSET_MS = 330 * 60_000;
export const DAY_S = ["M", "T", "W", "T", "F", "S", "S"];
export const DAY_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The map's weeks (profile.tsx WEEKS). */
export const WEEKS = 12;

/** A Sri Lanka day number. */
const slDayNo = (t: number) => Math.floor((t + SL_OFFSET_MS) / DAY_MS);
/** A day number → "2026-11-03", and its weekday (Monday = 0). */
export const isoOf = (d: number) => new Date(d * DAY_MS).toISOString().slice(0, 10);
export const wdOf = (d: number) => (new Date(d * DAY_MS).getUTCDay() + 6) % 7;
/** "Thu 12 Nov". */
export function dayWords(d: number): string {
  const t = new Date(d * DAY_MS);
  return `${DAY_EN[wdOf(d)]} ${t.getUTCDate()} ${MONTH[t.getUTCMonth()]}`;
}
/** "2026-11-03" → "Tue 3 Nov". */
export const isoWords = (iso: string) => dayWords(Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY_MS));
/** A moment → "4 Nov" (Sri Lanka). */
export function dateWords(t: number): string {
  const d = new Date(t + SL_OFFSET_MS);
  return `${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`;
}
/** "2026-11" → "Nov", or "November". */
export const monthName = (m: string, full = false) => (full ? MONTH_FULL : MONTH)[Number(m.slice(5)) - 1];
/** Today's weekday in Sri Lanka (Monday = 0): the week's dots. */
export const todayWd = (now: number) => (new Date(now + SL_OFFSET_MS).getUTCDay() + 6) % 7;
/** Minutes in class → "2 h 15 min" (home.tsx span). */
export function span(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h} h${m ? ` ${m} min` : ""}` : `${Math.max(1, m)} min`;
}
export const firstOf = (name: string) => name.split(" ")[0];

// slDayNo and SL_OFFSET_MS above are the server's own (convex/lib/day.ts); the three word rules below use them.
// ---- copied from convex/lib/appTime.ts, letter for letter ----

export function seenDayWords(day: number | null, now: number): string | null {
  if (day === null) return null;
  const days = slDayNo(now) - day;
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  const d = new Date(day * DAY_MS);
  if (days < 7) return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  return `${d.getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()]}`;
}

export function seenWords(at: number | null, online: boolean, now: number): string | null {
  if (online) return "Online";
  if (at === null) return null;
  const min = Math.max(0, Math.floor((now - at) / 60_000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const days = slDayNo(now) - slDayNo(at);
  if (days === 0) return `${Math.floor(min / 60)} h ago`;
  if (days === 1) return "Yesterday";
  const d = new Date(at + SL_OFFSET_MS);
  if (days < 7) return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  return `${d.getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()]}`;
}

/** "1 h 25 m", "40 m", "0 m": a time on a bar or a sheet. */
export function spanWords(ms: number): string {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${m} m`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} m` : `${m / 60} h`;
}
// ---- end of the copy ----

// ---- the profile's own rules (the web's) ----

/** "Studying · Stage 4", "Online", "Seen yesterday" (a classmate: the day only). usage.tsx seenText. */
export function seenText(s: Seen | undefined, now = Date.now()): string | null {
  if (!s) return null;
  if (s.lv) return s.st ? `Studying · Stage ${s.st}` : "Studying";
  if (s.on) return "Online";
  const w = s.at !== null ? seenWords(s.at, false, now) : seenDayWords(s.d, now);
  return w ? `Seen ${w.toLowerCase() === "today" || w === "Yesterday" || w === "Just now" ? w.toLowerCase() : w}` : null;
}

/** The beat's answer is fresher than the profile's (mate.tsx): online, studying and its Stage. */
export function seenNow(seen: Seen | undefined, live: { show: boolean; on: string[]; study: Record<string, number> } | null, id: string): Seen | undefined {
  if (!seen) return undefined;
  const lv = !!live?.show && id in live.study;
  return { ...seen, on: seen.on || (!!live?.show && live.on.includes(id)), lv: seen.lv || lv, st: (lv ? live!.study[id] : 0) || seen.st };
}

/** His place in his grade this week, and all time (null: not racing, or not in it). */
export function placesOf(rows: RaceRow[] | null | undefined, id: string, grade: number | null): { week: number | null; ever: number | null } {
  if (!rows || grade === null) return { week: null, ever: null };
  const mine = rows.filter((r) => r.g === grade);
  return { week: placed(mine).find((x) => x.r.id === id)?.rank ?? null, ever: placedEver(mine).find((x) => x.r.id === id)?.rank ?? null };
}

/** "👑 3 weeks won · ARISTORA ×1", or null. */
export function winsWords(w: { g: number; a: number }): string | null {
  if (w.g <= 0 && w.a <= 0) return null;
  const g = w.g > 0 ? `${w.g} ${w.g === 1 ? "week" : "weeks"} won` : "";
  return `👑 ${g}${w.g > 0 && w.a > 0 ? " · " : ""}${w.a > 0 ? `ARISTORA ×${w.a}` : ""}`;
}

export const sumQ = (xs: QCounts[]): QCounts =>
  xs.reduce((a, x) => ({ right: a.right + x.right, learned: a.learned + x.learned, toLearn: a.toLearn + x.toLearn }), { right: 0, learned: 0, toLearn: 0 });

/** His marks in a Stage (null before a marked Level). later.ts pctOf. */
export const pctOf = (s: Pick<StageLine, "got" | "max">) => (s.max > 0 ? Math.round((s.got / s.max) * 100) : null);
/** A Stage's ring: his marks, or (marks off: the owner's switch) the share of its Levels done. */
export const ringOf = (s: StageLine, marks: boolean): number | null => (marks ? pctOf(s) : s.levels ? Math.round((s.done / s.levels) * 100) : null);

/** "Given 4 Nov · Started 5 Nov · Finished 9 Nov" (only what happened). */
export function stageDates(s: Pick<StageLine, "given" | "start" | "end">): string {
  return [s.given !== null ? `Given ${dateWords(s.given)}` : "", s.start !== null ? `Started ${dateWords(s.start)}` : "", s.end !== null ? `Finished ${dateWords(s.end)}` : ""].filter(Boolean).join(" · ");
}

// ---- the map of 12 weeks (profile.tsx HeatMap) ----

export type Cell = {
  d: number;
  /** Levels that day (at home and in class), its shade 0–4, came to class. */
  n: number;
  lv: 0 | 1 | 2 | 3 | 4;
  in: boolean;
  /** "day" (tap it), "pre" (before his first day: a faint dot), "later" (after today: nothing). */
  k: "day" | "pre" | "later";
};
export type Heat = { weeks: Cell[][]; months: { w: number; m: string }[]; active: number; cls: number };

export function heatOf(p: Pick<FamilyProfile, "today" | "since" | "days">): Heat {
  const by = new Map(p.days.map((x) => [x.d, x]));
  const first = p.today - wdOf(p.today) - (WEEKS - 1) * 7;
  const since = p.since ?? p.today;
  const months: { w: number; m: string }[] = [];
  const weeks: Cell[][] = [];
  for (let w = 0; w < WEEKS; w++) {
    const days = Array.from({ length: 7 }, (_, i) => first + w * 7 + i);
    // A month's name over the week its 1st is in; the first week names its month only if the next 1st is far.
    const firstOfMonth = days.find((d) => isoOf(d).endsWith("-01"));
    if (firstOfMonth !== undefined) {
      if (months.length && w - months[months.length - 1].w < 3) months.pop();
      months.push({ w, m: isoOf(firstOfMonth).slice(0, 7) });
    } else if (w === 0) months.push({ w, m: isoOf(days[0]).slice(0, 7) });
    weeks.push(
      days.map((d) => {
        const x = by.get(d);
        const n = x ? x.home + x.cls : 0;
        return { d, n, lv: Math.min(n, 4) as Cell["lv"], in: !!x?.in, k: d > p.today ? "later" : d < since ? "pre" : "day" };
      }),
    );
  }
  return { weeks, months, active: p.days.filter((x) => x.home + x.cls > 0).length, cls: p.days.filter((x) => x.in).length };
}

/** The selected day's line under the map: "3 Levels · ⌂ 2 at home · in class". */
export function heatDayWords(x: { home: number; cls: number; in: boolean } | undefined): string {
  const n = x ? x.home + x.cls : 0;
  return `${n ? `${n} Level${n > 1 ? "s" : ""}` : "No Level"}${x?.home ? ` · ⌂ ${x.home} at home` : ""}${x?.in ? " · in class" : ""}`;
}

// ---- study time (usage.tsx UsageCard): minutes inside Levels, by week or month ----

export type Bar = { d: number; min: number; label: string; today: boolean; later: boolean };

/** This week (Monday to Sunday: the days ahead empty) or the last 30 days; and the time in Levels and in the app. */
export function barsOf(u: { today: number; bars: DayBar[] }, view: "week" | "month"): { bars: Bar[]; lv: number; ms: number } {
  const t = u.today;
  const mon = t - wdOf(t);
  const list = view === "week" ? Array.from({ length: 7 }, (_, i) => u.bars.find((b) => b.d === mon + i) ?? { d: mon + i, ms: 0, lv: 0 }) : u.bars;
  return {
    bars: list.map((b) => ({
      d: b.d,
      min: Math.round(b.lv / 60_000),
      label: view === "week" ? DAY_S[wdOf(b.d)] : b.d === t || (t - b.d) % 7 === 0 ? String(new Date(b.d * DAY_MS).getUTCDate()) : "",
      today: b.d === t,
      later: b.d > t,
    })),
    lv: list.reduce((a, b) => a + b.lv, 0),
    ms: list.reduce((a, b) => a + b.ms, 0),
  };
}
