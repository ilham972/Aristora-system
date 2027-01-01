// The sheets of the class of two halls (31 Dec 2026, the founder: "SOP is right, but now we have to build a system in the
// app"): their rules (convex/lib/sheets.ts), the road into the app (convex/link.ts "sheets"), the Print page's server
// (convex/sheets.ts) and what a ticked student is on the old pages. Made-up units and PDFs only (the repo is public).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { convexTest } from "convex-test";
import { ParseSpeeds, PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { KNOWN_WORKBOOKS } from "../convex/lib/book";
import { slDay } from "../convex/lib/day";
import type { TeachPlan } from "../convex/lib/teachStages";
import { hex } from "../convex/lib/fighterFiles";
import { seal, sha256, toB64, unseal } from "../convex/lib/seal";
import {
  costOfList,
  KIND_PAGES,
  needsOf,
  paceOf,
  placeOn,
  printList,
  refOfFile,
  roadEnds,
  roadOf,
  sheetFile,
  sheetKey,
  sheetName,
  sheetPartProblem,
  sheetsBetween,
  sheetsOf,
  sheetsProblems,
  type SheetKid,
  type SheetKind,
  type SheetsPlan,
  type SheetUnit,
} from "../convex/lib/sheets";
import schema from "../convex/schema";
import { shipSheets, whatIs } from "../scripts/sheets";
import { listOf } from "../src/printData";
import { HALL_DATA, HALL_SKILLS, HALL_TAGS } from "./hallBook";
import { addPerson, asOwner, asPhone } from "./helpers";
import { madeUpSheet, pageOf, plainPlan, sheetsFor } from "./sheetsPlan";

const U5 = { grade: 7, code: "U05" };

describe("a unit's sheets: their names, their order", () => {
  test("the name printed on a sheet, and its file's name", () => {
    expect(sheetName(U5, { k: "T", s: 3 }, 1)).toBe("7·05·3 T1");
    expect(sheetName(U5, { k: "P", s: 10 }, 2)).toBe("7·05·10 P2");
    expect(sheetName(U5, { k: "C", s: 0 }, 1)).toBe("7·05 C1");
    expect(sheetName(U5, { k: "KH", s: 0 }, 1)).toBe("7·05 KH1");
    expect(sheetFile(U5, { k: "T", s: 3 }, 1)).toBe("G7_U05_3_T1.pdf");
  });

  test("a file is known by its name, the printed one or the app's; another unit's or a wrong one is not", () => {
    const of = (f: string, unit = U5) => refOfFile(f, unit);
    expect(of("7-05-3 T1.pdf")).toEqual({ k: "T", s: 3, v: 1 });
    expect(of("7-05-10 P2.pdf")).toEqual({ k: "P", s: 10, v: 2 });
    expect(of("7-05 KH1.pdf")).toEqual({ k: "KH", s: 0, v: 1 });
    expect(of("7·05 C1.pdf")).toEqual({ k: "C", s: 0, v: 1 });
    for (const r of sheetsOf(12)) expect(of(sheetFile(U5, r, 3))).toEqual({ ...r, v: 3 });
    expect(of("OL-03-2 T1.pdf", { grade: 12, code: "U03" })).toEqual({ k: "T", s: 2, v: 1 });
    for (const no of ["8-05-3 T1.pdf", "7-06-3 T1.pdf", "7-05-3 C1.pdf", "7-05 T1.pdf", "7-05 W1.pdf", "G7-U05 Theory sheets T1.pdf", "sheets.json"]) expect(of(no)).toBeNull();
  });

  test("ten skills are 22 sheets and the teachers' three; a student's road is the check, T and P in turn, the test", () => {
    const all = sheetsOf(10);
    expect(all).toHaveLength(25);
    expect(all.filter((r) => r.k !== "E" && r.k !== "KH" && r.k !== "KR")).toHaveLength(22);
    expect(roadOf(2).map((r) => `${r.k}${r.s || ""}`)).toEqual(["C", "T1", "P1", "T2", "P2", "U"]);
    expect(placeOn(2, { k: "N", s: 0 })).toBe(6);
    expect(placeOn(2, { k: "T", s: 3 })).toBe(-1);
  });
});

describe("sheets.json: a wrong one is refused whole, in plain words", () => {
  const plan = plainPlan([2, 3, 1]);
  const stages = plan.skills.map((s) => ({ ta: s.ta, types: s.types.length }));
  const right = () => structuredClone(sheetsFor("G7-U05", plan));
  const says = (f: (p: SheetsPlan) => void) => {
    const p = right();
    f(p);
    return sheetsProblems(p, "G7-U05", stages).join(" ");
  };

  test("a right one passes", () => {
    expect(sheetsProblems(right(), "G7-U05", stages)).toEqual([]);
  });

  test("another unit's, a unit without stages, other skills, another order, other Types", () => {
    expect(sheetsProblems(right(), "G7-U06", stages)[0]).toMatch(/G7-U05's sheets\.json, not G7-U06's/);
    expect(sheetsProblems(right(), "G7-U05", null)[0]).toMatch(/teaching stages come first/);
    expect(says((p) => p.skills.pop())).toMatch(/2 skills here, 3 on the T page/);
    expect(says((p) => p.skills.reverse())).toMatch(/Skill 1 is ".*" here and ".*" on the T page/);
    expect(says((p) => p.skills[1].types.pop())).toMatch(/Skill 2: 2 Types here, 3 on the T page/);
    expect(says((p) => (p.version = 0))).toMatch(/version/);
  });

  test("the front: exactly 5 questions, every Type at least once; the back: in pairs with it, other numbers", () => {
    expect(says((p) => p.skills[0].front.pop())).toMatch(/Skill 1, front: exactly 5 questions, not 4/);
    expect(says((p) => p.skills[1].front.forEach((q) => (q.type = 1)))).toMatch(/Skill 2, front: no question of Type 2\. Skill 2, front: no question of Type 3/);
    expect(says((p) => p.skills[1].back.pop())).toMatch(/Skill 2, back: exactly 5 questions, not 4/);
    // In pairs: front 3 wrong = back 3.
    expect(says((p) => p.skills[1].back.reverse())).toMatch(/Skill 2: front and back go in pairs: the Types are 1 2 3 1 2 on the front and 2 1 3 2 1 on the back/);
    expect(says((p) => (p.skills[0].back[0].q = p.skills[0].front[2].q))).toMatch(/back, question 1: the same question as front, question 3/);
    expect(says((p) => (p.skills[2].front[0].type = 2))).toMatch(/its Type is 1 to 1, not 2/);
  });

  test("the card: three new questions; the check: one a skill; the test: ten, no Type named", () => {
    expect(says((p) => p.skills[0].card.ask.pop())).toMatch(/card \(A, B, C\): exactly 3/);
    expect(says((p) => (p.skills[0].card.ask[1].q = p.skills[0].front[0].q))).toMatch(/the same question as front, question 1/);
    expect(says((p) => (p.skills[0].card.why = ""))).toMatch(/Skill 1's "why": no words/);
    expect(says((p) => p.check.pop())).toMatch(/one question a skill, 3 in all/);
    expect(says((p) => (p.check[1].skill = 1))).toMatch(/question 2 is for skill 2, not 1/);
    expect(says((p) => p.test.pop())).toMatch(/exactly 10 questions/);
    expect(says((p) => (p.test[4].q = "Type 2: $5 + 1$"))).toMatch(/question 5 names its Type/);
    expect(says((p) => (p.test[4].type = 9))).toMatch(/Types 1 to/);
  });

  test("the words are the app's own signs: HTML and broken maths are refused", () => {
    expect(says((p) => (p.skills[0].front[0].q = "<b>5</b>"))).toMatch(/HTML/);
    expect(says((p) => (p.skills[0].front[0].a = "$5"))).toMatch(/no second \$/);
  });

  test("a file's part: whole papers only, a skill that exists, a whole sha", () => {
    const ok = { version: 1, kind: "T" as const, skill: 1, part: 0, parts: 1, n: 3, b64: "AAAA", pages: 4, bytes: 3, sha: "a".repeat(64) };
    expect(sheetPartProblem(ok, 3)).toBe("");
    expect(sheetPartProblem({ ...ok, pages: 3 }, 3)).toMatch(/A theory sheet has 4 pages, not 3/);
    expect(sheetPartProblem({ ...ok, kind: "KH", skill: 0, pages: 3 }, 3)).toMatch(/even number/);
    expect(sheetPartProblem({ ...ok, skill: 4 }, 3)).toMatch(/Which skill\? 1 to 3/);
    expect(sheetPartProblem({ ...ok, kind: "C" }, 3)).toMatch(/whole unit's/);
    expect(sheetPartProblem({ ...ok, sha: "abc" }, 3)).toMatch(/sha256/);
    expect(sheetPartProblem({ ...ok, n: 2 }, 3)).toMatch(/do not carry/);
  });
});

describe("what to print", () => {
  const unit = (i: number, n = 10, over: Partial<SheetUnit> = {}): SheetUnit => ({ u: `u${i}`, grade: 7, code: `U${String(i + 1).padStart(2, "0")}`, n, v: 1, order: i, ...over });
  const kid = (over: Partial<SheetKid> = {}): SheetKid => ({ id: "k", name: "Kumar", grade: 7, at: null, had: [], pace: 6, ...over });
  const short = (x: { u: SheetUnit; k: string; s: number }[]) => x.map((r) => `${r.u.code}:${r.k}${r.s || ""}`);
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

  test("up to the unit test, then the next unit; the checks and tests on the way come along, not counted", () => {
    const units = [unit(4), unit(5), unit(6)];
    expect(short(needsOf(kid({ at: { u: "u4", k: "P", s: 9 }, pace: 4 }), units))).toEqual(["U05:P9", "U05:T10", "U05:P10", "U05:U", "U06:C", "U06:T1", "U06:P1", "U06:T2"]);
    // He had the unit test: the next unit. A unit he has had is not his next again.
    expect(short(needsOf(kid({ at: { u: "u5", k: "N", s: 0 }, had: ["u4", "u5"], pace: 1 }), units))).toEqual(["U07:C", "U07:T1", "U07:P1", "U07:T2"]);
    // New: the skill check of the first unit that has sheets.
    expect(short(needsOf(kid(), units)).slice(0, 3)).toEqual(["U05:C", "U05:T1", "U05:P1"]);
  });

  test("the first print for 15 new students: 13 papers each, Rs 1,365", () => {
    const kids = Array.from({ length: 15 }, (_, i) => kid({ id: `k${i}`, name: `Student ${i}` }));
    const list = printList(kids, [unit(4)], none, none);
    expect(list.map((l) => `${l.k}${l.s || ""}×${l.n}`)).toEqual(["T1×15", "T2×15", "T3×15", "T4×15", "C×15", "P1×15", "P2×15", "P3×15", "P4×15"]);
    expect(costOfList(list, 7)).toEqual({ copies: 135, papers: 195, pages: 390, rs: 1365 });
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
    expect(short(needsOf(kid({ grade: 8, pace: 1 }), units))).toEqual(["U01:C", "U01:T1", "U01:P1", "U01:T2"]);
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
    const n = () => 3;
    const at = (u: string, k: "T" | "P" | "C" | "U" | "N", s = 0) => ({ u, k, s });
    const names = (x: { u: string; k: string; s: number }[]) => x.map((r) => `${r.u}:${r.k}${r.s || ""}`);
    expect(names(sheetsBetween(at("a", "T", 1), at("a", "P", 2), n))).toEqual(["a:T1", "a:P1", "a:T2"]);
    expect(names(sheetsBetween(at("a", "P", 3), at("b", "T", 2), n))).toEqual(["a:P3", "a:U", "b:C", "b:T1", "b:P1"]);
    expect(names(sheetsBetween(at("a", "P", 3), at("a", "N"), n))).toEqual(["a:P3", "a:U"]);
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

/** Plain padded base64, as the chat sends a part. */
const b64 = (b: Uint8Array) => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};
const enc = (s: string) => new TextEncoder().encode(s);
const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
const ID = "TestSheetsLink12";
const KEY = new Uint8Array(32).map((_, i) => (i * 11 + 5) & 255);
let seq = 0;
const nonce = () => sha256(enc(`sheets nonce ${++seq}`)).subarray(0, 16);
const DAY = 86_400_000;

describe("the sheets on the server", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let u05: Id<"units">;
  let u06: Id<"units">;
  let sent = 0;

  const tell = async (req: Record<string, unknown>) => {
    const r = await raw.mutation(api.link.tell, { id: ID, box: seal(KEY, nonce(), JSON.stringify({ t: ++sent, ...req })) });
    const o = r.box ? unseal(KEY, r.box) : null;
    return o ? (JSON.parse(o.words) as Record<string, any>) : null;
  };
  const ask = async (req: Record<string, unknown>) => {
    const r = await raw.query(api.link.ask, { id: ID, box: seal(KEY, nonce(), JSON.stringify({ t: sent, ...req })) });
    const o = r.box ? unseal(KEY, r.box) : null;
    return o ? (JSON.parse(o.words) as Record<string, any>) : null;
  };
  const run = () => raw.finishAllScheduledFunctions(vi.runAllTimers);
  /** One file, in parts of `size` bytes, then the store action. */
  const file = async (unitId: Id<"units">, version: number, k: string, s: number, bytes: Uint8Array, over: { pages?: number; sha?: string; size?: number } = {}) => {
    const size = over.size ?? 600_000;
    const parts = Math.ceil(bytes.length / size);
    let last: Record<string, any> | null = null;
    for (let i = 0; i < parts; i++) {
      const piece = bytes.subarray(i * size, (i + 1) * size);
      last = await tell({ op: "sheets", unitId, version, kind: k, skill: s, part: i, parts, n: piece.length, b64: b64(piece), pages: over.pages ?? KIND_PAGES[k as SheetKind] ?? 4, bytes: bytes.length, sha: over.sha ?? hex(sha256(bytes)) });
      if (!last?.ok) return last;
    }
    await run();
    return last;
  };
  /** Its teaching stages on the T page (put straight in: tests/teachStages.test.ts saves them through the link). */
  const stages = (unitId: Id<"units">, plan: TeachPlan) =>
    raw.run(async (ctx) => {
      for (const table of ["teachPlans", "teachStages"] as const) {
        const had = await ctx.db.query(table).withIndex("by_unit", (q) => q.eq("unitId", unitId)).first();
        if (had) await ctx.db.delete(had._id);
      }
      await ctx.db.insert("teachPlans", { unitId, plan });
      await ctx.db.insert("teachStages", { unitId, skills: plan.skills.length, types: plan.skills.reduce((a, x) => a + x.types.length, 0), by: "Test", updatedAt: 1 });
    });
  /** A made-up unit's whole set through the link. */
  const send = async (unitId: Id<"units">, key: string, unit: { grade: number; code: string }, types: number[], version = 1) => {
    const plan = plainPlan(types);
    await stages(unitId, plan);
    const r = await tell({ op: "sheets", unitId, plan: sheetsFor(key, plan, version) });
    if (!r?.ok) return r;
    for (const x of sheetsOf(types.length)) await file(unitId, version, x.k, x.s, await madeUpSheet(unit, x.k, x.s, version));
    return r;
  };
  const kid = (name: string, over: Partial<Doc<"students">> = {}) =>
    raw.run((ctx) => ctx.db.insert("students", { name, archived: false, present: false, grade: 7, term: 1, stage: "master", idleMs: 0, sheet: true, ...over }));
  /** He came to class on this day (a Sri Lanka day, 4 pm). */
  const came = (studentId: Id<"students">, daysAgo = 0) =>
    raw.run(async (ctx) => {
      const inAt = Date.now() - daysAgo * DAY;
      await ctx.db.insert("attendance", { studentId, day: slDay(inAt), inAt, outAt: inAt + 2 * 3_600_000 });
    });
  /** The next sheet he gets is this one: put right on the Halls page from his folder (one tap here until 1 Jan 2027). */
  let puts = 0;
  const next = (sid: Id<"students">, u: Id<"units">, k: "T" | "P" | "C" | "N", s: number) =>
    t.mutation(api.halls.tap, {
      sid,
      id: `put-right-${++puts}`,
      o: "put",
      put:
        k === "P" ? { u, k: "S", s, p: "door" }
        : k === "N" ? { u, k: "U", s: 0, p: "desk" }
        : { u, k: k === "T" && s > 1 ? "S" : "C", s: k === "T" ? s - 1 : 0, p: "desk", to: { u, k, s } },
    });
  const page = () => t.query(api.sheets.print, {});
  /** The list as the page makes it (the page's own sums: src/printData.ts). */
  const list = async () => listOf(await page());
  const short = (lines: { k: string; s: number; n: number }[]) => lines.filter((l) => l.n > 0).map((l) => `${l.k}${l.s || ""}×${l.n}`).join(" ");
  const asked = (lines: Awaited<ReturnType<typeof list>>) => lines.filter((l) => l.n > 0).map((l) => ({ u: l.u.u as Id<"units">, k: l.k, s: l.s, n: l.n }));

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse("2027-01-15T12:30:00Z")); // 6 pm in Sri Lanka, after class
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    const unit = (key: string) => raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", key)).first())!._id);
    u05 = await unit("G7-U05");
    u06 = await unit("G7-U06");
    await t.mutation(api.link.open, { id: ID, key: toB64(KEY) });
    sent = Date.now();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("all or nothing: the version is the unit's only once its plan and every file are in", async () => {
    expect((await ask({ op: "sheets", unitId: u05 }))?.stages).toBeNull();
    // No stages on the T page: no sheets.
    expect((await tell({ op: "sheets", unitId: u05, plan: sheetsFor("G7-U05", plainPlan([1, 2])) }))?.error).toMatch(/teaching stages come first/);
    const plan = plainPlan([1, 2]);
    await stages(u05, plan);
    // A file before its plan is refused.
    const t1 = await madeUpSheet(U5, "T", 1);
    expect((await file(u05, 1, "T", 1, t1))?.error).toMatch(/send version 1's sheets\.json first/);
    // A wrong plan is refused whole, with every reason.
    const wrong = sheetsFor("G7-U05", plan);
    wrong.skills[1].front.pop();
    wrong.test.pop();
    const no = await tell({ op: "sheets", unitId: u05, plan: wrong });
    expect(no?.ok).toBe(false);
    expect(no?.problems).toHaveLength(2);
    expect(await t.query(api.sheets.list, { unitId: u05 })).toBeNull();

    const yes = await tell({ op: "sheets", unitId: u05, plan: sheetsFor("G7-U05", plan) });
    expect(yes?.saved).toMatchObject({ unit: "G7-U05", version: 1, skills: 2, live: false });
    expect(yes?.saved.missing).toHaveLength(9);
    // One file cut in three parts; the last part has it checked and stored.
    const cut = await file(u05, 1, "T", 1, t1, { size: Math.ceil(t1.length / 3) });
    expect(cut?.saved).toMatchObject({ sheet: "7·05·1 T1", part: 2, of: 3, storing: true });
    let mid = await t.query(api.sheets.list, { unitId: u05 });
    expect(mid).toMatchObject({ v: 0, files: [], next: { v: 1, here: 1, of: 9 } });
    expect(mid?.next?.missing[0]).toBe("7·05·1 P1");
    // Nothing is to be opened or printed yet.
    expect(await t.query(api.sheets.url, { unitId: u05, k: "T", s: 1 })).toBeNull();
    expect((await page()).units).toEqual([]);
    for (const x of sheetsOf(2)) if (!(x.k === "T" && x.s === 1)) await file(u05, 1, x.k, x.s, await madeUpSheet(U5, x.k, x.s));
    mid = await t.query(api.sheets.list, { unitId: u05 });
    expect(mid).toMatchObject({ v: 1, next: null });
    expect(mid?.files.map((f) => f.name).sort()).toEqual(["7·05 C1", "7·05 E1", "7·05 KH1", "7·05 KR1", "7·05 U1", "7·05·1 P1", "7·05·1 T1", "7·05·2 P1", "7·05·2 T1"]);
    // Read back: the same sha, nothing on its way, no part left over.
    const back = await ask({ op: "sheets", unitId: u05 });
    expect(back?.live.files.find((f: any) => f.k === "T" && f.s === 1).sha).toBe(hex(sha256(t1)));
    expect(back?.coming).toEqual([]);
    expect(back?.next).toBeNull();
    const at = await t.query(api.sheets.url, { unitId: u05, k: "T", s: 1 });
    expect(at).toMatchObject({ name: "G7_U05_1_T1.pdf", pages: 4 });
    expect(await raw.run(async (ctx) => (await ctx.db.query("sheetParts").collect()).length + (await ctx.db.query("sheetJobs").collect()).length)).toBe(0);
    // The books list says which units have sheets.
    expect((await ask({ op: "books" }))?.units.find((u: any) => u.key === "G7-U05").sheets).toBe(1);
  }, 60_000);

  test("a file that is not what it says is refused, in words, and can be sent again", async () => {
    await send(u05, "G7-U05", U5, [1]);
    const plan = plainPlan([1]);
    await tell({ op: "sheets", unitId: u05, plan: sheetsFor("G7-U05", plan, 2) });
    const failed = async () => (await ask({ op: "sheets", unitId: u05 }))?.coming.map((c: any) => `${c.k}: ${c.err}`);
    // A theory sheet of 3 pages, landscape pages, other bytes than promised, no PDF at all.
    expect((await file(u05, 2, "T", 1, await madeUpSheet(U5, "T", 1, 2, 3), { pages: 3 }))?.error).toMatch(/A theory sheet has 4 pages, not 3/);
    await file(u05, 2, "T", 1, await madeUpSheet(U5, "T", 1, 2, 3));
    expect(await failed()).toEqual(["T: it has 3 pages, not the 4 it was said to have"]);
    await file(u05, 2, "T", 1, await madeUpSheet(U5, "T", 1, 2, 4, [842, 595]));
    expect((await failed())[0]).toMatch(/page 1 is 297 × 210 mm, not an upright A4/);
    await file(u05, 2, "T", 1, await madeUpSheet(U5, "T", 1, 2), { sha: "f".repeat(64) });
    expect((await failed())[0]).toMatch(/sha256 is not the one part 0 promised/);
    await file(u05, 2, "T", 1, enc("%PDF-1.7 only its first letters"));
    expect((await failed())[0]).toMatch(/can't open/);
    // All that time the version in use stayed whole.
    expect(await t.query(api.sheets.list, { unitId: u05 })).toMatchObject({ v: 1, next: { v: 2, here: 0, of: 7 } });
    await file(u05, 2, "T", 1, await madeUpSheet(U5, "T", 1, 2));
    expect(await failed()).toEqual([]);
    expect(await t.query(api.sheets.list, { unitId: u05 })).toMatchObject({ v: 1, next: { v: 2, here: 1 } });
  }, 60_000);

  test("a new version takes the old one's place whole: its files leave the storage; a lower number and a printed one are refused", async () => {
    await send(u05, "G7-U05", U5, [1]);
    const stored = () => raw.run(async (ctx) => (await ctx.db.system.query("_storage").collect()).length);
    expect(await stored()).toBe(7);
    // The same number again while nothing of it is on paper: put right in place.
    await send(u05, "G7-U05", U5, [1]);
    expect(await stored()).toBe(7);
    await send(u05, "G7-U05", U5, [1], 2);
    expect(await stored()).toBe(7);
    expect(await t.query(api.sheets.list, { unitId: u05 })).toMatchObject({ v: 2, next: null });
    expect(await raw.run(async (ctx) => (await ctx.db.query("sheetPlans").collect()).map((p) => p.v))).toEqual([2]);
    expect((await send(u05, "G7-U05", U5, [1], 1))?.error).toMatch(/has version 2 already/);
    // Printed: a changed sheet needs a new number, also after the sheets were taken off.
    await t.mutation(api.sheets.printed, { items: [{ u: u05, k: "T", s: 1, n: 3 }] });
    expect((await send(u05, "G7-U05", U5, [1], 2))?.error).toMatch(/Copies of version 2 are printed: a changed sheet is version 3/);
    await t.mutation(api.sheets.drop, { unitId: u05 });
    expect(await stored()).toBe(0);
    expect(await t.query(api.sheets.list, { unitId: u05 })).toBeNull();
    expect((await send(u05, "G7-U05", U5, [1], 2))?.error).toMatch(/a changed sheet is version 3/);
    expect((await send(u05, "G7-U05", U5, [1], 3))?.ok).toBe(true);
    // The old copies: said, and thrown away with one tap.
    let p = await page();
    expect(p.rack.map((r) => [r.k, r.v, r.have])).toEqual([["T", 2, 3]]);
    expect(await t.mutation(api.sheets.throwAway, { u: u05 })).toBe(3);
    p = await page();
    expect(p.rack.map((r) => r.have)).toEqual([0]);
    // A new version starts at none.
    expect(short(await list())).toBe("");
  }, 60_000);

  test("a version in use: its questions and answers, a row a skill for the halls; the version before stays (a student may hold its sheet); off the app, all go", async () => {
    await send(u05, "G7-U05", U5, [2, 1]);
    const rows = () => raw.run(async (ctx) => (await ctx.db.query("sheetSkills").collect()).map((r) => `${r.v} ${r.k}${r.s || ""}`));
    expect(await rows()).toEqual(["1 S1", "1 S2", "1 C", "1 U"]);
    const plan = sheetsFor("G7-U05", plainPlan([2, 1]));
    expect(await t.query(api.halls.paper, { u: u05, v: 1, k: "S", s: 2 })).toEqual({ k: "S", d: plan.skills[1] });
    expect(await t.query(api.halls.paper, { u: u05, v: 1, k: "C", s: 0 })).toEqual({ k: "C", d: plan.check });
    for (const v of [2, 3, 4]) await send(u05, "G7-U05", U5, [2, 1], v);
    expect([...new Set((await rows()).map((x) => x[0]))]).toEqual(["2", "3", "4"]);
    // A unit that came in before these rows existed: read out of its whole plan.
    await raw.run(async (ctx) => {
      for (const r of await ctx.db.query("sheetSkills").collect()) await ctx.db.delete(r._id);
    });
    expect(await t.query(api.halls.paper, { u: u05, v: 4, k: "S", s: 1 })).toMatchObject({ k: "S", d: { ta: plan.skills[0].ta } });
    await send(u05, "G7-U05", U5, [2, 1], 5);
    await t.mutation(api.sheets.drop, { unitId: u05 });
    expect(await rows()).toEqual([]);
    expect(await t.query(api.halls.paper, { u: u05, v: 5, k: "S", s: 1 })).toBeNull();
  }, 60_000);

  test("printed while the same number was on its way in again: the printed one stays", async () => {
    await send(u05, "G7-U05", U5, [1]);
    const plan = plainPlan([1]);
    await tell({ op: "sheets", unitId: u05, plan: sheetsFor("G7-U05", plan) });
    const was = (await ask({ op: "sheets", unitId: u05 }))?.live.files.map((f: any) => f.sha);
    await t.mutation(api.sheets.printed, { items: [{ u: u05, k: "P", s: 1, n: 2 }] });
    for (const x of sheetsOf(1)) await file(u05, 1, x.k, x.s, await madeUpSheet({ grade: 7, code: "U09" }, x.k, x.s));
    const now = await ask({ op: "sheets", unitId: u05 });
    expect(now?.next).toBeNull();
    expect(now?.live.files.map((f: any) => f.sha)).toEqual(was);
    // Taken back (never printed after all): that number is free again.
    const last = (await page()).last[0];
    await t.mutation(api.sheets.unprint, { id: last.id });
    expect((await tell({ op: "sheets", unitId: u05, plan: sheetsFor("G7-U05", plan) }))?.ok).toBe(true);
  }, 60_000);

  test("the chat's tool (scripts/sheets.ts): checked here first, sent whole, read back the same; stopped half way it goes on; the same again sends nothing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sheets-"));
    try {
      const plan = plainPlan([2, 1]);
      await stages(u05, plan);
      const write = async (version: number, over: Partial<Record<string, Uint8Array>> = {}) => {
        rmSync(join(dir, "each"), { recursive: true, force: true });
        mkdirSync(join(dir, "each"));
        writeFileSync(join(dir, "sheets.json"), JSON.stringify(sheetsFor("G7-U05", plan, version)));
        for (const r of sheetsOf(2)) {
          const name = `7-05${r.s ? `-${r.s}` : ""} ${r.k}${version}.pdf`; // as the sheets' tool names them
          writeFileSync(join(dir, "each", name), over[name] ?? (await madeUpSheet(U5, r.k, r.s, version)));
        }
        // The books he reads lie beside them: never taken for a sheet.
        writeFileSync(join(dir, `G7-U05 Theory sheets T${version}.pdf`), await madeUpSheet(U5, "T", 1, version, 8));
      };
      let trips = 0;
      let cut = Infinity;
      const ex = async (reqs: { name: string; fn: "ask" | "tell"; req: Record<string, unknown> }[]) => {
        const out: Record<string, Record<string, any>> = {};
        for (const r of reqs) {
          if (r.fn === "tell" && --cut < 0) throw new Error("the line went dead");
          out[r.name] = (r.fn === "tell" ? await tell(r.req) : await ask(r.req)) ?? { ok: false, error: "nothing" };
          if (r.fn === "tell") trips++;
          await run(); // each file stored before the next: the test's database can't store two at the same instant
        }
        return out;
      };
      const said: string[] = [];
      const o = { ex: ex as never, log: (x: string) => void said.push(x) };
      // Wrong in three ways: said all at once, nothing sent.
      await write(1, { "7-05-2 P1.pdf": await madeUpSheet(U5, "P", 2, 1, 3) });
      rmSync(join(dir, "each", "7-05 KR1.pdf"));
      writeFileSync(join(dir, "each", "7-05 E2.pdf"), await madeUpSheet(U5, "E", 0, 2));
      expect(await shipSheets("G7-U05", dir, o)).toBe(false);
      expect(said.at(-1)).toMatch(/NOT SENT: 3 wrong/);
      expect(said.at(-1)).toContain("7·05·2 P1: a practice sheet has 2 pages, not 3.");
      expect(said.at(-1)).toContain("7-05 E2.pdf is version 2; sheets.json is version 1.");
      expect(said.at(-1)).toContain("No PDF of 7·05 KR1.");
      expect(trips).toBe(0);
      // Right; the line dies after the plan and three files; the next run sends only the rest.
      await write(1);
      expect(await shipSheets("G7-U05", dir, { ...o, dry: true })).toBe(true);
      expect(trips).toBe(0);
      cut = 4;
      await expect(shipSheets("G7-U05", dir, o)).rejects.toThrow(/line went dead/);
      expect(await t.query(api.sheets.list, { unitId: u05 })).toMatchObject({ v: 0, next: { here: 3, of: 9 } });
      cut = Infinity;
      trips = 0;
      expect(await shipSheets("G7-U05", dir, o)).toBe(true);
      expect(said).toContain("3 files are there from before; 6 to send");
      expect(trips).toBe(7); // the plan and six files
      expect(said.at(-1)).toMatch(/version 1 IN THE APP, read back the same: 2 skills, 9 files/);
      // Again: nothing goes twice. A lower number, or a changed sheet under a printed number: refused here already.
      trips = 0;
      expect(await shipSheets("G7-U05", dir, o)).toBe(true);
      expect(said.at(-1)).toMatch(/IN THE APP already, the same/);
      await t.mutation(api.sheets.printed, { items: [{ u: u05, k: "T", s: 1, n: 1 }] });
      await write(1, { "7-05-1 T1.pdf": await madeUpSheet({ grade: 7, code: "U09" }, "T", 1) });
      expect(await shipSheets("G7-U05", dir, o)).toBe(false);
      expect(said.at(-1)).toMatch(/Copies of version 1 are printed: a changed sheet is version 2/);
      expect(trips).toBe(0);
      await write(2);
      expect(await shipSheets("G7-U05", dir, o)).toBe(true);
      await write(1);
      expect(await shipSheets("G7-U05", dir, o)).toBe(false);
      expect(said.at(-1)).toMatch(/The app has version 2: this one is version 1/);
      await whatIs("G7-U05", o);
      expect(said.at(-1)).toBe("G7-U05: version 2 in use, 2 skills, 9 files");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  test("the sheet he gets next: how fast he is, what left the racks; a wrong place put right", async () => {
    await send(u05, "G7-U05", U5, [1, 1, 1]);
    const kumar = await kid("Kumar");
    await came(kumar, 0);
    await t.mutation(api.sheets.printed, { items: ["C0", "T1", "P1", "T2", "P2", "T3", "P3"].map((x) => ({ u: u05, k: x[0] as "T", s: Number(x[1]), n: 2 })) });
    const have = async () => (await page()).rack.sort((a, b) => a.s - b.s || (a.k < b.k ? 1 : -1)).map((r) => `${r.k}${r.s || ""}:${r.have}`).join(" ");
    const him = async () => (await page()).kids[0];
    expect(await him()).toMatchObject({ name: "Kumar", at: null, pace: 6, done: false, counted: true });
    // New: the skill check and 6 + 2 sheets; the unit has six, then its test: that one is not in the racks.
    expect(short(await list())).toBe("U×1");
    // His first class: he got the check, T1, P1 and stopped at T2.
    vi.setSystemTime(Date.now() + 60_000);
    await next(kumar, u05, "T", 2);
    expect(await him()).toMatchObject({ at: { u: u05, k: "T", s: 2 }, pace: 6, done: true });
    expect(await have()).toBe("C:1 T1:1 P1:1 T2:2 P2:2 T3:2 P3:2");
    // Wrong: the right one takes its place, the racks follow.
    await next(kumar, u05, "P", 1);
    expect(await have()).toBe("C:1 T1:1 P1:2 T2:2 P2:2 T3:2 P3:2");
    expect(await him()).toMatchObject({ at: { k: "P", s: 1 }, done: true });

    // Two classes later (they ran on paper): 4 sheets in 2 classes = 2 a class.
    vi.setSystemTime(Date.now() + 5 * DAY);
    await came(kumar, 2);
    await came(kumar, 0);
    expect(await him()).toMatchObject({ done: false });
    await next(kumar, u05, "P", 3);
    expect(await him()).toMatchObject({ at: { k: "P", s: 3 }, pace: 2, done: true });
    expect(await have()).toBe("C:1 T1:1 P1:1 T2:1 P2:1 T3:1 P3:2");
    const steps = await raw.run((ctx) => ctx.db.query("sheetSteps").collect());
    expect(steps.map((x) => [x.k, x.s, x.n ?? null, x.c ?? null])).toEqual([["P", 1, null, null], ["P", 3, 4, 2]]);
    // Finished: the next unit.
    vi.setSystemTime(Date.now() + 2 * DAY);
    await came(kumar, 0);
    await next(kumar, u05, "N", 0);
    expect(await him()).toMatchObject({ at: { u: u05, k: "N" }, had: [u05] });
    // A sheet of no unit in the app, a skill that isn't there: refused.
    await expect(next(kumar, u06, "T", 1)).rejects.toThrow(/that unit has no sheets in the app/);
    await expect(next(kumar, u05, "T", 4)).rejects.toThrow(/which sheet does he get next/);
    // Not in this class: refused.
    const other = await kid("Mala", { sheet: undefined });
    await expect(next(other, u05, "T", 1)).rejects.toThrow(/not in the class of two halls/);
  }, 60_000);

  test("the shop's file: the right pages in the right order, all copies of a sheet together; sent, printed, and tomorrow only what is missing", async () => {
    await send(u05, "G7-U05", U5, [1, 1, 1, 1, 1]);
    const kids = [];
    for (let i = 0; i < 15; i++) kids.push(await kid(`Student ${String.fromCharCode(65 + i)}`));
    for (const k of kids) await came(k);
    const first = await list();
    expect(short(first)).toBe("T1×15 T2×15 T3×15 T4×15 C×15 P1×15 P2×15 P3×15 P4×15");
    // The phone sends its list in any order: the file is in the racks' order.
    const id = await t.mutation(api.sheets.makePrint, { items: asked(first).reverse() });
    expect(await t.query(api.sheets.printFile, { id })).toMatchObject({ state: "making", url: null });
    await run();
    const made = await t.query(api.sheets.printFile, { id });
    expect(made).toMatchObject({ state: "ready", err: null, pages: 390, papers: 195, rs: 1365, name: "ARISTORA_Sheets_2027-01-15" });
    const bytes = new Uint8Array(
      await raw.run(async (ctx) => {
        const p = (await ctx.db.query("sheetPrints").collect())[0];
        return await (await ctx.storage.get(p.file!))!.arrayBuffer();
      }),
    );
    const doc = await PDFDocument.load(bytes, { parseSpeed: ParseSpeeds.Fastest });
    const pages = doc.getPages().map((p) => pageOf(p.getSize()));
    const want = ["T1", "T2", "T3", "T4", "C", "P1", "P2", "P3", "P4"].flatMap((x) => Array.from({ length: 15 }, () => (x[0] === "T" ? [1, 2, 3, 4] : [1, 2]).map((n) => `${x} p${n}`)).flat());
    expect(pages).toEqual(want);
    // Fifteen copies weigh about as much as one.
    expect(bytes.length).toBeLessThan(120_000);

    // Sent to the shop: nothing is asked twice. Not printed after all: asked again.
    await t.mutation(api.sheets.sent, { id });
    expect(short(await list())).toBe("");
    expect((await page()).shop).toMatchObject([{ copies: 135, papers: 195, rs: 1365, file: true }]);
    await t.mutation(api.sheets.notPrinted, { id });
    expect(short(await list())).toBe(short(first));

    const id2 = await t.mutation(api.sheets.makePrint, { items: asked(first) });
    await run();
    await t.mutation(api.sheets.sent, { id: id2 });
    await t.mutation(api.sheets.printed, { id: id2 });
    await expect(t.mutation(api.sheets.printed, { id: id2 })).rejects.toThrow(/in the racks already/);
    expect(short(await list())).toBe("");
    const cash = await raw.run((ctx) => ctx.db.query("cash").collect());
    expect(cash).toMatchObject([{ k: "print", a: 1365, copies: 135, papers: 195 }]);

    // The next class: half do 2 skills, half 1; two were away. Tomorrow's list asks only for what the racks lack.
    vi.setSystemTime(Date.now() + 2 * DAY);
    for (const k of kids.slice(0, 13)) await came(k);
    for (const [i, k] of kids.slice(0, 13).entries()) await next(k, u05, "T", i < 7 ? 3 : 2);
    // By hand, 6 + 2 sheets each: seven at T3 need T3 to P5 and the unit test after it, six at T2 need T2 to P5 (their eight
    // are full), two are still at the start. The racks hold T1 2, T2 8, T3 15, T4 15, C 2, P1 2, P2 8, P3 15, P4 15: enough.
    expect(short(await list())).toBe("T5×13 P5×13 U×7");
    // Undo: a print taken back goes back to the shop's card, its cost leaves the books.
    const last = (await page()).last[0];
    expect(last).toMatchObject({ copies: 135, mine: true });
    await t.mutation(api.sheets.unprint, { id: last.id });
    expect(await raw.run((ctx) => ctx.db.query("cash").collect())).toEqual([]);
    expect((await page()).shop).toHaveLength(1);
  }, 90_000);

  test("Printed forgotten: the class uses the copies, and the next list, the racks and the bill are right all the same, whenever he taps it", async () => {
    await send(u05, "G7-U05", U5, [1, 1, 1]);
    const [a, b] = [await kid("Asha"), await kid("Bala")];
    // Both new: check, T1 to P3, unit test: 8 sheets each, sent to the shop the day before the class.
    const first = await list();
    expect(short(first)).toBe("T1×2 T2×2 T3×2 C×2 P1×2 P2×2 P3×2 U×2");
    const id = await t.mutation(api.sheets.makePrint, { items: asked(first) });
    await run();
    await t.mutation(api.sheets.sent, { id });
    vi.setSystemTime(Date.now() + DAY);
    for (const k of [a, b]) await came(k);
    vi.setSystemTime(Date.now() + 2 * 3_600_000);
    // After the class (it ran on paper) each is put right from his folder; Printed is not tapped.
    await next(a, u05, "T", 3);
    await next(b, u05, "P", 2);
    const left = async () => (await page()).shop[0].items.map((x) => `${x.k}${x.s || ""}:${x.n - (x.t ?? 0)}`).join(" ");
    expect(await left()).toBe("T1:0 T2:0 T3:2 C:0 P1:0 P2:1 P3:2 U:2");
    // Nobody lacks a sheet: Asha T3 P3 U, Bala P2 T3 P3 U. The shop's copies that are still there cover them, no more.
    const now = await list();
    expect(now.map((l) => `${l.k}${l.s || ""}:${l.who.length}/${l.coming}/${l.n}`)).toEqual(["T3:2/2/0", "P2:1/1/0", "P3:2/2/0", "U:2/2/0"]);
    // A wrong tap put right, still before Printed: the copies go back to the shop's.
    await next(b, u05, "T", 2);
    expect(await left()).toBe("T1:0 T2:1 T3:2 C:0 P1:0 P2:1 P3:2 U:2");
    await next(b, u05, "P", 2);
    // Printed at last: only what is really left goes into the racks, the whole bill into the books.
    await t.mutation(api.sheets.printed, { id });
    const racks = async () => (await page()).rack.map((r) => `${r.k}${r.s || ""}:${r.have}`).sort().join(" ");
    expect(await racks()).toBe("C:0 P1:0 P2:1 P3:2 T1:0 T2:0 T3:2 U:2");
    expect(await raw.run((ctx) => ctx.db.query("cash").collect())).toMatchObject([{ a: 15 * 7 + 7 * 7, copies: 16 }].map((x) => ({ ...x, a: 22 * 7 })));
    // Put right after Printed: the copy goes back into the rack. Printed taken back: as it was at the shop.
    await next(b, u05, "T", 2);
    expect(await racks()).toBe("C:0 P1:0 P2:1 P3:2 T1:0 T2:1 T3:2 U:2");
    await next(b, u05, "P", 2);
    await t.mutation(api.sheets.unprint, { id });
    expect(await left()).toBe("T1:0 T2:0 T3:2 C:0 P1:0 P2:1 P3:2 U:2");
    // A file sent after the class can't be where he got his sheets from.
    await t.mutation(api.sheets.notPrinted, { id });
    const id2 = await t.mutation(api.sheets.makePrint, { items: [{ u: u05, k: "T", s: 1, n: 5 }] });
    await run();
    await t.mutation(api.sheets.sent, { id: id2 });
    await next(a, u05, "P", 3);
    expect((await page()).shop[0].items.map((x) => x.t ?? 0)).toEqual([0]);
  }, 60_000);

  test("before the first class nobody has a folder: a day before the tick, or before any sheet, was a class of the old kind", async () => {
    await send(u05, "G7-U05", U5, [1]);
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
    const id = await t.mutation(api.sheets.makePrint, { items: asked(await list()) });
    await run();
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
    await send(u05, "G7-U05", U5, [1]);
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
    await send(u05, "G7-U05", U5, [1]);
    await came(await kid("Before the holidays"), 40);
    await came(await kid("Left in September"), 110);
    await kid("Starts next week");
    expect((await page()).kids.map((k) => [k.name, k.counted])).toEqual([["Before the holidays", true], ["Left in September", false], ["Starts next week", true]]);
  }, 60_000);

  test("a sign-in taken back after his sheet, a sheet before he ever came: the next one still takes its place; begun in the middle: one class's sheets leave the racks", async () => {
    await send(u05, "G7-U05", U5, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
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
    await next(n, u05, "C", 0);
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
    await send(u05, "G7-U05", U5, [1, 1]);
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
    await send(u05, "G7-U05", U5, [1]);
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

  test("every night the print files older than a day go, never a print's record; an upload nobody finished goes after a week", async () => {
    await send(u05, "G7-U05", U5, [1]);
    const items = [{ u: u05, k: "T" as const, s: 1, n: 2 }];
    const ids = [];
    for (let i = 0; i < 3; i++) {
      ids.push(await t.mutation(api.sheets.makePrint, { items }));
      await run(); // one after another: the test's database can't store two files at the same instant
    }
    await t.mutation(api.sheets.sent, { id: ids[1] });
    await t.mutation(api.sheets.sent, { id: ids[2] });
    await t.mutation(api.sheets.printed, { id: ids[2] });
    await tell({ op: "sheets", unitId: u05, plan: sheetsFor("G7-U05", plainPlan([1]), 2) });
    const b = await madeUpSheet(U5, "T", 1, 2);
    await tell({ op: "sheets", unitId: u05, version: 2, kind: "T", skill: 1, part: 0, parts: 2, n: 1000, b64: b64(b.subarray(0, 1000)), pages: 4, bytes: b.length, sha: hex(sha256(b)) });
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(0);
    vi.setSystemTime(Date.now() + DAY + 60_000);
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(3);
    const left = await raw.run((ctx) => ctx.db.query("sheetPrints").collect());
    expect(left.map((p) => [p.state, !!p.file])).toEqual([["sent", false], ["printed", false]]);
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(0);
    vi.setSystemTime(Date.now() + 7 * DAY);
    expect(await raw.mutation(internal.sheets.sweep, {})).toBe(1);
    expect(await raw.run(async (ctx) => (await ctx.db.query("sheetParts").collect()).length)).toBe(0);
  }, 60_000);

  test("who may: the Print page needs Money, the T page's sheets Books, taking them off and the tick their own; nobody else", async () => {
    await send(u05, "G7-U05", U5, [1]);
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
    await expect(m.query(api.sheets.list, { unitId: u05 })).rejects.toThrow();
    await expect(b.query(api.sheets.list, { unitId: u05 })).resolves.toMatchObject({ v: 1 });
    for (const who of [b, n]) {
      await expect(who.query(api.sheets.print, {})).rejects.toThrow();
      await expect(who.mutation(api.sheets.makePrint, { items: [{ u: u05, k: "T", s: 1, n: 1 }] })).rejects.toThrow();
      await expect(who.mutation(api.sheets.printed, { items: [{ u: u05, k: "T", s: 1, n: 1 }] })).rejects.toThrow();
      await expect(who.mutation(api.sheets.count, { items: [{ u: u05, k: "T", s: 1, n: 1 }] })).rejects.toThrow();
      await expect(who.mutation(api.sheets.throwAway, { u: u05 })).rejects.toThrow();
      await expect(who.mutation(api.sheets.setClass, { studentIds: [a], on: false })).rejects.toThrow();
      await expect(who.mutation(api.sheets.drop, { unitId: u05 })).rejects.toThrow();
    }
    await expect(n.query(api.sheets.url, { unitId: u05, k: "T", s: 1 })).rejects.toThrow();
    await expect(m.mutation(api.sheets.drop, { unitId: u05 })).rejects.toThrow();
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
