// Each sheet's own PDF, for the shop's one file (1 Jan 2027, the founder: "whatever I change I can download"). Nothing is
// uploaded: the app's PDF server (api/pdf.mjs) makes a sheet's file from what the app holds now, the first time a print needs
// it, and it is kept as long as nothing on it changes. One row a sheet (`sheetMade`): its last file, and the job making it.
// - `nowOf` = what a file is made from, as a short text (`of`); another one = the file is old. A theory sheet: its own last change,
//   its skill's name, how many skills the unit has (they stand in its head). A practice sheet and Mixed: the question book's
//   last change (a cut, a question put right, its style). Every sheet: its unit's name and number.
//   **The look of the sheets changed in the code (src/theoryPrint.ts, src/skillPrint.ts …): raise PRINT_LOOK**, or the shop
//   goes on getting the files made before.
// - One job a sheet, never twice: a mutation claims it (`claim`), the Print page's as it opens or that of a print that needs it.
// - The PDF server reads the one sheet with a **ticket** (convex/sheetMade.ts `paper`), not with anybody's sign-in.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { bookFor } from "./backend";
import { sha256Hex } from "./sha256";
import { unitsIn, type UnitIn } from "./sheetRows";
import { KIND_PAGES, markOf, refOk, roadOf, sheetKey, type ClassKind } from "./sheets";

/** Raise it when the sheets look different from the same words: every file is made anew. */
export const PRINT_LOOK = 1;
/** A job that hasn't ended by now is dead (the server stopped in the middle): it may be claimed again. */
export const JOB_MS = 4 * 60_000;
/** So long the PDF server may read a sheet with its ticket. */
export const TICKET_MS = 10 * 60_000;
/** A ticket as the app keeps it: only its hash, so the database opens nothing. */
export const ticketHash = (ticket: string) => sha256Hex(`aristora:sheet-ticket:${ticket}`);

type UnitId = Id<"units">;
type Row = Doc<"sheetMade">;
type Ref = { k: ClassKind; s: number };

/** What each sheet of this unit is made from now (`of`), and how many sides a phone counted of a theory sheet (`sides`). */
async function nowOf(ctx: QueryCtx, u: UnitIn): Promise<{ of: (r: Ref) => string; sides: (r: Ref) => number | undefined }> {
  const unitId = u.u as UnitId;
  const theory = await ctx.db
    .query("theoryUnits")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .first();
  const book = (await bookFor(ctx, unitId, "master"))?.updatedAt ?? 0;
  const line = (r: Ref) => (r.k === "T" ? theory?.list.find((l) => l.s === r.s) : undefined);
  const head = `${u.grade}|${u.code}|${u.ta}`;
  return {
    of: (r) => (r.k === "T" ? `${PRINT_LOOK}.${line(r)?.at ?? 0}.${markOf(`${head}|${u.n}|${u.skills[r.s - 1]}`)}` : `${PRINT_LOOK}.${book}.${markOf(head)}`),
    sides: (r) => line(r)?.sides,
  };
}

export type SheetFile = {
  /** Pages of one copy: its last file's; never made yet (`about`): what a phone counted of a theory sheet, else the usual. */
  pages: number;
  about?: true;
  /** ok = made from what the app holds now; failed = nobody tries again by himself (`err` says why); none = it must be made. */
  st: "ok" | "making" | "failed" | "none";
  err?: string;
};

const stateOf = (row: Row | undefined, of: string, now: number): SheetFile["st"] =>
  row?.made?.of === of ? "ok" : row?.job?.of !== of ? "none" : row.job.err ? "failed" : now - row.job.at < JOB_MS ? "making" : "none";

const rowsOf = (ctx: QueryCtx, u: UnitIn) =>
  ctx.db
    .query("sheetMade")
    .withIndex("by_sheet", (q) => q.eq("u", u.u as UnitId))
    .collect();

/** Every sheet of a unit with its file, by `sheetKey`. */
export async function filesOf(ctx: QueryCtx, u: UnitIn, now: number): Promise<Record<string, SheetFile>> {
  const made = await nowOf(ctx, u);
  const rows = await rowsOf(ctx, u);
  return Object.fromEntries(
    roadOf(u.n, u.mix).map((r): [string, SheetFile] => {
      const row = rows.find((x) => x.k === r.k && x.s === r.s);
      const st = stateOf(row, made.of(r), now);
      const pages = row?.made ? { pages: row.made.pages } : { pages: made.sides(r) ?? KIND_PAGES[r.k], about: true as const };
      return [sheetKey(u.u, r), { ...pages, st, ...(st === "failed" ? { err: row!.job!.err } : {}) }];
    }),
  );
}

/** What became of the sheets a job asked for: `mine` = claimed now, `wait` = somebody else is making them. */
export type Claimed = { ref: Ref; st: "ok" | "mine" | "wait" | "failed"; id: Id<"sheetMade">; made?: NonNullable<Row["made"]>; err?: string };

/**
 * Takes the sheets that have no file from what the app holds now and that nobody is making: one job a sheet, never twice (a
 * mutation: two phones can't both have it). A failed one is taken again only when it failed before `since`.
 */
export async function claim(ctx: MutationCtx, u: UnitIn, refs: readonly Ref[], now: number, since: number): Promise<Claimed[]> {
  const made = await nowOf(ctx, u);
  const rows = await rowsOf(ctx, u);
  const out: Claimed[] = [];
  for (const r of refs) {
    const ref = { k: r.k, s: r.s };
    const of = made.of(ref);
    const row = rows.find((x) => x.k === r.k && x.s === r.s);
    const st = stateOf(row, of, now);
    if (row && (st === "ok" || st === "making" || (st === "failed" && row.job!.at >= since))) {
      out.push({ ref, id: row._id, ...(st === "ok" ? { st, made: row.made } : st === "failed" ? { st, err: row.job!.err } : { st: "wait" as const }) });
      continue;
    }
    const job = { of, at: now };
    if (row) await ctx.db.patch(row._id, { job, h: undefined });
    out.push({ ref, st: "mine", id: row?._id ?? (await ctx.db.insert("sheetMade", { u: u.u as UnitId, ...ref, job })) });
  }
  return out;
}

/** Every night: the files of sheets no unit has any more (a unit off the halls, fewer skills) go. */
export async function sweepMade(ctx: MutationCtx): Promise<number> {
  const units = await unitsIn(ctx);
  let n = 0;
  for (const r of await ctx.db.query("sheetMade").collect()) {
    const u = units.find((x) => x.u === r.u);
    if (u && refOk(r, u)) continue;
    if (r.made) await ctx.storage.delete(r.made.file).catch(() => undefined);
    await ctx.db.delete(r._id);
    n++;
  }
  return n;
}
