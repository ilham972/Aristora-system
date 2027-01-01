// One tap on a student of the class of two halls, whole (1 Jan 2027; the rules, pure: convex/lib/halls.ts). Two doors lead here
// and do the same: a tap at a post (convex/halls.ts `tap`), and Save on the Correction page (convex/hallMarks.ts `seatMarks`:
// his whole practice sheet is corrected). With his seat go his skill's story (`sheetRuns`), the copy that leaves its rack, his
// next sheet for the print list (`nextStep`), and all of it is kept for Undo (`sheetUndo`: the last tap only).
// Room 1's free chair is the caller's last step (`fillChairs`), once for all the taps of one save.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { hallMoved } from "./hallMarks";
import { nextSheet, step, type RunEv, type Seat, type Tap } from "./halls";
import { runOf, seatsHere, sendIn, stateOf, tell, undoOf, writeSeat, type RunPatch, type SeatDoc } from "./hallSeats";
import { nextStep, undoStep, type StepDone, type UnitIn } from "./sheetRows";

/** The last taps' numbers kept with a student: one sent twice counts once. */
const IDS_KEPT = 12;
type UndoRow = Doc<"sheetUndo">;

/** A tap: what, its own number, when it was tapped, by whom. */
export type Tapping = { t: Tap; id: string; at: number; now: number; by: string };

/** Him after this tap; or why not, in words ("he is in Room 1 by now"), with nothing written. */
export async function doTap(ctx: MutationCtx, s: Doc<"students">, d: SeatDoc, units: readonly UnitIn[], x: Tapping): Promise<SeatDoc | string> {
  const { t, id, at, now, by } = x;
  const before = stateOf(d);
  const out = step(before, t, units, d.grade, at);
  if ("no" in out) return out.no;
  const after = out.seat;
  const last = { id, o: t.o, at, by };

  // His skill's story: a sheet given or a place put right belongs to the new one, every other tap to the one he was on.
  const on = t.o === "give" || t.o === "put" ? after : (out.came ?? before);
  let run: { id: Id<"sheetRuns">; before: Doc<"sheetRuns"> | null } | null;
  let seated: SeatDoc;
  if (t.o === "send") {
    const had = await runOf(ctx, s._id, before);
    seated = await sendIn(ctx, d, await seatsHere(ctx), units, at, by);
    const is = await runOf(ctx, s._id, before);
    run = is ? { id: is._id, before: had } : null;
  } else {
    const ev: RunEv = { o: t.o, p: after.p, at, by, g: after.g, ...(t.t !== undefined ? { t: t.t } : {}), ...(t.ask !== undefined ? { ask: t.ask } : {}), ...(t.x ? { x: t.x } : {}), ...(t.pct !== undefined ? { pct: t.pct } : {}) };
    const more: RunPatch = {
      ...(t.o === "sign" ? { sig1: at } : {}),
      // The Hall 1 teacher's. Nobody tapped it, and Hall 2's door gave the practice sheet for it: it is on his paper.
      ...(t.o === "checked" || (t.o === "out" && before.k === "S" && !before.back && !before.g2) ? { sig2: at } : {}),
      ...(t.o === "sign2" ? { sig3: at } : {}),
      ...(t.o === "type" ? { tries: true as const } : {}),
      ...(out.red ? { red: true as const } : {}),
      // (Put at the desk: the sheet he was on is done.)
      ...(out.done || (t.o === "put" && after.p === "desk") ? { done: at } : {}),
      // The first correction is the one that counts, and the first of the second time.
      ...(t.o === "marks" ? await firstMarks(ctx, s._id, out.came ?? before, t) : {}),
    };
    const ver = units.find((u) => u.u === on.u)?.v ?? 0;
    const came = out.came ? await tell(ctx, d, on, ver, { o: "in", p: "hand", at, by, g: true }) : null;
    run = await tell(ctx, d, on, ver, ev, more);
    if (came) run = came; // (Undo takes both lines: the story as it was before the first.)
    seated = await writeSeat(ctx, d, after);
  }

  // The copy he took and the next sheet he gets, for the racks and the print list. Never a made-up student's.
  const to = d.demo ? null : nextSheet(after, units, d.grade);
  const done = to ? await nextStep(ctx, { s, units, to, at, now, by, got: out.got, jump: out.jump, ...(out.came ? { since: before.since } : {}) }) : null;

  const sat = await writeSeat(ctx, seated, stateOf(seated), { last });
  await unitOfHis(ctx, s, sat, now);
  const undone = await undoOf(ctx, s._id);
  const kept = { sid: s._id, ids: [...(undone?.ids ?? []), id].slice(-IDS_KEPT), tap: { id, at, seat: { ...before, last: d.last }, ...(run ? { run } : {}), ...(done ? { step: done } : {}) } };
  if (undone) await ctx.db.replace(undone._id, kept);
  else await ctx.db.insert("sheetUndo", kept);
  return sat;
}

/**
 * His row says which unit he is in (`students.hall`): the board brings that question book to Correction. Written only when he
 * enters another unit: every phone of the class reads his row again.
 */
async function unitOfHis(ctx: MutationCtx, s: Doc<"students">, d: SeatDoc, now: number): Promise<void> {
  if (d.u && s.hall?.u !== d.u) await ctx.db.patch(s._id, hallMoved(s, d.u, now));
}

async function firstMarks(ctx: MutationCtx, sid: Id<"students">, before: Seat, t: Tap): Promise<RunPatch> {
  const said = await runOf(ctx, sid, before);
  if (before.back) return said?.again ? {} : { again: t.x ?? [] };
  return said?.x ? {} : { x: t.x ?? [], ...(t.pct !== undefined ? { pct: t.pct } : {}) };
}

/** His last tap taken back, whole: his seat, his story, the copy. `id` = this one's own number (unset: none to remember). */
export async function undoTap(ctx: MutationCtx, d: SeatDoc, row: UndoRow & { tap: NonNullable<UndoRow["tap"]> }, now: number, id?: string): Promise<SeatDoc> {
  const { last, ...seat } = row.tap.seat as Seat & { last?: SeatDoc["last"] };
  const sat = await writeSeat(ctx, d, seat, { last });
  const run = row.tap.run as { id: Id<"sheetRuns">; before: Doc<"sheetRuns"> | null } | undefined;
  if (run && (await ctx.db.get(run.id))) {
    if (!run.before) await ctx.db.delete(run.id);
    else {
      const { _id, _creationTime, ...was } = run.before;
      await ctx.db.replace(run.id, was);
    }
  }
  if (row.tap.step) await undoStep(ctx, row.tap.step as StepDone, now);
  const s = await ctx.db.get(d.sid);
  if (s) await unitOfHis(ctx, s, sat, now);
  await ctx.db.replace(row._id, { sid: row.sid, ids: [...row.ids, ...(id ? [id] : [])].slice(-IDS_KEPT) });
  return sat;
}
