// The theory sheets and the interview card (31 Dec 2026, the founder: "whatever I change I can download or edit"): what a sheet must have
// so that a student can learn from it alone (convex/lib/theory.ts), what a chat may save and what it may never write over
// (convex/theory.ts through convex/link.ts), his changes and their undo. Made-up sheets only (the repo is public).
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { seal, sha256, toB64, unseal } from "../convex/lib/seal";
import { blanks, glued, changeAt, filled, pieceAt, roomOf, sheetProblems, sheetTextProblem, theoryProblems, type TheoryOf, type TheoryPlan, type TheorySkill } from "../convex/lib/theory";
import schema from "../convex/schema";
import { addPerson, asOwner, asPhone } from "./helpers";
import { plainPlan } from "./sheetsPlan";
import { FIG, madeUpSheet } from "./theoryPlan";

const of = (n: number): TheoryOf => ({ ta: "திறன்", en: "A skill", types: Array.from({ length: n }, (_, i) => ({ ta: `வகை ${i + 1}`, en: `Type ${i + 1}` })) });
const with_ = (f: (s: TheorySkill) => void, types = 2) => {
  const s = madeUpSheet(types);
  f(s);
  return sheetProblems(s, 3, of(types)).join(" ");
};

describe("a box holds its answer", () => {
  test("the paper gets an empty box, the fold gets the answer: maths as maths, a word as a word, in order", () => {
    expect(blanks("$[9]^[2]$ : [பத்தின்] வலு")).toEqual({ show: "$[ ]^[ ]$ : \uE000 வலு", answers: ["$9$", "$2$", "பத்தின்"], size: [1, 1, 4] });
    // A matrix's brackets are not a box; an empty box stays an empty box.
    expect(blanks("$[[1, 2; 3, 4]] + [ ]$").answers).toEqual([""]);
    expect(blanks("$[3^2 × 2]$").answers).toEqual(["$3^2 × 2$"]);
    expect(filled("$4^2 = [16]$ [பெரியது]")).toBe("$4^2 = 16$ பெரியது");
    expect(sheetTextProblem("$[7]$ : [சொல்]")).toBe("");
    expect(sheetTextProblem("$[7$")).toMatch(/never closes/);
  });
  test("a ladder's and a column sum's boxes are numbers, with no dollars round them; a word beside them stays a word", () => {
    const t = "$49$ ஐ வகுக்க: [ஏழு]\n@ladder 7:49 7:[7] :1\n@sum 47 | + [38] | = 85";
    expect(blanks(t)).toEqual({ show: "$49$ ஐ வகுக்க: \uE000\n@ladder 7:49 7:[ ] :1\n@sum 47 | + [ ] | = 85", answers: ["ஏழு", "$7$", "$38$"], size: [2, 1, 2] });
    expect(sheetTextProblem(t)).toBe("");
    expect(blanks("@ladder 2:[8] 2:4 2:2 :1").answers).toEqual(["$8$"]);
    // A table's cells are words, unless they say they are maths.
    expect(blanks("@table a|b // [சொல்]|$[5]$").answers).toEqual(["சொல்", "$5$"]);
  });
  test("the \"why\" may say which stop holds the reason: one of this sheet's", () => {
    const stops = madeUpSheet(2).types.reduce((a, x) => a + x.stops.length, 0);
    expect(with_((s) => void (s.whyAt = stops))).toBe("");
    expect(with_((s) => void (s.whyAt = stops + 1))).toBe(`Skill 3: the "why" points at stop ${stops + 1}; its stops are 1 to ${stops}.`);
  });
  test("a number and its Tamil ending stay on one line; a word that only begins like one is free", () => {
    expect(glued("$x^2$ இன் பெறுமானம்; 2 ஆல பெருக்குங்க, [8] ஐ எழுது")).toBe("$x^2$\u00A0இன் பெறுமானம்; 2\u00A0ஆல பெருக்குங்க, [8]\u00A0ஐ எழுது");
    expect(glued("5 ஆயிரம், $x$ இருக்கு, ஒரு ஐ")).toBe("5 ஆயிரம், $x$ இருக்கு, ஒரு ஐ");
  });
  test("room to write: its own, else a line under boxes and three without", () => {
    expect([roomOf({ q: "$2 = [2]$" }), roomOf({ q: "$2$ ஐ எழுதுக" }), roomOf({ q: "x", mm: 0 })]).toEqual([5, 13, 0]);
  });
});

describe("a sheet a student can learn from alone", () => {
  test("a whole one has nothing wrong", () => {
    for (const n of [1, 2, 4]) expect(sheetProblems(madeUpSheet(n), 1, of(n))).toEqual([]);
    const plan: TheoryPlan = { v: 2, unit: "G7-U03", version: 1, skills: [madeUpSheet(2, 1), madeUpSheet(1, 2)] };
    expect(theoryProblems(plan, "G7-U03", [of(2), of(1)])).toEqual([]);
    expect(theoryProblems(plan, "G7-U04", [of(2), of(1)])[0]).toMatch(/G7-U03's sheets, not G7-U04's/);
    expect(theoryProblems(plan, "G7-U03", [of(2)])[0]).toMatch(/2 sheets here, 1 skills on Teach/);
    expect(theoryProblems(plan, "G7-U03", null)[0]).toMatch(/teaching stages come first/);
  });
  test("every Type of Teach: something to look at, something for his pencil, among the guided questions", () => {
    expect(sheetProblems(madeUpSheet(2), 3, of(3)).join(" ")).toMatch(/Skill 3: 2 Types here, 3 on Teach/);
    expect(with_((s) => (s.types[1].stops = s.types[1].stops.filter((x) => x.k !== "see")))).toMatch(/Type 2: nothing to look at/);
    expect(with_((s) => (s.types[0].stops = s.types[0].stops.filter((x) => x.k !== "do")))).toMatch(/Type 1: nothing for his pencil/);
    // Taken out by him counts as not there.
    expect(with_((s) => (s.types[0].stops[1].off = true))).toMatch(/Type 1: nothing for his pencil/);
    expect(with_((s) => (s.guided = s.guided.filter((g) => g.type !== 2)))).toMatch(/guided questions: none of Type 2/);
    expect(with_((s) => void (s.guided[0].off = s.guided[1].off = true))).toMatch(/none of Type 1/);
  });
  test("a box to fill has its answer in it; the same question never comes twice; the owl's homework has right and wrong", () => {
    expect(with_((s) => ((s.types[0].stops[1] as { q: string[] }).q[0] = "$5 + 6 = [ ]$"))).toMatch(/no box with its answer/);
    expect(with_((s) => (s.card.ask[0].q = s.guided[0].q))).toMatch(/the same question as guided questions, question 1/);
    expect(with_((s) => s.check.forEach((c) => (c.ok = true)))).toMatch(/right ones and wrong ones/);
    expect(with_((s) => delete s.check[1].fix)).toMatch(/homework 2, the right one: no words/);
    expect(with_((s) => (s.card.ask = s.card.ask.slice(1)))).toMatch(/card \(A, B, C\): 3 questions, not 2/);
    expect(with_((s) => (s.guided[0].type = 3))).toMatch(/its Type is 1 to 2, not 3/);
  });
  test("words the app can draw, drawings that can do nothing", () => {
    expect(with_((s) => (s.why = "<b>x</b>"))).toMatch(/HTML in it/);
    expect(with_((s) => (s.hook[1] = { k: "fig", svg: FIG.replace("<circle", '<circle onclick="x()"') }))).toMatch(/opening 2/);
    expect(with_((s) => (s.hook[1] = { k: "fig", svg: "<p>x</p>" }))).toMatch(/one SVG drawing/);
    expect(with_((s) => (s.min = 0))).toMatch(/its minutes/);
    expect(with_((s) => (s.hook = [{ k: "p", t: "அ".repeat(1201) }]))).toMatch(/at most/);
  });
});

describe("a piece changed", () => {
  const plan: TheoryPlan = { v: 2, unit: "G7-U03", version: 1, skills: [madeUpSheet(2)] };
  test("words for words, a number for a number, a stop out and in; the plan before stays as it was", () => {
    const was = JSON.stringify(plan);
    const a = changeAt(plan, "0.types.1.stops.2.why", "புது விளக்கம்") as TheoryPlan;
    expect(pieceAt(a, "0.types.1.stops.2.why")).toBe("புது விளக்கம்");
    expect((changeAt(plan, "0.min", 15) as TheoryPlan).skills[0].min).toBe(15);
    const b = changeAt(plan, "0.types.0.stops.2.off", true) as TheoryPlan;
    expect(pieceAt(b, "0.types.0.stops.2.off")).toBe(true);
    expect(pieceAt(changeAt(b, "0.types.0.stops.2.off", false) as TheoryPlan, "0.types.0.stops.2")).toEqual(plan.skills[0].types[0].stops[2]);
    expect(pieceAt(changeAt(plan, "0.guided.0.mm", 21) as TheoryPlan, "0.guided.0.mm")).toBe(21);
    expect(JSON.stringify(plan)).toBe(was);
  });
  test("nothing else can be reached or put in", () => {
    for (const [path, v] of [["0.types.0.stops.0.k", "do"], ["0.types.0", "x"], ["0.__proto__.x", "y"], ["0.constructor.name", "y"], ["0.min", "ten"], ["0.say", 4], ["0.types.0.off", true], ["0.hook.9.t", "x"], ["say", "x"], ["0.guided.0.fig", "<svg>"]] as const) {
      expect(typeof changeAt(plan, path, v), path).toBe("string");
    }
  });
});

const ID = "TestTheory01";
const KEY = new Uint8Array(32).map((_, i) => (i * 11 + 5) & 255);
let k = 0;
const nonce = () => sha256(new TextEncoder().encode(`theory ${++k}`)).subarray(0, 16);
const TEACHER = "teacher-theory-token-0123456789abcdefghijklmnop";
const CORRECTOR = "corrector-theory-token-0123456789abcdefghijkl";

describe("saved by a chat, changed by him", () => {
  const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let unitId: Id<"units">;
  let now = 0;
  const send = async (kind: "ask" | "tell", req: Record<string, unknown>) => {
    const sealed = { id: ID, box: seal(KEY, nonce(), JSON.stringify({ t: kind === "tell" ? ++now : now, ...req })) };
    const r = kind === "ask" ? await raw.query(api.link.ask, sealed) : await raw.mutation(api.link.tell, sealed);
    const o = r.box ? unseal(KEY, r.box) : null;
    return o ? (JSON.parse(o.words) as Record<string, any>) : null;
  };
  const put = (skill: number, sheet: TheorySkill, more: Record<string, unknown> = {}) => send("tell", { op: "theory", unitId, skill, version: 1, sheet, ...more });

  beforeEach(async () => {
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    unitId = await raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G7-U03")).first())!._id);
    const plan = plainPlan([2, 1, 3]);
    await raw.run(async (ctx) => {
      await ctx.db.insert("teachPlans", { unitId, plan });
      await ctx.db.insert("teachStages", { unitId, skills: 3, types: 6, by: "Test", updatedAt: 1 });
    });
    await t.mutation(api.link.open, { id: ID, key: toB64(KEY) });
    now = Date.now();
  });

  test("one skill at a time, each whole or not at all; the page lists Teach's skills, with a sheet or without", async () => {
    expect((await t.query(api.theory.unit, { unitId }))!.list.map((l) => [l.s, l.types, l.sheet])).toEqual([[1, 2, null], [2, 1, null], [3, 3, null]]);
    expect(await put(1, madeUpSheet(2, 1), { sides: 4 })).toMatchObject({ ok: true, made: true, saved: { skill: 1, of: 3, version: 1 } });
    expect((await put(3, madeUpSheet(2, 3)))?.error).toMatch(/2 Types here, 3 on Teach/);
    expect((await put(4, madeUpSheet(1, 4)))?.error).toMatch(/1 to 3/);
    const u = await t.query(api.theory.unit, { unitId });
    expect(u!.list[0].sheet).toMatchObject({ v: 1, edits: 0, sides: 4, say: madeUpSheet(2, 1).say });
    expect(u!.list[2].sheet).toBeNull();
    expect((await t.query(api.theory.sheet, { unitId, s: 1 }))!.sheet).toEqual(madeUpSheet(2, 1));
    expect((await send("ask", { op: "theory", unitId, skill: 1 }))?.sheet).toEqual(madeUpSheet(2, 1));
    expect((await send("ask", { op: "theory", unitId }))?.theory).toHaveLength(3);
    const cards = await t.query(api.theory.cards, { unitId });
    expect(cards.map((c) => c.card?.why ?? null)).toEqual([madeUpSheet(2, 1).why, null, null]);
  });

  test("his change is saved at once and checked by the same rules; undo takes the last one back", async () => {
    await put(1, madeUpSheet(2, 1));
    expect(await t.mutation(api.theory.edit, { unitId, s: 1, path: "types.0.stops.2.why", to: "இப்படி சொன்னா விளங்கும்" })).toEqual({ edits: 1 });
    await t.mutation(api.theory.edit, { unitId, s: 1, path: "say", to: "புதுத் தலைப்பு" });
    let u = await t.query(api.theory.unit, { unitId });
    expect(u!.list[0].sheet).toMatchObject({ say: "புதுத் தலைப்பு", edits: 2 });
    // The same words again are no change.
    expect(await t.mutation(api.theory.edit, { unitId, s: 1, path: "say", to: "புதுத் தலைப்பு" })).toEqual({ edits: 2 });
    // What a student couldn't use is refused, in words, and nothing is saved.
    await expect(t.mutation(api.theory.edit, { unitId, s: 1, path: "types.0.stops.1.q.0", to: "$5 + 6 = 11$" })).rejects.toThrow(/no box with its answer/);
    await expect(t.mutation(api.theory.edit, { unitId, s: 1, path: "types.0.stops.1.off", to: true })).rejects.toThrow(/nothing for his pencil/);
    await expect(t.mutation(api.theory.edit, { unitId, s: 1, path: "why", to: "a $5" })).rejects.toThrow(/no second/);
    await expect(t.mutation(api.theory.edit, { unitId, s: 2, path: "why", to: "x" })).rejects.toThrow(/isn't in the app/);
    // A stop out, a question's room.
    await t.mutation(api.theory.edit, { unitId, s: 1, path: "types.0.stops.2.off", to: true });
    await t.mutation(api.theory.edit, { unitId, s: 1, path: "guided.0.mm", to: 17 });
    let s = (await t.query(api.theory.sheet, { unitId, s: 1 }))!;
    expect(s.sheet.guided[0].mm).toBe(17);
    expect(s.edits.map((e) => [e.path, e.was, e.now])).toEqual([
      ["types.0.stops.2.why", (madeUpSheet(2, 1).types[0].stops[2] as { why: string }).why, "இப்படி சொன்னா விளங்கும்"],
      ["say", madeUpSheet(2, 1).say, "புதுத் தலைப்பு"],
      ["types.0.stops.2.off", false, true],
      ["guided.0.mm", 13, 17],
    ]);
    for (let i = 0; i < 4; i++) await t.mutation(api.theory.undo, { unitId, s: 1 });
    s = (await t.query(api.theory.sheet, { unitId, s: 1 }))!;
    expect(s.sheet).toEqual({ ...madeUpSheet(2, 1), guided: madeUpSheet(2, 1).guided.map((g, i) => (i ? g : { ...g, mm: 13 })) });
    u = await t.query(api.theory.unit, { unitId });
    expect(u!.list[0].sheet).toMatchObject({ say: madeUpSheet(2, 1).say, edits: 0 });
    await expect(t.mutation(api.theory.undo, { unitId, s: 1 })).rejects.toThrow(/Nothing to undo/);
  });

  test("a chat can't write over his words unread: it is told what they are, and may once it says it read them", async () => {
    await put(1, madeUpSheet(2, 1));
    // Without a change of his a chat may send it again.
    expect((await put(1, madeUpSheet(2, 1), { version: 2 }))?.ok).toBe(true);
    await t.mutation(api.theory.edit, { unitId, s: 1, path: "why", to: "அவர் எழுதிய கேள்வி?" });
    const no = await put(1, madeUpSheet(2, 1), { version: 3 });
    expect(no).toMatchObject({ ok: false });
    expect(no!.error).toMatch(/1 of his own changes .*அவர் எழுதிய கேள்வி/);
    expect(no!.edits).toHaveLength(1);
    const read = await send("ask", { op: "theory", unitId, skill: 1 });
    expect(read!.sheet.why).toBe("அவர் எழுதிய கேள்வி?");
    const mine = { ...madeUpSheet(2, 1), why: read!.sheet.why };
    expect((await put(1, mine, { version: 3, base: read!.base }))?.ok).toBe(true);
    expect((await t.query(api.theory.sheet, { unitId, s: 1 }))!.edits).toEqual([]);
  });

  test("another skill at that number on Teach: the page says the sheet is an old one; sheets no skill has any more go", async () => {
    for (const s of [1, 2, 3]) await put(s, madeUpSheet([2, 1, 3][s - 1], s));
    const plan = plainPlan([2, 1]);
    plan.skills[1].ta = "வேறொரு திறன்";
    await raw.run(async (ctx) => {
      const p = (await ctx.db.query("teachPlans").withIndex("by_unit", (q) => q.eq("unitId", unitId)).first())!;
      await ctx.db.patch(p._id, { plan });
    });
    expect((await t.query(api.theory.unit, { unitId }))!.list.map((l) => l.old)).toEqual([false, true]);
    await put(2, madeUpSheet(1, 2), { version: 2 });
    expect((await t.query(api.theory.unit, { unitId }))!.list.map((l) => l.old)).toEqual([false, false]);
    expect(await raw.run(async (ctx) => (await ctx.db.query("theorySheets").collect()).map((x) => x.s).sort())).toEqual([1, 2]);
  });

  test("what the PDF server gets: every sheet, one of them, or the cards without the sheets; nothing while one is missing", async () => {
    await put(1, madeUpSheet(2, 1));
    const all = { unitId, what: "theory" as const, only: null };
    expect(await t.query(api.theory.forPrint, all)).toBeNull();
    const one = await t.query(api.theory.forPrint, { ...all, only: 0 });
    expect(one!.plan.skills).toHaveLength(3);
    expect(one!.plan.skills[0]).toEqual(madeUpSheet(2, 1));
    expect(one!.plan.skills[1].types).toEqual([]);
    await put(2, madeUpSheet(1, 2));
    await put(3, madeUpSheet(3, 3));
    expect((await t.query(api.theory.forPrint, all))!.plan.skills[2]).toEqual(madeUpSheet(3, 3));
    const cards = await t.query(api.theory.forPrint, { ...all, what: "interview" });
    expect(cards!.plan.skills.map((s) => [s.card.ask.length, s.guided.length])).toEqual([[3, 0], [3, 0], [3, 0]]);
  });

  test("sides: only for the sheet as it is now, only whole papers", async () => {
    await put(1, madeUpSheet(2, 1));
    const at = (await t.query(api.theory.sheet, { unitId, s: 1 }))!.updatedAt;
    const sides = async () => (await t.query(api.theory.unit, { unitId }))!.list[0].sheet!.sides;
    await t.mutation(api.theory.sides, { unitId, s: 1, at: at - 1, sides: 4 });
    await t.mutation(api.theory.sides, { unitId, s: 1, at, sides: 3 });
    expect(await sides()).toBeUndefined();
    await t.mutation(api.theory.sides, { unitId, s: 1, at, sides: 4 });
    expect(await sides()).toBe(4);
  });

  test("only people with Books see or change them", async () => {
    await put(1, madeUpSheet(2, 1));
    await addPerson(raw, { name: "Mala", token: TEACHER, tabs: ["theory"], can: ["books"] });
    await addPerson(raw, { name: "Nila", token: CORRECTOR, tabs: ["correction"] });
    expect((await asPhone(raw, TEACHER).query(api.theory.unit, { unitId }))!.list).toHaveLength(3);
    await asPhone(raw, TEACHER).mutation(api.theory.edit, { unitId, s: 1, path: "min", to: 14 });
    for (const who of [asPhone(raw, CORRECTOR), raw]) {
      await expect(who.query(api.theory.unit, { unitId })).rejects.toThrow();
      await expect(who.query(api.theory.sheet, { unitId, s: 1 })).rejects.toThrow();
      await expect(who.query(api.theory.cards, { unitId })).rejects.toThrow();
      await expect(who.query(api.theory.forPrint, { unitId, what: "theory", only: 0 })).rejects.toThrow();
      await expect(who.mutation(api.theory.edit, { unitId, s: 1, path: "min", to: 15 })).rejects.toThrow();
      await expect(who.mutation(api.theory.undo, { unitId, s: 1 })).rejects.toThrow();
      await expect(who.mutation(api.theory.sides, { unitId, s: 1, at: 1, sides: 4 })).rejects.toThrow();
    }
  });
});
