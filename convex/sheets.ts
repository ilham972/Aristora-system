// The sheets of the class of two halls (31 Dec 2026; the rules and the why: convex/lib/sheets.ts).
// - In: a chat sends a version's sheets.json, then its PDFs in parts, through the Claude link (`takePlan`, `takeSheet`,
//   read back with `sheetsAsk`). The version takes over only once its plan and every file are in: a unit never shows half
//   a set. A version whose copies are printed is never written over: a changed sheet has a new number.
// - The T page: `list`, `url`, `drop`.
// - Who is in the class: `setClass`, one tick a student (Settings → Students → Class of two halls).
// - The Print page (`print`; the Money tick, which its page brings): `setNext` = the next sheet a student gets, one tap a
//   folder after class: it says how fast he is, what he used, what the racks still hold. The list itself is worked out on
//   the phone by the same rules (`printList`). `makePrint` → one file for the shop, `sent`, `printed` (racks + cost),
//   `unprint`, `count` (Monday), `throwAway` (an old version).
// Nothing of the class's board reads any of this.

import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internalQuery, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { actor, viewer } from "./lib/auth";
import { activeCalls, bookFor, cleanBy, currentSession, fail, getStudent, lastVisit, log, masterState, refresh, touch } from "./lib/backend";
import { DAY_MS, SL_OFFSET_MS, slDay } from "./lib/day";
import { feeCfg } from "./lib/feeRows";
import { internalMutation, mutation } from "./lib/fn";
import { govWords, wholeProblem } from "./lib/gov";
import { hallExplained, isQuestionBook } from "./lib/hall";
import { PAPER_DEFAULT, rupees } from "./lib/money";
import { fromB64 } from "./lib/seal";
import {
  byRack,
  bySkill,
  COPIES_MOST,
  costOfList,
  firstClass,
  isClassKind,
  KIND_PAGES,
  LINES_MOST,
  MAY_COME_DAYS,
  NEW_COME_DAYS,
  paceOf,
  PRINT_PAGES_MOST,
  refOk,
  sheetFile,
  sheetKey,
  sheetName,
  sheetPartProblem,
  sheetsBetween,
  sheetsOf,
  sheetsProblems,
  type ClassKind,
  type SheetPart,
  type SheetsPlan,
  type SheetUnit,
  type Step,
} from "./lib/sheets";
import { TAKE_BACK_MS } from "./money";
import { classKind, stepKind } from "./schema";
import { stagesOf } from "./teachStages";

const token = v.optional(v.string());
type UnitId = Id<"units">;

const rowOf = (ctx: QueryCtx, unitId: UnitId) =>
  ctx.db
    .query("sheetUnits")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .first();
const filesIn = (ctx: QueryCtx, unitId: UnitId, set: number) =>
  ctx.db
    .query("sheetFiles")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId).eq("set", set))
    .collect();
const fileAt = (ctx: QueryCtx, unitId: UnitId, set: number, k: string, s: number) =>
  ctx.db
    .query("sheetFiles")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId).eq("set", set).eq("k", k).eq("s", s))
    .first();
const planAt = (ctx: QueryCtx, unitId: UnitId, set: number) =>
  ctx.db
    .query("sheetPlans")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId).eq("set", set))
    .first();
const jobsOf = (ctx: QueryCtx, unitId: UnitId) =>
  ctx.db
    .query("sheetJobs")
    .withIndex("by_file", (q) => q.eq("unitId", unitId))
    .collect();
const partsOf = (ctx: QueryCtx, jobId: Id<"sheetJobs">) =>
  ctx.db
    .query("sheetParts")
    .withIndex("by_job", (q) => q.eq("jobId", jobId))
    .collect();
const rackRow = (ctx: QueryCtx, x: { u: UnitId; k: ClassKind; s: number; v: number }) =>
  ctx.db
    .query("sheetRack")
    .withIndex("by_sheet", (q) => q.eq("u", x.u).eq("v", x.v).eq("k", x.k).eq("s", x.s))
    .first();

// ---------------------------------------------------------------- a version on its way in (the Claude link)

async function dropJob(ctx: MutationCtx, job: Doc<"sheetJobs">) {
  for (const p of await partsOf(ctx, job._id)) await ctx.db.delete(p._id);
  await ctx.db.delete(job._id);
}

/** Everything of a unit's sheets but this set: plans, files (and their PDFs), files on their way. */
async function dropOthers(ctx: MutationCtx, unitId: UnitId, keep: readonly number[]) {
  const all = <T extends { set: number }>(rows: T[]) => rows.filter((r) => !keep.includes(r.set));
  for (const p of all(await ctx.db.query("sheetPlans").withIndex("by_unit", (q) => q.eq("unitId", unitId)).collect())) await ctx.db.delete(p._id);
  for (const f of all(await ctx.db.query("sheetFiles").withIndex("by_unit", (q) => q.eq("unitId", unitId)).collect())) {
    await ctx.storage.delete(f.file).catch(() => undefined);
    await ctx.db.delete(f._id);
  }
  for (const j of all(await jobsOf(ctx, unitId))) await dropJob(ctx, j);
}

/** Copies of this version were printed, counted, or are at the shop: its sheets can't change any more under that number. */
async function onPaper(ctx: QueryCtx, unitId: UnitId, ver: number): Promise<boolean> {
  const inRack = await ctx.db
    .query("sheetRack")
    .withIndex("by_sheet", (q) => q.eq("u", unitId).eq("v", ver))
    .first();
  if (inRack) return true;
  const atShop = await ctx.db
    .query("sheetPrints")
    .withIndex("by_state", (q) => q.eq("state", "sent"))
    .collect();
  return atShop.some((p) => p.items.some((x) => x.u === unitId && x.v === ver));
}

/** The names of the files a version still needs. */
async function missingOf(ctx: QueryCtx, unit: Doc<"units">, next: { v: number; set: number; skills: string[] }): Promise<string[]> {
  const here = new Set((await filesIn(ctx, unit._id, next.set)).map((f) => `${f.k}${f.s}`));
  return sheetsOf(next.skills.length)
    .filter((r) => !here.has(`${r.k}${r.s}`))
    .map((r) => sheetName(unit, r, next.v));
}

/** Its plan and every file are in: the version is the unit's from now on, the ones before are gone. */
async function takeOver(ctx: MutationCtx, unit: Doc<"units">, now: number): Promise<boolean> {
  const row = await rowOf(ctx, unit._id);
  if (!row?.next || !(await planAt(ctx, unit._id, row.next.set)) || (await missingOf(ctx, unit, row.next)).length) return false;
  const { v: ver, set, skills, by } = row.next;
  if (row.v === ver && (await onPaper(ctx, unit._id, ver))) {
    // Someone printed this version while the same number was on its way in again: the printed one stays.
    await ctx.db.patch(row._id, { next: undefined });
    await dropOthers(ctx, unit._id, [row.set]);
    return false;
  }
  await ctx.db.patch(row._id, { v: ver, set, skills, by, updatedAt: now, next: undefined });
  await dropOthers(ctx, unit._id, [set]);
  const session = await currentSession(ctx, now);
  await log(ctx, session, now, { kind: "sheets-in", by: "claude", unit: unit.key, value: `version ${ver}, ${skills.length} skills, ${sheetsOf(skills.length).length} files (Claude link, ${by})` });
  await touch(ctx, session, now);
  return true;
}

/**
 * A version's sheets.json (the link's `tell` "sheets" with `plan`): checked whole against the unit's skills on the T page.
 * The version in use stays until the new one's files are all in. The same version sent again goes on where it stopped.
 */
export async function takePlan(ctx: MutationCtx, unit: Doc<"units">, by: string, plan: SheetsPlan, now: number): Promise<Record<string, unknown>> {
  const stages = await stagesOf(ctx, unit._id);
  const bad = sheetsProblems(plan, unit.key, stages ? stages.plan.skills.map((s) => ({ ta: s.ta, types: s.types.length })) : null);
  if (bad.length) return { ok: false, error: `${bad.slice(0, 8).join(" ")}${bad.length > 8 ? ` … ${bad.length} things in all.` : ""}`, problems: bad.slice(0, 60) };
  const ver = plan.version;
  const row = await rowOf(ctx, unit._id);
  if (row && row.v > ver) return { ok: false, error: `${unit.key} has version ${row.v} already: this one is version ${ver}. Give it a higher number.` };
  if (await onPaper(ctx, unit._id, ver)) return { ok: false, error: `Copies of version ${ver} are printed: a changed sheet is version ${ver + 1}, so the old copies can be told apart (the number is on the paper too).` };
  const again = row?.next?.v === ver ? row.next : null;
  const next = { v: ver, set: again?.set ?? Math.max(now, (row?.set ?? 0) + 1, (row?.next?.set ?? 0) + 1), skills: plan.skills.map((s) => s.ta), by, at: now };
  if (row) await ctx.db.patch(row._id, { next });
  else await ctx.db.insert("sheetUnits", { unitId: unit._id, v: 0, set: 0, skills: [], by, updatedAt: now, next });
  // A version that was on its way under another number is given up.
  await dropOthers(ctx, unit._id, [row?.set ?? 0, next.set]);
  const had = await planAt(ctx, unit._id, next.set);
  if (had) await ctx.db.patch(had._id, { v: ver, plan });
  else await ctx.db.insert("sheetPlans", { unitId: unit._id, set: next.set, v: ver, plan });
  const live = await takeOver(ctx, unit, now);
  return { ok: true, saved: { unit: unit.key, version: ver, skills: next.skills.length, live, missing: live ? [] : await missingOf(ctx, unit, next) } };
}

/** One part of one file (the link's `tell` "sheets" with `kind`): the last part stores it (convex/sheetPdf.ts). */
export async function takeSheet(ctx: MutationCtx, unit: Doc<"units">, by: string, p: SheetPart, now: number): Promise<Record<string, unknown>> {
  const row = await rowOf(ctx, unit._id);
  if (!row?.next || row.next.v !== p.version) return { ok: false, error: `${unit.key}: send version ${String(p.version)}'s sheets.json first.` };
  const { set, skills } = row.next;
  const bad = sheetPartProblem(p, skills.length);
  const name = () => sheetName(unit, { k: p.kind, s: p.skill }, p.version);
  if (bad) return { ok: false, error: `${unit.key}: ${bad}` };
  const bytes = fromB64(p.b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
  if (!bytes || bytes.length !== p.n) return { ok: false, error: `${name()}: part ${p.part} is not the bytes it says.` };
  let job = await ctx.db
    .query("sheetJobs")
    .withIndex("by_file", (q) => q.eq("unitId", unit._id).eq("set", set).eq("k", p.kind).eq("s", p.skill))
    .first();
  if (p.part === 0) {
    if (job) await dropJob(ctx, job);
    const id = await ctx.db.insert("sheetJobs", { unitId: unit._id, set, v: p.version, k: p.kind, s: p.skill, parts: p.parts, pages: p.pages, bytes: p.bytes, sha: p.sha, by, state: "parts", at: now });
    job = await ctx.db.get(id);
  } else if (!job || job.state !== "parts" || job.sha !== p.sha || job.parts !== p.parts || job.bytes !== p.bytes || job.pages !== p.pages) {
    return { ok: false, error: `${name()}: send part 0 of that file first (or the whole file again).` };
  }
  const jobId = job!._id;
  const had = await ctx.db
    .query("sheetParts")
    .withIndex("by_job", (q) => q.eq("jobId", jobId).eq("i", p.part))
    .first();
  const b = bytes.slice().buffer as ArrayBuffer;
  if (had) await ctx.db.patch(had._id, { n: p.n, b });
  else await ctx.db.insert("sheetParts", { jobId, i: p.part, n: p.n, b });
  const saved = { sheet: name(), part: p.part, of: p.parts };
  if (p.part < p.parts - 1) return { ok: true, saved };
  const parts = await partsOf(ctx, jobId);
  const hole = wholeProblem(parts.map((x) => ({ i: x.i, n: x.n })), { parts: p.parts, bytes: p.bytes });
  if (hole) return { ok: false, error: `${name()}: ${hole}` };
  await ctx.db.patch(jobId, { state: "storing", at: now });
  await ctx.scheduler.runAfter(0, internal.sheetPdf.store, { jobId });
  return { ok: true, saved: { ...saved, storing: true } };
}

/** What a chat reads back: the version in use and the one on its way, every file's sha, what is missing or refused. */
export async function sheetsAsk(ctx: QueryCtx, unit: Doc<"units">): Promise<Record<string, unknown>> {
  const row = await rowOf(ctx, unit._id);
  const files = async (set: number) => (await filesIn(ctx, unit._id, set)).map((f) => ({ k: f.k, s: f.s, pages: f.pages, bytes: f.bytes, sha: f.sha }));
  const stages = await stagesOf(ctx, unit._id);
  return {
    ok: true,
    unit: unit.key,
    stages: stages ? stages.plan.skills.map((s) => ({ ta: s.ta, types: s.types.length })) : null,
    live: row && row.v > 0 ? { version: row.v, skills: row.skills.length, files: await files(row.set), onPaper: await onPaper(ctx, unit._id, row.v) } : null,
    next: row?.next ? { version: row.next.v, skills: row.next.skills.length, files: await files(row.next.set), missing: await missingOf(ctx, unit, row.next) } : null,
    coming: (await jobsOf(ctx, unit._id)).map((j) => ({ k: j.k, s: j.s, state: j.state, err: j.err ?? null, sha: j.sha })),
  };
}

// ---- the store action's side (convex/sheetPdf.ts)

export const fileJob = internalQuery({
  args: { jobId: v.id("sheetJobs") },
  handler: async (ctx, a) => {
    const job = await ctx.db.get(a.jobId);
    if (!job) return null;
    return { job, parts: (await partsOf(ctx, a.jobId)).map((p) => ({ i: p.i, n: p.n })).sort((x, y) => x.i - y.i) };
  },
});
export const filePart = internalQuery({
  args: { jobId: v.id("sheetJobs"), i: v.number() },
  handler: async (ctx, a) => {
    const p = await ctx.db
      .query("sheetParts")
      .withIndex("by_job", (q) => q.eq("jobId", a.jobId).eq("i", a.i))
      .first();
    return p ? p.b : null;
  },
});
/** The file is in storage: its row, the parts gone; the last one of a version makes it the unit's. */
export const fileStored = internalMutation({
  args: { jobId: v.id("sheetJobs"), file: v.id("_storage") },
  handler: async (ctx, a) => {
    const now = Date.now();
    const j = await ctx.db.get(a.jobId);
    const unit = j ? await ctx.db.get(j.unitId) : null;
    const row = unit ? await rowOf(ctx, unit._id) : null;
    if (!j || !unit || j.state !== "storing" || row?.next?.set !== j.set) {
      await ctx.storage.delete(a.file).catch(() => undefined);
      if (j) await dropJob(ctx, j);
      return false;
    }
    const old = await fileAt(ctx, j.unitId, j.set, j.k, j.s);
    const fields = { unitId: j.unitId, set: j.set, v: j.v, k: j.k, s: j.s, pages: j.pages, bytes: j.bytes, sha: j.sha, file: a.file, updatedAt: now };
    if (old) {
      if (old.file !== a.file) await ctx.storage.delete(old.file).catch(() => undefined);
      await ctx.db.patch(old._id, fields);
    } else await ctx.db.insert("sheetFiles", fields);
    await dropJob(ctx, j);
    await takeOver(ctx, unit, now);
    return true;
  },
});
export const fileFailed = internalMutation({
  args: { jobId: v.id("sheetJobs"), err: v.string() },
  handler: async (ctx, a) => {
    const j = await ctx.db.get(a.jobId);
    if (!j) return;
    for (const p of await partsOf(ctx, a.jobId)) await ctx.db.delete(p._id);
    await ctx.db.patch(a.jobId, { state: "failed", err: a.err.slice(0, 300), at: Date.now() });
  },
});

// ---------------------------------------------------------------- the T page

export type UnitSheets = {
  v: number;
  by: string;
  updatedAt: number;
  /** Its skills' Tamil names, in order. */
  skills: string[];
  files: { k: string; s: number; name: string; pages: number; words: string }[];
  /** A version on its way in: how many of its files are here, and which are not. */
  next: { v: number; here: number; of: number; missing: string[] } | null;
};

/** A unit's sheets, for the T page (null: none yet). Names and numbers, never a page or a question. */
export const list = query({
  args: { token, unitId: v.id("units") },
  handler: async (ctx, args): Promise<UnitSheets | null> => {
    await viewer(ctx, args.token, "books");
    const unit = await ctx.db.get(args.unitId);
    const row = unit ? await rowOf(ctx, unit._id) : null;
    if (!unit || !row) return null;
    const missing = row.next ? await missingOf(ctx, unit, row.next) : [];
    const of = row.next ? sheetsOf(row.next.skills.length).length : 0;
    return {
      v: row.v,
      by: row.by,
      updatedAt: row.updatedAt,
      skills: row.skills,
      files: row.v > 0 ? (await filesIn(ctx, unit._id, row.set)).map((f) => ({ k: f.k, s: f.s, name: sheetName(unit, f, f.v), pages: f.pages, words: govWords(f.pages, f.bytes) })) : [],
      next: row.next ? { v: row.next.v, here: of - missing.length, of, missing } : null,
    };
  },
});

/** Where one sheet is (its storage link), to preview, download or share it: read once, at the tap. */
export const url = query({
  args: { token, unitId: v.id("units"), k: v.string(), s: v.number() },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "books");
    const unit = await ctx.db.get(args.unitId);
    const row = unit ? await rowOf(ctx, unit._id) : null;
    const f = row && row.v > 0 ? await fileAt(ctx, args.unitId, row.set, args.k, args.s) : null;
    const link = f ? await ctx.storage.getUrl(f.file) : null;
    return unit && f && link ? { url: link, name: sheetFile(unit, f, f.v), pages: f.pages } : null;
  },
});

/** The owner takes a unit's sheets off, every version (the racks keep their count: their copies are then old ones). */
export const drop = mutation({
  args: { token, unitId: v.id("units") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner"]);
    const now = Date.now();
    const unit = await ctx.db.get(args.unitId);
    const row = unit ? await rowOf(ctx, unit._id) : null;
    if (!unit || !row) fail("This unit has no sheets in the app.");
    await dropOthers(ctx, unit._id, []);
    await ctx.db.delete(row._id);
    const session = await currentSession(ctx, now);
    await log(ctx, session, now, { kind: "sheets-off", by: "owner", unit: unit.key, value: `version ${row.v || row.next?.v}` });
    await touch(ctx, session, now);
    return true;
  },
});

// ---------------------------------------------------------------- who is in this class

/** At most this many ticked in one tap. */
export const CLASS_MAX = 200;

/**
 * What he lost on practice sheets while he was ticked was explained in Hall 2: once he is unticked, no room of the old class
 * finds it waiting (31 Dec 2026, his sheets are marked on Correction; lib/hall.ts).
 */
async function leaveHalls(ctx: MutationCtx, s: Doc<"students">, now: number) {
  for (const p of await ctx.db.query("progress").withIndex("by_student", (q) => q.eq("studentId", s._id)).collect()) {
    const b = p.stage === "master" && p.m && p.updatedAt >= (s.sheetAt ?? 0) ? await bookFor(ctx, p.unitId, "master") : null;
    const m = isQuestionBook(b) ? hallExplained(masterState(p), b.data, s.sheetAt ?? 0, now) : null;
    if (m) await ctx.db.patch(p._id, { m });
  }
}

/** One tick a student: he is in the class of two halls (or no longer). His books and marks stay as they are, unread. */
export const setClass = mutation({
  args: { token, studentIds: v.array(v.id("students")), on: v.boolean(), by: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["owner", "students"], args.by);
    if (args.studentIds.length > CLASS_MAX) fail(`At most ${CLASS_MAX} students at once.`);
    const now = Date.now();
    const session = await currentSession(ctx, now);
    let n = 0;
    for (const id of new Set(args.studentIds)) {
      const s = await getStudent(ctx, id);
      if (args.on && (s.test || s.demo || s.archived)) fail(`${s.name} is not one of the class's own students.`);
      if (!!s.sheet === args.on) continue;
      if (!args.on) await leaveHalls(ctx, s, now);
      await ctx.db.patch(s._id, { sheet: args.on || undefined, sheetAt: args.on ? now : undefined, ...(args.on ? {} : { hall: undefined, hallSee: undefined }) });
      // A room that called him and hasn't got him yet: nobody has to send him any more.
      if (args.on) for (const c of await activeCalls(ctx, s._id)) if (c.status === "requested") await ctx.db.patch(c._id, { status: "cancelled", endedAt: now });
      await log(ctx, session, now, { kind: "sheet-class", by: cleanBy(args.by), studentId: s._id, name: s.name, value: args.on ? "on" : "off" });
      await refresh(ctx, s._id, now, session); // the old engine's idle clock stops (or starts again)
      n++;
    }
    return n;
  },
});

// ---------------------------------------------------------------- the Print page

/** The units whose sheets are in the app, as the rules read them (with their names, for the page). */
async function unitsIn(ctx: QueryCtx): Promise<(SheetUnit & { ta: string; skills: string[]; set: number })[]> {
  const out = [];
  for (const row of await ctx.db.query("sheetUnits").collect()) {
    const unit = row.v > 0 ? await ctx.db.get(row.unitId) : null;
    if (unit) out.push({ u: unit._id as string, grade: unit.grade, code: unit.code, n: row.skills.length, v: row.v, order: (unit.term || 99) * 1000 + unit.order, ta: unit.ta, skills: row.skills, set: row.set });
  }
  return out.sort((a, b) => a.grade - b.grade || a.order - b.order);
}

/** The class's own ticked students. */
async function classOf(ctx: QueryCtx): Promise<Doc<"students">[]> {
  const rows = await ctx.db
    .query("students")
    .withIndex("by_sheet", (q) => q.eq("sheet", true))
    .collect();
  return rows.filter((s) => !s.archived && !s.demo && !s.test).sort((a, b) => a.name.localeCompare(b.name));
}

/** His last taps, newest first (enough for his usual number). */
const stepsOf = (ctx: QueryCtx, sid: Id<"students">) =>
  ctx.db
    .query("sheetSteps")
    .withIndex("by_sid", (q) => q.eq("sid", sid))
    .order("desc")
    .take(6);

export type PrintKid = {
  id: string;
  name: string;
  grade: number;
  /** His last day in this class (null: none yet; he may have come to the old kind), and whether the next class counts him. */
  day: string | null;
  counted: boolean;
  /** The next sheet he gets (null: nobody has said it yet: he starts at the skill check of his first unit). */
  at: Step | null;
  had: string[];
  pace: number;
  /** Tapped since his last class. */
  done: boolean;
};
export type PrintJob = {
  id: Id<"sheetPrints">;
  /** `t` = copies students got already, though nobody has tapped Printed. */
  items: { u: string; k: ClassKind; s: number; v: number; n: number; t?: number }[];
  copies: number;
  papers: number;
  pages: number;
  rs: number;
  at: number;
  by: string | null;
  sentAt: number | null;
  printedAt: number | null;
  /** Its PDF can still be sent again (kept a day). */
  file: boolean;
  /** This person may take it back now. */
  mine: boolean;
};

export type PrintBoard = {
  now: number;
  today: string;
  /** The class whose folders are open: the last day anyone of this class came. */
  day: string | null;
  /** Rupees a paper. */
  paper: number;
  units: (SheetUnit & { ta: string; skills: string[] })[];
  kids: PrintKid[];
  /** Copies in the racks, old versions too (those are to be thrown away). */
  rack: { u: string; k: ClassKind; s: number; v: number; have: number; cAt: number | null; cBy: string | null }[];
  /** At the shop now, and what was printed last. */
  shop: PrintJob[];
  last: PrintJob[];
};

/**
 * Everything the Print page shows: the ticked students with the next sheet each gets, the units with sheets, the racks, what
 * is at the shop and what was printed last. Small rows only; the list is worked out on the phone (`printList`).
 */
export const print = query({
  args: { token },
  handler: async (ctx, args): Promise<PrintBoard> => {
    const me = await viewer(ctx, args.token, "money");
    const now = Date.now();
    const cfg = await feeCfg(ctx);
    const units = await unitsIn(ctx);
    const rack = await ctx.db.query("sheetRack").collect();
    const rows = [];
    for (const s of await classOf(ctx)) rows.push({ s, last: await lastVisit(ctx, s._id), steps: await stepsOf(ctx, s._id) });
    const jobs = async (state: "sent" | "printed", n: number) =>
      (
        await ctx.db
          .query("sheetPrints")
          .withIndex("by_state", (q) => q.eq("state", state))
          .order("desc")
          .take(n)
      ).map(
        (p): PrintJob => ({
          id: p._id,
          items: p.items,
          copies: p.copies,
          papers: p.papers,
          pages: p.pages,
          rs: p.rs,
          at: p.at,
          by: p.by ?? null,
          sentAt: p.sentAt ?? null,
          printedAt: p.printedAt ?? null,
          file: !!p.file,
          mine: me.role === "owner" || (p.printedBy === me.name && now - (p.printedAt ?? 0) <= TAKE_BACK_MS),
        }),
      );
    const shop = await jobs("sent", 10);
    // The first paper of this class the app knows of (in the racks, or sent to the shop), and the first class day somebody was
    // tapped for. Who was never tapped has no folder from a day before his tick, or before there was any sheet to put into it:
    // those were classes of the old kind, and nobody is asked to tap them.
    const paperAt = Math.min(Infinity, ...rack.map((r) => r._creationTime), ...shop.map((p) => p.sentAt ?? Infinity));
    const tapDay = rows.flatMap((x) => x.steps.map((y) => y.day)).sort()[0] ?? "9999";
    const kids = rows.map(({ s, last, steps }): PrintKid => {
      const top = steps[0];
      const here = last && (top || (last.day >= slDay(s.sheetAt ?? 0) && (paperAt < (last.outAt ?? now) || tapDay <= last.day))) ? last.day : null;
      return {
        id: s._id,
        name: s.name,
        grade: s.grade ?? 0,
        day: here,
        counted: !last || now - last.inAt < (top ? MAY_COME_DAYS : NEW_COME_DAYS) * DAY_MS,
        at: top ? { u: top.u, k: top.k, s: top.s } : null,
        had: top?.had ?? [],
        pace: paceOf(steps.map((x) => ({ n: x.n, c: x.c })).reverse()),
        done: !!top && (!here || top.day >= here),
      };
    });
    const day = kids.reduce<string | null>((a, k) => (k.day && (!a || k.day > a) ? k.day : a), null);
    return {
      now,
      today: slDay(now),
      day,
      paper: cfg?.paper ?? PAPER_DEFAULT,
      units: units.map(({ set: _set, ...u }) => u),
      kids,
      rack: rack.map((r) => ({ u: r.u, k: r.k, s: r.s, v: r.v, have: r.have, cAt: r.cAt ?? null, cBy: r.cBy ?? null })),
      shop,
      last: await jobs("printed", 3),
    };
  },
});

type Used = Doc<"sheetSteps">["used"][number];

/**
 * One copy he got in his class: out of its rack; the rack is empty and a print sent before that class still says "at the
 * shop" (Printed forgotten): out of that one, so the next list is right all the same. null = the app knows of no copy, or
 * the slot was counted since (the count saw it already).
 */
async function take(ctx: MutationCtx, x: Used, since: number, now: number): Promise<Used | null> {
  const row = await rackRow(ctx, x);
  if (row?.cAt !== undefined && row.cAt >= since) return null;
  if (row && row.have > 0) {
    await ctx.db.patch(row._id, { have: row.have - 1, at: now });
    return x;
  }
  const same = (i: Used) => i.u === x.u && i.k === x.k && i.s === x.s && i.v === x.v;
  for (const p of await ctx.db.query("sheetPrints").withIndex("by_state", (q) => q.eq("state", "sent")).collect()) {
    if ((p.sentAt ?? Infinity) >= since || !p.items.some((i) => same(i) && i.n > (i.t ?? 0))) continue;
    await ctx.db.patch(p._id, { items: p.items.map((i) => (same(i) ? { ...i, t: (i.t ?? 0) + 1 } : i)) });
    return { ...x, p: p._id };
  }
  return null;
}

/** A tap changed: its copy goes back where it came from (a slot counted since then stays as it was counted). */
async function giveBack(ctx: MutationCtx, x: Used, since: number, now: number): Promise<void> {
  const p = x.p ? await ctx.db.get(x.p) : null;
  if (x.p && p?.state !== "printed") {
    if (p) await ctx.db.patch(p._id, { items: p.items.map((i) => (i.u === x.u && i.k === x.k && i.s === x.s && i.v === x.v ? { ...i, t: Math.max(0, (i.t ?? 0) - 1) } : i)) });
    return;
  }
  const row = await rackRow(ctx, x);
  if (row && !(row.cAt !== undefined && row.cAt >= since)) await ctx.db.patch(row._id, { have: row.have + 1, at: now });
}

/**
 * The next sheet he gets, one tap a folder after class. Kept with his last class day: tapped again (a wrong tap, or later
 * the same evening) it takes that tap's place. From the tap before it follow how many sheets he did in a class and which
 * copies left the racks. The same sheet again = the tap taken back; `undo` only ever takes that very tap back (another
 * phone may have put him right meanwhile).
 */
export const setNext = mutation({
  args: { token, sid: v.id("students"), u: v.id("units"), k: stepKind, s: v.number(), undo: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    const now = Date.now();
    const s = await getStudent(ctx, args.sid);
    if (!s.sheet) fail(`${s.name} is not in the class of two halls (Settings → Students).`);
    const units = await unitsIn(ctx);
    const to: Step = { u: args.u, k: args.k, s: args.s };
    const at = units.find((x) => x.u === args.u);
    if (!at || !(args.k === "N" ? args.s === 0 : refOk(args, at.n))) fail("That sheet is not in the app any more. Look again.");
    const visit = await lastVisit(ctx, s._id);
    const steps = await stepsOf(ctx, s._id);
    // His last class day; a later tap of his (made before he ever came, or his sign-in taken back since) is that tap still.
    const day = steps[0] && steps[0].day > (visit?.day ?? "") ? steps[0].day : (visit?.day ?? slDay(now));
    const cur = steps.find((x) => x.day === day) ?? null;
    const prev = steps.find((x) => x.day < day) ?? null;
    const same = !!cur && cur.u === to.u && cur.k === to.k && cur.s === to.s;
    if (args.undo && !same) return { next: null };
    // This class's tap before: its copies go back first.
    if (cur) for (const x of cur.used) await giveBack(ctx, x, cur.at, now);
    if (cur && same) {
      await ctx.db.delete(cur._id);
      return { next: null };
    }
    // The sheets he got since the tap before; his first tap: from this unit's start, one class's worth at most.
    const n = (u: string) => units.find((x) => x.u === u)?.n ?? 0;
    const from: Step = prev && n(prev.u) ? { u: prev.u, k: prev.k, s: prev.s } : { u: to.u, k: "C", s: 0 };
    const got = sheetsBetween(from, to, n);
    const used: Used[] = [];
    for (const x of prev ? got : firstClass(got)) {
      const ver = units.find((y) => y.u === x.u)?.v;
      const copy = ver ? await take(ctx, { u: x.u as UnitId, k: x.k, s: x.s, v: ver }, visit?.inAt ?? now, now) : null;
      if (copy) used.push(copy);
    }
    const days = prev
      ? new Set(
          (
            await ctx.db
              .query("attendance")
              .withIndex("by_student", (q) => q.eq("studentId", s._id).gte("inAt", Date.parse(`${prev.day}T00:00:00Z`) - SL_OFFSET_MS))
              .collect()
          )
            .map((x) => x.day)
            .filter((d) => d > prev.day && d <= day),
        ).size
      : 0;
    const row = {
      sid: s._id,
      day,
      u: args.u,
      k: args.k,
      s: args.s,
      at: now,
      by: me.name,
      n: prev ? got.filter((x) => bySkill(x.k)).length : undefined,
      c: prev ? Math.max(1, days) : undefined,
      used,
      had: [...new Set<UnitId>([...(prev?.had ?? []), args.u])],
    };
    if (cur) await ctx.db.replace(cur._id, row);
    else await ctx.db.insert("sheetSteps", row);
    return { next: args.k === "N" ? "N" : sheetName(at, args as { k: ClassKind; s: number }, at.v) };
  },
});

const item = v.object({ u: v.id("units"), k: classKind, s: v.number(), n: v.number() });
type Item = { u: UnitId; k: ClassKind; s: number; n: number };

/** The list as it goes to the shop: every sheet in the app now, in its version, sensible numbers. */
async function checkList(ctx: QueryCtx, items: readonly Item[]) {
  if (!items.length) fail("Nothing to print.");
  if (items.length > LINES_MOST) fail(`At most ${LINES_MOST} sheets in one file.`);
  const units = await unitsIn(ctx);
  const seen = new Set<string>();
  const out = items.map((x) => {
    const at = units.find((y) => y.u === x.u);
    if (!at || !isClassKind(x.k) || !refOk(x, at.n)) fail("A sheet of this list is not in the app any more. Look at the list again.");
    if (!Number.isInteger(x.n) || x.n < 1 || x.n > COPIES_MOST) fail(`Copies: a whole number, 1 to ${COPIES_MOST}.`);
    const key = sheetKey(x.u, x);
    if (seen.has(key)) fail("One sheet is in the list twice.");
    seen.add(key);
    return { u: x.u, k: x.k, s: x.s, v: at.v, n: x.n };
  });
  // In the racks' order, whatever order the phone sent them in: the pile is put away as it comes out.
  out.sort(byRack((x) => units.findIndex((y) => y.u === x.u)));
  const cfg = await feeCfg(ctx);
  const sum = costOfList(out, cfg?.paper ?? PAPER_DEFAULT);
  if (sum.pages > PRINT_PAGES_MOST) fail(`${sum.pages} pages are too many for one file (${PRINT_PAGES_MOST} at most): send it in two.`);
  return { items: out, ...sum };
}

/** One file for the shop from this list, made on the server (convex/sheetPdf.ts); the phone waits for it (`printFile`). */
export const makePrint = mutation({
  args: { token, items: v.array(item) },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    const list = await checkList(ctx, args.items);
    const id = await ctx.db.insert("sheetPrints", { state: "making", ...list, at: Date.now(), by: me.name });
    await ctx.scheduler.runAfter(0, internal.sheetPdf.make, { id });
    return id;
  },
});

/** A print file: still being made, ready (its address), or why not. */
export const printFile = query({
  args: { token, id: v.id("sheetPrints") },
  handler: async (ctx, args) => {
    await viewer(ctx, args.token, "money");
    const p = await ctx.db.get(args.id);
    if (!p) return null;
    return { state: p.state, err: p.err ?? null, url: p.file ? await ctx.storage.getUrl(p.file) : null, pages: p.pages, papers: p.papers, rs: p.rs, name: `ARISTORA_Sheets_${slDay(p.at)}` };
  },
});

const getPrint = async (ctx: QueryCtx, id: Id<"sheetPrints">) => {
  const p = await ctx.db.get(id);
  if (!p) fail("That print is no longer there.");
  return p;
};

/** The file went to the shop: its copies are on their way, so no list asks for them again. */
export const sent = mutation({
  args: { token, id: v.id("sheetPrints") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["money"]);
    const p = await getPrint(ctx, args.id);
    if (p.state === "sent" || p.state === "printed") return true;
    if (p.state !== "ready") fail("That file is not made yet.");
    await ctx.db.patch(p._id, { state: "sent", sentAt: Date.now() });
    return true;
  },
});

/** The shop did not print it (closed, another shop): its copies are asked for again. */
export const notPrinted = mutation({
  args: { token, id: v.id("sheetPrints") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["money"]);
    const p = await getPrint(ctx, args.id);
    if (p.state === "printed") fail("That one is printed: take it back there.");
    if (p.file) await ctx.storage.delete(p.file).catch(() => undefined);
    await ctx.db.delete(p._id);
    return true;
  },
});

/** Printed: the copies go into the racks, the cost into the books. `id` = a file that was sent; `items` = printed without one. */
export const printed = mutation({
  args: { token, id: v.optional(v.id("sheetPrints")), items: v.optional(v.array(item)) },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    const now = Date.now();
    let p = args.id ? await getPrint(ctx, args.id) : null;
    if (p?.state === "printed") fail("Those copies are in the racks already.");
    if (p && p.state !== "sent" && p.state !== "ready") fail("That file is not made yet.");
    if (!p) {
      const id = await ctx.db.insert("sheetPrints", { state: "printed", ...(await checkList(ctx, args.items ?? [])), at: now, by: me.name });
      p = (await ctx.db.get(id))!;
    }
    for (const x of p.items) {
      const n = x.n - (x.t ?? 0); // those students got already are in their folders
      const row = await rackRow(ctx, x);
      if (row) await ctx.db.patch(row._id, { have: row.have + n, at: now });
      else await ctx.db.insert("sheetRack", { u: x.u, k: x.k, s: x.s, v: x.v, have: n, at: now });
    }
    const cash = await ctx.db.insert("cash", { k: "print", a: p.rs, day: slDay(now), at: now, copies: p.copies, papers: p.papers, by: me.name, sheets: p._id });
    await ctx.db.patch(p._id, { state: "printed", printedAt: now, printedBy: me.name, cash });
    await log(ctx, await currentSession(ctx, now), now, { kind: "money-sheets", by: "money", value: `${p.copies} sheets, ${p.papers} papers = ${rupees(p.rs)}` });
    return { id: p._id, rs: p.rs };
  },
});

/** A print taken back (pressed too early, or twice): the copies leave the racks, the cost the books. The owner any time. */
export const unprint = mutation({
  args: { token, id: v.id("sheetPrints") },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    const now = Date.now();
    const p = await getPrint(ctx, args.id);
    if (p.state !== "printed") fail("That one is not printed.");
    if (me.role !== "owner" && (p.printedBy !== me.name || now - (p.printedAt ?? 0) > TAKE_BACK_MS)) fail("Only the owner can take back this print now.");
    for (const x of p.items) {
      const row = await rackRow(ctx, x);
      if (!row || (row.cAt !== undefined && row.cAt >= (p.printedAt ?? 0))) continue; // counted since: the count stays
      const have = Math.max(0, row.have - (x.n - (x.t ?? 0)));
      // Its first copies were these: with them the row goes, so this version was never on paper.
      if (have === 0 && row.cAt === undefined && row._creationTime >= (p.printedAt ?? 0) - 1000) await ctx.db.delete(row._id);
      else await ctx.db.patch(row._id, { have, at: now });
    }
    if (p.cash) await ctx.db.delete(p.cash);
    if (p.sentAt) await ctx.db.patch(p._id, { state: "sent", printedAt: undefined, printedBy: undefined, cash: undefined });
    else {
      if (p.file) await ctx.storage.delete(p.file).catch(() => undefined);
      await ctx.db.delete(p._id);
    }
    await log(ctx, await currentSession(ctx, now), now, { kind: "money-unsheets", by: "money", value: `${p.copies} sheets, ${rupees(p.rs)}` });
    return true;
  },
});

/** Monday's count: the copies that really stand in a slot, one slot as it is typed, or a whole rack that is right. */
export const count = mutation({
  args: { token, items: v.array(item) },
  handler: async (ctx, args) => {
    const me = await actor(ctx, args.token, ["money"]);
    if (args.items.length > LINES_MOST) fail(`At most ${LINES_MOST} slots at once.`);
    const units = await unitsIn(ctx);
    const now = Date.now();
    for (const a of args.items) {
      if (!Number.isInteger(a.n) || a.n < 0 || a.n > 999) fail("Copies: a whole number, 0 to 999.");
      const at = units.find((x) => x.u === a.u);
      if (!at || !refOk(a, at.n)) fail("That sheet is not in the app any more.");
      const x = { u: a.u, k: a.k, s: a.s, v: at.v };
      const row = await rackRow(ctx, x);
      const said = { have: a.n, at: now, cAt: now, cBy: me.name };
      if (row) await ctx.db.patch(row._id, said);
      else await ctx.db.insert("sheetRack", { ...x, ...said });
    }
    return args.items.length;
  },
});

/** The copies of an old version of a unit (or of a unit with no sheets now) are thrown away. */
export const throwAway = mutation({
  args: { token, u: v.id("units") },
  handler: async (ctx, args) => {
    await actor(ctx, args.token, ["money"]);
    const live = (await unitsIn(ctx)).find((x) => x.u === args.u)?.v ?? -1;
    const rows = await ctx.db
      .query("sheetRack")
      .withIndex("by_sheet", (q) => q.eq("u", args.u))
      .collect();
    const now = Date.now();
    let n = 0;
    for (const r of rows) {
      if (r.v === live || r.have === 0) continue;
      n += r.have;
      await ctx.db.patch(r._id, { have: 0, at: now });
    }
    if (n) await log(ctx, await currentSession(ctx, now), now, { kind: "sheets-thrown", by: "money", unit: (await ctx.db.get(args.u))?.key, value: `${n} copies` });
    return n;
  },
});

// ---- the print action's side (convex/sheetPdf.ts), and the daily sweep

/** The list with each sheet's file, for the action that makes the PDF. */
export const printJob = internalQuery({
  args: { id: v.id("sheetPrints") },
  handler: async (ctx, a) => {
    const p = await ctx.db.get(a.id);
    if (!p || p.state !== "making") return null;
    const items: { name: string; n: number; file: Id<"_storage"> | null }[] = [];
    for (const x of p.items) {
      const unit = await ctx.db.get(x.u);
      const row = await rowOf(ctx, x.u);
      const f = row && row.v === x.v ? await fileAt(ctx, x.u, row.set, x.k, x.s) : null;
      items.push({ name: unit ? sheetName(unit, x, x.v) : "A sheet", n: x.n, file: f?.file ?? null });
    }
    return { items, pages: p.items.reduce((a2, x) => a2 + x.n * (KIND_PAGES[x.k] ?? 2), 0), title: `ARISTORA sheets, ${slDay(p.at)}` };
  },
});
export const printMade = internalMutation({
  args: { id: v.id("sheetPrints"), file: v.optional(v.id("_storage")), bytes: v.optional(v.number()), err: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const p = await ctx.db.get(a.id);
    if (!p || p.state !== "making") {
      if (a.file) await ctx.storage.delete(a.file).catch(() => undefined);
      return;
    }
    if (a.file) await ctx.db.patch(p._id, { state: "ready", file: a.file, bytes: a.bytes });
    else await ctx.db.patch(p._id, { state: "failed", err: (a.err ?? "something went wrong").slice(0, 300) });
  },
});

/** Every night: print files older than a day go (a list never sent goes with its file), uploads nobody finished too. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = Date.now() - DAY_MS;
    let n = 0;
    for (const state of ["making", "ready", "failed", "sent", "printed"] as const) {
      // Those kept for good (at the shop, printed) lose only their file: the newest are enough to look at.
      const rows = await ctx.db
        .query("sheetPrints")
        .withIndex("by_state", (q) => q.eq("state", state).lt("at", old))
        .order("desc")
        .take(50);
      for (const p of rows) {
        const kept = state === "sent" || state === "printed";
        if (kept && !p.file) continue;
        if (p.file) await ctx.storage.delete(p.file).catch(() => undefined);
        if (kept) await ctx.db.patch(p._id, { file: undefined, bytes: undefined });
        else await ctx.db.delete(p._id);
        n++;
      }
    }
    for (const j of await ctx.db.query("sheetJobs").collect()) {
      if (j.at > old - 6 * DAY_MS) continue;
      await dropJob(ctx, j);
      n++;
    }
    return n;
  },
});
