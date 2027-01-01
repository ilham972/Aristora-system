// The seats of the class of two halls in the database (1 Jan 2027; the rules, pure: convex/lib/halls.ts).
// - `sheetSeats`: one row a ticked student. Who is here is an index, so a post's phone reads only the seats in class, never the
//   class's board (`state.*`).
// - The seats follow the students by themselves (`syncSeats`, called by convex/lib/fn.ts at the end of every mutation that
//   signed somebody in or out, ticked, renamed or removed him): nobody has to remember them. He goes home = he keeps his
//   place; he comes again = he goes on there, his minutes start then.
// - `fillChairs`: Room 1 has two chairs; one is free = the next name goes in.
// - `sheetRuns`: the story of one skill of a student (or of his Mixed sheet), every tap with its time: his numbers come from it.
// - `paperAt`: what a post reads of one sheet, from the app's own rows: its theory side (Room 1's card, the guided answers, the
//   Types' names) or its practice side (the question book's numbers, Types and answers). One skill, never the unit.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { bookFor, keyRow, lastVisit } from "./backend";
import { typesOfQ, typeWords } from "./hallMarks";
import { backAgain, CHAIRS, HOLD_MS, leaveSeat, newSeat, nextForRoom1, pickAsk, seatNow, step, type Give, type On, type RunEv, type Seat } from "./halls";
import { placeOn, unitsFor } from "./sheets";
import { stepsOf, unitsIn, type UnitIn } from "./sheetRows";
import { skillId } from "./skills";
import type { CardAsk, TheorySkill } from "./theory";

type SeatRow = Doc<"sheetSeats">;
type UnitId = Id<"units">;
/** A seat's row as the road has it now (an old one still waits for the skill check: `seatNow`). */
export type SeatDoc = Omit<SeatRow, "k" | "to" | "skip" | "tv" | "pv"> & { k: On; to?: Omit<Give, "u"> & { u: UnitId } };
const readSeat = ({ skip: _s, tv: _t, pv: _p, ...d }: SeatRow): SeatDoc => seatNow(d) as SeatDoc;

export const seatOf = async (ctx: QueryCtx, sid: Id<"students">): Promise<SeatDoc | null> => {
  const d = await ctx.db
    .query("sheetSeats")
    .withIndex("by_sid", (q) => q.eq("sid", sid))
    .first();
  return d && readSeat(d);
};
/** The seats of everyone in class now. */
export const seatsHere = async (ctx: QueryCtx): Promise<SeatDoc[]> =>
  (
    await ctx.db
      .query("sheetSeats")
      .withIndex("by_here", (q) => q.eq("here", true))
      .collect()
  ).map(readSeat);

/** A row's part the rules read. */
export function stateOf(d: SeatDoc): Seat {
  const { _id, _creationTime, sid: _s, name: _n, grade: _g, demo: _d, here: _h, inAt: _i, last: _l, held: _t, ...seat } = d;
  return seat;
}
/** His row with another state (the fields he no longer has go; whoever had him in front of her has him no more). */
export async function writeSeat(ctx: MutationCtx, d: SeatDoc, seat: Seat, more: Partial<Pick<SeatDoc, "here" | "inAt" | "last" | "name" | "grade">> = {}): Promise<SeatDoc> {
  const row = { sid: d.sid, name: d.name, grade: d.grade, demo: d.demo, here: d.here, inAt: d.inAt, last: d.last, ...(seat as Omit<SeatDoc, "_id" | "_creationTime" | "sid" | "name" | "grade" | "here">), ...more };
  await ctx.db.replace(d._id, row);
  return { ...row, _id: d._id, _creationTime: d._creationTime };
}

/**
 * She has his paper in front of her (`halls.hold`; on the Correction page the book she opened): the other phones at Room 2 see it.
 * Written again only when it is about to run out, and only while he sits there.
 */
export async function holdSeat(ctx: MutationCtx, sid: Id<"students">, by: string, now: number): Promise<void> {
  const d = await seatOf(ctx, sid);
  if (d?.here && d.p === "hand" && (d.held?.by !== by || now - d.held.at > HOLD_MS / 2)) await ctx.db.patch(d._id, { held: { by, at: now } });
}

/** She left it (another name, the page closed): he waits for whoever comes first again. */
export async function letSeatGo(ctx: MutationCtx, sid: Id<"students">, by: string): Promise<void> {
  const d = await seatOf(ctx, sid);
  if (d?.held?.by === by) await ctx.db.patch(d._id, { held: undefined });
}

/**
 * His seat, made when he has none: a new student stands at the desk for his first unit's first theory sheet. The app knows
 * the sheet he gets next (he was tapped before he had a seat): from there (a practice sheet next: he learns its theory now).
 */
export async function ensureSeat(ctx: MutationCtx, s: Doc<"students">, units: readonly UnitIn[], now: number): Promise<SeatDoc> {
  const had = await seatOf(ctx, s._id);
  if (had) return had;
  const grade = s.grade ?? 0;
  const at = (await stepsOf(ctx, s._id))[0];
  const unit = at ? units.find((x) => x.u === at.u) : undefined;
  let seat: Seat;
  if (at && unit && at.k !== "N" && placeOn(unit, { k: at.k, s: at.s }) >= 0) {
    const s1 = Math.max(0, at.s - 1);
    seat = { ...newSeat(now, { u: at.u, k: at.k === "P" ? "T" : at.k, s: at.s }), s: at.k === "M" ? unit.n : s1, had: at.had };
    if (at.k === "P") seat = { ...seat, s: at.s, p: "learn", to: undefined, dry: undefined };
  } else {
    const first = unitsFor({ grade, at: null, had: at?.had ?? [] }, units)[0];
    seat = { ...newSeat(now, first ? { u: first.u, k: "T", s: 1 } : undefined), ...(at ? { had: [...new Set([...at.had, ...(first ? [first.u] : [])])] } : {}) };
  }
  const id = await ctx.db.insert("sheetSeats", { sid: s._id, name: s.name, grade, ...(s.demo ? { demo: true } : {}), here: false, ...(seat as Omit<SeatDoc, "_id" | "_creationTime" | "sid" | "name" | "grade" | "here">) });
  return readSeat((await ctx.db.get(id))!);
}

// ---------------------------------------------------------------- the story of a skill

/** His story of this skill, or of the unit's Mixed sheet (the last one, when he had to do it again). */
export const runOf = (ctx: QueryCtx, sid: Id<"students">, x: Pick<Seat, "u" | "k" | "s">) =>
  ctx.db
    .query("sheetRuns")
    .withIndex("by_sid", (q) => q.eq("sid", sid).eq("u", x.u as UnitId).eq("k", x.k).eq("s", x.s))
    .order("desc")
    .first();
/** The lines a story keeps: far more than any skill has taps. */
const EV_MOST = 200;

export type RunPatch = Partial<Pick<Doc<"sheetRuns">, "sig1" | "sig2" | "sig3" | "done" | "x" | "pct" | "again">> & { tries?: true; red?: true };
/** One line more in his story of `x` (begun when it isn't there). Returns the row as it was before, for Undo. */
export async function tell(ctx: MutationCtx, d: SeatDoc, x: Pick<Seat, "u" | "k" | "s">, v: number, ev: RunEv, more: RunPatch = {}): Promise<{ id: Id<"sheetRuns">; before: Doc<"sheetRuns"> | null } | null> {
  // (At the desk before his unit's first sheet there is no skill to tell of.)
  if (!x.u || (x.k === "S" && x.s === 0)) return null;
  const { tries, red, ...set } = more;
  const run = await runOf(ctx, d.sid, x);
  if (!run) {
    const id = await ctx.db.insert("sheetRuns", { sid: d.sid, ...(d.demo ? { demo: true } : {}), u: x.u as UnitId, k: x.k, s: x.s, v, at: ev.at, up: ev.at, tries: tries ? 1 : 0, reds: red ? 1 : 0, ...set, ev: [ev] });
    return { id, before: null };
  }
  await ctx.db.patch(run._id, { ...set, up: ev.at, ...(tries ? { tries: run.tries + 1 } : {}), ...(red ? { reds: run.reds + 1 } : {}), ev: [...run.ev, ev].slice(-EV_MOST) });
  return { id: run._id, before: run };
}

// ---------------------------------------------------------------- Room 1's chairs

/** Him into Room 1, with his question: never the one the other chair has. */
export async function sendIn(ctx: MutationCtx, d: SeatDoc, here: readonly SeatDoc[], units: readonly UnitIn[], at: number, by?: string): Promise<SeatDoc> {
  const out = step(stateOf(d), { o: "send" }, units, d.grade, at);
  if ("no" in out) return d;
  const seat = out.seat;
  const card = seat.u ? (await sheetAt(ctx, seat.u as UnitId, seat.s))?.card : null;
  const other = here.find((x) => x._id !== d._id && x.p === "room1" && x.u === seat.u && x.s === seat.s && x.ask !== undefined);
  const ask = pickAsk(card ? card.ask.map((a) => a.type) : [0, 0, 0], seat, other?.ask ?? null);
  await tell(ctx, d, seat, units.find((x) => x.u === seat.u)?.v ?? 0, { o: "send", p: "room1", at, ask, ...(by ? { by } : {}) });
  return await writeSeat(ctx, d, { ...seat, ask });
}

/** A chair is free: the next name goes in, until both are taken or nobody waits. */
export async function fillChairs(ctx: MutationCtx, now: number): Promise<void> {
  let here = await seatsHere(ctx);
  let units: UnitIn[] | null = null;
  while (here.filter((x) => x.p === "room1").length < CHAIRS) {
    const next = nextForRoom1(here);
    if (!next) return;
    units ??= await unitsIn(ctx);
    const sat = await sendIn(ctx, next, here, units, now);
    if (sat.p !== "room1") return;
    here = here.map((x) => (x._id === sat._id ? sat : x));
  }
}

// ---------------------------------------------------------------- the seats follow the students

/** What a mutation wrote to students (convex/lib/fn.ts): who may be in class now, who may have gone, whose name or grade changed. */
export type SeatWrites = { in: Set<string>; out: Set<string>; who: Set<string> };
export const noSeatWrites = (): SeatWrites => ({ in: new Set(), out: new Set(), who: new Set() });
/** Notes a write to a student's row. */
export function noteSeat(w: SeatWrites, id: string, value: Record<string, unknown>): void {
  if (value.present === true || value.sheet === true || value.archived === false) w.in.add(id);
  if (value.present === false || value.archived === true || ("sheet" in value && !value.sheet)) w.out.add(id);
  if ("name" in value || "grade" in value) w.who.add(id);
}

const inClass = (s: Doc<"students"> | null): s is Doc<"students"> => !!s && !!s.sheet && s.present && !s.archived;

/** Every seat as its student is now: here, gone home, his name, his grade. */
export async function syncSeats(ctx: MutationCtx, w: SeatWrites, now: number): Promise<void> {
  if (!w.in.size && !w.out.size && !w.who.size) return;
  let moved = false;
  if (w.out.size) {
    for (const d of await seatsHere(ctx)) {
      // (A rehearsal's made-up students are here without being signed in: only their end takes them away.)
      if (!w.out.has(d.sid) || d.demo) continue;
      const s = await ctx.db.get(d.sid);
      if (inClass(s)) continue;
      await seatLeaves(ctx, d, now);
      moved = true;
    }
  }
  let units: UnitIn[] | null = null;
  for (const id of w.in) {
    const s = await ctx.db.get(id as Id<"students">);
    if (!inClass(s)) continue;
    const d = await ensureSeat(ctx, s, (units ??= await unitsIn(ctx)), now);
    if (d.here) continue;
    await seatComes(ctx, { ...d, name: s.name, grade: s.grade ?? 0 }, Math.max(s.lastInAt ?? 0, s.sheetAt ?? 0) || now);
    moved = true;
  }
  for (const id of w.who) {
    const s = await ctx.db.get(id as Id<"students">);
    const d = s?.sheet || s?.sheetAt ? await seatOf(ctx, s._id) : null;
    if (s && d && (d.name !== s.name || d.grade !== (s.grade ?? 0))) await ctx.db.patch(d._id, { name: s.name, grade: s.grade ?? 0 });
  }
  if (moved) await fillChairs(ctx, now);
}

/** He comes: he goes on where he stopped, from now on. */
export async function seatComes(ctx: MutationCtx, d: SeatDoc, at: number): Promise<SeatDoc> {
  const seat = backAgain(stateOf(d), at);
  const run = await runOf(ctx, d.sid, seat);
  if (run) await ctx.db.patch(run._id, { ev: [...run.ev, { o: "here", p: seat.p, at, g: seat.g }].slice(-EV_MOST) });
  await forgetTaps(ctx, d.sid);
  return await writeSeat(ctx, d, seat, { here: true, inAt: at, last: undefined });
}

/** He goes home (or the class ended, or he was never here): he keeps his place, never Room 1's chair. */
export async function seatLeaves(ctx: MutationCtx, d: SeatDoc, now: number): Promise<void> {
  const visit = await lastVisit(ctx, d.sid);
  // His own way out of the register (a class closed later says when it really ended); his sign-in taken back = he never came.
  const came = visit !== null && visit.inAt >= (d.inAt ?? 0);
  const at = Math.max(d.since, came && visit.outAt !== undefined ? visit.outAt : now);
  const seat = leaveSeat(stateOf(d), at);
  const run = await runOf(ctx, d.sid, stateOf(d));
  if (run) {
    const tail = run.ev[run.ev.length - 1];
    const ev = !came && tail?.o === "here" ? run.ev.slice(0, -1) : [...run.ev, { o: "home", p: seat.p, at, g: seat.g }];
    await ctx.db.patch(run._id, { ev: ev.slice(-EV_MOST) });
  }
  await forgetTaps(ctx, d.sid);
  await writeSeat(ctx, d, seat, { here: false, last: undefined });
}

/** A tap from before he went or came is no longer to be taken back. */
async function forgetTaps(ctx: MutationCtx, sid: Id<"students">) {
  const row = await undoOf(ctx, sid);
  if (row) await ctx.db.patch(row._id, { tap: undefined });
}
export const undoOf = (ctx: QueryCtx, sid: Id<"students">) =>
  ctx.db
    .query("sheetUndo")
    .withIndex("by_sid", (q) => q.eq("sid", sid))
    .first();

// ---------------------------------------------------------------- a sheet's questions and answers

/** A skill's theory sheet and interview card (null: none in the app). */
export const sheetAt = async (ctx: QueryCtx, unitId: UnitId, s: number): Promise<TheorySkill | null> =>
  ((
    await ctx.db
      .query("theorySheets")
      .withIndex("by_unit", (q) => q.eq("unitId", unitId).eq("s", s))
      .first()
  )?.sheet as TheorySkill | undefined) ?? null;

/** A question of his practice sheet: its number in the book, its Type in words ("Type 2"; on the Mixed sheet "S2 · Type 4"), the skill's own Types of it, its answer as the key has it. */
export type PaperQ = { q: number; ty: string; t: number[]; a?: string; parts?: { p: string; a: string; ty: string }[] };
export type Paper =
  /** What belongs to his theory sheet: the Types' names, Room 1's card, the guided questions' answers (null: no sheet in the app). */
  | { side: "T"; types: string[]; card: { why: string; good: string; wrong: string; ask: CardAsk[] } | null; guided: { type: number; a: string }[] }
  /** What belongs to his practice sheet: its questions (none: the book has no such level). */
  | { side: "P"; types: string[]; qs: PaperQ[] };

/**
 * What a post reads of one sheet, from the app's own rows as they are now: the theory side reads the sheet and the book's
 * skills, the practice side the book, its skills and its key; the phone gets that skill's only. null = not in the app.
 */
export async function paperAt(ctx: QueryCtx, unitId: UnitId, side: "T" | "P", k: On, s: number): Promise<Paper | null> {
  const unit = await ctx.db.get(unitId);
  if (!unit) return null;
  const row = await ctx.db
    .query("skillTags")
    .withIndex("by_book", (q) => q.eq("unitId", unitId).eq("stage", "master"))
    .first();
  // The question book is cut from Teach's list: its skills carry the Types' names as Teach writes them.
  const id = skillId(unit.key, s);
  const types = k === "S" ? (row?.skills.find((x) => x.id === id && !x.mix)?.types ?? []).map((t) => t.ta) : [];
  if (side === "T") {
    const sheet = k === "S" ? await sheetAt(ctx, unitId, s) : null;
    if (!sheet) return null;
    const { good, wrong, ask } = sheet.card;
    return { side, types, card: { why: sheet.why, good, wrong, ask: ask.map((x) => ({ type: x.type, q: x.q, a: x.a })) }, guided: sheet.guided.filter((g) => !g.off).map((g) => ({ type: g.type, a: g.a })) };
  }
  const book = await bookFor(ctx, unitId, "master");
  const levels = book?.data.kind === "master" ? book.data.levels.filter((l) => (k === "M" ? l.mix : l.skill === id && !l.mix)) : [];
  if (!levels.length) return null;
  const key = new Map(((await keyRow(ctx, unitId, "master"))?.answers ?? []).map((x) => [x.q, x]));
  const tags = row?.tags ?? [];
  const qs = levels.flatMap((l) =>
    Array.from({ length: l.to - l.from + 1 }, (_, i): PaperQ => {
      const q = l.from + i;
      const words = typeWords(unit.key, tags, l, q);
      const a = key.get(q);
      return { q, ty: words.all, t: k === "S" ? typesOfQ(tags, q, id) : [], ...(a?.parts ? { parts: a.parts.map((p) => ({ p: p.p, a: p.a, ty: words.part(p.p) })) } : { a: a?.a ?? "" }) };
    }),
  );
  return { side, types, qs };
}
