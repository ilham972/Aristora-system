// What people did in a unit's workbook, and what becomes of it when its questions get other numbers (23 Nov 2026, inside
// skillBook.ts `useAsWorkbook`; on its own since 31 Dec 2026: the book cut from Teach's list, planCut.ts, asks the same).
// - `workIn`: what is in it, in words. A used book's numbers are on paper and in the students' marks, so a chat never moves
//   them (link.ts); the owner may, on the T page, and then the work goes.
// - `clearWork`: it goes (his OK, 23 Nov 2026: "we can delete old data"): marks, levels, everything on its way in the old
//   numbers. Each row keeps its XP and learning days (`x0`), so the race and his days in a row stay.
// - `moveNumbers`: what hangs on a question's number and stays with the question: the answers a teacher typed for the phone,
//   and the threads of the online explanations (the teachers' voice notes in them).

import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { hasWork } from "./catalog";
import { levelOfQ, type MasterData } from "./lib/book";
import { xpBefore } from "./lib/family";

const progressIn = (ctx: QueryCtx, unitId: Id<"units">) =>
  ctx.db
    .query("progress")
    .withIndex("by_unit_stage", (q) => q.eq("unitId", unitId).eq("stage", "master"))
    .collect();

/** Every thread of an online explanation on this workbook's questions. */
const threadsOf = (ctx: QueryCtx, unitId: Id<"units">) =>
  ctx.db.query("usRooms").withIndex("by_key", (q) => q.gte("key", `h:${unitId}:`).lt("key", `h:${unitId}:\uffff`));

/**
 * What students did in a unit's workbook, in plain words ("" = nothing): marks, answers or photos from home, a level being
 * corrected or open on a phone. A used book's numbers are on paper and in their marks: fixed for the year (the founder,
 * 24 Nov 2026: "one edition a year").
 */
export async function workIn(ctx: QueryCtx, unitId: Id<"units">): Promise<string> {
  const marked = (await progressIn(ctx, unitId)).filter(hasWork).length;
  if (marked) return `${marked === 1 ? "a student has" : `${marked} students have`} marks in it`;
  if (await ctx.db.query("familyAnswers").withIndex("by_unit", (x) => x.eq("unitId", unitId)).first()) return "students answered it at home";
  if (await ctx.db.query("homePhotos").withIndex("by_unit", (x) => x.eq("unitId", unitId)).first()) return "students sent photos of it from home";
  if ((await ctx.db.query("drafts").collect()).some((r) => r.unitId === unitId)) return "a level of it is being corrected";
  if ((await ctx.db.query("claims").collect()).some((r) => r.unitId === unitId)) return "a level of it is being corrected";
  if ((await ctx.db.query("familyLive").collect()).some((r) => r.unitId === unitId)) return "a level of it is open on a phone";
  return "";
}

/** … and the online explanations on its questions ("" = none): they go along with their questions (`moveNumbers`), so only a book whose questions go too is stopped by them. */
export async function threadsIn(ctx: QueryCtx, unitId: Id<"units">): Promise<string> {
  return (await threadsOf(ctx, unitId).first()) ? "its questions have online explanations" : "";
}

/** The students with a row in this workbook, and those of them with work in it. */
export async function studentsIn(ctx: QueryCtx, unitId: Id<"units">): Promise<{ all: Set<Id<"students">>; marked: Id<"students">[] }> {
  const rows = await progressIn(ctx, unitId);
  return { all: new Set(rows.map((p) => p.studentId)), marked: rows.filter(hasWork).map((p) => p.studentId) };
}

/** The students' work in this workbook goes; their XP stays. Answers who had a row or a photo in it (their state is read again: `refresh`), and how many had marks. */
export async function clearWork(ctx: MutationCtx, unitId: Id<"units">, now: number): Promise<{ sids: Set<Id<"students">>; marked: number }> {
  const sids = new Set<Id<"students">>();
  let marked = 0;
  for (const p of await progressIn(ctx, unitId)) {
    sids.add(p.studentId);
    if (!p.m) continue;
    if (Object.keys(p.m.lv).length || Object.keys(p.m.q).length) marked++;
    const x0 = xpBefore(p.m);
    await ctx.db.patch(p._id, { m: { q: {}, lv: {}, ...(p.m.sk ? { sk: p.m.sk } : {}), ...(x0.length ? { x0 } : {}) }, updatedAt: now });
  }
  const gone = async <T extends { _id: Id<any> }>(list: T[], also?: (r: T) => Promise<void>) => {
    for (const r of list) {
      if (also) await also(r);
      await ctx.db.delete(r._id);
    }
  };
  const mine = <T extends { unitId: Id<"units"> }>(list: T[]) => list.filter((r) => r.unitId === unitId);
  await gone(mine(await ctx.db.query("drafts").collect()));
  await gone(mine(await ctx.db.query("claims").collect()));
  await gone(mine(await ctx.db.query("familyLive").collect()));
  await gone(await ctx.db.query("familyAnswers").withIndex("by_unit", (q) => q.eq("unitId", unitId)).collect());
  const photos = await ctx.db.query("homePhotos").withIndex("by_unit", (q) => q.eq("unitId", unitId)).collect();
  for (const ph of photos) sids.add(ph.studentId);
  await gone(photos, async (ph) => {
    for (const f of ph.files) await ctx.storage.delete(f).catch(() => {});
  });
  for (const sid of sids) {
    await gone(
      await ctx.db
        .query("aiChecks")
        .withIndex("by_q", (q) => q.eq("sid", sid).eq("u", unitId))
        .collect(),
      async (c) => {
        if (c.photo) await ctx.storage.delete(c.photo).catch(() => {});
      },
    );
    await gone(
      await ctx.db
        .query("helpAsks")
        .withIndex("by_sid", (q) => q.eq("sid", sid).eq("unitId", unitId))
        .collect(),
    );
  }
  return { sids, marked };
}

/**
 * What stays goes along: `map` = old number → new, `data` = the book in its new numbers. A question that is in the book no more
 * (one of our own, taken out of Teach): the answer typed for it goes, and its thread is no question's thread any more.
 */
export async function moveNumbers(ctx: MutationCtx, unitId: Id<"units">, map: ReadonlyMap<number, number>, data: MasterData): Promise<void> {
  for (const f of await ctx.db
    .query("phoneFixes")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .collect()) {
    const n = map.get(f.q);
    if (n === undefined) await ctx.db.delete(f._id);
    else await ctx.db.patch(f._id, { q: n });
  }
  for (const r of await threadsOf(ctx, unitId).collect()) {
    if (r.hq === undefined) continue;
    const n = map.get(r.hq);
    // The key's end stays as it was: a student's own thread with one teacher, the demo students' (lib/help.ts `helpKey`).
    const end = r.key!.slice(`h:${unitId}:${r.hq}`.length);
    await ctx.db.patch(r._id, n === undefined ? { hq: undefined, hn: undefined, key: undefined } : { hq: n, hn: levelOfQ(data, n)?.n, key: `h:${unitId}:${n}${end}` });
  }
}
