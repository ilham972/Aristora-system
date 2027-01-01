// Which unit is in the class of two halls (1 Jan 2027, convex/lib/sheetUnits.ts): nobody ticks it and nothing is uploaded; its
// skills on Teach, a theory sheet for each as it is now and the question book cut from that list are one list, and its small
// row follows every save of one of the three by itself. Along the real roads: the Claude link, his button on the Question book tab,
// a word he changes on a sheet. Made-up unit only (the repo is public).
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { seal, sha256, toB64, unseal } from "../convex/lib/seal";
import type { TeachPlan } from "../convex/lib/teachStages";
import schema from "../convex/schema";
import { BOOK, DATA, KEY, PLAN, UNIT } from "./cutUnit";
import { addPerson, asOwner, asPhone } from "./helpers";
import { trace } from "./scale/meter";
import { madeUpSheet } from "./theoryPlan";

const ID = "TestUnits031";
const SECRET = new Uint8Array(32).map((_, i) => (i * 5 + 9) & 255);
const TYPES = PLAN().skills.map((s) => s.types.length); // three skills

describe("a unit gets into the halls by itself, and out again", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let unitId: Id<"units">;
  let at = 0;
  let seq = 0;
  const nonce = () => sha256(new TextEncoder().encode(`units ${++seq}`)).subarray(0, 16);
  const tell = async (req: Record<string, unknown>) => {
    const r = await raw.mutation(api.link.tell, { id: ID, box: seal(SECRET, nonce(), JSON.stringify({ t: ++at, unitId, ...req })) });
    const o = JSON.parse(unseal(SECRET, r.box)!.words) as Record<string, any>;
    if (!o.ok) throw new Error(o.error);
    return o;
  };
  const row = () => raw.run(async (ctx) => ((await ctx.db.query("sheetUnits").collect())[0] ?? null) as Doc<"sheetUnits"> | null);
  const miss = async () => (await row())?.miss ?? "";
  const sheet = (s: number, types = TYPES[s - 1]) => tell({ op: "theory", skill: s, version: 1, sheet: madeUpSheet(types, s) });
  const stages = (plan: TeachPlan, more: Record<string, unknown> = {}) => tell({ op: "stages", plan, ...more });
  const units = () => t.query(api.halls.units, {});

  const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  beforeEach(async () => {
    raw = fresh();
    t = await asOwner(raw);
    unitId = await raw.run(async (ctx) => {
      const u = await ctx.db.insert("units", { grade: 7, code: "U03", key: UNIT.key, term: 1, order: 3, en: "A made-up unit", ta: "ஒரு அலகு" });
      await ctx.db.insert("books", { unitId: u, stage: "master", data: DATA, updatedAt: 1, keyCount: 13, qCount: 13 });
      await ctx.db.insert("keys", { unitId: u, stage: "master", answers: KEY, updatedAt: 1 });
      for (const it of BOOK.items) await ctx.db.insert("questions", { unitId: u, stage: "master", ...it });
      return u;
    });
    await t.mutation(api.link.open, { id: ID, key: toB64(SECRET) });
    at = Date.now();
  });
  /** Everything there: the skills, the sheets, the cut. */
  const ready = async () => {
    await stages(PLAN());
    for (const s of [1, 2, 3]) await sheet(s);
    await t.mutation(api.skillBook.cut, { unitId });
  };

  test("step by step: what is still missing stands in its row, in words; with the last piece it is in, with the cut's own stamp", async () => {
    expect(await row()).toBeNull(); // a unit with no skills on Teach says nothing
    await stages(PLAN());
    expect(await row()).toMatchObject({ v: 0, n: 3, skills: ["முதல் திறன்", "இரண்டாம் திறன்", "மூன்றாம் திறன்"], types: TYPES, miss: "Skills 1, 2 and 3 have no theory sheet yet" });
    await sheet(1);
    await sheet(3);
    expect(await miss()).toBe("Skill 2 has no theory sheet yet");
    await sheet(2);
    expect(await miss()).toBe("The question book doesn't follow Teach: Teach has 3 skills, this book has none");
    expect(await units()).toEqual([]);
    await t.mutation(api.skillBook.cut, { unitId });
    const since = await raw.run(async (ctx) => ((await ctx.db.query("books").collect())[0].data as { since?: number }).since);
    expect(await row()).toMatchObject({ v: since, n: 3, mix: true });
    expect([await miss(), (await row())!.book]).toEqual(["", undefined]);
    expect(await units()).toMatchObject([{ u: unitId, grade: 7, code: "U03", n: 3, mix: true, v: since, ta: "ஒரு அலகு", types: TYPES }]);
  });

  test("the question book first, the last theory sheet last: ready with that sheet", async () => {
    await stages(PLAN(), { cut: true });
    expect(await miss()).toBe("Skills 1, 2 and 3 have no theory sheet yet");
    for (const s of [3, 1]) await sheet(s);
    expect((await row())!.v).toBe(0);
    await sheet(2);
    expect(await row()).toMatchObject({ mix: true });
    expect((await row())!.v).toBeGreaterThan(1);
    expect(await miss()).toBe("");
  });

  test("a word he changes on a sheet changes nothing of it, and the question book is not read again for it", async () => {
    await ready();
    const before = await row();
    const { trace: seen } = await trace(() => t.mutation(api.theory.edit, { unitId, s: 1, path: "say", to: "வேறு தலைப்பு" }));
    expect(await row()).toEqual(before);
    expect(seen.writes.map((w) => w.table)).not.toContain("sheetUnits");
    // (The edit itself reads the unit's book once, to check the sheet against Teach; its key and its tags are nobody's here.)
    expect([seen.tables.keys, seen.tables.skillTags]).toEqual([undefined, undefined]);
  });

  test("Teach changes: out, with the reason; who is in the unit keeps its last shape; made one list again, it has another version", async () => {
    await ready();
    const first = (await row())!;
    const more = await raw.run(async (ctx) => (await ctx.db.query("teachPlans").collect())[0].plan as TeachPlan);
    const named = structuredClone(more);
    named.skills[2] = { ...named.skills[2], ta: "வேறு திறன்", en: "Another made-up skill" };
    await stages(named);
    expect(await row()).toMatchObject({ v: first.v, n: 3, mix: true, skills: first.skills, miss: "Skill 3 changed on Teach: its theory sheet is the old one" });
    expect(await units()).toMatchObject([{ v: first.v, n: 3, skills: first.skills, miss: "Skill 3 changed on Teach: its theory sheet is the old one" }]);
    await sheet(3);
    expect(await miss()).toBe("The question book doesn't follow Teach: 1 skill has another name in Teach");
    await t.mutation(api.skillBook.cut, { unitId });
    const again = (await row())!;
    expect(again.miss).toBeUndefined();
    expect(again.v).toBeGreaterThan(first.v);
    expect(again.skills[2]).toBe("வேறு திறன்");
    // Put back as it was, without a new cut: one list no more.
    await stages(more);
    expect(await miss()).toBe("Skill 3 changed on Teach: its theory sheet is the old one");
  });

  test("a skill with another number of Types than its sheet: the sheet is an old one, also on the T page", async () => {
    await ready();
    const plan = await raw.run(async (ctx) => (await ctx.db.query("teachPlans").collect())[0].plan as TeachPlan);
    // Skill 3's one Type becomes two, under the same name of the skill.
    const [one] = plan.skills[2].types;
    const two = { ...(JSON.parse(JSON.stringify(one).replace(/\$(\d{3}) /g, "$9$1 ")) as typeof one), ta: "இரண்டாம் வகை", en: "A made-up second type", d: one.d.slice(2) };
    plan.skills[2].types = [{ ...one, d: one.d.slice(0, 2), e: undefined }, two];
    await stages(plan);
    expect(await miss()).toBe("Skill 3 changed on Teach: its theory sheet is the old one");
    expect((await t.query(api.theory.unit, { unitId }))!.list.map((l) => l.old)).toEqual([false, false, true]);
    // A line from before it kept its sheet's number of Types is looked up once, and then knows it.
    await raw.run(async (ctx) => {
      const h = (await ctx.db.query("theoryUnits").collect())[0];
      await ctx.db.patch(h._id, { list: h.list.map(({ types: _t, ...l }) => l) });
    });
    await stages(plan);
    expect(await miss()).toBe("Skill 3 changed on Teach: its theory sheet is the old one");
    expect((await raw.run(async (ctx) => (await ctx.db.query("theoryUnits").collect())[0].list)).map((l) => l.types)).toEqual(TYPES);
  });

  test("units that were ready before there were such rows: made by the clock, once", async () => {
    await ready();
    const was = (await row())!;
    await raw.run(async (ctx) => await ctx.db.delete(was._id));
    expect(await units()).toEqual([]);
    expect(await raw.mutation(internal.halls.fillUnits, {})).toBe(1);
    expect(await row()).toMatchObject({ v: was.v, n: 3, mix: true });
    expect(await raw.mutation(internal.halls.fillUnits, {})).toBe(0);
  });

  test("the chat reads it in the list of units: in the halls, what is missing, or nothing on Teach", async () => {
    const said = async () => {
      const r = await raw.query(api.link.ask, { id: ID, box: seal(SECRET, nonce(), JSON.stringify({ t: at, op: "books" })) });
      return (JSON.parse(unseal(SECRET, r.box)!.words) as { units: { key: string; halls: string | null }[] }).units.find((u) => u.key === UNIT.key)!.halls;
    };
    expect(await said()).toBeNull();
    await stages(PLAN());
    expect(await said()).toBe("Skills 1, 2 and 3 have no theory sheet yet");
    for (const s of [1, 2, 3]) await sheet(s);
    await t.mutation(api.skillBook.cut, { unitId });
    expect(await said()).toBe("");
  });

  test("only who may open the halls reads the units", async () => {
    await addPerson(raw, { name: "Nila", token: "nila-units-token-0123456789abcdefghijklmnop", tabs: ["correction"], can: ["books"] });
    await expect(asPhone(raw, "nila-units-token-0123456789abcdefghijklmnop").query(api.halls.units, {})).rejects.toThrow("the Halls page");
  });
});
