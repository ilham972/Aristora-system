// The class of two halls on the Correction page (31 Dec 2026, the founder: "if you look at the correction tab, that's also
// sync with this practice sheet. If not, you have to fix that"): a ticked student's practice sheets are the levels of his
// unit's question book. Its rules (convex/lib/hallMarks.ts), the book the board carries for him (convex/hallMarks.ts, state.ts
// `hall`), the marks that are saved for him (focus.ts, workbook.ts), his seat in the halls that follows them (1 Jan 2027,
// `seatMarks`), unticking (sheets.ts), and what the Correction page makes of it (src/focusData.ts). Made-up books only
// (tests/hallBook.ts; the repo is public).
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { checkMaster, KNOWN_WORKBOOKS, PILOT_FIGHTER, type MasterLevel } from "../convex/lib/book";
import { bookDone, byRoad, classOnly, forHall, hallBefore, hallExplained, hallSaid, inClass, isQuestionBook, sheetMarks, sheetOf, sheetOn, typesOfQ, typeWords } from "../convex/lib/hallMarks";
import type { Put, TapKind } from "../convex/lib/halls";
import { checkKey } from "../convex/lib/key";
import { computeMaster, type MState } from "../convex/lib/master";
import schema from "../convex/schema";
import type { View } from "../src/derive";
import { bookToOpen, booksIn, draftOf, autoLevel, focusNeeds, focusPills, halfMarked, halfUnits, hallNext, hallToOpen, inRoom2, isHallView, nextInRoom2, noRoom, nextOpen, rehearses, seatSheet, viewOfPaper, type Draft } from "../src/focusData";
import type { HallPaper } from "../convex/hallMarks";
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

  test("which sheet of the halls a level is, and a question's Type on his theory sheet", () => {
    expect(DATA.levels.map(sheetOn)).toEqual([{ k: "S", s: 1 }, { k: "S", s: 2 }, { k: "S", s: 2 }, { k: "S", s: 3 }, { k: "M", s: 0 }]);
    expect([sheetOn({ skill: undefined }), sheetOn({ skill: "G7-U05-S10" })]).toEqual([null, { k: "S", s: 10 }]);
    expect([typesOfQ(HALL_TAGS(KEY), 10, "G7-U05-S2"), typesOfQ(HALL_TAGS(KEY), 3, "G7-U05-S1"), typesOfQ(HALL_TAGS(KEY), 3, "G7-U05-S2")]).toEqual([[2, 3], [2], []]);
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

/** His marks as a save leaves them: these levels corrected, full but the questions named. */
function saved(levels: Record<number, Record<number, number>>, more: MState = { q: {}, lv: {} }): MState {
  const m: MState = { q: { ...more.q }, lv: { ...more.lv } };
  for (const [n, got] of Object.entries(levels)) {
    const items = hallItems(Number(n), got);
    const full = new Map(hallItems(Number(n)).map((x) => [x.q, x.got]));
    for (const x of items) m.q[String(x.q)] = { got: x.got, max: full.get(x.q)!, lost: x.got < full.get(x.q)!, t: 1 };
    m.lv[n] = { done: 1, fixed: 1, got: items.reduce((a, x) => a + x.got, 0) };
  }
  return m;
}
describe("his whole sheet, and what she tells him after Save", () => {
  const says = (m: MState, n: number) => hallSaid(m, DATA, at(n));
  test("all right: the next theory sheet, the Mixed sheet, the unit is finished; lost marks: Hall 2 and which ones", () => {
    expect(says(saved({ 1: {} }), 1)).toEqual({ good: true, text: "100%: the next theory sheet.", next: null });
    expect(says(saved({ 1: { 3: 0 } }), 1)).toEqual({ good: false, text: "78%: Hall 2 explains. Wrong: Q3.", next: null });
    expect(says(saved({ 1: {}, 2: {}, 3: {}, 4: {} }), 4).text).toBe("100%: now the Mixed sheet.");
    expect(says(saved({ 1: {}, 2: {}, 3: {}, 4: {}, 5: {} }), 5).text).toBe("100%: the unit is finished.");
    // An earlier sheet still to correct: the unit is not finished.
    expect(says(saved({ 1: {}, 2: {}, 3: {}, 5: {} }), 5).text).toBe("100%.");
  });
  test("60% or less of a practice sheet is a red sheet, one percent more is not; the Mixed sheet is never red", () => {
    // Level 3 has 5 marks: 3 of 5 is 60%.
    expect(says(saved({ 4: { 11: 0 } }), 4)).toEqual({ good: false, red: true, text: "RED, 60%: write RED on his sheet. Wrong: Q11. To Hall 2.", next: null });
    expect(says(saved({ 4: { 12: 2 } }), 4)).toEqual({ good: false, text: "80%: Hall 2 explains. Wrong: Q12.", next: null });
    expect(says(saved({ 5: { 13: 0, 14: 0 } }), 5)).toEqual({ good: false, text: "0%: Hall 2 explains. Wrong: Q13, Q14.", next: null });
  });
  test("a big skill's sheet in two strips: the words and the percent of the whole sheet come with the last one, whichever is saved first, also the day after", () => {
    expect(says(saved({ 1: {}, 2: {} }), 2)).toEqual({ good: true, text: "All right. Now Level 2·2.", next: 3 });
    expect(says(saved({ 2: { 6: 1 } }), 2)).toEqual({ good: false, text: "Wrong: Q6. Now Level 2·2.", next: 3 });
    // 7 of 8 and 6 of 6: 13 of 14.
    expect(sheetMarks(saved({ 2: { 6: 1 }, 3: {} }), DATA, at(3))).toEqual({ next: null, wrong: [6], pct: 93 });
    expect(says(saved({ 2: { 6: 1 }, 3: { 10: 3 } }), 3).text).toBe("86%: Hall 2 explains. Wrong: Q6, Q10.");
    expect(says(saved({ 3: {} }), 3)).toMatchObject({ text: "All right. Now Level 2·1.", next: 2 });
    // The strip before it counted as done before the app: nothing of the sheet is left, and it says nothing of his marks.
    const pre = saved({ 3: { 10: 3 } });
    pre.lv["2"] = { pre: 1 };
    expect(sheetMarks(pre, DATA, at(3))).toEqual({ next: null, wrong: [10], pct: 83 });
    // What only his phone marked at home is not corrected.
    const home = saved({ 2: {}, 3: {} });
    home.lv["2"] = { ...home.lv["2"], home: 1 };
    expect(sheetMarks(home, DATA, at(3)).next?.n).toBe(2);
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
  /** His row says he is in this unit (written with a mark, or as his seat in the halls enters a unit). */
  const isIn = (sid: Id<"students">, u: Id<"units">) => raw.run((ctx) => ctx.db.patch(sid, { hall: { u, at: Date.now() } }));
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

  test("the unit he is in: what his row says; every sheet of it corrected = the next one of his road; a unit with no question book is said, never another opened for it", async () => {
    await isIn(kumar, u06);
    expect((await his(kumar)).hall).toEqual({ at: u06, units: [u06], rows: [] });
    await saveAll(kumar, u06);
    expect((await his(kumar)).hall?.at).toBe(u08); // U07 has no question book: passed over
    const u09 = await unit("G7-U09");
    await isIn(kumar, u09);
    expect((await his(kumar)).hall).toMatchObject({ at: null, no: u09 });
    // A workbook with its old levels is no question book either.
    const u04 = await unit("G7-U04");
    await isIn(kumar, u04);
    expect((await his(kumar)).hall).toMatchObject({ at: null, no: u04 });
    // Last year's unit, another grade's, says nothing.
    const asha = await kid("Asha");
    await isIn(asha, await unit("G6-U05"));
    expect((await his(asha)).hall?.at).toBe(u05);
  });

  test("a mark makes his row, the first one (a draft too); without a seat in the halls the unit he was marked in last is where he is", async () => {
    await isIn(kumar, u05);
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
    expect(r).toMatchObject({ got: 7, max: 9, evaluation: [3], theory: [], pre: [], hall: { good: false, text: "78%: Hall 2 explains. Wrong: Q3.", next: null, seat: "" } });
    h = (await his(kumar)).hall!;
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0].m?.lv["1"]).toMatchObject({ got: 7, by: "correction" });
    // Old marks changed again say nothing of where he is.
    advance(24 * 60);
    await isIn(kumar, u08);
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
    // Months of the old class behind him.
    await raw.run(async (ctx) => {
      for (const u of (await ctx.db.query("units").withIndex("by_grade", (q) => q.eq("grade", 7)).collect()).filter((x) => ![u05, u06, u08].includes(x._id)).slice(0, 9)) {
        await ctx.db.insert("progress", { studentId: kumar, unitId: u._id, stage: "master", marks: {}, m: { q: {}, lv: { "1": { done: 5, fixed: 5, got: 8 } } }, startedAt: 1, updatedAt: 1 });
      }
    });
    await save(kumar, u05, 1);
    meter();
    const part = await trace(() => his(kumar));
    expect(part.value.hall?.rows).toHaveLength(1);
    // (His seat in the halls changes with every tap: it is never read for the board.)
    expect([part.trace.tables.books.docs, part.trace.tables.progress.docs, part.trace.tables.sheetSteps, part.trace.tables.sheetSeats]).toEqual([1, 1, undefined, undefined]);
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
    await save(kumar, u05, 1);
    advance(5);
    await save(kumar, u08, 1); // the wrong student
    expect((await his(kumar)).hall!.at).toBe(u08);
    const fixed = ((await rowsOf(kumar)).find((p) => p.unitId === u08)!.m as MState).lv["1"].fixed!;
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

// ---------------------------------------------------------------- his seat in the halls follows his marks

describe("Save on the Correction page moves his seat in the halls, in the same save, by the same code as a tap", () => {
  const MALA = "mala-joint-token-0123456789abcdefghijklmnopq";
  let raw: ReturnType<typeof fresh>;
  let t: Awaited<ReturnType<typeof asOwner>>;
  let m: ReturnType<typeof asPhone>;
  let u05: Id<"units">;
  let u06: Id<"units">;
  let kumar: Id<"students">;
  let no = 0;
  /** The test's clock now (the test server's own may be a few milliseconds further). */
  const NOW = { asymmetricMatch: (x: unknown) => typeof x === "number" && Math.abs(x - Date.now()) < 50, toString: () => "now" };
  const min = (n: number) => vi.setSystemTime(Date.now() + n * MIN);
  const seat = (id = kumar) => raw.run(async (ctx) => (await ctx.db.query("sheetSeats").withIndex("by_sid", (q) => q.eq("sid", id)).first())!);
  const run = (k: "S" | "M", s: number) => raw.run(async (ctx) => (await ctx.db.query("sheetRuns").withIndex("by_sid", (q) => q.eq("sid", kumar).eq("u", u05).eq("k", k).eq("s", s)).collect())[0] ?? null);
  const racks = () => raw.run(async (ctx) => (await ctx.db.query("sheetRack").collect()).filter((r) => r.have < 9).map((r) => `${r.k}${r.s || ""}:${r.have}`).sort().join(" "));
  const next = () => raw.run(async (ctx) => (await ctx.db.query("sheetSteps").withIndex("by_sid", (q) => q.eq("sid", kumar)).collect()).map((x) => `${x.k}${x.s || ""}`));
  const tap = async (o: TapKind, more: { put?: Put; x?: number[]; ty?: number[]; t?: number } = {}, id = kumar) => {
    const key = `tap-${String(++no).padStart(8, "0")}`;
    const d = await seat(id);
    await m.mutation(api.halls.tap, { sid: id, id: key, o, from: { p: d.p, since: d.since, k: d.k as "S" | "M", s: d.s }, x: more.x, ty: more.ty, t: more.t, ...(more.put ? { put: more.put as never } : {}) });
    return key;
  };
  const put = (p: Put["p"], s = 1, more: Partial<Put> = {}) => tap("put", { put: { u: u05, k: "S", s, p, ...more } });
  const save = (level: number, got: Record<number, number> = {}, id = kumar, u = u05) => m.mutation(api.workbook.correct, { studentId: id, unitId: u, level, items: hallItems(level, got), by: "correction" });
  const takeBack = async (level: number, before: { lv?: MState["lv"][string]; q?: MState["q"] } = {}) => {
    const p = await raw.run(async (ctx) => (await ctx.db.query("progress").withIndex("by_student", (q) => q.eq("studentId", kumar)).collect()).find((x) => x.unitId === u05)!);
    return await m.mutation(api.workbook.uncorrect, { studentId: kumar, unitId: u05, level, fixed: (p.m as MState).lv[String(level)].fixed!, before });
  };
  const where = async (id = kumar) => {
    const d = await seat(id);
    return [d.k === "M" ? "Mixed" : d.s, d.p, ...(d.to ? [`${d.to.k}${d.to.s || ""}`] : [])];
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(START);
    raw = fresh();
    t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    u05 = await putHallBook(raw, "G7-U05");
    u06 = await putHallBook(raw, "G7-U06");
    // Both units are ready for the halls (how the app finds that out: tests/sheetUnits.test.ts).
    await raw.run(async (ctx) => {
      for (const unitId of [u05, u06]) {
        await ctx.db.insert("sheetUnits", { unitId, v: 1, n: 3, mix: true, skills: ["அ", "ஆ", "இ"], types: [2, 3, 1], at: 1 });
        await ctx.db.insert("teachStages", { unitId, skills: 3, types: 6, by: "test", updatedAt: 1 });
      }
    });
    await addPerson(raw, { name: "Mala", token: MALA, tabs: ["correction"], can: ["halls"] });
    m = asPhone(raw, MALA);
    kumar = await t.mutation(api.students.add, { name: "Kumar", grade: 7, term: 1 });
    await t.mutation(api.sheets.setClass, { studentIds: [kumar], on: true });
    await t.mutation(api.students.setPresent, { id: kumar, present: true });
    await t.mutation(api.sheets.count, { items: [1, 2, 3].flatMap((s) => (["T", "P"] as const).map((k) => ({ u: u05, k, s, n: 9 }))).concat([{ u: u05, k: "M" as "T", s: 0, n: 9 }]) });
    min(1); // (a count says what stood there at that moment: what he takes after it leaves the racks)
  });
  afterEach(() => vi.useRealTimers());

  /** He learns skill 1, signs, writes, and sits in Room 2 with his practice sheet. */
  const toRoom2 = async () => {
    for (const o of ["give", "theory", "checked", "sign", "out", "in"] as const) {
      min(2);
      await tap(o);
    }
  };

  test("he sits in Room 2: some wrong = Hall 2 explains; the numbers and the percent go with him, into his story too", async () => {
    await toRoom2();
    min(3);
    expect((await save(1, { 3: 0 })).hall).toEqual({ good: false, text: "78%: Hall 2 explains. Wrong: Q3.", next: null, seat: "" });
    expect(await seat()).toMatchObject({ s: 1, p: "repair", x: [3], pct: 78, last: { o: "marks", by: "Mala", at: NOW } });
    const r = (await run("S", 1))!;
    expect([r.x, r.pct, r.sig1 !== undefined, r.sig2 !== undefined, r.sig3, r.reds]).toEqual([[3], 78, true, true, undefined, 0]);
    expect(r.ev.map((e) => e.o)).toEqual(["give", "theory", "send", "checked", "sign", "out", "in", "marks"]); // (Room 1 was free: he was called at once)
    min(1);
    await tap("explained");
    await tap("sign2");
    expect(await where()).toEqual([1, "desk", "T2"]);
    expect((await run("S", 1))!.sig3).toEqual(NOW);
    expect([await racks(), await next()]).toEqual(["P1:8 T1:8", ["T2"]]);
  });

  test("nobody had tapped him since he got his theory sheet: the paper is right; he came in and was corrected in one, and the practice sheet left its rack", async () => {
    await tap("give");
    min(50);
    expect((await save(1)).hall).toMatchObject({ text: "100%: the next theory sheet.", seat: "" });
    expect(await where()).toEqual([1, "desk", "T2"]);
    expect((await run("S", 1))!.ev.map((e) => `${e.o}>${e.p}`)).toEqual(["give>learn", "in>hand", "marks>desk"]);
    expect([await racks(), await next()]).toEqual(["P1:8 T1:8", ["T2"]]);
    // He stands at the desk for skill 2, nobody taps "given", and his sheet 2 is corrected: both sheets are gone from the racks.
    min(50);
    await save(2);
    expect(await where()).toEqual([1, "desk", "T2"]); // (the first of its two strips)
    await save(3);
    expect(await where()).toEqual([2, "desk", "T3"]);
    expect([await racks(), await next()]).toEqual(["P1:8 P2:8 T1:8 T2:8", ["T3"]]);
  });

  test("no signal in Room 2: her \"came in\" gets there after the Save that brought him in, and nobody has to read about it", async () => {
    for (const o of ["give", "theory", "checked", "sign", "out"] as const) {
      min(2);
      await tap(o);
    }
    const d = await seat();
    expect(d.p).toBe("exam");
    min(9);
    const late = { sid: kumar, id: "late-0000001", o: "in" as const, at: Date.now(), from: { p: d.p, since: d.since, k: "S" as const, s: 1 } };
    await save(1, { 3: 0 });
    min(1);
    expect(await m.mutation(api.halls.tap, late)).toEqual({ ok: true });
    expect(await seat()).toMatchObject({ p: "repair", x: [3], last: { o: "marks", by: "Mala" } });
    // Any other tap that waited so long is refused, with where he is now.
    await expect(m.mutation(api.halls.tap, { ...late, id: "late-0000002", o: "notyet" })).rejects.toThrow("Kumar is in Hall 2 with his wrong questions by now (Mala, 1 min ago).");
  });

  test("a red sheet: 60% or less; its wrong questions again are tapped in Room 2; the Mixed sheet is never red, and ends the unit", async () => {
    await put("hand");
    min(1);
    const r = (await save(1, { 1: 0, 2: 0 })).hall!; // 5 of 9
    expect([r.red, r.text]).toEqual([true, "RED, 56%: write RED on his sheet. Wrong: Q1, Q2. To Hall 2."]);
    expect(await seat()).toMatchObject({ p: "red", x: [1, 2], pct: 56 });
    await tap("theoryback", { ty: [1] });
    for (const o of ["raise", "sign", "out", "in"] as const) await tap(o);
    expect(await seat()).toMatchObject({ p: "hand", back: true, x: [1, 2], ty: [] });
    await expect(tap("marks", { x: [3] })).rejects.toThrow("that question is not on his paper");
    await tap("marks", { x: [2] });
    expect(await seat()).toMatchObject({ p: "repair", back: true, x: [2], pct: 56 });
    const story = (await run("S", 1))!;
    expect([story.x, story.pct, story.again, story.reds]).toEqual([[1, 2], 56, [2], 1]);
    // His book keeps the marks of the first time.
    await tap("sign2");
    await tap("put", { put: { u: u05, k: "M", s: 0, p: "exam" } });
    expect((await save(5, { 13: 0, 14: 0 })).hall).toMatchObject({ text: "0%: Hall 2 explains. Wrong: Q13, Q14.", seat: "" });
    expect(await seat()).toMatchObject({ k: "M", p: "repair", x: [13, 14], pct: 0 });
    await tap("sign2");
    await tap("give");
    expect(await seat()).toMatchObject({ u: u06, k: "S", s: 1, p: "learn" });
    // The board brings the new unit's book with him.
    expect((await t.query(api.state.his, { id: kumar })).hall?.at).toBe(u06);
  });

  test("a sheet in two strips: his seat waits for the last one, then it has the wrong ones of both", async () => {
    await put("exam", 2);
    min(1);
    expect((await save(2, { 6: 1 })).hall).toMatchObject({ text: "Wrong: Q6. Now Level 2·2.", next: 3, seat: "" });
    expect(await where()).toEqual([2, "exam"]);
    await save(3, { 10: 3 });
    expect(await seat()).toMatchObject({ p: "repair", x: [6, 10], pct: 86 });
  });

  test("saved again with other marks while that is still his last tap: undone and done again; the same again changes nothing", async () => {
    await tap("give");
    min(30);
    await save(1, { 1: 0, 2: 0 });
    expect(await seat()).toMatchObject({ p: "red" });
    min(1);
    await save(1, { 3: 1 });
    expect(await seat()).toMatchObject({ p: "repair", x: [3], pct: 89 });
    const first = (await seat()).since;
    min(1);
    await save(1, { 3: 1 });
    expect((await seat()).since).toBe(first);
    await save(1);
    expect(await where()).toEqual([1, "desk", "T2"]);
    // One story, one copy, one red sheet less: as if the first save had never been.
    const r = (await run("S", 1))!;
    expect([r.ev.map((e) => e.o), r.x, r.pct, r.reds]).toEqual([["give", "in", "marks"], [], 100, 0]);
    expect([await racks(), await next()]).toEqual(["P1:8 T1:8", ["T2"]]);
  });

  test("taken back (the wrong student's paper): he is where that save found him, with the copy back in its rack", async () => {
    await tap("give");
    min(5);
    await tap("theory");
    const was = await seat();
    min(30);
    await save(1, { 3: 0 });
    expect(await seat()).toMatchObject({ p: "repair" });
    min(1);
    expect(await takeBack(1)).toEqual({ seat: "" });
    const { _creationTime: _c, _id, ...now } = await seat();
    expect(now).toEqual(expect.objectContaining({ p: "room1", s: 1, x: [] })); // he was called into Room 1's free chair meanwhile
    expect([(await run("S", 1))!.ev.map((e) => e.o), await racks(), await next()]).toEqual([["give", "theory", "send"], "T1:8", ["P1"]]);
    expect(was.p).toBe("room1");
  });

  test("a strip of a corrected sheet taken back: he sits in Room 2 with his paper again", async () => {
    await put("hand", 2);
    await save(2);
    await save(3);
    expect(await where()).toEqual([2, "desk", "T3"]);
    min(1);
    await takeBack(2);
    expect(await where()).toEqual([2, "hand"]);
  });

  test("later his seat stays, and the page says where he is: explained already, another skill, another unit, at the desk", async () => {
    await put("hand");
    await save(1, { 3: 0 });
    await tap("explained");
    min(1);
    expect((await save(1)).hall!.seat).toBe("In Halls he is doing his wrong questions again: put him right there.");
    expect(await seat()).toMatchObject({ p: "back", x: [3] });
    expect(await takeBack(1)).toEqual({ seat: "In Halls he is doing his wrong questions again: put him right there." });
    await put("learn", 3);
    expect((await save(1)).hall).toMatchObject({ text: "100%: the next theory sheet.", seat: "In Halls he is at skill 3: put him right there." });
    expect(await where()).toEqual([3, "learn"]);
    expect((await save(5, {}, kumar, u06)).hall!.seat).toBe("In Halls he is at 7·05, skill 3: put him right there.");
    // (The unit of his seat stays his unit; the other book only comes along.)
    expect((await t.query(api.state.his, { id: kumar })).hall).toMatchObject({ at: u05, units: [u05, u06] });
    await tap("put", { put: { u: u05, k: "S", s: 2, p: "desk", to: { u: u05, k: "T", s: 3 } } });
    min(1);
    expect((await save(1, { 1: 1 })).hall!.seat).toBe("In Halls he waits for 7·05·3 T: put him right there.");
    expect(await where()).toEqual([2, "desk", "T3"]);
    // Other marks that mean the same for him: nothing in the halls is wrong, and nothing is said of it. Red now: that is news.
    min(1);
    expect((await save(1, { 1: 1, 2: 1 })).hall).toMatchObject({ text: "78%: Hall 2 explains. Wrong: Q1, Q2.", seat: "" });
    expect((await save(1, { 1: 0, 2: 0 })).hall).toMatchObject({ red: true, seat: "In Halls he waits for 7·05·3 T: put him right there." });
    expect((await save(1)).hall).toMatchObject({ good: true, seat: "" }); // all right after all, and he is past it
  });

  test("gone home, his paper corrected after class: his seat moves all the same, and next class he starts there", async () => {
    await put("exam");
    min(20);
    await t.mutation(api.students.setPresent, { id: kumar, present: false });
    min(30);
    expect((await save(1, { 3: 0 })).hall).toMatchObject({ seat: "" });
    expect(await seat()).toMatchObject({ here: false, p: "repair", x: [3] });
    min(2 * 24 * 60);
    await t.mutation(api.students.setPresent, { id: kumar, present: true });
    expect(await seat()).toMatchObject({ here: true, p: "repair", x: [3], dry: NOW });
    expect((await run("S", 1))!.ev.map((e) => e.o)).toEqual(["put", "home", "in", "marks", "here"]);
  });

  test("the halls: no first marks from a post, no Undo of Correction's; a chair of Room 1 is free again once his sheet is corrected", async () => {
    await put("hand");
    await expect(tap("marks", { x: [] })).rejects.toThrow("Kumar: his sheet is corrected on the Correction page (Room 2: Correct ›).");
    await save(1, { 3: 0 });
    const last = (await seat()).last!.id;
    await expect(m.mutation(api.halls.undo, { sid: kumar, tap: last, id: "undo-00000001" })).rejects.toThrow("Kumar's sheet was corrected on the Correction page: take it back there (Saved).");
    // Kumar sits in Room 1 when his sheet turns out to be written already; Raj waits for the chair.
    const others: Id<"students">[] = [];
    for (const name of ["Asha", "Raj"]) {
      const id = await t.mutation(api.students.add, { name, grade: 7, term: 1 });
      await t.mutation(api.sheets.setClass, { studentIds: [id], on: true });
      await t.mutation(api.students.setPresent, { id, present: true });
      others.push(id);
    }
    await put("first", 2);
    await tap("put", { put: { u: u05, k: "S", s: 1, p: "first" } }, others[0]);
    min(1);
    await tap("put", { put: { u: u05, k: "S", s: 1, p: "first" } }, others[1]);
    expect([(await seat()).p, (await seat(others[0])).p, (await seat(others[1])).p]).toEqual(["room1", "room1", "first"]);
    await save(2);
    await save(3);
    expect([(await seat()).p, (await seat(others[1])).p]).toEqual(["desk", "room1"]);
  });

  test("no seat on it, or a unit that is not in the halls: the marks are saved as before, and nothing is said of a seat", async () => {
    const u08 = await putHallBook(raw, "G7-U08");
    expect((await save(1, {}, kumar, u08)).hall).toEqual({ good: true, text: "100%: the next theory sheet.", next: null, seat: "" });
    expect(await where()).toEqual([0, "desk", "T1"]);
    // A student of the old class: no such words at all.
    const mala = await t.mutation(api.students.add, { name: "Nila", grade: 7, term: 1 });
    await raw.run((ctx) => ctx.db.insert("progress", { studentId: mala, unitId: u05, stage: "master", marks: {}, m: { q: {}, lv: { "1": { done: 1 } } }, startedAt: 1, updatedAt: 1 }));
    expect((await save(1, {}, mala)).hall).toBeNull();
  });

  test("who waits in Room 2, for the Correction page: who is on a sheet, in that order; who has him is seen at both pages", async () => {
    expect(await m.query(api.hallMarks.seats, {})).toEqual([]); // at the desk: nothing to correct
    await put("hand");
    const { since } = await seat();
    expect(await m.query(api.hallMarks.seats, {})).toEqual([{ sid: kumar, name: "Kumar", grade: 7, u: u05, k: "S", s: 1, p: "hand", since, back: false }]);
    // She opens his paper: the other phones at Room 2 go on with the next one. She is still there: not written again at once.
    await m.mutation(api.focus.claim, { studentId: kumar, unitId: u05 });
    expect((await seat()).held).toEqual({ by: "Mala", at: NOW });
    const held = (await seat()).held!.at;
    min(1);
    await m.mutation(api.focus.claim, { studentId: kumar, unitId: u05, ping: true });
    expect((await seat()).held!.at).toBe(held);
    min(2);
    await m.mutation(api.focus.claim, { studentId: kumar, unitId: u05, ping: true });
    expect((await seat()).held!.at).toEqual(NOW);
    await m.mutation(api.focus.release, { studentId: kumar, unitId: u05 });
    expect((await seat()).held).toBeUndefined();
    await addPerson(raw, { name: "Fees", token: "fees-joint-token-0123456789abcdefghijklmnop", tabs: [], can: ["money"] });
    await expect(asPhone(raw, "fees-joint-token-0123456789abcdefghijklmnop").query(api.hallMarks.seats, {})).rejects.toThrow();
  });

  test("the rehearsal's made-up students are corrected like any, and are in no history", async () => {
    await t.mutation(api.students.setPresent, { id: kumar, present: false });
    await t.mutation(api.halls.rehearse, { n: 1 });
    const asha = await raw.run(async (ctx) => (await ctx.db.query("students").collect()).find((x) => x.demo)!);
    await tap("give", {}, asha._id);
    // His question book is on the board for the Correction page, though nobody signed him in.
    expect((await t.query(api.state.his, { id: asha._id })).hall?.at).toBe(u05);
    const events = () => raw.run(async (ctx) => (await ctx.db.query("events").collect()).filter((e) => e.studentId === asha._id).map((e) => e.kind));
    await save(1, { 3: 0 }, asha._id);
    expect(await where(asha._id)).toEqual([1, "repair"]);
    expect(await events()).toEqual([]);
    await t.mutation(api.halls.endRehearsal, {});
    expect(await raw.run(async (ctx) => [(await ctx.db.query("progress").collect()).filter((p) => p.studentId === asha._id).length, (await ctx.db.query("sheetRuns").collect()).filter((r) => r.sid === asha._id).length])).toEqual([0, 0]);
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

  test("a rehearsal's made-up students stand in the names row after the real ones, though nobody signs them in", () => {
    const real = halls("Kumar", { u5: none });
    const made = halls("Asha demo", { u5: none }, { where: "absent" });
    made.s = { ...made.s, demo: true };
    const pill = (drafts: Draft[] = []) => focusPills([made, real], drafts).map((p) => [p.v.s.name, p.tone]);
    expect(pill()).toEqual([["Kumar", ""], ["Asha demo", ""]]);
    expect(pill([draft("Asha demo", "u5", 1)])).toEqual([["Kumar", ""], ["Asha demo", "amber"]]);
    // (A demo student of the old classes is signed in like any, or not there at all.)
    expect(rehearses({ ...made, s: { ...made.s, sheet: false } })).toBe(false);
  });

  test("the next sheet still to correct, for a student whose unit is not on the Halls page: strips of his sheet first, then the unit's first open one", () => {
    const v = (lv: MState["lv"]) => halls("Kumar", { u5: { q: {}, lv } }).hall[0];
    expect([hallNext(v(fixed(1, 2, 3, 4)), [5]), hallNext(v(fixed(1, 2, 3)), [5])?.name, nextOpen(v(fixed(1)), 3)?.name]).toEqual([null, "3", "3"]);
  });

  const seat = (name: string, over: Partial<HallPaper> = {}): HallPaper => ({ sid: name, name, grade: 7, u: "u5", k: "S", s: 2, p: "hand", since: 0, back: false, ...over });
  test("his seat in the halls says which sheet his name opens: that skill's, whatever stands open before it", () => {
    const v = halls("Kumar", { u5: none, u6: none });
    const level = (x: HallPaper | null, lv: MState["lv"] = {}, drafts: Draft[] = []) => {
      const w = halls("Kumar", { u5: { q: {}, lv }, u6: none });
      return autoLevel(hallToOpen(w, drafts, x)!, drafts, undefined, x)?.name;
    };
    expect([level(null), level(seat("Kumar")), level(seat("Kumar", { s: 3 })), level(seat("Kumar", { k: "M", s: 0 }))]).toEqual(["1", "2·1", "3", "4"]);
    // The strip that is still to mark; the whole sheet corrected: its first strip, to look at.
    expect([level(seat("Kumar"), fixed(2)), level(seat("Kumar", { p: "repair" }), fixed(2, 3))]).toEqual(["2·2", "2·1"]);
    // A sheet marked part of the way comes first: her marks are in it.
    expect(level(seat("Kumar"), {}, [draft("Kumar", "u5", 4)])).toBe("3");
    // His seat is in another unit than the one his row says: the seat's.
    expect(hallToOpen(v, [], seat("Kumar", { u: "u6" }))?.unit?._id).toBe("u6");
    expect(bookToOpen(v, [], null, 0, [], seat("Kumar", { u: "u6" })).view.unit?._id).toBe("u6");
    expect([seatSheet(v.hall[0], seat("Kumar"))?.map((l) => l.n), seatSheet(v.hall[1], seat("Kumar")), seatSheet(v.hall[0], null)]).toEqual([[2, 3], null, null]);
  });

  test("who waits in Room 2, first come first; the next for her is one that no other corrector has, and not the one on her screen", () => {
    const list = inRoom2([seat("Raj", { since: 60_000 }), seat("Asha", { since: 0, held: { by: "Nisha", at: 200_000 } }), seat("Mala", { since: 120_000 }), seat("Bala", { p: "exam" })], "Me", 240_000);
    expect(list.map((x) => [x.p.name, x.min, x.other])).toEqual([["Asha", 4, "Nisha"], ["Raj", 3, null], ["Mala", 2, null]]);
    expect([nextInRoom2(list)?.p.name, nextInRoom2(list, "Raj")?.p.name, nextInRoom2(list.slice(0, 1))]).toEqual(["Raj", "Mala", null]);
    // Her own hold, and one that is long over, keep nobody from her.
    expect(inRoom2([seat("Asha", { held: { by: "Me", at: 0 } }), seat("Raj", { held: { by: "Nisha", at: 0 } })], "Me", 300_000).map((x) => x.other)).toEqual([null, null]);
  });
});
