// A unit's Fighter book as print files (2 Dec 2026; the rules and the why are in convex/lib/fighterFiles.ts).
// - `has`: which units have a Fighter book file (any academy): Settings → Books lights F. One small row each, no bytes.
// - `list`: one unit's files and the academies (the T page's F sheet): numbers and names only.
// - `url`: where one file is, to download, share or preview it. Read once, at the tap.
// - `drop`: the owner takes one file off (a wrong upload).
// - `takePart` (the Claude link's `tell` "fighter", convex/link.ts): one part; the last schedules `fighterStore.store`
//   (a Node action, for its memory), which checks the whole file and puts it in storage, all or nothing.

import { v } from "convex/values";
import { internalQuery, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation } from "./lib/fn";
import { actor, viewer } from "./lib/auth";
import { currentSession, fail, log, touch } from "./lib/backend";
import { govWords, wholeProblem } from "./lib/gov";
import { ARISTORA, FILE_KINDS, fileName, isKind, KIND_WORDS, type FileKind, type FilePart } from "./lib/fighterFiles";
import { fromB64 } from "./lib/seal";

const token = v.optional(v.string());
const kindArg = v.union(...FILE_KINDS.map((k) => v.literal(k)));

/** The academies a book can be printed for: ARISTORA first, then every other one in the table (names only). */
export async function academies(ctx: QueryCtx): Promise<{ key: string; name: string; short: string }[]> {
  const rows = await ctx.db.query("brands").collect();
  rows.sort((a, b) => a.name.localeCompare(b.name));
  return [{ key: ARISTORA, name: "ARISTORA", short: "ARISTORA" }, ...rows.map((r) => ({ key: r.key, name: r.name, short: r.short }))];
}

/** Which units have a Fighter book file, and for which academies. Settings → Books lights F with it. */
export const has = query({
  args: { token },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "books");
    const rows = await ctx.db
      .query("fighterFiles")
      .withIndex("by_kind", (q) => q.eq("kind", "book"))
      .collect();
    const by = new Map<Id<"units">, string[]>();
    for (const r of rows) by.set(r.unitId, [...(by.get(r.unitId) ?? []), r.brand]);
    return [...by].map(([unitId, brands]) => ({ unitId, brands }));
  },
});

export type FighterFileRow = { brand: string; kind: FileKind; name: string; pages: number; bytes: number; words: string; updatedAt: number };

/** One unit's files and the academies they can be for (the T page's F sheet). Numbers and names, never bytes. */
export const list = query({
  args: { token, unitId: v.id("units") },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "books");
    const unit = await ctx.db.get(args.unitId);
    if (!unit) return null;
    const rows = await ctx.db
      .query("fighterFiles")
      .withIndex("by_unit", (q) => q.eq("unitId", args.unitId))
      .collect();
    const files: FighterFileRow[] = rows
      .filter((r) => isKind(r.kind))
      .map((r) => ({ brand: r.brand, kind: r.kind as FileKind, name: fileName(unit.grade, unit.code, r.kind as FileKind, r.brand), pages: r.pages, bytes: r.bytes, words: govWords(r.pages, r.bytes), updatedAt: r.updatedAt }))
      .sort((a, b) => FILE_KINDS.indexOf(a.kind) - FILE_KINDS.indexOf(b.kind));
    return { files, academies: await academies(ctx) };
  },
});

/** Where one file is (its storage link), to download, share or preview it: read once, at the tap. */
export const url = query({
  args: { token, unitId: v.id("units"), brand: v.string(), kind: kindArg },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "books");
    const unit = await ctx.db.get(args.unitId);
    const row = await fileRow(ctx, args.unitId, args.brand, args.kind);
    if (!unit || !row) return null;
    const link = await ctx.storage.getUrl(row.file);
    if (!link) return null;
    return { url: link, name: fileName(unit.grade, unit.code, args.kind, args.brand), pages: row.pages, bytes: row.bytes };
  },
});

/** The owner takes one file off (a wrong upload): its row and its PDF. */
export const drop = mutation({
  args: { token, unitId: v.id("units"), brand: v.string(), kind: kindArg },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const now = Date.now();
    const unit = await ctx.db.get(args.unitId);
    const row = await fileRow(ctx, args.unitId, args.brand, args.kind);
    if (!unit || !row) fail("That file isn't in the app.");
    await ctx.storage.delete(row!.file).catch(() => undefined);
    await ctx.db.delete(row!._id);
    const session = await currentSession(ctx, now);
    await log(ctx, session, now, { kind: "book-save", by: "owner", unit: unit!.key, value: `${KIND_WORDS[args.kind]} (${args.brand}) taken off` });
    await touch(ctx, session, now);
    return { ok: true };
  },
});

async function fileRow(ctx: QueryCtx, unitId: Id<"units">, brand: string, kind: string) {
  return await ctx.db
    .query("fighterFiles")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId).eq("brand", brand).eq("kind", kind))
    .first();
}

async function jobOf(ctx: QueryCtx, unitId: Id<"units">, brand: string, kind: string) {
  return await ctx.db
    .query("fighterJobs")
    .withIndex("by_file", (q) => q.eq("unitId", unitId).eq("brand", brand).eq("kind", kind))
    .first();
}

async function partsOf(ctx: QueryCtx, jobId: Id<"fighterJobs">) {
  return await ctx.db
    .query("fighterParts")
    .withIndex("by_job", (q) => q.eq("jobId", jobId))
    .collect();
}

/** A file on its way in, gone: its parts and its row. */
async function dropJob(ctx: MutationCtx, job: Doc<"fighterJobs">) {
  for (const p of await partsOf(ctx, job._id)) await ctx.db.delete(p._id);
  await ctx.db.delete(job._id);
}

/**
 * One part of one file (the Claude link's `tell` "fighter"). Part 0 starts the file over; every other part must say
 * the same of the whole file as part 0 did. The last part checks that every part is here and carries the bytes it
 * promised, then the Node action stores the file (`fighterStore.store`): until it is stored the unit keeps the file it
 * had. The academy must be ARISTORA or one saved through the link before.
 */
export async function takePart(ctx: MutationCtx, unit: Doc<"units">, by: string, p: FilePart, now: number): Promise<Record<string, unknown>> {
  if (p.brand !== ARISTORA) {
    const known = await ctx.db
      .query("brands")
      .withIndex("by_key", (q) => q.eq("key", p.brand))
      .first();
    if (!known) return { ok: false, error: `No academy "${p.brand}" in the app: save it first (tell "brand").` };
  }
  // Plain padded base64 (the government book's too), read with the link's own base64url reader.
  const bytes = fromB64(p.b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
  if (!bytes || bytes.length !== p.n) return { ok: false, error: `${unit.key}: part ${p.part} is not the bytes it says.` };
  let job = await jobOf(ctx, unit._id, p.brand, p.kind);
  if (p.part === 0) {
    if (job) await dropJob(ctx, job);
    const id = await ctx.db.insert("fighterJobs", { unitId: unit._id, brand: p.brand, kind: p.kind, parts: p.parts, pages: p.pages, bytes: p.bytes, sha: p.sha, by, state: "parts", at: now });
    job = await ctx.db.get(id);
  } else if (!job || job.state !== "parts" || job.sha !== p.sha || job.parts !== p.parts || job.bytes !== p.bytes || job.pages !== p.pages) {
    return { ok: false, error: `${unit.key}: send part 0 of that file first (or the whole file again).` };
  }
  const jobId = job!._id;
  const had = await ctx.db
    .query("fighterParts")
    .withIndex("by_job", (q) => q.eq("jobId", jobId).eq("i", p.part))
    .first();
  const b = bytes.slice().buffer as ArrayBuffer;
  if (had) await ctx.db.patch(had._id, { n: p.n, b });
  else await ctx.db.insert("fighterParts", { jobId, i: p.part, n: p.n, b });
  const parts = await partsOf(ctx, jobId);
  const file = { unit: unit.key, brand: p.brand, kind: p.kind, part: p.part, of: p.parts, here: parts.length };
  if (p.part < p.parts - 1) return { ok: true, saved: file };
  const hole = wholeProblem(
    parts.map((x) => ({ i: x.i, n: x.n })),
    { parts: p.parts, bytes: p.bytes },
  );
  if (hole) return { ok: false, error: `${unit.key}: ${hole}` };
  await ctx.db.patch(jobId, { state: "storing", at: now });
  await ctx.scheduler.runAfter(0, internal.fighterStore.store, { jobId });
  return { ok: true, saved: { ...file, storing: true } };
}

/** What the link tells a chat of a unit's files: every file in, and every file on its way (`state`, `err`). */
export async function filesOf(ctx: QueryCtx, unitId: Id<"units">) {
  const rows = await ctx.db
    .query("fighterFiles")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .collect();
  const jobs = (await ctx.db.query("fighterJobs").collect()).filter((j) => j.unitId === unitId);
  return {
    files: rows.map((r) => ({ brand: r.brand, kind: r.kind, pages: r.pages, bytes: r.bytes, sha: r.sha, updatedAt: r.updatedAt })),
    coming: jobs.map((j) => ({ brand: j.brand, kind: j.kind, state: j.state, err: j.err ?? null, sha: j.sha })),
  };
}

// ---------------------------------------------------------------- the store action's side (convex/fighterStore.ts)

/** The file on its way in, without its bytes. */
export const job = internalQuery({
  args: { jobId: v.id("fighterJobs") },
  handler: async (ctx, a) => {
    const j = await ctx.db.get(a.jobId);
    if (!j) return null;
    const parts = await partsOf(ctx, a.jobId);
    return { job: j, parts: parts.map((p) => ({ i: p.i, n: p.n })).sort((x, y) => x.i - y.i) };
  },
});

/** One part's bytes (one at a time, so no answer is ever the whole file). */
export const part = internalQuery({
  args: { jobId: v.id("fighterJobs"), i: v.number() },
  handler: async (ctx, a) => {
    const p = await ctx.db
      .query("fighterParts")
      .withIndex("by_job", (q) => q.eq("jobId", a.jobId).eq("i", a.i))
      .first();
    return p ? p.b : null;
  },
});

/** The file is in storage: its row (the old PDF deleted), the parts gone, the history. A job started again meanwhile wins. */
export const stored = internalMutation({
  args: { jobId: v.id("fighterJobs"), file: v.id("_storage") },
  handler: async (ctx, a) => {
    const now = Date.now();
    const j = await ctx.db.get(a.jobId);
    if (!j || j.state !== "storing") {
      await ctx.storage.delete(a.file).catch(() => undefined);
      return false;
    }
    const unit = await ctx.db.get(j.unitId);
    const old = await fileRow(ctx, j.unitId, j.brand, j.kind);
    const fields = { unitId: j.unitId, brand: j.brand, kind: j.kind, pages: j.pages, bytes: j.bytes, sha: j.sha, file: a.file, by: j.by, updatedAt: now };
    if (old) {
      if (old.file !== a.file) await ctx.storage.delete(old.file).catch(() => undefined);
      await ctx.db.patch(old._id, fields);
    } else await ctx.db.insert("fighterFiles", fields);
    await dropJob(ctx, j);
    if (unit && isKind(j.kind)) {
      const session = await currentSession(ctx, now);
      await log(ctx, session, now, { kind: "book-save", by: "claude", unit: unit.key, value: `Claude link (${j.by}): ${KIND_WORDS[j.kind]} (${j.brand}), ${govWords(j.pages, j.bytes)}` });
      await touch(ctx, session, now);
    }
    return true;
  },
});

/** The whole file was refused (its sha, not a PDF): the parts go, the reason stays for the chat to read. */
export const failed = internalMutation({
  args: { jobId: v.id("fighterJobs"), err: v.string() },
  handler: async (ctx, a) => {
    const j = await ctx.db.get(a.jobId);
    if (!j) return;
    for (const p of await partsOf(ctx, a.jobId)) await ctx.db.delete(p._id);
    await ctx.db.patch(a.jobId, { state: "failed", err: a.err.slice(0, 300), at: Date.now() });
  },
});
