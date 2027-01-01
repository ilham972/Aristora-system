// A made-up unit as an upload leaves it (a workbook by levels, 13 questions) and Teach's list for it, for the tests of the cut
// (convex/lib/planBook.ts, convex/planCut.ts). Made-up skills, questions and answers only (the repo is public).
import type { MasterData } from "../convex/lib/book";
import type { KeyAnswer } from "../convex/lib/key";
import type { BookNow } from "../convex/lib/planBook";
import { skillId } from "../convex/lib/skills";
import type { OwnItem, TeachPlan } from "../convex/lib/teachStages";
import { madeUpPlan, own } from "./stagesPlan";

export const UNIT = { key: "G7-U03", grade: 7 };
export const S = (n: number) => skillId(UNIT.key, n);
export const box = (v: string) => ({ k: "box" as const, b: [{ v: [v] }] });
export const part = (p: string, v: string, m: number) => ({ p, a: `**${v}**`, m, t: box(v) });

// By levels, as an upload leaves it: Part I 1–8 (2 marks each), Part II 9–13.
export const DATA: MasterData = {
  kind: "master",
  parts: [
    { id: "I", from: 1, to: 8, kind: "short", each: 2 },
    { id: "II", from: 9, to: 13, kind: "cards" },
  ],
  levels: [
    { n: 1, from: 1, to: 8, max: 16 },
    { n: 2, from: 9, to: 13, max: 22 },
  ],
  marks: { "9": 4, "10": 4, "11": 6, "12": 3, "13": 5 },
  free: [3],
};
export const KEY: KeyAnswer[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((q) => ({ q, a: `**${q * 11}**`, t: box(String(q * 11)) })),
  { q: 9, parts: [part("i", "91", 2), part("ii", "92", 2)] },
  { q: 10, parts: [part("i", "101", 1), part("ii", "102", 3)] },
  { q: 11, parts: [part("a", "111", 2), part("b", "112", 2), part("c", "113", 2)] },
  { q: 12, parts: [part("i", "121", 1), part("ii", "122", 2)] },
  { q: 13, parts: [part("i", "130", 5)] },
];
export const html = (q: number) => `<div class="si" data-q="${q}"><span class="qn">${q}</span><div class="sit">A made-up question ${q}</div></div>`;
export const BOOK: BookNow = { data: DATA, answers: KEY, items: Array.from({ length: 13 }, (_, i) => ({ q: i + 1, html: html(i + 1) })) };

/**
 * Three skills. Q9's two parts ask two Types of skill 2; Q10, Q11 and Q12 belong to two or three skills; three questions of
 * ours, one of them with marks of its own.
 */
export const PLAN = (): TeachPlan =>
  madeUpPlan([
    [
      { d: [{ q: 1 }, own(31), { q: 2 }], e: [{ q: 3 }] },
      { d: [{ q: 10, p: ["i"] }, { ...own(32, "பயிற்சி 1"), m: 3 } as OwnItem, { q: 11, p: ["a"] }] },
    ],
    [
      { d: [{ q: 5 }, { q: 9, p: ["i"] }], e: [{ q: 4 }] },
      { d: [{ q: 6 }, { q: 9, p: ["ii"], lead: true }, { q: 10, p: ["ii"] }, { q: 11, p: ["b"] }], e: [{ q: 12, p: ["i"] }] },
    ],
    [{ d: [{ q: 13 }, own(33), { q: 7 }, { q: 11, p: ["c"] }], e: [{ q: 8 }, { q: 12, p: ["ii"] }] }],
  ]);
