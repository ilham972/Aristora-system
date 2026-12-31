// The Print page's sums and words (src/printData.ts): made-up students and units, the shape the server sends
// (convex/sheets.ts `print`; the server's own tests: tests/sheets.test.ts).
import { describe, expect, test } from "vitest";
import type { PrintBoard, PrintKid } from "../convex/sheets";
import { amountWords, classWords, copiesOf, countState, endsOf, endWords, fewNames, foldersOf, forgotten, gotOf, listOf, nextFolder, oldCopies, racksInUse, slotsOf, stepShort, stepWords, sumOf, toSend, unitFor, unitsOfKid, unitToMake, whoWords } from "../src/printData";

const unit = (code: string, over: Partial<PrintBoard["units"][number]> = {}): PrintBoard["units"][number] => ({ u: code, grade: 7, code, n: 3, v: 1, order: 1000 + Number(code.slice(1)), ta: `அலகு ${code}`, skills: ["அ", "ஆ", "இ"], ...over });
const kid = (name: string, over: Partial<PrintKid> = {}): PrintKid => ({ id: name, name, grade: 7, day: "2027-01-15", counted: true, at: null, had: [], pace: 6, done: false, ...over });
const board = (over: Partial<PrintBoard> = {}): PrintBoard => ({ now: 0, today: "2027-01-15", day: "2027-01-15", paper: 7, units: [unit("U05")], kids: [], rack: [], shop: [], last: [], ...over });
const rack = (u: string, k: "T" | "P" | "C" | "U", s: number, have: number, over: Partial<PrintBoard["rack"][number]> = {}) => ({ u, k, s, v: 1, have, cAt: null, cBy: null, ...over });

describe("the folders after class", () => {
  test("the open class's names A–Z, the others under them; the next one not tapped yet, going round once", () => {
    const d = board({ kids: [kid("vimal"), kid("Asha", { done: true }), kid("Kumar"), kid("Old", { day: "2027-01-08" }), kid("New", { day: null })] });
    const f = foldersOf(d);
    expect(f.now.map((k) => k.name)).toEqual(["Asha", "Kumar", "vimal"]);
    expect(f.rest.map((k) => k.name)).toEqual(["New", "Old"]);
    expect(f.left).toBe(2);
    expect(nextFolder(d, f.now, null)).toBe("Kumar");
    expect(nextFolder(d, f.now, "Kumar")).toBe("vimal");
    expect(nextFolder(d, f.now, "vimal")).toBe("Kumar"); // round to the start
    expect(nextFolder(d, [kid("Asha", { done: true })], "Asha")).toBeNull();
    // A grade with no sheets at all has nothing to tap: never waited for.
    const g9 = board({ kids: [kid("Asha", { done: true }), kid("Tara", { grade: 9 })] });
    expect(foldersOf(g9).left).toBe(0);
    expect(nextFolder(g9, foldersOf(g9).now, null)).toBeNull();
    // A new version with fewer skills: his sheet is gone, his folder asks for a tap again.
    const cut = board({ units: [unit("U05", { n: 2, v: 2 })], kids: [kid("Asha", { done: true, at: { u: "U05", k: "T", s: 3 } })] });
    expect(foldersOf(cut).left).toBe(1);
    expect(stepWords(cut, cut.kids[0])).toBe("version 2 has no skill 3: tap his next sheet");
    // Nobody has come yet: everyone is under "the others".
    expect(foldersOf(board({ day: null, kids: [kid("New", { day: null })] })).now).toEqual([]);
  });

  test("his pad opens on the unit he is in; finished or new: the first he hasn't had", () => {
    const d = board({ units: [unit("U05"), unit("U06"), unit("U01", { u: "g8", grade: 8 }), unit("U01", { u: "ol", grade: 12 })] });
    const his = (k: Partial<PrintKid>) => unitFor(unitsOfKid(d, kid("K", k)), kid("K", k))?.u ?? null;
    expect(his({})).toBe("U05");
    expect(his({ at: { u: "U06", k: "P", s: 2 }, had: ["U05", "U06"] })).toBe("U06");
    expect(his({ at: { u: "U05", k: "N", s: 0 }, had: ["U05"] })).toBe("U06");
    expect(his({ at: { u: "U06", k: "N", s: 0 }, had: ["U05", "U06"] })).toBe("U06"); // nothing after it yet: still his
    expect(his({ grade: 8 })).toBe("g8");
    expect(his({ grade: 9 })).toBeNull();
    expect(unitsOfKid(d, kid("K", { grade: 11 })).map((u) => u.u)).toEqual(["ol"]);
  });

  test("his next sheet in a few words, as the sheet's own name", () => {
    const d = board();
    expect([null, { u: "U05", k: "T" as const, s: 2 }, { u: "U05", k: "C" as const, s: 0 }, { u: "U05", k: "N" as const, s: 0 }].map(stepShort)).toEqual(["", "2 T", "C", "unit ✓"]);
    expect(stepWords(d, kid("K"))).toBe("new: he starts with the skill check");
    expect(stepWords(d, kid("K", { grade: 9 }))).toBe("no sheets for his grade yet");
    expect(stepWords(d, kid("K", { at: { u: "U05", k: "T", s: 2 } }))).toBe("next: 7·05·2 T1");
    expect(stepWords(d, kid("K", { at: { u: "U05", k: "N", s: 0 } }))).toBe("7·05 is finished: the next unit");
    expect(stepWords(d, kid("K", { at: { u: "gone", k: "T", s: 1 } }))).toMatch(/not in the app any more/);
  });
});

describe("the list on the screen", () => {
  const kids = [kid("Asha", { at: { u: "U05", k: "T", s: 1 }, pace: 1 }), kid("Kumar", { at: { u: "U05", k: "P", s: 1 }, pace: 1 }), kid("Old", { at: { u: "U05", k: "T", s: 1 }, counted: false })];
  const items = [{ u: "U05" as never, k: "T" as const, s: 2, v: 1, n: 1 }];
  const job = { id: "j" as never, items, copies: 1, papers: 2, pages: 4, rs: 14, at: 0, by: null, sentAt: 1, printedAt: null, file: true, mine: true };

  test("a student not counted asks for nothing; the racks' live version and the shop are taken off; an old version is not", () => {
    const d = board({ kids, rack: [rack("U05", "P", 1, 1), rack("U05", "T", 1, 9, { v: 0 })], shop: [job] });
    expect(listOf(d).map((l) => [`${l.k}${l.s}`, l.who.join("+"), l.have, l.coming, l.n])).toEqual([
      ["T1", "Asha", 0, 0, 1],
      ["T2", "Asha+Kumar", 0, 1, 1],
      ["P1", "Asha+Kumar", 1, 0, 1],
      ["P2", "Kumar", 0, 0, 1],
    ]);
  });

  test("a print still at the shop: students have copies of it (Printed forgotten), a class has been since, or as it should be", () => {
    const dayOf = (at: number) => `2027-01-${String(at).padStart(2, "0")}`;
    const p = (sentAt: number, t?: number) => ({ items: [{ ...items[0], n: 4 }, { ...items[0], s: 3, n: 4, t }], sentAt });
    expect(forgotten({ day: "2027-01-15" }, p(15), dayOf)).toBeNull(); // sent after today's class
    expect(forgotten({ day: "2027-01-15" }, p(14), dayOf)).toBe("ask");
    expect(forgotten({ day: "2027-01-15" }, p(14, 3), dayOf)).toBe("used");
    expect(forgotten({ day: null }, p(14), dayOf)).toBeNull();
    expect([gotOf(p(14, 3)), gotOf(p(14))]).toEqual([3, 0]);
    // What students have is no longer on its way: only the rest is taken off the list.
    const d = board({ kids, shop: [{ ...job, items: [{ ...items[0], n: 3, t: 2 }] }] });
    expect(listOf(d).find((l) => l.k === "T" && l.s === 2)).toMatchObject({ coming: 1, n: 1 });
  });

  test("− and + change only what goes to the shop, never below none", () => {
    const lines = listOf(board({ kids }));
    const more = { [lines[0].key]: -5, [lines[1].key]: 2 };
    expect(lines.map((l) => copiesOf(l, more))).toEqual([0, 4, 2, 1]);
    const send = toSend(lines, more);
    expect(send).toEqual([{ u: "U05", k: "T", s: 2, n: 4 }, { u: "U05", k: "P", s: 1, n: 2 }, { u: "U05", k: "P", s: 2, n: 1 }]);
    expect(sumOf(send, 7)).toEqual({ copies: 7, papers: 11, pages: 22, rs: 77 });
    expect(amountWords({ copies: 1, papers: 1 })).toBe("1 copy, 1 paper");
    expect(amountWords({ copies: 7, papers: 11 })).toBe("7 copies, 11 papers");
  });

  test("where the sheets end: which unit must be made, how many students get there, and when", () => {
    const at = (u: string, k: "T" | "N", s: number) => ({ at: { u, k, s }, had: [u] });
    const d = board({ kids: [kid("Hana", { ...at("U05", "N", 0), pace: 4 }), kid("Kumar", { ...at("U05", "T", 3), pace: 4 }), kid("Ravi", { ...at("U05", "T", 1), pace: 2 })] });
    const [e] = endsOf(d);
    const all = ["U04", "U05", "U06", "U07"].map((c) => ({ _id: c, grade: 7, term: 1, order: Number(c.slice(1)), code: c, ta: `அலகு ${c}` }));
    const next = unitToMake(e, all, d.units);
    expect(next?._id).toBe("U06");
    expect(endWords(e, { no: "6", ta: next!.ta })).toEqual({ head: "Grade 7: Unit 6 (அலகு U06) has no sheets yet.", who: "3 students get there: Hana now, Kumar in the next class, Ravi in 3 classes." });
    expect(endWords(e, null).head).toBe("Grade 7: no unit with sheets after 7·05.");
    // A grade with no sheets at all: its first unit.
    const [g8] = endsOf(board({ kids: [kid("Mala", { grade: 8 })] }));
    expect(endWords(g8, null)).toEqual({ head: "Grade 8: no unit has its sheets yet.", who: "1 student gets there: Mala now." });
    const who = (...xs: [string, number][]) => whoWords(xs.map(([name, classes]) => ({ name, classes })));
    expect(who(["A", 0], ["B", 1], ["C", 1], ["D", 3], ["E", 3], ["F", 3])).toBe("A now, B and C in the next class, 3 in 3 classes");
    expect(who(["A", 2], ["B", 2], ["C", 2])).toBe("all in 2 classes");
    expect(fewNames(["A", "B", "C", "D"])).toBe("A, B, C, D");
    expect(fewNames(["A", "B", "C", "D", "E"])).toBe("A, B, C and 2 more");
    expect([classWords("Today"), classWords("Fri 15 Jan")]).toEqual(["today's class", "the class of Fri 15 Jan"]);
  });
});

describe("the racks", () => {
  test("the desk's slots, then Hall 2's: C, P1 …, U; copies of the version in use only", () => {
    const d = board({ rack: [rack("U05", "T", 2, 4, { cAt: 5, cBy: "Kavi" }), rack("U05", "T", 1, 7, { v: 0 })] });
    expect(slotsOf(d, d.units[0], "desk").map((s) => [`${s.k}${s.s}`, s.have, s.cBy])).toEqual([["T1", 0, null], ["T2", 4, "Kavi"], ["T3", 0, null]]);
    expect(slotsOf(d, d.units[0], "hall2").map((s) => `${s.k}${s.s || ""}`)).toEqual(["C", "P1", "P2", "P3", "U"]);
    expect(oldCopies(d)).toEqual([{ u: "U05", n: 7, v: [0], now: 1 }]);
    // Sheets taken off the app: whatever is left of them is old.
    expect(oldCopies(board({ units: [], rack: [rack("U05", "T", 1, 2), rack("U05", "P", 1, 0)] }))).toEqual([{ u: "U05", n: 2, v: [1], now: null }]);
  });

  test("the units in use first: a student on them, or copies in the racks", () => {
    const d = board({ units: [unit("U04"), unit("U05"), unit("U06"), unit("U07")], kids: [kid("K", { at: { u: "U05", k: "T", s: 1 }, had: ["U04", "U05"], pace: 1 })], rack: [rack("U04", "P", 3, 2)] });
    const r = racksInUse(d);
    expect(r.now.map((u) => u.code)).toEqual(["U04", "U05"]);
    expect(r.others.map((u) => u.code)).toEqual(["U06", "U07"]);
  });

  test("the count: on Monday until it is done, or when a week has gone by; nothing in the racks: nothing to count", () => {
    const dayOf = (at: number) => `2027-01-${String(at).padStart(2, "0")}`;
    const on = (today: string, cAt: number | null) => countState({ today, rack: [rack("U05", "T", 1, 3, { cAt, cBy: "Kavi" })] }, dayOf);
    expect(on("2027-01-18", 11)).toEqual({ last: { day: "2027-01-11", by: "Kavi" }, due: true }); // Monday
    expect(on("2027-01-18", 18).due).toBe(false);
    expect(on("2027-01-15", 11).due).toBe(false); // Friday, counted this week
    expect(on("2027-01-20", 11).due).toBe(true); // nine days ago
    expect(on("2027-01-15", null)).toEqual({ last: null, due: false }); // the first copies came this week: Monday will ask
    expect(countState({ today: "2027-01-18", rack: [] }, dayOf).due).toBe(false);
  });
});
