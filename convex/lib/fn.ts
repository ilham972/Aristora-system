// Every mutation goes through here (7 Nov 2026, the race kept ready): what it writes to progress rows and students
// reaches the race rows as it ends (convex/lib/raceRows.ts), so opening the race reads one small row per student,
// never every student's whole history (the free plan's 1 GB of reading a month). Import `mutation` and
// `internalMutation` from this file, never from ./_generated/server: tests/race.test.ts checks every file.
// - The handler gets the same ctx with its db watched: insert, patch, replace and delete still go straight through; the
//   ids of progress rows written and students added, changed (a field the race copies) or deleted are noted.
// - As the handler ends, in the same transaction, the race rows follow (a handler that throws writes nothing at all).
// - Online explanations (12 Nov 2026): the progress rows written are checked against the open asks (convex/lib/help.ts).
// - Fees (9 Nov 2026): the students it signed in or out (attendance) or gave or took a book from (handouts) are noted
//   too; as it ends their fees follow (convex/lib/feeRows.ts: a day he came = a class, a printed book = its price).
// - The class list (20 Nov 2026, convex/lib/roster.ts): a student added or deleted, or his `archived` / `test` written,
//   builds the list the teachers' board reads again as it ends.
// - The class of two halls (1 Jan 2027, convex/lib/hallSeats.ts): a student signed in or out, ticked, renamed or moved to
//   another grade: his seat follows as it ends, whichever page did it.
// - Its units (1 Jan 2027, convex/lib/sheetUnits.ts): a unit's list on Teach, a theory sheet, its question book, key or tags
//   written: whether the unit is in the halls follows as it ends.

import { internalMutation as rawInternalMutation, mutation as rawMutation, type MutationCtx } from "../_generated/server";
import { syncFees } from "./feeRows";
import { noSeatWrites, noteSeat, syncSeats, type SeatWrites } from "./hallSeats";
import { syncHelp } from "./help";
import { afterWrites, noWrites, RACE_IDENTITY, type RaceWrites } from "./raceRows";
import { rebuildRoster, ROSTER_FIELDS } from "./roster";
import { kindOf, noteUnit, noteUnitGone, noUnitWrites, syncUnits, type UnitWrites } from "./sheetUnits";

type Writer = (...a: unknown[]) => Promise<unknown>;

/**
 * The ctx with its db watched (writes noted in `w`; the students whose fees may change in `money`; `list.dirty` once the
 * class list may have changed; who came, went or is called otherwise now in `seats`; the units whose sheets may have in `units`).
 */
export function watched(ctx: MutationCtx, w: RaceWrites, money?: Set<string>, list?: { dirty: boolean }, seats?: SeatWrites, units?: UnitWrites): MutationCtx {
  const db = ctx.db;
  const isProgress = (id: string) => db.normalizeId("progress", id) !== null;
  const isStudent = (id: string) => db.normalizeId("students", id) !== null;
  const feeTable = (id: string) => db.normalizeId("attendance", id) !== null || db.normalizeId("handouts", id) !== null;
  const proxy = new Proxy(db, {
    get(target, prop, receiver) {
      if (prop === "insert") {
        return async (table: string, value: unknown) => {
          const id = (await (target.insert as unknown as Writer)(table, value)) as string;
          if (table === "progress") w.progress.add(id);
          else if (table === "students") {
            w.students.add(id);
            if (list) list.dirty = true;
            if (seats) noteSeat(seats, id, value as Record<string, unknown>);
          }
          else if (money && (table === "attendance" || table === "handouts")) money.add((value as { studentId: string }).studentId);
          else if (units) noteUnit(units, db, id, null);
          return id;
        };
      }
      if (prop === "patch" || prop === "replace") {
        return async (...a: unknown[]) => {
          await (target[prop] as unknown as Writer)(...a);
          // db.patch(id, value) or db.patch(table, id, value)
          const [id, value] = (a.length >= 3 ? [a[1], a[2]] : [a[0], a[1]]) as [string, Record<string, unknown> | null];
          if (isProgress(id)) w.progress.add(id);
          else if (isStudent(id) && (prop === "replace" || !value || RACE_IDENTITY.some((k) => k in value))) w.students.add(id);
          if (list && isStudent(id) && (prop === "replace" || !value || ROSTER_FIELDS.some((k) => k in value))) list.dirty = true;
          // His name, grade or removal reach his account row (the Fees lists never read the students' rows).
          if (money && isStudent(id) && (prop === "replace" || !value || "name" in value || "grade" in value || "archived" in value)) money.add(id);
          if (seats && value && isStudent(id)) noteSeat(seats, id, value);
          if (units) noteUnit(units, db, id, prop === "replace" ? null : value);
        };
      }
      if (prop === "delete") {
        return async (...a: unknown[]) => {
          const id = (a.length >= 2 ? a[1] : a[0]) as string;
          if (money && feeTable(id)) {
            const doc = (await (target.get as unknown as Writer)(id)) as { studentId?: string } | null;
            if (doc?.studentId) money.add(doc.studentId);
          }
          const kind = units ? kindOf(db, id) : null;
          if (units && kind) noteUnitGone(units, kind, (await (target.get as unknown as Writer)(id)) as { unitId?: string; stage?: string } | null);
          await (target.delete as unknown as Writer)(...a);
          if (isProgress(id)) w.progressGone.add(id);
          else if (isStudent(id)) {
            w.studentsGone.add(id);
            if (list) list.dirty = true;
          }
        };
      }
      const v = Reflect.get(target, prop, receiver) as unknown;
      return typeof v === "function" ? (v as Writer).bind(target) : v;
    },
  });
  return { ...ctx, db: proxy };
}

type Handler = (ctx: MutationCtx, args: unknown) => unknown;

function wrap<B>(builder: B): B {
  const out = (def: Handler | { handler: Handler }) => {
    const handler = typeof def === "function" ? def : def.handler;
    const run = async (ctx: MutationCtx, args: unknown) => {
      const w = noWrites();
      const money = new Set<string>();
      const list = { dirty: false };
      const seats = noSeatWrites();
      const units = noUnitWrites();
      const res = await handler(watched(ctx, w, money, list, seats, units), args);
      await afterWrites(ctx, w, Date.now());
      if (list.dirty) await rebuildRoster(ctx);
      // Online explanations (12 Nov 2026): a question explained in class closes its thread for him by itself.
      if (w.progress.size) await syncHelp(ctx, w.progress, Date.now());
      if (money.size) await syncFees(ctx, money, Date.now());
      // (Before the seats: who signs in with this very save stands in front of the units as they are now.)
      await syncUnits(ctx, units, Date.now());
      await syncSeats(ctx, seats, Date.now());
      return res;
    };
    return (builder as unknown as (d: unknown) => unknown)(typeof def === "function" ? run : { ...def, handler: run });
  };
  return out as unknown as B;
}

/** A public mutation (the same as ./_generated/server's, the race rows kept). */
export const mutation = wrap(rawMutation);
/** An internal mutation (crons, scheduled steps), the race rows kept. */
export const internalMutation = wrap(rawInternalMutation);
