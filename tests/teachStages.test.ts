// A unit taught in three stages (22 Dec 2026, the founder: "each skill have different types of questions ... if I missed
// to teach any type, the students will get the problem"): the words a chat writes (convex/lib/stageText.ts), the rules
// that keep Stage 3's promise (convex/lib/teachStages.ts), the save and the reads (convex/link.ts, convex/teachStages.ts).
// Made-up skills and sums only (the repo is public). The chat's own tools and their tests: the repo teach-stages.
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import type { MasterData } from "../convex/lib/book";
import { LINK_CHUNK } from "../convex/link";
import type { KeyAnswer } from "../convex/lib/key";
import { seal, sha256, toB64, unseal } from "../convex/lib/seal";
import { textHtml, textProblem, textWords } from "../convex/lib/stageText";
import { itemLabel, placesProblems, sameAsk, skillCounts, stagesProblems, typeCounts, type BookItem, type OwnItem, type TeachPlan } from "../convex/lib/teachStages";
import schema from "../convex/schema";
import { splitTypes } from "../src/stagePrint";
import { addPerson, asOwner, asPhone } from "./helpers";
import { madeUpPlan, own } from "./stagesPlan";

describe("the words of a stage", () => {
  test("maths between dollars: slanted letters, raised powers, boxes, fractions, the printed signs", () => {
    expect(textHtml("$3m^2n^4$")).toBe('<span class="stg-m">3<i class="v">m</i><sup>2</sup><i class="v">n</i><sup>4</sup></span>');
    expect(textHtml("$2^10$ $2^{n+1}$")).toBe('<span class="stg-m">2<sup>10</sup></span> <span class="stg-m">2<sup><i class="v">n</i>+1</sup></span>');
    expect(textHtml("$[ ]^3 = [27]$")).toBe('<span class="stg-m"><span class="stg-b"></span><sup>3</sup> = <span class="stg-b f">27</span></span>');
    expect(textHtml("$5^[ ]$")).toBe('<span class="stg-m">5<sup><span class="stg-b"></span></sup></span>');
    expect(textHtml("${1/2} - 3 * 4$")).toBe('<span class="stg-m"><span class="stg-f"><i>1</i><i>2</i></span> − 3 × 4</span>');
    // A long working may go on to the next line; a short sum never breaks.
    expect(textHtml("$1 + 2 + 3 + 4 + 5 + 6 + 7 + 8$")).toContain('class="stg-m w"');
  });

  test("words, bold, line breaks; a drawing on its own line", () => {
    expect(textHtml("ஒரு **சொல்**\nஇரண்டு")).toBe("ஒரு <b>சொல்</b><br>இரண்டு");
    expect(textHtml("முதல்\n@c $2$\nகடைசி")).toBe('முதல்<div class="stg-c"><span class="stg-m">2</span></div>கடைசி');
    const lad = textHtml("@ladder 2:6 3:3 :1");
    expect(lad.match(/<div><span>/g)).toHaveLength(3);
    expect(lad.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).toBe("2 6 3 3 1");
    expect(textHtml("@ladder 2:6 [ ]:3 :1")).toContain('<span class="stg-b"></span>');
    expect(textHtml("@table எண்|அடி // $49$|$[ ]$").match(/<t[hd]>/g)).toHaveLength(4);
  });

  test("never HTML: every letter is escaped, and HTML in a text is refused at the save", () => {
    expect(textHtml('<img src=x onerror="alert(1)"> & $<b>$')).not.toMatch(/<img|<b>/);
    expect(textProblem("<b>x</b>")).toMatch(/HTML in it/);
    expect(textProblem('$a$ <svg onload="x">')).toMatch(/HTML in it/);
    // Signs of a comparison are not HTML.
    expect(textProblem("$2^5$ < $5^2$ ?")).toBe("");
  });

  test("what is wrong, in plain words", () => {
    expect(textProblem("")).toBe("no words");
    expect(textProblem(7)).toBe("no words");
    expect(textProblem("a $5 here")).toMatch(/no second \$/);
    expect(textProblem("a **bold")).toMatch(/no second \*\*/);
    expect(textProblem("$2^{3$")).toMatch(/never closes/);
    expect(textProblem("$2]$")).toMatch(/nothing opened/);
    expect(textProblem("$2^+$")).toMatch(/nothing to raise/);
    // "k³2⁴" typed without braces would draw 32 on top of k: refused, with the way to write it.
    expect(textProblem("$k^32^4$")).toMatch(/two powers run together/);
    expect(textProblem("$k^{3}2^4$")).toBe("");
    expect(textProblem("@wheel 3")).toMatch(/not a drawing the app knows/);
    expect(textProblem("@ladder 2:x :1")).toMatch(/not a number or a box/);
    expect(textProblem("@table a|b // c")).toMatch(/as many cells/);
    expect(textProblem("x".repeat(1201))).toMatch(/1200 at most/);
    // A text the app can't read is shown as it is, never lost.
    expect(textHtml("a $5 here")).toBe("a $5 here");
  });

  test("the signs of every unit (23 Dec 2026): sets, roots, matrices, units, points, column sums, ladders of two numbers", () => {
    const plain = (t: string) => textHtml(t).replace(/<svg[\s\S]*?<\/svg>/g, "√").replace(/<[^>]+>/g, "");
    // Braces with no slash are a set, as it is written; with one, a fraction.
    expect(plain("$A = {2, 4, 6}$")).toBe("A = {2, 4, 6}");
    expect(textHtml("${3/4}$")).toContain('class="stg-f"');
    // A root grows over what is under it, a fraction too; a cube root has its little 3.
    expect(textHtml("$√{50}$")).toMatch(/class="stg-r"><svg[\s\S]*<\/svg><i>50<\/i>/);
    expect(textHtml("$√{{9/16}}$")).toContain('<i><span class="stg-f">');
    expect(textHtml("$∛8$")).toContain("<small>3</small>");
    // Units, functions and points stand upright; a letter of algebra slants; "250 g" is a unit, "5m" is five times m.
    expect(textHtml("$5 cm$ $sin 30°$ $AB$ $12 \"மீ\"$")).toBe('<span class="stg-m">5 <span class="stg-u">cm</span></span> <span class="stg-m"><span class="stg-u">sin</span> 30°</span> <span class="stg-m"><span class="stg-u">AB</span></span> <span class="stg-m">12 <span class="stg-u ta">மீ</span></span>');
    expect(textHtml("$250 g$")).toContain('<span class="stg-u">g</span>');
    expect(textHtml("$5m$")).toContain('<i class="v">m</i>');
    const mx = textHtml("$[[1, 2; 3, 4]]$");
    expect([mx.match(/<span><span>/g)!.length, mx.replace(/<[^>]+>/g, "")]).toEqual([2, "1234"]);
    const sum = textHtml("@sum kg g | 5 250 | + 2 900 | = 8 150");
    expect([sum.match(/class="hd"/g), sum.match(/class="eq"/g)].map((x) => x?.length)).toEqual([1, 1]);
    expect(textHtml("@sum 6 [ ] | - 2 7 | = [ ] 5").match(/stg-b/g)).toHaveLength(2);
    expect(textHtml("@ladder 2:12,18 3:6,9 :2,3").match(/stg-m nx/g)).toHaveLength(6);
    // What is wrong, in plain words.
    expect(textProblem("$[[1, 2; 3]]$")).toMatch(/every row of a matrix/);
    expect(textProblem("$√$")).toMatch(/nothing under √/);
    expect(textProblem('$5 "cm$')).toMatch(/no second "/);
    expect(textProblem("@sum 47")).toMatch(/@sum/);
    expect(textProblem("x^2 ஐக் காண்க")).toMatch(/outside the dollars/);
    // As letters, for a label or to compare.
    expect(textWords("$√{50} + [[1, 2; 3, 4]] = 12 \"மீ\"$")).toBe("√(50) + (1, 2; 3, 4) = 12 மீ");
  });

  test("as plain letters, for a label or to compare two questions", () => {
    expect(textWords("$3m^2n^4$ ஐ **விரிக்க**")).toBe("3m²n⁴ ஐ விரிக்க");
    expect(textWords("$125 = [ ]^3$, $5^[3]$")).toBe("125 = □³, 5³");
    // A mixed number keeps its two parts apart: 2 3/4 is not 23/4.
    expect(textWords("$2{3/4}$, $x{1/2}$")).toBe("2 3/4, x1/2");
    expect(sameAsk("$2{3/4}$ ஐக் கூட்டுக.")).not.toBe(sameAsk("${23/4}$ ஐக் கூட்டுக"));
    expect(sameAsk("$2{3/4}$ ஐக் கூட்டுக.")).toBe(sameAsk("$2 {3/4}$ ஐக்  கூட்டுக"));
  });

  test("a part's label stays with its words, a comma with what it follows (23 Dec 2026: a line ended in \"(ii)\", one began with \",\")", () => {
    expect(textHtml("(i) சுற்றளவு (ii) பரப்பளவு (a) $5$ , $6$ ; முடிவு")).toMatch(/^\(i\)\u00a0சுற்றளவு \(ii\)\u00a0பரப்பளவு \(a\)\u00a0<span[^>]*>5<\/span>\u00a0, <span[^>]*>6<\/span>\u00a0; முடிவு$/);
  });
});

describe("Stage 1's sheet", () => {
  const cols = (h: number[], room: number) => splitTypes(h, room).map((r) => (r ? "R" : "L")).join("");
  test("each type under the shorter column, in order", () => {
    expect(cols([100, 90, 50, 40], 300)).toBe("LRRL");
    expect(cols([100], 50)).toBe("L");
    expect(cols([100, 900], 500)).toBe("LR");
  });
  test("a page too long for that is split where it comes out shortest (23 Dec 2026: a type with two drawings under another)", () => {
    expect(cols([265, 255, 570], 700)).toBe("LLR");
    expect(cols([300, 200, 210, 290], 480)).toBe("LLRR");
    expect(cols([100, 500, 100, 300], 480)).toBe("LRLL"); // no split is shorter: the order stays
    expect(cols([100, 200, 300, 610], 640)).toBe("LLLR");
  });
});

// Part I 1–6, Part II 7–9: Q8 in two parts, Q9 in three.
const BOOK: MasterData = {
  kind: "master",
  parts: [
    { id: "I", from: 1, to: 6, kind: "short", each: 2 },
    { id: "II", from: 7, to: 9, kind: "cards" },
  ],
  levels: [
    { n: 1, from: 1, to: 6, max: 12 },
    { n: 2, from: 7, to: 9, max: 15 },
  ],
  marks: { "7": 5, "8": 4, "9": 6 },
};
const box = (v: string) => ({ k: "box" as const, b: [{ v: [v] }] });
const part = (p: string, v: string, m: number) => ({ p, a: `**${v}**`, m, t: box(v) });
const KEY_: KeyAnswer[] = [
  ...[1, 2, 3, 4, 5, 6].map((q) => ({ q, a: `**${q * 11}**`, t: box(String(q * 11)) })),
  { q: 7, parts: [part("i", "70", 5)] },
  { q: 8, parts: [part("i", "81", 2), part("ii", "82", 2)] },
  { q: 9, parts: [part("a", "91", 2), part("b (i)", "92", 2), part("b (ii)", "93", 2)] },
];
/** Two skills, three types: every question of the book once. */
const good = (): TeachPlan =>
  madeUpPlan([
    [{ d: [{ q: 1 }, { q: 2 }, { q: 8, p: ["i"] }], e: [{ q: 3 }] }, { d: [{ q: 4 }, own(31, "பயிற்சி 1")] }],
    [{ d: [{ q: 5 }, { q: 6 }, { q: 7 }, { q: 8, p: ["ii"], lead: true }, { q: 9, p: ["b (i)", "b (ii)"] }], e: [{ q: 9, p: ["a"] }] }],
  ]);

describe("the rules of three stages", () => {
  test("a whole plan passes; its counts", () => {
    const p = good();
    expect(stagesProblems(p, BOOK, KEY_)).toEqual([]);
    expect(typeCounts(p.skills[0].types[0])).toEqual({ ex: 1, tries: 2, todo: 3, extra: 1, papers: 4 });
    expect(typeCounts(p.skills[0].types[1])).toEqual({ ex: 1, tries: 2, todo: 2, extra: 0, papers: 1 });
    expect(skillCounts(p.skills[0])).toEqual({ ex: 2, tries: 4, todo: 5, extra: 1, papers: 5 });
    expect(itemLabel({ q: 9, p: ["b (i)", "b (ii)"] })).toBe("Q9 b (i), b (ii)");
  });

  test("every type is taught, tried and practised, or the plan is refused", () => {
    const wrong = (change: (p: TeachPlan) => void) => {
      const p = good();
      change(p);
      return stagesProblems(p, BOOK, KEY_).join("\n");
    };
    expect(wrong((p) => (p.skills[0].types[1].ex = []))).toMatch(/Skill 1, type 2: Stage 1 needs 1 to 4 worked examples/);
    expect(wrong((p) => (p.skills[0].types[1].t = []))).toMatch(/Skill 1, type 2: Stage 2 needs 1 to 4 questions/);
    expect(wrong((p) => (p.skills[0].types[1].d = [{ q: 4 }]))).toMatch(/Skill 1, type 2: Stage 3 needs 2 to 5 questions/);
    // More than five of one type in class: the rest are its extra ones ("minimal time").
    expect(wrong((p) => p.skills[1].types[0].d.push(own(40)))).toMatch(/Skill 2, type 1: Stage 3 needs 2 to 5 questions/);
    expect(wrong((p) => (p.skills[0].types[0].no = ""))).toMatch(/type 1's warning: no words/);
    expect(wrong((p) => (p.skills[0].types[0].ex[0].s = []))).toMatch(/worked example 1: 1 to 12 steps/);
    expect(wrong((p) => (p.skills[0].n = []))).toMatch(/Skill 1: its notes/);
    expect(wrong((p) => (p.skills[0].types = []))).toMatch(/Skill 1: 1 to 8 types/);
    expect(wrong((p) => (p.skills[1].ta = p.skills[0].ta))).toMatch(/Skill 2 has the same name as skill 1/);
    expect(wrong((p) => (p.skills[0].types[0].e = [own(50) as unknown as BookItem]))).toMatch(/its extra ones are the workbook's questions/);
    expect(stagesProblems({ v: 2 } as unknown as TeachPlan, BOOK, KEY_)).toHaveLength(1);
  });

  test("two stages never ask the very same question (they would only remember it)", () => {
    const p = good();
    p.skills[0].types[0].t[0].q = p.skills[0].types[0].ex[0].q.replace("ஐக் காண்க.", "**ஐக்** காண்க");
    expect(stagesProblems(p, BOOK, KEY_)).toEqual(["Skill 1, type 1, Stage 2 question 1: the same question as Skill 1, type 1, worked example 1."]);
  });

  test("a drawing in the notes is one safe SVG", () => {
    const p = good();
    p.skills[0].n.push({ k: "fig", svg: '<svg viewBox="0 0 10 10"><path d="M0 0L10 10" stroke="#000"/></svg>' });
    expect(stagesProblems(p, BOOK, KEY_)).toEqual([]);
    p.skills[0].n[3] = { k: "fig", svg: '<svg viewBox="0 0 10 10" onload="x()"></svg>' };
    expect(stagesProblems(p, BOOK, KEY_)).toHaveLength(1);
    p.skills[0].n[3] = { k: "fig", svg: "<img>" };
    expect(stagesProblems(p, BOOK, KEY_).join()).toMatch(/one SVG drawing/);
  });

  test("a drawing with a question, a step or an answer (23 Dec 2026): one safe SVG each; another drawing = another question", () => {
    const svg = (r: number) => `<svg viewBox="0 0 20 20" width="20mm" height="20mm"><circle cx="10" cy="10" r="${r}"/></svg>`;
    const p = good();
    const t = p.skills[0].types[0];
    t.ex[0].fig = svg(3);
    t.ex[0].s[0].fig = svg(4);
    t.ex[0].afig = svg(5);
    t.t[0].fig = svg(6);
    (p.skills[0].types[1].d[1] as OwnItem).fig = svg(7);
    expect(stagesProblems(p, BOOK, KEY_)).toEqual([]);
    // The same words with the same drawing are the same question; with another drawing they are not.
    t.t[1] = { ...t.t[0], fig: svg(8) };
    expect(stagesProblems(p, BOOK, KEY_)).toEqual([]);
    t.t[1] = { ...t.t[0] };
    expect(stagesProblems(p, BOOK, KEY_)).toEqual(["Skill 1, type 1, Stage 2 question 2: the same question as Skill 1, type 1, Stage 2 question 1."]);
    t.t[1] = { ...t.t[0], fig: '<svg><image href="https://x"/></svg>' };
    expect(stagesProblems(p, BOOK, KEY_).join()).toMatch(/Stage 2 question 2's drawing: it holds a tag/);
    t.t[1] = { ...t.t[0], fig: svg(8), afig: `<svg>${"x".repeat(12_001)}</svg>` };
    expect(stagesProblems(p, BOOK, KEY_).join()).toMatch(/answer's drawing: one SVG drawing of up to 12000/);
    // Too much for one answer of the link is said before it is sent.
    const big = good();
    big.skills[1].n = Array.from({ length: 12 }, (_, i) => ({ k: "fig" as const, svg: `<svg>${String(i).repeat(11_000)}</svg>` }));
    expect(stagesProblems(big, BOOK, KEY_).join()).toMatch(/Skill 2: \d+ KB \(110 at most\)/);
  });

  test("a unit with no past-paper workbook (23 Dec 2026): our questions alone; its papers coming later are said, not hidden", () => {
    const p = madeUpPlan([[{ d: [own(31, "பயிற்சி 1"), own(32)] }]]);
    expect(stagesProblems(p, null, null)).toEqual([]);
    expect(placesProblems(p, BOOK, KEY_)).toEqual(["The unit has past papers now, and none of them is in these stages yet."]);
    expect(stagesProblems(good(), null, null)).toEqual(["The unit has no workbook now."]);
  });

  test("every question of the workbook has exactly one place, a long one each of its parts", () => {
    const of = (change: (p: TeachPlan) => void) => {
      const p = good();
      change(p);
      return placesProblems(p, BOOK, KEY_);
    };
    expect(of(() => {})).toEqual([]);
    expect(of((p) => delete p.skills[0].types[0].e)).toEqual(["Q3 is in no type."]);
    expect(of((p) => (p.skills[1].types[0].e = [{ q: 3 }]))).toEqual(["Q3 has two places: skill 1, type 1, and skill 2, type 1.", "Q9 a: in no type."]);
    expect(of((p) => ((p.skills[0].types[0].d[2] as BookItem).p = ["iii"]))).toEqual(['skill 1, type 1: Q8 has no part "iii" (its parts: i, ii).', "Q8 i: in no type."]);
    expect(of((p) => (p.skills[0].types[1].d[0] = { q: 10 }))).toEqual(["skill 1, type 2: the workbook has no question 10.", "Q4 is in no type."]);
    // A question named whole takes all its parts.
    expect(of((p) => ((p.skills[1].types[0].d[4] = { q: 9 }), delete p.skills[1].types[0].e))).toEqual([]);
    expect(of((p) => ((p.skills[0].types[1].d[0] as BookItem).lead = true))).toEqual(['skill 1, type 2: Q4: "lead" is true, and only beside its parts.']);
  });
});

describe("saved through the Claude link, read by the T page", () => {
  const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  const ID = "TestStages01";
  const KEY = new Uint8Array(32).map((_, i) => (i * 13 + 7) & 255);
  const TEACHER = "books-teacher-token-stages-0123456789abcdefghijkl";
  const CORRECTOR = "corrector-token-stages-0123456789abcdefghijklmnopq";
  let seq = 0;
  const nonce = () => sha256(new TextEncoder().encode(`stages nonce ${++seq}`)).subarray(0, 16);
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
  /** Everything of the unit but its stages. */
  const others = () =>
    raw.run(async (ctx) => JSON.stringify([await ctx.db.query("books").collect(), await ctx.db.query("keys").collect(), await ctx.db.query("skillTags").collect(), await ctx.db.query("questions").collect()]));

  beforeEach(async () => {
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    unitId = await raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G7-U03")).first())!._id);
    await t.mutation(api.catalog.saveWorkbook, { unitId, parts: BOOK.parts.map((p) => ({ id: p.id, to: p.to, ...(p.each ? { each: p.each } : {}) })), levels: BOOK.levels.map((l) => ({ to: l.to, max: l.max })), marks: BOOK.marks ?? {}, replace: true, key: KEY_ });
    await t.mutation(api.link.open, { id: ID, key: toB64(KEY) });
    now = Date.now();
  });

  test("saved whole, read back one skill at a time; nothing else of the unit changes", async () => {
    expect(await t.query(api.teachStages.get, { unitId })).toBeNull();
    expect((await send("ask", { op: "stages", unitId }))?.stages).toBeNull();
    const before = await others();
    const plan = good();
    const r = await send("tell", { op: "stages", unitId, plan });
    expect(r).toMatchObject({ ok: true, made: true, saved: { unit: "G7-U03", skills: 2, types: 3, ex: 3, tries: 6, todo: 10, extra: 2 } });
    expect(await others()).toBe(before);
    const got = await t.query(api.teachStages.get, { unitId });
    expect(got).toMatchObject({ unit: { key: "G7-U03", grade: 7, code: "U03" }, stale: "" });
    expect(got!.plan).toEqual(plan);
    const head = await send("ask", { op: "stages", unitId });
    expect(head).toMatchObject({ ok: true, stages: { stale: [], skills: [{ types: 2 }, { types: 1 }] } });
    expect((await send("ask", { op: "stages", unitId, skill: 2 }))?.data).toEqual(plan.skills[1]);
    expect((await send("ask", { op: "stages", unitId, skill: 3 }))?.error).toMatch(/no skill 3/);
    // The history says it.
    expect(await raw.run(async (ctx) => (await ctx.db.query("events").collect()).some((e) => String(e.value ?? "").includes("the teaching stages, 2 skills, 3 types")))).toBe(true);
  });

  test("a wrong plan saves nothing; a second save takes the first one's place", async () => {
    const wrong = good();
    wrong.skills[0].types[1].t = [];
    const r = await send("tell", { op: "stages", unitId, plan: wrong });
    expect(r?.ok).toBe(false);
    expect(r?.error).toMatch(/Stage 2 needs/);
    expect(await t.query(api.teachStages.has, {})).toEqual([]);
    await send("tell", { op: "stages", unitId, plan: good() });
    const next = good();
    next.skills[1].en = "Another name";
    expect((await send("tell", { op: "stages", unitId, plan: next }))?.made).toBe(false);
    expect((await t.query(api.teachStages.get, { unitId }))!.plan.skills[1].en).toBe("Another name");
    expect(await raw.run(async (ctx) => [(await ctx.db.query("teachStages").collect()).length, (await ctx.db.query("teachPlans").collect()).length])).toEqual([1, 1]);
  });

  test("a unit with no workbook is taught too (23 Dec 2026), and says so once its past papers arrive", async () => {
    const bare = await raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G7-U06")).first())!._id);
    const plan = madeUpPlan([[{ d: [own(31, "பயிற்சி 1"), own(32)] }]]);
    expect(await send("tell", { op: "stages", unitId: bare, plan })).toMatchObject({ ok: true, made: true, saved: { unit: "G7-U06", todo: 2, extra: 0 } });
    expect((await send("tell", { op: "stages", unitId: bare, plan: good() }))?.error).toMatch(/no workbook now/);
    expect(await t.query(api.teachStages.get, { unitId: bare })).toMatchObject({ plan, stale: "" });
    expect((await send("ask", { op: "stages", unitId: bare, skill: 1 }))?.data).toEqual(plan.skills[0]);
    await t.mutation(api.catalog.saveWorkbook, { unitId: bare, parts: BOOK.parts.map((p) => ({ id: p.id, to: p.to, ...(p.each ? { each: p.each } : {}) })), levels: BOOK.levels.map((l) => ({ to: l.to, max: l.max })), marks: BOOK.marks ?? {}, replace: true, key: KEY_ });
    expect((await t.query(api.teachStages.get, { unitId: bare }))!.stale).toMatch(/has past papers now/);
    expect((await send("ask", { op: "stages", unitId: "nothing" }))?.error).toBe("Which unit?");
  });

  test("a big unit's questions come in pieces small enough to seal in a second (23 Dec 2026: 131 questions never came)", async () => {
    const html = (q: number) => `<div data-q="${q}">${"அ".repeat(9_000)}</div>`; // 27 KB each: Tamil letters are three bytes
    await raw.run(async (ctx) => {
      for (let q = 1; q <= 9; q++) await ctx.db.insert("questions", { unitId, stage: "master", q, html: html(q) });
    });
    const got: number[] = [];
    let from = 1;
    for (let trips = 0; from && trips < 9; trips++) {
      const r = await send("ask", { op: "questions", unitId, from });
      expect(new TextEncoder().encode(JSON.stringify(r!.items)).length).toBeLessThan(LINK_CHUNK + 2_000);
      got.push(...(r!.items as { q: number }[]).map((x) => x.q));
      from = r!.next;
    }
    expect(got).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  test("the Books list reads a small row, never the plan; only people with Books see either", async () => {
    await send("tell", { op: "stages", unitId, plan: good() });
    expect(await t.query(api.teachStages.has, {})).toEqual([{ unitId, skills: 2 }]);
    await addPerson(raw, { name: "Mala", token: TEACHER, tabs: ["theory"], can: ["books"] });
    await addPerson(raw, { name: "Nila", token: CORRECTOR, tabs: ["correction"] });
    expect((await asPhone(raw, TEACHER).query(api.teachStages.get, { unitId }))?.plan.skills).toHaveLength(2);
    await expect(asPhone(raw, CORRECTOR).query(api.teachStages.get, { unitId })).rejects.toThrow();
    await expect(asPhone(raw, CORRECTOR).query(api.teachStages.has, {})).rejects.toThrow();
    await expect(raw.query(api.teachStages.get, { unitId })).rejects.toThrow();
  });

  test("a workbook saved anew with other questions: the page says so instead of showing a wrong one", async () => {
    await send("tell", { op: "stages", unitId, plan: good() });
    await t.mutation(api.catalog.saveWorkbook, { unitId, parts: [{ id: "I", to: 6, each: 2 }, { id: "II", to: 10 }], levels: [{ to: 6, max: 12 }, { to: 10, max: 20 }], marks: { "7": 5, "8": 4, "9": 6, "10": 5 }, replace: true, key: [...KEY_, { q: 10, parts: [part("i", "99", 5)] }] });
    expect((await t.query(api.teachStages.get, { unitId }))!.stale).toBe("Q10 is in no type.");
    expect((await send("ask", { op: "stages", unitId }))?.stages.stale).toEqual(["Q10 is in no type."]);
  });
});
