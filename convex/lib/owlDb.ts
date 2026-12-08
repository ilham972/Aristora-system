// The owl's settings and his Learn page's dot, read from the database (7 Dec 2026): shared by convex/owl.ts and
// family.me (the dot on the owl button). The rules themselves are in lib/owl.ts.

import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { slDay } from "./day";
import { cleanCfg, OWL_CFG, OWL_CFG_DEFAULT, seesOwl, type OwlCfg } from "./owl";

export async function metaRow(ctx: QueryCtx, key: string) {
  return await ctx.db
    .query("meta")
    .withIndex("by_key", (q) => q.eq("key", key))
    .first();
}

/** The owner's settings (Settings → Owl); missing = the defaults (the testers only). */
export async function owlCfg(ctx: QueryCtx): Promise<OwlCfg> {
  return cleanCfg((await metaRow(ctx, OWL_CFG))?.value ?? OWL_CFG_DEFAULT);
}

export async function owlRow(ctx: QueryCtx, s: Doc<"students">["_id"]) {
  return await ctx.db
    .query("owlState")
    .withIndex("by_s", (q) => q.eq("s", s))
    .first();
}

/**
 * For family.me (`owl`): the owl on his Learn page when the owner lets him see it, with a dot when it has something
 * new (today's greeting not opened yet, or an owl line he hasn't seen). Missing = no owl for him.
 */
export async function owlBadge(ctx: QueryCtx, s: Doc<"students">, now: number): Promise<{ owl?: { on: true; dot: boolean } }> {
  const cfg = await owlCfg(ctx);
  if (!seesOwl(cfg, s)) return {};
  const row = await owlRow(ctx, s._id);
  if (!row || row.hi !== slDay(now)) return { owl: { on: true, dot: true } };
  const newest = await ctx.db
    .query("owlTalk")
    .withIndex("by_s", (q) => q.eq("s", s._id))
    .order("desc")
    .first();
  return { owl: { on: true, dot: !!newest && newest.by === "owl" && newest.at > (row.seen ?? 0) } };
}
