// A made-up unit's teaching stages (convex/lib/teachStages.ts) for the tests: any number of skills and types, words and
// sums invented here (the repo is public: none of his books' questions). `places` = each skill's types: the workbook's
// questions practised in class and the ones left over.
import type { BookItem, StageItem, TeachPlan } from "../convex/lib/teachStages";

const TA = ["முதல்", "இரண்டாம்", "மூன்றாம்", "நான்காம்", "ஐந்தாம்"];
const EN = ["first", "second", "third", "fourth", "fifth"];

export function madeUpPlan(places: { d: StageItem[]; e?: BookItem[] }[][]): TeachPlan {
  let n = 100;
  /** A sum nobody asked yet: two numbers that never come back. */
  const sum = () => ((n += 1), { a: n, b: n + 400, s: 2 * n + 400 });
  return {
    v: 1,
    skills: places.map((types, i) => ({
      ta: `${TA[i]} திறன்`,
      en: `A made-up ${EN[i]} skill`,
      n: [
        { k: "p", t: "ஒரு **உருவாக்கப்பட்ட** குறிப்பு." },
        { k: "key", t: `முதலில் $a^2$ ஐ எழுதுக, பின்பு $${i + 2}b$` },
        { k: "eg", t: `$${i + 2} × ${i + 2} = ${i + 2}^2$` },
      ],
      types: types.map((t, j) => {
        const x = sum();
        const y = sum();
        const z = sum();
        return {
          ta: `${TA[j]} வகை`,
          en: `A made-up ${EN[j]} type`,
          ex: [{ q: `$${x.a} + ${x.b}$ ஐக் காண்க.`, s: [{ m: `$= ${x.s}$`, w: "கூட்டுக" }], a: `$${x.s}$` }],
          no: `$${x.a} × ${x.b}$ அல்ல.`,
          t: [
            { q: `$${y.a} + ${y.b} = [ ]$`, a: `$[${y.s}]$` },
            { q: `$${z.a} + ${z.b}$ எவ்வளவு?`, a: `$${z.s}$`, s: [{ m: `$${z.a} + ${z.b}$` }] },
          ],
          ...t,
        };
      }),
    })),
  };
}
/** A question of our own for Stage 3 (made up). */
export const own = (k: number, g?: string): StageItem => ({ ask: `$${k}^2 + 1$ ஐக் காண்க.`, a: `$${k * k + 1}$`, ...(g ? { g } : {}) });
