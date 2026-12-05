// A Level, native (5 Dec 2026, part 1): which Levels the app plays itself, the 3D bar (no steps: unequal moves, full at
// the end), the XP made so far, the keys and his answer for the eye (the family app's own, letter for letter), and the
// question's page made from today's sources. Made-up Levels only.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BAR_START, bankOf, barOf, boxesOf, fits, keysOf, marksOf, mathRuns, nativeReady, nextOpen, pretty, typeKey, verdictOf, type FamilyLevel, type FamilyLock } from "../src/level/logic";
import { PAPER_HASH } from "../src/level/paperJs";
import { sourcesHash } from "../scripts/paperJs";

type Q = FamilyLevel["qs"][number];
const num = { k: "num" as const };
const q = (n: number, max: number, over: Partial<Q> = {}): Q => ({ q: n, max, part: "", parts: [{ p: "", m: max, boxes: [num] }], ...over });
const level = (qs: Q[], over: Partial<FamilyLevel> = {}): FamilyLevel => ({ unitId: "u1" as FamilyLevel["unitId"], no: 1, ta: "அலகு", n: 2, max: qs.reduce((s, x) => s + x.max, 0), qs, each: true, ...over });
const lock = (n: number, got: number, max: number, a: string[] = ["1"]): FamilyLock => ({ q: n, a, ok: [[got >= max]], got, phoneGot: got, max });

test("the app plays a Level itself only when every answer is a box for the pad and it checks each question", () => {
  expect(nativeReady(level([q(1, 2), q(2, 3, { parts: [{ p: "i", m: 1, boxes: [num] }, { p: "ii", m: 2, boxes: [{ k: "expr", v: "n" }, num] }] })]))).toBe(true);
  // Checked once at the end, the exam clock, pay, a tute's ladder: the page.
  expect(nativeReady(level([q(1, 2)], { each: undefined }))).toBe(false);
  expect(nativeReady(level([q(1, 2)], { tm: 600 }))).toBe(false);
  expect(nativeReady(level([q(1, 2)], { pay: true }))).toBe(false);
  expect(nativeReady(level([q(1, 2)], { n: -1 }))).toBe(false);
  // A teacher's part (a photo), a tap answer, a fraction drawn as cells, words, a teacher or gift question: the page.
  expect(nativeReady(level([q(1, 2, { parts: [{ p: "", m: 2, boxes: null }] })]))).toBe(false);
  expect(nativeReady(level([q(1, 2, { parts: [{ p: "", m: 2, boxes: [{ k: "pick" }], ui: { k: "choose", n: 4 } }] })]))).toBe(false);
  expect(nativeReady(level([q(1, 2, { parts: [{ p: "", m: 2, boxes: [{ k: "num", f: "f" }] }] })]))).toBe(false);
  expect(nativeReady(level([q(1, 2, { parts: [{ p: "", m: 2, boxes: [{ k: "text" }] }] })]))).toBe(false);
  expect(nativeReady(level([q(1, 2, { t: true })]))).toBe(false);
  expect(nativeReady(level([q(1, 2, { free: true })]))).toBe(false);
  // A question checked one sub-question at a time on the page: the page finishes it.
  expect(nativeReady(level([q(1, 2)], { locks: [{ ...lock(1, 1, 2), ps: [0] }] }))).toBe(false);
  // A question that came back is one more question.
  expect(nativeReady(level([q(1, 2), q(7, 2, { re: 1, rb: 2 })]))).toBe(true);
});

test("his answers go inside the printed question only when it has a blank for each box", () => {
  const two = q(1, 2, { parts: [{ p: "", m: 2, boxes: [num, num] }] });
  expect(fits(two, '<p>1, 4, <span data-fill></span>, <span data-fill="1"></span></p>')).toBe(true);
  expect(fits(two, '<p><span data-fill></span></p>')).toBe(false);
  expect(fits(two, undefined)).toBe(false);
  expect(boxesOf(two)).toHaveLength(2);
});

test("the 3D bar: begun is a little filled, every Check moves it a different amount, full exactly at the end", () => {
  const f = level([q(1, 2), q(2, 2), q(3, 4), q(4, 2)]);
  const steps: number[] = [];
  let prev = barOf(f, {});
  expect(prev).toBe(BAR_START);
  const locks: Record<number, FamilyLock> = {};
  for (const x of f.qs) {
    locks[x.q] = lock(x.q, x.max, x.max);
    const now = barOf(f, locks);
    expect(now).toBeGreaterThan(prev);
    steps.push(now - prev);
    prev = now;
  }
  expect(prev).toBe(1);
  // No two moves alike (nothing to count): the two first 2-mark questions differ, the 4-mark one is the biggest.
  expect(steps[0]).not.toBeCloseTo(steps[1], 3);
  expect(Math.max(...steps)).toBe(steps[2]);
});

test("the XP made in a Level so far; a question that came back pays only when all of it is right", () => {
  const f = level([q(1, 2), q(2, 3), q(9, 2, { re: 1, rb: 2 })]);
  expect(bankOf(f, { 1: lock(1, 2, 2), 2: lock(2, 1, 3) })).toBe(3);
  expect(bankOf(f, { 9: lock(9, 1, 2) })).toBe(0);
  expect(bankOf(f, { 9: lock(9, 2, 2) })).toBe(2);
  expect(verdictOf(lock(1, 2, 2))).toBe("ok");
  expect(verdictOf(lock(1, 1, 2))).toBe("pt");
  expect(verdictOf(lock(1, 0, 2))).toBe("no");
  expect(marksOf({ ...lock(1, 1, 2), ok: [[true, false], null] })).toEqual([true, false, null]);
});

test("the next question to do: the first not checked from here, then from the start", () => {
  const f = level([q(1, 2), q(2, 2), q(3, 2)]);
  expect(nextOpen(f, {})).toBe(0);
  expect(nextOpen(f, { 1: lock(1, 2, 2) })).toBe(1);
  expect(nextOpen(f, { 2: lock(2, 2, 2) }, 1)).toBe(2);
  expect(nextOpen(f, { 3: lock(3, 2, 2) }, 2)).toBe(0);
  expect(nextOpen(f, { 1: lock(1, 2, 2), 2: lock(2, 2, 2), 3: lock(3, 2, 2) })).toBe(-1);
});

test("the keys and his answer for the eye are the family app's own, letter for letter", () => {
  const play = readFileSync(join(__dirname, "../../src/family/play.tsx"), "utf8");
  const ui = readFileSync(join(__dirname, "../../src/family/ui.tsx"), "utf8");
  const mine = readFileSync(join(__dirname, "../src/level/logic.ts"), "utf8");
  const between = (src: string, from: string, to: string) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)) + to.length);
  expect(play).toContain(between(mine, "const NUM_KEYS = ", "];"));
  expect(play).toContain(between(mine, "const exprKeys = ", "\n};"));
  expect(play).toContain(between(mine, "const KEY_LABEL: Record<string, string> = ", "};"));
  expect(ui).toContain(between(mine, "const SUP: Record<string, string> = ", "};"));
  expect(ui).toContain(between(mine, "  s\n    .replace(/\\^(\\d+)/g", '.replace(/-/g, "−");'));
  expect(ui).toContain(between(mine, "  const parts = s.split(", "  return out;\n}"));
  expect(keysOf({ k: "expr", v: "n" })).toContain("n");
  expect(keysOf(num)).toContain("-");
  expect(typeKey("4n^2", "⌫")).toBe("4n");
  expect(typeKey("4n", "-")).toBe("4n-");
  expect(pretty("4n-1")).toBe("4n − 1".replace(/ /g, ""));
  expect(mathRuns("4n − 1")).toEqual([["4", false], ["n", true], [" − 1", false]]);
});

test("the question's page was made from the sources as they are now (else: npx tsx scripts/paperJs.ts)", () => {
  expect(PAPER_HASH).toBe(sourcesHash());
});
