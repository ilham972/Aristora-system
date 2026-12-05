// A skill's lesson on the student's phone (4 Dec 2026, his plan: "Brilliant-style lessons instead of explanation
// videos ... the owl talks, the student does the maths on the screen, then he goes to the skill's Level"). The lesson
// screen is the ARISTORA Android app's own (native: mobile/src/lesson); a Stage's road is still the family app's page
// inside the app, and it draws a lesson's stop only there (his rule: "we are building this for the Aristora android
// app, not for the web app"). The rules: lib/lessons.ts; the script: lib/lessonCore.ts.
// - `stage`: the road's lesson stops: before which Level (where the skill first comes, like its video), its title,
//   done; and the videos it replaces (a voiced lesson wins over a video). Every shown (`live`) lesson, voiced or not
//   (6 Dec 2026, his call: "if there is no sound that's okay ... now please show the lesson": a line with no clip
//   plays silent, its words lit at reading speed); a lesson tester (`students.lessonTest`, a demo student) also sees
//   the hidden ones, marked `pre`.
// - `lesson`: one lesson to play: the script (his English notes left out) and each line's clip (a link to the mp3 in
//   file storage, its length, each word's times). A tester's hidden lesson too (a line without a clip plays silent).
// - `seen`: what he did: opened it (`start`), the furthest step, each check's first time (tries, right at once, the
//   usual mistake he made), finished (`end`). No XP and no marks (his rule: ask him first). Nothing for a hidden lesson
//   (a tester's checks never count as students').
// - `look`: the owner's Preview (lessons.look made its key): the same lesson, hidden or not voiced yet, nothing recorded.
// The family phone only (familyViewer / familyActor), and the Preview's key. Never a key of a workbook or another student.

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { familyActor, familyViewer, ONLINE_OK } from "./lib/auth";
import { bookFor } from "./lib/backend";
import { mutation } from "./lib/fn";
import { worldsOf } from "./lib/family";
import type { Script } from "./lib/lessonCore";
import { hashesOf } from "./lib/lessons";
import { firstLevels } from "./lib/videos";
import { lookHash, readyOf, unitLessons, voicesOf } from "./lessons";

const token = v.optional(v.string());

export type StageLesson = {
  id: Id<"lessons">;
  /** The Level it comes before. */
  n: number;
  /** Its title (the skill's Tamil name unless the script names one). */
  t: string;
  steps: number;
  /** He finished it once. */
  done: boolean;
  /**
   * Only for a lesson tester, on a lesson students don't get yet: "hidden" (not Shown on the T page). The road marks it
   * TEST. ("silent" was sent from 5 to 6 Dec 2026, when a Shown lesson still waited for its voice: no longer.)
   */
  pre?: "hidden" | "silent";
};
export type StageLessons = { at: StageLesson[]; hide: Id<"videos">[] };

/** A clip of a line: the mp3's link, its length, each spoken word's [start, end] (flat, seconds). */
export type LessonClip = { u: string; s: number; w: number[] };
export type LessonPlay = {
  id: Id<"lessons">;
  v: number;
  unit: string;
  sk: string;
  title: string;
  script: Script;
  /** Line id → its clip; a line without one plays silent (its words light at reading speed). */
  clips: Record<string, LessonClip>;
  /** The Level it comes before (null: no question needs its skill now). */
  n: number | null;
  /** He finished it before. */
  done: boolean;
  look?: true;
};

/** A unit's book and skills, for placing its lessons (null when it has no tagged workbook). */
async function bookAndTags(ctx: QueryCtx, unitId: Id<"units">) {
  const unit = await ctx.db.get(unitId);
  const book = unit ? await bookFor(ctx, unitId, "master") : null;
  const tags = book
    ? await ctx.db
        .query("skillTags")
        .withIndex("by_book", (q) => q.eq("unitId", unitId).eq("stage", "master"))
        .first()
    : null;
  if (!unit || !book || book.data.kind !== "master" || !tags) return null;
  return { unit, data: book.data, tags };
}

/** Where a lesson sits: the Level its skill first comes in (null: no question needs it). */
async function levelOf(ctx: QueryCtx, r: Doc<"lessons">): Promise<number | null> {
  const b = await bookAndTags(ctx, r.unitId);
  if (!b) return null;
  const id = b.tags.skills.find((s) => s.k === r.sk)?.id;
  return id ? (firstLevels(b.unit.key, b.data, b.tags.tags).get(id) ?? null) : null;
}

/** The Stages a trial student can't open yet (as familyVideos: a locked Stage shows no lesson). */
async function shutFor(ctx: QueryCtx, s: Doc<"students">, unitId: Id<"units">): Promise<{ all: boolean; levels: Set<number> }> {
  if (!s.online || !s.trial) return { all: false, levels: new Set() };
  const w = (await worldsOf(ctx, s)).find((x) => x.unitId === unitId);
  return { all: !w || !!w.pay, levels: new Set((w?.levels ?? []).filter((l) => l.pay).map((l) => l.n)) };
}

/**
 * He sees lessons before students do: ticked on his Family sheet (Settings → Students → Family → Lesson tester), or a
 * demo student (the owner's own accounts, a world of their own: 5 Dec 2026, his phone showed no lesson), never the
 * simulation's practice students.
 */
const testerOf = (s: Doc<"students">) => (!!s.lessonTest || !!s.demo) && !s.test;

/** The lesson stops of one Stage's road, for him (inside the Android app). */
export const stage = query({
  args: { token, unitId: v.id("units") },
  handler: async (ctx, args): Promise<StageLessons> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    const tester = testerOf(s);
    const shown = (await unitLessons(ctx, args.unitId)).filter((r) => r.live || tester);
    if (!shown.length) return { at: [], hide: [] };
    const shut = await shutFor(ctx, s, args.unitId);
    if (shut.all) return { at: [], hide: [] };
    const b = await bookAndTags(ctx, args.unitId);
    if (!b) return { at: [], hide: [] };
    const first = firstLevels(b.unit.key, b.data, b.tags.tags);
    const idOf = new Map(b.tags.skills.filter((x) => x.k).map((x) => [x.k as string, x]));
    const views = new Map<string, Doc<"lessonViews">>();
    for (const w of await ctx.db
      .query("lessonViews")
      .withIndex("by_student", (q) => q.eq("studentId", s._id).eq("unitId", args.unitId))
      .collect()) {
      views.set(w.lessonId, w);
    }
    const at: StageLesson[] = [];
    const voiced = new Set<string>();
    for (const r of shown) {
      const skill = idOf.get(r.sk);
      const n = skill ? first.get(skill.id) : undefined;
      if (n === undefined || shut.levels.has(n)) continue;
      const script = r.script as Script;
      if (await readyOf(ctx, script)) voiced.add(r.sk);
      at.push({ id: r._id, n, t: script.title ?? skill!.ta, steps: script.steps.length, done: !!views.get(r._id)?.done, ...(!r.live ? { pre: "hidden" as const } : {}) });
    }
    at.sort((a, b2) => a.n - b2.n);
    // A voiced lesson wins over its skill's video (his plan): those videos leave the road inside the app. A silent one
    // leaves the video where it is (a voiced video beats a silent lesson).
    const keys = new Set(shown.filter((r) => voiced.has(r.sk) && at.some((x) => x.id === r._id)).map((r) => r.sk));
    const hide = keys.size
      ? (
          await ctx.db
            .query("videos")
            .withIndex("by_unit", (q) => q.eq("unitId", args.unitId))
            .collect()
        )
          .filter((x) => keys.has(x.sk))
          .map((x) => x._id)
      : [];
    return { at, hide };
  },
});

/** One lesson as the phone plays it. */
async function playOf(ctx: QueryCtx, r: Doc<"lessons">, done: boolean, look: boolean): Promise<LessonPlay> {
  const script = r.script as Script;
  const hs = hashesOf(script);
  const got = await voicesOf(ctx, hs.values());
  const clips: Record<string, LessonClip> = {};
  for (const l of script.lines) {
    const c = got.get(hs.get(l.id) ?? "");
    const u = c ? await ctx.storage.getUrl(c.file) : null;
    if (c && u) clips[l.id] = { u, s: c.sec, w: c.w };
  }
  const unit = await ctx.db.get(r.unitId);
  const tags = await ctx.db
    .query("skillTags")
    .withIndex("by_book", (q) => q.eq("unitId", r.unitId).eq("stage", "master"))
    .first();
  const skill = tags?.skills.find((s) => s.k === r.sk);
  // His English notes are for the T page.
  const lean: Script = { ...script, lines: script.lines.map((l) => ({ id: l.id, ta: l.ta })) };
  return {
    id: r._id,
    v: r.v,
    unit: unit?.key ?? "",
    sk: r.sk,
    title: script.title ?? skill?.ta ?? r.skill,
    script: lean,
    clips,
    n: await levelOf(ctx, r),
    done,
    ...(look ? { look: true as const } : {}),
  };
}

/** One lesson to play (a shown one; a hidden one for a lesson tester). */
export const lesson = query({
  args: { token, lessonId: v.id("lessons") },
  handler: async (ctx, args): Promise<LessonPlay | null> => {
    const s = await familyViewer(ctx, args.token, ONLINE_OK);
    const r = await ctx.db.get(args.lessonId);
    if (!r || (!r.live && !testerOf(s))) return null;
    if ((await shutFor(ctx, s, r.unitId)).all) return null;
    const w = await viewOf(ctx, r._id, s._id);
    return await playOf(ctx, r, !!w?.done, false);
  },
});

/** The owner's Preview: the lesson its key names, for an hour (hidden, or not voiced yet, all the same). */
export const look = query({
  args: { p: v.string() },
  handler: async (ctx, args): Promise<LessonPlay | null> => {
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(args.p)) return null;
    const x = await ctx.db
      .query("lessonLooks")
      .withIndex("by_h", (q) => q.eq("h", lookHash(args.p)))
      .first();
    if (!x || x.until <= Date.now()) return null;
    const r = await ctx.db.get(x.lessonId);
    return r ? await playOf(ctx, r, false, true) : null;
  },
});

async function viewOf(ctx: QueryCtx, lessonId: Id<"lessons">, studentId: Id<"students">) {
  return await ctx.db
    .query("lessonViews")
    .withIndex("by_lesson", (q) => q.eq("lessonId", lessonId).eq("studentId", studentId))
    .first();
}

const check = v.object({ s: v.number(), t: v.number(), ok: v.boolean(), m: v.optional(v.string()) });

/**
 * What he did in it: `start` = he opened it (one more time; the first makes his row and counts him on the lesson),
 * `step` = the step he reached (0 = the first), `check` = a check he finished (its first time is kept), `end` = he
 * finished the lesson (counted once).
 */
export const seen = mutation({
  args: { token, lessonId: v.id("lessons"), v: v.number(), step: v.number(), start: v.optional(v.boolean()), end: v.optional(v.boolean()), check: v.optional(check) },
  handler: async (ctx, args) => {
    const s = await familyActor(ctx, args.token, ONLINE_OK);
    const r = await ctx.db.get(args.lessonId);
    if (!r) return null;
    // A hidden lesson reaches only testers: what they do there never counts as students' (the T page's numbers).
    if (!r.live) return { done: false };
    const steps = (r.script as Script).steps.length;
    const step = Math.max(0, Math.min(steps - 1, Math.floor(args.step) || 0));
    const now = Date.now();
    const w = await viewOf(ctx, r._id, s._id);
    const c = args.check && Number.isInteger(args.check.s) && args.check.s >= 0 && args.check.s < steps ? { s: args.check.s, t: Math.max(1, Math.min(9, Math.floor(args.check.t))), ok: args.check.ok, ...(args.check.m ? { m: args.check.m.slice(0, 16) } : {}) } : null;
    if (!w) {
      await ctx.db.insert("lessonViews", { lessonId: r._id, studentId: s._id, unitId: r.unitId, v: r.v, step, n: 1, first: now, last: now, checks: c ? [c] : [], ...(args.end ? { done: now } : {}) });
      await ctx.db.patch(r._id, { seen: (r.seen ?? 0) + 1, ...(args.end ? { ended: (r.ended ?? 0) + 1 } : {}) });
      return { done: !!args.end };
    }
    const checks = c && !w.checks.some((x) => x.s === c.s) ? [...w.checks, c] : w.checks;
    const ended = !!args.end && !w.done;
    await ctx.db.patch(w._id, { step: Math.max(w.step, step), last: now, checks, n: w.n + (args.start ? 1 : 0), v: r.v, ...(ended ? { done: now } : {}) });
    if (ended) await ctx.db.patch(r._id, { ended: (r.ended ?? 0) + 1 });
    return { done: !!(w.done || ended) };
  },
});
