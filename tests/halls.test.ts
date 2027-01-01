// The Halls page (1 Jan 2027, part 2 of the class of two halls), on the road he drew that evening: no skill check, no unit test,
// the practice sheet is the question book's level, a last sheet Mixed. Its rules (convex/lib/halls.ts), walked by thousands of
// made-up students as the plan behind them was (teach-stages lib/hall/seats.py), and its server (convex/halls.ts): the walks
// of his SOP, two phones on one student, taps sent late or twice, Undo, going home, the racks and the print list.
// Made-up units and names only (the repo is public).
import { describe, expect, test } from "vitest";
import {
  afterSkill,
  backAgain,
  beforeMarks,
  giveOf,
  hasWork,
  leaveSeat,
  mayTap,
  newSeat,
  nextForRoom1,
  nextSheet,
  pickAsk,
  PLACES,
  PLACES_ON,
  placeWords,
  RED_PCT,
  seatNow,
  step,
  TAPS,
  timesOf,
  waitsAt,
  type Place,
  type RunEv,
  type Seat,
  type Tap,
} from "../convex/lib/halls";
import type { SheetUnit } from "../convex/lib/sheets";

const U: SheetUnit[] = [
  { u: "u5", grade: 7, code: "U05", n: 10, mix: true, v: 1, order: 1005 },
  { u: "u6", grade: 7, code: "U06", n: 3, mix: false, v: 2, order: 1006 },
  { u: "u8", grade: 8, code: "U01", n: 2, mix: true, v: 1, order: 1001 },
];
const fresh = (at = 0): Seat => newSeat(at, { u: "u5", k: "T", s: 1 });
/** One tap that must work. */
const go = (s: Seat, tap: Tap, at = s.since + 60_000, units = U): Seat => {
  const r = step(s, tap, units, 7, at);
  if ("no" in r) throw new Error(`${tap.o} at ${s.p}: ${r.no}`);
  return r.seat;
};
const walk = (s: Seat, ...taps: Tap[]): Seat => taps.reduce((a, t) => go(a, t), s);
const T = (o: Tap["o"], more: Partial<Tap> = {}): Tap => ({ o, ...more });
/** On skill `s`'s theory sheet. */
const at = (s: number, more: Partial<Seat> = {}): Seat => ({ ...fresh(), s, p: "learn", to: undefined, dry: undefined, ...more });
/** His sheet corrected: these questions wrong (their numbers in the book), this percent of its marks. */
const marks = (x: number[] = [], pct = x.length ? 80 : 100): Tap => T("marks", { x, pct });

describe("the seats: who has work, who waits for whom", () => {
  test("every place without work is somebody's post; First has work while his guided questions are open", () => {
    const dry = PLACES.filter((p) => !hasWork({ p, g: true }));
    expect(dry).toEqual(["desk", "first", "rescue", "door", "hand", "repair", "red"]);
    expect(dry.map((p) => waitsAt({ p, g: true }))).toEqual(["desk", "room1", "hall1", "hall2", "room2", "hall2", "hall2"]);
    expect(hasWork({ p: "first", g: false })).toBe(true);
    expect(waitsAt({ p: "first", g: false })).toBeNull();
    for (const p of PLACES) expect(placeWords({ p, k: "S", back: false })).not.toBe("");
  });

  test("minutes without work go on from one such place to the next, and end with work", () => {
    const s = { ...at(1), p: "exam" as Place, g: true, since: 0 };
    const hand = go(s, T("in"), 10);
    expect([hand.since, hand.dry]).toEqual([10, 10]);
    const repair = go(hand, marks([3]), 100);
    expect([repair.p, repair.since, repair.dry]).toEqual(["repair", 100, 10]);
    const back = go(repair, T("explained"), 200);
    expect([back.p, back.since, back.dry]).toEqual(["back", 200, undefined]);
    expect(go(back, T("sign2"), 300).dry).toBe(300);
  });
});

describe("the walks of his SOP", () => {
  test("a new student: his first unit's first theory sheet, then a skill with 100%: no signature is waited for", () => {
    expect([fresh().s, fresh().p, fresh().to]).toEqual([0, "desk", { u: "u5", k: "T", s: 1 }]);
    let s = go(fresh(), T("give"));
    expect([s.k, s.s, s.p, placeWords(s)]).toEqual(["S", 1, "learn", "learning his theory sheet"]);
    s = walk(s, T("theory"), T("guided"), T("send"), T("sign"));
    expect([s.p, s.g]).toEqual(["door", true]);
    s = go(s, T("out"));
    expect([s.p, placeWords(s)]).toEqual(["exam", "writing his practice sheet"]);
    s = walk(s, T("in"), marks());
    expect([s.p, s.to, s.tries, s.asked, s.g, s.x, s.pct]).toEqual(["desk", { u: "u5", k: "T", s: 2 }, 0, [], false, [], undefined]);
  });

  test("some wrong: explained, done again on the same paper, the practice sheet signed", () => {
    const s = walk(at(4), T("theory"), T("send"), T("sign"), T("guided"), T("out"), T("in"), marks([23, 27], 78));
    expect([s.p, s.x, s.pct]).toEqual(["repair", [23, 27], 78]);
    const b = go(s, T("explained"));
    expect([b.p, b.x, placeWords(b), hasWork(b)]).toEqual(["back", [23, 27], "doing his wrong questions again", true]);
    const d = go(b, T("sign2"));
    expect([d.p, d.to, d.x, d.pct]).toEqual(["desk", { u: "u5", k: "T", s: 5 }, [], undefined]);
    // Explained and signed in one go, with nobody tapping the first.
    expect(go(s, T("sign2")).p).toBe("desk");
  });

  test(`${RED_PCT}% or less is a red sheet: signature 1 gone, Hall 1 and Room 1 again, then his wrong questions alone are his exam`, () => {
    const hand = walk(at(4), T("theory"), T("guided"), T("send"), T("sign", { ask: 0 }), T("out"), T("in"));
    const r = step(hand, marks([21, 24, 26], 60), U, 7, hand.since + 1);
    expect("no" in r ? r.no : r.red).toBe(true);
    // One percent more is a repair.
    expect(go(hand, marks([21, 24, 26], 61)).p).toBe("repair");
    let s = go(hand, marks([21, 24, 26], 60));
    expect([s.p, s.x, s.pct]).toEqual(["red", [21, 24, 26], 60]);
    s = go(s, T("theoryback", { ty: [2, 3] }));
    expect([s.p, s.back, s.tries, s.ty, s.asked, s.x]).toEqual(["fix", true, 0, [2, 3], [0], [21, 24, 26]]);
    s = walk(s, T("raise"), T("send"), T("sign"));
    expect([s.p, mayTap(s, "more")]).toEqual(["door", false]);
    // His own practice sheet comes back to him: no new copy leaves the rack.
    const out = step(s, T("out"), U, 7, s.since + 1);
    expect("no" in out ? out.no : out.got).toBeUndefined();
    s = go(s, T("out"));
    expect(placeWords(s)).toBe("writing his wrong questions again, alone");
    s = go(s, T("in"));
    // Nothing wrong any more: done. Something still wrong: repaired, never red again, whatever it is worth.
    expect(walk(s, T("marks", { x: [] })).to).toEqual({ u: "u5", k: "T", s: 5 });
    const still = go(s, T("marks", { x: [21, 26] }));
    expect([still.p, still.x]).toEqual(["repair", [21, 26]]);
    expect(walk(still, T("explained"), T("sign2")).to).toEqual({ u: "u5", k: "T", s: 5 });
    // A question that was right the first time can't be wrong now.
    expect(step(s, T("marks", { x: [22] }), U, 7, s.since)).toEqual({ no: "that question is not on his paper" });
  });

  test("the last skill, then the Mixed sheet: no theory, Hall 2's door, never red; then the next unit's first theory sheet", () => {
    expect(afterSkill(U[0], 0)).toEqual({ u: "u5", k: "T", s: 1 });
    expect(afterSkill(U[0], 10)).toEqual({ u: "u5", k: "M", s: 0 });
    expect(afterSkill(U[1], 3)).toBeUndefined();
    let s = walk({ ...at(10), p: "exam", g: true }, T("in"), marks());
    expect([s.p, s.to]).toEqual(["desk", { u: "u5", k: "M", s: 0 }]);
    s = go(s, T("give"));
    expect([s.k, s.s, s.p, s.g, mayTap(s, "more"), placeWords(s)]).toEqual(["M", 0, "door", true, false, "at the door of Hall 2"]);
    s = go(s, T("out"));
    expect([s.p, placeWords(s)]).toEqual(["exam", "writing the Mixed sheet"]);
    s = go(s, T("in"));
    // Everything wrong: explained one by one, never red.
    const bad = go(s, marks([91, 92, 93], 5));
    expect([bad.p, bad.x]).toEqual(["repair", [91, 92, 93]]);
    for (const end of [go(s, marks()), walk(bad, T("explained"), T("sign2"))]) {
      expect([end.p, end.to]).toEqual(["desk", undefined]);
      expect(go(end, T("give"))).toMatchObject({ u: "u6", k: "S", s: 1, p: "learn", had: ["u5", "u6"] });
    }
  });

  test("a unit without a Mixed sheet ends with its last skill; no unit left: the tap says why; a new unit comes, he gets it", () => {
    const s = walk({ ...at(3), u: "u6", had: ["u5", "u6"], p: "exam", g: true }, T("in"), marks());
    expect(s.to).toBeUndefined();
    expect(giveOf(s, U, 7)).toBeUndefined();
    expect(nextSheet(s, U, 7)).toEqual({ u: "u6", k: "N", s: 0 });
    expect(step(s, T("give"), U, 7, s.since)).toEqual({ no: "no unit of his is left in the app" });
    const more = [...U, { u: "u7", grade: 7, code: "U07", n: 4, mix: true, v: 1, order: 1007 }];
    expect(giveOf(s, more, 7)).toEqual({ u: "u7", k: "T", s: 1 });
    // Other work in the meantime: no longer red.
    const other = go(s, T("other"));
    expect([hasWork(other), go(other, T("give"), other.since + 1, more).u]).toEqual([true, "u7"]);
  });

  test("stopped in the middle: he keeps his place; only Room 1's chair is given up; next class his minutes start again", () => {
    const inRoom = walk(at(4), T("theory"), T("send"));
    expect(inRoom.p).toBe("room1");
    const home = leaveSeat(inRoom, 5_000_000);
    expect([home.p, home.lane, home.ask]).toEqual(["next", undefined, undefined]);
    const fix = walk(at(4), T("theory"), T("send"), T("type", { t: 2 }), T("raise"), T("send"));
    // He came from First with his guided questions still open: First again.
    expect([fix.g, leaveSeat(fix, 1).p]).toEqual([false, "first"]);
    for (const p of PLACES.filter((x) => x !== "room1" && x !== "other")) {
      const s = { ...at(4), p, g: true, since: 100, dry: 50 };
      const again = backAgain(leaveSeat(s, 200), 9_000);
      expect([again.p, again.since, again.dry, again.s]).toEqual([p, 9_000, hasWork({ p, g: true }) ? undefined : 9_000, 4]);
    }
    // Other work was for that day.
    expect(backAgain({ ...at(4), p: "other" }, 9_000).p).toBe("desk");
  });
});

describe("Room 1", () => {
  test("First goes before Next, the oldest first; who was not there is not called again by itself", () => {
    const l = [
      { id: "a", p: "next" as Place, q: 1 },
      { id: "b", p: "first" as Place, q: 9 },
      { id: "c", p: "first" as Place, q: 5 },
      { id: "d", p: "learn" as Place, q: 0 },
    ];
    expect(nextForRoom1(l)?.id).toBe("c");
    expect(nextForRoom1(l.map((x) => (x.id === "c" ? { ...x, away: true } : x)))?.id).toBe("b");
    expect(nextForRoom1(l.filter((x) => x.p !== "first"))?.id).toBe("a");
    expect(nextForRoom1(l.slice(3))).toBeNull();
    // Not there: back on the list he came from; raised again he is called again.
    const s = walk(at(1), T("theory"), T("send"), T("notin"));
    expect([s.p, s.away, s.lane]).toEqual(["next", true, undefined]);
    expect(go(s, T("send")).away).toBeUndefined();
  });

  test("the second time to the rescue table, the third time on the red list; after a repair always First", () => {
    let s = walk(at(1), T("theory"), T("send"), T("type", { t: 1 }));
    expect([s.p, s.tries, s.ty]).toEqual(["fix", 1, [1]]);
    s = walk(s, T("raise"), T("send"), T("type", { t: 2 }));
    expect([s.p, s.tries]).toEqual(["rescue", 2]);
    s = walk(s, T("sat"), T("raise"), T("send"));
    const r = step(s, T("type", { t: 2 }), U, 7, s.since + 1);
    expect("no" in r ? r.no : [r.seat.p, r.red]).toEqual(["fix", true]);
    // Raised from the rescue table: somebody sat with him, whoever forgot to say so.
    expect(go({ ...at(1), p: "rescue" }, T("raise")).p).toBe("first");
  });

  test("signed with open guided questions he finishes them first; the desk may say they are done while he sits in Room 1", () => {
    const s = walk(at(1), T("theory"), T("send"));
    expect(go(s, T("sign")).p).toBe("guided");
    const g = go(s, T("guided"));
    expect([g.p, g.g, g.since]).toEqual(["room1", true, s.since]);
    expect(go(g, T("sign")).p).toBe("door");
    expect(mayTap(g, "guided")).toBe(false);
    // The theory sheet is not finished: back to it, and it is no failure.
    const b = go(s, T("boxes"));
    expect([b.p, b.tries]).toEqual(["learn", 0]);
  });

  test("question A, B or C: never the other chair's, a new one before an old one, the circled Type first", () => {
    const him = (asked: number[] = [], ty: number[] = []) => ({ asked, ty });
    expect(pickAsk([1, 2, 3], him(), null)).toBe(0);
    expect(pickAsk([1, 2, 3], him(), 0)).toBe(1);
    expect(pickAsk([1, 2, 3], him([0]), null)).toBe(1);
    expect(pickAsk([1, 2, 3], him([0], [3]), null)).toBe(2);
    expect(pickAsk([1, 2, 3], him([0, 1], [1]), 2)).toBe(0);
    expect(pickAsk([1, 1, 1], him([0, 1, 2]), 0)).toBe(1);
  });
});

describe("his whole sheet is corrected on the Correction page (the joint)", () => {
  const S4 = { u: "u5", k: "S" as const, s: 4 };
  const save = (s: Seat, x: number[] = [], pct = x.length ? 90 : 100) => step(s, T("marks", { x, pct, paper: true }), U, 7, 500);
  test("anywhere on that skill before its correction he counts as come in: the paper is right", () => {
    for (const p of ["learn", "next", "first", "room1", "guided", "fix", "rescue", "door", "exam"] as const) {
      const s = at(4, { p, g: p === "door" || p === "exam", ty: p === "fix" ? [2] : [], lane: p === "room1" ? "next" : undefined });
      expect(beforeMarks(s, S4), p).toBe(true);
      const r = save(s, [24]);
      if ("no" in r) throw new Error(`${p}: ${r.no}`);
      // He came in and was corrected in one: the same road as two taps.
      expect(r.came, p).toMatchObject({ p: "hand", s: 4, g: true, ty: [], lane: undefined, since: 500 });
      expect(r.seat, p).toMatchObject({ p: "repair", x: [24], pct: 90, s: 4, since: 500, dry: 500 });
      // The copy nobody had tapped out leaves Hall 2's rack with it.
      expect(r.got).toEqual(p === "exam" ? undefined : { u: "u5", k: "P", s: 4 });
      const all = save(s);
      expect("no" in all ? all.no : [all.seat.p, all.seat.to, all.done]).toEqual(["desk", { u: "u5", k: "T", s: 5 }, true]);
    }
    // He sits in Room 2 already: only the marks.
    const hand = save(at(4, { p: "hand", g: true }), [21, 22], 40);
    expect("no" in hand ? hand.no : [hand.came, hand.got, hand.seat.p, hand.red]).toEqual([undefined, undefined, "red", true]);
    // At the desk, about to get that skill's theory sheet: nobody tapped him since. Both sheets left the racks.
    const desk = { ...at(3), p: "desk" as Place, to: { u: "u5", k: "T" as const, s: 4 } };
    expect(beforeMarks(desk, S4)).toBe(true);
    const r = save(desk, [24]);
    expect("no" in r ? r.no : [r.seat.p, r.seat.s, r.seat.to, r.jump, r.got]).toEqual(["repair", 4, undefined, true, undefined]);
    const mixed = { ...at(10), p: "desk" as Place, to: { u: "u5", k: "M" as const, s: 0 } };
    expect(beforeMarks(mixed, { u: "u5", k: "M", s: 0 })).toBe(true);
    const m = save(mixed, [91], 10);
    expect("no" in m ? m.no : m.seat).toMatchObject({ k: "M", s: 0, p: "repair" });
  });
  test("not on that sheet, or past its correction: it moves nobody", () => {
    expect(beforeMarks(at(5), S4)).toBe(false);
    expect(beforeMarks({ ...at(4), u: "u6" }, S4)).toBe(false);
    expect(beforeMarks({ ...at(4), p: "desk", to: { u: "u5", k: "T", s: 5 } }, S4)).toBe(false);
    for (const p of ["repair", "back", "red"] as const) expect(beforeMarks(at(4, { p }), S4)).toBe(false);
    // After a red sheet the second time is tapped in Room 2.
    expect(beforeMarks(at(4, { p: "exam", back: true }), S4)).toBe(false);
    expect(beforeMarks({ ...at(0), k: "M", p: "exam" }, S4)).toBe(false);
    for (const p of ["repair", "back", "red"] as const) expect(save(at(4, { p }))).toMatchObject({ no: expect.stringContaining("by now") });
    // A tap at a post never brings him in from Hall 1.
    expect(mayTap(at(4), "in")).toBe(false);
    expect(step(at(4), T("in"), U, 7, 1)).toEqual({ no: "he is learning his theory sheet by now" });
    expect(step(at(4), marks(), U, 7, 1)).toEqual({ no: "he is learning his theory sheet by now" });
  });
  test("marks without a percent are not a correction", () => {
    expect(step(at(4, { p: "hand", g: true }), T("marks", { x: [24] }), U, 7, 1)).toMatchObject({ no: expect.stringContaining("Correction page") });
    expect(step(at(4, { p: "hand", g: true }), marks([0], 50), U, 7, 1)).toEqual({ no: "that question is not on his paper" });
  });
});

describe("the unit changes under him", () => {
  test("the book cut again with fewer skills, or without Mixed: past its last sheet comes the next one, or the next unit", () => {
    const short = (mix: boolean) => U.map((x) => (x.u === "u5" ? { ...x, n: 4, mix, v: 2 } : x));
    const s = { ...at(5), p: "desk" as Place, to: { u: "u5", k: "T" as const, s: 6 } };
    expect(giveOf(s, short(true), 7)).toEqual({ u: "u5", k: "M", s: 0 });
    expect(giveOf(s, short(false), 7)).toEqual({ u: "u6", k: "T", s: 1 });
    expect(giveOf({ had: ["u5"], to: { u: "u5", k: "M", s: 0 } }, U.map((x) => ({ ...x, mix: false })), 7)).toEqual({ u: "u6", k: "T", s: 1 });
    // He is on skill 6, which is gone: done with it, he goes on past the last one.
    expect(go({ ...at(6), p: "back", g: true }, T("sign2"), 1, short(true)).to).toEqual({ u: "u5", k: "M", s: 0 });
  });
  test("a unit that is not one list just now: whoever is in it goes on, nobody new gets it", () => {
    const off = U.map((x) => (x.u === "u5" ? { ...x, miss: "Skill 2 changed on Teach: its theory sheet is the old one" } : x));
    expect(giveOf({ had: ["u5"], to: { u: "u5", k: "T", s: 4 } }, off, 7)).toEqual({ u: "u5", k: "T", s: 4 });
    expect(go({ ...at(3), p: "hand", g: true }, marks(), 1, off).to).toEqual({ u: "u5", k: "T", s: 4 });
    expect(giveOf({ to: undefined, had: [] }, off, 7)).toEqual({ u: "u6", k: "T", s: 1 });
  });
  test("a seat from before (waiting for the skill check, which is gone) waits for his first theory sheet", () => {
    const old = { ...fresh(7), k: "C" as const, s: 0, to: { u: "u5", k: "C" as const, s: 0 } };
    expect(seatNow(old)).toEqual(fresh(7));
    const none = { ...newSeat(7), k: "C" as const };
    expect(seatNow(none)).toEqual(newSeat(7));
    expect(giveOf(seatNow(none), U, 7)).toEqual({ u: "u5", k: "T", s: 1 });
    // A seat of the new road is read as it is.
    const s = walk(at(10, { p: "exam", g: true }), T("in"), marks());
    expect(seatNow(s)).toEqual(s);
    expect(seatNow({ ...old, k: "U", to: undefined })).toMatchObject({ k: "M", s: 0, p: "desk" });
  });
});

describe("the copies and the print list", () => {
  test("which sheet leaves a rack with which tap, and which he gets next", () => {
    const got = (s: Seat, o: Tap["o"]) => {
      const r = step(s, T(o), U, 7, s.since);
      return "no" in r ? r.no : r.got;
    };
    expect(got(fresh(), "give")).toEqual({ u: "u5", k: "T", s: 1 });
    const t4 = { ...at(3), p: "desk" as Place, to: { u: "u5", k: "T" as const, s: 4 } };
    expect(got(t4, "give")).toEqual({ u: "u5", k: "T", s: 4 });
    expect(got({ ...at(4), p: "door", g: true }, "out")).toEqual({ u: "u5", k: "P", s: 4 });
    // Nobody tapped it out: the corrector has it in her hand.
    expect(got({ ...at(4), p: "door", g: true }, "in")).toEqual({ u: "u5", k: "P", s: 4 });
    expect(got({ ...at(4), p: "exam", g: true }, "in")).toBeUndefined();
    // The Mixed sheet: the desk gives nothing, Hall 2 does.
    const mixed = { ...at(10), p: "desk" as Place, to: { u: "u5", k: "M" as const, s: 0 } };
    expect(got(mixed, "give")).toBeUndefined();
    const door = go(mixed, T("give"));
    expect([nextSheet(mixed, U, 7), nextSheet(door, U, 7), got(door, "out"), nextSheet(go(door, T("out")), U, 7)]).toEqual([{ u: "u5", k: "M", s: 0 }, { u: "u5", k: "M", s: 0 }, { u: "u5", k: "M", s: 0 }, { u: "u5", k: "N", s: 0 }]);
    expect(nextSheet(fresh(), U, 7)).toEqual({ u: "u5", k: "T", s: 1 });
    for (const p of ["learn", "next", "first", "room1", "guided", "fix", "rescue", "door"] as const) expect(nextSheet(at(4, { p }), U, 7)).toEqual({ u: "u5", k: "P", s: 4 });
    for (const p of ["exam", "hand", "repair", "back", "red"] as const) expect(nextSheet(at(4, { p }), U, 7)).toEqual({ u: "u5", k: "T", s: 5 });
    expect(nextSheet(at(4, { p: "fix", back: true }), U, 7)).toEqual({ u: "u5", k: "T", s: 5 });
    expect(nextSheet(at(10, { p: "exam" }), U, 7)).toEqual({ u: "u5", k: "M", s: 0 });
  });
});

describe("Put him right: the paper is always right", () => {
  const put = (s: Seat, p: NonNullable<Tap["put"]>) => step(s, { o: "put", put: p }, U, 7, 77);
  test("any skill, any place its sheet has; from there every road goes on", () => {
    for (const k of ["S", "M"] as const)
      for (const p of PLACES_ON[k]) {
        const r = put(at(1), { u: "u5", k, s: k === "S" ? 6 : 0, p, ...(p === "desk" && k === "S" ? { to: { u: "u5", k: "T", s: 7 } } : {}) });
        if ("no" in r) throw new Error(`${k} ${p}: ${r.no}`);
        expect([r.seat.p, r.seat.k, r.seat.s, r.seat.since, r.jump]).toEqual([p, k, k === "S" ? 6 : 0, 77, true]);
        expect(TAPS.some((o) => o !== "put" && mayTap(r.seat, o))).toBe(true);
      }
    const red = put(at(1), { u: "u5", k: "S", s: 6, p: "door", back: true });
    expect("no" in red ? red.no : [red.seat.back, nextSheet(red.seat, U, 7)]).toEqual([true, { u: "u5", k: "T", s: 7 }]);
    // Another unit of his, and he keeps what he had.
    const u6 = put(at(1), { u: "u6", k: "S", s: 2, p: "learn" });
    expect("no" in u6 ? u6.no : [u6.seat.u, u6.seat.had]).toEqual(["u6", ["u5", "u6"]]);
    // His unit's first sheet still waits for him; the last one is done (there: no Mixed sheet), and the next unit follows.
    const first = put(at(5), { u: "u5", k: "S", s: 0, p: "desk", to: { u: "u5", k: "T", s: 1 } });
    expect("no" in first ? first.no : go(first.seat, T("give"))).toMatchObject({ s: 1, p: "learn" });
    const last = put(at(5), { u: "u6", k: "S", s: 3, p: "desk" });
    expect("no" in last ? last.no : [last.seat.to, nextSheet(last.seat, U, 7)]).toEqual([undefined, { u: "u6", k: "N", s: 0 }]);
  });
  test("what the paper can't say is refused in words", () => {
    expect(put(at(1), { u: "u5", k: "S", s: 11, p: "learn" })).toEqual({ no: "that skill is not in the unit" });
    expect(put(at(1), { u: "u5", k: "S", s: 0, p: "learn" })).toEqual({ no: "that skill is not in the unit" });
    expect(put(at(1), { u: "nope", k: "S", s: 1, p: "learn" })).toEqual({ no: "that unit is not in the halls" });
    expect(put(at(1), { u: "u5", k: "M", s: 0, p: "learn" })).toEqual({ no: "he can't be there with that sheet" });
    expect(put(at(1), { u: "u5", k: "M", s: 0, p: "red" })).toEqual({ no: "he can't be there with that sheet" });
    expect(put(at(1), { u: "u6", k: "M", s: 0, p: "exam" })).toEqual({ no: "that unit has no Mixed sheet" });
    expect(put(at(1), { u: "u5", k: "S", s: 1, p: "desk" })).toEqual({ no: "which sheet does he get next?" });
    expect(put(at(1), { u: "u5", k: "S", s: 1, p: "desk", to: { u: "u5", k: "P", s: 2 } })).toEqual({ no: "which sheet does he get next?" });
  });
});

describe("the plan's own walk, on the real rules (teach-stages lib/hall/seats.py)", () => {
  test("4,000 made-up students: everybody finishes, no place without a next tap, about nine taps a skill", () => {
    // Small and even random numbers, the same in every run.
    let seed = 20270101;
    const R = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    /** The wrong ones of these questions, each right with chance `p`, and the percent of the marks he got. */
    const paper = (qs: number[], p: number) => {
      const x = qs.filter(() => R() > p);
      return { x, pct: Math.round((100 * (qs.length - x.length)) / qs.length) };
    };
    const nine = (s: number) => Array.from({ length: 9 }, (_, i) => (s - 1) * 9 + i + 1);
    const seen = new Set<string>();
    let taps = 0;
    let skills = 0;
    let most = 0;
    const units = [U[0]];
    for (let i = 0; i < 4000; i++) {
      let s = fresh();
      let n = 0;
      // One in ten finds the questions hard.
      const good = R() < 0.1 ? 0.6 : 0.96;
      while (!(s.p === "desk" && !giveOf(s, units, 7))) {
        const o: Tap =
          s.p === "desk" ? T("give")
          : s.p === "learn" ? T(R() < 0.1 ? "guided" : "theory")
          : s.p === "next" ? T(R() < 0.5 ? "guided" : "send")
          : s.p === "first" ? T("send")
          : s.p === "room1" ? (R() < (s.tries ? 0.1 : 0.2) ? T("type", { t: 1 }) : T("sign"))
          : s.p === "guided" ? T("guided")
          : s.p === "fix" ? T("raise")
          : s.p === "rescue" ? T("sat")
          : s.p === "door" ? T(mayTap(s, "more") && R() < 0.05 ? "more" : "out")
          : s.p === "exam" ? T("in")
          : s.p === "hand" ? T("marks", s.back ? { x: s.x.filter(() => R() > 0.8) } : paper(s.k === "M" ? nine(11) : nine(s.s), good))
          : s.p === "repair" ? T("explained")
          : s.p === "back" ? T("sign2")
          : T("theoryback", { ty: [1] });
        const r = step(s, o, units, 7, s.since + 1);
        if ("no" in r) throw new Error(`stuck at ${s.p} with ${o.o}: ${r.no}`);
        seen.add(`${s.k}:${s.p}>${r.seat.p}`);
        // Never both: work and minutes without it.
        expect(r.seat.dry === undefined).toBe(hasWork(r.seat));
        s = r.seat;
        if (++n > 900) throw new Error(`no end at ${s.p}`);
      }
      taps += n;
      skills += 10;
      most = Math.max(most, n);
    }
    // Every place was met, but the one that is no road (other work).
    expect(PLACES.filter((p) => ![...seen].some((x) => x.split(":")[1].startsWith(`${p}>`)))).toEqual(["other"]);
    for (const x of ["S:room1>rescue", "S:room1>guided", "S:door>guided", "S:hand>red", "S:red>fix", "S:hand>repair", "S:hand>desk", "S:desk>door", "M:hand>repair", "M:hand>desk"]) expect(seen.has(x), x).toBe(true);
    expect([...seen].filter((x) => /^M:.*>(red|guided|fix|learn)$/.test(x) && x !== "M:desk>learn")).toEqual([]);
    expect(taps / skills).toBeGreaterThan(7.5);
    expect(taps / skills).toBeLessThan(10.5);
    expect(most).toBeLessThan(300);
  });
});

describe("the story of a skill", () => {
  test("minutes in each place, with and without work; the days at home are nobody's", () => {
    const min = 60_000;
    const ev: RunEv[] = [
      { o: "give", p: "learn", at: 0 },
      { o: "theory", p: "next", at: 10 * min },
      { o: "home", p: "next", at: 14 * min },
      { o: "here", p: "next", at: 5_000 * min },
      { o: "guided", p: "first", at: 5_002 * min, g: true },
      { o: "send", p: "room1", at: 5_003 * min },
      { o: "type", p: "fix", at: 5_005 * min, t: 2 },
      { o: "raise", p: "first", at: 5_009 * min, g: false },
    ];
    expect(timesOf(ev, 5_010 * min)).toEqual({ learn: 10 * min, next: 6 * min, first: 2 * min, room1: 2 * min, fix: 4 * min, work: 23 * min, dry: min });
    // His paper was corrected after he had gone home: nobody waited for anybody till he came again.
    const late: RunEv[] = [
      { o: "out", p: "exam", at: 0 },
      { o: "home", p: "exam", at: 20 * min },
      { o: "in", p: "hand", at: 60 * min },
      { o: "marks", p: "repair", at: 60 * min },
      { o: "here", p: "repair", at: 5_000 * min },
      { o: "explained", p: "back", at: 5_004 * min },
    ];
    expect(timesOf(late, 5_010 * min)).toEqual({ exam: 20 * min, repair: 4 * min, back: 6 * min, work: 26 * min, dry: 4 * min });
  });
});
