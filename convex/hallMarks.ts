// The class of two halls on the Correction page (31 Dec 2026; the why and the pure rules: convex/lib/hallMarks.ts).
// - `hallOf` (state.ts `hisBoard`): the book the board carries for a ticked student: the question book of the unit he is in.
//   Small on purpose: every phone reads it again at every change of his. In class it is his last tap on the Print page, one
//   book and one row of marks; his other rows are read only while nobody has marked or tapped him yet.
// - `units`: the units of a grade that have a question book: Correction's row of units on his paper.
// - `open`: she picks another unit on that row (or takes back a level of one): it comes along for a while. Nothing of his is
//   written: his row in a book is made with his first mark there (`masterPlace`).

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { actor, viewer } from "./lib/auth";
import { bookFor, fail, getStudent, lastVisit, masterState, progressFor } from "./lib/backend";
import { mutation } from "./lib/fn";
import { bookDone, byRoad, forHall, inClass, isQuestionBook } from "./lib/hallMarks";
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
 * The unit he is in: his last tap on the Print page (the next sheet he gets; "finished" = the unit after it), or the unit he
 * was marked in last, whichever is newer: he may begin the next unit in the middle of a class, and the Print page hears of
 * it only that evening. Every level of it corrected: the unit after it. Neither: his grade's first unit with a question book.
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
  /** The first unit with a question book on his road, after this one (null: from the start); not one he has had. */
  const next = async (after: UnitId | null, had: readonly UnitId[]) => {
    const all = s.grade === undefined ? [] : await unitsOf(ctx, s.grade);
    for (const u of all.slice(after ? all.findIndex((x) => x._id === after) + 1 : 0)) if (!had.includes(u._id) && (await book(u._id))) return u._id;
    return null;
  };

  /** Opened or marked a moment ago, gone home: since he went. (The time is read only when there is something to ask of it.) */
  const recent = async (x: Doc<"students">["hall"]): Promise<UnitId[]> =>
    x && now() - x.at < SEE_MS && (here || x.at >= ((await lastVisit(ctx, s._id))?.outAt ?? 0)) && (await book(x.u)) ? [x.u] : [];

  let at: UnitId | null = null;
  let no: UnitId | null = null;
  const also = await recent(s.hallSee);
  if (here) {
    const step = await ctx.db.query("sheetSteps").withIndex("by_sid", (q) => q.eq("sid", s._id)).order("desc").first();
    const tap = step && (await his(step.u)) ? step : null;
    const last = await lastMarked(ctx, s, !tap, async (u) => (await his(u)) && !!(await book(u)));
    if (tap && (!last || tap.at >= last.at)) {
      if (tap.k === "N") at = (await next(tap.u, tap.had)) ?? ((await book(tap.u)) ? tap.u : null);
      else if (await book(tap.u)) at = tap.u;
      else no = tap.u; // never another unit by itself: marks would land in the wrong one
    } else if (last) {
      const b = await book(last.u);
      const row = await work(last.u);
      at = b && row && bookDone(masterState(row), b.data) ? ((await next(last.u, tap?.had ?? [])) ?? last.u) : last.u;
    } else at = await next(null, []);
    if (tap) also.push(tap.u);
    if (last) also.push(last.u);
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

/**
 * The unit he was marked in last (`students.hall`, written with a mark). Not marked since he was ticked: the newest level
 * corrected in class in a question book of his grade (`look`: only while the Print page knows nothing of him either).
 */
async function lastMarked(ctx: QueryCtx, s: Doc<"students">, look: boolean, ok: (u: UnitId) => Promise<boolean>): Promise<{ u: UnitId; at: number } | null> {
  if (s.hall) return (await ok(s.hall.u)) ? s.hall : null;
  if (!look) return null;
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
