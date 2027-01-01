// The sheets of the class of two halls (31 Dec 2026, the founder: "SOP is right, but now we have to build a system in the
// app"; his road of the same evening: "a last sheet, Mixed", no skill check, no unit test). Every student learns alone from
// sheets of paper, each at his own speed: for each skill of a unit a theory sheet (T) and a practice sheet (P), and at the
// unit's end one sheet with the questions that need several skills: Mixed (M). Nothing is printed at the centre: the app
// says what to print, the printing shop prints one file (src/printPage.tsx).
// - Nothing is uploaded: the theory sheet is the app's own (convex/lib/theory.ts), the practice sheet **is** that skill's level
//   of the unit's question book, the Mixed sheet its last level (convex/lib/planBook.ts cuts the book from Teach's list).
// - A unit is in the halls and on the print list once its three are one list (convex/lib/sheetUnits.ts keeps that by itself,
//   one small row a unit). Its version `v` is the cut's own stamp: the book cut again = the practice copies in the racks are old
//   ones; the theory copies stay good as long as their skill is the same one (`versionOf`).
// - A sheet's name is printed on it: "7·05·3 T" = Grade 7, Unit 5, skill 3, theory sheet; "7·05 Mixed".
// - What to print (`printList`, his SOP; run on 15 students for 24 classes in the computer first): for every student who
//   may come, his usual number of sheets in a class + 2, counted from the next sheet he gets, less what the racks hold.
// Pure: the server, the phones and the tests read the same rules.

import { gradeName, OL } from "./syllabus";

/** The sheets of a unit: T and P a skill, M the unit's last one. Each is printed for a class and counted in a rack. */
export const SHEET_KINDS = ["T", "P", "M"] as const;
export type ClassKind = (typeof SHEET_KINDS)[number];
/** The next sheet he gets; N = he has finished the unit: the next one. */
export type StepKind = ClassKind | "N";

export const KIND_NAMES: Record<ClassKind, string> = { T: "Theory sheet", P: "Practice sheet", M: "Mixed sheet" };
/** Pages a sheet usually has: what the Print page says ("about") until its file was made once (convex/lib/sheetMade.ts). */
export const KIND_PAGES: Record<ClassKind, number> = { T: 4, P: 2, M: 2 };

export const isClassKind = (k: unknown): k is ClassKind => k === "T" || k === "P" || k === "M";
/** A theory or a practice sheet: one a skill. (M is the whole unit's: its skill is 0.) */
export const bySkill = (k: string) => k === "T" || k === "P";
/** Papers (both sides) of so many pages. */
export const papersIn = (pages: number) => Math.ceil(Math.max(0, pages) / 2);

/** How long a unit's road is: its skills, and whether its question book has a Mixed level. */
export type Road = { n: number; mix: boolean };
/** His road through a unit of n skills: T1 P1 T2 P2 …, then Mixed when there is one. */
export function roadOf(n: number, mix: boolean): { k: ClassKind; s: number }[] {
  const out: { k: ClassKind; s: number }[] = [];
  for (let s = 1; s <= n; s++) out.push({ k: "T", s }, { k: "P", s });
  return mix ? [...out, { k: "M", s: 0 }] : out;
}

/** Is this one of this unit's sheets? */
export const refOk = (r: { k: string; s: number }, u: Road) => (bySkill(r.k) ? Number.isInteger(r.s) && r.s >= 1 && r.s <= u.n : r.k === "M" && r.s === 0 && u.mix);

const unitNo = (code: string) => (code.replace(/\D/g, "") || code).padStart(2, "0");
/** "7·05": a unit as its sheets say it. */
export const unitName = (unit: { grade: number; code: string }): string => `${gradeName(unit.grade)}·${unitNo(unit.code)}`;
/** "7·05·3 T", "7·05·3 P", "7·05 Mixed": the name printed on the sheet. */
export const sheetName = (unit: { grade: number; code: string }, r: { k: string; s: number }): string => (r.k === "M" ? `${unitName(unit)} Mixed` : `${unitName(unit)}·${r.s} ${r.k}`);
/** "T3", "P3", "Mixed": on a pill. */
export const sheetPill = (r: { k: string; s: number }): string => (r.k === "M" ? "Mixed" : `${r.k}${r.s}`);
export const sheetKey = (u: string, r: { k: string; s: number }) => `${u}:${r.k}:${r.s}`;

/** A word as a number (FNV-1a): the same words give the same number. */
export function markOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/**
 * Which copies on paper are this sheet still: a rack's row and a print's line keep this number, another number = old copies.
 * - A practice sheet, the Mixed sheet: the question book's own stamp. Cut again = other questions, or other numbers on them.
 * - A theory sheet: its skill (the name on Teach, how many Types). A word he mended on the sheet, or the book cut again, leaves
 *   the copies in the rack good; another skill in its place does not.
 */
export const versionOf = (u: { v: number; skills: readonly string[]; types: readonly number[] }, r: { k: string; s: number }): number => (r.k === "T" ? markOf(`${u.skills[r.s - 1]}|${u.types[r.s - 1]}`) : u.v);

// ---------------------------------------------------------------- where a student stands, and what to print

/**
 * A unit of the halls: its skills, whether it has a Mixed sheet, its version (the question book's own stamp) and its place in
 * the syllabus (`order`). `miss` = one of its three no longer fits the others (a word changed in Teach, say): whoever is in
 * it goes on with the sheets that are in the racks; nobody new gets it, and nothing of it is printed till it is one list again.
 */
export type SheetUnit = { u: string; grade: number; code: string; n: number; mix: boolean; v: number; order: number; miss?: string };
/** The next sheet he gets, in a unit. */
export type Step = { u: string; k: StepKind; s: number };
/** A step as it was kept before the evening of 1 Jan 2027: the skill check (C) is the first theory sheet now, the unit test (U) the Mixed sheet. */
export const stepNow = (x: { k: StepKind | "C" | "U"; s: number }): { k: StepKind; s: number } => (x.k === "C" ? { k: "T", s: 1 } : x.k === "U" ? { k: "M", s: 0 } : { k: x.k, s: x.s });

/**
 * Its place on the unit's road (N = after the last sheet). The book was cut again with fewer skills, or without a Mixed
 * level: a sheet the unit no longer has stands past its last one. -1 = no sheet at all.
 */
export function placeOn(u: Road, at: { k: StepKind; s: number }): number {
  const road = roadOf(u.n, u.mix);
  if (at.k === "N") return road.length;
  if (at.k === "M" || at.s > u.n) return 2 * u.n;
  return road.findIndex((r) => r.k === at.k && r.s === at.s);
}

/** Before his third class, this many sheets a class (his SOP's "6 when new"). */
export const NEW_PACE = 6;
/** Two sheets more than his usual: one skill more than he needs. */
export const SPARE = 2;
/** How many of his last classes make his usual number. */
export const PACE_CLASSES = 3;

/**
 * His usual number of sheets (T and P) in a class: the average of his last 3 classes, rounded up; 6 when new. A tap that
 * covers more than one class (nobody tapped him the time before) counts as that many classes, alike.
 * `taps` oldest first: n = the sheets he got since the tap before (unset: his first), c = his classes since then.
 */
export function paceOf(taps: readonly { n?: number; c?: number }[]): number {
  const each: number[] = [];
  for (const t of taps) {
    if (t.n === undefined) continue;
    const c = Math.max(1, t.c ?? 1);
    for (let i = 0; i < c; i++) each.push(Math.max(1, t.n / c));
  }
  const last = each.slice(-PACE_CLASSES);
  return last.length ? Math.ceil(last.reduce((a, x) => a + x, 0) / last.length - 1e-9) : NEW_PACE;
}

/**
 * The sheets he got between two taps: from the one he was to get next up to the new one (not it). Back on the road (a
 * wrong tap put right, a skill again) = none. Another unit = the rest of the first and the start of the new one.
 */
export function sheetsBetween(from: Step, to: Step, road: (u: string) => Road): { u: string; k: ClassKind; s: number }[] {
  const of = (u: string, a: number, b: number) => roadOf(road(u).n, road(u).mix).slice(Math.max(0, a), Math.max(0, b)).map((r) => ({ u, ...r }));
  const a = placeOn(road(from.u), from);
  const b = placeOn(road(to.u), to);
  if (a < 0 || b < 0) return [];
  return from.u === to.u ? of(from.u, a, b) : [...of(from.u, a, 999), ...of(to.u, 0, b)];
}

/**
 * His first tap: the sheets he can have got in one class, the last ones before the next (6 + 2, and the Mixed sheet among
 * them). He may have begun before the app counted: those sheets left the racks long ago.
 */
export function firstClass<T extends { k: string }>(got: readonly T[]): T[] {
  const out: T[] = [];
  let left = NEW_PACE + SPARE;
  for (const x of [...got].reverse()) {
    if (bySkill(x.k) && left-- <= 0) break;
    out.unshift(x);
  }
  return out;
}

/** One student for the print list. `had`: the units he has been in. */
export type SheetKid = { id: string; name: string; grade: number; at: Step | null; had: readonly string[]; pace: number };

/** The units he goes through: the one he is in, then those of his grade that are ready and that he hasn't had, in the syllabus' order. */
export function unitsFor(kid: Pick<SheetKid, "grade" | "at" | "had">, units: readonly SheetUnit[]): SheetUnit[] {
  const now = kid.at ? units.find((x) => x.u === kid.at!.u) : undefined;
  const his = units.filter((x) => !x.miss && (x.grade === kid.grade || (x.grade === OL && kid.grade >= 10)));
  const rest = his.filter((x) => x.u !== now?.u && !kid.had.includes(x.u)).sort((a, b) => a.order - b.order);
  return now ? [now, ...rest] : rest;
}

/** His road from the next sheet on, unit after unit. */
function ahead(kid: SheetKid, units: readonly SheetUnit[]): { u: SheetUnit; k: ClassKind; s: number }[] {
  return unitsFor(kid, units).flatMap((x, i) => {
    const from = i === 0 && kid.at?.u === x.u ? Math.max(0, placeOn(x, kid.at)) : 0;
    return roadOf(x.n, x.mix)
      .slice(from)
      .map((r) => ({ u: x, ...r }));
  });
}

/**
 * The sheets he may need at the next class: his usual number of T and P sheets + 2, in the road's order; a Mixed sheet he
 * passes on the way comes with them (not counted: it is no skill's sheet).
 */
export function needsOf(kid: SheetKid, units: readonly SheetUnit[]): { u: SheetUnit; k: ClassKind; s: number }[] {
  const out: ReturnType<typeof ahead> = [];
  let left = kid.pace + SPARE;
  for (const r of ahead(kid, units)) {
    if (left <= 0) break;
    out.push(r);
    if (bySkill(r.k)) left--;
  }
  return out;
}

/** The sheets in two racks: the manager's desk holds the theory sheets, Hall 2 everything written there. */
export type Rack = "desk" | "hall2";
export const RACK_NAMES: Record<Rack, string> = { desk: "The desk's rack", hall2: "Hall 2's rack" };
export const rackOf = (k: ClassKind): Rack => (k === "T" ? "desk" : "hall2");
/** The racks' order, and the print file's: the desk's rack, then Hall 2's; unit by unit; P1 … Pn, Mixed. */
export function byRack<T extends { k: ClassKind; s: number }>(order: (x: T) => number) {
  const place = (x: T) => (x.k === "M" ? 999 : x.s);
  return (a: T, b: T) => (rackOf(a.k) === rackOf(b.k) ? order(a) - order(b) || place(a) - place(b) : rackOf(a.k) === "desk" ? -1 : 1);
}

export type PrintLine = {
  key: string;
  u: SheetUnit;
  k: ClassKind;
  s: number;
  /** The students who may need it, by name. */
  who: string[];
  /** In the rack, and at the shop already. */
  have: number;
  coming: number;
  /** Copies to print (0 for a unit that is not one list just now: `u.miss` says why). */
  n: number;
};

/** What to print, by sheet, in the racks' order: a copy for each student who may need it, less the rack's and the shop's. */
export function printList(kids: readonly SheetKid[], units: readonly SheetUnit[], have: (key: string) => number, coming: (key: string) => number): PrintLine[] {
  const by = new Map<string, PrintLine>();
  for (const kid of kids) {
    for (const r of needsOf(kid, units)) {
      const key = sheetKey(r.u.u, r);
      const line = by.get(key) ?? { key, u: r.u, k: r.k, s: r.s, who: [], have: Math.max(0, have(key)), coming: Math.max(0, coming(key)), n: 0 };
      line.who.push(kid.name);
      by.set(key, line);
    }
  }
  for (const l of by.values()) l.n = l.u.miss ? 0 : Math.max(0, l.who.length - l.have - l.coming);
  return [...by.values()].sort(byRack((l) => l.u.order));
}

/** A unit is about ten days of work to make: said this many classes before the first student stands without sheets. */
export const SOON_CLASSES = 3;
export type RoadEnd = { grade: number; /** The last unit with sheets on their road (null: the grade has none). */ after: SheetUnit | null; kids: { name: string; classes: number }[] };

/**
 * Where the sheets end: for each grade, the students whose road runs out within a few classes at their own pace, the
 * first first (0 classes = he has no sheet now).
 */
export function roadEnds(kids: readonly SheetKid[], units: readonly SheetUnit[]): RoadEnd[] {
  const by = new Map<string, RoadEnd>();
  for (const kid of kids) {
    const left = ahead(kid, units).filter((r) => bySkill(r.k)).length;
    const classes = Math.ceil(left / Math.max(1, kid.pace));
    if (classes > SOON_CLASSES) continue;
    const his = unitsFor(kid, units);
    const after = his[his.length - 1] ?? null;
    const key = `${kid.grade}:${after?.u ?? ""}`;
    const row = by.get(key) ?? { grade: kid.grade, after, kids: [] };
    row.kids.push({ name: kid.name, classes });
    by.set(key, row);
  }
  for (const r of by.values()) r.kids.sort((a, b) => a.classes - b.classes || a.name.localeCompare(b.name));
  return [...by.values()].sort((a, b) => a.kids[0].classes - b.kids[0].classes || a.grade - b.grade);
}

/**
 * Papers and rupees of a list; `pages` = one copy's. Every copy begins on a paper of its own, so three pages are two papers, and
 * the file has a side for every side of them (lib/printFile.ts).
 */
export function costOfList(items: readonly { n: number; pages: number }[], paperRs: number): { copies: number; papers: number; pages: number; rs: number } {
  const copies = items.reduce((a, x) => a + x.n, 0);
  const papers = items.reduce((a, x) => a + x.n * papersIn(x.pages), 0);
  return { copies, papers, pages: 2 * papers, rs: papers * paperRs };
}

/** "Asha, Bala, Deepa and 12 more": a list of names that stays short. */
export function fewNames(names: readonly string[], most = 3): string {
  return names.length <= most + 1 ? names.join(", ") : `${names.slice(0, most).join(", ")} and ${names.length - most} more`;
}
/** Sheets that couldn't be made, those with the same reason together: "7·05·3 P, 7·05·4 P: the PDF server took too long." */
export function failedWords(failed: readonly { name: string; err: string }[]): string {
  const by = new Map<string, string[]>();
  for (const x of failed) by.set(x.err, [...(by.get(x.err) ?? []), x.name]);
  return [...by].map(([err, names]) => `${fewNames(names)}: ${err}.`).join(" ");
}

/** The most copies of one sheet, lines and pages of one print file. */
export const COPIES_MOST = 200;
export const LINES_MOST = 300;
export const PRINT_PAGES_MOST = 4000;

/** Someone is counted for the next class when he came in the last 14 days. */
export const MAY_COME_DAYS = 14;
/** Nobody has tapped him yet (a class about to begin, the holidays before it): counted when he came in the last 60 days,
 *  or has never come at all. */
export const NEW_COME_DAYS = 60;
