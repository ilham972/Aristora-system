// A unit's theory sheets and interview cards (31 Dec 2026; the rules and the why are in convex/lib/theory.ts): Settings → Books → T →
// Sheets and Interview.
// - A chat sends a skill's sheet through the Claude link (`tell` "theory", convex/link.ts): one skill at a time, each whole or not at all.
// - He changes words on the page (`edit`, saved as he taps Save; `undo` takes the last one back). A chat can't write over words he changed
//   unless it has read them first: it says which sheet it read (`base`).
// - Every PDF is made from what is here now: nothing is uploaded, nothing gets old.

import { v } from "convex/values";
import { query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { mutation } from "./lib/fn";
import type { Doc, Id } from "./_generated/dataModel";
import { actor, viewer } from "./lib/auth";
import { currentSession, fail, log, touch } from "./lib/backend";
import { textWords } from "./lib/stageText";
import { changeAt, pieceAt, roomOf, sheetOld, sheetProblems, THEORY_VERSION_MAX, type SheetEdit, type TheoryOf, type TheorySkill } from "./lib/theory";
import { stagesOf } from "./teachStages";

const token = v.optional(v.string());
const piece = v.union(v.string(), v.number(), v.boolean());
/** Changes of his that are kept on a sheet (the oldest go). */
const EDITS_KEPT = 60;

const headOf = (ctx: QueryCtx, unitId: Id<"units">) =>
  ctx.db
    .query("theoryUnits")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .first();
const rowAt = (ctx: QueryCtx, unitId: Id<"units">, s: number) =>
  ctx.db
    .query("theorySheets")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId).eq("s", s))
    .first();

/** The unit's skills on Teach, as far as a sheet follows them (null: none yet). */
export async function teachOf(ctx: QueryCtx, unitId: Id<"units">): Promise<TheoryOf[] | null> {
  const st = await stagesOf(ctx, unitId);
  return st ? st.plan.skills.map((x) => ({ ta: x.ta, en: x.en, types: x.types.map((t) => ({ ta: t.ta, en: t.en })) })) : null;
}

export type TheoryLine = {
  s: number;
  /** The skill on Teach: its names. */
  ta: string;
  en: string;
  types: number;
  /** Its sheet: title, version, last change, his changes, sides (null: none yet). */
  sheet: { say: string; v: number; at: number; edits: number; sides?: number } | null;
  /** The skill on Teach is another one now than when the sheet was made. */
  old: boolean;
};
export type TheoryUnit = { unit: { key: string; grade: number; code: string; ta: string }; list: TheoryLine[]; updatedAt: number };

/** The unit's sheets, a line a skill of Teach (null: no skills on Teach). */
async function unitOf(ctx: QueryCtx, unitId: Id<"units">): Promise<TheoryUnit | null> {
  const u = await ctx.db.get(unitId);
  const of = u ? await teachOf(ctx, unitId) : null;
  if (!u || !of) return null;
  const head = await headOf(ctx, unitId);
  return {
    unit: { key: u.key, grade: u.grade, code: u.code, ta: u.ta },
    updatedAt: head?.updatedAt ?? 0,
    list: of.map((x, i) => {
      const l = head?.list.find((y) => y.s === i + 1);
      return { s: i + 1, ta: x.ta, en: x.en, types: x.types.length, sheet: l ? { say: l.say, v: l.v, at: l.at, edits: l.edits, ...(l.sides !== undefined ? { sides: l.sides } : {}) } : null, old: !!l && sheetOld(l, { ta: x.ta, types: x.types.length }) };
    }),
  };
}

export const unit = query({
  args: { token, unitId: v.id("units") },
  handler: async (ctx, args): Promise<TheoryUnit | null> => {
    await viewer(ctx, args.token, "books");
    return await unitOf(ctx, args.unitId);
  },
});

export type TheorySheet = { s: number; sheet: TheorySkill; edits: SheetEdit[]; updatedAt: number };

/** One skill's sheet with his changes. */
export const sheet = query({
  args: { token, unitId: v.id("units"), s: v.number() },
  handler: async (ctx, args): Promise<TheorySheet | null> => {
    await viewer(ctx, args.token, "books");
    const r = await rowAt(ctx, args.unitId, args.s);
    return r ? { s: r.s, sheet: r.sheet as TheorySkill, edits: r.edits, updatedAt: r.updatedAt } : null;
  },
});

/** What the interview teacher's card needs of each skill (null: that skill has no sheet yet). */
export type CardSkill = Pick<TheorySkill, "say" | "why" | "card">;
export type TheoryCards = { s: number; at: number; card: CardSkill | null; edits: SheetEdit[] }[];

export const cards = query({
  args: { token, unitId: v.id("units") },
  handler: async (ctx, args): Promise<TheoryCards> => {
    await viewer(ctx, args.token, "books");
    const n = (await teachOf(ctx, args.unitId))?.length ?? 0;
    const out: TheoryCards = [];
    for (let s = 1; s <= n; s++) {
      const r = await rowAt(ctx, args.unitId, s);
      const x = r?.sheet as TheorySkill | undefined;
      out.push({ s, at: r?.updatedAt ?? 0, card: x ? { say: x.say, why: x.why, card: x.card } : null, edits: (r?.edits ?? []).filter((e) => /^(card|why)\b/.test(e.path)) });
    }
    return out;
  },
});

/** The head's line of a skill written anew, from its sheet as it is now. */
async function putLine(ctx: MutationCtx, unitId: Id<"units">, now: number, l: Doc<"theoryUnits">["list"][number]) {
  const head = await headOf(ctx, unitId);
  const list = [...(head?.list ?? []).filter((x) => x.s !== l.s), l].sort((a, b) => a.s - b.s);
  if (head) await ctx.db.patch(head._id, { list, updatedAt: now });
  else await ctx.db.insert("theoryUnits", { unitId, list, updatedAt: now });
}

/** The row and its line, or plain words why there is none. */
async function must(ctx: MutationCtx, unitId: Id<"units">, s: number) {
  const row = await rowAt(ctx, unitId, s);
  const line = (await headOf(ctx, unitId))?.list.find((x) => x.s === s);
  if (!row || !line) return fail("That sheet isn't in the app any more.");
  return { row, line };
}

/**
 * One change of his: words, minutes, or a stop or a guided question taken out (`off`) or put back. The sheet is checked whole with the
 * change in it, by the same rules as a chat's: what a student couldn't use is not saved, and he reads why.
 */
export const edit = mutation({
  args: { token, unitId: v.id("units"), s: v.number(), path: v.string(), to: piece, by: v.optional(v.string()) },
  handler: async (ctx, args): Promise<{ edits: number }> => {
    const who = await actor(ctx, args.token, ["books"], args.by);
    const now = Date.now();
    const { row, line } = await must(ctx, args.unitId, args.s);
    const of = (await teachOf(ctx, args.unitId))?.[args.s - 1];
    if (!of) return fail("This skill isn't on Teach any more.");
    const sheet = row.sheet as TheorySkill;
    const one = { v: 2 as const, unit: "", version: 1, skills: [sheet] };
    const was = pieceAt(one, `0.${args.path}`);
    const next = changeAt(one, `0.${args.path}`, args.to);
    if (typeof next === "string") return fail(next);
    // Not taken out, or no room of its own: nothing stands there, though the sheet shows something.
    const ask = /^guided\.(\d+)\.mm$/.exec(args.path);
    const before = args.path.endsWith(".off") ? was === true : ask && sheet.guided[Number(ask[1])] ? roomOf(sheet.guided[Number(ask[1])]) : was;
    if (before === args.to) return { edits: row.edits.length };
    if (typeof before === "object" || before === undefined) return fail("That piece isn't on the sheet any more.");
    const old = new Set(sheetProblems(sheet, args.s, of));
    const bad = sheetProblems(next.skills[0], args.s, of).filter((x) => !old.has(x));
    if (bad.length) return fail(bad[0].replace(/^Skill \d+, /, ""));
    const edits = [...row.edits, { at: now, by: who.name, path: args.path, was: before as string | number | boolean, now: args.to }].slice(-EDITS_KEPT);
    await ctx.db.patch(row._id, { sheet: next.skills[0], edits, updatedAt: now });
    await putLine(ctx, args.unitId, now, { ...line, say: next.skills[0].say, at: now, edits: edits.length });
    return { edits: edits.length };
  },
});

/** Takes his last change of a sheet back. */
export const undo = mutation({
  args: { token, unitId: v.id("units"), s: v.number(), by: v.optional(v.string()) },
  handler: async (ctx, args): Promise<{ edits: number; path: string }> => {
    await actor(ctx, args.token, ["books"], args.by);
    const now = Date.now();
    const { row, line } = await must(ctx, args.unitId, args.s);
    const last = row.edits[row.edits.length - 1];
    if (!last) return fail("Nothing to undo.");
    const next = changeAt({ v: 2, unit: "", version: 1, skills: [row.sheet as TheorySkill] }, `0.${last.path}`, last.was);
    if (typeof next === "string") return fail(next);
    const edits = row.edits.slice(0, -1);
    await ctx.db.patch(row._id, { sheet: next.skills[0], edits, updatedAt: now });
    await putLine(ctx, args.unitId, now, { ...line, say: next.skills[0].say, at: now, edits: edits.length });
    return { edits: edits.length, path: last.path };
  },
});

/** How many sides a sheet prints on, as the phone that shows it has just laid it out (the Print page's papers and rupees). */
export const sides = mutation({
  args: { token, unitId: v.id("units"), s: v.number(), at: v.number(), sides: v.number(), by: v.optional(v.string()) },
  handler: async (ctx, args): Promise<null> => {
    await actor(ctx, args.token, ["books"], args.by);
    if (!Number.isInteger(args.sides) || args.sides < 2 || args.sides > 40 || args.sides % 2) return null;
    const head = await headOf(ctx, args.unitId);
    const line = head?.list.find((x) => x.s === args.s);
    // Only for the sheet as it is now: a slower phone must not write an older one's.
    if (head && line && line.at === args.at && line.sides !== args.sides) await ctx.db.patch(head._id, { list: head.list.map((x) => (x.s === args.s ? { ...x, sides: args.sides } : x)) });
    return null;
  },
});

/** What the PDF server prints (api/pdf.mjs): the unit, Teach's names and Types, the sheets (or the cards) asked for. */
export type TheoryPrintData = { unit: TheoryUnit["unit"]; skills: { ta: string }[]; plan: { v: 2; unit: string; version: number; skills: TheorySkill[] }; at: number };

/** `only` = one skill (from 0): the others come as their titles alone. Whoever calls this has checked who asks (also convex/sheetMade.ts). */
export async function printData(ctx: QueryCtx, unitId: Id<"units">, what: "theory" | "interview", only: number | null): Promise<TheoryPrintData | null> {
  const u = await unitOf(ctx, unitId);
  if (!u) return null;
  const blank = (say: string): TheorySkill => ({ say, min: 10, hook: [], types: [], check: [], why: "", guided: [], card: { good: "", wrong: "", ask: [] } });
  const skills: TheorySkill[] = [];
  for (const l of u.list) {
    if (only !== null && only !== l.s - 1) {
      skills.push(blank(l.sheet?.say ?? textWords(l.ta)));
      continue;
    }
    const r = await rowAt(ctx, unitId, l.s);
    if (!r) return null;
    const x = r.sheet as TheorySkill;
    skills.push(what === "interview" ? { ...blank(x.say), why: x.why, card: x.card } : x);
  }
  return { unit: u.unit, skills: u.list.map((l) => ({ ta: l.ta })), plan: { v: 2, unit: u.unit.key, version: 1, skills }, at: u.updatedAt };
}

export const forPrint = query({
  args: { token, unitId: v.id("units"), what: v.union(v.literal("theory"), v.literal("interview")), only: v.union(v.number(), v.null()) },
  handler: async (ctx, args): Promise<TheoryPrintData | null> => {
    await viewer(ctx, args.token, "books");
    return await printData(ctx, args.unitId, args.what, args.only);
  },
});

// ---------------------------------------------------------------- through the Claude link

/** `ask` "theory": the unit's sheets, a line a skill; with `skill`, that sheet whole and his changes on it. */
export async function askTheory(ctx: QueryCtx, unitId: unknown, skill: unknown): Promise<Record<string, unknown>> {
  const u = typeof unitId === "string" ? await ctx.db.get(unitId as Id<"units">) : null;
  if (!u) return { ok: false, error: "Which unit?" };
  if (typeof skill === "number") {
    const r = await rowAt(ctx, u._id, skill);
    return r ? { ok: true, unit: u.key, skill, sheet: r.sheet, edits: r.edits, base: r.updatedAt } : { ok: false, error: `${u.key} has no sheet for skill ${skill}.` };
  }
  const all = await unitOf(ctx, u._id);
  return { ok: true, unit: u.key, theory: all?.list ?? null };
}

/** `tell` "theory": one skill's sheet and card, checked against Teach as it is now. `base` = the sheet the chat read ("theory" with `skill`). */
export async function saveTheory(ctx: MutationCtx, by: string, req: Record<string, unknown>, now: number): Promise<Record<string, unknown>> {
  const u = typeof req.unitId === "string" ? await ctx.db.get(req.unitId as Id<"units">) : null;
  if (!u) return { ok: false, error: "Which unit?" };
  const of = await teachOf(ctx, u._id);
  if (!of) return { ok: false, error: `${u.key} has no skills on Teach yet: its teaching stages come first (the sheets follow them).` };
  const s = req.skill as number;
  if (!Number.isInteger(s) || s < 1 || s > of.length) return { ok: false, error: `Which skill? 1 to ${of.length}.` };
  const version = req.version as number;
  if (!Number.isInteger(version) || version < 1 || version > THEORY_VERSION_MAX) return { ok: false, error: `Its version: 1 to ${THEORY_VERSION_MAX}.` };
  const sheet = req.sheet as TheorySkill;
  const bad = sheetProblems(sheet, s, of[s - 1]);
  if (bad.length) return { ok: false, error: `${bad.slice(0, 5).join(" ")}${bad.length > 5 ? ` … ${bad.length} things in all.` : ""}` };
  const row = await rowAt(ctx, u._id, s);
  if (row?.edits.length && req.base !== row.updatedAt) {
    return { ok: false, error: `Skill ${s}: ${row.edits.length} of his own changes are on this sheet (the last: "${String(row.edits[row.edits.length - 1].now).slice(0, 60)}"). Read it first (ask "theory", skill ${s}), put his words into yours, then send it with base ${row.updatedAt}.`, edits: row.edits, base: row.updatedAt };
  }
  const sidesOf = Number.isInteger(req.sides) && (req.sides as number) >= 2 && (req.sides as number) <= 40 && (req.sides as number) % 2 === 0 ? { sides: req.sides as number } : {};
  if (row) await ctx.db.patch(row._id, { sheet, edits: [], by, updatedAt: now });
  else await ctx.db.insert("theorySheets", { unitId: u._id, s, sheet, edits: [], by, updatedAt: now });
  // A list on Teach that got shorter leaves sheets no skill has.
  const head = await headOf(ctx, u._id);
  for (const l of head?.list ?? []) {
    if (l.s <= of.length) continue;
    const gone = await rowAt(ctx, u._id, l.s);
    if (gone) await ctx.db.delete(gone._id);
  }
  if (head) await ctx.db.patch(head._id, { list: head.list.filter((l) => l.s <= of.length) });
  await putLine(ctx, u._id, now, { s, name: textWords(of[s - 1].ta), say: sheet.say, v: version, at: now, edits: 0, types: sheet.types.length, ...sidesOf });
  if (s === of.length || !row) {
    const session = await currentSession(ctx, now);
    await log(ctx, session, now, { kind: "book-save", by: "claude", unit: u.key, value: `Claude link (${by}): theory sheet ${s} of ${of.length}, version ${version}` });
    await touch(ctx, session, now);
  }
  return { ok: true, saved: { unit: u.key, skill: s, of: of.length, version }, made: !row, base: now };
}
