// The units of the class of two halls, worked out by the app itself (1 Jan 2027). A unit is in the halls and on the print
// list when its three are one list: (1) its skills on Teach, (2) a theory sheet of every one of them as it is now, (3) its
// question book, cut from that list (lib/planBook.ts `apart`). Nobody ticks it and nothing is uploaded.
// - `sheetUnits`: one small row a unit with skills on Teach, for the pages that need to know (the seats, the Print page): no
//   page works it out. It follows by itself: every mutation that wrote one of the three has the row made again as it ends
//   (`noteUnit` / `syncUnits`, called by lib/fn.ts, the way the seats follow the students).
// - `miss` = the first thing in the way, in words. The row keeps its last good shape beside it (`v`, `n`, `mix`, the names): a
//   word changed on Teach in the middle of a class must not take a student's next sheet away.
// - What only a theory sheet changed never reads the question book and its key again (`book` keeps what was said of them): he
//   changes words on a sheet many times an evening.
// - `fillUnits` (convex/halls.ts, a cron that also runs at a deploy) makes the rows of units that were ready before there was one.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { asMaster, bookFor, keyRow } from "./backend";
import { apart } from "./planBook";
import { textWords } from "./stageText";
import type { TeachPlan } from "./teachStages";
import { sheetOld, type TheorySkill } from "./theory";

type UnitId = Id<"units">;
export type UnitRow = Doc<"sheetUnits">;

/** The tables whose rows make a unit ready, or not. */
const BOOK_TABLES = ["teachPlans", "books", "keys", "skillTags"] as const;
type Of = { book: Set<string>; theory: Set<string> };
/** What a mutation wrote of a unit's three: rows to read as it ends, and units one of whose rows went. */
export type UnitWrites = { rows: Set<string>; gone: Of };
export const noUnitWrites = (): UnitWrites => ({ rows: new Set(), gone: { book: new Set(), theory: new Set() } });

/** Of which of the three a row is (null: of none of them). */
export function kindOf(db: QueryCtx["db"], id: string): keyof Of | null {
  return db.normalizeId("theoryUnits", id) !== null ? "theory" : BOOK_TABLES.some((t) => db.normalizeId(t, id) !== null) ? "book" : null;
}
/** The fields that say anything about it: a write to none of them needs no second look. */
const FIELDS = ["plan", "data", "answers", "skills", "tags", "list", "unitId"];
/** Notes a write to a row (`value` = what was written, null for a whole row). */
export function noteUnit(w: UnitWrites, db: QueryCtx["db"], id: string, value: Record<string, unknown> | null): void {
  if ((!value || FIELDS.some((k) => k in value)) && kindOf(db, id)) w.rows.add(id);
}
/** Notes a row of a unit's three that goes. */
export function noteUnitGone(w: UnitWrites, kind: keyof Of, doc: { unitId?: string; stage?: string } | null): void {
  if (doc?.unitId && (doc.stage ?? "master") === "master") w.gone[kind].add(doc.unitId);
}

/** The rows follow what was written. */
export async function syncUnits(ctx: MutationCtx, w: UnitWrites, now: number): Promise<void> {
  const of: Of = { book: new Set(w.gone.book), theory: new Set(w.gone.theory) };
  for (const id of w.rows) {
    const kind = kindOf(ctx.db, id);
    const doc = kind ? ((await ctx.db.get(id as Id<"books">)) as { unitId: UnitId; stage?: string } | null) : null;
    if (kind && doc && (doc.stage ?? "master") === "master") of[kind].add(doc.unitId);
  }
  for (const u of of.book) await lookAgain(ctx, u as UnitId, now);
  for (const u of of.theory) if (!of.book.has(u)) await lookAgain(ctx, u as UnitId, now, true);
}

export const unitRow = (ctx: QueryCtx, unitId: UnitId) =>
  ctx.db
    .query("sheetUnits")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .first();

/** "Skill 4", "Skills 4, 5 and 9": a list of numbers in words. */
const skillsN = (s: readonly number[]) => (s.length === 1 ? `Skill ${s[0]}` : `Skills ${s.slice(0, -1).join(", ")} and ${s[s.length - 1]}`);

/** What is in the way with its theory sheets ("" = every skill of Teach has its own, as the skill is now). */
async function theoryMiss(ctx: MutationCtx, unitId: UnitId, plan: TeachPlan): Promise<string> {
  const head = await ctx.db
    .query("theoryUnits")
    .withIndex("by_unit", (q) => q.eq("unitId", unitId))
    .first();
  let list = head?.list ?? [];
  // A line written before it kept its Types' number: from its sheet, once.
  if (head && list.some((l) => l.types === undefined)) {
    const sheets = await ctx.db
      .query("theorySheets")
      .withIndex("by_unit", (q) => q.eq("unitId", unitId))
      .collect();
    const types = new Map(sheets.map((r) => [r.s, (r.sheet as TheorySkill).types.length]));
    list = list.map((l) => (l.types === undefined && types.has(l.s) ? { ...l, types: types.get(l.s) } : l));
    await ctx.db.patch(head._id, { list });
  }
  const none: number[] = [];
  const old: number[] = [];
  plan.skills.forEach((x, i) => {
    const l = list.find((y) => y.s === i + 1);
    if (!l) none.push(i + 1);
    else if (sheetOld(l, { ta: x.ta, types: x.types.length })) old.push(i + 1);
  });
  if (none.length) return `${skillsN(none)} ${none.length === 1 ? "has" : "have"} no theory sheet yet`;
  return old.length ? `${skillsN(old)} changed on Teach: ${old.length === 1 ? "its theory sheet is the old one" : "their theory sheets are the old ones"}` : "";
}

const bookMiss = (said: string) => `The question book doesn't follow Teach: ${said}`;

/** The unit's row as its three are now. `light` = only a theory sheet changed: the question book is as it was. */
async function lookAgain(ctx: MutationCtx, unitId: UnitId, now: number, light = false): Promise<void> {
  const was = await unitRow(ctx, unitId);
  const plan = ((
    await ctx.db
      .query("teachPlans")
      .withIndex("by_unit", (q) => q.eq("unitId", unitId))
      .first()
  )?.plan ?? null) as TeachPlan | null;
  if (!plan?.skills?.length || !(await ctx.db.get(unitId))) return void (was && (await ctx.db.delete(was._id)));
  const theory = await theoryMiss(ctx, unitId, plan);
  if (light && was && (theory || was.book || !was.miss)) {
    const miss = theory || (was.book ? bookMiss(was.book) : undefined);
    if (was.miss !== miss) await ctx.db.patch(was._id, { miss, at: now });
    return;
  }
  // (Also for a unit that becomes ready with this sheet: the book's stamp and its Mixed level.)
  const book = await bookFor(ctx, unitId, "master");
  const data = book && book.data.kind === "master" && !book.sk ? asMaster(book) : null;
  let said = "";
  if (data) {
    const key = await keyRow(ctx, unitId, "master");
    const tags = await ctx.db
      .query("skillTags")
      .withIndex("by_book", (q) => q.eq("unitId", unitId).eq("stage", "master"))
      .first();
    said = apart(plan, key?.answers ?? null, tags, data).replace(/\.$/, "");
  } else said = "there is none yet";
  const shape = { n: plan.skills.length, mix: !!data?.levels.some((l) => l.mix), skills: plan.skills.map((s) => textWords(s.ta)), types: plan.skills.map((s) => s.types.length) };
  const miss = theory || (said ? bookMiss(said) : undefined);
  const row = {
    unitId,
    // Ready: the cut's own stamp. Not ready any more: the last good shape, for whoever is in the unit. Never yet: 0.
    ...(!miss ? { v: data?.since ?? 1, ...shape } : was && was.v > 0 ? { v: was.v, n: was.n, mix: was.mix, skills: was.skills, types: was.types } : { v: 0, ...shape }),
    ...(miss ? { miss } : {}),
    ...(said ? { book: said } : {}),
    at: now,
  };
  if (!was) return void (await ctx.db.insert("sheetUnits", row));
  const words = (x: Partial<UnitRow>) => JSON.stringify([x.v, x.n, x.mix, x.skills, x.types, x.miss ?? "", x.book ?? ""]);
  if (words(was) !== words(row)) await ctx.db.replace(was._id, row);
}

/** The units with skills on Teach that have no row yet (made before there were any). Small rows only. */
export async function missingUnits(ctx: MutationCtx, now: number): Promise<number> {
  const has = new Set((await ctx.db.query("sheetUnits").collect()).map((r) => r.unitId));
  let n = 0;
  for (const r of await ctx.db.query("teachStages").collect()) {
    if (has.has(r.unitId)) continue;
    await lookAgain(ctx, r.unitId, now);
    n++;
  }
  return n;
}
