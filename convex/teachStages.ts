// A unit's teaching stages on the T page (22 Dec 2026; the rules and the why are in convex/lib/teachStages.ts). Thin on
// purpose, so nothing here can slow a phone: only Settings → Books and the T page ask for these.
// - `has`: which units have their stages (Settings → Books: the three dots of a T). Numbers only, never a plan.
// - `get`: one unit's plan, and what is wrong with it for the workbook as it is now (a book saved anew may have other
//   numbers: the page says so instead of showing a wrong question).
// The save, and a chat's reading, go through the Claude link (convex/link.ts, `ask` / `tell` "stages").

import { v } from "convex/values";
import { query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { viewer } from "./lib/auth";
import { asMaster, bookFor, keyRow } from "./lib/backend";
import type { MasterData } from "./lib/book";
import { numbersIn } from "./lib/planBook";
import { placesProblems, type TeachPlan } from "./lib/teachStages";

const token = v.optional(v.string());

const rowOf = (ctx: QueryCtx, unitId: Id<"units">) =>
  ctx.db
    .query("teachStages")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .first();
const planRow = (ctx: QueryCtx, unitId: Id<"units">) =>
  ctx.db
    .query("teachPlans")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .first();

/** A unit's stages with who saved them and when (null: none yet), our own questions with the numbers they have in the book as it is now. */
export async function stagesOf(ctx: QueryCtx, unitId: Id<"units">): Promise<{ plan: TeachPlan; by: string; updatedAt: number } | null> {
  const row = await rowOf(ctx, unitId);
  const p = row ? await planRow(ctx, unitId) : null;
  return row && p ? { plan: numbersIn(p.plan as TeachPlan, await stagesBook(ctx, unitId)), by: row.by, updatedAt: row.updatedAt } : null;
}

/** The workbook a unit's stages place the questions of (null: none in the app yet). */
export async function stagesBook(ctx: QueryCtx, unitId: Id<"units">): Promise<MasterData | null> {
  const book = await bookFor(ctx, unitId, "master");
  return book && book.data.kind === "master" ? asMaster(book) : null;
}

/** A checked plan in place of the one before; true = the unit's first. */
export async function putStages(ctx: MutationCtx, unitId: Id<"units">, plan: TeachPlan, by: string, now: number): Promise<boolean> {
  const row = await rowOf(ctx, unitId);
  const p = await planRow(ctx, unitId);
  const said = { skills: plan.skills.length, types: plan.skills.reduce((a, s) => a + s.types.length, 0), by, updatedAt: now };
  if (row) await ctx.db.patch(row._id, said);
  else await ctx.db.insert("teachStages", { unitId, ...said });
  if (p) await ctx.db.patch(p._id, { plan });
  else await ctx.db.insert("teachPlans", { unitId, plan });
  return !row;
}

/** Which units have their stages: a small row each. */
export const has = query({
  args: { token },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "books");
    const rows = await ctx.db.query("teachStages").collect();
    return rows.map((r) => ({ unitId: r.unitId, skills: r.skills }));
  },
});

export type StagesUnit = {
  unit: { key: string; grade: number; code: string; ta: string; en: string };
  plan: TeachPlan;
  by: string;
  updatedAt: number;
  /** What no longer fits the workbook ("" = everything does). */
  stale: string;
};

/** One unit's stages (null: none yet). */
export const get = query({
  args: { token, unitId: v.id("units") },
  handler: async (ctx, args): Promise<StagesUnit | null> => {
    await viewer(ctx, args.token, "books");
    const u = await ctx.db.get(args.unitId);
    const has = u ? await stagesOf(ctx, args.unitId) : null;
    if (!u || !has) return null;
    const { plan } = has;
    const key = await keyRow(ctx, args.unitId, "master");
    const bad = placesProblems(plan, await stagesBook(ctx, args.unitId), key?.answers ?? null);
    return { unit: { key: u.key, grade: u.grade, code: u.code, ta: u.ta, en: u.en }, ...has, stale: bad.slice(0, 3).join(" ") };
  },
});
