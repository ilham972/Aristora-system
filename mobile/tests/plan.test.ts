import { demoPlan, gapOf, planOf, stateOf, type Checked } from "../src/reward/plan";

const r = (q: number, got: number | null, max = 2, extra: Partial<Checked["results"][number]> = {}) => ({
  q,
  max,
  ok: [got === null ? null : Array.from({ length: max }, (_, i) => i < got)],
  got,
  phoneGot: got ?? 0,
  ...extra,
});
const checked = (over: Partial<Checked>): Checked => ({
  results: [r(1, 2), r(2, 0), r(3, 1)],
  got: 3,
  phoneMax: 6,
  max: 6,
  teacher: [],
  xp: 45,
  streak: { days: 7, today: true },
  trophies: [],
  retry: [],
  bonus: 0,
  ...over,
});

test("each question's chip: right, wrong, part, the teacher's, free", () => {
  expect(stateOf(r(1, 2))).toBe(1);
  expect(stateOf(r(1, 0))).toBe(2);
  expect(stateOf(r(1, 1))).toBe(3);
  expect(stateOf(r(1, null))).toBe(4);
  expect(stateOf({ q: 1, max: 4, ok: [[false, false], null], got: null, phoneGot: 0 })).toBe(2);
  expect(stateOf({ q: 1, max: 4, ok: [[true, false], null], got: null, phoneGot: 1 })).toBe(4);
  expect(stateOf(r(1, 0, 2, { free: true }))).toBe(5);
});

test("the server's numbers, never invented: marks, XP from before to after, the flame lit by this Level", () => {
  const p = planOf(checked({}), { xp: 39, flame: 6, today: false }, "Stage 4 · Level 3");
  expect(p.qs.map((q) => q.state)).toEqual([1, 2, 3]);
  expect([p.got, p.max]).toEqual([3, 6]);
  expect([p.xpFrom, p.xpTo]).toEqual([39, 45]);
  expect([p.flameFrom, p.flameTo, p.lit]).toEqual([6, 7, true]);
  expect(p.perfect).toBe(false);
  // Already lit today: no new flame.
  expect(planOf(checked({}), { xp: 39, flame: 7, today: true }, "x").lit).toBe(false);
  // A new week began while he played: from 0.
  expect(planOf(checked({ xp: 6 }), { xp: 120, flame: 7, today: true }, "x").xpFrom).toBe(0);
});

test("perfect only when every marked question is right and the phone's marks are full", () => {
  expect(planOf(checked({ results: [r(1, 2), r(2, 2)], got: 4, phoneMax: 4 }), { xp: 0, flame: 0, today: false }, "x").perfect).toBe(true);
  expect(planOf(checked({ results: [r(1, 2), r(2, null)], got: 2, phoneMax: 2, teacher: [2] }), { xp: 0, flame: 0, today: false }, "x").perfect).toBe(true);
  expect(planOf(checked({ results: [r(1, null)], got: 0, phoneMax: 0, teacher: [1] }), { xp: 0, flame: 0, today: false }, "x").perfect).toBe(false);
});

test("the demo and the reveal's pace", () => {
  expect(demoPlan(true, { xp: 10, days: 3, today: false })).toMatchObject({ got: 20, xpTo: 30, flameTo: 4, lit: true, perfect: true, demo: true });
  expect(demoPlan(false, { xp: 10, days: 3, today: true })).toMatchObject({ got: 18, flameTo: 3, lit: false });
  expect(gapOf(10)).toBe(400);
  expect(gapOf(3)).toBe(430);
  expect(gapOf(40)).toBe(180);
});
