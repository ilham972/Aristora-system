// The Halls page's lists, words and buttons (1 Jan 2027, src/halls.tsx), from the seats the server sends (convex/halls.ts
// `board`) and the rules everyone shares (convex/lib/halls.ts). No screen here: tests/hallsData.test.ts reads it.
// - A post's lists: who is there, who came first goes first. The Desk's names stand A–Z and never move.
// - The pad has two buttons, always in the same two places: the usual next tap (big), and the one other thing that happens
//   (small). What they say follows the picked student's place at this post; a student who is somebody else's: the big one
//   opens that post.
// - Taps not sent yet are played over the server's seats by the same rules, so a tap shows at once and stays on weak data.

import type { HallOther, HallSeat, HallUnit } from "../convex/halls";
import { giveOf, onTheory, placeWords, POST_NAMES, postOf, step, tapWords, TEST_PASS, UNDO_MS, waitsAt, withOther, type Give, type On, type Place, type Post, type Put, type Seat, type Tap, type TapKind } from "../convex/lib/halls";
import { KIND_NAMES, sheetName, type ClassKind } from "../convex/lib/sheets";

export type Row = HallSeat;
export const seatOfRow = (r: Row): Seat => r as Seat;

const bySince = (a: Row, b: Row) => a.since - b.since || a.name.localeCompare(b.name);
const byQueue = (a: Row, b: Row) => a.q - b.q || a.name.localeCompare(b.name);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

// ---------------------------------------------------------------- minutes

export const minutesOf = (from: number, now: number): number => Math.max(0, Math.floor((now - from) / 60_000));
/** "4m", "now": on a pill. */
export const minShort = (m: number): string => (m < 1 ? "now" : `${m}m`);
/** "4 min", "just now": in a line. */
export const minWords = (m: number): string => (m < 1 ? "just now" : `${m} min`);
/** Minutes without work (null: he has some). */
export const dryMin = (r: Row, now: number): number | null => (r.dry === undefined ? null : minutesOf(r.dry, now));
/** A theory sheet takes a middle student ten to fourteen minutes: longer than this and Hall 1 goes and looks. */
export const SLOW_MIN = 20;

// ---------------------------------------------------------------- who is where

/** Everyone without work, the longest first. */
export const withoutWork = (rows: readonly Row[]): Row[] => rows.filter((r) => r.dry !== undefined).sort((a, b) => a.dry! - b.dry! || a.name.localeCompare(b.name));
/** How many wait for each post: the red number on its button. Together they are everyone without work. */
export function redByPost(rows: readonly Row[]): Record<Post, number> {
  const n: Record<Post, number> = { desk: 0, hall1: 0, room1: 0, hall2: 0, room2: 0 };
  for (const r of rows) {
    const w = waitsAt(r);
    if (w) n[w]++;
  }
  return n;
}
const at = (rows: readonly Row[], ...p: Place[]) => rows.filter((r) => p.includes(r.p));
export const inRoom1 = (rows: readonly Row[]): Row[] => at(rows, "room1").sort(bySince);
/** The two lists for Room 1; who was called and not there stands last. */
const lane = (rows: readonly Row[], p: "first" | "next") => at(rows, p).sort((a, b) => Number(!!a.away) - Number(!!b.away) || byQueue(a, b));
export const firstList = (rows: readonly Row[]): Row[] => lane(rows, "first");
export const nextList = (rows: readonly Row[]): Row[] => lane(rows, "next");

/** `short`: its name beside a list that stands on one line. `extra`: only there when somebody is on it. */
export type Group = { key: string; title: string; short?: string; extra?: true; rows: Row[] };
/** A post's lists, in the order she works through them. (The Desk has one: everybody, A–Z.) */
export function groupsOf(post: Post, rows: readonly Row[]): Group[] {
  const g = (key: string, title: string, list: Row[], more: Partial<Group> = {}): Group => ({ key, title, rows: list, ...more });
  if (post === "desk") return [g("all", "In class", [...rows].sort(byName))];
  if (post === "hall1")
    return [
      g("rescue", "Rescue table", at(rows, "rescue").sort(bySince)),
      g("learn", "Learning, the longest first", at(rows, "learn").sort(bySince)),
      g("fix", "Repairing a Type", at(rows, "fix").sort(bySince)),
      g("guided", "Guided questions", at(rows, "next", "guided").sort(bySince)),
      g("first", "Done: waiting for Room 1", firstList(rows)),
    ];
  if (post === "room1") return [g("first", "First: they wait for Room 1", firstList(rows), { short: "First" }), g("next", "Next: at their guided questions", nextList(rows), { short: "Next" })];
  if (post === "hall2")
    return [
      g("wait", "At your table, first come first", at(rows, "door", "repair", "red").sort(bySince), { short: "Table" }),
      g("back", "On the back side", at(rows, "back").sort(bySince), { short: "Back side" }),
      g("exam", "In the exam: nobody helps", at(rows, "exam").sort(bySince), { short: "Exam" }),
      g("coming", "Signed, still at their guided questions", at(rows, "guided").sort(bySince), { short: "Coming", extra: true }),
    ];
  return [
    g("hand", "Here with their papers, first come first", at(rows, "hand").sort(bySince), { short: "Here" }),
    g("exam", "Writing in Hall 2: tap the name when he comes in", [...at(rows, "exam").sort(bySince), ...at(rows, "door").sort(bySince)], { short: "Writing" }),
  ];
}

/**
 * Whom the pad shows when she has picked nobody: the one who has waited longest for this post, and whom no other teacher has
 * in front of her. At the desk whoever can get a sheet comes first: one who has finished everything there is must not hide him.
 */
export function autoPick(post: Post, all: readonly Row[], units: readonly HallUnit[], me: string, now: number): Row | null {
  const rows = all.filter((r) => !withOther(r, me, now));
  if (post === "desk") {
    const list = at(rows, "desk").sort(bySince);
    return list.find((r) => giveOf(seatOfRow(r), units, r.grade)) ?? list[0] ?? null;
  }
  if (post === "hall1") return at(rows, "rescue").sort(bySince)[0] ?? null;
  if (post === "room1") return inRoom1(rows)[0] ?? null;
  if (post === "hall2") return at(rows, "door", "repair", "red").sort(bySince)[0] ?? null;
  return at(rows, "hand").sort(bySince)[0] ?? null;
}

// ---------------------------------------------------------------- his sheet

export const unitOfRow = (r: Pick<Row, "u">, units: readonly HallUnit[]): HallUnit | undefined => units.find((x) => x.u === r.u);
/** The paper in his hand: T3, P3, C, U (null: at the desk, or other work). */
export function sheetOfRow(r: Pick<Row, "k" | "p" | "s">): { k: ClassKind; s: number } | null {
  if (r.p === "desk" || r.p === "other") return null;
  return r.k !== "S" ? { k: r.k, s: 0 } : { k: onTheory(r) ? "T" : "P", s: r.s };
}
/** "T3", "P3", "C", "U": on a pill. */
export const sheetShort = (r: Pick<Row, "k" | "p" | "s">): string => {
  const x = sheetOfRow(r);
  return x ? `${x.k}${x.s || ""}` : "";
};
/** "7·05·3 P1": the name printed on the paper he holds ("" = none). */
export function sheetLong(r: Row, units: readonly HallUnit[]): string {
  const x = sheetOfRow(r);
  const u = unitOfRow(r, units);
  return x && u ? sheetName(u, x, x.k === "T" ? r.tv : r.pv) : "";
}
/** What he brings to the desk: "7·05·3 ✓", "7·05 skill check ✓", "7·05 finished", "new". */
export function deskWords(r: Row, units: readonly HallUnit[]): string {
  const u = unitOfRow(r, units);
  if (!u || (r.k === "C" && (!r.to || r.to.k === "C"))) return "new";
  if (r.back) return "after a red sheet";
  const no = sheetName(u, r.k === "S" ? { k: "T", s: r.s } : { k: "C", s: 0 }, 1).split(" ")[0];
  return r.k === "S" ? `${no} ✓` : r.k === "C" ? `${no} skill check ✓` : `${no} finished`;
}
/** "7·05·4 T1": the sheet the desk gives next. */
export function giveName(to: Give, units: readonly HallUnit[]): string {
  const u = units.find((x) => x.u === to.u);
  return u ? sheetName(u, to, u.v) : KIND_NAMES[to.k];
}
/** The skill's Tamil name ("" for the check and the test). */
export const skillName = (r: Row, units: readonly HallUnit[]): string => (r.k === "S" ? (unitOfRow(r, units)?.skills[r.s - 1] ?? "") : KIND_NAMES[r.k]);

/** His line on the pad: "waiting for Room 1 · 4 min without work", "repairing Type 2 · 6 min". */
export function stateWords(r: Row, now: number): string {
  const min = minutesOf(r.since, now);
  const dry = dryMin(r, now);
  const what =
    r.p === "fix" && r.ty.length ? `repairing Type ${r.ty.join(" and ")}`
    : r.p === "rescue" && r.ty.length ? `at the rescue table, Type ${r.ty.join(" and ")}`
    : (r.p === "first" || r.p === "next") && r.away ? "called to Room 1, and he was not there"
    : placeWords(r);
  return `${what}${dry !== null ? ` · ${dry < 1 ? "just now" : `${dry} min without work`}` : ` · ${minWords(min)}`}`;
}

/** "first try", "2nd try": how often he has sat in Room 1 with this skill. */
export const tryWords = (tries: number): string => (tries <= 0 ? "first try" : `${tries + 1}${["", "st", "nd", "rd"][tries + 1] ?? "th"} try`);

// ---------------------------------------------------------------- the pad's two buttons

/** A button: a tap, another post to open, or the name said once more. */
export type Act = { o?: TapKind; go?: Post; say?: boolean; all?: boolean; label: string; sub?: string };

/** The big button (the usual next tap) and the small one. null = nothing to tap: it stays there, pale. */
export function actsOf(post: Post, r: Row, rows: readonly Row[], units: readonly HallUnit[]): { main: Act | null; alt: Act | null } {
  const s = seatOfRow(r);
  const other: Act = { go: postOf(r.p), label: `${POST_NAMES[postOf(r.p)]} ›`, sub: "his next tap is there" };
  const inHall1 = (): { main: Act | null; alt: Act | null } | null => {
    if (r.p === "learn") return { main: { o: "theory", label: "Theory is done", sub: "he raised his sheet" }, alt: { o: "guided", label: "Guided too" } };
    if (r.p === "next") return { main: { o: "guided", label: "Guided questions done", sub: "he raised it again" }, alt: { o: "send", label: "Into Room 1" } };
    if (r.p === "guided") return { main: { o: "guided", label: "Guided questions done", sub: "he goes to Hall 2" }, alt: null };
    if (r.p === "fix") return { main: { o: "raise", label: "Raised again", sub: "he is First for Room 1" }, alt: null };
    if (r.p === "first") return { main: { o: "send", label: "Into Room 1 now", sub: r.away ? "he is back" : "before the others" }, alt: r.g ? null : { o: "guided", label: "Guided done" } };
    return null;
  };
  if (post === "desk") {
    if (r.p === "desk" || r.p === "other") {
      const to = giveOf(s, units, r.grade);
      const n = rows.filter((x) => x.p === "desk" && giveOf(seatOfRow(x), units, x.grade)).length;
      const other: Act = { o: "other", label: "Other work" };
      const alt: Act | null = r.p === "other" ? null : n > 2 ? { all: true, label: `All ${n} given` } : to ? other : null;
      // Nothing left for him in the app: past papers, so the big button says that.
      if (!to) return { main: r.p === "other" ? null : { ...other, sub: "no sheet left for him in the app" }, alt };
      const hall2 = to.k !== "T";
      return { main: { o: "give", label: hall2 ? `To Hall 2: ${giveName(to, units)}` : `Give ${giveName(to, units)}`, sub: to.k === "C" ? "the skill check" : to.k === "U" ? "the unit test" : to.k === "P" ? "signed on the skill check: no theory sheet" : r.back ? "a new one: his red sheet" : skillAt(to, units) }, alt };
    }
    if (r.p === "room1") return { main: { say: true, label: "Say his name again" }, alt: { o: "notin", label: "Not there" } };
    if (r.p === "rescue") return { main: { o: "raise", label: "Raised again", sub: "somebody sat with him" }, alt: null };
    return inHall1() ?? { main: other, alt: null };
  }
  if (post === "hall1") {
    if (r.p === "rescue") return { main: { o: "sat", label: "Sat with him", sub: "he does one alone now" }, alt: { o: "raise", label: "Raised again" } };
    return inHall1() ?? { main: other, alt: null };
  }
  if (post === "room1") {
    if (r.p === "room1") return { main: { o: "sign", label: "Signature 1", sub: r.g ? "to Hall 2" : "first his guided questions" }, alt: { o: "notin", label: "Not there" } };
    if (r.p === "first" || r.p === "next") return { main: { o: "send", label: "He is here", sub: "on the free chair" }, alt: null };
    return { main: other, alt: null };
  }
  if (post === "hall2") {
    if (r.p === "door") return { main: { o: "out", label: r.back ? "His sheet given back" : "Practice sheet given", sub: r.back ? "the back side, alone" : "the front side, alone" }, alt: r.back || r.skip.includes(r.s) ? null : { o: "more", label: "More mistakes" } };
    if (r.p === "guided") return { main: { o: "out", label: "Practice sheet given", sub: "his guided questions are right" }, alt: null };
    if (r.p === "repair") return { main: { o: "explained", label: "Explained", sub: r.k === "U" ? "he does each Type again" : "he does the back side" }, alt: { o: "sign2", label: "Signature 2" } };
    if (r.p === "back") return { main: { o: "sign2", label: "Signature 2", sub: r.k === "U" ? "the unit is finished" : "to the desk" }, alt: null };
    if (r.p === "red") return { main: { o: "theoryback", label: r.skip.includes(r.s) ? "To the desk" : "Theory sheet back", sub: r.skip.includes(r.s) ? "for a theory sheet" : "Hall 1 and Room 1 again" }, alt: null };
    if (r.p === "exam") return { main: other, alt: r.k === "S" && !r.back ? { o: "copied", label: "He copied", sub: "the back is his exam" } : null };
    return { main: other, alt: null };
  }
  if (r.p === "hand") return { main: { o: "marks", label: "Save" }, alt: { o: "notyet", label: "Not here yet" } };
  if (r.p === "exam" || r.p === "door") return { main: { o: "in", label: "He came in" }, alt: null };
  return { main: other, alt: null };
}
const skillAt = (to: Give, units: readonly HallUnit[]): string => units.find((x) => x.u === to.u)?.skills[to.s - 1] ?? "";

/** Room 2's Save: what it writes, and where he goes. `x` = the wrong ones. */
export function marksWords(r: Pick<Row, "k" | "back" | "g">, x: readonly number[], n: number): { label: string; sub: string; tone: "green" | "amber" | "red" } {
  const right = n - x.length;
  if (r.k === "C") return { label: `${right} of ${n} signed`, sub: "to the desk", tone: "green" };
  if (r.k === "U") return right >= TEST_PASS ? { label: `${right} of ${n}`, sub: "the unit is finished", tone: "green" } : { label: `${right} of ${n}`, sub: "to Hall 2: only these Types", tone: "amber" };
  if (!x.length) return { label: "100%", sub: "to the desk", tone: "green" };
  if (r.back) return { label: `${right} of ${n}`, sub: "to Hall 2", tone: "amber" };
  return x.length === 1 ? { label: "80%", sub: "to Hall 2", tone: "amber" } : { label: `RED: ${right} of ${n}`, sub: "write RED on his sheet; to Hall 2", tone: "red" };
}
/** How many questions the paper he brings to Room 2 has. */
export const questionsOn = (r: { k: On; u?: string }, units: readonly HallUnit[]): number => (r.k === "S" ? 5 : r.k === "U" ? 10 : (units.find((x) => x.u === r.u)?.n ?? 0));

// ---------------------------------------------------------------- the line under the posts

/** One line a post always has: the number that matters there, or the move his SOP asks of her (`go` = the post to help at). */
export function headline(post: Post, rows: readonly Row[], now: number): { text: string; red?: boolean; go?: Post } {
  const dry = withoutWork(rows);
  const long = dry[0];
  if (post === "desk") {
    if (!rows.length) return { text: "Nobody is signed in" };
    if (!long) return { text: `All ${rows.length} have work` };
    return { text: `${dry.length} without work · ${long.name} ${minWords(dryMin(long, now)!)}, ${POST_NAMES[waitsAt(long)!]}`, red: true };
  }
  const n = (...p: Place[]) => at(rows, ...p).length;
  // Everybody writes the skill check at once (a new unit's first class): the papers come together, and whoever has nobody
  // to help corrects too.
  const correct = { text: `${n("hand")} papers wait in Room 2: correct too`, go: "room2" as const };
  const learning = n("learn", "next", "guided", "fix", "rescue", "first");
  if (post === "hall1") {
    const here = learning;
    const slow = at(rows, "learn").sort(bySince)[0];
    if (!here) return n("hand") >= 2 ? correct : { text: "Nobody in Hall 1" };
    return slow && minutesOf(slow.since, now) >= SLOW_MIN ? { text: `${slow.name} has learned for ${minutesOf(slow.since, now)} min: go and look` } : { text: `${here} in Hall 1` };
  }
  if (post === "room1") {
    const wait = firstList(rows).length + nextList(rows).length;
    if (!n("room1") && !wait) return !learning && n("hand") >= 2 ? correct : { text: "Nobody waits: walk in Hall 1", go: "hall1" };
    return { text: n("room1") ? (wait ? `${wait} more ${wait === 1 ? "waits" : "wait"}` : "Nobody else waits") : "They were called and not there" };
  }
  if (post === "hall2") {
    const table = n("door", "repair", "red");
    if (!table && n("hand") >= 2) return correct;
    if (!table && !n("back", "exam")) return { text: n("guided") ? "They come in a minute" : "Nobody here yet: help in Hall 1", ...(n("guided") ? {} : { go: "hall1" as const }) };
    return { text: table ? `${table} at your table` : `${n("exam")} in the exam: quiet` };
  }
  if (!n("hand") && n("door", "repair", "red") >= 2) return { text: `${n("door", "repair", "red")} wait at the door of Hall 2: help there`, go: "hall2" };
  if (!n("hand") && !n("exam")) return { text: "No paper yet: help in Hall 1", go: "hall1" };
  if (!n("hand")) return { text: `${n("exam")} still writing: tap his name when he comes in` };
  return { text: `${n("hand")} ${n("hand") === 1 ? "paper waits" : "papers wait"}${n("exam") ? ` · ${n("exam")} still writing` : ""}` };
}

// ---------------------------------------------------------------- Put him right

export type PutChoice = { label: string; put: Put };
/** What the paper can say about a sheet, in words: each one tap. `x` = the sheet in his folder. */
export function putChoices(u: HallUnit, x: { k: ClassKind; s: number }, skip: readonly number[], back: boolean): PutChoice[] {
  const S = (label: string, p: Place): PutChoice => ({ label, put: { u: u.u, k: "S", s: x.s, p, ...(back ? { back: true } : {}) } });
  const O = (k: On, label: string, p: Place, to?: Give): PutChoice => ({ label, put: { u: u.u, k, s: 0, p, ...(to ? { to } : {}) } });
  const next = (s: number): Give => (s >= u.n ? { u: u.u, k: "U", s: 0 } : { u: u.u, k: skip.includes(s + 1) ? "P" : "T", s: s + 1 });
  if (x.k === "T")
    return [
      S("Learning it", "learn"),
      S("At the guided questions (Next)", "next"),
      S("Both done, not signed (First)", "first"),
      S("Repairs a circled Type", "fix"),
      S("At the rescue table", "rescue"),
      S("Signed, guided questions still open", "guided"),
      S("Signed and done: to Hall 2", "door"),
    ];
  if (x.k === "P")
    return [
      S(back ? "Writing the back side" : "Writing the front side", "exam"),
      S("Written, not corrected", "hand"),
      S("A mistake to explain", "repair"),
      S("Explained, on the back side", "back"),
      ...(back ? [] : [S("A red sheet", "red")]),
      { label: "100% or signature 2: his next sheet", put: { u: u.u, k: "S", s: x.s, p: "desk", to: next(x.s) } },
    ];
  if (x.k === "C") return [O("C", "He has not got it yet", "desk", { u: u.u, k: "C", s: 0 }), O("C", "Writing it", "exam"), O("C", "Written, not corrected", "hand"), O("C", "Corrected: his first theory sheet", "desk", { u: u.u, k: "T", s: 1 })];
  return [O("U", "Writing it", "exam"), O("U", "Written, not corrected", "hand"), O("U", "Mistakes to explain", "repair"), O("U", "Explained, doing them again", "back"), O("U", "8 of 10 or repaired: unit finished", "desk")];
}
/** The sheet the page opens on for him: the one he holds, else the one he gets next. */
export function sheetNow(r: Row | null, units: readonly HallUnit[], grade: number): { u: string; k: ClassKind; s: number } | null {
  if (r) {
    const x = sheetOfRow(r);
    if (x && r.u && unitOfRow(r, units)) return { u: r.u, ...x };
    const to = giveOf(seatOfRow(r), units, grade);
    if (to) return to;
    if (r.u && unitOfRow(r, units)) return { u: r.u, k: "U", s: 0 };
  }
  const first = units.find((x) => x.grade === grade) ?? units[0];
  return first ? { u: first.u, k: "C", s: 0 } : null;
}
/** The units on his page: his grade's, and the one he is in. */
export const unitsForHim = (r: Row | null, units: readonly HallUnit[], grade: number): HallUnit[] => units.filter((x) => x.u === r?.u || x.grade === grade || (x.grade === 12 && grade >= 10));
/** "Skill 3, at the door of Hall 2": beside a name that is not in class. */
export function otherWords(o: HallOther, units: readonly HallUnit[]): string {
  if (!o.seat) return units.some((x) => x.grade === o.grade || (x.grade === 12 && o.grade >= 10)) ? "new" : "no sheets";
  const to = o.seat.p === "desk" || o.seat.p === "other" ? giveOf(seatOfRow(o.seat), units, o.grade) : null;
  return to ? `${to.k}${to.s || ""}` : sheetShort(o.seat) || "done";
}

// ---------------------------------------------------------------- taps not sent yet

/** One tap waiting on this phone, as it goes to the server; `undo` = the tap it takes back, `before` = him before that. */
export type Waiting = { id: string; sid: string; at: number; name: string; tap?: Tap; from?: { p: Place; since: number; k: On; s: number }; undo?: string; before?: Row };

/** The seats with this phone's own taps on them already. A tap that no longer fits is left out: the server will say why. */
export function played(rows: readonly Row[], waiting: readonly Waiting[], units: readonly HallUnit[], me: string): Row[] {
  if (!waiting.length) return [...rows];
  const by = new Map(rows.map((r) => [r.sid as string, r]));
  for (const w of waiting) {
    const r = by.get(w.sid);
    if (!r || r.last?.id === w.id) continue;
    if (w.undo) {
      if (w.before && r.last?.id === w.undo) by.set(w.sid, w.before);
      continue;
    }
    if (!w.tap) continue;
    const out = step(seatOfRow(r), w.tap, units, r.grade, w.at);
    if ("no" in out) continue;
    by.set(w.sid, { ...stripSeat(r), ...(out.seat as Omit<Row, "sid" | "name" | "grade" | "here">), last: { id: w.id, o: w.tap.o, at: w.at, by: me } });
  }
  return rows.map((r) => by.get(r.sid)!);
}
/** The part of a row that is his, not his seat's (a field his seat no longer has must go). */
const stripSeat = (r: Row): Pick<Row, "sid" | "name" | "grade" | "here" | "demo" | "inAt"> => ({ sid: r.sid, name: r.name, grade: r.grade, here: r.here, ...(r.demo ? { demo: r.demo } : {}), ...(r.inAt !== undefined ? { inAt: r.inAt } : {}) });

/** "Raj: signature 1 · at the door of Hall 2": the last tap and where it brought him, beside Undo. */
export const lastWords = (name: string, o: TapKind, after: Seat | null): string => `${name}: ${tapWords(o)}${after ? ` · ${placeWords(after)}` : ""}`;
/** May this phone's tap still be taken back? */
export const undoable = (tappedAt: number, now: number): boolean => now - tappedAt < UNDO_MS;
/** Someone else's last tap on him, for his page: "signature 1 (Mala, 1 min ago)". */
export const lastOn = (r: Row, now: number): string => (r.last ? `${tapWords(r.last.o)} (${r.last.by}, ${minutesOf(r.last.at, now) < 1 ? "just now" : `${minutesOf(r.last.at, now)} min ago`})` : "");
