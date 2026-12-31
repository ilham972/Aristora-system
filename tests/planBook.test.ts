// The question book cut from Teach's list (31 Dec 2026, the founder: "question book ... only 4 skill ... in the teach tab you
// can see 10 skills ... Why that's not sync"; "new questions also not appear there"; long questions that need several
// skills go to "a last sheet, Mixed"): convex/lib/planBook.ts, the levels and groups it needs (convex/lib/skillBook.ts), what
// a skill's Types and Mixed may be (convex/lib/skills.ts). Made-up skills, questions and answers only (the repo is public).
import { describe, expect, test } from "vitest";
import { checkMaster, isOurs, lvLabel, type MasterData } from "../convex/lib/book";
import type { KeyAnswer } from "../convex/lib/key";
import { apart, cutBook, madeProblem, numbersIn, planTags, withNumbers, type BookNow, type CutBook } from "../convex/lib/planBook";
import { bookLevels, groupLabel, levelLabel, skillGroups, skillLabel, skillLevels, skillWorkbook, storedLevels, typeOf } from "../convex/lib/skillBook";
import { MIX_EN, MIX_TA, severalSkills, skillId, skillKept, skillsProblem, tagKept, type KnownSkill, type Skill, type SkillTag } from "../convex/lib/skills";
import { isBook, placesProblems, stagesProblems, type BookItem, type OwnItem, type StageItem, type TeachPlan } from "../convex/lib/teachStages";
import { levelLines, makeWholeUnit, type PlannedUnit, type WholeUnit } from "../convex/lib/wholeUnit";
import { madeUpPlan, own } from "./stagesPlan";

const UNIT = { key: "G7-U03", grade: 7 };
const S = (n: number) => skillId(UNIT.key, n);
const box = (v: string) => ({ k: "box" as const, b: [{ v: [v] }] });
const part = (p: string, v: string, m: number) => ({ p, a: `**${v}**`, m, t: box(v) });

// By levels, as an upload leaves it: Part I 1–8 (2 marks each), Part II 9–13.
const DATA: MasterData = {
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
const KEY: KeyAnswer[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((q) => ({ q, a: `**${q * 11}**`, t: box(String(q * 11)) })),
  { q: 9, parts: [part("i", "91", 2), part("ii", "92", 2)] },
  { q: 10, parts: [part("i", "101", 1), part("ii", "102", 3)] },
  { q: 11, parts: [part("a", "111", 2), part("b", "112", 2), part("c", "113", 2)] },
  { q: 12, parts: [part("i", "121", 1), part("ii", "122", 2)] },
  { q: 13, parts: [part("i", "130", 5)] },
];
const html = (q: number) => `<div class="si" data-q="${q}"><span class="qn">${q}</span><div class="sit">A made-up question ${q}</div></div>`;
const BOOK: BookNow = { data: DATA, answers: KEY, items: Array.from({ length: 13 }, (_, i) => ({ q: i + 1, html: html(i + 1) })) };

/**
 * Three skills. Q9's two parts ask two Types of skill 2; Q10, Q11 and Q12 belong to two or three skills; three questions of
 * ours, one of them with marks of its own.
 */
const PLAN = (): TeachPlan =>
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
const cut = (book: BookNow = BOOK, plan = PLAN(), before: Skill[] = [], unit = UNIT): CutBook => {
  const r = cutBook(unit, book, plan, before);
  if (typeof r === "string") throw new Error(r);
  return r;
};
const change = (fn: (p: TeachPlan) => void) => {
  const p = PLAN();
  fn(p);
  return p;
};
/** The questions of ours in a plan, in order. */
const ours = (p: TeachPlan): OwnItem[] => p.skills.flatMap((s) => s.types.flatMap((t) => t.d.filter((x): x is OwnItem => !isBook(x))));
const again = (made: CutBook): BookNow => ({ data: made.data, answers: made.answers, items: made.items });
const rowOf = (made: CutBook) => ({ skills: made.skills, tags: made.tags });

describe("the cut: Teach's list becomes the book", () => {
  test("Level n = Teach's skill n, Type by Type in the plan's own order, then Mixed; numbered 1, 2, 3 …", () => {
    const made = cut();
    // Skill 1: Type 1 (Q1, ours, Q2, then the extra Q3), Type 2 (ours; Q10 and Q11 are Mixed). Skill 2: Q5 and the extra Q4;
    // then Type 2: Q6 and Q9, which asks both Types and stands once, at the last. Skill 3. Mixed.
    expect(made.data.was).toEqual([1, 0, 2, 3, 0, 5, 4, 6, 9, 13, 0, 7, 8, 12, 10, 11]);
    expect(made.data.levels.map((l) => [lvLabel(l), l.skill, l.mix ?? false, l.from, l.to, l.max])).toEqual([
      ["1", S(1), false, 1, 5, 11],
      ["2", S(2), false, 6, 9, 10],
      ["3", S(3), false, 10, 13, 11],
      ["4", S(4), true, 14, 16, 13],
    ]);
    expect(checkMaster(made.data)).toEqual([]);
    expect(made.data.skills).toBe(true);
    expect(made.levels.map((l) => l.groups.map((g) => [g.t ?? 0, g.qs]))).toEqual([
      [[1, [1, 2, 3, 4]], [2, [5]]],
      [[1, [6, 7]], [2, [8, 9]]],
      [[1, [10, 11, 12, 13]]],
      [[0, [14, 15, 16]]],
    ]);
  });

  test("Mixed: fewer skills first, then fewer marks, then the old number", () => {
    // Q12 (two skills, 3 marks), Q10 (two, 4), Q11 (three, 6).
    expect(cut().data.was!.slice(13)).toEqual([12, 10, 11]);
    // The same marks: the old number decides.
    const even: BookNow = { ...BOOK, data: { ...DATA, marks: { ...DATA.marks, "12": 4 }, levels: [DATA.levels[0], { ...DATA.levels[1], max: 23 }] }, answers: KEY.map((k) => (k.q === 12 ? { q: 12, parts: [part("i", "121", 2), part("ii", "122", 2)] } : k)) };
    expect(cut(even).data.was!.slice(13)).toEqual([10, 12, 11]);
    // Three skills come last even with the fewest marks.
    const cheap: BookNow = { ...BOOK, data: { ...DATA, marks: { ...DATA.marks, "11": 3 }, levels: [DATA.levels[0], { ...DATA.levels[1], max: 19 }] }, answers: KEY.map((k) => (k.q === 11 ? { q: 11, parts: [part("a", "111", 1), part("b", "112", 1), part("c", "113", 1)] } : k)) };
    expect(cut(cheap).data.was!.slice(13)).toEqual([12, 10, 11]);
  });

  test("a question with parts in two Types of one skill is never Mixed; without mixed questions there is no Mixed", () => {
    const p = madeUpPlan([[{ d: [{ q: 1 }, { q: 2 }, { q: 3 }, { q: 4 }, { q: 5 }], e: [{ q: 6 }, { q: 7 }, { q: 8 }] }, { d: [{ q: 9 }, { q: 10 }], e: [{ q: 11, p: ["a"] }, { q: 12 }, { q: 13 }] }, { d: [{ q: 11, p: ["b"] }, { q: 11, p: ["c"] }] }]]);
    const made = cut(BOOK, p);
    expect(made.skills.map((s) => [s.id, s.mix ?? false])).toEqual([[S(1), false]]);
    expect(made.data.levels.some((l) => l.mix)).toBe(false);
    expect(made.data.was![made.data.was!.length - 1]).toBe(11); // at Type 3, its last
    expect(made.tags.filter((t) => t.q === 13)).toEqual([{ q: 13, p: "a", s: S(1), t: 2 }, { q: 13, p: "b", s: S(1), t: 3 }, { q: 13, p: "c", s: S(1), t: 3 }]);
    // Its parts named at two places of one Type: it stands once, at the first of them.
    const apartInOne = change((x) => ((x.skills[1].types[0].d = [{ q: 9, p: ["i"] }, { q: 5 }, { q: 9, p: ["ii"] }]), x.skills[1].types[1].d.splice(1, 1)));
    expect(cut(BOOK, apartInOne).data.was!.slice(5, 9)).toEqual([9, 5, 4, 6]);
  });

  test("Part I and Part II as runs where they fall; ours are short questions of the grade; marks, free marks", () => {
    const { data } = cut();
    expect(data.parts).toEqual([
      { id: "I", from: 1, to: 8, kind: "short", each: 2 },
      { id: "II", from: 9, to: 10, kind: "cards" },
      { id: "I", from: 11, to: 13, kind: "short", each: 2 },
      { id: "II", from: 14, to: 16, kind: "cards" },
    ]);
    // Ours with 3 marks of its own is Q5; the others follow the short part's 2.
    expect(data.marks).toEqual({ "5": 3, "9": 4, "10": 5, "14": 3, "15": 4, "16": 6 });
    expect(data.free).toEqual([4]); // the old Q3
    // Grades 10 and 11: a short question of ours is Paper I A.
    const ol: BookNow = { ...BOOK, data: { ...DATA, parts: [{ id: "IA", from: 1, to: 8, kind: "short", each: 3 }, { id: "IB", from: 9, to: 13, kind: "cards" }], levels: [{ n: 1, from: 1, to: 8, max: 24 }, DATA.levels[1]] } };
    const g10 = cut(ol, change((p) => delete ours(p)[1].m), [], { key: UNIT.key, grade: 10 });
    expect(g10.data.parts.map((p) => [p.id, p.each])).toEqual([["IA", 3], ["IB", undefined], ["IA", 3], ["IB", undefined]]);
    expect(g10.data.marks!["5"]).toBeUndefined();
    expect(g10.data.levels[0].max).toBe(15);
  });

  test("the key, the printed questions and the tags follow; ours are written from the plan", () => {
    const made = cut();
    expect(made.answers.map((k) => k.q)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(made.answers[2]).toEqual({ ...KEY[1], q: 3 });
    expect(made.answers[15]).toEqual({ ...KEY[10], q: 16 });
    expect(made.answers[1]).toEqual({ q: 2, a: "**962**" });
    expect(made.items.find((x) => x.q === 9)!.html).toBe(html(9));
    expect(made.items.find((x) => x.q === 2)!.html).toMatch(/^<div class="si" data-q="2" data-b="2\.0"><div class="sih"><span class="qn">2<\/span>/);
    // A whole question {q, s, t}; a question placed by its parts one tag a part; no `x`, and nobody carries Mixed.
    expect(made.tags.filter((t) => [1, 2, 9, 14, 16].includes(t.q))).toEqual([
      { q: 1, s: S(1), t: 1 },
      { q: 2, s: S(1), t: 1 },
      { q: 9, p: "i", s: S(2), t: 1 },
      { q: 9, p: "ii", s: S(2), t: 2 },
      { q: 14, p: "i", s: S(2), t: 2 },
      { q: 14, p: "ii", s: S(3), t: 1 },
      { q: 16, p: "a", s: S(1), t: 2 },
      { q: 16, p: "b", s: S(2), t: 2 },
      { q: 16, p: "c", s: S(3), t: 1 },
    ]);
    expect(made.tags.some((t) => t.x || t.s === S(4))).toBe(false);
    expect([...made.map].sort((a, b) => a[0] - b[0])).toEqual([[1, 1], [2, 3], [3, 4], [4, 7], [5, 6], [6, 8], [7, 12], [8, 13], [9, 9], [10, 15], [11, 16], [12, 14], [13, 10]]);
  });

  test("Teach's skills with their Types, their names as plain words; Mixed last; an example each, never for Mixed", () => {
    const made = cut(BOOK, change((p) => ((p.skills[0].en = "Powers like $a^2$"), (p.skills[0].types[0].en = "The type $a^2$"))));
    expect(made.skills[0]).toEqual({ id: S(1), ta: "முதல் திறன்", en: "Powers like a²", eg: 1, types: [{ ta: "முதல் வகை", en: "The type $a^2$" }, { ta: "இரண்டாம் வகை", en: "A made-up second type" }] });
    expect(made.skills[3]).toEqual({ id: S(4), ta: MIX_TA, en: MIX_EN, mix: true });
    expect(MIX_EN).toBe("Mixed: questions that need several skills");
  });

  test("the plan comes back in the book's numbers, ours with theirs; nothing else in it changes", () => {
    const plan = PLAN();
    const before = JSON.stringify(plan);
    const made = cut(BOOK, plan);
    expect(JSON.stringify(plan)).toBe(before); // the plan given is not touched
    expect(made.plan.skills[0].types[0].d).toEqual([{ q: 1 }, { ...own(31), n: 2 }, { q: 3 }]);
    expect(made.plan.skills[0].types[0].e).toEqual([{ q: 4 }]);
    expect(made.plan.skills[1].types[1].d[1]).toEqual({ q: 9, p: ["ii"], lead: true });
    expect(ours(made.plan).map((x) => x.n)).toEqual([2, 5, 11]);
    const bare = (p: TeachPlan) => JSON.stringify(p, (k, v) => (k === "q" || k === "n" ? (typeof v === "number" ? undefined : v) : v));
    expect(bare(made.plan)).toBe(bare(plan));
    expect(stagesProblems(made.plan, made.data, made.answers)).toEqual([]);
  });

  test("a big level is cut in strips of about 20 marks, Mixed too", () => {
    // 14 short questions of ours more in skill 3's Type (five in class at most: two Types of them).
    const many = change((p) => {
      p.skills[2].types.push({ ...p.skills[2].types[0], ta: "இன்னொரு வகை", en: "Another made-up type", d: [40, 41, 42, 43, 44].map((k) => own(k)), e: undefined }, { ...p.skills[2].types[0], ta: "மூன்றாவது வகை", en: "A third made-up type", d: [45, 46, 47, 48, 49].map((k) => own(k)), e: undefined });
      for (const t of p.skills[2].types.slice(1)) delete t.e;
    });
    const made = cut(BOOK, many);
    // 5 + 2 + 2 + 2, then ours 2 each: it closes at 19 (the next would pass 20).
    expect(made.data.levels.filter((l) => l.skill === S(3)).map((l) => [lvLabel(l), l.max])).toEqual([["3·1", 19], ["3·2", 12]]);
    // Mixed: 3 + 15, then 16.
    const heavy: BookNow = { ...BOOK, data: { ...DATA, marks: { ...DATA.marks, "10": 15, "11": 16 }, levels: [DATA.levels[0], { ...DATA.levels[1], max: 43 }] }, answers: KEY.map((k) => (k.q === 10 ? { q: 10, parts: [part("i", "101", 7), part("ii", "102", 8)] } : k.q === 11 ? { q: 11, parts: [part("a", "111", 5), part("b", "112", 5), part("c", "113", 6)] } : k)) };
    const mixed = cut(heavy);
    expect(mixed.data.levels.filter((l) => l.mix).map((l) => [lvLabel(l), l.skill, l.max])).toEqual([["4·1", S(4), 18], ["4·2", S(4), 16]]);
    // Two strips, one group with no heading.
    expect(mixed.levels[3]).toMatchObject({ n: 4, mix: true, max: 34, parts: [{ i: 1, max: 18 }, { i: 2, max: 16 }], groups: [{ key: "mix", qs: [14, 15, 16] }] });
    expect(mixed.levels[3].groups).toHaveLength(1);
  });
});

describe("cut again: whatever changes in Teach", () => {
  test("the same plan gives the same book; the old numbers are the last book's", () => {
    const one = cut();
    const two = cut(again(one), one.plan, one.skills);
    const { was: _a, ...first } = one.data;
    const { was, ...second } = two.data;
    expect(second).toEqual(first);
    expect(was).toEqual([1, 0, 3, 4, 0, 6, 7, 8, 9, 10, 0, 12, 13, 14, 15, 16]);
    expect([two.answers, two.items, two.tags, two.skills, two.plan]).toEqual([one.answers, one.items, one.tags, one.skills, one.plan]);
    expect([...two.map].every(([a, b]) => a === b)).toBe(true);
    expect(two.map.size).toBe(16); // ours too: a teacher's typed answer and a thread stay with them
    // Ours are written from the plan: the book's own words of them are not even looked at.
    const bare = { ...again(one), answers: one.answers.filter((k) => k.q !== 2), items: one.items.filter((x) => x.q !== 2) };
    expect(cut(bare, one.plan, one.skills).answers).toEqual(one.answers);
    // A number in the plan that is no question of ours in this book means nothing.
    const wrong = change((p) => (ours(p)[0].n = 4));
    expect(cut(BOOK, wrong).map.get(4)).toBe(7);
  });

  test("a question of ours taken out, put in or moved: the past papers' come along, ours are written again", () => {
    const one = cut();
    const plan = JSON.parse(JSON.stringify(one.plan)) as TeachPlan;
    plan.skills[0].types[0].d.splice(1, 1); // ours, Q2, goes
    plan.skills[1].types[0].d.push(own(60)); // a new one in skill 2
    const two = cut(again(one), plan, one.skills);
    expect(two.data.was).toEqual([1, 3, 4, 0, 6, 0, 7, 8, 9, 10, 0, 12, 13, 14, 15, 16]);
    expect(two.map.has(2)).toBe(false);
    expect(two.map.get(5)).toBe(4); // ours of Type 2 keeps its thread
    expect(two.answers[5]).toEqual({ q: 6, a: "**3601**" });
    expect(two.items.some((x) => x.html.includes(">31<"))).toBe(false);
    expect(two.data.free).toEqual([3]);
  });

  test("a skill keeps its permanent key and its example only under the same English name; Mixed keeps its own", () => {
    const before: Skill[] = [
      { id: S(1), ta: "பழையது", en: "A made-up  THIRD skill!", eg: 8, k: "k7" },
      { id: S(2), ta: "வேறு", en: "Something else", eg: 1, k: "k8" },
      { id: S(3), ta: "கலந்த", en: MIX_EN, k: "k9", mix: true },
    ];
    const made = cut(BOOK, PLAN(), before);
    // The third skill was number 1: its key and its example (the old Q8 = Q13) follow the name, never the number.
    expect(made.skills.map((s) => [s.id, s.k, s.eg])).toEqual([[S(1), undefined, 1], [S(2), undefined, 6], [S(3), "k7", 13], [S(4), "k9", undefined]]);
    // Two skills of one name: a key is one skill's.
    const twins = change((p) => (p.skills[0].en = p.skills[2].en));
    expect(cut(BOOK, twins, before).skills.map((s) => s.k)).toEqual(["k7", undefined, undefined, "k9"]);
  });

  test("refused in plain words, the first thing that stops it", () => {
    const no = (book: Partial<BookNow>, plan = PLAN()) => {
      const r = cutBook(UNIT, { ...BOOK, ...book }, plan);
      return typeof r === "string" ? r : "made";
    };
    expect(no({ data: { ...DATA, parts: [{ id: "I", from: 56, to: 63, kind: "short", each: 2 }], levels: [{ n: 1, from: 56, to: 63, max: 16 }] } })).toMatch(/^A topic tute's past papers go on from its ladder/);
    expect(no({}, change((p) => delete p.skills[0].types[0].e))).toBe("Teach's list doesn't fit this book: Q3 is in no type.");
    expect(no({}, change((p) => (p.skills[0].types[0].e = [{ q: 3 }, { q: 4 }, { q: 5 }, { q: 6 }, { q: 7 }])))).toMatch(/Q4 has two places.* … 4 things in all\.$/);
    expect(no({ data: { ...DATA, marks: { ...DATA.marks, "12": undefined as unknown as number } } })).toBe("Q12's marks aren't in the app: upload the workbook with its marks first.");
    expect(no({ answers: KEY.filter((k) => k.q !== 7) })).toBe("Q7 has no answer in the app's key: the question book needs every answer.");
    expect(no({ items: BOOK.items.filter((x) => x.q !== 6) })).toBe("Q6 is not in the app as printed: the question book prints every question.");
    // The slots a past paper's question prints are its key's: the last look at the finished book.
    expect(no({ items: BOOK.items.map((x) => (x.q === 6 ? { q: 6, html: `${x.html}<span class="ab" data-fill="1"></span><span class="ab" data-fill="2"></span>` } : x)), answers: KEY.map((k) => (k.q === 6 ? { q: 6, a: "**66**", t: { k: "fill", b: [{ v: ["66"] }] } } : k)) })).toBe("Question 8: the book prints 2 blanks, its key uses 1.");
    // Ours: said by its place in Teach, not by a number nobody knows yet.
    expect(no({}, change((p) => (ours(p)[1].k = { k: "fill", b: [{ v: ["7"] }] })))).toBe("Skill 1, type 2, our question “32² + 1 ஐக் காண்க.”: the book prints 0 blanks, its key uses 1.");
    expect(no({}, change((p) => (ours(p)[2].k = { k: "box", b: [{ v: ["ஒரு சொல்"] }] })))).toMatch(/^Skill 3, type 1, our question .*: a box answer the phone can't type/);
    expect(no({}, change((p) => (ours(p)[2].fig = `<svg viewBox="0 0 9 9">${"<path/>".repeat(40_000)}</svg>`)))).toMatch(/its drawing is too big to print/);
  });
});

describe("one list, or apart", () => {
  const said = (made: CutBook, plan: TeachPlan | null = made.plan, row = rowOf(made), data = made.data, key = made.answers) => apart(plan, key, row, data);
  const teach = (fn: (p: TeachPlan) => void) => {
    const made = cut();
    const p = JSON.parse(JSON.stringify(made.plan)) as TeachPlan;
    fn(p);
    return said(made, p);
  };

  test("nothing to say when the book is the cut of the plan, or the unit has no plan", () => {
    expect(said(cut())).toBe("");
    expect(said(cut(), null)).toBe("");
    // The database gives an object's fields in its own order: still the same answer.
    const made = cut(BOOK, change((p) => (ours(p)[0].k = { k: "box", b: [{ v: ["962"], same: true }] })));
    const key = made.answers.map((k) => (k.t?.k === "box" && k.q === 2 ? { t: { b: [{ same: true, v: ["962"] }], k: "box" as const }, q: 2, a: k.a } : k));
    expect(said(made, made.plan, rowOf(made), made.data, key)).toBe("");
  });

  test("the skills: how many, their names, their Types", () => {
    const old = { skills: [{ id: S(1), ta: "பழைய", en: "Old" }], tags: [{ q: 1, s: S(1) }] };
    expect(apart(PLAN(), KEY, old, DATA)).toBe("Teach has 3 skills, this book has 1.");
    expect(apart(PLAN(), KEY, null, DATA)).toBe("Teach has 3 skills, this book has none.");
    expect(apart(madeUpPlan([[{ d: [{ q: 1 }, { q: 2 }] }]]), KEY, { skills: [], tags: [] }, DATA)).toBe("Teach has 1 skill, this book has none.");
    expect(teach((p) => (p.skills[1].en = "Another name"))).toBe("1 skill has another name in Teach.");
    expect(teach((p) => p.skills.slice(0, 2).forEach((s, i) => (s.ta = `பெயர் ${i}`)))).toBe("2 skills have other names in Teach.");
    expect(teach((p) => p.skills[0].types.push({ ...p.skills[0].types[0], ta: "புதிய", d: [], e: undefined }))).toBe("Skill 1 has 3 Types in Teach, 2 in this book.");
    expect(teach((p) => (p.skills[2].types[0].ta = "வேறு வகை"))).toBe("A Type of skill 3 has another name in Teach.");
    const made = cut();
    expect(said(made, made.plan, { skills: made.skills.map(({ types: _t, ...s }) => s), tags: made.tags })).toBe("This book has no Types yet.");
  });

  test("the questions: ours in it, with Teach's answer; each in Teach's Type; a book by levels", () => {
    expect(teach((p) => p.skills[0].types[0].d.push(own(70)))).toBe("1 of Teach's new questions is not in this book.");
    expect(teach((p) => p.skills.forEach((s) => s.types[0].d.push(own(70 + s.ta.length))))).toBe("3 of Teach's new questions are not in this book.");
    expect(teach((p) => (ours(p)[1].n = ours(p)[0].n))).toBe("1 of Teach's new questions is not in this book."); // one number, two questions
    expect(teach((p) => (ours(p)[0].a = "$963$"))).toBe("The answer of 1 new question changed in Teach.");
    expect(teach((p) => (ours(p)[0].k = { k: "box", b: [{ v: ["962"] }] }))).toBe("The answer of 1 new question changed in Teach.");
    expect(teach((p) => (ours(p)[1].m = 4))).toBe("The answer of 1 new question changed in Teach.");
    expect(teach((p) => p.skills[0].types[0].d.splice(1, 1))).toBe("1 question of this book is not in Teach any more.");
    expect(teach((p) => delete p.skills[0].types[0].e)).toBe("Teach's list doesn't fit this book: Q4 is in no type.");
    // Q8 to the other Type of its skill; a question's part to another skill.
    expect(teach((p) => (p.skills[1].types[1].d.shift(), p.skills[1].types[0].d.push({ q: 8 })))).toBe("1 question stands elsewhere in Teach.");
    expect(teach((p) => ((p.skills[1].types[1].e = undefined), (p.skills[2].types[0].e![1] = { q: 14 })))).toBe("1 question stands elsewhere in Teach.");
    // The same skills and tags on a book that was never cut.
    const made = cut();
    expect(said(made, made.plan, rowOf(made), { ...made.data, skills: undefined })).toBe("This book still has its old levels.");
    // A joined question in its last skill's level, as the old skill books have it: not Teach's Mixed.
    const joined = { ...made.data, levels: made.data.levels.map((l) => (l.mix ? { n: l.n, from: l.from, to: l.to, max: l.max, name: "3", skill: S(3) } : l)) };
    expect(said(made, made.plan, rowOf(made), joined)).toBe("3 questions stand elsewhere in Teach.");
  });

  test("our questions' numbers are the app's: carried over a save word for word, never taken from a chat", () => {
    const made = cut();
    const typed = PLAN(); // as a chat writes it: no numbers of ours
    typed.skills.forEach((s, i) => s.types.forEach((t, j) => ((t.d = made.plan.skills[i].types[j].d.map((x) => (isBook(x) ? x : (({ n: _n, ...rest }) => rest)(x)))), (t.e = made.plan.skills[i].types[j].e))));
    ours(typed)[2].n = 99; // a chat's own number means nothing
    expect(ours(withNumbers(typed, made.plan, made.data)).map((x) => x.n)).toEqual([2, 5, 11]);
    expect(said(made, withNumbers(typed, made.plan, made.data))).toBe("");
    // One changed (its answer's kind) and one new: those two are not in the book yet.
    ours(typed)[0].k = { k: "box", b: [{ v: ["962"] }] };
    typed.skills[1].types[0].d.push({ ...own(80), n: 7 } as StageItem);
    const next = withNumbers(typed, made.plan, made.data);
    expect(ours(next).map((x) => x.n)).toEqual([undefined, 5, undefined, 11]);
    expect(said(made, next)).toBe("2 of Teach's new questions are not in this book.");
    // A book saved whole since: the old numbers are nobody's.
    expect(ours(numbersIn(made.plan, DATA)).map((x) => x.n)).toEqual([undefined, undefined, undefined]);
    expect(ours(withNumbers(made.plan, null, made.data)).map((x) => x.n)).toEqual([undefined, undefined, undefined]);
    // Not a plan: left for the save's own check.
    expect(withNumbers(7 as unknown as TeachPlan, null, null)).toBe(7);
  });

  test("a cut book's own questions need no place in the plan, and a past paper's place is never one of ours", () => {
    const made = cut();
    expect([1, 2, 5, 11, 16].map((q) => isOurs(made.data, q))).toEqual([false, true, true, true, false]);
    expect(placesProblems(made.plan, made.data, made.answers)).toEqual([]);
    const p = JSON.parse(JSON.stringify(made.plan)) as TeachPlan;
    p.skills[0].types[0].e = [{ q: 4 }, { q: 11 }];
    expect(placesProblems(p, made.data, made.answers)).toEqual(["skill 1, type 1: Q11 is one of our own questions, not a past paper's (its words stand in the plan itself)."]);
    expect(planTags(made.plan, [S(1), S(2), S(3)])).toEqual(made.tags);
  });
});

describe("what a chat may write beside a question of ours", () => {
  test("its marks, its room and its kind are checked with the plan", () => {
    const wrong = (fn: (x: OwnItem) => void) => stagesProblems(change((p) => fn(ours(p)[0])), DATA, KEY).join("\n");
    expect(wrong((x) => Object.assign(x, { m: 3, mm: 0, k: { k: "box", b: [{ v: ["962"] }] } }))).toBe("");
    for (const m of [0, 11, 2.5]) expect(wrong((x) => (x.m = m))).toBe("Skill 1, type 1, Stage 3 question 2: its marks are 1 to 10.");
    for (const mm of [-1, 121, "8" as unknown as number]) expect(wrong((x) => (x.mm = mm))).toBe("Skill 1, type 1, Stage 3 question 2: its room to write is 0 to 120 mm.");
    expect(wrong((x) => (x.k = { k: "wheel" } as never))).toBe("Skill 1, type 1, Stage 3 question 2: an answer kind the app doesn't know.");
    expect(wrong((x) => (x.k = { k: "box", b: [{ v: ["ஒரு சொல்"] }] }))).toMatch(/Stage 3 question 2: a box answer the phone can't type/);
  });
});

describe("a skill's Types, a tag's Type, and Mixed (lib/skills.ts)", () => {
  const made = cut();
  const none = new Map<string, KnownSkill>();
  const check = (fn: (f: { skills: Skill[]; tags: SkillTag[] }) => void = () => {}, known = none) => {
    const f = JSON.parse(JSON.stringify(rowOf(made))) as { skills: Skill[]; tags: SkillTag[] };
    fn(f);
    return skillsProblem(UNIT.key, made.data, made.answers, f, known);
  };
  test("a cut book passes; Types: one to eight, both names, words the app can draw, 90 letters", () => {
    expect(check()).toBe("");
    expect(check((f) => (f.skills[0].types = []))).toBe(`Skill ${S(1)}: 1 to 8 Types.`);
    expect(check((f) => (f.skills[0].types = Array.from({ length: 9 }, () => ({ ta: "அ", en: "a" }))))).toBe(`Skill ${S(1)}: 1 to 8 Types.`);
    expect(check((f) => (f.skills[0].types![1].en = ""))).toBe(`Skill ${S(1)}, Type 2: its Tamil and its English name (no words).`);
    expect(check((f) => (f.skills[0].types![0].ta = "அ".repeat(91)))).toBe(`Skill ${S(1)}, Type 1: its Tamil and its English name (91 letters; 90 at most).`);
    expect(check((f) => (f.skills[0].types![0].ta = "$a^2"))).toMatch(/Type 1: .*no second \$/);
    // Teach's names are up to 90 letters: a skill with Types keeps the whole of it, any other skill 80 as before.
    expect(check((f) => (f.skills[0].en = "x".repeat(90)))).toBe("");
    expect(check((f) => (f.skills[0].en = "x".repeat(91)))).toMatch(/90 letters at most/);
  });
  test("a tag's Type is one of its skill's", () => {
    expect(check((f) => (f.tags[0].t = 3))).toBe(`Question 1: skill ${S(1)} has Types 1 to 2, not Type 3.`);
    expect(check((f) => (f.tags.find((t) => t.q === 9 && t.p === "ii")!.t = 0))).toBe(`Question 9 part ii: skill ${S(2)} has Types 1 to 2, not Type 0.`);
    expect(check((f) => delete f.skills[0].types)).toBe(`Question 1: skill ${S(1)} has no Types, not Type 1.`);
  });
  test("Mixed: the last one, once, carried by nobody, only when a question needs two of the unit's own skills", () => {
    expect(check((f) => f.skills.unshift(f.skills.pop()!))).toBe(`Skill ${S(4)}: Mixed is the last one, once.`);
    expect(check((f) => (f.skills[3].mix = false as never))).toBe(`Skill ${S(4)}: "mix" is true, or not there.`);
    expect(check((f) => (f.skills[3].eg = 14))).toBe(`Skill ${S(4)}: Mixed has no Types and no example of its own.`);
    expect(check((f) => (f.tags[0] = { q: 1, s: S(4) }))).toBe("Question 1 carries Mixed: a question carries the skills it needs.");
    expect(check((f) => (f.tags[0].x = [S(4)]))).toBe("Question 1 carries Mixed: a question carries the skills it needs.");
    // Another unit's skill beside this unit's is not "several skills of this unit".
    const other = "G7-U01-S2";
    const known = new Map([[other, { unit: "G7-U01", ta: "வேறு", en: "Another unit's" }]]);
    const alone = (f: { tags: SkillTag[] }) => (f.tags = f.tags.map((t) => (t.q >= 14 ? { ...t, s: S(3), t: 1, x: [other] } : t)));
    expect(check(alone, known)).toBe(`Skill ${S(4)} (${MIX_EN}) has no question: each one needs one skill of this unit.`);
    expect(check((f) => (alone(f), f.skills.pop()), known)).toBe("");
    expect([...severalSkills(UNIT.key, made.tags)]).toEqual([14, 15, 16]);
  });
  test("a save copies a skill and a tag with everything they have", () => {
    const s: Skill = { id: S(1), ta: " அ ", en: " a ", eg: 1, k: "k1", types: [{ ta: " வ ", en: " t " }], mix: true };
    expect(skillKept({ ...s, more: 1 } as Skill)).toEqual({ id: S(1), ta: "அ", en: "a", eg: 1, k: "k1", types: [{ ta: "வ", en: "t" }], mix: true });
    expect(tagKept({ q: 1, p: "i", s: S(1), x: [S(2)], t: 2, more: 1 } as SkillTag)).toEqual({ q: 1, p: "i", s: S(1), x: [S(2)], t: 2 });
    expect(Object.keys(skillKept({ id: S(1), ta: "அ", en: "a" }))).toEqual(["id", "ta", "en"]);
    expect(Object.keys(tagKept({ q: 1, s: S(1), x: [] }))).toEqual(["q", "s"]);
  });
});

describe("levels and groups with Types (lib/skillBook.ts)", () => {
  test("a group = the same skills and the same Type; a book without Types as before", () => {
    const tags: SkillTag[] = [{ q: 1, s: S(1), t: 2 }, { q: 2, s: S(1), t: 1 }, { q: 3, s: S(1), t: 1 }, { q: 4, s: S(1) }, { q: 9, p: "i", s: S(1), t: 1 }, { q: 9, p: "ii", s: S(1), t: 2 }];
    expect(skillGroups(DATA, tags).map((g) => [g.key, g.t, g.qs])).toEqual([[S(1), undefined, [4]], [`${S(1)}·t1`, 1, [2, 3]], [`${S(1)}·t2`, 2, [1, 9]]]);
    expect([typeOf(tags, 9), typeOf(tags, 4), typeOf(tags, 50)]).toEqual([2, undefined, undefined]);
    const plain = tags.map(({ t: _t, ...x }) => x);
    expect(skillGroups(DATA, plain)).toEqual([{ key: S(1), skills: [S(1)], qs: [1, 2, 3, 4, 9] }]);
  });
  test("not stored yet: with a Mixed entry a question of two own skills goes there, else to its last skill's level", () => {
    const made = cut();
    // The cut's tags on the book by levels: the same levels as the cut makes (without ours).
    const past = made.tags.filter((t) => !isOurs(made.data, t.q)).map((t) => ({ ...t, q: made.data.was![t.q - 1] }));
    const { levels, number } = skillLevels(UNIT.key, DATA, past, made.skills);
    expect(levels.map((l) => [l.n, l.mix ?? false, l.groups.map((g) => [g.t, g.qs])])).toEqual([
      [1, false, [[1, [1, 2, 3]]]],
      [2, false, [[1, [4, 5]], [2, [6, 9]]]],
      [3, false, [[1, [7, 8, 13]]]],
      [4, true, [[undefined, [12, 10, 11]]]],
    ]);
    expect(number.get(12)).toBe(11);
    // Made the workbook from its tags: its Mixed level is one there too.
    const book = skillWorkbook(DATA, levels, number);
    expect(typeof book === "string" ? book : book.data.levels.map((l) => [lvLabel(l), l.mix ?? false])).toEqual([["1", false], ["2", false], ["3", false], ["4", true]]);
    // Ids alone (or no Mixed entry): the rule of 22 Nov 2026.
    expect(skillLevels(UNIT.key, DATA, past, [S(1), S(2), S(3)]).levels.map((l) => l.qs.length)).toEqual([3, 5, 5]);
  });
  test("stored: Mixed is one group with no Type; a skill whose questions are all in Mixed keeps an empty place", () => {
    const made = cut();
    const back = storedLevels(UNIT.key, made.data, made.tags);
    expect(back.levels.map((l) => [l.n, l.mix, l.groups.length])).toEqual([[1, undefined, 2], [2, undefined, 2], [3, undefined, 1], [4, true, 1]]);
    expect(back.levels[3].groups[0]).toEqual({ key: "mix", skills: [S(1), S(2), S(3)], qs: [14, 15, 16] });
    // Skill 1 asked only inside long questions of two skills.
    const p = madeUpPlan([[{ d: [{ q: 10, p: ["i"] }, { q: 11, p: ["a"] }] }], [{ d: [1, 2, 3, 4, 5].map((q) => ({ q })), e: [6, 7, 8, 9, 12, 13].map((q): BookItem => ({ q })) }, { d: [{ q: 10, p: ["ii"] }, { q: 11, p: ["b", "c"] }] }]]);
    const idle = cut(BOOK, p);
    expect(idle.data.levels.map(lvLabel)).toEqual(["2", "3"]);
    expect(idle.levels.map((l) => [l.n, l.qs.length])).toEqual([[1, 0], [2, 11], [3, 2]]);
    expect(bookLevels(UNIT.key, idle.data, idle.tags, idle.skills).levels[0]).toMatchObject({ n: 1, skill: S(1), qs: [], parts: [] });
    expect(levelLines(idle.levels, new Map())[0]).toBe(`Level 1 · ${S(1)} · no question of its own (each one also needs another skill: they are in Mixed): its number is skipped in print`);
    expect(apart(idle.plan, idle.answers, rowOf(idle), idle.data)).toBe("");
  });
  test("said as people read it: S3, or Mixed", () => {
    const made = cut();
    expect(made.data.levels.map((l) => levelLabel(UNIT.key, l))).toEqual(["S1", "S2", "S3", "Mixed"]);
    expect(made.levels.map((l) => levelLabel(UNIT.key, l))).toEqual(["S1", "S2", "S3", "Mixed"]);
    expect([levelLabel(UNIT.key, {}), skillLabel(UNIT.key, S(4)), groupLabel(UNIT.key, [S(1), S(2)])]).toEqual(["", "S4", "S1 + S2"]);
  });
});

describe("a whole unit with Teach's plan (lib/wholeUnit.ts)", () => {
  const request = (over: Partial<WholeUnit & PlannedUnit> = {}): PlannedUnit => ({
    parts: [{ id: "I", to: 8, each: 2 }, { id: "II", to: 13 }],
    levels: DATA.levels.map((l) => ({ to: l.to, max: l.max })),
    marks: DATA.marks,
    answers: KEY,
    items: BOOK.items,
    css: ".qn { font-weight: 700; }",
    plan: PLAN(),
    ...over,
  });
  const none = new Map<string, KnownSkill>();
  test("the unit is the cut of its plan, and the plan comes with it", () => {
    const made = makeWholeUnit(UNIT, request(), none);
    if (typeof made === "string") throw new Error(made);
    const same = cut({ ...BOOK, data: { ...DATA, free: undefined } });
    expect([made.data, made.answers, made.items, made.tags, made.skills, made.plan]).toEqual([{ ...same.data }, same.answers, same.items, same.tags, same.skills, same.plan]);
    expect(made.css).toBe(".qn { font-weight: 700; }");
    expect(madeProblem(UNIT.key, made)).toBe("");
    // The skills the unit had: a key stays under the same name.
    const kept = makeWholeUnit(UNIT, request(), none, [{ id: S(3), ta: "அ", en: "A made-up first skill", k: "k5" }]);
    expect(typeof kept === "string" ? kept : kept.skills.map((s) => s.k)).toEqual(["k5", undefined, undefined, undefined]);
  });
  test("with skills and tags or with a plan, never both; the plan is checked as a save of it", () => {
    expect(makeWholeUnit(UNIT, request({ skills: [], tags: [] }), none)).toBe("A whole unit comes with its skills and tags, or with Teach's plan, not with both.");
    expect(makeWholeUnit(UNIT, request({ css: 7 as never }), none)).toBe("A whole unit needs its parts, levels, answers, questions as printed, style and Teach's plan.");
    expect(makeWholeUnit(UNIT, request({ plan: change((p) => (p.skills[0].types[0].t = [])) }), none)).toBe("Teach's plan: Skill 1, type 1: Stage 2 needs 1 to 4 questions of it.");
    expect(makeWholeUnit(UNIT, request({ plan: 7 as never }), none)).toBe("Teach's plan: Not a plan of stages (v 1, its skills).");
    // A number a chat wrote on one of ours means nothing here.
    const n = makeWholeUnit(UNIT, request({ plan: change((p) => (ours(p)[0].n = 5)) }), none);
    expect(typeof n === "string" ? n : ours(n.plan!).map((x) => x.n)).toEqual([2, 5, 11]);
  });
  test("skills and tags as before, with a Mixed entry among the skills: its level is the last", () => {
    const made = cut();
    const past = made.tags.filter((t) => !isOurs(made.data, t.q)).map((t) => ({ ...t, q: made.data.was![t.q - 1] }));
    const { plan: _p, ...book } = request();
    const whole = makeWholeUnit(UNIT, { ...book, skills: made.skills.map(({ eg: _e, ...s }) => s), tags: past }, none);
    if (typeof whole === "string") throw new Error(whole);
    expect(whole.levels.map((l) => [l.n, l.mix ?? false, l.qs.length])).toEqual([[1, false, 3], [2, false, 4], [3, false, 3], [4, true, 3]]);
    expect(whole.data.levels.map((l) => l.mix ?? false)).toEqual([false, false, false, true]);
    expect([whole.plan, whole.skills[0].types?.length, whole.tags[0].t]).toEqual([null, 2, 1]);
  });
});
