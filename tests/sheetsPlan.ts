// A made-up unit's teaching plan for the tests: as many skills as asked, no workbook under it (words and sums invented here:
// the repo is public, none of his questions). The whole unit, ready for the class of two halls: tests/hallUnit.ts.
import type { TeachPlan } from "../convex/lib/teachStages";
import { madeUpPlan, own } from "./stagesPlan";

/** A made-up teaching plan with these many Types a skill, no workbook under it (its questions are our own). */
export function plainPlan(types: number[]): TeachPlan {
  let k = 1000;
  const p = madeUpPlan(types.slice(0, 5).map((n) => Array.from({ length: n }, () => ({ d: [own(k++), own(k++)] }))));
  // madeUpPlan has five names: more skills take a number.
  const more = types.slice(5).map((n, i) => {
    const s = madeUpPlan([Array.from({ length: n }, () => ({ d: [own(k++), own(k++)] }))]).skills[0];
    const words = JSON.stringify(s).replace(/\$(\d{3})([ ^])/g, (_, a: string, b: string) => `$${Number(a) + 20 * (i + 1)}${b}`);
    return { ...(JSON.parse(words) as typeof s), ta: `${i + 6} ஆம் திறன்`, en: `Made-up skill ${i + 6}` };
  });
  return { v: 1, skills: [...p.skills, ...more] };
}
