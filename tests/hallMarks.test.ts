// The class of two halls on the Correction page (31 Dec 2026, the founder: "if you look at the correction tab, that's also
// sync with this practice sheet. If not, you have to fix that"): a ticked student's practice sheets are the levels of his
// unit's question book. Its rules (convex/lib/hallMarks.ts), the book the board carries for him (convex/hallMarks.ts, state.ts
// `hall`), the marks that are saved for him (focus.ts, workbook.ts), unticking (sheets.ts), and what the Correction page
// makes of it (src/focusData.ts). Made-up books only (tests/hallBook.ts; the repo is public).
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { checkMaster, KNOWN_WORKBOOKS, PILOT_FIGHTER, type MasterData, type MasterLevel } from "../convex/lib/book";
import { slDay } from "../convex/lib/day";
import { bookDone, byRoad, classOnly, forHall, hallBefore, hallExplained, inClass, isQuestionBook, levelSkill, sheetOf, typeWords } from "../convex/lib/hallMarks";
import { checkKey } from "../convex/lib/key";
import { computeMaster, type MState } from "../convex/lib/master";
import schema from "../convex/schema";
import type { View } from "../src/derive";
import { bookToOpen, booksIn, draftOf, autoLevel, focusNeeds, focusPills, halfMarked, halfUnits, hallNext, hallSaid, hallToOpen, isHallView, noRoom, nextOpen, viewOfPaper, type Draft, type Given } from "../src/focusData";
import { waitingAll, withBooks } from "../src/derive";
import { HALL_DATA, HALL_KEY, HALL_TAGS, hallItems, putHallBook } from "./hallBook";
import { addPerson, asOwner, asPhone } from "./helpers";
import { meter, trace, wakes } from "./scale/meter";
import { asView } from "./views";

const KEY = "G7-U05";
const DATA = HALL_DATA(KEY);
const at = (n: number) => DATA.levels.find((l) => l.n === n)!;

describe("the rules (pure)", () => {
  test("the made-up book is a right one", () => {
    expect(checkMaster(DATA)).toEqual([]);
    expect(checkKey(HALL_KEY, DATA)).toEqual([]);
  });

  test("a question book is the workbook by skill: not one with its old levels, a Sakarath or a theory book, nor none", () => {
    const b = (data: unknown, over: object = {}) => ({ stage: "master", data, ...over }) as unknown as Doc<"books">;
    expect(isQuestionBook(b(DATA))).toBe(true);
    expect(isQuestionBook(b(KNOWN_WORKBOOKS[0].data))).toBe(false);
    expect(isQuestionBook(b(DATA, { sk: true }))).toBe(false);
    expect(isQuestionBook(b(PILOT_FIGHTER, { stage: "fighter" }))).toBe(false);
    expect(isQuestionBook(null)).toBe(false);
  });

  test("whose unit, and in which order: his grade's term by term, units outside the terms last, the O/L topics after (10 and 11)", () => {
    expect([forHall(7, 7), forHall(8, 7), forHall(12, 7), forHall(12, 10), forHall(12, 11), forHall(7, undefined)]).toEqual([true, false, false, true, true, false]);
    const u = (grade: number, term: number, order: number) => ({ grade, term, order });
    const list = [u(12, 1, 1), u(11, 0, 0), u(11, 2, 11), u(11, 1, 9), u(11, 2, 10)];
    expect([...list].sort(byRoad).map((x) => `${x.grade}:${x.term}:${x.order}`)).toEqual(["11:1:9", "11:2:10", "11:2:11", "11:0:0", "12:1:1"]);
  });

  test("a big skill's practice sheet is all its strips; the Mixed sheet is its own", () => {
    expect(sheetOf(DATA, at(2)).map((l) => l.name)).toEqual(["2·1", "2·2"]);
    expect(sheetOf(DATA, at(3)).map((l) => l.name)).toEqual(["2·1", "2·2"]);
    expect(sheetOf(DATA, at(5)).map((l) => l.name)).toEqual(["4"]);
    expect(sheetOf({ levels: [{ n: 1, from: 1, to: 2, max: 4 }] }, { n: 1 }).map((l) => l.n)).toEqual([1]);
  });

  test("what only his phone marked at home is not a practice sheet corrected: still to mark, its marks of home kept", () => {
    const m: MState = {
      lv: { "1": { done: 1, fixed: 2, got: 9 }, "2": { done: 3, fixed: 3, home: 3, got: 6 }, "3": { done: 4, fixed: 9, home: 4, hc: 9, got: 6 } },
      q: { "1": { got: 2, max: 2, lost: false, t: 2 }, "5": { got: 0, max: 2, lost: true, t: 3 }, "9": { got: 2, max: 2, lost: false, t: 9 } },
    };
    expect([inClass(m.lv["1"]), inClass(m.lv["2"]), inClass(m.lv["3"]), inClass(undefined), inClass({ done: 1 })]).toEqual([true, false, true, false, false]);
    const c = classOnly(m, DATA);
    expect(Object.keys(c.lv)).toEqual(["1", "3"]);
    expect(Object.keys(c.q)).toEqual(["1", "9"]);
    expect(Object.keys(m.q)).toHaveLength(3); // never changed in place
    const plain: MState = { lv: { "1": { fixed: 2, got: 9 } }, q: {} };
    expect(classOnly(plain, DATA)).toBe(plain);
    // The unit is done when every sheet was corrected in class (or done before the app).
    const all = (over: MState["lv"] = {}): MState => ({ q: {}, lv: { ...Object.fromEntries(DATA.levels.map((l) => [String(l.n), { done: 1, fixed: 1, got: l.max }])), ...over } });
    expect(bookDone(all(), DATA)).toBe(true);
    expect(bookDone(all({ "1": { pre: 1 } }), DATA)).toBe(true);
    expect(bookDone(all({ "5": { done: 1, fixed: 1, home: 1 } }), DATA)).toBe(false);
    expect(bookDone(all({ "5": { done: 1 } }), DATA)).toBe(false);
    expect(bookDone({ q: {}, lv: {} }, DATA)).toBe(false);
  });

  test("before the app: only his first sheet here says so, never a strip of the same sheet; later a sheet passed over stays to mark", () => {
    const first: MState = { q: {}, lv: { "3": { done: 5, fixed: 5 } } };
    expect(hallBefore(first, DATA, at(3), 5)).toEqual([1]); // 2·2 first: skill 1 was before the app, 2·1 is the same sheet
    expect(first.lv).toEqual({ "1": { pre: 5 }, "3": { done: 5, fixed: 5 } });
    const later: MState = { q: {}, lv: { "1": { done: 1, fixed: 1 }, "4": { done: 5, fixed: 5 } } };
    expect(hallBefore(later, DATA, at(4), 5)).toEqual([]);
    expect(Object.keys(later.lv)).toEqual(["1", "4"]);
  });

  test("unticked: what he lost on his practice sheets was explained in Hall 2; older marks and his phone's stay as they were", () => {
    const m: MState = {
      lv: { "1": { fixed: 50, got: 7 }, "2": { fixed: 150, got: 6 }, "3": { fixed: 160, home: 160, got: 4 } },
      q: { "1": { got: 0, max: 2, lost: true, t: 50 }, "5": { got: 0, max: 2, lost: true, t: 150 }, "6": { got: 2, max: 2, lost: false, t: 150 }, "7": { got: 0, max: 2, lost: true, t: 150, th: 151 }, "9": { got: 0, max: 2, lost: true, t: 160 } },
    };
    const d = hallExplained(m, DATA, 100, 200)!;
    expect(Object.entries(d.q).filter(([, r]) => r.x).map(([q, r]) => [q, r.x])).toEqual([["5", 200]]);
    expect(m.q["5"].x).toBeUndefined();
    expect(hallExplained(m, DATA, 155, 200)).toBeNull();
  });

  test("a level's skill in words, and a question's Type on his theory sheet", () => {
    expect(DATA.levels.map((l) => levelSkill(KEY, l))).toEqual(["S1", "S2", "S2", "S3", "Mixed"]);
    expect(levelSkill(KEY, { skill: undefined })).toBe("");
    const tags = HALL_TAGS(KEY);
    expect(typeWords(KEY, tags, at(1), 3).all).toBe("Type 2");
    expect(typeWords(KEY, tags, at(1), 4).part("ii")).toBe(""); // the whole question is one Type: said once
    const q10 = typeWords(KEY, tags, at(3), 10);
    expect([q10.all, q10.part("i"), q10.part("ii"), q10.part("iv")]).toEqual(["Types 2, 3", "Type 2", "Type 3", ""]);
    const q13 = typeWords(KEY, tags, at(5), 13);
    expect([q13.all, q13.part("i"), q13.part("iii"), q13.part("iv")]).toEqual(["S1, S2, S3", "S1 · Type 2", "S2 · Type 3", "S3 · Type 1"]);
    // A unit without Types says nothing.
    expect(typeWords(KEY, tags.map(({ t: _t, ...x }) => x), at(5), 13).all).toBe("");
  });
});

// ---------------------------------------------------------------- the server

const fresh = () => convexTest(schema, import.meta.glob("../convex/**/*.ts"));
const START = Date.parse("2027-01-15T16:30:00+05:30");
const MIN = 60_000;

describe("the board carries his practice sheets' book, for Correction only", () => {
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let u05: Id<"units">;
  let u06: Id<"units">;
  let u08: Id<"units">;
  let kumar: Id<"students">;
  const advance = (min: number) => vi.setSystemTime(Date.now() + min * MIN);
  const unit = (key: string) => raw.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", key)).first())!._id);
  const row = (id: Id<"students">) => raw.run(async (ctx) => (await ctx.db.get(id))!);
  const his = (id: Id<"students">) => t.query(api.state.his, { id });
  /** His rows in workbooks (a new student has one in his grade's first theory book from the start). */
  const rowsOf = (id: Id<"students">) => raw.run(async (ctx) => (await ctx.db.query("progress").withIndex("by_student", (q) => q.eq("studentId", id)).collect()).filter((p) => p.stage === "master"));
  const kid = async (name: string, o: { grade?: number; here?: boolean; sheet?: boolean } = {}) => {
    const id = await t.mutation(api.students.add, { name, grade: o.grade ?? 7, term: 1 });
    if (o.sheet !== false) await t.mutation(api.sheets.setClass, { studentIds: [id], on: true });
    if (o.here !== false) await t.mutation(api.students.setPresent, { id, present: true });
    return id;
  };
  /** A tap on the Print page, straight into the table: the next sheet he gets. */
  const tap = (sid: Id<"students">, u: Id<"units">, k: "T" | "P" | "N", s: number, day = slDay(Date.now()), had: Id<"units">[] = [u]) =>
    raw.run((ctx) => ctx.db.insert("sheetSteps", { sid, day, u, k, s, at: Date.now(), used: [], had }));
  const save = (id: Id<"students">, u: Id<"units">, level: number, got: Record<number, number> = {}) =>
    t.mutation(api.workbook.correct, { studentId: id, unitId: u, level, items: hallItems(level, got), by: "correction" });
  const saveAll = async (id: Id<"students">, u: Id<"units">) => {
    for (const l of DATA.levels) await save(id, u, l.n);
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(START);
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    // Unit 4 has a workbook with its old levels, Units 5, 6 and 8 their question books (U08's old one goes).
    await putHallBook(raw, "G7-U04", { old: true });
    u05 = await putHallBook(raw, "G7-U05");
    u06 = await putHallBook(raw, "G7-U06");
    u08 = await putHallBook(raw, "G7-U08");
    kumar = await kid("Kumar");
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("ticked and here: his grade's first unit with a question book; nothing of his is written by looking; not ticked or not here: nothing", async () => {
    const h = await his(kumar);
    expect(h.hall).toEqual({ at: u05, units: [u05], rows: [] });
    expect(Object.keys(h.books)).toEqual([`${u05}:master`]);
    expect(h).toMatchObject({ progress: null, more: null, given: null, sk: null });
    expect(await rowsOf(kumar)).toEqual([]);
    // The whole board says the same.
    const board = await t.query(api.state.get, {});
    expect(board.hall).toEqual({ [kumar]: h.hall });
    // Not ticked: his own books, no `hall`. Ticked and not here: neither.
    const mala = await kid("Mala", { sheet: false });
    expect((await his(mala)).hall).toBeNull();
    const nila = await kid("Nila", { here: false });
    expect(await his(nila)).toMatchObject({ hall: null, books: {}, progress: null });
    // A grade with no question book: here, with nothing to carry.
    const tara = await kid("Tara", { grade: 9 });
    expect((await his(tara)).hall).toBeNull();
    // Attendance mode off: everyone counts as here.
    await t.mutation(api.attendance.setMode, { on: false });
    expect((await his(nila)).hall?.at).toBe(u05);
  });

  test("the unit he is in: his last tap on the Print page; finished = the next one of his road; a unit with no question book is said, never another opened for it", async () => {
    await tap(kumar, u06, "P", 2);
    expect((await his(kumar)).hall).toEqual({ at: u06, units: [u06], rows: [] });
    advance(24 * 60);
    await tap(kumar, u06, "N", 0, slDay(Date.now()), [u06]);
    expect((await his(kumar)).hall?.at).toBe(u08); // U07 has no question book: passed over
    advance(24 * 60);
    const u09 = await unit("G7-U09");
    await tap(kumar, u09, "T", 1, slDay(Date.now()), [u06, u09]);
    expect((await his(kumar)).hall).toEqual({ at: null, no: u09, units: [], rows: [] });
    // A workbook with its old levels is no question book either.
    const u04 = await unit("G7-U04");
    advance(24 * 60);
    await tap(kumar, u04, "T", 1);
    expect((await his(kumar)).hall).toMatchObject({ at: null, no: u04 });
    // The last unit finished: it stays (its marks), nothing after it.
    advance(24 * 60);
    await tap(kumar, u08, "N", 0);
    expect((await his(kumar)).hall?.at).toBe(u08);
    // Last year's tap, another grade's unit, says nothing.
    const asha = await kid("Asha");
    await tap(asha, await unit("G6-U05"), "T", 3);
    expect((await his(asha)).hall?.at).toBe(u05);
  });

  test("a mark makes his row, the first one (a draft too); the unit he was marked in last, newer than the Print page's tap, is where he is", async () => {
    await tap(kumar, u05, "P", 3);
    advance(10);
    // In the middle of a class he is in Unit 6 already: the corrector picks it. Looking writes nothing in his marks.
    expect(await t.mutation(api.hallMarks.open, { id: kumar, unitId: u06, by: "correction" })).toBe(true);
    expect((await his(kumar)).hall).toEqual({ at: u05, units: [u05, u06], rows: [] });
    expect(await rowsOf(kumar)).toEqual([]);
    await t.mutation(api.focus.mark, { studentId: kumar, unitId: u06, level: 1, set: [{ q: 1, g: 2 }], by: "correction" });
    expect((await rowsOf(kumar)).map((p) => [p.unitId, p.stage, Object.keys(p.m!.lv)])).toEqual([[u06, "master", []]]);
    let h = (await his(kumar)).hall!;
    expect([h.at, h.units]).toEqual([u06, [u06, u05]]); // (Unit 5 stays along: it may be open on another phone)
    // Saved: 7 of 9, Q3 lost; the level is his work like any workbook's.
    const r = await save(kumar, u06, 1, { 3: 0 });
    expect(r).toMatchObject({ got: 7, max: 9, evaluation: [3], theory: [], pre: [] });
    h = (await his(kumar)).hall!;
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0].m?.lv["1"]).toMatchObject({ got: 7, by: "correction" });
    // The tap of that evening is newer: his next class starts there.
    advance(180);
    await tap(kumar, u08, "T", 1, slDay(Date.now() + 86_400_000));
    h = (await his(kumar)).hall!;
    expect([h.at, h.units]).toEqual([u08, [u08, u06]]);
    // Old marks changed again say nothing of where he is.
    advance(24 * 60);
    await t.mutation(api.students.setPresent, { id: kumar, present: true }); // the next class (yesterday's sent him home)
    await save(kumar, u06, 1, { 3: 1 });
    expect((await his(kumar)).hall!.at).toBe(u08);
    expect((await row(kumar)).stage).toBe("fighter"); // his old place: never moved
  });

  test("every sheet of the unit corrected: the next unit is his; the one just finished stays along (its marks, Take back)", async () => {
    await saveAll(kumar, u05);
    const h = (await his(kumar)).hall!;
    expect([h.at, h.units]).toEqual([u06, [u06, u05]]);
    expect(h.rows.map((p) => p.unitId)).toEqual([u05]);
    // The last unit of the road: it stays.
    await saveAll(kumar, u08);
    expect((await his(kumar)).hall!.at).toBe(u08);
  });

  test("another corrector's paper of his stays on the board while he is marked in another unit", async () => {
    await save(kumar, u05, 1);
    advance(5);
    await save(kumar, u06, 1);
    const h = (await his(kumar)).hall!;
    expect([h.at, h.units]).toEqual([u06, [u06, u05]]);
    advance(4 * 60); // hours later it no longer comes along (asked again at any change of his)
    await t.mutation(api.students.setPresent, { id: kumar, present: true });
    expect((await his(kumar)).hall!.units).toEqual([u06]);
  });

  test("cheap for every phone: once he is marked, his part of the board reads that one book and that one row; a draft's mark and another student's save run it on no phone", async () => {
    // Months of the old class behind him, and the Print page's taps.
    await raw.run(async (ctx) => {
      for (const u of (await ctx.db.query("units").withIndex("by_grade", (q) => q.eq("grade", 7)).collect()).filter((x) => ![u05, u06, u08].includes(x._id)).slice(0, 9)) {
        await ctx.db.insert("progress", { studentId: kumar, unitId: u._id, stage: "master", marks: {}, m: { q: {}, lv: { "1": { done: 5, fixed: 5, got: 8 } } }, startedAt: 1, updatedAt: 1 });
      }
    });
    await tap(kumar, u05, "P", 1);
    advance(5);
    await save(kumar, u05, 1);
    meter();
    const part = await trace(() => his(kumar));
    expect(part.value.hall?.rows).toHaveLength(1);
    expect([part.trace.tables.books.docs, part.trace.tables.progress.docs, part.trace.tables.sheetSteps.docs]).toEqual([1, 1, 1]);
    const draft = await trace(() => t.mutation(api.focus.mark, { studentId: kumar, unitId: u05, level: 2, set: [{ q: 5, g: 2 }], by: "correction" }));
    expect(draft.trace.writes.map((w) => w.table)).toContain("drafts");
    expect(wakes(part.trace, draft.trace.writes)).toBe(false);
    const mala = await kid("Mala");
    expect(wakes(part.trace, (await trace(() => save(mala, u05, 1))).trace.writes)).toBe(false);
    expect(wakes(part.trace, (await trace(() => save(kumar, u05, 2))).trace.writes)).toBe(true); // (his own save does)
  });

  test("ticked after months in the old class: the question book he was corrected in last, read from his marks", async () => {
    const mala = await kid("Mala", { sheet: false });
    await raw.run(async (ctx) => {
      const p = (unitId: Id<"units">, lv: MState["lv"]) => ctx.db.insert("progress", { studentId: mala, unitId, stage: "master", marks: {}, m: { q: {}, lv }, startedAt: 1, updatedAt: 1 });
      await p(u06, { "1": { done: START - 9000, fixed: START - 9000, got: 9 } });
      await p(u05, { "1": { done: START - 20_000, fixed: START - 20_000, got: 9 } });
      // Newer, but his phone's own at home; and a workbook with its old levels.
      await p(u08, { "1": { done: START - 100, fixed: START - 100, home: START - 100, got: 9 } });
      await p((await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", "G7-U04")).first())!._id, { "1": { fixed: START - 50, got: 8 } });
    });
    await t.mutation(api.sheets.setClass, { studentIds: [mala], on: true });
    expect((await his(mala)).hall?.at).toBe(u06);
  });

  test("gone home: the book leaves with him, unless a sheet is marked part of the way; marked or opened after he went, it stays a while (what she tells him is on her screen)", async () => {
    await t.mutation(api.hallMarks.open, { id: kumar, unitId: u08 });
    advance(1);
    await t.mutation(api.students.setPresent, { id: kumar, present: false });
    expect((await his(kumar)).hall).toBeNull();
    await t.mutation(api.students.setPresent, { id: kumar, present: true });
    await t.mutation(api.focus.mark, { studentId: kumar, unitId: u06, level: 2, set: [{ q: 5, g: 2 }], by: "correction" });
    advance(1);
    await t.mutation(api.students.setPresent, { id: kumar, present: false });
    let h = (await his(kumar)).hall!;
    expect([h.at, h.units]).toEqual([u06, [u06]]);
    await save(kumar, u06, 2);
    await t.mutation(api.focus.drop, { studentId: kumar, unitId: u06, level: 2 });
    h = (await his(kumar)).hall!;
    expect([h.at, h.units, h.rows[0].m!.lv["2"].got]).toEqual([u06, [u06], 8]);
    // Another sheet he left, of another unit: she opens it from the row and saves it; both papers stay.
    advance(1);
    await t.mutation(api.hallMarks.open, { id: kumar, unitId: u05 });
    h = (await his(kumar)).hall!;
    expect([h.at, h.units]).toEqual([u06, [u06, u05]]);
    await save(kumar, u05, 1);
    h = (await his(kumar)).hall!;
    expect([h.at, h.units]).toEqual([u05, [u05, u06]]);
    // Three hours later nothing of his is on the board any more.
    advance(181);
    expect((await his(kumar)).hall).toBeNull();
  });

  test("another unit is opened for a ticked student only, of his grade, with a question book; the row lists those units in order", async () => {
    const mala = await kid("Mala", { sheet: false });
    await expect(t.mutation(api.hallMarks.open, { id: mala, unitId: u06 })).rejects.toThrow(/Mala is not in the class of two halls/);
    await expect(t.mutation(api.hallMarks.open, { id: kumar, unitId: await unit("G8-U05") })).rejects.toThrow(/not a unit of Grade 7/);
    await expect(t.mutation(api.hallMarks.open, { id: kumar, unitId: await unit("G7-U04") })).rejects.toThrow(/G7-U04 has no question book/);
    await expect(t.mutation(api.hallMarks.open, { id: kumar, unitId: await unit("G7-U09") })).rejects.toThrow(/G7-U09 has no question book/);
    expect(await t.query(api.hallMarks.units, { grade: 7 })).toEqual({ grade: 7, units: [u05, u06, u08] });
    expect(await t.query(api.hallMarks.units, { grade: 8 })).toEqual({ grade: 8, units: [] });
    // Correction or Evaluation only.
    await addPerson(raw, { name: "Fees", token: "fees-hall-token-0123456789abcdefghijklmnopq", tabs: [], can: ["money"] });
    const f = asPhone(raw, "fees-hall-token-0123456789abcdefghijklmnopq");
    await expect(f.query(api.hallMarks.units, { grade: 7 })).rejects.toThrow();
    await expect(f.mutation(api.hallMarks.open, { id: kumar, unitId: u06 })).rejects.toThrow();
  });

  test("marks are refused where he has no practice sheet, and nothing but a mark makes a row", async () => {
    await expect(save(kumar, await unit("G7-U04"), 1)).rejects.toThrow(/has no work in G7-U04/);
    const g8 = await putHallBook(raw, "G8-U05");
    await expect(save(kumar, g8, 1)).rejects.toThrow(/has no work in G8-U05/);
    await expect(t.mutation(api.workbook.explain, { studentId: kumar, unitId: u05, qs: [1], on: true })).rejects.toThrow(/has no work/);
    await expect(t.mutation(api.focus.mark, { studentId: kumar, unitId: u05, level: 1, set: [], clear: [1] })).rejects.toThrow(/has no work/);
    // The same book for a student who is not ticked: as before, only a book he has work in.
    const mala = await kid("Mala", { sheet: false });
    await expect(save(mala, u05, 1)).rejects.toThrow(/has no work in G7-U05/);
    expect(await rowsOf(kumar)).toEqual([]);
  });

  test("a sheet passed over stays to mark (never “done before the app”) once he has one corrected here", async () => {
    await save(kumar, u05, 1);
    expect((await save(kumar, u05, 4)).pre).toEqual([]);
    const m = (await rowsOf(kumar))[0].m as MState;
    expect(Object.keys(m.lv)).toEqual(["1", "4"]);
    // One who joined in the middle of the unit: his first sheet here says the ones before were on paper.
    const asha = await kid("Asha");
    expect((await save(asha, u05, 4)).pre).toEqual([1, 2, 3]);
    // The old class keeps its own rule.
    const mala = await kid("Mala", { sheet: false });
    await raw.run((ctx) => ctx.db.insert("progress", { studentId: mala, unitId: u05, stage: "master", marks: {}, m: { q: {}, lv: { "1": { done: 1, fixed: 1, got: 9 } } }, startedAt: 1, updatedAt: 1 }));
    expect((await save(mala, u05, 4)).pre).toEqual([2, 3]);
  });

  test("a level his phone marked at home: his practice sheet is still marked, question by question; taken back, his phone's marks are there again", async () => {
    const home = START - 3 * 86_400_000;
    const lv = { done: home, fixed: home, home, got: 6 };
    const q = { got: 0, max: 2, lost: true, t: home };
    await raw.run((ctx) => ctx.db.insert("progress", { studentId: kumar, unitId: u05, stage: "master", marks: {}, m: { q: { "3": q }, lv: { "1": lv } }, startedAt: 1, updatedAt: 1 }));
    // A draft on it is kept (on another student's home level it is refused, as before).
    await t.mutation(api.focus.mark, { studentId: kumar, unitId: u05, level: 1, set: [{ q: 1, g: 1 }], by: "correction" });
    advance(4);
    await t.mutation(api.focus.mark, { studentId: kumar, unitId: u05, level: 1, set: [{ q: 2, g: 2 }], by: "correction" });
    expect((await t.query(api.focus.drafts, {})).map((d) => Object.keys(d.q))).toEqual([["1", "2"]]);
    const mala = await kid("Mala", { sheet: false });
    await raw.run((ctx) => ctx.db.insert("progress", { studentId: mala, unitId: u05, stage: "master", marks: {}, m: { q: {}, lv: { "1": lv } }, startedAt: 1, updatedAt: 1 }));
    await expect(t.mutation(api.focus.mark, { studentId: mala, unitId: u05, level: 1, set: [{ q: 1, g: 1 }] })).rejects.toThrow(/already corrected/);
    const before = (await rowsOf(kumar))[0].m;
    await save(kumar, u05, 1, { 1: 1 });
    let m = (await rowsOf(kumar))[0].m as MState;
    const now = m.lv["1"].fixed!;
    expect(m.lv["1"]).toMatchObject({ got: 8, home, hc: now, by: "correction" });
    expect(m.q["3"]).toMatchObject({ got: 2, lost: false });
    // The day's history: a level corrected (not "marked again"), with the minutes it took, no days of waiting.
    const e = (await raw.run((ctx) => ctx.db.query("events").collect())).filter((x) => x.studentId === kumar && x.kind.startsWith("level-"));
    expect(e.map((x) => [x.kind, x.value, x.ms, Math.round((x.took ?? 0) / MIN)])).toEqual([["level-marks", "1 8/9", undefined, 4]]);
    // Taken back with what this phone kept: exactly as his phone had left it.
    await t.mutation(api.workbook.uncorrect, { studentId: kumar, unitId: u05, level: 1, fixed: now, before: { lv, q: { "3": q } } });
    m = (await rowsOf(kumar))[0].m as MState;
    expect(m).toEqual(before);
    expect((await row(kumar)).hall).toBeUndefined();
  });

  test("a save taken back no longer says which unit he is in", async () => {
    await tap(kumar, u05, "P", 1);
    advance(5);
    await save(kumar, u08, 1); // the wrong student
    expect((await his(kumar)).hall!.at).toBe(u08);
    const fixed = ((await rowsOf(kumar))[0].m as MState).lv["1"].fixed!;
    advance(1);
    await t.mutation(api.workbook.uncorrect, { studentId: kumar, unitId: u08, level: 1, fixed, before: {} });
    expect((await his(kumar)).hall!.at).toBe(u05);
  });

  test("one corrector per book, as for any workbook", async () => {
    await addPerson(raw, { name: "Nisha", token: "nisha-hall-token-0123456789abcdefghijklmnop", tabs: ["correction"] });
    const n = asPhone(raw, "nisha-hall-token-0123456789abcdefghijklmnop");
    expect(await n.mutation(api.focus.claim, { studentId: kumar, unitId: u05 })).toMatchObject({ ok: true });
    await expect(save(kumar, u05, 1)).rejects.toThrow(/Nisha is correcting Kumar's Unit 5 now/);
    await expect(save(kumar, u06, 1)).resolves.toMatchObject({ got: 9 });
  });

  test("unticked: his old book and marks are back as they were; his practice sheets keep their marks, and no room finds them waiting", async () => {
    // His old book: Unit 8 with a lost mark that waits for Evaluation.
    const old = { q: { "1": { got: 0, max: 2, lost: true, t: START - 1000 } }, lv: { "1": { done: START - 2000, fixed: START - 1000, got: 7 } } };
    await raw.run(async (ctx) => {
      await ctx.db.patch(kumar, { stage: "master", unitId: u08 });
      await ctx.db.insert("progress", { studentId: kumar, unitId: u08, stage: "master", marks: {}, m: old, startedAt: 1, updatedAt: START - 1000 });
    });
    advance(5);
    await save(kumar, u05, 1, { 1: 0, 4: 1 });
    await save(kumar, u05, 2, { 5: 0 });
    // Ticked: nothing of it anywhere but in `hall`.
    expect(await his(kumar)).toMatchObject({ progress: null, more: null, given: null, sk: null });
    advance(5);
    await t.mutation(api.sheets.setClass, { studentIds: [kumar], on: false });
    const h = await his(kumar);
    expect(h.hall).toBeNull();
    expect(h.progress?.unitId).toBe(u08);
    expect(h.progress?.m).toEqual(old);
    expect(h.more).toBeNull(); // Unit 5's lost marks wait for nobody: Hall 2 explained them
    const u5 = (await rowsOf(kumar)).find((p) => p.unitId === u05)!.m as MState;
    expect([u5.lv["1"].got, u5.lv["2"].got]).toEqual([5, 6]);
    expect(Object.entries(u5.q).filter(([, r]) => r.lost).map(([q, r]) => [q, !!r.x])).toEqual([["1", true], ["4", true], ["5", true]]);
    const s = await row(kumar);
    expect([s.hall, s.hallSee, s.sheet, s.sheetAt]).toEqual([undefined, undefined, undefined, undefined]);
  });
});

// ---------------------------------------------------------------- the page's own rules

describe("what the Correction page makes of it", () => {
  const unitOf = (id: string) => ({ _id: id, code: `U0${id.slice(-1)}`, key: `G7-U0${id.slice(-1)}`, grade: 7, term: 1, order: Number(id.slice(-1)) });
  /** A ticked student with his question books on the board, as the phone builds them. */
  function halls(name: string, books: Record<string, MState>, o: { at?: string | null; where?: View["where"]; no?: string } = {}): View {
    const home = asView({ s: { _id: name, name, grade: 7, sheet: true, unitId: "u8" }, unit: null, stage: null, kind: "none", where: o.where ?? "hall", calls: [], st: null, ms: null, mb: null, f: null, pending: [], hall: [], tone: "none", line: "In the class of two halls" });
    home.hall = Object.entries(books).map(([id, m]) => {
      const mm = classOnly(m, DATA);
      return { ...home, unit: unitOf(id), stage: "master", kind: "master", home, hall: [], mb: DATA, mm, raw: m, ms: computeMaster(mm, DATA), pending: [] } as unknown as View;
    });
    home.hallAt = o.at === undefined ? (Object.keys(books)[0] ?? null) : o.at;
    home.hallNo = o.no ?? null;
    return home;
  }
  const fixed = (...ns: number[]): MState["lv"] => Object.fromEntries(ns.map((n) => [String(n), { done: 1, fixed: 1, got: at(n).max }]));
  const draft = (studentId: string, unitId: string, level: number, updatedAt = 5): Draft => ({ studentId, unitId, level, q: { [String(at(level).from)]: { g: 1 } }, updatedAt });
  const none: MState = { q: {}, lv: {} };
  const all = (l: number, over: Record<number, Given> = {}): Record<number, Given> => ({ ...Object.fromEntries(hallItems(l).map((x) => [x.q, { g: x.got }])), ...over });

  test("a tap on his name opens the unit he is in, at the first level not corrected yet; a sheet marked part of the way first", () => {
    const v = halls("Kumar", { u5: { q: {}, lv: fixed(1, 2) }, u6: none });
    expect(bookToOpen(v, [], null, 0, []).view.unit?._id).toBe("u5");
    expect(autoLevel(v.hall[0], [])?.name).toBe("2·2");
    const d = [draft("Kumar", "u6", 4), draft("Kumar", "u5", 1, 9)]; // Unit 5's draft is of a level corrected since: stale
    expect(halfMarked(v, d).map((x) => x.unitId)).toEqual(["u6"]);
    expect(hallToOpen(v, d)?.unit?._id).toBe("u6");
    expect(autoLevel(v.hall[1], d)?.name).toBe("3");
    expect(draftOf(d, v.hall[1], 4)).toBe(d[0]);
    // What his phone marked at home opens like any sheet not corrected.
    const h = halls("Mala", { u5: { q: { "1": { got: 2, max: 2, lost: false, t: 1 } }, lv: { "1": { done: 1, fixed: 1, home: 1, got: 9 } } } });
    expect(autoLevel(h.hall[0], [])?.n).toBe(1);
    // Every sheet corrected: none (the unit's marks); a unit with no question book: nothing opens by itself.
    expect(autoLevel(halls("Asha", { u5: { q: {}, lv: fixed(1, 2, 3, 4, 5) } }).hall[0], [])).toBeNull();
    const no = halls("Raj", { u5: none }, { at: null, no: "u9" });
    expect(hallToOpen(no, [])).toBeNull();
    expect(bookToOpen(no, [], null, 0, []).view).toBe(no);
  });

  test("the phone builds his question book beside his row, never among the books the other pages read", async () => {
    vi.resetModules();
    vi.doMock("../src/store", async (real) => ({
      ...(await real<Record<string, unknown>>()),
      unitOf: (id: string) => (id === "u5" ? unitOf(id) : null),
      bookDocAt: (id: string, stage: string) => (id === "u5" && stage === "master" ? { data: DATA } : null),
    }));
    const phone = await import("../src/derive");
    vi.doUnmock("../src/store");
    const now = Date.now();
    const kid = { _id: "k", name: "Kumar", grade: 7, term: 1, stage: "master", unitId: "u5", present: true, archived: false, idleMs: 0, sheet: true };
    // One sheet corrected with a mark lost, the next one handed in.
    const row = { _id: "p", studentId: "k", unitId: "u5", stage: "master", marks: {}, m: { q: { "1": { got: 0, max: 2, lost: true, t: 1 } }, lv: { "1": { done: 1, fixed: 1, got: 7 }, "2": { done: 1 } } } };
    const board = { students: [kid], progress: {}, books: {}, calls: [], session: null, legacy: false, hall: { k: { at: "u5", units: ["u5"], rows: [row] } } };
    const vs = phone.buildViews(board as never, now);
    expect(vs[0].hall.map((b) => [b.unit?._id, b.kind, b.mm.lv["1"]?.got])).toEqual([["u5", "master", 7]]);
    expect([vs[0].kind, vs[0].others, vs[0].sk]).toEqual(["none", [], []]);
    expect([phone.withBooks(vs).length, phone.waitingAll(vs[0]), phone.evalQueue(vs, now)]).toEqual([1, 0, []]);
  });

  test("his paper is that book's, also where his old book was the same unit; another corrector's hold on it is seen", () => {
    const v = halls("Kumar", { u8: none });
    expect(booksIn(v)[0].unit?._id).toBe("u8");
    expect(viewOfPaper([v], { studentId: "Kumar", unitId: "u8", kind: "master" })).toBe(v.hall[0]);
    expect(viewOfPaper([v], { studentId: "Kumar", unitId: "u8" })).toBe(v.hall[0]); // asked for (no kind)
    expect(viewOfPaper([v], { studentId: "Kumar", unitId: null, kind: "none" })).toBe(v);
    expect([isHallView(v), isHallView(v.hall[0]), noRoom(v.hall[0])]).toEqual([false, true, true]);
    const claim = { studentId: "Kumar", unitId: "u8", userId: "n", name: "Nisha", at: 0, seenAt: 0 };
    expect(bookToOpen(v, [claim], "me", 10, []).held?.name).toBe("Nisha");
    expect(bookToOpen(v, [claim], "n", 10, []).held).toBeNull();
  });

  test("the names row: plain; amber only while a sheet of his is marked part of the way (gone home too); never red; no other count moves", () => {
    // A level handed in, lost marks, every level done: in the old class he would be red, waiting, to explain.
    const busy: MState = { q: { "1": { got: 0, max: 2, lost: true, t: 1 } }, lv: { ...fixed(1, 2, 3, 4), "5": { done: 1 } } };
    const v = halls("Kumar", { u5: busy });
    const gone = halls("Mala", { u5: none }, { where: "absent" });
    const out = halls("Nila", {}, { where: "absent" });
    const pill = (drafts: Draft[]) => focusPills([v, gone, out], drafts).map((p) => [p.v.s.name, p.tone, p.waiting, p.home]);
    expect(pill([])).toEqual([["Kumar", "", 0, 0]]);
    expect(pill([draft("Kumar", "u5", 5), draft("Mala", "u5", 1)])).toEqual([["Kumar", "amber", 0, 0], ["Mala", "home", 0, 0]]);
    expect(focusNeeds([v, gone]).size).toBe(0);
    expect(waitingAll(v)).toBe(0);
    expect(withBooks([v])).toEqual([v]);
    // His row of units: amber where a sheet is half marked, also in a book that isn't here.
    expect([...halfUnits(v, [draft("Kumar", "u5", 5), draft("Kumar", "u6", 1), draft("Mala", "u8", 1)])].sort()).toEqual(["u5", "u6"]);
  });

  /** What she tells him, a minute after his other sheets were corrected (`fixed` = 1). */
  const says = (v: View, l: MasterLevel, given: Record<number, Given>, pre?: number[], now = MIN) => hallSaid(v, l, given, now, pre);

  test("what she tells him after Save: all right, the next theory sheet; lost marks, Hall 2; before the Mixed sheet and after it", () => {
    const v = halls("Kumar", { u5: none }).hall[0];
    expect(says(v, at(1), all(1))).toEqual({ good: true, text: "100%: the next theory sheet.", next: null });
    expect(says(v, at(1), all(1, { 3: { g: 0 }, 4: { g: 2 } }))).toEqual({ good: false, text: "Wrong: Q3, Q4. Hall 2 explains.", next: null });
    // A blank is wrong, a part left blank too.
    expect(says(v, at(1), all(1, { 2: { g: 0, dk: true }, 4: { g: 2, dk: true, dkp: ["iii"] } })).text).toBe("Wrong: Q2, Q4. Hall 2 explains.");
    const before = halls("Kumar", { u5: { q: {}, lv: fixed(1, 2, 3) } }).hall[0];
    expect(says(before, at(4), all(4)).text).toBe("100%: now the Mixed sheet.");
    const last = halls("Kumar", { u5: { q: {}, lv: fixed(1, 2, 3, 4) } }).hall[0];
    expect(says(last, at(5), all(5)).text).toBe("100%: the unit is finished.");
    expect(hallNext(last, [5])).toBeNull();
    // An earlier sheet still to correct: the unit is not finished.
    const hole = halls("Kumar", { u5: { q: {}, lv: fixed(1, 2, 3) } }).hall[0];
    expect(says(hole, at(5), all(5)).text).toBe("100%.");
    expect(hallNext(hole, [5])?.name).toBe("3");
    // A question out of the syllabus gives everyone its marks: never wrong.
    const free = { ...v, mb: { ...DATA, free: [3] } as MasterData } as View;
    expect(says(free, at(1), all(1, { 3: { g: 0 } })).good).toBe(true);
  });

  test("a big skill's sheet in two strips: the words for the whole sheet come with the last one, whichever is saved first", () => {
    const one = halls("Kumar", { u5: { q: {}, lv: fixed(1) } }).hall[0];
    expect(says(one, at(2), all(2))).toMatchObject({ good: true, text: "All right. Now Level 2·2.", next: { name: "2·2" } });
    expect(says(one, at(2), all(2, { 6: { g: 1 } }))).toMatchObject({ good: false, text: "Wrong: Q6. Now Level 2·2.", next: { name: "2·2" } });
    const two = halls("Kumar", { u5: { q: { "6": { got: 1, max: 2, lost: true, t: 1 } }, lv: fixed(1, 2) } }).hall[0];
    expect(says(two, at(3), all(3))).toEqual({ good: false, text: "Wrong: Q6. Hall 2 explains.", next: null });
    expect(says(two, at(3), all(3, { 10: { g: 3 } })).text).toBe("Wrong: Q6, Q10. Hall 2 explains.");
    // The first strip was corrected another day: Hall 2 explained it that day, only today's is said.
    expect(says(two, at(3), all(3), [], 25 * 60 * MIN).text).toBe("100%: the next theory sheet.");
    expect(says(two, at(3), all(3, { 10: { g: 3 } }), [], 25 * 60 * MIN).text).toBe("Wrong: Q10. Hall 2 explains.");
    // The second strip saved first: the first one is next, not the next skill (as another student's paper would).
    expect(says(one, at(3), all(3))).toMatchObject({ text: "All right. Now Level 2·1.", next: { name: "2·1" } });
    expect(nextOpen(one, 3)?.name).toBe("3");
    // That save counted the strips before it as done before the app: nothing of the sheet is left.
    expect(says(one, at(3), all(3), [2]).next).toBeNull();
  });
});
