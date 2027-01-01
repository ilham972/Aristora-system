// The seats of the class of two halls in the database (1 Jan 2027; the rules, pure: convex/lib/halls.ts).
// - `sheetSeats`: one row a ticked student. Who is here is an index, so a post's phone reads only the seats in class, never the
//   class's board (`state.*`).
// - The seats follow the students by themselves (`syncSeats`, called by convex/lib/fn.ts at the end of every mutation that
//   signed somebody in or out, ticked, renamed or removed him): nobody has to remember them. He goes home = he keeps his
//   place; he comes again = he goes on there, his minutes start then.
// - `fillChairs`: Room 1 has two chairs; one is free = the next name goes in.
// - `sheetRuns`: the story of one skill (or check, or test) of a student, every tap with its time: the numbers come from it.
// - `sheetSkills`: a version's questions and answers, a row a skill, so a post reads one skill and never a whole unit; the
//   versions before stay a while, because a student may still hold their paper.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { lastVisit } from "./backend";
import { backAgain, CHAIRS, leaveSeat, newSeat, nextForRoom1, onTheory, pickAsk, step, type Give, type On, type RunEv, type Seat } from "./halls";
import { placeOn, unitsFor, type SheetSkill, type SheetsPlan } from "./sheets";
import { stepsOf, unitsIn, type UnitIn } from "./sheetRows";

export type SeatDoc = Doc<"sheetSeats">;
type UnitId = Id<"units">;

export const seatOf = (ctx: QueryCtx, sid: Id<"students">) =>
  ctx.db
    .query("sheetSeats")
    .withIndex("by_sid", (q) => q.eq("sid", sid))
    .first();
/** The seats of everyone in class now. */
export const seatsHere = (ctx: QueryCtx) =>
  ctx.db
    .query("sheetSeats")
    .withIndex("by_here", (q) => q.eq("here", true))
    .collect();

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
 * His seat, made when he has none: a new student stands at the desk for his first unit's skill check. Tapped on the Print page
 * before the halls had a page: the sheet he gets next is known (its theory sheet in his folder: he learns it).
 */
export async function ensureSeat(ctx: MutationCtx, s: Doc<"students">, units: readonly UnitIn[], now: number): Promise<SeatDoc> {
  const had = await seatOf(ctx, s._id);
  if (had) return had;
  const grade = s.grade ?? 0;
  const at = (await stepsOf(ctx, s._id))[0];
  const unit = at ? units.find((x) => x.u === at.u) : undefined;
  let seat: Seat;
  if (at && unit && at.k !== "N" && placeOn(unit.n, { k: at.k, s: at.s }) >= 0) {
    const to: Give = { u: at.u, k: at.k, s: at.s };
    seat = { ...newSeat(now, to), skip: at.skip ?? [], had: at.had };
    if (at.k === "P") seat = { ...seat, k: "S", s: at.s, p: "learn", to: undefined, dry: undefined, tv: unit.v, pv: unit.v };
  } else {
    const first = unitsFor({ grade, at: null, had: at?.had ?? [] }, units)[0];
    seat = { ...newSeat(now, first ? { u: first.u, k: "C", s: 0 } : undefined), ...(at ? { had: [...new Set([...at.had, ...(first ? [first.u] : [])])] } : {}) };
  }
  const id = await ctx.db.insert("sheetSeats", { sid: s._id, name: s.name, grade, ...(s.demo ? { demo: true } : {}), here: false, ...(seat as Omit<SeatDoc, "_id" | "_creationTime" | "sid" | "name" | "grade" | "here">) });
  return (await ctx.db.get(id))!;
}

// ---------------------------------------------------------------- the story of a skill

/** His story of this skill, check or test (the last one, when he had to do it again). */
export const runOf = (ctx: QueryCtx, sid: Id<"students">, x: Pick<Seat, "u" | "k" | "s">) =>
  ctx.db
    .query("sheetRuns")
    .withIndex("by_sid", (q) => q.eq("sid", sid).eq("u", x.u as UnitId).eq("k", x.k).eq("s", x.s))
    .order("desc")
    .first();
/** The lines a story keeps: far more than any skill has taps. */
const EV_MOST = 200;

export type RunPatch = Partial<Pick<Doc<"sheetRuns">, "sig1" | "sig2" | "done" | "front" | "back" | "x">> & { tries?: true; red?: true; skip?: true };
/** One line more in his story of `x` (begun when it isn't there). Returns the row as it was before, for Undo. */
export async function tell(ctx: MutationCtx, d: SeatDoc, x: Pick<Seat, "u" | "k" | "s">, v: number, ev: RunEv, more: RunPatch = {}): Promise<{ id: Id<"sheetRuns">; before: Doc<"sheetRuns"> | null } | null> {
  if (!x.u) return null;
  const { tries, red, skip, ...set } = more;
  const run = await runOf(ctx, d.sid, x);
  if (!run) {
    const id = await ctx.db.insert("sheetRuns", { sid: d.sid, ...(d.demo ? { demo: true } : {}), u: x.u as UnitId, k: x.k, s: x.s, v, at: ev.at, up: ev.at, tries: tries ? 1 : 0, reds: red ? 1 : 0, ...(skip ? { skip } : {}), ...set, ev: [ev] });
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
  const paper = seat.u ? await paperAt(ctx, seat.u as UnitId, seat.tv, "S", seat.s) : null;
  const other = here.find((x) => x._id !== d._id && x.p === "room1" && x.u === seat.u && x.s === seat.s && x.ask !== undefined);
  const ask = pickAsk(paper?.k === "S" ? paper.d.card.ask.map((a) => a.type) : [0, 0, 0], seat, other?.ask ?? null);
  await tell(ctx, d, seat, seat.tv, { o: "send", p: "room1", at, ask, ...(by ? { by } : {}) });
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

// ---------------------------------------------------------------- a skill's questions and answers

export type Paper =
  | { k: "S"; d: SheetSkill }
  | { k: "C"; d: SheetsPlan["check"] }
  | { k: "U"; d: SheetsPlan["test"] };
/** A version's rows are kept until this many newer ones have come. */
const VERSIONS_KEPT = 3;

const piece = (plan: SheetsPlan, k: On, s: number): Paper | null => (k === "C" ? { k, d: plan.check } : k === "U" ? { k, d: plan.test } : plan.skills[s - 1] ? { k, d: plan.skills[s - 1] } : null);

/** A version is the unit's from now on: its questions, a row a skill. */
export async function savePapers(ctx: MutationCtx, unitId: UnitId, v: number, plan: SheetsPlan): Promise<void> {
  for (const r of await ctx.db.query("sheetSkills").withIndex("by_unit", (q) => q.eq("unitId", unitId)).collect()) if (r.v === v || r.v <= v - VERSIONS_KEPT) await ctx.db.delete(r._id);
  const put = async (k: On, s: number) => {
    const p = piece(plan, k, s);
    if (p) await ctx.db.insert("sheetSkills", { unitId, v, k, s, d: p.d });
  };
  for (let s = 1; s <= plan.skills.length; s++) await put("S", s);
  await put("C", 0);
  await put("U", 0);
}
export async function dropPapers(ctx: MutationCtx, unitId: UnitId): Promise<void> {
  for (const r of await ctx.db.query("sheetSkills").withIndex("by_unit", (q) => q.eq("unitId", unitId)).collect()) await ctx.db.delete(r._id);
}

/**
 * The questions and answers of the paper he holds: his version's, else the version in use (null: the unit has none). A unit
 * sent in before these rows existed: out of its whole plan.
 */
export async function paperAt(ctx: QueryCtx, unitId: UnitId, v: number, k: On, s: number): Promise<Paper | null> {
  const at = async (ver: number) =>
    await ctx.db
      .query("sheetSkills")
      .withIndex("by_unit", (q) => q.eq("unitId", unitId).eq("v", ver).eq("k", k).eq("s", s))
      .first();
  const row = await at(v);
  if (row) return { k, d: row.d } as Paper;
  const unit = await ctx.db
    .query("sheetUnits")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .first();
  if (!unit || unit.v <= 0) return null;
  const live = unit.v !== v ? await at(unit.v) : null;
  if (live) return { k, d: live.d } as Paper;
  const whole = await ctx.db
    .query("sheetPlans")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId).eq("set", unit.set))
    .first();
  return whole ? piece(whole.plan as SheetsPlan, k, s) : null;
}
/** The version of the paper he works on: his theory sheet's before Hall 2, then his practice sheet's. */
export const versionOf = (seat: Seat): number => (onTheory(seat) ? seat.tv : seat.pv);
