// The sheets of the class of two halls (31 Dec 2026, the founder: "SOP is right, but now we have to build a system in the
// app"; 1 Jan 2027: no skill check, no unit test, a last sheet Mixed): their rules (convex/lib/sheets.ts), the Print page's
// server (convex/sheets.ts) and what a ticked student is on the old pages. Which unit is ready for the halls:
// tests/sheetUnits.test.ts; the sheets' own files and the ticket: tests/sheetMade.test.ts. Made-up units only (the repo is public).
import { convexTest, type TestConvex } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { KNOWN_WORKBOOKS } from "../convex/lib/book";
import { slDay } from "../convex/lib/day";
import { costOfList, KIND_PAGES, needsOf, paceOf, placeOn, printList, rackOf, refOk, roadEnds, roadOf, sheetKey, sheetName, sheetPill, sheetsBetween, stepNow, unitName, versionOf, type SheetKid, type SheetUnit } from "../convex/lib/sheets";
import schema from "../convex/schema";
import { listOf } from "../src/printData";
import { inTurnStores } from "./actionStore";
import { HALL_DATA, HALL_SKILLS, HALL_TAGS } from "./hallBook";
import { putHallUnit } from "./hallUnit";
import { addPerson, asOwner, asPhone } from "./helpers";
import { pdfServer } from "./pdfServer";

const U5 = { grade: 7, code: "U05" };

describe("a unit's sheets: their names, their order", () => {
  test("the name printed on a sheet, and what stands on a pill: no version anywhere", () => {
    expect(sheetName(U5, { k: "T", s: 3 })).toBe("7·05·3 T");
    expect(sheetName(U5, { k: "P", s: 10 })).toBe("7·05·10 P");
    expect(sheetName(U5, { k: "M", s: 0 })).toBe("7·05 Mixed");
    expect(sheetName({ grade: 12, code: "U03" }, { k: "T", s: 2 })).toBe("OL·03·2 T");
    expect(unitName(U5)).toBe("7·05");
    expect([{ k: "T", s: 3 }, { k: "P", s: 3 }, { k: "M", s: 0 }].map(sheetPill)).toEqual(["T3", "P3", "Mixed"]);
  });

  test("his road: T and P in turn, then Mixed when the unit's question book has one; T at the desk, P and M in Hall 2", () => {
    const names = (n: number, mix: boolean) => roadOf(n, mix).map(sheetPill);
    expect(names(2, true)).toEqual(["T1", "P1", "T2", "P2", "Mixed"]);
    expect(names(2, false)).toEqual(["T1", "P1", "T2", "P2"]);
    expect((["T", "P", "M"] as const).map(rackOf)).toEqual(["desk", "hall2", "hall2"]);
    expect([refOk({ k: "T", s: 2 }, { n: 2, mix: true }), refOk({ k: "P", s: 3 }, { n: 2, mix: true }), refOk({ k: "M", s: 0 }, { n: 2, mix: true }), refOk({ k: "M", s: 0 }, { n: 2, mix: false }), refOk({ k: "C", s: 0 }, { n: 2, mix: true })]).toEqual([true, false, true, false, false]);
    // His place on it. The book cut again with fewer skills, or without Mixed: past its last sheet.
    const at = (n: number, mix: boolean, k: "T" | "P" | "M" | "N", s = 0) => placeOn({ n, mix }, { k, s });
    expect([at(2, true, "T", 1), at(2, true, "P", 2), at(2, true, "M"), at(2, true, "N")]).toEqual([0, 3, 4, 5]);
    expect([at(2, true, "T", 3), at(2, false, "T", 3), at(2, false, "M"), at(2, false, "N")]).toEqual([4, 4, 4, 4]);
    expect(at(2, true, "T", 0)).toBe(-1);
  });

  test("which copies on paper are a sheet still: the book cut again = other practice sheets; a theory sheet goes with its skill", () => {
    const u = { v: 1, skills: ["கூட்டல்", "கழித்தல்"], types: [2, 3] };
    const v = (over: Partial<typeof u> = {}) => [versionOf({ ...u, ...over }, { k: "T", s: 1 }), versionOf({ ...u, ...over }, { k: "P", s: 1 }), versionOf({ ...u, ...over }, { k: "M", s: 0 })];
    const [t1, p1, m] = v();
    expect([p1, m]).toEqual([1, 1]);
    expect(v({ v: 2 })).toEqual([t1, 2, 2]); // cut again: the theory sheets in the rack stay good
    expect(v({ skills: ["கூட்டல் (புதிது)", "கழித்தல்"] })[0]).not.toBe(t1);
    expect(v({ types: [3, 3] })[0]).not.toBe(t1);
    expect(v({ skills: ["கழித்தல்", "கூட்டல்"], types: [3, 2] })[0]).not.toBe(t1); // the skills changed places
    expect(versionOf(u, { k: "T", s: 2 })).not.toBe(t1);
  });

  test("a step kept before: the skill check reads as the first theory sheet, the unit test as Mixed", () => {
    expect([stepNow({ k: "C", s: 0 }), stepNow({ k: "U", s: 0 }), stepNow({ k: "P", s: 4 }), stepNow({ k: "N", s: 0 })]).toEqual([{ k: "T", s: 1 }, { k: "M", s: 0 }, { k: "P", s: 4 }, { k: "N", s: 0 }]);
  });
});

describe("what to print", () => {
  const unit = (i: number, n = 10, over: Partial<SheetUnit> = {}): SheetUnit => ({ u: `u${i}`, grade: 7, code: `U${String(i + 1).padStart(2, "0")}`, n, mix: true, v: 1, order: i, ...over });
  const kid = (over: Partial<SheetKid> = {}): SheetKid => ({ id: "k", name: "Kumar", grade: 7, at: null, had: [], pace: 6, ...over });
  const short = (x: { u: SheetUnit; k: string; s: number }[]) => x.map((r) => `${r.u.code}:${sheetPill(r)}`);
  const none = () => 0;

  test("his usual number: the average of his last 3 classes, rounded up; 6 when new; a missed tap spreads", () => {
    expect(paceOf([])).toBe(6);
    expect(paceOf([{}])).toBe(6); // his first tap: nobody knows yet how fast he is
    expect(paceOf([{}, { n: 4, c: 1 }])).toBe(4);
    expect(paceOf([{}, { n: 9, c: 1 }, { n: 4, c: 1 }, { n: 4, c: 1 }, { n: 5, c: 1 }])).toBe(5); // 13 / 3
    expect(paceOf([{}, { n: 8, c: 2 }])).toBe(4); // one tap for two classes
    expect(paceOf([{}, { n: 0, c: 1 }])).toBe(1); // he came and finished nothing: never none
  });

  test("Kumar's next sheet is skill 4's, he does 3 skills a class: skills 4 to 7 (his SOP's own example)", () => {
    expect(short(needsOf(kid({ at: { u: "u4", k: "T", s: 4 }, pace: 6 }), [unit(4)]))).toEqual(["U05:T4", "U05:P4", "U05:T5", "U05:P5", "U05:T6", "U05:P6", "U05:T7", "U05:P7"]);
  });

  test("up to the Mixed sheet, then the next unit; Mixed comes along, not counted", () => {
    const units = [unit(4), unit(5, 10, { mix: false }), unit(6)];
    expect(short(needsOf(kid({ at: { u: "u4", k: "P", s: 9 }, pace: 4 }), units))).toEqual(["U05:P9", "U05:T10", "U05:P10", "U05:Mixed", "U06:T1", "U06:P1", "U06:T2"]);
    // A unit without a Mixed sheet: the next one's first theory sheet follows at once.
    expect(short(needsOf(kid({ at: { u: "u5", k: "P", s: 10 }, had: ["u4", "u5"], pace: 1 }), units))).toEqual(["U06:P10", "U07:T1", "U07:P1"]);
    // He has finished the unit: the next unit. A unit he has had is not his next again.
    expect(short(needsOf(kid({ at: { u: "u5", k: "N", s: 0 }, had: ["u4", "u5"], pace: 1 }), units))).toEqual(["U07:T1", "U07:P1", "U07:T2"]);
    // His last sheet is enough for the class after: no Mixed sheet is printed before he gets that far.
    expect(short(needsOf(kid({ at: { u: "u4", k: "T", s: 9 }, pace: 2 }), units))).toEqual(["U05:T9", "U05:P9", "U05:T10", "U05:P10"]);
    // New: the first theory sheet of the first unit that is ready.
    expect(short(needsOf(kid(), units)).slice(0, 3)).toEqual(["U05:T1", "U05:P1", "U05:T2"]);
  });

  test("the first print for 15 new students: 12 papers each, Rs 1,260", () => {
    const kids = Array.from({ length: 15 }, (_, i) => kid({ id: `k${i}`, name: `Student ${i}` }));
    const list = printList(kids, [unit(4)], none, none);
    expect(list.map((l) => `${sheetPill(l)}×${l.n}`)).toEqual(["T1×15", "T2×15", "T3×15", "T4×15", "P1×15", "P2×15", "P3×15", "P4×15"]);
    expect(costOfList(list.map((l) => ({ n: l.n, pages: KIND_PAGES[l.k] })), 7)).toEqual({ copies: 120, papers: 180, pages: 360, rs: 1260 });
    // Every copy begins on a paper of its own: three pages are two papers, four sides of the file.
    expect(costOfList([{ n: 10, pages: 3 }, { n: 2, pages: 6 }], 7)).toEqual({ copies: 12, papers: 26, pages: 52, rs: 182 });
  });

  test("the racks' order: the desk's theory sheets, then Hall 2's practice sheets with Mixed last", () => {
    const list = printList([kid({ at: { u: "u4", k: "T", s: 2 }, pace: 9 })], [unit(4, 3)], none, none);
    expect(list.map(sheetPill)).toEqual(["T2", "T3", "P2", "P3", "Mixed"]);
  });

  test("a unit that is not one list just now: its students stand on the list, nothing of it is printed, nobody new gets it", () => {
    const units = [unit(4, 10, { miss: "Skill 2 changed on Teach: its theory sheet is the old one" }), unit(5)];
    const list = printList([kid({ name: "A", at: { u: "u4", k: "P", s: 10 }, had: ["u4"], pace: 1 }), kid({ name: "B", pace: 1 })], units, (k) => (k === sheetKey("u4", { k: "P", s: 10 }) ? 1 : 0), none);
    expect(list.map((l) => [l.u.code, sheetPill(l), l.who.join("+"), l.have, l.n])).toEqual([
      ["U06", "T1", "A+B", 0, 2],
      ["U06", "T2", "B", 0, 1],
      ["U05", "P10", "A", 1, 0],
      ["U05", "Mixed", "A", 0, 0],
      ["U06", "P1", "A+B", 0, 2],
    ]);
  });

  test("less what the racks hold and what is at the shop; the desk's rack first, then Hall 2's", () => {
    const kids = [kid({ name: "A", at: { u: "u4", k: "T", s: 1 }, pace: 1 }), kid({ name: "B", at: { u: "u4", k: "P", s: 1 }, pace: 1 })];
    const have: Record<string, number> = { [sheetKey("u4", { k: "P", s: 1 })]: 1, [sheetKey("u4", { k: "T", s: 2 })]: 5 };
    const list = printList(kids, [unit(4)], (k) => have[k] ?? 0, (k) => (k === sheetKey("u4", { k: "P", s: 2 }) ? 1 : 0));
    expect(list.map((l) => [`${l.k}${l.s}`, l.who.join("+"), l.have, l.coming, l.n])).toEqual([
      ["T1", "A", 0, 0, 1],
      ["T2", "A+B", 5, 0, 0],
      ["P1", "A+B", 1, 0, 1],
      ["P2", "B", 0, 1, 0],
    ]);
  });

  test("two grades never mix; the O/L topics are for Grades 10 and 11", () => {
    const units = [unit(4), unit(0, 3, { u: "g8", grade: 8 }), unit(0, 3, { u: "ol", grade: 12 })];
    expect(short(needsOf(kid({ grade: 8, pace: 1 }), units))).toEqual(["U01:T1", "U01:P1", "U01:T2"]);
    expect(needsOf(kid({ grade: 9 }), units)).toEqual([]);
    expect(needsOf(kid({ grade: 11 }), units)[0].u.u).toBe("ol");
  });

  test("where the sheets end: said some classes before, the first student first", () => {
    const kids = [
      kid({ name: "Kumar", at: { u: "u4", k: "T", s: 9 }, pace: 4 }), // 4 sheets left: the next class ends them
      kid({ name: "Hana", at: { u: "u4", k: "N", s: 0 }, had: ["u4"], pace: 4 }), // none now
      kid({ name: "Ravi", at: { u: "u4", k: "T", s: 1 }, pace: 4 }), // 20 sheets: five classes
      kid({ name: "Mala", grade: 8 }), // a grade with no sheets at all
    ];
    const ends = roadEnds(kids, [unit(4)]);
    expect(ends.map((e) => [e.grade, e.after?.code ?? null, e.kids])).toEqual([
      [7, "U05", [{ name: "Hana", classes: 0 }, { name: "Kumar", classes: 1 }]],
      [8, null, [{ name: "Mala", classes: 0 }]],
    ]);
    // With the next unit in the app nobody stands without sheets.
    expect(roadEnds(kids.slice(0, 3), [unit(4), unit(5)])).toEqual([]);
  });

  test("the sheets between two taps: within a unit, over into the next, back = none", () => {
    const n = (u: string) => ({ n: 3, mix: u === "a" });
    const at = (u: string, k: "T" | "P" | "M" | "N", s = 0) => ({ u, k, s });
    const names = (x: { u: string; k: string; s: number }[]) => x.map((r) => `${r.u}:${sheetPill(r)}`);
    expect(names(sheetsBetween(at("a", "T", 1), at("a", "P", 2), n))).toEqual(["a:T1", "a:P1", "a:T2"]);
    expect(names(sheetsBetween(at("a", "P", 3), at("b", "T", 2), n))).toEqual(["a:P3", "a:Mixed", "b:T1", "b:P1"]);
    expect(names(sheetsBetween(at("a", "P", 3), at("a", "N"), n))).toEqual(["a:P3", "a:Mixed"]);
    expect(names(sheetsBetween(at("a", "P", 3), at("a", "M"), n))).toEqual(["a:P3"]);
    expect(names(sheetsBetween(at("b", "P", 3), at("b", "N"), n))).toEqual(["b:P3"]);
    expect(sheetsBetween(at("a", "T", 3), at("a", "T", 1), n)).toEqual([]);
  });

  /**
   * The computer run his SOP rests on (the private repo teach-stages, lib/hall/print.py, rule "names, a = 1"), its lines in
   * the same order: 15 students, 30 units of 10 skills, 24 classes. Before every class both lists are made from the same
   * students and the same rack: they must ask for the same copies of every T and P sheet.
   */
  test("15 made-up students over 24 classes: the same list as the run behind the SOP, every class", () => {
    const M1 = [10, 12, 14, 14, 12, 14, 14, 10, 12, 12];
    const M2 = [4, 8, 10, 12, 10, 10, 10, 5, 9, 9];
    const M3 = [8, 15, 20, 21, 20, 24, 26, 13, 24, 21];
    let seed = 4;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296), seed / 4294967296);
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    const N = 15;
    const S = 2 * 10 * 30;
    const units = Array.from({ length: 30 }, (_, i) => unit(i));
    let lists = 0;
    let asked = 0;
    for (let rep = 0; rep < 12; rep++) {
      const speed = Array.from({ length: N }, () => Math.exp(0.41 * gauss()));
      const pos = Array(N).fill(0) as number[];
      const rem = Array(N).fill(0) as number[];
      const stock = Array(S).fill(0) as number[];
      const hist: number[][] = Array.from({ length: N }, () => []);
      for (let k = 0; k < 24; k++) {
        // print.py: want[s] += 1 for s in range(pos[i], min(S, pos[i] + ceil(mean(hist[-3:])) or 6, + 2))
        const want = Array(S).fill(0) as number[];
        for (let i = 0; i < N; i++) {
          const last = hist[i].slice(-3);
          const kk = (last.length ? Math.ceil(last.reduce((a, x) => a + x, 0) / last.length) : 6) + 2;
          for (let s = pos[i]; s < Math.min(S, pos[i] + kk); s++) want[s]++;
        }
        const his = want.map((w, s) => Math.max(0, w - stock[s]));
        // The app's: the same students, each with his next sheet and his classes so far.
        const kids = pos.map((p, i): SheetKid => ({ id: `k${i}`, name: `k${i}`, grade: 7, at: { u: `u${Math.floor(p / 20)}`, k: p % 2 ? "P" : "T", s: Math.floor((p % 20) / 2) + 1 }, had: units.slice(0, Math.floor(p / 20)).map((x) => x.u), pace: paceOf(hist[i].map((n) => ({ n, c: 1 }))) }));
        const at = (l: { u: SheetUnit; k: string; s: number }) => l.u.order * 20 + (l.s - 1) * 2 + (l.k === "P" ? 1 : 0);
        const list = printList(kids, units, (key) => { const [u, kind, s] = key.split(":"); return kind === "T" || kind === "P" ? stock[Number(u.slice(1)) * 20 + (Number(s) - 1) * 2 + (kind === "P" ? 1 : 0)] : 0; }, none);
        const ours = Array(S).fill(0) as number[];
        for (const l of list) if (l.k === "T" || l.k === "P") ours[at(l)] += l.n;
        expect(ours).toEqual(his);
        lists++;
        asked += his.reduce((a, x) => a + x, 0);
        // The class: sheets taken from the rack until his time is over.
        his.forEach((n, s) => (stock[s] += n));
        for (let i = 0; i < N; i++) {
          if (rnd() > 0.88) continue;
          let t = 108 * (0.9 + 0.15 * rnd());
          let got = 0;
          while (t > 0) {
            if (rem[i] <= 0) {
              const s = pos[i];
              if (stock[s] <= 0) break;
              stock[s]--;
              const q = Math.floor(s / 2) % 10;
              rem[i] = (s % 2 === 0 ? M1[q] + M2[q] : M3[q] * 0.5) * speed[i] * Math.exp(-0.02 + 0.2 * gauss()) + 4;
              pos[i]++;
              got++;
            }
            const d = Math.min(t, rem[i]);
            rem[i] -= d;
            t -= d;
          }
          hist[i].push(Math.max(1, got));
        }
      }
    }
    expect(lists).toBe(12 * 24);
    expect(asked).toBeGreaterThan(10_000); // it really printed for whole terms, over many unit ends
  });
});

// ---------------------------------------------------------------- the server

const fresh = () => {
  const t: TestConvex<typeof schema> = convexTest(schema, inTurnStores(import.meta.glob("../convex/**/*.ts"), () => t));
  return t;
};
const DAY = 86_400_000;

describe("the Print page on the server", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let u05: Id<"units">;
  let u06: Id<"units">;

  /** A made-up unit, ready for the halls, with a Mixed sheet. */
  const ready = (key: string, types: number[]) => putHallUnit(raw, key, types);
  /** The list made into the shop's file, as the phone waits for it. */
  const made = async (items: { u: Id<"units">; k: "T" | "P" | "M"; s: number; n: number }[]) => {
    const id = await t.mutation(api.sheets.makePrint, { items });
    for (let i = 0; i < 2000; i++) {
      const f = await t.query(api.sheets.printFile, { id });
      if (f?.state === "ready") return id;
      if (f?.state !== "making") throw new Error(`no file: ${f?.err}`);
      await new Promise((ok) => setTimeout(ok, 5));
    }
    throw new Error("no file");
  };
  const kid = (name: string, over: Partial<Doc<"students">> = {}) =>
    raw.run((ctx) => ctx.db.insert("students", { name, archived: false, present: false, grade: 7, term: 1, stage: "master", idleMs: 0, sheet: true, ...over }));
  /** He came to class on this day (a Sri Lanka day, 4 pm). */
  const came = (studentId: Id<"students">, daysAgo = 0) =>
    raw.run(async (ctx) => {
      const inAt = Date.now() - daysAgo * DAY;
      await ctx.db.insert("attendance", { studentId, day: slDay(inAt), inAt, outAt: inAt + 2 * 3_600_000 });
    });
  /** The next sheet he gets is this one: put right on the Halls page from his folder. */
  let puts = 0;
  const next = (sid: Id<"students">, u: Id<"units">, k: "T" | "P" | "M" | "N", s: number) =>
    t.mutation(api.halls.tap, {
      sid,
      id: `put-right-${++puts}`,
      o: "put",
      put:
        k === "P" ? { u, k: "S", s, p: "door" }
        : k === "M" ? { u, k: "M", s: 0, p: "door" }
        : k === "N" ? { u, k: "M", s: 0, p: "desk" }
        : { u, k: "S", s: s - 1, p: "desk", to: { u, k, s } },
    });
  const page = () => t.query(api.sheets.print, {});
  /** The list as the page makes it (the page's own sums: src/printData.ts). */
  const list = async () => listOf(await page());
  const short = (lines: { k: string; s: number; n: number }[]) => lines.filter((l) => l.n > 0).map((l) => `${sheetPill(l)}×${l.n}`).join(" ");
  const asked = (lines: Awaited<ReturnType<typeof list>>) => lines.filter((l) => l.n > 0).map((l) => ({ u: l.u.u as Id<"units">, k: l.k, s: l.s, n: l.n }));

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.parse("2027-01-15T12:30:00Z")); // 6 pm in Sri Lanka, after class
    raw = fresh();
    pdfServer(raw);
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    const unit = (key: string) => raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", key)).first())!._id);
    u05 = await unit("G7-U05");
    u06 = await unit("G7-U06");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("the sheet he gets next: how fast he is, what left the racks; a wrong place put right", async () => {
    await ready("G7-U05", [1, 1, 1]);
    const kumar = await kid("Kumar");
    await came(kumar, 0);
    await t.mutation(api.sheets.printed, { items: ["T1", "P1", "T2", "P2", "T3", "P3"].map((x) => ({ u: u05, k: x[0] as "T", s: Number(x[1]), n: 2 })) });
    const have = async () => (await page()).rack.sort((a, b) => a.s - b.s || (a.k < b.k ? 1 : -1)).map((r) => `${sheetPill(r)}:${r.have}`).join(" ");
    const him = async () => (await page()).kids[0];
    expect(await him()).toMatchObject({ name: "Kumar", at: null, pace: 6, done: false, counted: true });
    // New: 6 + 2 sheets; the unit has six, then the Mixed one: that is not in the racks.
    expect(short(await list())).toBe("Mixed×1");
    // His first class: he got T1, P1 and stopped at T2.
    vi.setSystemTime(Date.now() + 60_000);
    await next(kumar, u05, "T", 2);
    expect(await him()).toMatchObject({ at: { u: u05, k: "T", s: 2 }, pace: 6, done: true });
    expect(await have()).toBe("T1:1 P1:1 T2:2 P2:2 T3:2 P3:2");
    // Wrong: the right one takes its place, the racks follow.
    await next(kumar, u05, "P", 1);
    expect(await have()).toBe("T1:1 P1:2 T2:2 P2:2 T3:2 P3:2");
    expect(await him()).toMatchObject({ at: { k: "P", s: 1 }, done: true });

    // Two classes later (they ran on paper): 4 sheets in 2 classes = 2 a class.
    vi.setSystemTime(Date.now() + 5 * DAY);
    await came(kumar, 2);
    await came(kumar, 0);
    expect(await him()).toMatchObject({ done: false });
    await next(kumar, u05, "P", 3);
    expect(await him()).toMatchObject({ at: { k: "P", s: 3 }, pace: 2, done: true });
    expect(await have()).toBe("T1:1 P1:1 T2:1 P2:1 T3:1 P3:2");
    const steps = await raw.run((ctx) => ctx.db.query("sheetSteps").collect());
    expect(steps.map((x) => [x.k, x.s, x.n ?? null, x.c ?? null])).toEqual([["P", 1, null, null], ["P", 3, 4, 2]]);
    // Finished: the next unit.
    vi.setSystemTime(Date.now() + 2 * DAY);
    await came(kumar, 0);
    await next(kumar, u05, "N", 0);
    expect(await him()).toMatchObject({ at: { u: u05, k: "N" }, had: [u05] });
    // A sheet of no unit in the app, a skill that isn't there: refused.
    await expect(next(kumar, u06, "T", 1)).rejects.toThrow(/that unit is not in the halls/);
    await expect(next(kumar, u05, "T", 4)).rejects.toThrow(/which sheet does he get next/);
    // Not in this class: refused.
    const other = await kid("Mala", { sheet: undefined });
    await expect(next(other, u05, "T", 1)).rejects.toThrow(/not in the class of two halls/);
  }, 60_000);

  test("15 students: the list in the racks' order; sent, printed, and tomorrow only what is missing", async () => {
    await ready("G7-U05", [1, 1, 1, 1, 1]);
    const kids = [];
    for (let i = 0; i < 15; i++) kids.push(await kid(`Student ${String.fromCharCode(65 + i)}`));
    for (const k of kids) await came(k);
    const first = await list();
    expect(short(first)).toBe("T1×15 T2×15 T3×15 T4×15 P1×15 P2×15 P3×15 P4×15");
    // The phone sends its list in any order: the file is in the racks' order.
    const id = await made(asked(first).reverse());
    expect((await raw.run((ctx) => ctx.db.get(id)))!.items.map((x) => `${sheetPill(x)}×${x.n}`).join(" ")).toBe(short(first));
    expect(await t.query(api.sheets.printFile, { id })).toMatchObject({ pages: 360, papers: 180, rs: 1260, name: "ARISTORA_Sheets_2027-01-15" });

    // Sent to the shop: nothing is asked twice. Not printed after all: asked again.
    await t.mutation(api.sheets.sent, { id });
    expect(short(await list())).toBe("");
    expect((await page()).shop).toMatchObject([{ copies: 120, papers: 180, rs: 1260 }]);
    await t.mutation(api.sheets.notPrinted, { id });
    expect(short(await list())).toBe(short(first));

    const id2 = await made(asked(first));
    await t.mutation(api.sheets.sent, { id: id2 });
    await t.mutation(api.sheets.printed, { id: id2 });
    await expect(t.mutation(api.sheets.printed, { id: id2 })).rejects.toThrow(/in the racks already/);
    expect(short(await list())).toBe("");
    const cash = await raw.run((ctx) => ctx.db.query("cash").collect());
    expect(cash).toMatchObject([{ k: "print", a: 1260, copies: 120, papers: 180 }]);

    // The next class: half do 2 skills, half 1; two were away. Tomorrow's list asks only for what the racks lack.
    vi.setSystemTime(Date.now() + 2 * DAY);
    for (const k of kids.slice(0, 13)) await came(k);
    for (const [i, k] of kids.slice(0, 13).entries()) await next(k, u05, "T", i < 7 ? 3 : 2);
    // By hand, 6 + 2 sheets each: seven at T3 need T3 to P5 and the Mixed sheet after it, six at T2 need T2 to P5 (their eight
    // are full), two are still at the start. The racks hold T1 2, T2 8, T3 15, T4 15, P1 2, P2 8, P3 15, P4 15: enough.
    expect(short(await list())).toBe("T5×13 P5×13 Mixed×7");
    // Undo: a print taken back goes back to the shop's card, its cost leaves the books.
    const last = (await page()).last[0];
    expect(last).toMatchObject({ copies: 120, mine: true });
    await t.mutation(api.sheets.unprint, { id: last.id });
    expect(await raw.run((ctx) => ctx.db.query("cash").collect())).toEqual([]);
    expect((await page()).shop).toHaveLength(1);
  }, 90_000);

  test("the question book cut again: its practice copies in the racks are old ones, asked for anew and thrown away; the theory copies stay good, but for a skill that is another one now", async () => {
    await ready("G7-U05", [1, 1]);
    await kid("Kumar");
    await t.mutation(api.sheets.printed, { items: [{ u: u05, k: "T", s: 1, n: 3 }, { u: u05, k: "T", s: 2, n: 2 }, { u: u05, k: "P", s: 1, n: 3 }] });
    expect(short(await list())).toBe("P2×1 Mixed×1");
    // Cut again, skill 2 with another Type: T1 is the same sheet still; T2, P1 are not.
    await putHallUnit(raw, "G7-U05", [1, 2, 1], { v: 2 });
    expect(short(await list())).toBe("T2×1 T3×1 P1×1 P2×1 P3×1 Mixed×1");
    // Monday's count writes into the sheet as it is now, not into the old copies' row.
    await t.mutation(api.sheets.count, { items: [{ u: u05, k: "T", s: 1, n: 4 }, { u: u05, k: "P", s: 1, n: 1 }] });
    expect(short(await list())).toBe("T2×1 T3×1 P2×1 P3×1 Mixed×1");
    expect(await t.mutation(api.sheets.throwAway, { u: u05 })).toBe(5);
    expect((await page()).rack.filter((r) => r.have > 0).map((r) => [sheetPill(r), r.have])).toEqual([["T1", 4], ["P1", 1]]);
  }, 60_000);

  test("a unit that is not one list just now can't be printed, and says why", async () => {
    await ready("G7-U05", [1, 1]);
    await kid("Kumar");
    await raw.run(async (ctx) => {
      const r = (await ctx.db.query("sheetUnits").collect())[0];
      await ctx.db.patch(r._id, { miss: "Skill 2 has no theory sheet yet" });
    });
    expect((await page()).units).toMatchObject([{ code: "U05", miss: "Skill 2 has no theory sheet yet" }]);
    expect(await list()).toEqual([]);
    await expect(t.mutation(api.sheets.makePrint, { items: [{ u: u05, k: "T", s: 1, n: 1 }] })).rejects.toThrow(/7·05 can't be printed just now\. Skill 2 has no theory sheet yet\./);
  }, 60_000);

  test("Printed forgotten: the class uses the copies, and the next list, the racks and the bill are right all the same, whenever he taps it", async () => {
    await ready("G7-U05", [1, 1, 1]);
    const [a, b] = [await kid("Asha"), await kid("Bala")];
    // Both new: T1 to P3 and the Mixed sheet, sent to the shop the day before the class.
    const first = await list();
    expect(short(first)).toBe("T1×2 T2×2 T3×2 P1×2 P2×2 P3×2 Mixed×2");
    const id = await made(asked(first));
    await t.mutation(api.sheets.sent, { id });
    vi.setSystemTime(Date.now() + DAY);
    for (const k of [a, b]) await came(k);
    vi.setSystemTime(Date.now() + 2 * 3_600_000);
    // After the class (it ran on paper) each is put right from his folder; Printed is not tapped.
    await next(a, u05, "T", 3);
    await next(b, u05, "P", 2);
    const left = async () => (await page()).shop[0].items.map((x) => `${sheetPill(x)}:${x.n - (x.t ?? 0)}`).join(" ");
    expect(await left()).toBe("T1:0 T2:0 T3:2 P1:0 P2:1 P3:2 Mixed:2");
    // Nobody lacks a sheet: Asha T3 P3 Mixed, Bala P2 T3 P3 Mixed. The shop's copies that are still there cover them, no more.
    const now = await list();
    expect(now.map((l) => `${sheetPill(l)}:${l.who.length}/${l.coming}/${l.n}`)).toEqual(["T3:2/2/0", "P2:1/1/0", "P3:2/2/0", "Mixed:2/2/0"]);
    // A wrong tap put right, still before Printed: the copies go back to the shop's.
    await next(b, u05, "T", 2);
    expect(await left()).toBe("T1:0 T2:1 T3:2 P1:0 P2:1 P3:2 Mixed:2");
    await next(b, u05, "P", 2);
    // Printed at last: only what is really left goes into the racks, the whole bill into the books.
    await t.mutation(api.sheets.printed, { id });
    const racks = async () => (await page()).rack.map((r) => `${sheetPill(r)}:${r.have}`).sort().join(" ");
    expect(await racks()).toBe("Mixed:2 P1:0 P2:1 P3:2 T1:0 T2:0 T3:2");
    expect(await raw.run((ctx) => ctx.db.query("cash").collect())).toMatchObject([{ a: 20 * 7, copies: 14 }]);
    // Put right after Printed: the copy goes back into the rack. Printed taken back: as it was at the shop.
    await next(b, u05, "T", 2);
    expect(await racks()).toBe("Mixed:2 P1:0 P2:1 P3:2 T1:0 T2:1 T3:2");
    await next(b, u05, "P", 2);
    await t.mutation(api.sheets.unprint, { id });
    expect(await left()).toBe("T1:0 T2:0 T3:2 P1:0 P2:1 P3:2 Mixed:2");
    // A file sent after the class can't be where he got his sheets from.
    await t.mutation(api.sheets.notPrinted, { id });
    const id2 = await made([{ u: u05, k: "T", s: 1, n: 5 }]);
    await t.mutation(api.sheets.sent, { id: id2 });
    await next(a, u05, "P", 3);
    expect((await page()).shop[0].items.map((x) => x.t ?? 0)).toEqual([0]);
  }, 60_000);

  test("before the first class nobody has a folder: a day before the tick, or before any sheet, was a class of the old kind", async () => {
    await ready("G7-U05", [1]);
    const [a, b] = [await kid("Asha", { sheet: undefined }), await kid("Bala", { sheet: undefined })];
    const folders = async () => {
      const p = await page();
      return [p.day, p.kids.map((k) => `${k.name} ${k.day ?? "-"} ${k.counted ? "counted" : "away"}`).join(", ")];
    };
    // Both came to today's class of the old kind, and are ticked after it: the first list counts them, no folder waits.
    await came(a);
    await came(b);
    await raw.run(async (ctx) => {
      for (const v of await ctx.db.query("attendance").collect()) await ctx.db.patch(v._id, { inAt: v.inAt - 3 * 3_600_000, outAt: v.inAt - 3_600_000 });
    });
    await t.mutation(api.sheets.setClass, { studentIds: [a, b], on: true });
    expect(await folders()).toEqual([null, "Asha - counted, Bala - counted"]);
    // The same evening the first file goes to the shop: today is still a class of the old kind.
    const id = await made(asked(await list()));
    await t.mutation(api.sheets.sent, { id });
    expect(await folders()).toEqual([null, "Asha - counted, Bala - counted"]);
    // Their first class with the sheets: Asha's folder waits. Bala did not come.
    vi.setSystemTime(Date.now() + DAY);
    await came(a);
    const first = slDay(Date.now());
    expect(await folders()).toEqual([first, `Asha ${first} counted, Bala - counted`]);
    // Someone who joins later: his last class was an old one, so he is new here, whatever the others did that day.
    vi.setSystemTime(Date.now() + 2 * DAY);
    const c = await kid("Chitra", { sheet: undefined });
    await came(c, 2);
    await t.mutation(api.sheets.setClass, { studentIds: [c], on: true });
    expect((await folders())[1]).toBe(`Asha ${first} counted, Bala - counted, Chitra - counted`);
  }, 60_000);

  test("the first class ran on paper before the app: one student put right, and that day was a class of this kind for all of them", async () => {
    await ready("G7-U05", [1]);
    const [a, b] = [await kid("Asha", { sheet: undefined }), await kid("Bala", { sheet: undefined })];
    await came(a);
    await came(b);
    await t.mutation(api.sheets.setClass, { studentIds: [a, b], on: true });
    expect((await page()).day).toBeNull();
    await next(a, u05, "P", 1);
    const p = await page();
    expect([p.day, p.kids.map((k) => [k.name, k.day === p.day, k.done])]).toEqual([slDay(Date.now()), [["Asha", true, true], ["Bala", true, false]]]);
  }, 60_000);

  test("before anybody had a sheet: who came in the last 60 days, and who has never come; who left long ago is not printed for", async () => {
    await ready("G7-U05", [1]);
    await came(await kid("Before the holidays"), 40);
    await came(await kid("Left in September"), 110);
    await kid("Starts next week");
    expect((await page()).kids.map((k) => [k.name, k.counted])).toEqual([["Before the holidays", true], ["Left in September", false], ["Starts next week", true]]);
  }, 60_000);

  test("a sign-in taken back after his sheet, a sheet before he ever came: the next one still takes its place; begun in the middle: one class's sheets leave the racks", async () => {
    await ready("G7-U05", [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    const a = await kid("Asha");
    await came(a, 2);
    await next(a, u05, "T", 2);
    await came(a, 0);
    await next(a, u05, "T", 3);
    // "Didn't come" on the Fees page: today's visit goes. Tapped again: today's tap is the one put right, not Wednesday's.
    await raw.run(async (ctx) => {
      const v = (await ctx.db.query("attendance").withIndex("by_student", (q) => q.eq("studentId", a)).collect()).at(-1)!;
      await ctx.db.delete(v._id);
    });
    await next(a, u05, "P", 2);
    expect((await page()).kids[0].at).toMatchObject({ k: "P", s: 2 });
    expect(await raw.run(async (ctx) => (await ctx.db.query("sheetSteps").collect()).length)).toBe(2);
    // New, tapped on Friday and again on Monday, never here yet: one tap, no class measured.
    const n = await kid("New");
    await next(n, u05, "T", 1);
    vi.setSystemTime(Date.now() + 3 * DAY);
    await next(n, u05, "T", 1);
    expect((await page()).kids.find((k) => k.name === "New")).toMatchObject({ at: { k: "T", s: 1 }, pace: 6 });
    // He had begun on paper before the app knew: his first tap at skill 9 takes the last eight sheets, not all sixteen.
    const old = await kid("Raj");
    await t.mutation(api.sheets.printed, { items: [1, 2, 3, 4, 5, 6, 7, 8].flatMap((s) => (["T", "P"] as const).map((k) => ({ u: u05, k, s, n: 1 }))) });
    vi.setSystemTime(Date.now() + 60_000);
    await came(old);
    await next(old, u05, "T", 9);
    expect((await page()).rack.filter((r) => r.have === 0).map((r) => `${r.k}${r.s}`).sort()).toEqual(["P5", "P6", "P7", "P8", "T5", "T6", "T7", "T8"]);
  }, 60_000);

  test("Monday's count is what counts: it takes the racks' number, and a tap from before it changes nothing", async () => {
    await ready("G7-U05", [1, 1]);
    const a = await kid("Asha");
    await came(a);
    await t.mutation(api.sheets.printed, { items: [{ u: u05, k: "T", s: 1, n: 4 }] });
    vi.setSystemTime(Date.now() + 60_000);
    expect(await t.mutation(api.sheets.count, { items: [{ u: u05, k: "T", s: 1, n: 9 }] })).toBe(1);
    await next(a, u05, "P", 1);
    // She took her T1 before the count: the count saw the slot without it.
    expect((await page()).rack).toMatchObject([{ k: "T", s: 1, have: 9, cBy: "Owner" }]);
    await expect(t.mutation(api.sheets.count, { items: [{ u: u05, k: "T", s: 1, n: -1 }] })).rejects.toThrow(/whole number/);
    await expect(t.mutation(api.sheets.count, { items: [{ u: u05, k: "T", s: 7, n: 1 }] })).rejects.toThrow(/not in the app/);
    // A print taken back after a count: the count stays.
    const last = (await page()).last[0];
    await t.mutation(api.sheets.unprint, { id: last.id });
    expect((await page()).rack).toMatchObject([{ have: 9 }]);
  }, 60_000);

  test("who is counted: came in the last 14 days, or new; never a removed, demo or test student", async () => {
    await ready("G7-U05", [1]);
    const old = await kid("Old");
    await came(old, 20);
    await raw.run(async (ctx) => {
      await ctx.db.insert("sheetSteps", { sid: old, day: slDay(Date.now() - 20 * DAY), u: u05, k: "T", s: 1, at: 1, used: [], had: [u05] });
    });
    const now = await kid("Now");
    await came(now, 13);
    await kid("New");
    await kid("Gone", { archived: true });
    await kid("Demo", { demo: true });
    await kid("Not his", { sheet: undefined });
    const p = await page();
    expect(p.kids.map((k) => [k.name, k.counted])).toEqual([["New", true], ["Now", true], ["Old", false]]);
    expect(p.day).toBe(slDay(Date.now() - 13 * DAY));
  }, 60_000);

  test("every night the print files older than a day go, never a print's record", async () => {
    await ready("G7-U05", [1]);
    const ids: Id<"sheetPrints">[] = [];
    for (let i = 0; i < 3; i++) ids.push(await made([{ u: u05, k: "T", s: 1, n: 2 }]));
    await t.mutation(api.sheets.sent, { id: ids[1] });
    await t.mutation(api.sheets.sent, { id: ids[2] });
    await t.mutation(api.sheets.printed, { id: ids[2] });
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(0);
    vi.setSystemTime(Date.now() + DAY + 60_000);
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(3);
    const left = await raw.run((ctx) => ctx.db.query("sheetPrints").collect());
    expect(left.map((p) => [p.state, !!p.file])).toEqual([["sent", false], ["printed", false]]);
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(0);
  }, 60_000);

  test("who may: the Print page needs Money, the tick Students; nobody else", async () => {
    await ready("G7-U05", [1]);
    const a = await kid("Asha");
    const MONEY = "money-teacher-token-sheets-0123456789abcdefgh";
    const BOOKS = "books-teacher-token-sheets-0123456789abcdefgh";
    const NONE = "plain-teacher-token-sheets-0123456789abcdefgh";
    await addPerson(raw, { name: "Mona", token: MONEY, tabs: ["correction"], can: ["money"], pages: ["print"] });
    await addPerson(raw, { name: "Bina", token: BOOKS, tabs: ["correction"], can: ["books"] });
    await addPerson(raw, { name: "Nila", token: NONE, tabs: ["correction", "theory"], can: [] });
    const m = asPhone(raw, MONEY);
    const b = asPhone(raw, BOOKS);
    const n = asPhone(raw, NONE);
    await expect(m.query(api.sheets.print, {})).resolves.toMatchObject({ units: [{ code: "U05", v: 1 }] });
    for (const who of [b, n]) {
      await expect(who.query(api.sheets.print, {})).rejects.toThrow();
      await expect(who.mutation(api.sheets.makePrint, { items: [{ u: u05, k: "T", s: 1, n: 1 }] })).rejects.toThrow();
      await expect(who.mutation(api.sheets.printed, { items: [{ u: u05, k: "T", s: 1, n: 1 }] })).rejects.toThrow();
      await expect(who.mutation(api.sheets.count, { items: [{ u: u05, k: "T", s: 1, n: 1 }] })).rejects.toThrow();
      await expect(who.mutation(api.sheets.throwAway, { u: u05 })).rejects.toThrow();
      await expect(who.mutation(api.sheets.setClass, { studentIds: [a], on: false })).rejects.toThrow();
    }
    // No sign-in at all.
    await expect(raw.query(api.sheets.print, {})).rejects.toThrow();
    // Her own print she takes back for half a day, then only the owner.
    await m.mutation(api.sheets.printed, { items: [{ u: u05, k: "T", s: 1, n: 1 }] });
    await m.mutation(api.sheets.printed, { items: [{ u: u05, k: "P", s: 1, n: 1 }] });
    const [two, one] = (await m.query(api.sheets.print, {})).last;
    expect([one.mine, two.mine]).toEqual([true, true]);
    await expect(m.mutation(api.sheets.unprint, { id: two.id })).resolves.toBe(true);
    vi.setSystemTime(Date.now() + 13 * 3_600_000);
    await expect(m.mutation(api.sheets.unprint, { id: one.id })).rejects.toThrow(/Only the owner/);
    await expect(t.mutation(api.sheets.unprint, { id: one.id })).resolves.toBe(true);
  }, 60_000);
});

// ---------------------------------------------------------------- a ticked student on the old pages

describe("who is in the class of two halls: the old pages leave him alone", () => {
  const START = Date.parse("2027-01-15T16:30:00+05:30");
  const MIN = 60_000;
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  const advance = (min: number) => vi.setSystemTime(Date.now() + min * MIN);
  /** Minutes after the start. */
  const min = (at: number | undefined) => (at === undefined ? null : Math.round((at - START) / MIN));
  const row = (id: Id<"students">) => raw.run(async (ctx) => (await ctx.db.get(id))!);
  const unit = (key: string) => raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", key)).first())!._id);
  /** On the G7 U08 workbook (the one in the code), in class, every level handed in: out of work until it is corrected. */
  const dry = async (name: string) => {
    const id = await t.mutation(api.students.add, { name, grade: 7, term: 1, stage: "master", unitId: await unit("G7-U08") });
    await t.mutation(api.students.setPresent, { id, present: true });
    for (const l of KNOWN_WORKBOOKS[0].data.levels) await t.mutation(api.workbook.levelDone, { studentId: id, level: l.n });
    return id;
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(START);
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("ticked while he sat with no work: his idle clock stops, his call is dropped, no book of his travels, nobody can call him; unticked, all is back", async () => {
    const kumar = await dry("Kumar");
    const mala = await dry("Mala");
    advance(5);
    expect(min((await row(kumar)).idleSince)).toBe(0);
    const nila = await addPerson(raw, { name: "Nila", token: "nila-token-sheets-0123456789abcdefghijklmnop", tabs: ["evaluation", "theory"], can: ["consult"] });
    const call = (id: Id<"students">) => t.mutation(api.calls.create, { studentIds: [id], room: "evaluation", kind: "evaluation", teacherId: nila, visit: true });
    await asPhone(raw, "nila-token-sheets-0123456789abcdefghijklmnop").mutation(api.calls.create, { studentIds: [kumar], room: "evaluation", kind: "evaluation", consult: true });
    const before = await t.query(api.state.his, { id: kumar });
    expect(before.progress && Object.keys(before.books).length).toBeTruthy();

    expect(await t.mutation(api.sheets.setClass, { studentIds: [kumar], on: true })).toBe(1);
    expect(await t.mutation(api.sheets.setClass, { studentIds: [kumar], on: true })).toBe(0);
    let s = await row(kumar);
    expect(s).toMatchObject({ sheet: true, present: true, stage: "master" });
    expect(Math.round(s.idleMs / MIN)).toBe(5);
    expect(s.idleSince).toBeUndefined();
    const board = await t.query(api.state.get, {});
    expect(board.calls).toEqual([]);
    const his = await t.query(api.state.his, { id: kumar });
    expect(his).toMatchObject({ progress: null, books: {}, more: null, given: null, sk: null });
    expect(his.s?.sheet).toBe(true);
    // An hour on, whatever happens around him: his clock never starts again.
    advance(60);
    await t.mutation(api.students.setPresent, { id: kumar, present: true });
    expect((await row(kumar)).idleSince).toBeUndefined();
    expect(min((await row(mala)).idleSince)).toBe(0);
    // Nobody's call: refused in words, and the others of the same tap still go.
    const r = await t.mutation(api.calls.create, { studentIds: [kumar, mala], room: "evaluation", kind: "evaluation", teacherId: nila, visit: true });
    expect(JSON.stringify(r)).toMatch(/class of two halls/);
    expect((await t.query(api.state.get, {})).calls.map((c) => c.studentId)).toEqual([mala]);
    expect(await call(kumar)).toMatchObject({ created: [], rejected: [{ name: "Kumar", reason: "is in the class of two halls: the rooms don't call him" }] });
    // Not in a board lesson's list, not on Progress (nor its poster), not among a consultation's waiting work.
    const roster = await t.query(api.teach.roster, { unitId: await unit("G7-U08"), stage: "master" });
    expect(JSON.stringify(roster)).toContain("Mala");
    expect(JSON.stringify(roster)).not.toContain("Kumar");
    expect((await t.query(api.progress.board, { grade: 7 })).students.map((x) => x.name)).toEqual(["Mala"]);
    expect((await t.query(api.progress.book, { unitId: await unit("G7-U08"), stage: "master" }))?.students.map((x) => x.name)).toEqual(["Mala"]);

    // Unticked: his book, his levels and his place are as they were.
    await t.mutation(api.sheets.setClass, { studentIds: [kumar], on: false });
    s = await row(kumar);
    expect(s.sheet).toBeUndefined();
    expect(min(s.idleSince)).toBe(65);
    const back = await t.query(api.state.his, { id: kumar });
    expect(back.progress).toEqual(before.progress);
    expect(back.books).toEqual(before.books);
    const said = await raw.run((ctx) => ctx.db.query("events").collect());
    expect(said.filter((e) => e.kind === "sheet-class").map((e) => [e.name, e.value])).toEqual([["Kumar", "on"], ["Kumar", "off"]]);
  });

  test("signing in, going home and the class fee stay as they are", async () => {
    await t.mutation(api.money.setup, { fee: 350, paper: 7, start: "today" });
    const id = await t.mutation(api.students.add, { name: "Asha", grade: 7, term: 1 });
    await t.mutation(api.sheets.setClass, { studentIds: [id], on: true });
    await t.mutation(api.students.setPresent, { id, present: true });
    expect((await t.query(api.money.board, {})).acc?.find((a) => a.sid === id)?.owe).toBe(350);
    advance(100);
    await t.mutation(api.students.setPresent, { id, present: false });
    const visits = await raw.run((ctx) => ctx.db.query("attendance").collect());
    expect(visits.map((x) => [x.studentId, Math.round((x.outAt! - x.inAt) / MIN)])).toEqual([[id, 100]]);
    // Removed and brought back: still in this class.
    await t.mutation(api.students.setArchived, { id, archived: true });
    expect((await t.query(api.sheets.print, {})).kids).toEqual([]);
    await t.mutation(api.students.setArchived, { id, archived: false });
    expect((await t.query(api.sheets.print, {})).kids.map((k) => k.name)).toEqual(["Asha"]);
    // A demo or a made-up student is not one of the class's own: refused. Deleted for good, his folder's taps go with him.
    const u = await unit("G7-U05");
    const demo = await raw.run(async (ctx) => {
      const d = await ctx.db.insert("students", { name: "Demo", archived: false, present: false, grade: 7, term: 1, stage: "master", idleMs: 0, demo: true });
      await ctx.db.insert("sheetSteps", { sid: d, day: "2027-01-15", u, k: "T", s: 1, at: 1, used: [], had: [] });
      return d;
    });
    await expect(t.mutation(api.sheets.setClass, { studentIds: [demo], on: true })).rejects.toThrow(/own students/);
    await t.mutation(api.demo.remove, {});
    expect(await raw.run(async (ctx) => [(await ctx.db.get(demo)) === null, (await ctx.db.query("sheetSteps").collect()).length])).toEqual([true, 0]);
  });

  test("his row on every page: never red, never waiting, never the next one to send; his practice sheets half corrected change nothing of it", async () => {
    const { buildViews, evalQueue, theoryGroups, waitingAll, withBooks } = await import("../src/derive");
    const { managerPlan } = await import("../src/managerData");
    const { consultRows } = await import("../src/consultData");
    const { focusNeeds, focusPills } = await import("../src/focusData");
    const { nowOf, nextOf } = await import("../src/nextData");
    const { nowOf: ownerNow } = await import("../src/bossData");
    const { bookNeedOf } = await import("../src/moneyData");
    const { needsOf } = await import("../src/grades");
    const { lessonQueue, stuckList, tagMap, triesOf } = await import("../src/pathData");
    const { computeMaster } = await import("../convex/lib/master");
    const now = Date.now();
    // Two hours in class, no teacher has seen him, an idle clock left on his row by an older phone: still nothing.
    const kid = { _id: "k", name: "Kumar", grade: 7, term: 1, stage: "master", unitId: "u", present: true, archived: false, idleMs: 0, lastInAt: now - 120 * MIN, lastActivityAt: now - 120 * MIN, sheet: true };
    const board = { students: [kid], progress: {}, books: {}, calls: [], session: { _id: "s", startedAt: now - 120 * MIN, lastActivityAt: now }, legacy: false } as unknown as Parameters<typeof buildViews>[0];
    const views = buildViews(board, now);
    expect(views[0]).toMatchObject({ kind: "none", unit: null, stage: null, tone: "none", line: "In the class of two halls", noWork: false, quiet: false, where: "hall", signed: true });
    // Again with his practice sheets on the board (`hall`, 31 Dec 2026): a level handed in, one corrected with lost marks, one
    // marked at home, every other one done: in the old class he would be red, waiting, to explain and with tries to mark.
    const data = HALL_DATA("G7-U05");
    const lost = { got: 0, max: 2, lost: true, t: now - 60 * MIN };
    const m = { q: { "1": lost, "5": { ...lost, rt: now - 30 * MIN } }, lv: { "1": { done: 1, fixed: now - 60 * MIN, got: 7 }, "2": { done: 1, fixed: now - 60 * MIN, got: 6 }, "3": { done: now - 40 * MIN }, "4": { done: 1, fixed: 1, home: 1, got: 5 }, "5": { done: 1, fixed: 1, got: 7 } } };
    const u5 = { _id: "u5", code: "U05", key: "G7-U05", grade: 7, term: 1, order: 5, en: "A made-up unit", ta: "அலகு" };
    const book = { ...views[0], unit: u5, stage: "master", kind: "master", home: views[0], mb: data, mm: m, raw: m, ms: computeMaster(m, data), pending: computeMaster(m, data).pending } as unknown as (typeof views)[0];
    const full = [{ ...views[0], hall: [book], hallAt: "u5" }];
    const team = [{ id: "n", name: "Nila", jobs: ["evaluation" as const, "theory" as const], inAt: now - 60 * MIN }];
    const tags = tagMap([{ unitId: "u5", key: "G7-U05", grade: 7, skills: HALL_SKILLS("G7-U05"), tags: HALL_TAGS("G7-U05") }]);
    // (The same book as a book of the old class is seen by all of them: the test can fail.)
    const old = [{ ...views[0], s: { ...views[0].s, sheet: undefined }, others: [book] }] as typeof views;
    expect([waitingAll(old[0]), evalQueue(old, now).length, triesOf(old[0], tags).todo.length, needsOf("correction", board, old, now).size]).toEqual([1, 1, 1, 1]);
    for (const vs of [views, full]) {
      expect(nowOf(vs[0], now)).toEqual({ tone: "none", text: "Two halls" });
      expect(nextOf(vs[0], now, 3)).toEqual([]);
      // Correction: his name is there, plain, nothing waiting; nothing on her tab's count nor on a grade's badge.
      expect(focusPills(vs).map((p) => [p.v.s.name, p.tone, p.waiting, p.home])).toEqual([["Kumar", "", 0, 0]]);
      expect([waitingAll(vs[0]), focusNeeds(vs).size, withBooks(vs).length]).toEqual([0, 0, 1]);
      // Evaluation, Theory, the skills' lessons and tries: nobody has him.
      expect([evalQueue(vs, now), theoryGroups(vs), lessonQueue(vs, tags), stuckList(vs, tags)]).toEqual([[], [], [], []]);
      expect(triesOf(vs[0], tags)).toEqual({ todo: [], lesson: [], stuck: [] });
      for (const role of ["correction", "theory", "evaluation"] as const) expect(needsOf(role, board, vs, now).size).toBe(0);
      // The Class tab: a free teacher is offered nobody, he is not "no teacher yet".
      const plan = managerPlan(board, vs, now, team, { lessonMs: 12 * MIN });
      expect(plan.tasks).toEqual([]);
      expect(plan.starving).toBe(0);
      expect(plan.hall.map((h) => [h.heat, h.noTeacher, h.quiet])).toEqual([[null, false, false]]);
      // Consultation: not among the names to call. Books: no next book to print. The owner's page: counted apart, no level
      // waiting.
      expect(consultRows(vs, "evaluation", "n")).toEqual([]);
      expect(bookNeedOf(vs[0], [], () => true, new Set()).st).toBe("none");
      const o = ownerNow(board, vs, now, null);
      expect(o.stages).toEqual({ fighter: 0, master: 0, halls: 1, other: 0 });
      expect(JSON.stringify(o)).toBe(JSON.stringify(ownerNow(board, views, now, null)));
    }
    // The same student not ticked, for the same teacher: a check-in is offered (the test tells the two apart).
    const other = buildViews({ ...board, students: [{ ...kid, sheet: undefined }] } as never, now);
    expect(managerPlan(board, other, now, team, { lessonMs: 12 * MIN }).tasks.map((x) => x.kind)).toEqual(["visit"]);
    expect(consultRows(other, "evaluation", "n")).toHaveLength(1);
  });
});
