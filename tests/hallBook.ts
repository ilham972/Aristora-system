// A made-up question book (the workbook by skill, cut from Teach's list: its skills have Types, its last level is Mixed) for
// the tests of the class of two halls: words and numbers invented here (the repo is public: none of his questions).
// Level 1 = skill 1 (Q1–4), 2·1 and 2·2 = the two strips of skill 2 (Q5–8, Q9–10), 3 = skill 3 (Q11–12), 4 = Mixed (Q13–14).
import type { TestConvex } from "convex-test";
import type { Id } from "../convex/_generated/dataModel";
import type { MasterData } from "../convex/lib/book";
import type { KeyAnswer } from "../convex/lib/key";
import { skillId, type Skill, type SkillTag } from "../convex/lib/skills";
import type schema from "../convex/schema";

export const HALL_DATA = (key: string): MasterData => ({
  kind: "master",
  skills: true,
  parts: [
    { id: "I", from: 1, to: 3, kind: "short", each: 2 },
    { id: "II", from: 4, to: 4, kind: "cards" },
    { id: "I", from: 5, to: 9, kind: "short", each: 2 },
    { id: "II", from: 10, to: 10, kind: "cards" },
    { id: "I", from: 11, to: 11, kind: "short", each: 2 },
    { id: "II", from: 12, to: 14, kind: "cards" },
  ],
  levels: [
    { n: 1, from: 1, to: 4, max: 9, name: "1", skill: skillId(key, 1) },
    { n: 2, from: 5, to: 8, max: 8, name: "2·1", skill: skillId(key, 2) },
    { n: 3, from: 9, to: 10, max: 6, name: "2·2", skill: skillId(key, 2) },
    { n: 4, from: 11, to: 12, max: 5, name: "3", skill: skillId(key, 3) },
    { n: 5, from: 13, to: 14, max: 7, name: "4", skill: skillId(key, 4), mix: true },
  ],
  marks: { "4": 3, "10": 4, "12": 3, "13": 4, "14": 3 },
  was: Array.from({ length: 14 }, (_, i) => i + 1),
});

const box = (v: string) => ({ k: "box" as const, b: [{ v: [v] }] });
const one = (q: number, a: string): KeyAnswer => ({ q, a: `**${a}**`, t: box(a) });
const parts = (q: number, list: [string, string, number][]): KeyAnswer => ({ q, parts: list.map(([p, a, m]) => ({ p, a: `**${a}**`, m, t: box(a) })) });
export const HALL_KEY: KeyAnswer[] = [
  one(1, "1200"), one(2, "345"), one(3, "6070"), parts(4, [["i", "41", 1], ["ii", "42", 1], ["iii", "43", 1]]),
  one(5, "51"), one(6, "62"), one(7, "73"), one(8, "84"), one(9, "95"), parts(10, [["i", "101", 2], ["ii", "102", 2]]),
  one(11, "1101"), one(12, "1202"),
  parts(13, [["i", "131", 1], ["ii", "132", 1], ["iii", "133", 1], ["iv", "134", 1]]), parts(14, [["i", "141", 1], ["ii", "142", 2]]),
];

const TA = ["முதல்", "இரண்டாம்", "மூன்றாம்"];
const EN = ["first", "second", "third"];
export const HALL_SKILLS = (key: string): Skill[] => [
  ...[2, 3, 1].map((types, i): Skill => ({
    id: skillId(key, i + 1),
    ta: `${TA[i]} திறன்`,
    en: `A made-up ${EN[i]} skill`,
    types: Array.from({ length: types }, (_, j) => ({ ta: `${TA[j]} வகை`, en: `A made-up ${EN[j]} type` })),
  })),
  { id: skillId(key, 4), ta: "கலந்த வினாக்கள்", en: "Mixed: questions that need several skills", mix: true },
];
export const HALL_TAGS = (key: string): SkillTag[] => {
  const S = (n: number) => skillId(key, n);
  return [
    { q: 1, s: S(1), t: 1 }, { q: 2, s: S(1), t: 1 }, { q: 3, s: S(1), t: 2 }, { q: 4, s: S(1), t: 2 },
    { q: 5, s: S(2), t: 1 }, { q: 6, s: S(2), t: 1 }, { q: 7, s: S(2), t: 2 }, { q: 8, s: S(2), t: 2 }, { q: 9, s: S(2), t: 2 },
    { q: 10, p: "i", s: S(2), t: 2 }, { q: 10, p: "ii", s: S(2), t: 3 },
    { q: 11, s: S(3), t: 1 }, { q: 12, s: S(3), t: 1 },
    { q: 13, p: "i", s: S(1), t: 2 }, { q: 13, p: "ii", s: S(2), t: 1 }, { q: 13, p: "iii", s: S(2), t: 3 }, { q: 13, p: "iv", s: S(3), t: 1 },
    { q: 14, p: "i", s: S(1), t: 1 }, { q: 14, p: "ii", s: S(3), t: 1 },
  ];
};

const html = (k: KeyAnswer) =>
  k.parts
    ? `<div class="sec first bk"><div class="sh"><div class="st">A made-up lead ${k.q}</div></div>${k.parts.map((p) => `<div class="pt"><div class="rp"><span class="rl">(${p.p})</span><span class="rt">A made-up part</span></div></div>`).join("")}</div>`
    : `<div class="si"><span class="qn">${k.q}</span><div class="sit">A made-up question ${k.q}</div></div>`;

/** The unit's question book put straight into the test's database (`old`: a workbook with its old levels, no practice sheets). */
export async function putHallBook(t: TestConvex<typeof schema>, key: string, o: { old?: boolean } = {}): Promise<Id<"units">> {
  return await t.run(async (ctx) => {
    const unit = (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", key)).first())!;
    const now = Date.now();
    const d = HALL_DATA(key);
    const data: MasterData = o.old
      ? { kind: "master", parts: [{ id: "I", from: 1, to: 4, kind: "short", each: 2 }], levels: [{ n: 1, from: 1, to: 4, max: 8 }] }
      : d;
    const had = await ctx.db.query("books").withIndex("by_unit_stage", (q) => q.eq("unitId", unit._id).eq("stage", "master")).first();
    if (had) await ctx.db.delete(had._id);
    await ctx.db.insert("books", { unitId: unit._id, stage: "master", data, keyCount: HALL_KEY.length, qCount: HALL_KEY.length, updatedAt: now });
    if (o.old) return unit._id;
    await ctx.db.insert("keys", { unitId: unit._id, stage: "master", answers: HALL_KEY, updatedAt: now });
    for (const k of HALL_KEY) await ctx.db.insert("questions", { unitId: unit._id, stage: "master", q: k.q, html: html(k) });
    await ctx.db.insert("bookCss", { unitId: unit._id, stage: "master", css: ".rp{display:flex;gap:2mm}.rl{width:9mm}.qn{font-weight:700;margin-right:2mm}", updatedAt: now });
    await ctx.db.insert("skillTags", { unitId: unit._id, stage: "master", skills: HALL_SKILLS(key), tags: HALL_TAGS(key), by: "test", updatedAt: now });
    return unit._id;
  });
}

/** A level's marks as Save sends them: full, but the questions named (`{ 3: 1 }` = Q3 got 1). */
export function hallItems(level: number, got: Record<number, number> = {}): { q: number; got: number }[] {
  const d = HALL_DATA("G7-U05");
  const l = d.levels.find((x) => x.n === level)!;
  return Array.from({ length: l.to - l.from + 1 }, (_, i) => l.from + i).map((q) => ({ q, got: got[q] ?? d.marks?.[String(q)] ?? 2 }));
}
