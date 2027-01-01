// The sheets' own files, made when a print needs them (1 Jan 2027; the rules and the why: convex/lib/sheetMade.ts). Two public
// functions and the steps of the action that makes them (convex/sheetPdf.ts):
// - `warm` (the Print page, as it opens): today's sheets without a fresh file are started, so that Share is quick in the shop.
//   With none to start it still looks whether the site draws the sheets another way since (`looked`).
// - `paper` (**open on purpose**: its key is a ticket): what the PDF server (api/pdf.mjs) needs to print the one sheet this
//   ticket was made for, and nothing else. An action has no sign-in, and nobody's token is ever kept or handed on: the action
//   makes a secret of 32 random bytes for one sheet, gives the app its hash (`start`), the secret itself to the PDF server
//   alone. It opens that sheet for ten minutes at most, and nothing once the file is made.
//   (Made in the action, not in the signed-in mutation: random numbers of a Convex mutation are seeded, and what a mutation hands
//   to a scheduled function is stored.)

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { query, type QueryCtx } from "./_generated/server";
import { actor } from "./lib/auth";
import { asMaster, bookFor, fail } from "./lib/backend";
import type { MasterData } from "./lib/book";
import { feeCfg } from "./lib/feeRows";
import { internalMutation, mutation } from "./lib/fn";
import { PAPER_DEFAULT } from "./lib/money";
import { claim, JOB_MS, LOOK_KEY, lookRow, nowOf } from "./lib/sheetMade";
import { unitsIn } from "./lib/sheetRows";
import { costOfList, failedWords, LINES_MOST, refOk, sheetKey, sheetName, versionOf } from "./lib/sheets";
import { isTicket, TICKET_MS, ticketHash } from "./lib/sheetTicket";
import { storedLevels } from "./lib/skillBook";
import type { Skill, SkillTag } from "./lib/skills";
import { classKind } from "./schema";
import { printData, type TheoryPrintData } from "./theory";

const ref = v.object({ u: v.id("units"), k: classKind, s: v.number() });

/** Starts the files of these sheets that have no fresh one and that nobody is making. `again` = the failed ones too (Try again). */
export const warm = mutation({
  args: { token: v.optional(v.string()), sheets: v.array(ref), again: v.optional(v.boolean()) },
  handler: async (ctx, args): Promise<number> => {
    await actor(ctx, args.token, ["money"]);
    if (args.sheets.length > LINES_MOST) fail(`At most ${LINES_MOST} sheets at once.`);
    const now = Date.now();
    const ids: Id<"sheetMade">[] = [];
    for (const u of await unitsIn(ctx)) {
      const refs = args.sheets.filter((x) => x.u === u.u && refOk(x, u));
      if (!refs.length || u.miss) continue;
      for (const c of await claim(ctx, u, refs, now, args.again ? Infinity : 0)) if (c.st === "mine") ids.push(c.id);
    }
    await ctx.scheduler.runAfter(0, internal.sheetPdf.sheets, { ids });
    return ids.length;
  },
});

// ---------------------------------------------------------------- the PDF server's side

/** A level of the question book as its print reads it: the book's shape and names, and that level's questions alone. */
export type LevelPaper = {
  only: number;
  u: { key: string; grade: number; code: string; en: string; ta: string; data: MasterData; skills: Skill[]; tags: SkillTag[]; names: Record<string, { ta: string; en: string }>; stats: [] };
  css: string | null;
  qs: { q: number; html: string }[];
};
/** One sheet to print, or (`none`) why there is nothing to print, in words. */
export type SheetPaper = { theory: TheoryPrintData; only: number } | { level: LevelPaper } | { none: string };

async function levelPaper(ctx: QueryCtx, r: Doc<"sheetMade">): Promise<SheetPaper> {
  const unit = await ctx.db.get(r.u);
  const book = unit ? await bookFor(ctx, r.u, "master") : null;
  const tags = await ctx.db
    .query("skillTags")
    .withIndex("by_book", (q) => q.eq("unitId", r.u).eq("stage", "master"))
    .first();
  if (!unit || !book || book.data.kind !== "master" || !tags) return { none: "its question book is not in the app any more" };
  const data = asMaster(book);
  const level = storedLevels(unit.key, data, tags.tags).levels.find((l) => (r.k === "M" ? l.mix : !l.mix && l.n === r.s));
  if (!level) return { none: r.k === "M" ? "the question book has no Mixed level any more" : "this skill has no question of its own (they are all on the Mixed sheet): take it off the list with −" };
  const qs = await ctx.db
    .query("questions")
    .withIndex("by_book", (q) => q.eq("unitId", r.u).eq("stage", "master").gte("q", level.from).lte("q", level.to))
    .collect();
  const css = await ctx.db
    .query("bookCss")
    .withIndex("by_book", (q) => q.eq("unitId", r.u).eq("stage", "master"))
    .first();
  return {
    level: {
      only: level.n,
      u: { key: unit.key, grade: unit.grade, code: unit.code, en: unit.en, ta: unit.ta, data, skills: tags.skills, tags: tags.tags, names: Object.fromEntries(tags.skills.map((s) => [s.id, { ta: s.ta, en: s.en }])), stats: [] },
      css: css?.css ?? null,
      qs: qs.map((x) => ({ q: x.q, html: x.html })),
    },
  };
}

/** What one sheet's print needs, for who holds its ticket (null: no such ticket, or it is over). */
export const paper = query({
  args: { ticket: v.string() },
  handler: async (ctx, args): Promise<SheetPaper | null> => {
    if (!isTicket(args.ticket)) return null;
    const r = await ctx.db
      .query("sheetMade")
      .withIndex("by_ticket", (q) => q.eq("h", ticketHash(args.ticket)))
      .first();
    if (!r?.job || r.job.err || Date.now() - r.job.at > TICKET_MS) return null;
    if (r.k !== "T") return await levelPaper(ctx, r);
    const data = await printData(ctx, r.u, "theory", r.s - 1);
    if (!data) return { none: "this theory sheet is not in the app any more" };
    // (The interview's questions and answers are kept with a sheet; they are not on it.)
    const skills = data.plan.skills.map((x) => ({ ...x, card: { good: "", wrong: "", ask: [] } }));
    return { theory: { ...data, plan: { ...data.plan, skills } }, only: r.s - 1 };
  },
});

// ---------------------------------------------------------------- the steps of the action (convex/sheetPdf.ts)

/** How the sheets look on the site now: another look than before = every file is old (lib/sheetMade.ts). */
export const looked = internalMutation({
  args: { look: v.string() },
  handler: async (ctx, a): Promise<void> => {
    const row = await lookRow(ctx);
    if (!row) await ctx.db.insert("meta", { key: LOOK_KEY, value: a.look });
    else if (row.value !== a.look) await ctx.db.patch(row._id, { value: a.look });
  },
});

/**
 * This sheet's turn: its ticket begins, and the job says what the sheet is made from at this moment (he may have changed a word
 * since it was claimed). null = nothing to do here: another job is at it this moment, it was made meanwhile, or it can't be
 * printed now.
 */
export const start = internalMutation({
  args: { id: v.id("sheetMade"), h: v.string() },
  handler: async (ctx, a): Promise<{ of: string } | null> => {
    const r = await ctx.db.get(a.id);
    if (!r?.job || r.job.err) return null;
    const now = Date.now();
    const unit = (await unitsIn(ctx)).find((x) => x.u === r.u);
    const of = unit && !unit.miss && refOk(r, unit) ? (await nowOf(ctx, unit)).of(r) : null;
    if (of === null || r.made?.of === of) {
      await ctx.db.patch(r._id, { h: undefined, job: undefined });
      return null;
    }
    // (Claimed again for a word he changed while it waited its turn: two jobs have it in their lists.)
    if (r.h && r.job.of === of && now - r.job.at < JOB_MS) return null;
    await ctx.db.patch(r._id, { h: a.h, job: { of, at: now } });
    return { of };
  },
});

/** Its file is made (the one before goes), or it failed (`err`). Its ticket is over either way. */
export const done = internalMutation({
  args: { id: v.id("sheetMade"), of: v.string(), file: v.optional(v.id("_storage")), pages: v.optional(v.number()), bytes: v.optional(v.number()), err: v.optional(v.string()) },
  handler: async (ctx, a): Promise<void> => {
    const r = await ctx.db.get(a.id);
    if (!r?.job || r.job.of !== a.of) {
      // He changed a word while it was made: another job has the sheet as it is now.
      if (a.file) await ctx.storage.delete(a.file);
      return;
    }
    if (!a.file || !a.pages) {
      await ctx.db.patch(r._id, { h: undefined, job: { ...r.job, err: (a.err ?? "something went wrong").slice(0, 200) } });
      return;
    }
    if (r.made) await ctx.storage.delete(r.made.file).catch(() => undefined);
    await ctx.db.patch(r._id, { h: undefined, job: undefined, made: { of: a.of, file: a.file, pages: a.pages, bytes: a.bytes ?? 0, at: Date.now() } });
  },
});

/**
 * A print's sheets as they stand now: `mine` = claimed for it (to be made), `wait` = being made by another job, `failed` = what
 * couldn't be made since it was asked for, in words ("" = all well). None of the three: every file is there (`files`, in the
 * list's order), and the print has its real papers and rupees. null = nobody waits for this print any more.
 */
export const gather = internalMutation({
  args: { id: v.id("sheetPrints") },
  handler: async (ctx, a): Promise<{ mine: Id<"sheetMade">[]; wait: number; failed: string; files: { file: Id<"_storage">; n: number }[] } | null> => {
    const p = await ctx.db.get(a.id);
    if (p?.state !== "making") return null;
    const now = Date.now();
    const units = await unitsIn(ctx);
    const out = { mine: [] as Id<"sheetMade">[], wait: 0, failed: "", files: [] };
    const failed: { name: string; err: string }[] = [];
    const got = new Map<string, { file: Id<"_storage">; pages: number; v: number }>();
    for (const u of new Set(p.items.map((x) => x.u))) {
      const unit = units.find((x) => x.u === u);
      const refs = p.items.filter((x) => x.u === u);
      if (!unit || unit.miss || refs.some((x) => !refOk(x, unit))) return { ...out, failed: `${unit?.miss ?? "a sheet of this list is not in the app any more, look at the list again"}.` };
      for (const c of await claim(ctx, unit, refs, now, p.at)) {
        if (c.st === "mine") out.mine.push(c.id);
        else if (c.st === "wait") out.wait++;
        else if (c.st === "failed") failed.push({ name: sheetName(unit, c.ref), err: c.err ?? "" });
        else got.set(sheetKey(u, c.ref), { file: c.made!.file, pages: c.made!.pages, v: versionOf(unit, c.ref) });
      }
    }
    if (out.mine.length || out.wait || failed.length) return { ...out, failed: failedWords(failed) };
    const at = (x: (typeof p.items)[number]) => got.get(sheetKey(x.u, x))!;
    const sum = costOfList(p.items.map((x) => ({ n: x.n, pages: at(x).pages })), (await feeCfg(ctx))?.paper ?? PAPER_DEFAULT);
    await ctx.db.patch(p._id, { ...sum, items: p.items.map((x) => ({ ...x, v: at(x).v })) });
    return { ...out, files: p.items.map((x) => ({ file: at(x).file, n: x.n })) };
  },
});
