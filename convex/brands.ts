// The academies a book can be printed for (2 Dec 2026, the founder: "when I press download button, that's need to ask
// me ... that book have the watermark of it, because I am teaching in two place"). ARISTORA is the app's own (its seal
// and words are in src/skillPrint.ts); any other academy is a row of `brands`, saved through the Claude link (`tell`
// "brand", convex/link.ts) from the module skill's own files, so this public repository names no other academy.
// - `list`: their keys and names, for the choice on the T page. Small.
// - `get`: one academy whole (its seal and watermark as pictures), read once when a book is printed for it.

import { v } from "convex/values";
import { query, type MutationCtx } from "./_generated/server";
import { viewer } from "./lib/auth";
import { currentSession, log, touch } from "./lib/backend";
import { ARISTORA, brandProblem, type Brand } from "./lib/fighterFiles";
import { academies } from "./fighterFiles";

const token = v.optional(v.string());

/** Every academy a book can be printed for, ARISTORA first: keys and names only. */
export const list = query({
  args: { token },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "books");
    return await academies(ctx);
  },
});

/** One academy whole, for printing a book with its seal and words (null: ARISTORA, or no such academy). */
export const get = query({
  args: { token, key: v.string() },
  handler: async (ctx, args): Promise<Brand | null> => {
    await viewer(ctx, args.token, "books");
    if (args.key === ARISTORA) return null;
    const r = await ctx.db
      .query("brands")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    if (!r) return null;
    return { key: r.key, name: r.name, short: r.short, tagline: r.tagline, copyright: r.copyright, author: r.author, logo: r.logo, logoAr: r.logoAr, wm: r.wm, wmOpacity: r.wmOpacity };
  },
});

/** An academy saved or changed through the Claude link (`tell` "brand"): checked whole, then written. */
export async function saveBrand(ctx: MutationCtx, by: string, b: Partial<Brand>, now: number): Promise<Record<string, unknown>> {
  const bad = brandProblem(b);
  if (bad) return { ok: false, error: bad };
  const fields = {
    key: b.key as string,
    name: (b.name as string).trim(),
    short: (b.short as string).trim(),
    tagline: (b.tagline as string).trim(),
    copyright: (b.copyright as string).trim(),
    author: b.author ? b.author.trim() : undefined,
    logo: b.logo as string,
    logoAr: b.logoAr as number,
    wm: b.wm as string,
    wmOpacity: b.wmOpacity as number,
    by,
    updatedAt: now,
  };
  const was = await ctx.db
    .query("brands")
    .withIndex("by_key", (q) => q.eq("key", fields.key))
    .first();
  if (was) await ctx.db.replace(was._id, fields);
  else await ctx.db.insert("brands", fields);
  const session = await currentSession(ctx, now);
  await log(ctx, session, now, { kind: "book-save", by: "claude", value: `Claude link (${by}): the academy "${fields.key}" ${was ? "changed" : "added"}` });
  await touch(ctx, session, now);
  return { ok: true, saved: { key: fields.key, name: fields.name, made: !was } };
}
