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
 * For family.me (`owl`): Aristoo for him when the owner lets him see it, with a dot when it has something new (today's
 * greeting not opened yet: `wait`, or an owl line he hasn't seen), and the newest line for its row on Us's list (10 Dec
 * 2026, his "put that inside the us page ... as one of person": `last`, cut short). Missing = no owl for him.
 */
export type OwlBadge = { on: true; dot: boolean; wait?: true; last?: { ta: string; by: "me" | "owl"; at: number } };
export async function owlBadge(ctx: QueryCtx, s: Doc<"students">, now: number): Promise<{ owl?: OwlBadge }> {
  const cfg = await owlCfg(ctx);
  if (!seesOwl(cfg, s)) return {};
  const row = await owlRow(ctx, s._id);
  const newest = await ctx.db
    .query("owlTalk")
    .withIndex("by_s", (q) => q.eq("s", s._id))
    .order("desc")
    .first();
  const wait = !row || row.hi !== slDay(now);
  const last = newest ? { last: { ta: newest.ta.length > 120 ? `${newest.ta.slice(0, 119)}…` : newest.ta, by: newest.by, at: newest.at } } : {};
  return { owl: { on: true, dot: wait || (!!newest && newest.by === "owl" && newest.at > (row?.seen ?? 0)), ...(wait ? { wait: true as const } : {}), ...last } };
}
