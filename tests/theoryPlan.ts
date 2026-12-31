// A made-up skill's theory sheet and interview card (convex/lib/theory.ts) for the tests: words and sums invented here (the repo is
// public: none of his own sheets). `types` = how many Types the skill has on Teach; `n` makes its sums its own.
import type { TestConvex } from "convex-test";
import type schema from "../convex/schema";
import type { Id } from "../convex/_generated/dataModel";
import { textWords } from "../convex/lib/stageText";
import type { TheorySkill } from "../convex/lib/theory";
import type { TeachPlan } from "../convex/lib/teachStages";

const NAMES = ["முதல் வகை", "இரண்டாம் வகை", "மூன்றாம் வகை", "நான்காம் வகை", "ஐந்தாம் வகை"];
export const FIG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 20" width="60mm" height="20mm"><circle cx="10" cy="10" r="6" fill="none" stroke="#000"/><text x="30" y="14" font-size="8">2</text></svg>';

export function madeUpSheet(types: number, n = 1): TheorySkill {
  let k = n * 100;
  const sum = () => ((k += 1), { a: k, b: k + 7, s: 2 * k + 7 });
  return {
    say: `${n} ஆம் பாடம்: எண்களைக் கூட்டுவோம்`,
    min: 12,
    hook: [{ k: "p", t: "கடையில ஒரு பென்சில் Rs 20. ரெண்டு வாங்கினா? 🤔" }, { k: "fig", svg: FIG }, { k: "p", t: "இத இப்ப **பாப்போம்**." }],
    types: Array.from({ length: types }, (_, j) => {
      const [x, y, z] = [sum(), sum(), sum()];
      return {
        say: NAMES[j],
        asked: "“கூட்டுக”",
        stops: [
          { k: "see", b: [{ k: "p", t: `$${x.a} + ${x.b}$ ஐ எப்படிக் கூட்டுறது? ஒவ்வொரு அடியா பாருங்க:` }, { k: "steps", s: [{ m: `$${x.a} + ${x.b}$`, w: "ரெண்டையும் எழுதுங்க" }, { m: `$= ${x.s}$`, w: "கூட்டுங்க" }] }] },
          { k: "do", q: [`$${y.a} + ${y.b} = [${y.s}]$`, `$${z.a} + ${z.b}$ : [நல்ல] விடை $[${z.s}]$`] },
          { k: "no", bad: `$${x.a} + ${x.b} = ${x.s + 1}$`, why: `ஒண்ணு கூடிடுச்சு. சரியானது: $${x.s}$` },
        ],
      };
    }),
    check: [
      { q: `$${n} + 1 = ${n + 1}$`, ok: true },
      { q: `$${n} + 2 = ${n + 5}$`, ok: false, fix: `$${n + 2}$` },
    ],
    why: `$${n} + ${n}$ ஏன் $${2 * n}$?`,
    guided: Array.from({ length: types }, (_, j) => sum()).flatMap((x, j) => [
      { type: j + 1, q: `$${x.a} + ${x.b}$ ஐக் காண்க.`, a: `$${x.s}$` },
      { type: j + 1, q: `$${x.a} + ${x.s} = [${x.a + x.s}]$`, a: `$${x.a + x.s}$`, mm: 3 },
    ]),
    card: { good: "ரெண்டு தடவை கூட்டுறோம்", wrong: "பெருக்கிட்டா", type: 1, ask: [sum(), sum(), sum()].map((x, i) => ({ type: (i % types) + 1, q: `$${x.a} + ${x.b}$ எவ்வளவு?`, a: `$${x.s}$` })) },
  };
}

/** A sheet for each skill of a unit's plan, put straight into the app's database (the run-throughs' short way). */
export async function putTheory(t: TestConvex<typeof schema>, unitId: Id<"units">, plan: TeachPlan, only?: number[]): Promise<void> {
  await t.run(async (ctx) => {
    const now = Date.now();
    const list = [];
    for (const [i, s] of plan.skills.entries()) {
      if (only && !only.includes(i + 1)) continue;
      const sheet = madeUpSheet(s.types.length, i + 1);
      await ctx.db.insert("theorySheets", { unitId, s: i + 1, sheet, edits: [], by: "Test", updatedAt: now });
      list.push({ s: i + 1, name: textWords(s.ta), say: sheet.say, v: 1, at: now, edits: 0 });
    }
    await ctx.db.insert("theoryUnits", { unitId, list, updatedAt: now });
  });
}
