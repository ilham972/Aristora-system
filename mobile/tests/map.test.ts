// Learn's map draws what the family app draws (src/family/map.tsx), from the server's answer only.

import { coachWords, focusOf, roadOf, roadPath, stateOf, tapOf, worldGroups } from "../src/learn/map";
import { nextPlay, type FamilyMe, type World } from "../src/lib/today";

const lv = (n: number, s: World["levels"][number]["s"]) => ({ n, max: 20, s });
const w = (no: number, over: Partial<World> = {}): World =>
  ({ unitId: `u${no}`, no, ta: `அலகு ${no}`, en: `Unit ${no}`, term: 1, book: true, open: true, phone: true, now: false, q: true, allDone: false, levels: [], ...over }) as World;
const me = (worlds: World[], over: Partial<FamilyMe> = {}) => ({ worlds, ol: false, grade: 8, streak: { days: 3, today: true }, xp: 40, ...over }) as FamilyMe;

test("Worlds: terms in order, an extra book last of them, the Prediction Paper first, the other syllabus at the end", () => {
  const m = me([w(5, { term: 2 }), w(1), w(9, { term: 0 }), w(20, { other: true }), w(30, { pp: true })]);
  const g = worldGroups(m);
  expect(g.map((x) => [x.key, x.no, x.en])).toEqual([
    ["pp", 1, "Prediction"],
    ["t1", 2, "Term 1"],
    ["t2", 3, "Term 2"],
    ["t0", 4, "Extra"],
    ["other", 5, "O/L"],
  ]);
  expect(g[1].name).toBe("முதலாம் தவணை");
});

test("the O/L map's Worlds are its paper parts", () => {
  const g = worldGroups(me([w(1, { term: 3 })], { ol: true, grade: 11 }));
  expect([g[0].name, g[0].en]).toEqual(["பகுதி 2A", "Part 2A"]);
});

test("each Stage's state and what a tap does", () => {
  const done = w(1, { allDone: true, levels: [lv(1, "done")] });
  const now = w(2, { now: true, levels: [lv(1, "done"), lv(2, "play")] });
  const shut = w(3, { open: false });
  const soon = w(4, { book: false, open: false });
  const paid = w(5, { open: false, pay: true });
  const m = me([done, now, shut, soon, paid]);
  const focus = focusOf(m, nextPlay(m));
  expect(focus?.unitId).toBe("u2");
  expect([done, now, shut, soon].map((x) => stateOf(x, focus))).toEqual(["done", "now", "lock", "soon"]);
  expect(tapOf(m, shut, "lock").k).toBe("lock");
  expect(tapOf(m, soon, "soon").k).toBe("soon");
  expect(tapOf(m, paid, "lock").k).toBe("pay");
  expect(tapOf(m, done, "done").k).toBe("open");
  // Shut by the gate of the Stage before it: the family app's Stage screen says why and how to open it.
  const gated = me([w(1, { allDone: true, gate: { pct: 60 } as World["gate"] }), w(2, { open: false })]);
  expect(tapOf(gated, gated.worlds[1], "lock").k).toBe("open");
});

test("the road: purple up to his Stage, or past every finished one; a won World's road goes to the trophy", () => {
  const g = worldGroups(me([w(1, { allDone: true }), w(2, { now: true, levels: [lv(1, "play")] }), w(3, { open: false })]))[0];
  const r = roadOf(g, g.stages[1]);
  expect(r.reached).toBe(1);
  expect(r.stops).toHaveLength(4);
  const won = worldGroups(me([w(1, { allDone: true }), w(2, { allDone: true })]))[0];
  expect(roadOf(won, null)).toMatchObject({ won: true, reached: 2 });
  expect(roadPath(r.stops, 300)).toMatch(/^M[\d.]+ 56 C/);
});

test("the owl's line: today's flame first, then the Levels left", () => {
  const m = me([w(2, { now: true, levels: [lv(1, "done"), lv(2, "play")] })], { streak: { days: 4, today: false } });
  const n = nextPlay(m);
  expect(coachWords(m, focusOf(m, n), n?.n ?? null, Date.now()).text).toContain("5 நாள்");
  const lit = me(m.worlds, { streak: { days: 4, today: true } });
  expect(coachWords(lit, focusOf(lit, n), n?.n ?? null, Date.now()).text).toContain("இன்னும் 1 Level");
});
