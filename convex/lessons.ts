// A skill's lesson: the teachers' side, and what both the students' functions and the T page read (4 Dec 2026; the
// rules: lib/lessons.ts; the script: lib/lessonCore.ts; students: familyLessons.ts; saved only through the Claude link:
// lessonLink.ts; the voice's clips: lessonStore.ts).
// - `list` (Books): a unit's lessons: every line as the screen shows it, his English note, voiced or not and its clip
//   to hear, the steps and checks, Shown / Hidden, how many students opened and finished it, the check most miss.
// - `setLive` (Books): students see it or not. A new lesson waits hidden until the owner previewed it.
// - `remove` (owner): the lesson and its students' rows (its clips stay: another lesson may say the same words).
// - `look` (Books): the Preview: the teacher's phone made a key, the link (aristora://lesson?p=…) opens the lesson in
//   the ARISTORA Android app exactly as a student sees it, for an hour, recording nothing.
// - `script` / `edit` (owner, 6 Dec 2026, his ask "put any button like edit button ... see the script of each lesson with
//   the emotions ... edit after see the explanation"): the whole script for the T page's Edit, and his changed lines saved
//   as a new version after THE check (the screen's moves follow their words: lib/lessons.ts editScript). A changed line
//   needs voicing again (its hash changed); the Claude link never saves over his edit without building on it.
// Names, words and numbers only: never a student's name.

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { actor, viewer } from "./lib/auth";
import { cleanBy, currentSession, fail, log, touch } from "./lib/backend";
import { mutation } from "./lib/fn";
import { parseLine, type Script } from "./lib/lessonCore";
import { editScript, hashesOf, LESSON_VOICE, lessonCounts, lessonProblem } from "./lib/lessons";
import { sha256Hex } from "./lib/sha256";

const token = v.optional(v.string());

/** A Preview link works this long. */
export const LOOK_MS = 60 * 60_000;
/** The check most students miss is named once this many students met it. */
export const MISS_MIN = 3;

export type LessonLine = {
  id: string;
  /** What the screen shows (tags gone, each group's shown side). */
  shown: string;
  /** What the voice says (tags kept). */
  voiced: string;
  en: string | null;
  /** The steps that say it (1 = the first), and whether it is a reply. */
  steps: number[];
  /** Its clip: a link to hear it on the T page, its length; null = not voiced yet. */
  url: string | null;
  sec: number | null;
};

export type LessonRow = {
  id: Id<"lessons">;
  sk: string;
  skill: string;
  title: string;
  v: number;
  live: boolean;
  steps: number;
  checks: number;
  lines: LessonLine[];
  /** Lines with a clip, of all. Ready = every line voiced (a Shown lesson reaches the road either way: silent lines light at reading speed). */
  voiced: number;
  ready: boolean;
  seen: number;
  ended: number;
  /** The check most students got wrong at the first try (once MISS_MIN met it): its step, how many missed, of how many. */
  miss: { s: number; n: number; of: number } | null;
  by: string;
  updatedAt: number;
  /** His last edit in the app, while it is the newest version: the lines he changed. */
  edited: { v: number; lines: string[] } | null;
};

export async function unitLessons(ctx: QueryCtx, unitId: Id<"units">): Promise<Doc<"lessons">[]> {
  return await ctx.db
    .query("lessons")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .collect();
}

/** The clips these hashes have (hash → its row). */
export async function voicesOf(ctx: QueryCtx, hashes: Iterable<string>): Promise<Map<string, Doc<"lessonVoices">>> {
  const out = new Map<string, Doc<"lessonVoices">>();
  for (const h of new Set(hashes)) {
    const r = await ctx.db
      .query("lessonVoices")
      .withIndex("by_h", (q) => q.eq("h", h))
      .first();
    if (r) out.set(h, r);
  }
  return out;
}

/** Every line of the lesson voiced? */
export async function readyOf(ctx: QueryCtx, script: Script): Promise<boolean> {
  const hs = hashesOf(script);
  const got = await voicesOf(ctx, hs.values());
  return script.lines.every((l) => got.has(hs.get(l.id) ?? ""));
}

/** The steps that say each line (a line said as a reply too). */
function stepsSaying(script: Script): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const add = (id: string | undefined, k: number) => {
    if (!id) return;
    const l = out.get(id) ?? [];
    if (!l.includes(k + 1)) l.push(k + 1);
    out.set(id, l);
  };
  script.steps.forEach((s, k) => {
    add(s.say, k);
    add(s.right, k);
    add(s.wrong, k);
    add(s.show, k);
    for (const m of s.miss ?? []) add(m.say, k);
  });
  return out;
}

async function rowOf(ctx: QueryCtx, r: Doc<"lessons">, skills: Map<string, { ta: string }>): Promise<LessonRow> {
  const script = r.script as Script;
  const hs = hashesOf(script);
  const got = await voicesOf(ctx, hs.values());
  const say = stepsSaying(script);
  const lines: LessonLine[] = [];
  for (const l of script.lines) {
    const voice = got.get(hs.get(l.id) ?? "");
    let shown = l.ta;
    let voiced = l.ta;
    try {
      const p = parseLine(l.ta);
      shown = p.pieces.map((x) => x.t).join(" ");
      voiced = p.voiced;
    } catch {
      /* saved scripts passed the check */
    }
    lines.push({ id: l.id, shown, voiced, en: l.en ?? null, steps: say.get(l.id) ?? [], url: voice ? await ctx.storage.getUrl(voice.file) : null, sec: voice?.sec ?? null });
  }
  const c = lessonCounts(script);
  const voicedN = lines.filter((l) => l.url).length;
  return {
    id: r._id,
    sk: r.sk,
    skill: r.skill,
    title: script.title ?? skills.get(r.sk)?.ta ?? r.skill,
    v: r.v,
    live: r.live,
    steps: c.steps,
    checks: c.checks,
    lines,
    voiced: voicedN,
    ready: voicedN === lines.length,
    seen: r.seen ?? 0,
    ended: r.ended ?? 0,
    miss: await missOf(ctx, r._id),
    by: r.by,
    updatedAt: r.updatedAt,
    edited: r.edited && r.edited.v === r.v ? { v: r.edited.v, lines: r.edited.lines } : null,
  };
}

/** The check most students missed at the first try (of those who met it: MISS_MIN at least). */
async function missOf(ctx: QueryCtx, lessonId: Id<"lessons">): Promise<LessonRow["miss"]> {
  const met = new Map<number, { n: number; of: number }>();
  for (const w of await ctx.db
    .query("lessonViews")
    .withIndex("by_lesson", (q) => q.eq("lessonId", lessonId))
    .collect()) {
    for (const c of w.checks) {
      const m = met.get(c.s) ?? { n: 0, of: 0 };
      m.of++;
      if (!c.ok) m.n++;
      met.set(c.s, m);
    }
  }
  let best: LessonRow["miss"] = null;
  for (const [s, m] of met) if (m.of >= MISS_MIN && m.n > 0 && (!best || m.n / m.of > best.n / best.of)) best = { s: s + 1, n: m.n, of: m.of };
  return best;
}

/** A unit's lessons, for the T page. */
export const list = query({
  args: { token, unitId: v.id("units") },
  handler: async (ctx, args): Promise<{ voice: string; lessons: LessonRow[] }> => {
    await viewer(ctx, args.token, "books");
    const tags = await ctx.db
      .query("skillTags")
      .withIndex("by_book", (q) => q.eq("unitId", args.unitId).eq("stage", "master"))
      .first();
    const skills = new Map((tags?.skills ?? []).filter((s) => s.k).map((s) => [s.k as string, { ta: s.ta }]));
    const out: LessonRow[] = [];
    for (const r of await unitLessons(ctx, args.unitId)) out.push(await rowOf(ctx, r, skills));
    out.sort((a, b) => a.skill.localeCompare(b.skill, "en", { numeric: true }));
    return { voice: LESSON_VOICE, lessons: out };
  },
});

async function mine(ctx: QueryCtx, id: Id<"lessons">): Promise<Doc<"lessons">> {
  const r = await ctx.db.get(id);
  if (!r) fail("This lesson isn't here any more: close the page and open it again.");
  return r;
}

/** Students see it, or not (since 6 Dec 2026 a Shown lesson reaches the road at once: lines without a clip play silent). */
export const setLive = mutation({
  args: { token, lessonId: v.id("lessons"), live: v.boolean(), by: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["books"]);
    const r = await mine(ctx, args.lessonId);
    if (r.live === args.live) return;
    const now = Date.now();
    await ctx.db.patch(r._id, { live: args.live, updatedAt: now });
    const unit = await ctx.db.get(r.unitId);
    const session = await currentSession(ctx, now);
    await log(ctx, session, now, { kind: "lesson-live", by: cleanBy(args.by), unit: unit?.key, value: `${r.skill}: ${args.live ? "shown" : "hidden"}` });
    await touch(ctx, session, now);
  },
});

/** The lesson and every student's row of it (the owner only). Its clips stay. */
export const remove = mutation({
  args: { token, lessonId: v.id("lessons"), by: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const r = await mine(ctx, args.lessonId);
    for (const w of await ctx.db
      .query("lessonViews")
      .withIndex("by_lesson", (q) => q.eq("lessonId", r._id))
      .collect()) {
      await ctx.db.delete(w._id);
    }
    for (const x of (await ctx.db.query("lessonLooks").collect()).filter((x) => x.lessonId === r._id)) await ctx.db.delete(x._id);
    await ctx.db.delete(r._id);
    const now = Date.now();
    const unit = await ctx.db.get(r.unitId);
    const session = await currentSession(ctx, now);
    await log(ctx, session, now, { kind: "lesson-remove", by: cleanBy(args.by), unit: unit?.key, value: r.skill });
    await touch(ctx, session, now);
  },
});

/** The key a Preview link carries, as the server keeps it. */
export const lookHash = (key: string) => sha256Hex(`aristora:lesson-look:${key}`);
const LOOK_KEY = /^[A-Za-z0-9_-]{32,64}$/;

/** The Preview: this key (made on the teacher's phone) opens the lesson in the Android app for an hour. */
export const look = mutation({
  args: { token, lessonId: v.id("lessons"), key: v.string() },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["books"]);
    if (!LOOK_KEY.test(args.key)) fail("That preview key can't be used: tap Preview again.");
    const r = await mine(ctx, args.lessonId);
    const now = Date.now();
    // Old ones go (a teacher previews often; each lasts an hour).
    for (const x of await ctx.db.query("lessonLooks").collect()) if (x.until <= now) await ctx.db.delete(x._id);
    await ctx.db.insert("lessonLooks", { h: lookHash(args.key), lessonId: r._id, until: now + LOOK_MS, by: me.name });
    return { until: now + LOOK_MS };
  },
});

/** The unit's skills with their keys, as THE check reads them. */
async function keyedSkills(ctx: QueryCtx, unitId: Id<"units">): Promise<{ id: string; k?: string | null }[]> {
  const tags = await ctx.db
    .query("skillTags")
    .withIndex("by_book", (q) => q.eq("unitId", unitId).eq("stage", "master"))
    .first();
  return (tags?.skills ?? []).filter((s) => s.k).map((s) => ({ id: s.id, k: s.k }));
}

/** The whole script, for the T page's Edit (the owner). */
export const script = query({
  args: { token, lessonId: v.id("lessons") },
  handler: async (ctx, args): Promise<{ v: number; script: Script } | null> => {
    await viewer(ctx, args.token, "owner");
    const r = await ctx.db.get(args.lessonId);
    return r ? { v: r.v, script: r.script as Script } : null;
  },
});

/** Most lines one Edit sends, and a line's letters at most (THE check says the same). */
const EDIT_SEND_MAX = 90;

/**
 * His changed lines (the owner): applied to the version he opened (another save meanwhile = refused, nothing lost on his
 * phone), the moves following their words, THE check, then saved as the next version, Shown or Hidden as it was.
 */
export const edit = mutation({
  args: { token, lessonId: v.id("lessons"), v: v.number(), lines: v.array(v.object({ id: v.string(), ta: v.string() })), by: v.optional(v.string()) },
  handler: async (ctx, args): Promise<{ v: number; changed: string[]; need: number }> => {
    const me = await actor(ctx, args.token, ["owner"]);
    const r = await mine(ctx, args.lessonId);
    if (r.v !== args.v) fail(`This lesson was saved again meanwhile (now v${r.v}). Your changes stay on this phone: close Edit, open it again and save.`);
    if (!args.lines.length || args.lines.length > EDIT_SEND_MAX) fail("Change a line first.");
    const unit = await ctx.db.get(r.unitId);
    if (!unit) fail("This lesson's unit isn't here any more.");
    const done = editScript(r.script as Script, args.lines);
    if ("error" in done) fail(done.error);
    if (!done.changed.length) fail("Nothing changed: every line is as saved.");
    const bad = lessonProblem(done.script, unit.key, await keyedSkills(ctx, r.unitId));
    if (bad) fail(`Not saved: ${bad}`);
    const now = Date.now();
    const v2 = r.v + 1;
    const before = r.edited && r.edited.v === r.v ? r.edited.lines : [];
    const lines = [...new Set([...before, ...done.changed])];
    await ctx.db.patch(r._id, { script: done.script, v: v2, by: me.name, updatedAt: now, edited: { v: v2, by: me.name, at: now, lines } });
    const hs = hashesOf(done.script);
    const got = await voicesOf(ctx, hs.values());
    const need = done.script.lines.filter((l) => !got.has(hs.get(l.id) ?? "")).length;
    const session = await currentSession(ctx, now);
    await log(ctx, session, now, { kind: "lesson-edit", by: cleanBy(args.by), unit: unit.key, value: `${r.skill} lesson v${v2}: ${done.changed.length === 1 ? "line" : "lines"} ${done.changed.join(", ")}` });
    await touch(ctx, session, now);
    return { v: v2, changed: done.changed, need };
  },
});
