// The Halls page's server (1 Jan 2027, part 2 of the class of two halls; the rules: convex/lib/halls.ts, the rows:
// convex/lib/hallSeats.ts). Five posts on one page, any teacher at any post, so every function asks for the page's own
// permission (`halls`) and none for money or a job.
// - `board`: the seats of everyone in class (small rows, by an index: never the old class's board). `units`: names, once.
//   `paper`: the questions and answers of one skill, the version he holds. `others`: ticked and not in class.
// - `tap`: one tap at a post. It says where the phone saw him: he is somewhere else by now (two phones) = refused, in words.
//   It carries its own number and time: sent late or twice (weak data) it counts once, at the minute it was tapped. With it go
//   his skill's story (`sheetRuns`), the copy that leaves its rack and his next sheet for the print list (`nextStep`), and
//   the next name into Room 1's free chair (`fillChairs`).
// - `undo`: the last tap on him, for two minutes, whole: his seat, his story, the copy.
// - `hold`: a teacher has him in front of her. Two at one post (three papers wait: Hall 2's teacher corrects too) would else both
//   be shown the same student, and marks would land on the wrong one.
// - `rehearse` / `endRehearsal` (the owner): made-up students for the teachers' rehearsal: the same page, in no number and on
//   no print list; ended, nothing of them stays.

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { actor, viewer } from "./lib/auth";
import { currentSession, fail, getStudent, log, touch, wipeStudent } from "./lib/backend";
import { mutation } from "./lib/fn";
import { HOLD_MS, mayTap, nextSheet, placeWords, step, TAPS, UNDO_MS, withOther, type RunEv, type Seat, type Tap } from "./lib/halls";
import { ensureSeat, fillChairs, paperAt, runOf, seatOf, seatsHere, sendIn, stateOf, tell, undoOf, writeSeat, type Paper, type RunPatch, type SeatDoc } from "./lib/hallSeats";
import { nextStep, undoStep, unitsIn, type StepDone, type UnitIn } from "./lib/sheetRows";
import { seatGive, seatOn, seatPlace } from "./schema";

const token = v.optional(v.string());

/** A seat as the posts read it. */
export type HallSeat = Omit<SeatDoc, "_id" | "_creationTime">;
const rowOf = (d: SeatDoc): HallSeat => {
  const { _id, _creationTime, ...row } = d;
  return row;
};
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/** Everyone in class, with his place: read live by the posts' phones. */
export const board = query({
  args: { token },
  handler: async (ctx, args): Promise<HallSeat[]> => {
    await viewer(ctx, args.token, "halls");
    return (await seatsHere(ctx)).map(rowOf).sort(byName);
  },
});

export type HallUnit = Omit<UnitIn, "set">;
/** The units with sheets: their names, their skills' names. Changes only when a unit's sheets do. */
export const units = query({
  args: { token },
  handler: async (ctx, args): Promise<HallUnit[]> => {
    await viewer(ctx, args.token, "halls");
    return (await unitsIn(ctx)).map(({ set: _set, ...u }) => u);
  },
});

/** One skill's questions, answers and evaluation card (or the skill check's, the unit test's), of the version he holds. */
export const paper = query({
  args: { token, u: v.id("units"), v: v.number(), k: seatOn, s: v.number() },
  handler: async (ctx, args): Promise<Paper | null> => {
    await viewer(ctx, args.token, "halls");
    return await paperAt(ctx, args.u, args.v, args.k, args.s);
  },
});

export type HallOther = { sid: string; name: string; grade: number; seat: HallSeat | null };
/** Ticked, and not in class now: the desk puts them right from their folders (the class ran on paper, or he went home). */
export const others = query({
  args: { token },
  handler: async (ctx, args): Promise<HallOther[]> => {
    await viewer(ctx, args.token, "halls");
    const out: HallOther[] = [];
    for (const s of await ctx.db.query("students").withIndex("by_sheet", (q) => q.eq("sheet", true)).collect()) {
      if (s.archived || s.test || s.demo) continue;
      const d = await seatOf(ctx, s._id);
      if (!d?.here) out.push({ sid: s._id, name: s.name, grade: s.grade ?? 0, seat: d ? rowOf(d) : null });
    }
    return out.sort(byName);
  },
});

// ---------------------------------------------------------------- one tap

/** A tap's own number, made on the phone. */
const tapId = (id: string) => /^[A-Za-z0-9_-]{8,40}$/.test(id);
/** A tap kept on a phone longer than this is no longer sent: the class it was for is over. */
export const LATE_MOST_MS = 12 * 60 * 60_000;
/** The phone's idea of when he came to this place may be off by its clock. */
const SAME_STAY_MS = 5_000;
/** Two phones on one student within this long are at the same moment of his way. */
const ON_HIS_WAY_MS = 60_000;
/**
 * The class's "last active" time from the halls: the class's row wakes the board of before on every phone, and there is a tap
 * every half minute here. A class goes stale after four hours: a quarter of an hour is soon enough.
 */
const TOUCH_MS = 15 * 60_000;
/** The last taps' numbers kept with a student. */
const IDS_KEPT = 12;

const ago = (ms: number) => (ms < 60_000 ? "just now" : `${Math.round(ms / 60_000)} min ago`);

/** Where he is now and who moved him: why a tap from another phone no longer fits. */
const elsewhere = (d: SeatDoc, now: number): string => `${d.name} is ${placeWords(d)} by now${d.last ? ` (${d.last.by}, ${ago(now - d.last.at)})` : ""}.`;

/** The student, his seat and the units, for a tap. */
async function forTap(ctx: Parameters<typeof ensureSeat>[0], sid: Id<"students">, now: number): Promise<{ s: Doc<"students">; d: SeatDoc; units: UnitIn[] }> {
  const s = await getStudent(ctx, sid);
  if (!s.sheet || s.archived) fail(`${s.name} is not in the class of two halls (Settings → Students).`);
  const all = await unitsIn(ctx);
  return { s, d: await ensureSeat(ctx, s, all, now), units: all };
}

export const tap = mutation({
  args: {
    token,
    sid: v.id("students"),
    /** The tap's own number: the same one again (sent twice on weak data) changes nothing. */
    id: v.string(),
    o: v.union(...TAPS.map((o) => v.literal(o))),
    /** When it was tapped, on the server's clock. */
    at: v.optional(v.number()),
    /** Where the phone saw him: his place, since when, on what. */
    from: v.optional(v.object({ p: seatPlace, since: v.number(), k: seatOn, s: v.number() })),
    t: v.optional(v.number()),
    ty: v.optional(v.array(v.number())),
    x: v.optional(v.array(v.number())),
    ask: v.optional(v.number()),
    put: v.optional(v.object({ u: v.id("units"), k: seatOn, s: v.number(), p: seatPlace, to: v.optional(seatGive), back: v.optional(v.boolean()) })),
  },
  handler: async (ctx, a) => {
    const me = await actor(ctx, a.token, ["halls"]);
    const now = Date.now();
    if (!tapId(a.id)) fail("That tap has no number of its own. Reload the page.");
    if (a.at !== undefined && now - a.at > LATE_MOST_MS) fail("That tap is from another class.");
    const { s, d, units: all } = await forTap(ctx, a.sid, now);
    const undone = await undoOf(ctx, s._id);
    if (undone?.ids.includes(a.id)) return { ok: true };
    if (a.o !== "put") {
      if (!d.here) fail(`${s.name} is not signed in. Sign him in first (+ at the desk).`);
      const f = a.from;
      const stay = !!f && f.k === d.k && f.s === d.s && f.p === d.p && Math.abs(f.since - d.since) < SAME_STAY_MS;
      if (!stay) {
        // Two phones, the same tap: the second one changes nothing, and nobody has to read about it.
        const was = undone?.tap?.seat as Seat | undefined;
        if (f && was && d.last?.o === a.o && was.p === f.p && was.k === f.k && was.s === f.s && now - d.last.at < UNDO_MS) return { ok: true };
        const on = !!f && f.k === d.k && f.s === d.s && f.p !== d.p;
        // The app called him in a moment before the desk did.
        if (a.o === "send" && on && d.p === "room1") return { ok: true };
        // The app itself moves him between a look and a tap: into Room 1. His guided questions are done all the same.
        const called = a.o === "guided" && on && d.p === "room1";
        // Another phone moved him a moment ago, and this tap is as true where he is now: his practice sheet was tapped out while
        // he sat down in Room 2.
        const onHisWay = on && now - d.since < ON_HIS_WAY_MS && mayTap(stateOf(d), a.o);
        if (!called && !onHisWay) fail(elsewhere(d, now));
      }
    }
    const at = Math.min(now, Math.max(a.at ?? now, a.o === "put" ? 0 : d.since));
    const before = stateOf(d);
    const t: Tap = { o: a.o, t: a.t, ty: a.ty, x: a.x, ask: a.ask, put: a.put };
    const out = step(before, t, all, d.grade, at);
    if ("no" in out) fail(`${s.name}: ${out.no}.`);
    const after = out.seat;
    const last = { id: a.id, o: a.o, at, by: me.name };

    // His skill's story: a sheet given or a place put right belongs to the new one, every other tap to the one he was on.
    const on = a.o === "give" || a.o === "put" ? after : before;
    let run: { id: Id<"sheetRuns">; before: Doc<"sheetRuns"> | null } | null;
    let seated: SeatDoc;
    if (a.o === "send") {
      const had = await runOf(ctx, s._id, before);
      seated = await sendIn(ctx, d, await seatsHere(ctx), all, at, me.name);
      const is = await runOf(ctx, s._id, before);
      run = is ? { id: is._id, before: had } : null;
    } else {
      const ev: RunEv = { o: a.o, p: after.p, at, by: me.name, g: after.g, ...(a.t !== undefined ? { t: a.t } : {}), ...(a.ask !== undefined ? { ask: a.ask } : {}), ...(a.x ? { x: a.x } : {}) };
      const said = await runOf(ctx, s._id, on);
      const more: RunPatch = {
        ...(a.o === "sign" ? { sig1: at } : {}),
        ...(a.o === "sign2" ? { sig2: at } : {}),
        ...(a.o === "type" ? { tries: true as const } : {}),
        ...(out.red ? { red: true as const } : {}),
        ...(out.done || (a.put?.p === "desk" && !(a.put.k === "C" && a.put.to?.k === "C")) ? { done: at } : {}),
        ...(a.o === "give" && after.p === "door" ? { skip: true as const } : {}),
        // The first correction of each side is the one that counts.
        ...(a.o === "marks" ? (before.k !== "S" ? { x: a.x ?? [] } : before.back ? (said?.back ? {} : { back: a.x ?? [] }) : said?.front ? {} : { front: a.x ?? [] }) : {}),
      };
      run = await tell(ctx, d, on, on === after ? (after.k === "S" ? after.tv : after.pv) : before.k === "S" ? before.tv : before.pv, ev, more);
      seated = await writeSeat(ctx, d, after);
    }

    // The copy he took and the next sheet he gets, for the racks and the print list. Never a made-up student's.
    let done: StepDone | null = null;
    const to = d.demo ? null : nextSheet(after, all, d.grade);
    if (to) done = await nextStep(ctx, { s, units: all, to, skip: after.skip, at, now, by: me.name, got: out.got, jump: a.o === "put" });

    await writeSeat(ctx, seated, stateOf(seated), { last });
    const kept = { sid: s._id, ids: [...(undone?.ids ?? []), a.id].slice(-IDS_KEPT), tap: { id: a.id, at, seat: { ...before, last: d.last }, ...(run ? { run } : {}), ...(done ? { step: done } : {}) } };
    if (undone) await ctx.db.replace(undone._id, kept);
    else await ctx.db.insert("sheetUndo", kept);
    await fillChairs(ctx, now);
    await touch(ctx, await currentSession(ctx, now), now, TOUCH_MS);
    return { ok: true };
  },
});

/** The last tap on him taken back, within two minutes (and a little more for a slow phone). */
export const undo = mutation({
  args: { token, sid: v.id("students"), /** The tap to take back. */ tap: v.string(), /** This one's own number. */ id: v.string() },
  handler: async (ctx, a) => {
    await actor(ctx, a.token, ["halls"]);
    const now = Date.now();
    if (!tapId(a.id)) fail("That tap has no number of its own. Reload the page.");
    const s = await getStudent(ctx, a.sid);
    const row = await undoOf(ctx, s._id);
    const d = await seatOf(ctx, s._id);
    if (row?.ids.includes(a.id)) return { ok: true };
    if (!d || !row?.tap || row.tap.id !== a.tap) fail(d ? `${elsewhere(d, now)} The desk can put him right.` : `${s.name} has no seat in the halls.`);
    if (now - row.tap.at > UNDO_MS + 60_000) fail(`${s.name}: Undo is for two minutes. The desk can put him right.`);
    const { last, ...seat } = row.tap.seat as Seat & { last?: SeatDoc["last"] };
    await writeSeat(ctx, d, seat, { last });
    const run = row.tap.run as { id: Id<"sheetRuns">; before: Doc<"sheetRuns"> | null } | undefined;
    if (run && (await ctx.db.get(run.id))) {
      if (!run.before) await ctx.db.delete(run.id);
      else {
        const { _id, _creationTime, ...was } = run.before;
        await ctx.db.replace(run.id, was);
      }
    }
    if (row.tap.step) await undoStep(ctx, row.tap.step as StepDone, now);
    await ctx.db.replace(row._id, { sid: row.sid, ids: [...row.ids, a.id].slice(-IDS_KEPT) });
    await fillChairs(ctx, now);
    return { ok: true };
  },
});

/**
 * She has him in front of her: the other phones at this post go on with the next one. `hand` = she picked him herself (that
 * counts, whoever had him); else her phone shows him as the next one, and it never takes him from somebody. `was` = whom she had
 * before. Any tap on him ends it.
 */
export const hold = mutation({
  args: { token, sid: v.id("students"), /** Since when he waits there, as her phone saw it. */ since: v.number(), hand: v.optional(v.boolean()), was: v.optional(v.id("students")) },
  handler: async (ctx, a) => {
    const me = await actor(ctx, a.token, ["halls"]);
    const now = Date.now();
    if (a.was && a.was !== a.sid) {
      const before = await seatOf(ctx, a.was);
      if (before?.held?.by === me.name) await ctx.db.patch(before._id, { held: undefined });
    }
    const d = await seatOf(ctx, a.sid);
    if (!d?.here || d.dry === undefined || Math.abs(d.since - a.since) > SAME_STAY_MS || (!a.hand && withOther(d, me.name, now))) return false;
    if (d.held?.by !== me.name || now - d.held.at > HOLD_MS / 2) await ctx.db.patch(d._id, { held: { by: me.name, at: now } });
    return true;
  },
});

// ---------------------------------------------------------------- the teachers' rehearsal

/** Made-up names ("Asha demo"), said out loud by the desk's phone: nobody takes one for a student of the class. */
const DEMO_NAMES = "Asha Bala Chitra Deepan Eesan Farah Ganesh Hana Irfan Jaya Kumar Latha Mano Nila Omar Priya Rafi Sana Tharun Uma".split(" ");
export const REHEARSAL_MOST = DEMO_NAMES.length;

const madeUp = async (ctx: QueryCtx) => (await ctx.db.query("students").withIndex("by_sheet", (q) => q.eq("sheet", true)).collect()).filter((s) => s.demo);

/** So many made-up students stand at the desk, each for the first unit's skill check. Before or after a class, never in one. */
export const rehearse = mutation({
  args: { token, n: v.number() },
  handler: async (ctx, a) => {
    await actor(ctx, a.token, ["owner"]);
    const now = Date.now();
    if (!Number.isInteger(a.n) || a.n < 1 || a.n > REHEARSAL_MOST) fail(`A rehearsal has 1 to ${REHEARSAL_MOST} made-up students.`);
    if ((await seatsHere(ctx)).some((d) => !d.demo)) fail("Students are in class: rehearse before or after it.");
    if ((await madeUp(ctx)).length) fail("A rehearsal is running already.");
    const all = await unitsIn(ctx);
    if (!all.length) fail("No unit has its sheets in the app yet: the rehearsal needs one.");
    const taken = new Set((await ctx.db.query("students").withIndex("by_archived", (q) => q.eq("archived", false)).collect()).map((s) => s.name.toLowerCase()));
    const names = DEMO_NAMES.map((n) => `${n} demo`).filter((n) => !taken.has(n.toLowerCase())).slice(0, a.n);
    for (const name of names) {
      const id = await ctx.db.insert("students", { name, archived: false, demo: true, present: false, grade: all[0].grade, term: 1, stage: "fighter", idleMs: 0, sheet: true, sheetAt: now });
      const d = await ensureSeat(ctx, (await ctx.db.get(id))!, all, now);
      await ctx.db.patch(d._id, { here: true, inAt: now });
    }
    await log(ctx, await currentSession(ctx, now), now, { kind: "rehearsal", by: "owner", value: `${names.length} made-up students` });
    return names.length;
  },
});

/** The rehearsal is over: its students go, with everything they did. */
export const endRehearsal = mutation({
  args: { token },
  handler: async (ctx, a) => {
    await actor(ctx, a.token, ["owner"]);
    const now = Date.now();
    const gone = await madeUp(ctx);
    for (const s of gone) await wipeStudent(ctx, s);
    if (gone.length) await log(ctx, await currentSession(ctx, now), now, { kind: "rehearsal-end", by: "owner", value: `${gone.length} made-up students` });
    await fillChairs(ctx, now);
    return gone.length;
  },
});
