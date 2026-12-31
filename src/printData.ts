// The Print page's sums and words (31 Dec 2026, src/printPage.tsx), from what the server sends (convex/sheets.ts `print`) and
// the rules everyone shares (convex/lib/sheets.ts). No screen here: tests/printData.test.ts reads it.

import { DAY_MS } from "../convex/lib/day";
import {
  byRack,
  costOfList,
  COPIES_MOST,
  KIND_NAMES,
  placeOn,
  printList,
  rackOf,
  roadEnds,
  roadOf,
  sheetKey,
  sheetName,
  type ClassKind,
  type PrintLine,
  type Rack,
  type RoadEnd,
  type Step,
} from "../convex/lib/sheets";
import type { PrintBoard, PrintKid } from "../convex/sheets";

export type PrintUnit = PrintBoard["units"][number];

const byName = (a: PrintKid, b: PrintKid) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** The units on a student's pad: those of his grade with sheets (Grades 10 and 11: the O/L topics too), and the one he is in. */
export function unitsOfKid(d: Pick<PrintBoard, "units">, k: Pick<PrintKid, "grade" | "at">): PrintUnit[] {
  return d.units.filter((u) => u.u === k.at?.u || u.grade === k.grade || (u.grade === 12 && k.grade >= 10));
}

/** His next sheet is one the unit has no more (a new version with fewer skills): it must be tapped again. */
export function offRoad(d: Pick<PrintBoard, "units">, k: Pick<PrintKid, "at">): boolean {
  const u = k.at ? d.units.find((x) => x.u === k.at!.u) : undefined;
  return !!u && placeOn(u.n, k.at!) < 0;
}
/** A folder still to tap: not tapped since his class (or his sheet is gone), and his grade has sheets to tap. */
export const toTap = (d: Pick<PrintBoard, "units">, k: PrintKid) => (!k.done || offRoad(d, k)) && unitsOfKid(d, k).length > 0;

/** The folders: those of the open class (A–Z: names never move), then everyone else of this class (new ones too). */
export function foldersOf(d: Pick<PrintBoard, "kids" | "day" | "units">): { now: PrintKid[]; rest: PrintKid[]; left: number } {
  const now = d.kids.filter((k) => d.day !== null && k.day === d.day).sort(byName);
  const rest = d.kids.filter((k) => !now.includes(k)).sort(byName);
  return { now, rest, left: now.filter((k) => toTap(d, k)).length };
}

/** The next folder to tap after this one: the first not tapped yet, going on A–Z from him (null: all are done). */
export function nextFolder(d: Pick<PrintBoard, "units">, now: readonly PrintKid[], after: string | null): string | null {
  const at = now.findIndex((k) => k.id === after);
  const round = [...now.slice(at + 1), ...now.slice(0, at + 1)];
  return round.find((k) => toTap(d, k) && k.id !== after)?.id ?? null;
}

/** The unit his pad opens on: the one he is in; finished or new = the first of his he hasn't had; else the last. */
export function unitFor(units: readonly PrintUnit[], k: Pick<PrintKid, "at" | "had">): PrintUnit | null {
  const at = units.find((u) => u.u === k.at?.u);
  if (at && k.at!.k !== "N") return at;
  return units.find((u) => u.u !== at?.u && !k.had.includes(u.u)) ?? at ?? units[units.length - 1] ?? null;
}

/** "4 T", "C", "✓": his next sheet on his pill, as its printed name has it (skill, then letter). */
export function stepShort(at: Step | null): string {
  if (!at) return "";
  return at.k === "N" ? "unit ✓" : at.s ? `${at.s} ${at.k}` : at.k;
}

/** "next: 7·05·4 T1", "new: he starts with the skill check": beside his name on the pad. */
export function stepWords(d: Pick<PrintBoard, "units">, k: Pick<PrintKid, "at" | "grade">): string {
  if (!k.at) return unitsOfKid(d, k).length ? "new: he starts with the skill check" : "no sheets for his grade yet";
  const u = d.units.find((x) => x.u === k.at!.u);
  if (!u) return "his unit's sheets are not in the app any more";
  if (offRoad(d, k)) return `version ${u.v} has no skill ${k.at.s}: tap his next sheet`;
  if (k.at.k === "N") return `${sheetName(u, { k: "U", s: 0 }, u.v).split(" ")[0]} is finished: the next unit`;
  return `next: ${sheetName(u, k.at as { k: ClassKind; s: number }, u.v)}`;
}

/** Copies in the racks now of the versions in use, and copies at the shop, by sheet. */
export function stockOf(d: Pick<PrintBoard, "units" | "rack" | "shop">): { have: (key: string) => number; coming: (key: string) => number } {
  const live = new Map(d.units.map((u) => [u.u, u.v]));
  const have = new Map(d.rack.filter((r) => live.get(r.u) === r.v).map((r) => [sheetKey(r.u, r), r.have]));
  const coming = new Map<string, number>();
  for (const p of d.shop) for (const x of p.items) if (live.get(x.u) === x.v) coming.set(sheetKey(x.u, x), (coming.get(sheetKey(x.u, x)) ?? 0) + x.n - (x.t ?? 0));
  return { have: (k) => have.get(k) ?? 0, coming: (k) => coming.get(k) ?? 0 };
}

/** What to print for the next class, sheet by sheet, in the racks' order. */
export function listOf(d: PrintBoard): PrintLine[] {
  const { have, coming } = stockOf(d);
  return printList(d.kids.filter((k) => k.counted), d.units, have, coming);
}

/**
 * A print still "at the shop": "used" = students have copies that only it had, so it is back and Printed was forgotten (its
 * bill is not in the books); "ask" = a class has been since it was sent; null = as it should be.
 */
export function forgotten(d: Pick<PrintBoard, "day">, p: Pick<PrintBoard["shop"][number], "items" | "sentAt">, dayOf: (at: number) => string): "used" | "ask" | null {
  if (p.items.some((x) => (x.t ?? 0) > 0)) return "used";
  return p.sentAt !== null && d.day !== null && d.day > dayOf(p.sentAt) ? "ask" : null;
}
/** The copies of a print that students have already. */
export const gotOf = (p: Pick<PrintBoard["shop"][number], "items">) => p.items.reduce((a, x) => a + (x.t ?? 0), 0);

/** The list as it stands on the screen: his − and + on top of what the app counted. */
export const copiesOf = (l: Pick<PrintLine, "key" | "n">, more: Record<string, number>) => Math.min(COPIES_MOST, Math.max(0, l.n + (more[l.key] ?? 0)));
/** The sheets that go to the shop. */
export function toSend(lines: readonly PrintLine[], more: Record<string, number>): { u: string; k: ClassKind; s: number; n: number }[] {
  return lines.map((l) => ({ u: l.u.u, k: l.k, s: l.s, n: copiesOf(l, more) })).filter((x) => x.n > 0);
}
export const sumOf = (items: readonly { k: ClassKind; n: number }[], paper: number) => costOfList(items, paper);

const sheetsN = (n: number) => `${n} ${n === 1 ? "copy" : "copies"}`;
const papersN = (n: number) => `${n} ${n === 1 ? "paper" : "papers"}`;
/** "87 copies, 120 papers": on the pad, the shop's card, the last prints. */
export const amountWords = (x: { copies: number; papers: number }) => `${sheetsN(x.copies)}, ${papersN(x.papers)}`;

/** Where the sheets end, for the ones the list counts. */
export const endsOf = (d: PrintBoard): RoadEnd[] => roadEnds(d.kids.filter((k) => k.counted), d.units);

/** "Hana now, Kumar and Raj in the next class, 12 in 3 classes": who stands without sheets, and when (soonest first). */
export function whoWords(kids: readonly { name: string; classes: number }[]): string {
  const when = (c: number) => (c <= 0 ? "now" : c === 1 ? "in the next class" : `in ${c} classes`);
  const by = new Map<number, string[]>();
  for (const k of kids) by.set(Math.max(0, k.classes), [...(by.get(Math.max(0, k.classes)) ?? []), k.name]);
  return [...by].map(([c, names]) => `${names.length <= 2 ? names.join(" and ") : by.size === 1 ? "all" : names.length} ${when(c)}`).join(", ");
}
/** "Asha, Bala, Deepa and 12 more": a list of names that stays short. */
export function fewNames(names: readonly string[], most = 3): string {
  return names.length <= most + 1 ? names.join(", ") : `${names.slice(0, most).join(", ")} and ${names.length - most} more`;
}
/** "today's class", "yesterday's class", "the class of Fri 15 Jan" (`day` in words, as the pages say it). */
export const classWords = (day: string) => (/^(today|yesterday)$/i.test(day) ? `${day.toLowerCase()}'s class` : `the class of ${day}`);

/**
 * The red line where the sheets end: which unit must be made, how many students get there and when. `next` = the unit after
 * the last one with sheets, in the syllabus (null: that was the last of its grade).
 */
export function endWords(e: RoadEnd, next: { no: string; ta: string } | null): { head: string; who: string } {
  const head = next
    ? `Grade ${e.grade}: Unit ${next.no} (${next.ta}) has no sheets yet.`
    : e.after
      ? `Grade ${e.grade}: no unit with sheets after ${sheetName(e.after, { k: "U", s: 0 }, e.after.v).split(" ")[0]}.`
      : `Grade ${e.grade}: no unit has its sheets yet.`;
  return { head, who: `${e.kids.length} ${e.kids.length === 1 ? "student gets" : "students get"} there: ${whoWords(e.kids)}.` };
}

/** The unit to make next for students at this end: the first of the grade, after the last one with sheets, that has none. */
export function unitToMake<T extends { _id: string; grade: number; term: number; order: number }>(e: RoadEnd, all: readonly T[], units: readonly PrintUnit[]): T | null {
  const place = (u: T) => (u.term || 99) * 1000 + u.order;
  const grade = e.after?.grade ?? e.grade;
  const has = new Set(units.map((u) => u.u));
  const from = e.after ? e.after.order : -1;
  return all.filter((u) => u.grade === grade && !has.has(u._id) && place(u) > from).sort((a, b) => place(a) - place(b))[0] ?? null;
}

// ---------------------------------------------------------------- the racks

export type Slot = { key: string; u: string; k: ClassKind; s: number; have: number; cAt: number | null; cBy: string | null };
/** A unit's slots in one rack, in their order. */
export function slotsOf(d: Pick<PrintBoard, "rack">, u: PrintUnit, rack: Rack): Slot[] {
  return roadOf(u.n)
    .filter((r) => rackOf(r.k) === rack)
    .sort(byRack(() => 0))
    .map((r) => {
      const row = d.rack.find((x) => x.u === u.u && x.v === u.v && x.k === r.k && x.s === r.s);
      return { key: sheetKey(u.u, r), u: u.u, k: r.k, s: r.s, have: row?.have ?? 0, cAt: row?.cAt ?? null, cBy: row?.cBy ?? null };
    });
}

/** Copies of versions that are not in use any more, by unit: to be thrown away. */
export function oldCopies(d: Pick<PrintBoard, "units" | "rack">): { u: string; n: number; v: number[]; now: number | null }[] {
  const live = new Map(d.units.map((u) => [u.u, u.v]));
  const by = new Map<string, { u: string; n: number; v: number[]; now: number | null }>();
  for (const r of d.rack) {
    if (r.have <= 0 || live.get(r.u) === r.v) continue;
    const x = by.get(r.u) ?? { u: r.u, n: 0, v: [], now: live.get(r.u) ?? null };
    x.n += r.have;
    if (!x.v.includes(r.v)) x.v.push(r.v);
    by.set(r.u, x);
  }
  return [...by.values()].map((x) => ({ ...x, v: x.v.sort((a, b) => a - b) }));
}

/** The units whose racks matter now: any copies in them, or a student on them; the others wait behind a button. */
export function racksInUse(d: PrintBoard): { now: PrintUnit[]; others: PrintUnit[] } {
  const need = new Set(listOf(d).map((l) => l.u.u));
  const on = (u: PrintUnit) => need.has(u.u) || d.kids.some((k) => k.at?.u === u.u) || d.rack.some((r) => r.u === u.u && r.v === u.v && r.have > 0);
  return { now: d.units.filter(on), others: d.units.filter((u) => !on(u)) };
}

const dayNo = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
/**
 * When the racks were last counted, and whether it is time: on Monday (his SOP), or when a week has gone by without a
 * count. Nothing in the racks: nothing to count.
 */
export function countState(d: Pick<PrintBoard, "rack" | "today">, dayOf: (at: number) => string): { last: { day: string; by: string | null } | null; due: boolean } {
  const rows = d.rack.filter((r) => r.cAt !== null).sort((a, b) => b.cAt! - a.cAt!);
  const last = rows[0] ? { day: dayOf(rows[0].cAt!), by: rows[0].cBy } : null;
  if (!d.rack.some((r) => r.have > 0)) return { last, due: false };
  const monday = new Date(`${d.today}T00:00:00Z`).getUTCDay() === 1;
  return { last, due: (monday && last?.day !== d.today) || (!!last && dayNo(d.today) - dayNo(last.day) > 7) };
}

/** "Theory sheet, skill 4": a sheet in words, for a button only a screen reader or a test reads. */
export const refWords = (r: { k: string; s: number }) => (r.k === "N" ? "The unit is finished" : `${KIND_NAMES[r.k as ClassKind]}${r.s ? `, skill ${r.s}` : ""}`);
