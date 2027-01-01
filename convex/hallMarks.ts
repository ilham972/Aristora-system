// The class of two halls on the Correction page (31 Dec 2026; the why and the pure rules: convex/lib/hallMarks.ts).
// - `hallOf` (state.ts `hisBoard`): the book the board carries for a ticked student: the question book of the unit he is in
//   (`students.hall`: his seat's unit, written as his seat enters one; without a seat the unit he was marked in last). Small on
//   purpose: every phone reads it again at every change of his, so it never reads his seat, which changes with every tap.
// - `seats`: for the Correction page alone, where each student of the halls is: who waits in Room 2, and whose sheet is which.
// - `seatMarks` / `seatUnmarks` (convex/workbook.ts, Save and Take back): his whole practice sheet corrected moves his seat, in
//   the same save and by the same code as a tap at a post (convex/lib/hallTap.ts); taken back, his seat goes back.
// - `units`: the units of a grade that have a question book: Correction's row of units on his paper.
// - `open`: she picks another unit on that row (or takes back a level of one): it comes along for a while. Nothing of his is
//   written: his row in a book is made with his first mark there (`masterPlace`).

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { actor, viewer } from "./lib/auth";
import { bookFor, fail, getStudent, lastVisit, masterState, progressFor } from "./lib/backend";
import type { MasterData, MasterLevel } from "./lib/book";
import { mutation } from "./lib/fn";
import { bookDone, byRoad, forHall, hallMoved, hallSaid, inClass, isQuestionBook, sheetMarks, sheetMeans, sheetOn, type HallSaid } from "./lib/hallMarks";
import { beforeMarks, placeWords, type On, type Place, type Seat } from "./lib/halls";
import { fillChairs, seatOf, seatsHere, stateOf, undoOf, type SeatDoc } from "./lib/hallSeats";
import { doTap, undoTap } from "./lib/hallTap";
import type { MState } from "./lib/master";
import { unitsIn, type UnitIn } from "./lib/sheetRows";
import { sheetName, unitName } from "./lib/sheets";
import { gradeWords, OL } from "./lib/syllabus";

type UnitId = Id<"units">;
type BookOf = (unitId: UnitId, stage: "master") => Promise<Doc<"books"> | null>;

/**
 * `at` = the unit he is in; `no` = he is in this unit, and it has no question book. `units` = every book sent, his unit's
 * first; `rows` = his work in them (a unit without a row = nothing marked there yet).
 */
export type HallPart = { at: UnitId | null; no?: UnitId; units: UnitId[]; rows: Doc<"progress">[] };

/** A unit opened from Correction's row (gone home: or marked) stays on the board this long: a paper open, a level to take back. */
export const SEE_MS = 3 * 60 * 60_000;

/** A grade's units in the syllabus' order (Grade 10 and 11: the O/L topics after them). */
async function unitsOf(ctx: QueryCtx, grade: number): Promise<Doc<"units">[]> {
  const out: Doc<"units">[] = [];
  for (const g of grade >= 10 && grade < OL ? [grade, OL] : [grade]) {
    out.push(...(await ctx.db.query("units").withIndex("by_grade", (q) => q.eq("grade", g)).collect()));
  }
  return out.sort(byRoad);
}

/**
 * What the board carries for a ticked student (null: nothing). Here: the question book of the unit he is in, and the one
 * last tapped, marked or opened when that is another (a paper open on a phone, a level to take back). Gone home: only a
 * book of his with a level half marked, so her marks don't wait for him to come back, and one opened or marked since he
 * went (a sheet he left here, a level to take back).
 * The unit he is in: `students.hall`. Every sheet of it corrected: the unit after it. Never marked and no seat yet: the newest
 * level corrected in class in a question book of his grade, else his grade's first unit with one.
 */
export async function hallOf(ctx: QueryCtx, s: Doc<"students">, here: boolean, bookOf: BookOf, now: () => number): Promise<{ part: HallPart; books: Doc<"books">[] } | null> {
  const book = async (u: UnitId) => {
    const b = await bookOf(u, "master");
    return isQuestionBook(b) ? b : null;
  };
  /** His work in a unit's question book, read once. */
  const read = new Map<UnitId, Doc<"progress"> | null>();
  const work = async (u: UnitId) => {
    if (!read.has(u)) read.set(u, await progressFor(ctx, s._id, u, "master"));
    return read.get(u) ?? null;
  };
  /** A unit of his grade: last year's taps and marks say nothing of where he is now. */
  const his = async (u: UnitId) => {
    const unit = await ctx.db.get(u);
    return !!unit && forHall(unit.grade, s.grade);
  };
  /** The first unit with a question book on his road, after this one (null: from the start). */
  const next = async (after: UnitId | null) => {
    const all = s.grade === undefined ? [] : await unitsOf(ctx, s.grade);
    for (const u of all.slice(after ? all.findIndex((x) => x._id === after) + 1 : 0)) if (await book(u._id)) return u._id;
    return null;
  };

  /** Opened or marked a moment ago, gone home: since he went. (The time is read only when there is something to ask of it.) */
  const recent = async (x: Doc<"students">["hall"]): Promise<UnitId[]> =>
    x && now() - x.at < SEE_MS && (here || x.at >= ((await lastVisit(ctx, s._id))?.outAt ?? 0)) && (await book(x.u)) ? [x.u] : [];

  let at: UnitId | null = null;
  let no: UnitId | null = null;
  const also = await recent(s.hallSee);
  if (here) {
    const hall = s.hall && (await his(s.hall.u)) ? s.hall : s.hall ? null : await newestMarked(ctx, s, async (u) => (await his(u)) && !!(await book(u)));
    const b = hall && (await book(hall.u));
    if (hall && !b) no = hall.u; // never another unit by itself: marks would land in the wrong one
    else if (hall && b) {
      const row = await work(hall.u);
      at = row && bookDone(masterState(row), b.data) ? ((await next(hall.u)) ?? hall.u) : hall.u;
    } else at = await next(null);
    if (hall) also.push(hall.u);
  } else {
    // His paper opens on what is half marked, else on what was marked or opened since he went.
    also.unshift(...(await halfMarked(ctx, s, book)), ...(await recent(s.hall)));
    if (!also.length) return null;
    at = also[0];
  }

  const rows: Doc<"progress">[] = [];
  const books: Doc<"books">[] = [];
  for (const u of new Set([...(at ? [at] : []), ...also])) {
    const b = await book(u);
    if (!b) continue;
    books.push(b);
    const row = await work(u);
    if (row) rows.push(row);
  }
  return no || books.length ? { part: { at, ...(no ? { no } : {}), units: books.map((b) => b.unitId), rows }, books } : null;
}

/** Never marked nor seated since he was ticked: the newest level corrected in class in a question book of his grade. */
async function newestMarked(ctx: QueryCtx, s: Doc<"students">, ok: (u: UnitId) => Promise<boolean>): Promise<{ u: UnitId; at: number } | null> {
  let best: { u: UnitId; at: number } | null = null;
  for (const p of await ctx.db.query("progress").withIndex("by_student", (q) => q.eq("studentId", s._id)).collect()) {
    if (p.stage !== "master") continue;
    const t = Object.values(masterState(p).lv).reduce((a, l) => (inClass(l) ? Math.max(a, l.fixed ?? 0) : a), 0);
    if (t > (best?.at ?? 0) && (await ok(p.unitId))) best = { u: p.unitId, at: t };
  }
  return best;
}

/** The units of his question books with a level marked part of the way, the newest first. */
async function halfMarked(ctx: QueryCtx, s: Doc<"students">, book: (u: UnitId) => Promise<Doc<"books"> | null>): Promise<UnitId[]> {
  const drafts = await ctx.db.query("drafts").withIndex("by_student", (q) => q.eq("studentId", s._id)).collect();
  const out: UnitId[] = [];
  for (const d of drafts.sort((a, b) => b.updatedAt - a.updatedAt)) {
    if (out.includes(d.unitId) || !Object.keys(d.q).length || !(await book(d.unitId))) continue;
    const row = await progressFor(ctx, s._id, d.unitId, "master");
    if (!inClass(masterState(row).lv[String(d.level)])) out.push(d.unitId);
  }
  return out;
}

/**
 * The units of a grade that have a question book, in the syllabus' order: the row on a ticked student's paper. Read once
 * while the page shows that grade (it changes when a book of the grade does, never with a mark).
 */
export const units = query({
  args: { token: v.optional(v.string()), grade: v.number() },
  handler: async (ctx, args): Promise<{ grade: number; units: UnitId[] }> => {
    await viewer(ctx, args.token, "correction", "evaluation");
    const out: UnitId[] = [];
    for (const u of await unitsOf(ctx, args.grade)) if (isQuestionBook(await bookFor(ctx, u._id, "master"))) out.push(u._id);
    return { grade: args.grade, units: out };
  },
});

/** Correction opens another unit's question book for a ticked student: the board brings it. */
export const open = mutation({
  args: { token: v.optional(v.string()), id: v.id("students"), unitId: v.id("units"), by: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["correction", "evaluation"], args.by);
    const s = await getStudent(ctx, args.id);
    if (!s.sheet) fail(`${s.name} is not in the class of two halls (Settings → Students).`);
    const unit = await ctx.db.get(args.unitId);
    if (!unit || !forHall(unit.grade, s.grade)) fail(`That is not a unit of ${gradeWords(s.grade)}.`);
    if (!isQuestionBook(await bookFor(ctx, unit._id, "master"))) fail(`${unit.key} has no question book in the app yet (Settings → Books → T).`);
    await ctx.db.patch(s._id, { hallSee: { u: unit._id, at: Date.now() } });
    return true;
  },
});

// ---------------------------------------------------------------- his seat in the halls follows his marks

/** A student of the halls as the Correction page needs him: on which sheet, where, since when; after a red sheet (`back`) his wrong ones again. */
export type HallPaper = { sid: string; name: string; grade: number; u: string; k: On; s: number; p: Place; since: number; back: boolean; held?: { by: string; at: number } };

/**
 * Who of the halls is in class and on a sheet: Correction's line "In Room 2", and the sheet his name opens. Small rows by an
 * index, read live only while a student of the halls is in class.
 */
export const seats = query({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, args): Promise<HallPaper[]> => {
    await viewer(ctx, args.token, "correction", "evaluation");
    return (await seatsHere(ctx))
      .filter((d) => d.u && d.p !== "desk" && d.p !== "other")
      .map((d) => ({ sid: d.sid, name: d.name, grade: d.grade, u: d.u as string, k: d.k, s: d.s, p: d.p, since: d.since, back: d.back, ...(d.held ? { held: d.held } : {}) }))
      .sort((a, b) => a.since - b.since);
  },
});

/**
 * He was marked in this unit: what his row says of where he is. With a seat in the halls that is his seat's unit: the marked one
 * only stays on the board a while (an old sheet, another corrector's paper). `null` = nothing to write.
 */
export async function markedIn(ctx: QueryCtx, s: Doc<"students">, u: UnitId, now: number): Promise<Pick<Doc<"students">, "hall" | "hallSee"> | null> {
  const his = (await seatOf(ctx, s._id))?.u;
  if (!his || his === u) return hallMoved(s, u, now);
  if (s.hallSee?.u === u && now - s.hallSee.at < SEE_MS / 2) return null;
  return { ...(s.hall?.u === his ? {} : { hall: { u: his, at: now } }), hallSee: { u, at: now } };
}

/** His last tap, when it is the correction of this very sheet by the Correction page (then his seat still follows its marks). */
async function ownMarks(ctx: QueryCtx, d: SeatDoc, on: { u: string; k: On; s: number }) {
  const row = await undoOf(ctx, d.sid);
  const tap = row?.tap;
  return row && tap && d.last?.id === tap.id && d.last.o === "marks" && !(tap.seat as Seat).back && d.u === on.u && d.k === on.k && d.s === on.s ? { ...row, tap } : null;
}

/** Where his seat is when it did not follow his marks, in one line for the corrector. */
function seatSays(d: SeatDoc, on: { u: string; k: On; s: number }, units: readonly UnitIn[]): string {
  const unit = (u: string | undefined) => units.find((x) => x.u === u);
  const right = "put him right there.";
  if (d.p === "desk" || d.p === "other") {
    const to = d.to && unit(d.to.u);
    return to ? `In Halls he waits for ${sheetName(to, d.to!)}: ${right}` : `In Halls he has finished ${d.u && unit(d.u) ? unitName(unit(d.u)!) : "his unit"}: ${right}`;
  }
  if (d.u === on.u && d.k === on.k && d.s === on.s) return `In Halls he is ${placeWords(d)}: ${right}`;
  const where = d.k === "M" ? "the Mixed sheet" : `skill ${d.s}`;
  return `In Halls he is at ${d.u === on.u || !unit(d.u) ? where : `${unitName(unit(d.u)!)}, ${where}`}: ${right}`;
}

/** What Save answers of a practice sheet: what she tells him, and his seat's line when it did not move (""). */
export type HallAfter = HallSaid & { seat: string };

/**
 * A level of his question book was saved (`m` = his marks with it). His whole sheet is corrected now: he counts as come in
 * with his paper, from wherever on this skill he was tapped last, and is corrected, by the same code as a tap. Saved again
 * while that is still his last tap: undone and done again. His seat is on another sheet, or past this one: it stays, in words
 * (none when a sheet corrected before means the same for him as it did, `meant`, or is all right now that he is past it: then
 * nothing in the halls is wrong).
 */
export async function seatMarks(ctx: MutationCtx, x: { s: Doc<"students">; unit: Doc<"units">; book: MasterData; m: MState; l: MasterLevel; meant: ReturnType<typeof sheetMeans>; by: string; now: number }): Promise<HallAfter> {
  const { s, m, book, l, now } = x;
  const r = sheetMarks(m, book, l);
  const said = hallSaid(m, book, l, r);
  const sheet = sheetOn(l);
  let d = r.next || !sheet ? null : await seatOf(ctx, s._id);
  if (!d || !sheet) return { ...said, seat: "" };
  const units = await unitsIn(ctx);
  const on = { u: x.unit._id as string, ...sheet };
  // A unit that is not in the halls: marked as before, no seat says anything of it.
  if (!units.some((u) => u.u === on.u)) return { ...said, seat: "" };
  const mine = await ownMarks(ctx, d, on);
  if (mine) {
    if (d.x.join() === r.wrong.join() && (!r.wrong.length || d.pct === r.pct)) return { ...said, seat: "" };
    d = await undoTap(ctx, d, mine, now);
  }
  if (!beforeMarks(stateOf(d), on)) {
    const means = sheetMeans(m, book, l);
    const onIt = d.u === on.u && d.k === on.k && d.s === on.s && d.p !== "desk" && d.p !== "other";
    return { ...said, seat: x.meant !== means && (x.meant === null || onIt || means !== "good") ? seatSays(d, on, units) : "" };
  }
  const out = await doTap(ctx, s, d, units, { t: { o: "marks", x: r.wrong, pct: r.pct, paper: true }, id: `save-${now.toString(36)}-${s._id}`, at: now, now, by: x.by });
  await fillChairs(ctx, now);
  return { ...said, seat: typeof out === "string" ? `In Halls ${out}: put him right there.` : "" };
}

/** That level was taken back (`was` = his marks before): his seat goes back to where that save found it, or says where it is. */
export async function seatUnmarks(ctx: MutationCtx, x: { s: Doc<"students">; unit: Doc<"units">; book: MasterData; was: MState; l: MasterLevel; now: number }): Promise<string> {
  const sheet = sheetOn(x.l);
  const d = sheet && !sheetMarks(x.was, x.book, x.l).next ? await seatOf(ctx, x.s._id) : null;
  if (!d || !sheet) return "";
  const on = { u: x.unit._id as string, ...sheet };
  const mine = await ownMarks(ctx, d, on);
  if (mine) {
    await undoTap(ctx, d, mine, x.now);
    await fillChairs(ctx, x.now);
    return "";
  }
  const units = await unitsIn(ctx);
  return units.some((u) => u.u === on.u) && !beforeMarks(stateOf(d), on) ? seatSays(d, on, units) : "";
}
