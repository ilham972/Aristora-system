// A made-up unit that is ready for the class of two halls, for its tests: its skills on Teach, a theory sheet for each, and the
// question book cut from that list by the app's own code (convex/lib/planBook.ts). Words and sums invented here (the repo is
// public: none of his questions). Level n = skill n: five short questions (2 marks each), the last of them one with two parts
// (3 marks): 11 marks a skill; the unit's last level Mixed.
import type { TestConvex } from "convex-test";
import { internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import type { MasterData } from "../convex/lib/book";
import type { KeyAnswer } from "../convex/lib/key";
import { cutBook, type BookNow, type CutBook } from "../convex/lib/planBook";
import type { BookItem, StageItem, TeachPlan } from "../convex/lib/teachStages";
import type schema from "../convex/schema";
import { html, part, box } from "./cutUnit";
import { plainPlan } from "./sheetsPlan";
import { putTheory } from "./theoryPlan";

/** Questions of one skill's level, and the marks of its practice sheet. */
export const PER_SKILL = 5;
export const SKILL_MARKS = 11;

/** `types` = each skill's Types; `mix` = how many questions ask two skills (0: the unit has no Mixed sheet). */
export function madeUpUnit(key: string, types: number[], mix = 2): CutBook {
  const n = types.length;
  const short = n * (PER_SKILL - 1);
  const last = short + n + mix;
  const marks: Record<string, number> = {};
  const answers: KeyAnswer[] = Array.from({ length: short }, (_, i) => ({ q: i + 1, a: `**${(i + 1) * 11}**`, t: box(String((i + 1) * 11)) }));
  const at: { d: StageItem[]; e?: BookItem[] }[][] = types.map((t) => Array.from({ length: t }, () => ({ d: [] })));
  for (let q = 1; q <= short; q++) at[Math.floor((q - 1) / (PER_SKILL - 1))][((q - 1) % (PER_SKILL - 1)) % types[Math.floor((q - 1) / (PER_SKILL - 1))]].d.push({ q });
  for (let q = short + 1; q <= last; q++) {
    marks[String(q)] = 3;
    answers.push({ q, parts: [part("i", String(q * 10 + 1), 1), part("ii", String(q * 10 + 2), 2)] });
    const s = q - short - 1;
    // A skill's own question with two parts, at its last Type; a mixed one: part i of one skill, part ii of the next.
    if (s < n) at[s][types[s] - 1].d.push({ q });
    else {
      const a = (s - n) % n;
      at[a][0].d.push({ q, p: ["i"] });
      at[(a + 1) % n][types[(a + 1) % n] - 1].d.push({ q, p: ["ii"] });
    }
  }
  const data: MasterData = {
    kind: "master",
    parts: [
      { id: "I", from: 1, to: short, kind: "short", each: 2 },
      { id: "II", from: short + 1, to: last, kind: "cards" },
    ],
    levels: [
      { n: 1, from: 1, to: short, max: short * 2 },
      { n: 2, from: short + 1, to: last, max: (last - short) * 3 },
    ],
    marks,
  };
  const plan = plainPlan(types);
  plan.skills.forEach((s, i) => s.types.forEach((t, j) => ((t.d = at[i][j].d), delete t.e)));
  const book: BookNow = { data, answers, items: Array.from({ length: last }, (_, i) => ({ q: i + 1, html: html(i + 1) })) };
  const made = cutBook({ key, grade: Number(/^G(\d+)/.exec(key)?.[1] ?? 12) }, book, plan);
  if (typeof made === "string") throw new Error(made);
  return made;
}

/** The unit as the app has it when nothing is missing, straight into the test's database; `v` = the cut's stamp. */
export async function putHallUnit(t: TestConvex<typeof schema>, key: string, types: number[], o: { mix?: number; v?: number; names?: string[] } = {}): Promise<Id<"units">> {
  const made = madeUpUnit(key, types, o.mix);
  const plan: TeachPlan = made.plan;
  if (o.names) plan.skills.forEach((s, i) => (s.ta = o.names![i] ?? s.ta));
  const skills = made.skills.map((s, i) => ({ ...s, ta: s.mix ? s.ta : (o.names?.[i] ?? s.ta) }));
  const unitId = await t.run(async (ctx) => {
    const unit = (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", key)).first())!;
    const now = Date.now();
    for (const table of ["teachPlans", "teachStages", "theoryUnits", "theorySheets", "sheetUnits"] as const) for (const x of await ctx.db.query(table).withIndex("by_unit", (q) => q.eq("unitId", unit._id)).collect()) await ctx.db.delete(x._id);
    for (const table of ["books", "keys", "questions", "skillTags", "bookCss"] as const) for (const x of await ctx.db.query(table).collect()) if (x.unitId === unit._id && (x.stage ?? "master") === "master") await ctx.db.delete(x._id);
    await ctx.db.insert("teachPlans", { unitId: unit._id, plan });
    await ctx.db.insert("teachStages", { unitId: unit._id, skills: types.length, types: types.reduce((a, x) => a + x, 0), by: "Test", updatedAt: now });
    await ctx.db.insert("books", { unitId: unit._id, stage: "master", data: { ...made.data, since: o.v ?? 1 }, keyCount: made.answers.length, qCount: made.items.length, updatedAt: now });
    await ctx.db.insert("keys", { unitId: unit._id, stage: "master", answers: made.answers, updatedAt: now });
    for (const x of made.items) await ctx.db.insert("questions", { unitId: unit._id, stage: "master", q: x.q, html: x.html });
    await ctx.db.insert("bookCss", { unitId: unit._id, stage: "master", css: ".qn{font-weight:700;margin-right:2mm}", updatedAt: now });
    await ctx.db.insert("skillTags", { unitId: unit._id, stage: "master", skills, tags: made.tags, by: "Test", updatedAt: now });
    return unit._id;
  });
  await putTheory(t, unitId, plan);
  // (Written past lib/fn.ts: the unit's row is made the way the app makes one that was never made.)
  await t.mutation(internal.halls.fillUnits, {});
  return unitId;
}
