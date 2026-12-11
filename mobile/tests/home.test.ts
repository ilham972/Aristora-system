// Learn as Home (5 Dec 2026): what the World chips say, where Learn opens, each Stage's label and its card, from the
// server's answer only (made-up Stages; the rules are the family app's).

import { cardLesson, cardOf, chipOf, learnView, openIn, startOf, tagOf, worldDone } from "../src/home/home";
import { worldGroups } from "../src/home/map";
import { drawerW, markOf, worldCard } from "../src/home/worlds";
import type { FamilyMe, World } from "../src/lib/today";

type Lv = World["levels"][number];
const lv = (n: number, s: Lv["s"], over: Partial<Lv> = {}): Lv => ({ n, max: 20, s, ...over }) as Lv;
const w = (no: number, over: Partial<World> = {}): World =>
  ({ unitId: `u${no}`, no, ta: `அலகு ${no}`, en: `Unit ${no}`, term: 1, book: true, open: true, phone: true, now: false, q: true, allDone: false, levels: [], ...over }) as World;
const me = (worlds: World[], over: Partial<FamilyMe> = {}) => ({ worlds, ol: false, grade: 8, streak: { days: 3, today: true }, xp: 40, ...over }) as FamilyMe;

const done = w(1, { allDone: true, levels: [lv(1, "done", { got: 18 }), lv(2, "done", { got: 20 })] });
const now = w(2, { now: true, levels: [lv(1, "done", { got: 17 }), lv(2, "play"), lv(3, "later")] });
const shut = w(3, { open: false, levels: [lv(1, "later")] });
const t2 = w(4, { term: 2, book: false, open: false });
const t2b = w(5, { term: 2, open: false, levels: [lv(1, "later")] });

test("the chips: World n on a grade's map, the paper parts on the O/L map, ✓ when every Stage is done", () => {
  const m = me([done, now, shut, t2, t2b]);
  const g = worldGroups(m);
  expect(g.map((x) => chipOf(m, x))).toEqual(["World 1", "World 2"]);
  const ol = me([w(1, { term: 1 }), w(2, { term: 3 })], { ol: true, grade: 11 });
  expect(worldGroups(ol).map((x) => chipOf(ol, x))).toEqual(["1A", "2A"]);
  expect(worldDone({ ...g[0], stages: [done] })).toBe(true);
  expect(worldDone(g[0])).toBe(false);
  // A World of "soon" Stages only is never "done".
  expect(worldDone(g[1])).toBe(false);
});

test("Learn opens on the Stage he last played, else his Stage now, else the first", () => {
  const m = me([done, now, shut, t2, t2b]);
  const g = worldGroups(m);
  expect(startOf(m, g, null)).toEqual({ g: 0, i: 1 });
  expect(startOf(m, g, "u3")).toEqual({ g: 0, i: 2 });
  expect(startOf(m, g, "u5")).toEqual({ g: 1, i: 1 });
  // A finished Stage, or one gone from his map: his Stage now.
  expect(startOf(m, g, "u1")).toEqual({ g: 0, i: 1 });
  expect(startOf(m, g, "gone")).toEqual({ g: 0, i: 1 });
  const nothing = me([w(1, { book: false, open: false })]);
  expect(startOf(nothing, worldGroups(nothing), null)).toEqual({ g: 0, i: 0 });
});

test("a World's chip opens on his Stage there, else its first open unfinished one, else its first", () => {
  const m = me([done, now, shut, t2, t2b]);
  const g = worldGroups(m);
  expect(openIn(m, g[0])).toBe(1);
  expect(openIn(m, g[1])).toBe(0);
});

test("the label over each Stage's name", () => {
  const m = me([done, now, shut, t2, w(6, { levels: [lv(1, "done"), lv(2, "later")] }), w(7, { pay: true, open: false })]);
  const focus = m.worlds[1];
  expect(m.worlds.map((x) => tagOf(m, x, focus).text)).toEqual(["STAGE 1 · DONE ✓", "STAGE 2 · NOW", "STAGE 3 · 🔒", "STAGE 4 · SOON", "STAGE 6 · 1/2", "STAGE 7 · 🔒"]);
  expect(tagOf(m, now, focus).tone).toBe("gold");
});

test("the card: his Level now and the next, START straight into it", () => {
  const c = cardOf(me([now]), now);
  expect(c.kind).toBe("play");
  expect(c.rows.map((r) => [r.name, r.look])).toEqual([
    ["Level 2", "now"],
    ["Level 3", "next"],
  ]);
  expect(c.act).toEqual({ k: "start", n: 2, label: "2" });
  // His last Level: the trophy after it.
  const last = w(8, { levels: [lv(1, "done"), lv(2, "play")] });
  expect(cardOf(me([last]), last).rows[1].look).toBe("end");
  // A book's own Level names ("3·2").
  const named = w(9, { levels: [lv(1, "play", { nm: "1·1" })] });
  expect(cardOf(me([named]), named).act).toEqual({ k: "start", n: 1, label: "1·1" });
});

test("the card of a done Stage: its certificate, or the gate's Redo below the pass mark", () => {
  const c = cardOf(me([done]), done);
  expect([c.kind, c.act, c.rows[0].look]).toEqual(["done", { k: "cert" }, "end"]);
  expect(c.rows[0].sub).toContain("38/40 XP");
  const gated = w(10, { allDone: true, levels: [lv(1, "done", { got: 5 })], gate: { pct: 25, redo: 2, cls: 1 } as World["gate"] });
  const g = cardOf(me([gated]), gated);
  expect(g.act).toEqual({ k: "redo", redo: 2 });
  expect(g.note).toContain("25%");
});

test("the card of a shut Stage points at the one to finish first", () => {
  const c = cardOf(me([done, now, shut]), shut);
  expect(c.kind).toBe("lock");
  expect(c.act).toEqual({ k: "stage", unitId: "u2", no: 2 });
  // Shut by the gate of the Stage before: that Stage, and his percentage.
  const gated = w(11, { allDone: true, levels: [lv(1, "done", { got: 5 })], gate: { pct: 25, redo: 2, cls: 0 } as World["gate"] });
  const after = w(12, { open: false });
  const g = cardOf(me([gated, after]), after);
  expect(g.act).toEqual({ k: "stage", unitId: "u11", no: 11 });
  expect(g.note).toContain("25%");
});

test("the card of a Stage still to come, to pay for, on paper only, or waiting on his teacher", () => {
  expect(cardOf(me([t2]), t2)).toMatchObject({ kind: "soon", act: null, map: false });
  const paid = w(13, { pay: true, open: false });
  expect(cardOf(me([paid]), paid)).toMatchObject({ kind: "pay", act: { k: "pay" } });
  const paper = w(14, { phone: false, levels: [lv(1, "play")] });
  expect(cardOf(me([paper]), paper)).toMatchObject({ kind: "paper", act: { k: "map" } });
  const waiting = w(15, { levels: [lv(1, "done"), lv(2, "class", { hm: true } as Partial<Lv>), lv(3, "later")] });
  const c = cardOf(me([waiting]), waiting);
  expect(c.kind).toBe("wait");
  expect(c.rows.map((r) => r.look)).toEqual(["wait", "next"]);
  expect(c.act).toEqual({ k: "book", n: 2, label: "2" });
});

test("a Level that owes photos, or has a teacher's answer, flags the card", () => {
  const owing = w(16, { now: true, levels: [lv(1, "done", { ph: 2 } as Partial<Lv>), lv(2, "play")] });
  expect(cardOf(me([owing]), owing).flag?.n).toBe(1);
});

test("the owl's line on the card only while today's flame isn't lit", () => {
  expect(learnView(me([now]), Date.now()).flame).toBeNull();
  const v = learnView(me([now], { streak: { days: 4, today: false } }), Date.now());
  expect(v.flame).toContain("5");
  expect(v.focus?.unitId).toBe("u2");
});

test("the card's lesson: the one right before his Level now, not done; none on a card without START", () => {
  const ls = (over: object[] = []) => ({ at: [{ id: "l1", n: 1, t: "முதல்", steps: 5, done: true }, { id: "l2", n: 2, t: "இரண்டாம்", steps: 6, done: false }, ...over], hide: [] }) as never;
  expect(cardLesson(now, ls())).toMatchObject({ id: "l2", n: 2 });
  // Finished it: no row (START alone).
  expect(cardLesson(now, { at: [{ id: "l2", n: 2, t: "x", steps: 6, done: true }], hide: [] } as never)).toBeNull();
  // A lesson for a later Level only: no row.
  expect(cardLesson(now, { at: [{ id: "l3", n: 3, t: "x", steps: 6, done: false }], hide: [] } as never)).toBeNull();
  // No stops read yet, a done Stage, a shut one, one not on the phone, one to pay for: no row.
  expect(cardLesson(now, null)).toBeNull();
  expect(cardLesson(done, ls())).toBeNull();
  expect(cardLesson({ ...now, open: false }, ls())).toBeNull();
  expect(cardLesson({ ...now, phone: false }, ls())).toBeNull();
  expect(cardLesson({ ...now, pay: true } as World, ls())).toBeNull();
  // A tester's lesson students don't get yet shows the same way (the card marks it TEST).
  expect(cardLesson(now, { at: [{ id: "l5", n: 2, t: "x", steps: 6, done: false, pre: "hidden" }], hide: [] } as never)).toMatchObject({ pre: "hidden" });
});

test("the Worlds panel (12 Dec 2026): most of the screen, each World said once, its Stages done", () => {
  // His Redmi (393 dp): 330 dp of panel, a 63 dp strip of the home page; never wider than 340.
  expect(drawerW(393)).toBe(330);
  expect(drawerW(320)).toBe(269);
  expect(drawerW(800)).toBe(340);
  const m = me([done, now, shut, t2, t2b]);
  const g = worldGroups(m);
  expect(worldCard(m, g[0])).toEqual({ key: "t1", title: "World 1", mark: "1", what: "Term 1 · முதலாம் தவணை", done: 1, total: 3, finished: false, soon: false });
  // Only Stages in the app count ("soon" ones can't be done): World 2 has one.
  expect(worldCard(m, g[1])).toMatchObject({ key: "t2", title: "World 2", mark: "2", what: "Term 2 · இரண்டாம் தவணை", done: 0, total: 1, soon: false });
  expect(worldCard(m, { ...g[0], stages: [done] })).toMatchObject({ done: 1, total: 1, finished: true });
  expect(worldCard(m, { ...g[1], stages: [t2] })).toMatchObject({ total: 0, soon: true, finished: false });
  // A World whose English name is its title (Prediction) says it once.
  const pp = me([w(9, { pp: true } as Partial<World>)]);
  expect(worldCard(pp, worldGroups(pp)[0])).toMatchObject({ title: "Prediction", mark: "P", what: "O/L Prediction Paper 2026" });
  // The marks: a number, a paper part, a grade, else the first letter.
  expect(["World 12", "1A", "O/L", "Grade 11", "Numbers", "More"].map(markOf)).toEqual(["12", "1A", "O/L", "11", "N", "M"]);
});
