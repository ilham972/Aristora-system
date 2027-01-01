// The Print page's sums and words (31 Dec 2026, src/printPage.tsx), from what the server sends (convex/sheets.ts `print`) and
// the rules everyone shares (convex/lib/sheets.ts). No screen here: tests/printData.test.ts reads it.

import { DAY_MS } from "../convex/lib/day";
import {
  byRack,
  costOfList,
  COPIES_MOST,
  KIND_PAGES,
  papersIn,
  printList,
  rackOf,
  roadEnds,
  roadOf,
  sheetKey,
  sheetName,
  sheetPill,
  unitName,
  versionOf,
  type ClassKind,
  type PrintLine,
  type Rack,
  type RoadEnd,
  type Step,
} from "../convex/lib/sheets";
import type { PrintBoard, PrintKid } from "../convex/sheets";

export type PrintUnit = PrintBoard["units"][number];

/** A student's units: those of his grade with sheets (Grades 10 and 11: the O/L topics too), and the one he is in. */
export function unitsOfKid(d: Pick<PrintBoard, "units">, k: Pick<PrintKid, "grade" | "at">): PrintUnit[] {
  return d.units.filter((u) => u.u === k.at?.u || u.grade === k.grade || (u.grade === 12 && k.grade >= 10));
}

/**
 * The last class ran on paper, or half of it: of the students who came and went home again, how many nobody tapped on the
 * Halls page. The list can't know their next sheet before they are put right (null: it knows enough). One or two who sat
 * with one sheet the whole class need no tap: three of them, and a quarter of the class, is another story.
 */
export function untapped(d: Pick<PrintBoard, "kids" | "day" | "units">): { none: number; came: number } | null {
  const came = d.kids.filter((k) => d.day !== null && k.day === d.day && !k.here && unitsOfKid(d, k).length > 0);
  const none = came.filter((k) => !k.done).length;
  return none >= 3 && none * 4 >= came.length ? { none, came: came.length } : null;
}

/** Is a copy on paper this sheet still, or another one by now (convex/lib/sheets.ts `versionOf`)? */
function goodCopy(d: Pick<PrintBoard, "units">): (x: { u: string; k: ClassKind; s: number; v: number }) => boolean {
  const by = new Map(d.units.map((u) => [u.u, u]));
  return (x) => by.has(x.u) && versionOf(by.get(x.u)!, x) === x.v;
}

/** Good copies in the racks now, and copies at the shop, by sheet. */
export function stockOf(d: Pick<PrintBoard, "units" | "rack" | "shop">): { have: (key: string) => number; coming: (key: string) => number } {
  const good = goodCopy(d);
  const have = new Map(d.rack.filter(good).map((r) => [sheetKey(r.u, r), r.have]));
  const coming = new Map<string, number>();
  for (const p of d.shop) for (const x of p.items) if (good(x)) coming.set(sheetKey(x.u, x), (coming.get(sheetKey(x.u, x)) ?? 0) + x.n - (x.t ?? 0));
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

/** The list as it stands on the screen: his − and + on top of what the app counted. Of a unit that can't be printed now: none. */
export const copiesOf = (l: Pick<PrintLine, "key" | "n"> & { u: Pick<PrintLine["u"], "miss"> }, more: Record<string, number>) => (l.u.miss ? 0 : Math.min(COPIES_MOST, Math.max(0, l.n + (more[l.key] ?? 0))));
export type ToSend = { u: string; k: ClassKind; s: number; n: number };
/** The sheets that go to the shop. */
export function toSend(lines: readonly PrintLine[], more: Record<string, number>): ToSend[] {
  return lines.map((l) => ({ u: l.u.u, k: l.k, s: l.s, n: copiesOf(l, more) })).filter((x) => x.n > 0);
}

// ---------------------------------------------------------------- the sheets' own files (convex/lib/sheetMade.ts)

type Files = Pick<PrintBoard, "files">;
/** One copy's pages; `about` = its file was never made yet: the number may still change. */
export const pagesOf = (d: Files, key: string, k: ClassKind): { pages: number; about: boolean } => ({ pages: d.files[key]?.pages ?? KIND_PAGES[k], about: d.files[key]?.about ?? !d.files[key] });
/** Copies, papers and rupees of what goes to the shop; `about` = a sheet of it was never made yet. */
export function sumOf(d: Files & Pick<PrintBoard, "paper">, items: readonly ToSend[]) {
  const list = items.map((x) => ({ n: x.n, ...pagesOf(d, sheetKey(x.u, x), x.k) }));
  return { ...costOfList(list, d.paper), about: list.some((x) => x.about) };
}
/** Papers of so many copies of one line, as the page says it: "30 papers · Rs 210", "about 30 papers · Rs 210". */
export function paperWords(d: Files & Pick<PrintBoard, "paper">, l: Pick<PrintLine, "key" | "k">, n: number, rs: (n: number) => string): string {
  const { pages, about } = pagesOf(d, l.key, l.k);
  const papers = n * papersIn(pages);
  return `${about ? "about " : ""}${papersN(papers)} · ${rs(papers * d.paper)}`;
}

/** Where the files of a list stand: how many are made, which nobody makes yet, which could not be made and why. */
export function filesOfList(d: Files & Pick<PrintBoard, "units">, items: readonly ToSend[]): { ok: number; todo: ToSend[]; failed: { item: ToSend; name: string; err: string }[] } {
  const at = (x: ToSend) => d.files[sheetKey(x.u, x)];
  const unit = (x: ToSend) => d.units.find((u) => u.u === x.u)!;
  return {
    ok: items.filter((x) => at(x)?.st === "ok").length,
    todo: items.filter((x) => at(x)?.st === "none"),
    failed: items.filter((x) => at(x)?.st === "failed").map((x) => ({ item: x, name: sheetName(unit(x), x), err: at(x).err ?? "" })),
  };
}
/** "7·05·3 P couldn't be made: …": the sheets with the same reason together, a reason a sentence. */
export function failedWords(failed: readonly { name: string; err: string }[]): string {
  const by = new Map<string, string[]>();
  for (const x of failed) by.set(x.err, [...(by.get(x.err) ?? []), x.name]);
  return [...by].map(([err, names]) => `${fewNames(names)} couldn't be made: ${err}.`).join(" ");
}
/** While the shop's file is being made: "Making 3 of 12 sheets …", then the copies are put together. */
export const makingWords = (ok: number, all: number) => (ok < all ? `Making ${ok + 1} of ${all} ${all === 1 ? "sheet" : "sheets"} …` : "Putting all the copies into one file …");

const sheetsN = (n: number) => `${n} ${n === 1 ? "copy" : "copies"}`;
const papersN = (n: number) => `${n} ${n === 1 ? "paper" : "papers"}`;
/** "87 copies, 120 papers": on the pad, the shop's card, the last prints ("about", while a sheet was never made yet). */
export const amountWords = (x: { copies: number; papers: number; about?: boolean }) => `${sheetsN(x.copies)}, ${x.about ? "about " : ""}${papersN(x.papers)}`;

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
 * the last one with sheets, in the syllabus (null: that was the last of its grade); `miss` = what it still lacks, when it has
 * begun ("Skill 4 has no theory sheet yet").
 */
export function endWords(e: RoadEnd, next: { no: string; ta: string; miss?: string } | null): { head: string; who: string } {
  const head = next
    ? `Grade ${e.grade}: Unit ${next.no} (${next.ta}) ${next.miss ? `is not ready: ${next.miss}.` : "has no sheets yet."}`
    : e.after
      ? `Grade ${e.grade}: no unit with sheets after ${unitName(e.after)}.`
      : `Grade ${e.grade}: no unit has its sheets yet.`;
  return { head, who: `${e.kids.length} ${e.kids.length === 1 ? "student gets" : "students get"} there: ${whoWords(e.kids)}.` };
}

/**
 * The unit to make next for students at this end: of those of the grade after the last one with sheets, the first that has
 * begun (its skills are on Teach: `soon` says what it lacks), else the first in the syllabus.
 */
export function unitToMake<T extends { _id: string; grade: number; term: number; order: number }>(e: RoadEnd, all: readonly T[], units: readonly PrintUnit[], soon: PrintBoard["soon"] = {}): T | null {
  const place = (u: T) => (u.term || 99) * 1000 + u.order;
  const grade = e.after?.grade ?? e.grade;
  const has = new Set(units.map((u) => u.u));
  const from = e.after ? e.after.order : -1;
  const left = all.filter((u) => u.grade === grade && !has.has(u._id) && place(u) > from).sort((a, b) => place(a) - place(b));
  return left.find((u) => soon[u._id]) ?? left[0] ?? null;
}

// ---------------------------------------------------------------- the racks

export type Slot = { key: string; u: string; k: ClassKind; s: number; have: number; cAt: number | null; cBy: string | null };
/** A unit's slots in one rack, in their order. */
export function slotsOf(d: Pick<PrintBoard, "rack">, u: PrintUnit, rack: Rack): Slot[] {
  return roadOf(u.n, u.mix)
    .filter((r) => rackOf(r.k) === rack)
    .sort(byRack(() => 0))
    .map((r) => {
      const row = d.rack.find((x) => x.u === u.u && x.k === r.k && x.s === r.s && x.v === versionOf(u, r));
      return { key: sheetKey(u.u, r), u: u.u, k: r.k, s: r.s, have: row?.have ?? 0, cAt: row?.cAt ?? null, cBy: row?.cBy ?? null };
    });
}

/** Copies in the racks that are another sheet by now, by unit: which ones, and why they must be thrown away. */
export function oldCopies(d: Pick<PrintBoard, "units" | "rack">): { u: string; n: number; names: string; why: string }[] {
  const good = goodCopy(d);
  const by = new Map<string, Map<string, { k: ClassKind; s: number; n: number }>>();
  for (const r of d.rack) {
    if (r.have <= 0 || good(r)) continue;
    const of = by.get(r.u) ?? new Map();
    by.set(r.u, of.set(sheetPill(r), { k: r.k, s: r.s, n: (of.get(sheetPill(r))?.n ?? 0) + r.have }));
  }
  return [...by].map(([u, of]) => {
    const list = [...of.values()].sort(byRack(() => 0));
    return {
      u,
      n: list.reduce((a, x) => a + x.n, 0),
      names: list.map(sheetPill).join(", "),
      why: !d.units.some((x) => x.u === u)
        ? "This unit is not in the halls any more."
        : list.every((x) => x.k === "T")
          ? "On Teach another skill stands in their place now."
          : "The question book was made again since they were printed: other questions, or other numbers.",
    };
  });
}

/** The units whose racks matter now: any copies in them, or a student on them; the others wait behind a button. */
export function racksInUse(d: PrintBoard): { now: PrintUnit[]; others: PrintUnit[] } {
  const need = new Set(listOf(d).map((l) => l.u.u));
  const good = goodCopy(d);
  const on = (u: PrintUnit) => need.has(u.u) || d.kids.some((k) => k.at?.u === u.u) || d.rack.some((r) => r.u === u.u && good(r) && r.have > 0);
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
