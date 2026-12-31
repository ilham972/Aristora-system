// The question book cut from Teach's list, on the server (31 Dec 2026, the founder: "in the teach tab you can see 10 skills.
// That's big problem. Why that's not sync"): his button on the T page (convex/skillBook.ts `cut`), a chat's save of the stages
// with `cut`, a whole unit that comes with its plan (convex/link.ts), and what hangs on the old numbers (convex/planCut.ts,
// convex/bookWork.ts). Made-up questions only (the repo is public).
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { isOurs, lvLabel, type MasterData } from "../convex/lib/book";
import { xpItems } from "../convex/lib/family";
import type { KeyAnswer } from "../convex/lib/key";
import { seal, sha256, toB64, unseal } from "../convex/lib/seal";
import { MIX_EN, type Skill, type SkillTag } from "../convex/lib/skills";
import { isBook, type OwnItem, type TeachPlan } from "../convex/lib/teachStages";
import schema from "../convex/schema";
import { BOOK, DATA, html, KEY, PLAN, S, UNIT } from "./cutUnit";
import { addPerson, asOwner, asPhone } from "./helpers";
import { own } from "./stagesPlan";

const T0 = Date.UTC(2026, 9, 5, 5);
const OTHER = "G7-U04";
/** The unit's skills until now: four of its own making, one of them named as Teach names its third. */
const SKILLS: Skill[] = [
  { id: S(1), ta: "பழைய 1", en: "An old first skill", eg: 1, k: "k1" },
  { id: S(2), ta: "பழைய 2", en: "A made-up third skill", eg: 7, k: "k2" },
  { id: S(3), ta: "பழைய 3", en: "An old third skill", k: "k3" },
  { id: S(4), ta: "பழைய 4", en: "An old fourth skill", k: "k4" },
];
const TAGS: SkillTag[] = [
  ...[1, 2, 5, 6].map((q) => ({ q, s: S(1) })),
  ...[7, 8, 13].map((q) => ({ q, s: S(2) })),
  ...[3, 4, 10, 11, 12].map((q) => ({ q, s: S(3) })),
  { q: 9, s: S(4) },
].sort((a, b) => a.q - b.q);
const ours = (p: TeachPlan): OwnItem[] => p.skills.flatMap((s) => s.types.flatMap((t) => t.d.filter((x): x is OwnItem => !isBook(x))));

type Raw = ReturnType<typeof fresh>;
const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
let raw: Raw;
let O: Raw;
let unitId: Id<"units">;
let other: Id<"units">;

/** The unit by levels with its old skills and Teach's plan; another unit whose questions carry two of its skills. */
beforeEach(async () => {
  raw = fresh();
  O = await asOwner(raw);
  [unitId, other] = await raw.run(async (ctx) => {
    const u = await ctx.db.insert("units", { grade: 7, code: "U03", key: UNIT.key, term: 1, order: 3, en: "A made-up unit", ta: "ஒரு அலகு" });
    const o = await ctx.db.insert("units", { grade: 7, code: "U04", key: OTHER, term: 1, order: 4, en: "Another unit", ta: "வேறு அலகு" });
    await ctx.db.insert("books", { unitId: u, stage: "master", data: DATA, updatedAt: T0, keyCount: 13, qCount: 13 });
    await ctx.db.insert("keys", { unitId: u, stage: "master", answers: KEY, updatedAt: T0 });
    for (const it of BOOK.items) await ctx.db.insert("questions", { unitId: u, stage: "master", ...it });
    await ctx.db.insert("skillTags", { unitId: u, stage: "master", skills: SKILLS, tags: TAGS, by: "chat", updatedAt: T0 });
    await ctx.db.insert("meta", { key: "skillSeq", value: 5 });
    await ctx.db.insert("skillTags", {
      unitId: o,
      stage: "master",
      skills: [{ id: `${OTHER}-S1`, ta: "வேறு", en: "Another unit's skill", k: "k5" }],
      tags: [{ q: 1, s: `${OTHER}-S1`, x: [S(3)] }, { q: 2, s: S(2), x: [`${OTHER}-S1`] }, { q: 3, s: S(1), x: [S(3), S(4)] }, { q: 4, s: S(3), x: [S(4), S(1)] }],
      by: "chat",
      updatedAt: T0,
    });
    await ctx.db.insert("teachStages", { unitId: u, skills: 3, types: 5, by: "Chat 1", updatedAt: T0 });
    await ctx.db.insert("teachPlans", { unitId: u, plan: PLAN() });
    return [u, o];
  });
});

/** Everything of the unit as the database holds it. */
const now = () =>
  raw.run(async (ctx) => {
    const mine = <T extends { unitId: Id<"units"> }>(l: T[]) => l.filter((x) => x.unitId === unitId);
    const book = mine(await ctx.db.query("books").collect())[0];
    return {
      book,
      data: book.data as MasterData,
      key: mine(await ctx.db.query("keys").collect())[0].answers as KeyAnswer[],
      items: mine(await ctx.db.query("questions").collect()).sort((a, b) => a.q - b.q),
      tags: mine(await ctx.db.query("skillTags").collect())[0],
      plan: mine(await ctx.db.query("teachPlans").collect())[0].plan as TeachPlan,
      stages: mine(await ctx.db.query("teachStages").collect())[0],
      events: await ctx.db.query("events").collect(),
    };
  });
const student = (name: string, m?: Record<string, unknown>, of = unitId) =>
  raw.run(async (ctx) => {
    const sid = await ctx.db.insert("students", { name, archived: false, present: false, idleMs: 0, grade: 7, unitId: of });
    await ctx.db.insert("progress", { studentId: sid, unitId: of, stage: "master", marks: {}, ...(m ? { m: m as never } : {}), startedAt: T0, updatedAt: T0 });
    return sid;
  });
const rowOf = (sid: Id<"students">) => raw.run(async (ctx) => (await ctx.db.query("progress").collect()).find((p) => p.studentId === sid)!);
const change = async (fn: (p: TeachPlan) => void) => {
  const p = JSON.parse(JSON.stringify((await now()).plan)) as TeachPlan;
  fn(p);
  await raw.run(async (ctx) => {
    const row = (await ctx.db.query("teachPlans").collect())[0];
    await ctx.db.patch(row._id, { plan: p });
  });
};

describe("the owner's button: Make them one list", () => {
  test("the page is told they are apart; what a cut would do; then the book, its key, its questions, its skills and the plan are one", async () => {
    const before = await O.query(api.skillBook.unit, { unitId });
    expect([before!.teach, before!.apart]).toEqual([3, "Teach has 3 skills, this book has 4."]);
    expect(await O.query(api.skillBook.cutLook, { unitId })).toEqual({ skills: 3, questions: 16, ours: 3, fresh: 3, mixed: 3, strips: 4, same: false, work: "", names: [] });
    const r = await O.mutation(api.skillBook.cut, { unitId, by: "owner" });
    expect(r).toEqual({ skills: 3, questions: 16, ours: 3, fresh: 3, mixed: 3, strips: 4, same: false, students: 0 });
    const u = await now();
    expect(u.data.was).toEqual([1, 0, 2, 3, 0, 5, 4, 6, 9, 13, 0, 7, 8, 12, 10, 11]);
    expect(u.data.levels.map((l) => [lvLabel(l), l.mix ?? false])).toEqual([["1", false], ["2", false], ["3", false], ["4", true]]);
    expect(u.data.since).toBeGreaterThan(T0); // the history's older lines keep their old numbers
    expect([u.book.keyCount, u.book.qCount]).toEqual([16, 16]);
    // A past paper's question took its answer and its printed words along; ours stand in the key and the questions too.
    for (const it of u.items) {
      if (isOurs(u.data, it.q)) expect(it.html).toContain("புதிய வினா");
      else expect(it.html).toBe(html(u.data.was![it.q - 1]));
    }
    expect(u.items.map((x) => x.q)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(u.key[1]).toEqual({ q: 2, a: "**962**" });
    expect(u.key[15]).toEqual({ ...KEY[10], q: 16 });
    // Teach's skills with their Types. A key stays with its skill's name (k2: the third now), every other skill has a new one.
    expect(u.tags.skills.map((s) => [s.id, s.en, s.k, s.types?.length, s.mix])).toEqual([
      [S(1), "A made-up first skill", "k6", 2, undefined],
      [S(2), "A made-up second skill", "k7", 2, undefined],
      [S(3), "A made-up third skill", "k2", 1, undefined],
      [S(4), MIX_EN, "k8", undefined, true],
    ]);
    expect(u.tags.tags.find((t) => t.q === 16 && t.p === "b")).toEqual({ q: 16, p: "b", s: S(2), t: 2 });
    // The plan in the book's numbers, as its writer left it otherwise.
    expect(ours(u.plan).map((x) => x.n)).toEqual([2, 5, 11]);
    expect(u.plan.skills[0].types[0].e).toEqual([{ q: 4 }]);
    expect([u.stages.by, u.stages.updatedAt]).toEqual(["Chat 1", T0]);
    const after = await O.query(api.skillBook.unit, { unitId });
    expect([after!.teach, after!.apart, after!.data.levels.length]).toEqual([3, "", 4]);
    const teach = async () => (await O.query(api.teachStages.get, { unitId }))!;
    expect([(await teach()).stale, ours((await teach()).plan).map((x) => x.n)]).toEqual(["", [2, 5, 11]]);
    const line = u.events.find((e) => e.kind === "book-cut")!;
    expect([line.unit, line.by, line.value]).toEqual([UNIT.key, "owner", "3 skills, 16 questions (3 our own, 3 mixed)"]);
    // Another book in its place (an upload): the numbers ours had mean nothing in it.
    await raw.run(async (ctx) => await ctx.db.patch(u.book._id, { data: DATA }));
    expect(ours((await teach()).plan).map((x) => x.n)).toEqual([undefined, undefined, undefined]);
  });

  test("Teach changes, the book follows: cut again as often as he likes", async () => {
    await O.mutation(api.skillBook.cut, { unitId });
    const first = await now();
    // Another answer for one of ours, one taken out, a new one: the page says so, one after the other.
    await change((p) => {
      ours(p)[0].a = "$963$";
      p.skills[0].types[1].d.splice(1, 1);
      p.skills[2].types[0].d.push(own(70));
    });
    expect((await O.query(api.skillBook.unit, { unitId }))!.apart).toBe("1 of Teach's new questions is not in this book.");
    expect(await O.query(api.skillBook.cutLook, { unitId })).toMatchObject({ questions: 16, ours: 3, fresh: 1, same: false });
    await O.mutation(api.skillBook.cut, { unitId });
    const u = await now();
    expect(u.data.was).toEqual([1, 0, 3, 4, 6, 7, 8, 9, 10, 0, 12, 0, 13, 14, 15, 16]); // done in class, then the extra one
    expect(u.key[1].a).toBe("**963**");
    expect(u.items.map((x) => x.q)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(u.items.some((x) => x.html.includes(">32<"))).toBe(false); // the one taken out
    expect(u.items.find((x) => x.q === 12)!.html).toContain("70");
    expect(u.tags.skills.map((s) => s.k)).toEqual(first.tags.skills.map((s) => s.k)); // the same skills: their keys stay
    // Nothing changed, or only what stands under a number (its Type worked in three steps now: more room to write): the
    // numbers are the same, so a printed copy is right still.
    expect(await O.query(api.skillBook.cutLook, { unitId })).toMatchObject({ fresh: 0, same: true });
    await change((p) => (p.skills[0].types[0].ex[0].s = ["$1$", "$2$", "$3$"].map((x) => ({ m: x }))));
    expect(u.items[1].html).toContain("height:8.0mm");
    expect(await O.mutation(api.skillBook.cut, { unitId })).toMatchObject({ fresh: 0, same: true });
    expect((await now()).items[1].html).toContain("height:15.0mm");
    // One of ours for another in its place, or two questions the other way round: not the same book.
    await change((p) => (p.skills[2].types[0].d[1] = own(71)));
    expect(await O.query(api.skillBook.cutLook, { unitId })).toMatchObject({ questions: 16, fresh: 1, same: false });
    await change((p) => ((p.skills[2].types[0].d[1] = u.plan.skills[2].types[0].d[1]), p.skills[1].types[1].d.reverse()));
    expect(await O.query(api.skillBook.cutLook, { unitId })).toMatchObject({ questions: 16, fresh: 0, same: false });
    // A skill of another name is a new skill: a key nobody had before.
    await change((p) => (p.skills[1].en = "Quite another skill"));
    await O.mutation(api.skillBook.cut, { unitId });
    expect((await now()).tags.skills.map((s) => s.k)).toEqual(["k6", "k9", "k2", "k8"]);
  });

  test("a book students worked in: refused, unless their marks may go; XP stays", async () => {
    const q = { "1": { lost: false, t: T0, got: 2, max: 2 }, "2": { lost: true, t: T0, got: 0, max: 2, rt: T0 + 86_400_000, rg: 2 } };
    const kumar = await student("Kumar S.", { q, lv: { "1": { done: T0, fixed: T0 + 3_600_000, got: 14 } }, sk: { [S(1)]: T0, [S(2)]: T0 + 1, [`${OTHER}-S1`]: T0 + 2 } });
    const nila = await student("Nila P."); // a book given, nothing in it
    await raw.run(async (ctx) => {
      await ctx.db.insert("drafts", { studentId: nila, unitId, level: 2, q: {}, updatedAt: T0 });
      await ctx.db.insert("drafts", { studentId: nila, unitId: other, level: 1, q: {}, updatedAt: T0 });
    });
    const xp = xpItems([await rowOf(kumar)]).reduce((a, x) => a + x.xp, 0);
    expect(xp).toBe(16);
    expect(await O.query(api.skillBook.cutLook, { unitId })).toMatchObject({ work: "a student has marks in it", names: ["Kumar S."] });
    await expect(O.mutation(api.skillBook.cut, { unitId })).rejects.toThrow("Nothing changed: a student has marks in it. Open this again: it says whose marks go.");
    expect((await now()).data).toEqual(DATA);

    expect(await O.mutation(api.skillBook.cut, { unitId, clear: true })).toMatchObject({ questions: 16, students: 1 });
    const row = await rowOf(kumar);
    expect([row.m!.q, row.m!.lv]).toEqual([{}, {}]);
    expect(xpItems([row]).reduce((a, x) => a + x.xp, 0)).toBe(xp);
    // The lessons he got: the skill that is the same one still, under its new number; another unit's as it was.
    expect(row.m!.sk).toEqual({ [S(3)]: T0 + 1, [`${OTHER}-S1`]: T0 + 2 });
    expect((await raw.run(async (ctx) => await ctx.db.query("drafts").collect())).map((d) => d.unitId)).toEqual([other]);
    expect((await now()).events.find((e) => e.kind === "book-cut")!.value).toBe("3 skills, 16 questions (3 our own, 3 mixed); 1 student's old marks cleared");
  });

  test("what hangs on a question's number goes along: a teacher's typed answer, an online explanation; one of ours taken out leaves them", async () => {
    const [sid, tid] = [await student("Kumar S."), await addPerson(raw, { name: "Nila", token: "nila-phone-token-0123456789abcdefghijklmnop" })];
    const room = (q: number, end = "") => raw.run(async (ctx) => await ctx.db.insert("usRooms", { k: "h", hu: unitId, hn: 1, hq: q, ht: tid, ...(end.includes(":") && !end.endsWith("demo") ? { hs: sid } : {}), key: `h:${unitId}:${q}${end}`, la: T0, n: 0, rv: 0, demo: end.endsWith("demo"), at: T0 }));
    const [open, his, demo] = [await room(12), await room(12, `:${sid}:${tid}`), await room(5, ":demo")];
    await raw.run(async (ctx) => {
      await ctx.db.insert("phoneFixes", { unitId, q: 12, p: "i", a: "121", by: "Nila", at: T0 });
    });
    const get = (id: Id<"usRooms">) => raw.run(async (ctx) => (({ hq, hn, key }) => [hq ?? null, hn ?? null, key ?? null])((await ctx.db.get(id))!));
    // Explanations alone stop nothing: they move with their questions.
    await O.mutation(api.skillBook.cut, { unitId });
    expect(await get(open)).toEqual([14, 4, `h:${unitId}:14`]);
    expect(await get(his)).toEqual([14, 4, `h:${unitId}:14:${sid}:${tid}`]); // still his own thread with that teacher
    expect(await get(demo)).toEqual([6, 2, `h:${unitId}:6:demo`]);
    const fixes = () => raw.run(async (ctx) => (await ctx.db.query("phoneFixes").collect()).map((f) => [f.q, f.p]));
    expect(await fixes()).toEqual([[14, "i"]]);
    // One of ours, Q5, with a thread and a typed answer, is taken out of Teach.
    const mine = await room(5);
    await raw.run(async (ctx) => {
      await ctx.db.insert("phoneFixes", { unitId, q: 5, p: "", a: "1025", by: "Nila", at: T0 });
    });
    await change((p) => p.skills[0].types[1].d.splice(1, 1));
    await O.mutation(api.skillBook.cut, { unitId });
    expect(await get(mine)).toEqual([null, null, null]); // no question's thread any more
    expect(await fixes()).toEqual([[13, "i"]]);
    expect(await get(open)).toEqual([13, 4, `h:${unitId}:13`]);
  });

  test("another unit's questions, and the lessons its students got, name the skill the old one became", async () => {
    const kumar = await student("Kumar S.", { q: {}, lv: {}, sk: { [S(3)]: T0, [`${OTHER}-S1`]: T0 } }, other);
    await O.mutation(api.skillBook.cut, { unitId });
    const row = await raw.run(async (ctx) => (await ctx.db.query("skillTags").collect()).find((r) => r.unitId === other)!);
    expect(row.tags).toEqual([
      { q: 1, s: `${OTHER}-S1`, x: [S(2)] }, // the old S3's questions went mostly to the second
      { q: 2, s: S(3), x: [`${OTHER}-S1`] }, // the same name: the third now
      { q: 3, s: S(1), x: [S(2)] }, // two old ones became the second: said once
      { q: 4, s: S(2), x: [S(1)] },
    ]);
    expect((await rowOf(kumar)).m!.sk).toEqual({ [S(2)]: T0, [`${OTHER}-S1`]: T0 });
    // Cut again: the same skills, so nothing of that unit is touched.
    const at = row.updatedAt;
    await O.mutation(api.skillBook.cut, { unitId });
    expect((await raw.run(async (ctx) => (await ctx.db.query("skillTags").collect()).find((r) => r.unitId === other)!)).updatedAt).toBe(at);
  });

  test("a skill with a video or a lesson never goes by itself", async () => {
    const vid = await raw.run(async (ctx) => await ctx.db.insert("videos", { unitId, sk: "k3", kind: "skill", order: 1, host: { p: "mux" }, state: "ready", live: true, by: "Owner", at: 1, updatedAt: 1 }));
    const no = "S3 (An old third skill) has 1 video, and Teach has no skill of that name. Take what it has off first (the question book, under S3), or give a skill in Teach that name.";
    expect(await O.query(api.skillBook.cutLook, { unitId })).toEqual({ no });
    await expect(O.mutation(api.skillBook.cut, { unitId })).rejects.toThrow(no);
    await raw.run(async (ctx) => {
      await ctx.db.delete(vid);
      await ctx.db.insert("lessons", { unitId, sk: "k1", skill: S(1), script: {}, v: 1, live: false, by: "Chat", at: 1, updatedAt: 1 });
      // The skill whose name Teach has too keeps its video.
      await ctx.db.insert("videos", { unitId, sk: "k2", kind: "skill", order: 1, host: { p: "mux" }, state: "ready", live: true, by: "Owner", at: 1, updatedAt: 1 });
    });
    await expect(O.mutation(api.skillBook.cut, { unitId })).rejects.toThrow("S1 (An old first skill) has a lesson, and Teach has no skill of that name.");
    await raw.run(async (ctx) => await ctx.db.delete((await ctx.db.query("lessons").collect())[0]._id));
    expect(await O.mutation(api.skillBook.cut, { unitId })).toMatchObject({ skills: 3 });
  });

  test("the owner only; a unit with no list in Teach, no workbook, a topic tute; a unit never tagged", async () => {
    const token = "nila-books-phone-token-0123456789abcdefghijk";
    await addPerson(raw, { name: "Nila", token, tabs: ["correction"], can: ["books"] });
    const N = asPhone(raw, token);
    await expect(N.mutation(api.skillBook.cut, { unitId })).rejects.toThrow();
    await expect(N.query(api.skillBook.cutLook, { unitId })).rejects.toThrow();
    expect((await N.query(api.skillBook.unit, { unitId }))!.teach).toBe(3); // a teacher with Books sees that they are apart
    expect(await O.query(api.skillBook.cutLook, { unitId: other })).toEqual({ no: "Teach has no skills for this unit yet." });
    await expect(O.mutation(api.skillBook.cut, { unitId: other })).rejects.toThrow("Teach has no skills for this unit yet.");
    const patch = (fields: Record<string, unknown>) => raw.run(async (ctx) => await ctx.db.patch((await ctx.db.query("books").collect())[0]._id, fields));
    await patch({ tute: true });
    expect(await O.query(api.skillBook.cutLook, { unitId })).toEqual({ no: "A topic tute's past papers go on from its ladder: they keep their own levels." });
    await patch({ tute: undefined });
    // Never tagged: the page has no book by skill, and the cut makes it one.
    await raw.run(async (ctx) => await ctx.db.delete((await ctx.db.query("skillTags").collect()).find((r) => r.unitId === unitId)!._id));
    expect(await O.query(api.skillBook.unit, { unitId })).toBeNull();
    expect(await O.mutation(api.skillBook.cut, { unitId })).toMatchObject({ skills: 3, questions: 16 });
    expect((await O.query(api.skillBook.unit, { unitId }))!.apart).toBe("");
    await raw.run(async (ctx) => {
      for (const b of await ctx.db.query("books").collect()) await ctx.db.delete(b._id);
    });
    expect(await O.query(api.skillBook.cutLook, { unitId })).toEqual({ no: "This unit has no workbook in the app yet." });
  });
});

describe("through the Claude link", () => {
  const ID = "TestLink0031";
  const SECRET = new Uint8Array(32).map((_, i) => (i * 7 + 3) & 255);
  let seq = 0;
  let at = 0;
  const nonce = () => sha256(new TextEncoder().encode(`cut ${++seq}`)).subarray(0, 16);
  const open = (box: string) => JSON.parse(unseal(SECRET, box)!.words) as Record<string, any>;
  const ask = async (req: Record<string, unknown>) => open((await raw.query(api.link.ask, { id: ID, box: seal(SECRET, nonce(), JSON.stringify({ t: at, ...req })) })).box);
  const tell = async (req: Record<string, unknown>) => open((await raw.mutation(api.link.tell, { id: ID, box: seal(SECRET, nonce(), JSON.stringify({ t: ++at, ...req })) })).box);
  beforeEach(async () => {
    await O.mutation(api.link.open, { id: ID, key: toB64(SECRET) });
    at = Date.now();
  });

  test("stages with `cut`: the plan and the book in one request; the answer says every level", async () => {
    expect(await ask({ op: "stages", unitId })).toMatchObject({ ok: true, since: 0, apart: "Teach has 3 skills, this book has 4.", stages: { skills: [{ types: 2 }, { types: 2 }, { types: 1 }], stale: [] } });
    const plan = PLAN();
    ours(plan)[2].n = 77; // a chat's own number means nothing
    const r = await tell({ op: "stages", unitId, plan, cut: true });
    expect(r).toMatchObject({ ok: true, made: false, apart: "", saved: { unit: UNIT.key, skills: 3, types: 5 }, cut: { skills: 3, questions: 16, ours: 3, fresh: 3, mixed: 3, strips: 4, same: false } });
    expect(r.levels).toEqual([
      "Level 1 · A made-up first skill · Q1–5 · 5 questions · 11 marks",
      "Level 2 · A made-up second skill · Q6–9 · 4 questions · 10 marks",
      "Level 3 · A made-up third skill · Q10–13 · 4 questions · 11 marks",
      `Level 4 · ${MIX_EN} · Q14–16 · 3 questions · 13 marks`,
    ]);
    const u = await now();
    expect([u.data.since, u.stages.updatedAt, u.tags.updatedAt]).toEqual([r.since, r.since, r.since]);
    expect(u.tags.by).toBe(u.stages.by); // the link's name
    expect(u.stages.by).not.toBe("Chat 1");
    expect(ours(u.plan).map((x) => x.n)).toEqual([2, 5, 11]);
    expect(await ask({ op: "stages", unitId })).toMatchObject({ since: r.since, apart: "", stages: { stale: [] } });
    // One skill of it comes with its book's stamp, ours with their numbers.
    const one = await ask({ op: "stages", unitId, skill: 1 });
    expect([one.since, one.data.types[0].d[1].n]).toEqual([r.since, 2]);
    expect(u.events.some((e) => e.kind === "book-save" && /the teaching stages, 3 skills, 5 types; the question book cut from them: 3 skills, 16 questions \(3 our own, 3 mixed\)$/.test(e.value ?? ""))).toBe(true);
    // The skills a chat may carry in another unit: never Mixed.
    expect((await ask({ op: "skills", grade: 7 })).units[0].skills.map((s: Skill) => s.id)).toEqual([S(1), S(2), S(3)]);
  });

  test("without `cut` only the stages, as before; the answer says where the book is apart now", async () => {
    const r = await tell({ op: "stages", unitId, plan: PLAN() });
    expect(r).toMatchObject({ ok: true, since: 0, apart: "Teach has 3 skills, this book has 4." });
    expect(r.levels).toBeUndefined();
    expect((await now()).data).toEqual(DATA);
    // Ours keep their numbers over a save that doesn't change them.
    const cut = await tell({ op: "stages", unitId, plan: PLAN(), cut: true });
    const p = JSON.parse(JSON.stringify((await now()).plan)) as TeachPlan;
    for (const x of ours(p)) delete x.n;
    p.skills[0].types[0].d.push(own(70));
    expect(await tell({ op: "stages", unitId, plan: p })).toMatchObject({ ok: true, since: cut.since, apart: "1 of Teach's new questions is not in this book." });
    expect(ours((await now()).plan).map((x) => x.n)).toEqual([2, undefined, 5, 11]);
  });

  test("the numbers a chat read long ago: refused once the book was cut again", async () => {
    const read = (await ask({ op: "stages", unitId })).since;
    const r = await tell({ op: "stages", unitId, since: read, plan: PLAN(), cut: true });
    expect(r.ok).toBe(true);
    const again = await tell({ op: "stages", unitId, since: read, plan: (await now()).plan });
    expect(again.error).toBe(`${UNIT.key}: its question book was made again since you read these stages, so a question's number may be another's now. Read the stages again (ask "stages") and change those.`);
    expect((await tell({ op: "stages", unitId, since: r.since, plan: (await now()).plan })).ok).toBe(true);
  });

  test("all or nothing: a book students used, or a cut that can't be, leaves the stages and the book as they were", async () => {
    const plan = PLAN();
    plan.skills[0].en = "A new name for it";
    await raw.run(async (ctx) => {
      const book = (await ctx.db.query("questions").collect()).find((x) => x.q === 6)!;
      await ctx.db.delete(book._id);
    });
    expect((await tell({ op: "stages", unitId, plan, cut: true })).error).toBe(`${UNIT.key}: Q6 is not in the app as printed: the question book prints every question.`);
    const kumar = await student("Kumar S.", { q: { "1": { lost: false, t: T0 } }, lv: {} });
    const used = await tell({ op: "stages", unitId, plan, cut: true });
    expect(used.error).toMatch(/^G7-U03: a student has marks in it, so its numbers are fixed\. Nothing was saved\./);
    const u = await now();
    expect([u.data, u.plan.skills[0].en, u.stages.updatedAt, u.tags.updatedAt]).toEqual([DATA, "A made-up first skill", T0, T0]);
    expect((await rowOf(kumar)).m!.q["1"]).toBeTruthy();
    expect((await tell({ op: "stages", unitId, plan })).ok).toBe(true); // the stages alone: his marks don't stop them
  });

  test("a whole unit with its plan: saved as the cut of it, its first Teach stages with it; all or nothing", async () => {
    const fresh = await raw.run(async (ctx) => await ctx.db.insert("units", { grade: 7, code: "U09", key: "G7-U09", term: 1, order: 9, en: "A new unit", ta: "புதிய அலகு" }));
    const whole = { op: "workbook", unitId: fresh, parts: [{ id: "I", to: 8, each: 2 }, { id: "II", to: 13 }], levels: DATA.levels.map((l) => ({ to: l.to, max: l.max })), marks: DATA.marks, answers: KEY, items: BOOK.items, css: ".qn { font-weight: 700; }" };
    const broken = PLAN();
    broken.skills[0].types[0].t = [];
    expect((await tell({ ...whole, plan: broken })).error).toBe("G7-U09: Teach's plan: Skill 1, type 1: Stage 2 needs 1 to 4 questions of it.");
    const here = () => raw.run(async (ctx) => [(await ctx.db.query("books").collect()).filter((x) => x.unitId === fresh).length, (await ctx.db.query("teachPlans").collect()).filter((x) => x.unitId === fresh).length]);
    expect(await here()).toEqual([0, 0]);
    const r = await tell({ ...whole, plan: PLAN() });
    expect(r).toMatchObject({ ok: true, made: true, questions: 16, strips: 4, skills: 4, stages: 3 });
    expect(await here()).toEqual([1, 1]);
    expect(r.levels[3]).toBe(`Level 4 · ${MIX_EN} · Q14–16 · 3 questions · 13 marks`);
    const u = await O.query(api.skillBook.unit, { unitId: fresh });
    expect([u!.teach, u!.apart, u!.skills.map((s) => s.k)]).toEqual([3, "", ["k6", "k7", "k8", "k9"]]);
    expect((await ask({ op: "stages", unitId: fresh })).apart).toBe("");
    // Sent again over this one: the same skills keep their keys, by their names.
    const other = PLAN();
    other.skills[0].en = "Another first skill";
    expect(await tell({ ...whole, plan: other, again: true })).toMatchObject({ ok: true, made: false });
    expect((await O.query(api.skillBook.unit, { unitId: fresh }))!.skills.map((s) => s.k)).toEqual(["ka", "k7", "k8", "k9"]);
    // Its questions have an online explanation: their numbers would be other questions'.
    await raw.run(async (ctx) => {
      await ctx.db.insert("usRooms", { k: "h", hu: fresh, hn: 1, hq: 1, key: `h:${fresh}:1`, la: T0, n: 0, rv: 0, demo: false, at: T0 });
    });
    expect((await tell({ ...whole, plan: PLAN(), again: true })).error).toMatch(/^G7-U09: its questions have online explanations, so its numbers are fixed/);
  });
});
