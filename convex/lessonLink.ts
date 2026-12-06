// A skill's lesson through the Claude link (4 Dec 2026; convex/link.ts routes here; the chat's side: scripts/lesson.ts).
// - `ask` "lessons": a unit's skills (their keys), the lesson voice, and each lesson with its script and the lines that
//   have no clip yet (their hash and what the voice must say): the chat voices only those.
// - `tell` "lesson": one lesson's script, checked by THE check (lib/lessons.ts lessonProblem, the chat's tool runs the
//   same before sending), all or nothing; one lesson a skill key: a save replaces it (its version + 1); Shown / Hidden
//   stays as it was (a new one is hidden until the owner's Preview). His edit in the app (6 Dec 2026) is never saved
//   over: the chat sends `base`, the version it built on (refused when the app has another, or when his edit is the
//   newest and `base` doesn't name it); `ask` names his edit (`edited`).
// - `tell` "voice": clips of one lesson's lines (mp3, length, each spoken word's times), each checked against the line it
//   says it is (its hash from the saved script, its word count); stored by lessonStore.store, all of them or none.

import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { currentSession, log, touch } from "./lib/backend";
import { parseLine, type Script } from "./lib/lessonCore";
import { CLIP_BYTES_MAX, CLIP_SEC_MAX, CLIPS_A_SAVE, CLIPS_BYTES_A_SAVE, hashesOf, isMp3, LESSON_VOICE, lessonCounts, lessonProblem, timesProblem } from "./lib/lessons";
import { fromB64 } from "./lib/seal";
import { keyedRow } from "./lib/skillKeys";
import { unitLessons, voicesOf } from "./lessons";

type Asked = { [k: string]: unknown };

async function unitOf(ctx: QueryCtx, req: Asked): Promise<Doc<"units"> | null> {
  if (typeof req.unitId === "string") {
    const id = ctx.db.normalizeId("units", req.unitId);
    return id ? await ctx.db.get(id) : null;
  }
  if (typeof req.unit === "string") {
    return await ctx.db
      .query("units")
      .withIndex("by_key", (q) => q.eq("key", req.unit as string))
      .first();
  }
  return null;
}

async function tagsOf(ctx: QueryCtx, unitId: Id<"units">) {
  return await ctx.db
    .query("skillTags")
    .withIndex("by_book", (q) => q.eq("unitId", unitId).eq("stage", "master"))
    .first();
}

/** A unit's lessons for the chat: its skills, the voice, each lesson whole, and its lines still to voice. */
export async function lessonsAsk(ctx: QueryCtx, req: Asked): Promise<Record<string, unknown>> {
  const unit = await unitOf(ctx, req);
  if (!unit) return { ok: false, error: "Which unit? (unitId, or unit: \"G9-U01\")" };
  const tags = await tagsOf(ctx, unit._id);
  if (!tags) return { ok: false, error: `${unit.key} has no skills yet: a lesson belongs to a skill.` };
  const lessons = [];
  for (const r of await unitLessons(ctx, unit._id)) {
    const script = r.script as Script;
    const hs = hashesOf(script);
    const got = await voicesOf(ctx, hs.values());
    const need = script.lines.filter((l) => !got.has(hs.get(l.id) ?? "")).map((l) => {
      const p = parseLine(l.ta);
      return { id: l.id, h: hs.get(l.id)!, voiced: p.voiced, spoken: p.spoken, words: p.words.length };
    });
    // His edit in the app, while it is the newest version: the chat pulls it before building on the lesson (6 Dec 2026).
    const edited = r.edited && r.edited.v === r.v ? { v: r.edited.v, by: r.edited.by, at: r.edited.at, lines: r.edited.lines } : null;
    lessons.push({ id: r._id, sk: r.sk, skill: r.skill, v: r.v, live: r.live, seen: r.seen ?? 0, ended: r.ended ?? 0, script, need, edited });
  }
  return {
    ok: true,
    unit: { id: unit._id, key: unit.key, en: unit.en, ta: unit.ta },
    voice: LESSON_VOICE,
    skills: tags.skills.map((s) => ({ id: s.id, k: s.k ?? null, ta: s.ta, en: s.en, eg: s.eg ?? null })),
    lessons,
  };
}

/** One lesson's script, whole (the chat's tool checked it with the same function first). */
export async function lessonSave(ctx: MutationCtx, by: string, req: Asked, now: number): Promise<Record<string, unknown>> {
  const unit = await unitOf(ctx, req);
  if (!unit) return { ok: false, error: "Which unit? (unitId, or unit: \"G9-U01\")" };
  const row = await tagsOf(ctx, unit._id);
  if (!row) return { ok: false, error: `${unit.key} has no skills yet: a lesson belongs to a skill.` };
  const tags = await keyedRow(ctx, row);
  const script = req.script as Script;
  const bad = lessonProblem(script, unit.key, tags.skills);
  if (bad) return { ok: false, error: bad };
  const skill = tags.skills.find((s) => s.k === script.sk)!;
  const old = await ctx.db
    .query("lessons")
    .withIndex("by_unit", (q) => q.eq("unitId", unit._id).eq("sk", script.sk))
    .first();
  // One lesson a skill key, wherever it was saved before (a key belongs to one unit).
  const elsewhere = (
    await ctx.db
      .query("lessons")
      .withIndex("by_sk", (q) => q.eq("sk", script.sk))
      .collect()
  ).filter((r) => r.unitId !== unit._id);
  if (elsewhere.length) return { ok: false, error: `Key ${script.sk} already has a lesson on another unit.` };
  // His edits in the app are never saved over (6 Dec 2026, the T page's Edit): a chat names the version it built on.
  const base = typeof req.base === "number" ? req.base : undefined;
  if (old && base !== undefined && base !== old.v) return { ok: false, error: `${skill.id}'s lesson is v${old.v} in the app, not v${base}: list it again, keep every change in the app's copy, then ship with --base ${old.v}.` };
  if (old?.edited && old.edited.v === old.v && base !== old.v)
    return { ok: false, error: `He edited ${skill.id}'s lesson in the app (v${old.v}, lines ${old.edited.lines.join(", ")}): list it (lesson.ts list ${unit.key} <folder>), put his lines into the source (aristora-videos lessons/adopt.py), then ship with --base ${old.v}.` };
  const v = (old?.v ?? 0) + 1;
  const clean: Script = JSON.parse(JSON.stringify(script)) as Script;
  // Shown or Hidden as he asked through the chat (6 Dec 2026, his "now please show the lesson"); unsaid: as it was (new: Hidden).
  const live = typeof req.live === "boolean" ? req.live : (old?.live ?? false);
  let id: Id<"lessons">;
  if (old) {
    // Built on his version (base): his edit is inside it now.
    await ctx.db.patch(old._id, { script: clean, skill: skill.id, v, live, by, updatedAt: now, edited: undefined });
    id = old._id;
  } else {
    id = await ctx.db.insert("lessons", { unitId: unit._id, sk: script.sk, skill: skill.id, script: clean, v, live, by, at: now, updatedAt: now });
  }
  const hs = hashesOf(clean);
  const got = await voicesOf(ctx, hs.values());
  const need = clean.lines.filter((l) => !got.has(hs.get(l.id) ?? "")).map((l) => l.id);
  const c = lessonCounts(clean);
  const session = await currentSession(ctx, now);
  await log(ctx, session, now, { kind: "lesson-save", by: "claude", unit: unit.key, value: `Claude link (${by}): ${skill.id} lesson v${v}, ${c.steps} steps, ${c.lines} lines${need.length ? `, ${need.length} to voice` : ""}` });
  if (live !== (old?.live ?? false)) await log(ctx, session, now, { kind: "lesson-live", by: "claude", unit: unit.key, value: `${skill.id}: ${live ? "shown" : "hidden"}` });
  await touch(ctx, session, now);
  return { ok: true, saved: { id, unit: unit.key, sk: script.sk, skill: skill.id, v, live, ...c, need } };
}

type ClipIn = { line?: unknown; h?: unknown; b64?: unknown; sec?: unknown; w?: unknown };

/** Clips for one lesson's lines: every one checked against its line, then all stored together (or none). */
export async function voiceSave(ctx: MutationCtx, req: Asked): Promise<Record<string, unknown>> {
  const id = typeof req.lessonId === "string" ? ctx.db.normalizeId("lessons", req.lessonId) : null;
  const r = id ? await ctx.db.get(id) : null;
  if (!r) return { ok: false, error: "Which lesson? (lessonId, from ask \"lessons\")" };
  const script = r.script as Script;
  const clips = req.clips as ClipIn[];
  if (!Array.isArray(clips) || clips.length === 0) return { ok: false, error: "No clips." };
  if (clips.length > CLIPS_A_SAVE) return { ok: false, error: `${CLIPS_A_SAVE} clips at most in one save.` };
  const hs = hashesOf(script);
  const out: { h: string; b: ArrayBuffer; sec: number; w: number[] }[] = [];
  let total = 0;
  const seen = new Set<string>();
  for (const c of clips) {
    const line = script.lines.find((l) => l.id === c.line);
    if (!line) return { ok: false, error: `Line "${String(c.line)}" is not in this lesson (v${r.v}).` };
    const h = hs.get(line.id);
    if (c.h !== h) return { ok: false, error: `Line ${line.id}: this clip says other words than the lesson's line now (read the lesson again: it changed).` };
    if (seen.has(h!)) continue;
    seen.add(h!);
    const bytes = typeof c.b64 === "string" ? fromB64(c.b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")) : null;
    if (!bytes || bytes.length === 0) return { ok: false, error: `Line ${line.id}: the clip is not base64.` };
    if (bytes.length > CLIP_BYTES_MAX) return { ok: false, error: `Line ${line.id}: the clip is ${Math.round(bytes.length / 1000)} KB, ${CLIP_BYTES_MAX / 1000} KB at most (an mp3 of 48 kbit/s).` };
    if (!isMp3(bytes)) return { ok: false, error: `Line ${line.id}: the clip is not an mp3.` };
    const sec = typeof c.sec === "number" ? c.sec : NaN;
    if (!(sec > 0 && sec <= CLIP_SEC_MAX)) return { ok: false, error: `Line ${line.id}: its length (sec) is 0 to ${CLIP_SEC_MAX} seconds.` };
    const words = parseLine(line.ta).words.length;
    const bad = timesProblem(c.w, words, sec);
    if (bad) return { ok: false, error: `Line ${line.id}: ${bad}.` };
    total += bytes.length;
    out.push({ h: h!, b: bytes.slice().buffer as ArrayBuffer, sec: Math.round(sec * 1000) / 1000, w: (c.w as number[]).map((x) => Math.round(x * 1000) / 1000) });
  }
  if (total > CLIPS_BYTES_A_SAVE) return { ok: false, error: `${Math.round(total / 1000)} KB of clips: ${CLIPS_BYTES_A_SAVE / 1000} KB at most in one save (send them in two).` };
  await ctx.scheduler.runAfter(0, internal.lessonStore.store, { voice: LESSON_VOICE, clips: out });
  return { ok: true, queued: out.length, bytes: total };
}
