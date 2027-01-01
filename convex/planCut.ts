// A unit's question book cut from Teach's list, in the database (31 Dec 2026, the founder: "in the teach tab you can see 10
// skills. That's big problem. Why that's not sync"; the rules, pure: lib/planBook.ts). One code, two ways in: his button on the T
// page (skillBook.ts `cut`) and a chat's `tell` "stages" with `cut` (link.ts).
// - `readyCut` reads the unit's book, key, printed questions and skills, makes the cut, and says in plain words what stops it,
//   before one row is written: a request the link refuses must leave nothing half.
// - `writeCut` writes it, everything in one go: the book, its key, its questions, its skills with their permanent keys, Teach's
//   plan in the new numbers, and what hangs on the old numbers (bookWork.ts).
// - **The skills' ids mean other skills after a cut** ("S3" was another one). Another unit's question may carry one of them, and
//   the lessons a student got name them: each goes to the skill the old one became (lib/planBook.ts `becameOf`).
// The students' marks are not touched here: the caller asks `workIn` first, and clears them only when the owner says so.

import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { moveNumbers } from "./bookWork";
import { asMaster, bookFor, keyRow } from "./lib/backend";
import { isOurs } from "./lib/book";
import { paperNo } from "./lib/path";
import { becameOf, cutBook, type Became, type CutBook } from "./lib/planBook";
import { TUTE_LEVELS } from "./lib/skillBook";
import { keyMaker, videosByKey } from "./lib/skillKeys";
import { tagKept, type Skill } from "./lib/skills";
import type { TeachPlan } from "./lib/teachStages";
import { putStages } from "./teachStages";

export type ReadyCut = {
  unit: Doc<"units">;
  made: CutBook;
  book: Doc<"books">;
  key: Doc<"keys"> | null;
  /** The unit's skills until now (null: it was never tagged). */
  row: Doc<"skillTags"> | null;
  items: Doc<"questions">[];
  became: Map<string, Became>;
  /** Other units' skills rows with a question that carries a skill of this unit whose id is another one now. */
  others: Doc<"skillTags">[];
};

/** The cut of this plan, every check done and nothing written; plain words when it can't be. */
export async function readyCut(ctx: QueryCtx, unit: Doc<"units">, plan: TeachPlan): Promise<ReadyCut | string> {
  const book = await bookFor(ctx, unit._id, "master");
  if (!book || book.data.kind !== "master") return "This unit has no workbook in the app yet.";
  if (book.tute) return TUTE_LEVELS;
  const key = await keyRow(ctx, unit._id, "master");
  const items = await ctx.db
    .query("questions")
    .withIndex("by_book", (x) => x.eq("unitId", unit._id).eq("stage", "master"))
    .collect();
  const rows = (await ctx.db.query("skillTags").collect()).filter((r) => r.stage === "master");
  const row = rows.find((r) => r.unitId === unit._id) ?? null;
  const made = cutBook(unit, { data: asMaster(book), answers: key?.answers ?? [], items }, plan, row?.skills ?? []);
  if (typeof made === "string") return made;

  // A skill with a video or a lesson never goes by itself, nor becomes another skill unseen.
  const kept = new Set(made.skills.map((s) => s.k));
  const vids = await videosByKey(ctx, unit._id);
  const lessons = await ctx.db
    .query("lessons")
    .withIndex("by_unit", (q) => q.eq("unitId", unit._id))
    .collect();
  for (const s of row?.skills ?? []) {
    if (!s.k || kept.has(s.k)) continue;
    const n = vids.get(s.k) ?? 0;
    const has = [n ? `${n} video${n > 1 ? "s" : ""}` : "", lessons.some((l) => l.sk === s.k) ? "a lesson" : ""].filter(Boolean).join(" and ");
    if (has) return `S${paperNo(unit.key, s.id)} (${s.en}) has ${has}, and Teach has no skill of that name. Take what it has off first (the question book, under S${paperNo(unit.key, s.id)}), or give a skill in Teach that name.`;
  }

  const became = becameOf(row, made);
  const turned = (id: string) => (became.get(id)?.id ?? id) !== id;
  const others = rows.filter((r) => r.unitId !== unit._id && r.tags.some((t) => [t.s, ...(t.x ?? [])].some(turned)));
  return { unit, made, book, key, row, items, became, others };
}

/** What a cut makes, in numbers: said before it (the page's sheet), after it, and in the history. */
export function cutCounts(r: ReadyCut) {
  const { data, map, skills } = r.made;
  const before = asMaster(r.book);
  const ours = data.was!.filter((q) => q === 0).length;
  return {
    skills: skills.filter((s) => !s.mix).length,
    questions: data.was!.length,
    /** Our own questions in it, and how many of them were not in the book until now. */
    ours,
    fresh: ours - [...map.keys()].filter((q) => isOurs(before, q)).length,
    mixed: data.levels.filter((l) => l.mix).reduce((a, l) => a + l.to - l.from + 1, 0),
    strips: data.levels.length,
    /** Every question keeps the number it had (only words changed in Teach): a printed copy is right still. */
    same: map.size === r.items.length && map.size === data.was!.length && [...map].every(([q, n]) => q === n),
  };
}
export type CutCounts = ReturnType<typeof cutCounts>;

/** "10 skills, 99 questions (29 of ours, 14 mixed)" */
export function cutWords(c: CutCounts): string {
  const some = [c.ours ? `${c.ours} of ours` : "", c.mixed ? `${c.mixed} mixed` : ""].filter(Boolean).join(", ");
  return `${c.skills} ${c.skills === 1 ? "skill" : "skills"}, ${c.questions} questions${some ? ` (${some})` : ""}`;
}

/** The unit's book becomes the cut. `by` = who cuts it; `said` = who wrote the plan and when (his button changes no word of it). */
export async function writeCut(ctx: MutationCtx, r: ReadyCut, by: string, said: { by: string; updatedAt: number }, now: number): Promise<void> {
  const { made, row, key } = r;
  const unitId = r.unit._id;
  const keys = await keyMaker(ctx);
  const skills = made.skills.map((s): Skill => (s.k ? s : { ...s, k: keys.fresh() }));
  await keys.save();
  if (row) await ctx.db.patch(row._id, { skills, tags: made.tags, by, updatedAt: now });
  else await ctx.db.insert("skillTags", { unitId, stage: "master", skills, tags: made.tags, by, updatedAt: now });
  if (key) await ctx.db.patch(key._id, { answers: made.answers, updatedAt: now });
  else await ctx.db.insert("keys", { unitId, stage: "master", answers: made.answers, updatedAt: now });
  // A question that stays keeps its row (a picture in it is big: written again only when it changed).
  const html = new Map(made.items.map((it) => [it.q, it.html]));
  for (const it of r.items) {
    const q = made.map.get(it.q);
    if (q === undefined || !html.has(q)) await ctx.db.delete(it._id);
    else if (q !== it.q || html.get(q) !== it.html) await ctx.db.patch(it._id, { q, html: html.get(q)! });
    if (q !== undefined) html.delete(q);
  }
  for (const [q, h] of html) await ctx.db.insert("questions", { unitId, stage: "master", q, html: h });
  await ctx.db.patch(r.book._id, { data: { ...made.data, since: now }, keyCount: made.answers.length, qCount: made.items.length, updatedAt: now });
  await putStages(ctx, unitId, made.plan, said.by, said.updatedAt);
  await moveNumbers(ctx, unitId, made.map, made.data);

  // The skills' new ids where another unit's questions, and the lessons students got, name the old ones.
  const id = (old: string) => r.became.get(old)?.id ?? old;
  for (const o of r.others) {
    const tags = o.tags.map((t) => tagKept({ ...t, s: id(t.s), x: [...new Set((t.x ?? []).map(id))].filter((x) => x !== id(t.s)) }));
    await ctx.db.patch(o._id, { tags, updatedAt: now });
  }
  for (const u of [unitId, ...r.others.map((o) => o.unitId)]) await lessonsTo(ctx, u, r.became, u === unitId);
}

/** The lessons his row of this workbook says he got, under the skills' ids now; in the cut unit's `own` rows a skill that is another one now is still to be taught. */
async function lessonsTo(ctx: MutationCtx, unitId: Id<"units">, became: ReadonlyMap<string, Became>, own: boolean): Promise<void> {
  for (const p of await ctx.db
    .query("progress")
    .withIndex("by_unit_stage", (q) => q.eq("unitId", unitId).eq("stage", "master"))
    .collect()) {
    const had = Object.entries(p.m?.sk ?? {});
    if (!p.m || !had.some(([id]) => became.has(id))) continue;
    const sk = Object.fromEntries(had.flatMap(([id, at]) => (own && became.get(id)?.same === false ? [] : [[became.get(id)?.id ?? id, at]])));
    await ctx.db.patch(p._id, { m: { ...p.m, sk } });
  }
}
