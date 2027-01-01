// The Halls page (1 Jan 2027, part 2 of the class of two halls), on the road he drew that evening: no skill check, no unit test,
// the practice sheet is the question book's level, a last sheet Mixed. Its rules (convex/lib/halls.ts), walked by thousands of
// made-up students as the plan behind them was (teach-stages lib/hall/seats.py), and its server (convex/halls.ts): the walks
// of his SOP, two phones on one student, taps sent late or twice, Undo, going home, the racks and the print list.
// Made-up units and names only (the repo is public).
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import type { MasterData } from "../convex/lib/book";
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
  toSign,
  waitsAt,
  type Place,
  type RunEv,
  type Seat,
  type Tap,
} from "../convex/lib/halls";
import type { SheetUnit } from "../convex/lib/sheets";
import type { TheorySkill } from "../convex/lib/theory";
import schema from "../convex/schema";
import { listOf } from "../src/printData";
import { putHallUnit } from "./hallUnit";
import { addPerson, asOwner, asPhone } from "./helpers";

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
  test("every place without work is somebody's post; on First and after Room 1 he has work while his guided questions are open", () => {
    const dry = PLACES.filter((p) => !hasWork({ p, g: true }));
    expect(dry).toEqual(["desk", "first", "guided", "rescue", "door", "hand", "repair", "red"]);
    expect(dry.map((p) => waitsAt({ p, g: true }))).toEqual(["desk", "room1", "hall1", "hall1", "hall2", "room2", "hall2", "hall2"]);
    for (const p of ["first", "guided"] as const) expect([hasWork({ p, g: false }), waitsAt({ p, g: false })]).toEqual([true, null]);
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
    s = walk(s, T("theory"), T("checked"), T("send"), T("sign"));
    expect([s.p, s.g, s.g2]).toEqual(["door", true, true]);
    s = go(s, T("out"));
    expect([s.p, placeWords(s)]).toEqual(["exam", "writing his practice sheet"]);
    s = walk(s, T("in"), marks());
    expect([s.p, s.to, s.tries, s.asked, s.g, s.g2, s.x, s.pct]).toEqual(["desk", { u: "u5", k: "T", s: 2 }, 0, [], false, undefined, [], undefined]);
  });

  test("signature 2 is the Hall 1 teacher's: before the interview or after it, and nobody stands at Hall 2's door without both", () => {
    const next = walk(at(4), T("theory"));
    // He raised his sheet again: finished, without work, and she has to come to him. He is on First for Room 1 too.
    const raised = go(next, T("guided"));
    expect([raised.p, raised.g, raised.g2, toSign(raised), raised.dry, placeWords(raised)]).toEqual(["first", true, undefined, true, raised.since, "waiting for signature 2 and Room 1"]);
    const signed = go(raised, T("checked"), raised.since + 120_000);
    expect([signed.p, signed.g2, toSign(signed), signed.since, signed.dry, signed.q, placeWords(signed)]).toEqual(["first", true, false, raised.since, raised.since, raised.q, "waiting for Room 1"]);
    expect(walk(signed, T("send"), T("sign")).p).toBe("door");
    // Room 1 was quicker: signed there, he waits for her, without work, and goes to Hall 2 from her.
    const after = walk(raised, T("send"), T("sign"));
    expect([after.p, toSign(after), after.dry, waitsAt(after), placeWords(after)]).toEqual(["guided", true, after.since, "hall1", "waiting for signature 2 in Hall 1"]);
    const door = go(after, T("checked"));
    expect([door.p, door.g2, door.dry]).toEqual(["door", true, after.since]);
    // Interviewed with open guided questions: he has work, until he raises his sheet; then it is hers.
    const open = walk(next, T("send"), T("sign"));
    expect([open.p, open.g, toSign(open), hasWork(open)]).toEqual(["guided", false, false, true]);
    const done = go(open, T("guided"));
    expect([done.p, toSign(done), done.dry, mayTap(done, "guided")]).toEqual(["guided", true, done.since, false]);
    // She signs though nobody had tapped that he was finished, or even that he knew the theory.
    expect([go(open, T("checked")).p, go(next, T("checked")).p, go(at(4), T("checked")).p]).toEqual(["door", "first", "first"]);
    // Nobody twice, never the Mixed sheet, and after a red sheet it stands there already.
    expect([mayTap(signed, "checked"), mayTap({ ...signed, g2: undefined, k: "M" }, "checked"), mayTap({ ...signed, g2: undefined, back: true }, "checked")]).toEqual([false, false, false]);
  });

  test("still mistakes: he goes on where he is, with work; at Hall 2's door without signature 2: back to her", () => {
    const raised = walk(at(4), T("theory"), T("guided"));
    const not = go(raised, T("more"));
    expect([not.p, not.g, not.dry, hasWork(not), not.q]).toEqual(["first", false, undefined, true, raised.q]);
    expect(go(not, T("guided")).dry).toBe(not.since + 60_000);
    const after = walk(raised, T("send"), T("sign"), T("more"));
    expect([after.p, after.g, after.dry]).toEqual(["guided", false, undefined]);
    // Nothing to send back while he is at them, or when she has signed.
    expect([mayTap(not, "more"), mayTap(go(raised, T("checked")), "more")]).toEqual([false, false]);
    const door = walk(raised, T("checked"), T("send"), T("sign"));
    const back = go(door, T("more"));
    expect([back.p, back.g, back.g2, toSign(back), placeWords(back)]).toEqual(["guided", true, undefined, true, "waiting for signature 2 in Hall 1"]);
    expect(go(back, T("checked")).p).toBe("door");
  });

  test("a Type circled, or a box left empty, after signature 2: it stays on his sheet; finished with the theory he is First at once", () => {
    const room = walk(at(4), T("theory"), T("checked"), T("send"));
    const fix = go(room, T("type", { t: 2 }));
    expect([fix.p, fix.g2, mayTap(fix, "checked")]).toEqual(["fix", true, false]);
    expect(walk(fix, T("raise"), T("send"), T("sign")).p).toBe("door");
    // He repairs a Type and his guided questions are finished too: she signs while she stands there.
    const open = walk(at(4), T("theory"), T("send"), T("type", { t: 2 }));
    const both = go(open, T("checked"));
    expect([both.p, both.ty, both.g, both.g2, hasWork(both)]).toEqual(["fix", [2], true, true, true]);
    const first = go(both, T("raise"));
    expect([first.p, toSign(first), first.dry]).toEqual(["first", false, first.since]);
    const boxes = walk(room, T("boxes"), T("theory"));
    expect([boxes.p, boxes.g2, boxes.dry]).toEqual(["first", true, boxes.since]);
    // The app calls him into Room 1 while she signs: he stays there, and goes to Hall 2 straight from it.
    const called = go(walk(at(4), T("theory"), T("send")), T("checked"));
    expect([called.p, called.lane, go(called, T("sign")).p, go(called, T("notin")).p]).toEqual(["room1", "first", "door", "first"]);
  });

  test("some wrong: explained, done again on the same paper, the practice sheet signed", () => {
    const s = walk(at(4), T("theory"), T("send"), T("sign"), T("checked"), T("out"), T("in"), marks([23, 27], 78));
    expect([s.p, s.x, s.pct]).toEqual(["repair", [23, 27], 78]);
    const b = go(s, T("explained"));
    expect([b.p, b.x, placeWords(b), hasWork(b)]).toEqual(["back", [23, 27], "doing his wrong questions again", true]);
    const d = go(b, T("sign2"));
    expect([d.p, d.to, d.x, d.pct]).toEqual(["desk", { u: "u5", k: "T", s: 5 }, [], undefined]);
    // Explained and signed in one go, with nobody tapping the first.
    expect(go(s, T("sign2")).p).toBe("desk");
  });

  test(`${RED_PCT}% or less is a red sheet: signature 1 gone, Hall 1 and Room 1 again, then his wrong questions alone are his exam`, () => {
    const hand = walk(at(4), T("theory"), T("checked"), T("send"), T("sign", { ask: 0 }), T("out"), T("in"));
    const r = step(hand, marks([21, 24, 26], 60), U, 7, hand.since + 1);
    expect("no" in r ? r.no : r.red).toBe(true);
    // One percent more is a repair.
    expect(go(hand, marks([21, 24, 26], 61)).p).toBe("repair");
    let s = go(hand, marks([21, 24, 26], 60));
    expect([s.p, s.x, s.pct]).toEqual(["red", [21, 24, 26], 60]);
    s = go(s, T("theoryback", { ty: [2, 3] }));
    expect([s.p, s.back, s.tries, s.ty, s.asked, s.x]).toEqual(["fix", true, 0, [2, 3], [0], [21, 24, 26]]);
    s = walk(s, T("raise"), T("send"), T("sign"));
    expect([s.p, s.g2, mayTap(s, "more")]).toEqual(["door", true, false]);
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
    expect([g.p, g.g, g.since, toSign(g)]).toEqual(["room1", true, s.since, false]); // (in Room 1 nobody signs them)
    expect(toSign(go(g, T("sign")))).toBe(true);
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
    // Signature 2, as his sheet has it: on First with it or without; past the door always; while he repairs, as it was.
    const g2 = (s: Seat, p: Place, more: object = {}) => {
      const r = put(s, { u: "u5", k: "S", s: 6, p, ...more });
      return "no" in r ? r.no : [r.seat.g, !!r.seat.g2, toSign(r.seat)];
    };
    expect([g2(at(1), "first"), g2(at(1), "first", { g2: true }), g2(at(1), "door"), g2(at(1), "guided"), g2(at(1), "next")]).toEqual([[true, false, true], [true, true, false], [true, true, false], [false, false, false], [false, false, false]]);
    expect([g2(at(6, { g: true, g2: true }), "fix"), g2(at(6, { g: true }), "fix"), g2(at(6, { g: true, g2: true }), "learn")]).toEqual([[true, true, false], [true, false, false], [false, false, false]]);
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
    for (const p of ["next", "guided"] as const) expect(put(at(1), { u: "u5", k: "S", s: 1, p, back: true })).toEqual({ no: "after a red sheet his guided questions are signed already" });
  });
});

describe("the plan's own walk, on the real rules (teach-stages lib/hall/seats.py)", () => {
  test("4,000 made-up students: everybody finishes, no place without a next tap, about eleven taps a skill", () => {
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
          : s.p === "learn" ? T(s.g || R() > 0.1 ? "theory" : R() < 0.5 ? "guided" : "checked")
          : s.p === "next" ? T(R() < 0.3 ? "guided" : R() < 0.3 ? "checked" : "send")
          : s.p === "first" ? T(toSign(s) && R() < 0.5 ? (R() < 0.1 ? "more" : "checked") : "send")
          : s.p === "room1" ? (R() < (s.tries ? 0.1 : 0.2) ? T("type", { t: 1 }) : T("sign"))
          : s.p === "guided" ? T(!s.g ? (R() < 0.7 ? "guided" : "checked") : R() < 0.1 ? "more" : "checked")
          : s.p === "fix" ? T(mayTap(s, "checked") && R() < 0.1 ? "checked" : "raise")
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
        // Never both: work and minutes without it. At Hall 2's door, and past it, both signatures are there.
        expect(r.seat.dry === undefined).toBe(hasWork(r.seat));
        if (r.seat.k === "S" && ["door", "exam", "hand", "repair", "back", "red"].includes(r.seat.p)) expect([r.seat.g, r.seat.g2]).toEqual([true, true]);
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
    expect(taps / skills).toBeGreaterThan(8);
    expect(taps / skills).toBeLessThan(12);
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

// ---------------------------------------------------------------- the server

const modules = import.meta.glob("../convex/**/*.ts");
const MALA = "mala-halls-token-0123456789abcdefghijklmnopq";
/** The test's clock now (the test server's own may be a few milliseconds further). */
const NOW = { asymmetricMatch: (x: unknown) => typeof x === "number" && Math.abs(x - Date.now()) < 50, toString: () => "now" };
let no = 0;
const id = () => `tap-${String(++no).padStart(8, "0")}`;

describe("the seats on the server", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-04T10:00:00Z")); // 3:30 PM at the centre
  });
  afterEach(() => vi.useRealTimers());
  const min = (n: number) => vi.setSystemTime(Date.now() + n * 60_000);

  async function setup(o: { names?: string[]; types?: number[] } = {}) {
    const raw = convexTest(schema, modules);
    const t = await asOwner(raw);
    await t.mutation(api.setup.ensure, {});
    // Skill n's practice sheet: five questions, 11 marks (skill 1: Q1–5, skill 2: Q6–10 …); two mixed ones at the end.
    const u05 = await putHallUnit(raw, "G7-U05", o.types ?? [2, 2, 2]);
    // A teacher whose app is this page alone: no job, no money.
    await addPerson(raw, { name: "Mala", token: MALA, tabs: [], can: ["halls"], pages: ["halls", "us"] });
    const m = asPhone(raw, MALA);
    const kids: Record<string, Id<"students">> = {};
    for (const name of o.names ?? ["Kumar", "Raj", "Asha"]) {
      kids[name] = await t.mutation(api.students.add, { name, grade: 7, term: 1 });
      await t.mutation(api.sheets.setClass, { studentIds: [kids[name]], on: true });
    }
    const sign = (name: string, present = true) => m.mutation(api.students.setPresent, { id: kids[name], present, by: "attendance" });
    const seats = async () => new Map((await m.query(api.halls.board, {})).map((x) => [x.name, x]));
    const seat = async (name: string) => (await seats()).get(name)!;
    /** One tap, as the page sends it: with where it saw him. */
    const tap = async (name: string, o: Tap["o"], more: Partial<Tap> & { at?: number; id?: string } = {}, phone = m) => {
      const d = await seat(name);
      const { put, ...rest } = more;
      return await phone.mutation(api.halls.tap, { sid: kids[name], id: id(), o, ...(d ? { from: { p: d.p, since: d.since, k: d.k, s: d.s } } : {}), ...rest, ...(put ? { put: put as never } : {}) });
    };
    const taps = async (name: string, ...list: (Tap["o"] | [Tap["o"], Partial<Tap>])[]) => {
      for (const x of list) {
        min(1);
        await (typeof x === "string" ? tap(name, x) : tap(name, x[0], x[1]));
      }
      return await seat(name);
    };
    /** His practice sheet of this skill corrected on the Correction page by the owner: these questions have no marks. */
    const correct = async (name: string, s: number, wrong: number[] = []) => {
      min(1);
      const book = (await raw.run(async (ctx) => (await ctx.db.query("books").collect()).find((b) => b.unitId === u05 && b.stage === "master")))!.data as MasterData;
      const l = book.levels[s - 1];
      const items = Array.from({ length: l.to - l.from + 1 }, (_, k) => l.from + k).map((q) => ({ q, got: wrong.includes(q) ? 0 : (book.marks?.[String(q)] ?? 2) }));
      await t.mutation(api.workbook.correct, { studentId: kids[name], unitId: u05, level: s, items, by: "correction" });
      return await seat(name);
    };
    const rack = async () => raw.run(async (ctx) => Object.fromEntries((await ctx.db.query("sheetRack").collect()).map((r) => [`${r.k}${r.s || ""}`, r.have])));
    const steps = async (name: string) => raw.run(async (ctx) => (await ctx.db.query("sheetSteps").withIndex("by_sid", (q) => q.eq("sid", kids[name])).collect()).map(({ _id, _creationTime, sid: _s, at: _a, by: _b, u: _u, had: _h, ...x }) => ({ ...x, used: x.used.map((y) => `${y.k}${y.s || ""}`) })));
    const runs = async (name: string) => raw.run(async (ctx) => await ctx.db.query("sheetRuns").withIndex("by_sid", (q) => q.eq("sid", kids[name])).collect());
    const fill = async (n: number) => {
      await t.mutation(api.sheets.count, { items: [{ k: "M", s: 0 }, ...[1, 2, 3].flatMap((s) => [{ k: "T", s }, { k: "P", s }])].map((x) => ({ u: u05, n, ...(x as { k: "T"; s: number }) })) });
    };
    return { raw, t, m, u05, kids, sign, seats, seat, tap, taps, correct, rack, steps, runs, fill };
  }

  test("signed in he has a seat: at the desk, for his first theory sheet; signed out it waits for him; nobody else is on the page", async () => {
    const { t, m, raw, kids, sign, seats, seat, taps } = await setup();
    expect([...(await seats()).keys()]).toEqual([]);
    await sign("Kumar");
    expect(await seat("Kumar")).toMatchObject({ here: true, p: "desk", k: "S", s: 0, to: { k: "T", s: 1 }, grade: 7, inAt: NOW, dry: NOW });
    await taps("Kumar", "give");
    min(10);
    await sign("Kumar", false);
    expect((await seats()).size).toBe(0);
    // Two days later he goes on with that sheet, and his minutes start now.
    vi.setSystemTime(new Date("2027-01-06T10:00:00Z"));
    await sign("Kumar");
    expect(await seat("Kumar")).toMatchObject({ p: "learn", s: 1, since: NOW });
    // Who isn't ticked has no seat; unticked in the middle of a class he leaves the page, ticked again he is back at his place.
    const other = await t.mutation(api.students.add, { name: "Other", grade: 7, term: 1 });
    await m.mutation(api.students.setPresent, { id: other, present: true });
    expect([...(await seats()).keys()]).toEqual(["Kumar"]);
    await t.mutation(api.sheets.setClass, { studentIds: [kids.Kumar], on: false });
    expect((await seats()).size).toBe(0);
    await t.mutation(api.sheets.setClass, { studentIds: [kids.Kumar], on: true });
    expect((await seat("Kumar")).p).toBe("learn");
    // His name and grade follow his row; removed, he is gone.
    await t.mutation(api.students.rename, { id: kids.Kumar, name: "Kumar R" });
    expect([...(await seats()).keys()]).toEqual(["Kumar R"]);
    await t.mutation(api.students.setArchived, { id: kids.Kumar, archived: true });
    expect((await seats()).size).toBe(0);
    expect(await raw.run(async (ctx) => (await ctx.db.query("sheetSeats").collect()).length)).toBe(1);
  });

  test("a sign-in taken back leaves no trace; a class ended signs every seat out at its own time", async () => {
    const { t, m, kids, sign, taps, runs, seats } = await setup();
    await sign("Kumar");
    await taps("Kumar", "give");
    await sign("Kumar", false);
    min(60 * 24);
    await sign("Kumar");
    min(2);
    await m.mutation(api.students.setPresent, { id: kids.Kumar, present: false, undo: true });
    const [run] = await runs("Kumar");
    expect(run.ev.map((e) => e.o)).toEqual(["give", "home"]);
    // Two in class, the class ended: both gone, their stories closed, and nobody is sent to Room 1 while they leave.
    await sign("Kumar");
    await sign("Raj");
    await taps("Kumar", "theory");
    min(5);
    await t.mutation(api.sessions.end, {});
    expect((await seats()).size).toBe(0);
    const after = (await runs("Kumar"))[0].ev;
    expect(after.map((e) => e.o)).toEqual(["give", "home", "here", "theory", "send", "home"]);
    expect(after[5].at).toEqual(NOW);
  });

  test("Room 1's two chairs fill by themselves: First before Next; a signature, a student gone home, and the next one is in", async () => {
    const { sign, taps, seat, seats, m, kids, raw } = await setup({ names: ["Asha", "Bala", "Chitra", "Deepan"] });
    for (const n of ["Asha", "Bala", "Chitra", "Deepan"]) {
      await sign(n);
      await taps(n, "give");
    }
    // The theory is finished, a chair is free: he goes in at once, with question A; the second one on the same skill gets B.
    expect(await taps("Asha", "theory")).toMatchObject({ p: "room1", lane: "next", ask: 0 });
    expect(await taps("Bala", "theory")).toMatchObject({ p: "room1", ask: 1 });
    expect((await taps("Chitra", "theory")).p).toBe("next");
    expect((await taps("Deepan", "guided")).p).toBe("first");
    const inRoom = async () => [...(await seats()).values()].filter((x) => x.p === "room1").map((x) => x.name);
    expect(await inRoom()).toEqual(["Asha", "Bala"]);
    await taps("Asha", "sign");
    expect(await inRoom()).toEqual(["Bala", "Deepan"]);
    expect((await seat("Deepan")).ask).toBe(0);
    // Not there: the next name, and he is not called again by himself.
    await taps("Deepan", "notin");
    expect(await seat("Deepan")).toMatchObject({ p: "first", away: true });
    expect(await inRoom()).toEqual(["Bala", "Chitra"]);
    // Bala goes home from Room 1: his chair is free, and only somebody who was not there waits.
    await sign("Bala", false);
    expect(await inRoom()).toEqual(["Chitra"]);
    await taps("Deepan", "send");
    expect(await inRoom()).toEqual(["Chitra", "Deepan"]);
    await sign("Bala");
    expect((await seat("Bala")).p).toBe("next");
    // No name is ever in two places.
    const rows = await raw.run(async (ctx) => await ctx.db.query("sheetSeats").collect());
    expect(new Set(rows.map((r) => r.sid)).size).toBe(rows.length);
    expect(await m.query(api.halls.others, {})).toEqual([]);
    expect(kids.Bala).toBeTruthy();
  });

  test("two phones on one student: the same tap twice is one; another one is refused in words, with who moved him", async () => {
    const { t, m, kids, sign, taps, seat } = await setup();
    await sign("Kumar");
    await taps("Kumar", "give");
    const was = await seat("Kumar");
    const from = { p: was.p, since: was.since, k: was.k, s: was.s };
    min(1);
    await m.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "theory", from });
    const after = await seat("Kumar");
    // The owner's phone had not seen it yet: the same tap changes nothing and says nothing.
    await expect(t.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "theory", from })).resolves.toEqual({ ok: true });
    expect(await seat("Kumar")).toEqual(after);
    // His guided questions are done: true, though the app has called him to Room 1 meanwhile.
    await expect(t.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "guided", from })).resolves.toEqual({ ok: true });
    expect(await seat("Kumar")).toMatchObject({ p: "room1", g: true, lane: "first" });
    await taps("Kumar", "sign");
    min(3);
    // Too late: he has gone on.
    await expect(t.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "boxes", from: { ...from, p: "room1" } })).rejects.toThrow("Kumar is waiting for signature 2 in Hall 1 by now (Mala, 3 min ago).");
    await expect(t.mutation(api.halls.tap, { sid: kids.Raj, id: id(), o: "give" })).rejects.toThrow("Raj is not signed in.");
  });

  test("signature 2 is on his sheet, wherever the sheet has gone meanwhile: her tap counts, and the desk's \"done\" after it says nothing", async () => {
    const { m, kids, sign, taps, seat, runs } = await setup();
    const at = (x: Awaited<ReturnType<typeof seat>>) => ({ p: x.p, since: x.since, k: x.k, s: x.s });
    const send = (name: "Kumar" | "Raj" | "Asha", o: Tap["o"], from: ReturnType<typeof at>) => m.mutation(api.halls.tap, { sid: kids[name], id: id(), o, from });
    for (const n of ["Kumar", "Raj", "Asha"]) {
      await sign(n);
      await taps(n, "give", "theory"); // (the first two are called into Room 1)
    }
    // Her phone had no signal: she saw Kumar at his guided questions, and Room 1 has sent him to repair a Type since.
    const seen = { ...at(await seat("Kumar")), p: "next" as const };
    await taps("Kumar", ["type", { t: 1 }]);
    min(9);
    await expect(send("Kumar", "checked", seen)).resolves.toEqual({ ok: true });
    expect(await seat("Kumar")).toMatchObject({ p: "fix", ty: [1], g: true, g2: true });
    expect((await runs("Kumar"))[0].sig2).toEqual(NOW);
    // The manager taps what she saw a moment ago, the Hall 1 teacher has signed it: nobody has to read about it.
    await taps("Raj", "notin");
    const raj = at(await seat("Raj"));
    await taps("Raj", "checked");
    await expect(send("Raj", "guided", raj)).resolves.toEqual({ ok: true });
    expect(await seat("Raj")).toMatchObject({ g: true, g2: true, last: { o: "checked" } });
    // Signed twice: in words.
    await expect(send("Raj", "checked", raj)).resolves.toEqual({ ok: true }); // (the same tap from two phones)
    min(3);
    await expect(send("Raj", "checked", raj)).rejects.toThrow("Raj is waiting for Room 1 by now");
  });

  test("two phones in the same moment: a tap that is as true after the other one's counts; a minute later it is asked again", async () => {
    const { m, kids, sign, taps, correct, seat, fill, rack } = await setup();
    await fill(5);
    min(1);
    for (const n of ["Kumar", "Raj"]) {
      await sign(n);
      await taps(n, "give", "checked", "sign");
    }
    const at = (x: Awaited<ReturnType<typeof seat>>) => ({ p: x.p, since: x.since, k: x.k, s: x.s });
    // Hall 2 gives the practice sheet; he sits down in Room 2 before her phone knows it: he came in, and one copy left the rack.
    const door = at(await seat("Kumar"));
    await taps("Kumar", "out");
    await expect(m.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "in", from: door })).resolves.toEqual({ ok: true });
    expect((await seat("Kumar")).p).toBe("hand");
    expect((await rack()).P1).toBe(4);
    // The other way round: her tap came first, "sheet given" has nothing left to say and is refused in words.
    await expect(m.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "out", from: door })).rejects.toThrow("Kumar is in Room 2 with his paper by now");
    // A phone that has shown the old place for longer asks her to look again.
    const raj = at(await seat("Raj"));
    await taps("Raj", "out");
    min(2);
    await expect(m.mutation(api.halls.tap, { sid: kids.Raj, id: id(), o: "in", from: raj })).rejects.toThrow("Raj is writing his practice sheet by now");
    // The desk sends him while the app does: nothing to say about it.
    await correct("Kumar", 1);
    await taps("Kumar", "give");
    const learn = at(await seat("Kumar"));
    await taps("Kumar", "theory");
    const room1 = await seat("Kumar");
    expect(room1.p).toBe("room1");
    await expect(m.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "send", from: { ...learn, p: "next" } })).resolves.toEqual({ ok: true });
    expect(await seat("Kumar")).toEqual(room1);
  });

  test("two teachers at one post: a phone says whom it has; the next one on a pad never takes him from somebody, a tapped name does; any tap on him ends it", async () => {
    const { t, m, kids, sign, taps, correct, seat } = await setup();
    for (const n of ["Kumar", "Raj"]) {
      await sign(n);
      await taps(n, "give", "checked", "sign", "out", "in");
    }
    const since = async (n: "Kumar" | "Raj") => (await seat(n)).since;
    const held = async (n: "Kumar" | "Raj") => (await seat(n)).held?.by ?? null;
    const has = async (x: typeof t, n: "Kumar" | "Raj", more: { hand?: boolean; was?: "Kumar" | "Raj" } = {}) =>
      x.mutation(api.halls.hold, { sid: kids[n], since: await since(n), ...(more.hand ? { hand: true } : {}), ...(more.was ? { was: kids[more.was] } : {}) });
    expect(await has(m, "Kumar")).toBe(true);
    expect(await held("Kumar")).toBe("Mala");
    // The other phone's pad comes to him too: he stays hers. A name tapped there is another thing: the paper is in that hand.
    expect(await has(t, "Kumar")).toBe(false);
    expect(await held("Kumar")).toBe("Mala");
    expect(await has(t, "Kumar", { hand: true })).toBe(true);
    expect(await held("Kumar")).toBe("Owner");
    // She goes on to the next one: the one before is free again, unless somebody else has him.
    expect(await has(m, "Raj", { was: "Kumar" })).toBe(true);
    expect([await held("Kumar"), await held("Raj")]).toEqual(["Owner", "Mala"]);
    expect(await has(t, "Raj", { hand: true, was: "Kumar" })).toBe(true);
    expect([await held("Kumar"), await held("Raj")]).toEqual([null, "Owner"]);
    // Four minutes later nobody believes it any more.
    min(5);
    expect(await has(m, "Raj")).toBe(true);
    expect(await held("Raj")).toBe("Mala");
    // Saved: he has gone on, nobody has him; and a call for the place he left comes too late.
    const old = await since("Raj");
    min(1);
    await correct("Raj", 1);
    expect(await held("Raj")).toBeNull();
    expect(await m.mutation(api.halls.hold, { sid: kids.Raj, since: old })).toBe(false);
    // With work he waits for nobody.
    await taps("Raj", "give");
    expect((await seat("Raj")).p).toBe("learn");
    expect(await has(m, "Raj", { hand: true })).toBe(false);
  });

  test("weak data: a tap sent late counts at its own minute, sent twice it counts once; one from another class is refused", async () => {
    const { m, kids, sign, taps, seat, runs } = await setup();
    await sign("Kumar");
    await taps("Kumar", "give");
    const s0 = await seat("Kumar");
    // Two taps while the phone had no signal: theory at +10, guided questions at +14; they arrive at +20, one of them twice.
    const t1 = s0.since + 10 * 60_000;
    const t2 = s0.since + 14 * 60_000;
    min(20);
    const a = { sid: kids.Kumar, id: id(), o: "theory" as const, at: t1, from: { p: s0.p, since: s0.since, k: s0.k, s: s0.s } };
    const b = { sid: kids.Kumar, id: id(), o: "guided" as const, at: t2, from: { p: "next" as const, since: t1, k: s0.k, s: s0.s } };
    await m.mutation(api.halls.tap, a);
    await m.mutation(api.halls.tap, b);
    const now = await seat("Kumar");
    await m.mutation(api.halls.tap, a);
    await m.mutation(api.halls.tap, b);
    expect(await seat("Kumar")).toEqual(now);
    expect(now).toMatchObject({ p: "room1", g: true });
    const ev = (await runs("Kumar")).find((r) => r.k === "S")!.ev;
    expect(ev.map((e) => [e.o, e.at - s0.since])).toEqual([["give", 0], ["theory", 600_000], ["send", 20 * 60_000], ["guided", 14 * 60_000]].map(([o, n]) => [o, o === "guided" ? 20 * 60_000 : n]));
    // A phone's clock may be ahead: never later than now.
    await expect(m.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "sign", at: Date.now() + 9_000_000, from: { p: "room1", since: now.since, k: "S", s: 1 } })).resolves.toEqual({ ok: true });
    expect((await seat("Kumar")).since).toEqual(NOW);
    await expect(m.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "out", at: Date.now() - 13 * 3_600_000 })).rejects.toThrow("another class");
    await expect(m.mutation(api.halls.tap, { sid: kids.Kumar, id: "x", o: "out" })).rejects.toThrow("Reload the page");
  });

  test("the copies leave the racks with the taps, and the print list knows his next sheet and his pace", async () => {
    const { t, u05, sign, taps, correct, rack, steps, fill, seat } = await setup();
    await t.mutation(api.money.setup, { fee: 350, paper: 7, start: "today" });
    await fill(5);
    min(1);
    await sign("Kumar");
    await taps("Kumar", "give");
    expect(await rack()).toMatchObject({ T1: 4, P1: 5 });
    expect(await steps("Kumar")).toEqual([{ day: "2027-01-04", k: "P", s: 1, used: ["T1"] }]);
    await taps("Kumar", "checked", "sign", "out", "in");
    await correct("Kumar", 1);
    await taps("Kumar", "give", "theory");
    expect(await rack()).toEqual({ M: 5, T1: 4, P1: 4, T2: 4, P2: 5, T3: 5, P3: 5 });
    expect(await steps("Kumar")).toEqual([{ day: "2027-01-04", k: "P", s: 2, used: ["T1", "P1", "T2"] }]);
    // The next list, by the shared rules: 6 when new + 2 from P2 on; there are only P2 T3 P3 and the Mixed sheet.
    const board = await t.query(api.sheets.print, {});
    expect(board.kids.find((k) => k.name === "Kumar")).toMatchObject({ at: { u: u05, k: "P", s: 2 }, pace: 6, done: true, day: "2027-01-04" });
    // Next class: two sheets more: his pace from there is what he really did.
    await sign("Kumar", false);
    vi.setSystemTime(new Date("2027-01-07T10:00:00Z"));
    await sign("Kumar");
    expect((await seat("Kumar")).p).toBe("room1"); // he stopped on the list Next, and a chair is free
    await taps("Kumar", "checked", "sign", "out", "in");
    await correct("Kumar", 2, [9]);
    await taps("Kumar", "sign2", "give");
    expect((await steps("Kumar"))[1]).toEqual({ day: "2027-01-07", k: "P", s: 3, n: 2, c: 1, used: ["P2", "T3"] });
    expect((await t.query(api.sheets.print, {})).kids.find((k) => k.name === "Kumar")!.pace).toBe(2);
    // The others have had none: the list counts them from T1 on, Kumar only what is left of his road.
    const lines = listOf(await t.query(api.sheets.print, {}));
    const who = (k: string, s: number) => lines.find((l) => l.k === k && l.s === s)?.who;
    expect([who("T", 1), who("P", 3), who("M", 0)]).toEqual([["Asha", "Raj"], ["Asha", "Kumar", "Raj"], ["Asha", "Kumar", "Raj"]]);
    // The last skill, then the Mixed sheet out of Hall 2's rack, not counted in his pace; the unit is finished.
    await taps("Kumar", "checked", "sign", "out");
    await correct("Kumar", 3);
    await taps("Kumar", "give");
    expect(await rack()).toMatchObject({ P3: 4, M: 5 });
    await taps("Kumar", "out");
    expect(await rack()).toMatchObject({ M: 4 });
    expect((await steps("Kumar"))[1]).toMatchObject({ k: "N", s: 0, n: 3, used: ["P2", "T3", "P3", "M"] });
    await correct("Kumar", 4, [16]);
    expect(await seat("Kumar")).toMatchObject({ k: "M", p: "repair", x: [16], pct: 50 });
    await taps("Kumar", "explained", "sign2");
    const end = await seat("Kumar");
    expect([end.k, end.p, end.to]).toEqual(["M", "desk", undefined]);
  });

  test("Undo takes a tap back whole: his place and minutes, his story, the copy; for two minutes, the last tap only", async () => {
    const { m, kids, sign, correct, seat, tap, rack, steps, runs, fill } = await setup();
    await fill(5);
    min(1);
    await sign("Kumar");
    const undo = (name: string, tapped: string) => m.mutation(api.halls.undo, { sid: kids[name], tap: tapped, id: id() });
    /** Everything of his, without what a tap leaves behind on purpose. */
    const all = async () => {
      const { last: _l, ...s } = await seat("Kumar");
      return JSON.stringify([s, await rack(), await steps("Kumar"), await runs("Kumar")]);
    };
    // Every tap of a whole skill, one after the other: tapped, taken back = as before; tapped again it goes on.
    // (His first correction is the Correction page's, and taken back there: tests/hallMarks.test.ts.)
    const road: [Tap["o"], Partial<Tap>?][] = [["give"], ["theory"], ["sign", { ask: 1 }], ["guided"], ["more"], ["checked"], ["out"], ["in"], ["theoryback", { ty: [1] }], ["raise"], ["sign"], ["out"], ["in"], ["marks", { x: [2] }], ["explained"], ["sign2"], ["give"]];
    for (const [o, more] of road) {
      if (o === "theoryback") await correct("Kumar", 1, [1, 2, 3]); // 5 of 11: a red sheet
      min(1);
      const before = await all();
      const tapped = id();
      await tap("Kumar", o, { ...more, id: tapped });
      expect(await all()).not.toBe(before);
      min(1);
      await undo("Kumar", tapped);
      expect(await all()).toBe(before);
      await tap("Kumar", o, more);
    }
    expect((await seat("Kumar")).s).toBe(2);
    // Only the last tap, and only for two minutes; the words say where he is and who can help.
    const first = id();
    await tap("Kumar", "theory", { id: first });
    const second = id();
    await tap("Kumar", "sign", { id: second });
    await expect(undo("Kumar", first)).rejects.toThrow("Kumar is signed by Room 1, at his guided questions by now (Mala, just now). The desk can put him right.");
    min(4);
    await expect(undo("Kumar", second)).rejects.toThrow("Undo is for two minutes");
  });

  test("Undo after the app has sent somebody into the free chair: both stay where they are, the chairs right themselves", async () => {
    const { m, kids, sign, taps, seats, tap } = await setup({ names: ["Asha", "Bala", "Chitra"] });
    for (const n of ["Asha", "Bala", "Chitra"]) {
      await sign(n);
      await taps(n, "give", "theory");
    }
    const inRoom = async () => [...(await seats()).values()].filter((x) => x.p === "room1").map((x) => x.name);
    expect(await inRoom()).toEqual(["Asha", "Bala"]);
    const signed = id();
    await tap("Asha", "sign", { id: signed });
    expect(await inRoom()).toEqual(["Bala", "Chitra"]);
    // The wrong button: Asha is still on her chair, and Chitra has been called: three for a moment, as in the room.
    await m.mutation(api.halls.undo, { sid: kids.Asha, tap: signed, id: id() });
    expect(await inRoom()).toEqual(["Asha", "Bala", "Chitra"]);
    await taps("Asha", ["type", { t: 1 }]);
    expect(await inRoom()).toEqual(["Bala", "Chitra"]);
    // A name put on a list by mistake was called at once: taken back, the chair is free again.
    await taps("Asha", "raise");
    await taps("Bala", "sign");
    expect(await inRoom()).toEqual(["Asha", "Chitra"]);
  });

  test("Put him right: also from his folder when he isn't in class; the copies between leave the racks, those after it come back", async () => {
    const { m, u05, kids, sign, seat, tap, rack, steps, fill, taps } = await setup();
    await fill(5);
    min(1);
    await sign("Kumar");
    await taps("Kumar", "give");
    // The class ran on paper today: he is at the door of Hall 2 with skill 2.
    await tap("Kumar", "put", { put: { u: u05, k: "S", s: 2, p: "door" } });
    expect(await seat("Kumar")).toMatchObject({ p: "door", s: 2, g: true });
    expect(await rack()).toEqual({ M: 5, T1: 4, P1: 4, T2: 4, P2: 5, T3: 5, P3: 5 });
    expect(await steps("Kumar")).toEqual([{ day: "2027-01-04", k: "P", s: 2, used: ["T1", "P1", "T2"] }]);
    // No: skill 1 is what he holds. What lies after it goes back.
    const wrong = id();
    await tap("Kumar", "put", { put: { u: u05, k: "S", s: 1, p: "exam" }, id: wrong });
    expect(await rack()).toMatchObject({ T1: 4, P1: 4, T2: 5 });
    expect((await steps("Kumar"))[0]).toMatchObject({ k: "T", s: 2, used: ["T1", "P1"] });
    // That was right the first time: Undo brings all of it back.
    await m.mutation(api.halls.undo, { sid: kids.Kumar, tap: wrong, id: id() });
    expect(await rack()).toMatchObject({ T1: 4, P1: 4, T2: 4 });
    expect(await seat("Kumar")).toMatchObject({ p: "door", s: 2 });
    // Raj went home hours ago (his first class ran on paper): put right from his folder, and there he starts next time.
    await sign("Raj");
    min(100);
    await sign("Raj", false);
    expect((await m.query(api.halls.others, {})).map((x) => [x.name, x.seat?.p ?? null])).toEqual([["Asha", null], ["Raj", "desk"]]);
    await tap("Raj", "put", { put: { u: u05, k: "S", s: 1, p: "desk", to: { u: u05, k: "T", s: 2 } } });
    await tap("Asha", "put", { put: { u: u05, k: "S", s: 1, p: "fix" } });
    expect((await m.query(api.halls.others, {})).map((x) => [x.name, x.seat?.p, x.seat?.to?.s ?? null])).toEqual([["Asha", "fix", null], ["Raj", "desk", 2]]);
    vi.setSystemTime(new Date("2027-01-07T10:00:00Z"));
    await sign("Raj");
    expect(await taps("Raj", "give")).toMatchObject({ s: 2, p: "learn" });
  });

  test("what a post reads of a sheet, from the app's own rows: the card and the guided answers, or the practice sheet's questions; one skill, never the unit", async () => {
    const { raw, m, u05 } = await setup({ types: [2, 3, 1] });
    const theory = (await m.query(api.halls.paper, { u: u05, side: "T", k: "S", s: 2 }))!;
    if (theory.side !== "T") throw new Error("not the theory side");
    expect(theory.types).toEqual(["முதல் வகை", "இரண்டாம் வகை", "மூன்றாம் வகை"]);
    const sheet = await raw.run(async (ctx) => (await ctx.db.query("theorySheets").withIndex("by_unit", (q) => q.eq("unitId", u05).eq("s", 2)).first())!.sheet as TheorySkill);
    expect(theory.card).toEqual({ why: sheet.why, good: sheet.card.good, wrong: sheet.card.wrong, ask: sheet.card.ask });
    expect(theory.guided).toEqual(sheet.guided.map((g) => ({ type: g.type, a: g.a })));
    // (A guided question taken out on the page is not on the paper.)
    await raw.run(async (ctx) => {
      const r = (await ctx.db.query("theorySheets").withIndex("by_unit", (q) => q.eq("unitId", u05).eq("s", 2)).first())!;
      await ctx.db.patch(r._id, { sheet: { ...sheet, guided: sheet.guided.map((g, i) => (i === 1 ? { ...g, off: true } : g)) } });
    });
    const less = (await m.query(api.halls.paper, { u: u05, side: "T", k: "S", s: 2 }))!;
    expect(less.side === "T" && less.guided).toHaveLength(sheet.guided.length - 1);

    const practice = (await m.query(api.halls.paper, { u: u05, side: "P", k: "S", s: 2 }))!;
    if (practice.side !== "P") throw new Error("not the practice side");
    expect(practice.qs.map((q) => q.q)).toEqual([6, 7, 8, 9, 10]);
    // Each with its Type and its answer from the key; a question in parts, part by part. No answer kinds, no other skill's.
    expect(practice.qs.map((q) => q.ty)).toEqual(["Type 1", "Type 1", "Type 2", "Type 3", "Type 3"]);
    const last = practice.qs[4];
    expect([last.t, last.a, last.parts?.map((p) => p.p)]).toEqual([[3], undefined, ["i", "ii"]]);
    expect(practice.qs[0].a).toMatch(/^\*\*\d+\*\*$/);
    // The Mixed sheet: a Type needs its skill there, part by part; it has no theory side.
    const mixed = (await m.query(api.halls.paper, { u: u05, side: "P", k: "M", s: 0 }))!;
    if (mixed.side !== "P") throw new Error("not the practice side");
    expect(mixed.qs.map((q) => [q.q, q.ty, q.parts?.map((p) => p.ty)])).toEqual([[16, "S1, S2", ["S1 · Type 1", "S2 · Type 3"]], [17, "S2, S3", ["S2 · Type 1", "S3 · Type 1"]]]);
    expect(await m.query(api.halls.paper, { u: u05, side: "T", k: "M", s: 0 })).toBeNull();
    expect(await m.query(api.halls.paper, { u: u05, side: "P", k: "S", s: 9 })).toBeNull();
  });

  test("seats kept from before (ticked students who signed in while the halls waited for the skill check): read, tapped and written as the road has them now", async () => {
    const { raw, m, kids, sign, seat, taps, fill, rack } = await setup();
    await fill(5);
    min(1);
    const old = { here: false, k: "C" as const, s: 0, p: "desk" as const, since: 1, dry: 1, q: 1, g: false, tries: 0, back: false, skip: [], x: [], ty: [], asked: [], tv: 1, pv: 1 };
    await raw.run(async (ctx) => {
      // One who signed in before any unit was ready, and one already waiting for this unit's check.
      await ctx.db.insert("sheetSeats", { sid: kids.Kumar, name: "Kumar", grade: 7, ...old, had: [] });
      const u = (await ctx.db.query("sheetUnits").first())!.unitId;
      await ctx.db.insert("sheetSeats", { sid: kids.Raj, name: "Raj", grade: 7, ...old, u, to: { u, k: "C", s: 0 }, had: [u] });
    });
    expect((await m.query(api.halls.others, {})).map((o) => [o.name, o.seat?.k, o.seat?.s, o.seat?.to?.k ?? null])).toEqual([["Asha", undefined, undefined, null], ["Kumar", "S", 0, null], ["Raj", "S", 0, "T"]]);
    for (const n of ["Kumar", "Raj"]) {
      await sign(n);
      expect((await seat(n)).k).toBe("S");
      expect(await taps(n, "give")).toMatchObject({ k: "S", s: 1, p: "learn" });
    }
    expect((await rack()).T1).toBe(3);
    const rows = await raw.run(async (ctx) => await ctx.db.query("sheetSeats").collect());
    expect(rows.map((r) => [r.k, r.tv, r.skip])).toEqual([["S", undefined, undefined], ["S", undefined, undefined]]);
  });

  test("the story of a skill: who tapped, how often Room 1 sent him back, the first marks and the second, the three signatures", async () => {
    const { sign, taps, correct, runs, seat } = await setup();
    await sign("Kumar");
    await taps("Kumar", "give", "theory", ["type", { t: 2, ask: 1 }], "raise", "sign", "guided", "checked", "out", "in");
    await correct("Kumar", 1, [1, 2, 5]); // 4 of 11
    await taps("Kumar", ["theoryback", { ty: [2] }], "raise", "sign", "out", "in", ["marks", { x: [5] }], "explained", "sign2");
    const [s] = await runs("Kumar");
    expect(s).toMatchObject({ k: "S", s: 1, v: 1, tries: 1, reds: 1, x: [1, 2, 5], pct: 36, again: [5] });
    expect(s.sig1! > s.sig2! && s.sig3 === s.done).toBe(true); // (signature 1 is the one after the red sheet)
    expect(s.sig2).toBe(s.ev.find((e) => e.o === "checked")!.at);
    expect(new Set(s.ev.map((e) => e.by ?? "the app"))).toEqual(new Set(["Mala", "Owner", "the app"]));
    expect(s.ev.filter((e) => e.o === "send")).toHaveLength(3);
    const t = timesOf(s.ev);
    expect(t.work + t.dry).toBe(s.done! - s.at);
    expect((await seat("Kumar")).to?.s).toBe(2);
  });

  test("who may: the page's own permission, no job and no money; a teacher without it sees nothing and taps nothing", async () => {
    const { raw, m, kids, sign, u05 } = await setup();
    await sign("Kumar");
    const token = "kavi-halls-token-0123456789abcdefghijklmnopq";
    await addPerson(raw, { name: "Kavi", token, tabs: ["correction", "theory", "evaluation", "manager"], can: ["money", "books"] });
    const k = asPhone(raw, token);
    await expect(k.query(api.halls.board, {})).rejects.toThrow("the Halls page");
    await expect(k.query(api.halls.units, {})).rejects.toThrow();
    await expect(k.query(api.halls.others, {})).rejects.toThrow();
    await expect(k.query(api.halls.paper, { u: u05, side: "T", k: "S", s: 1 })).rejects.toThrow();
    await expect(k.query(api.halls.correctors, {})).rejects.toThrow();
    // Who can correct, said on a phone that may not.
    expect(await m.query(api.halls.correctors, {})).toEqual(["Kavi", "Owner"]);
    await expect(k.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "give" })).rejects.toThrow();
    await expect(k.mutation(api.halls.undo, { sid: kids.Kumar, tap: "x", id: id() })).rejects.toThrow();
    await expect(k.mutation(api.halls.hold, { sid: kids.Kumar, since: Date.now() })).rejects.toThrow();
    await expect(raw.query(api.halls.board, {})).rejects.toThrow("signed out");
    // A post needs no money, and a rehearsal is the owner's.
    await expect(m.query(api.sheets.print, {})).rejects.toThrow("Money");
    await expect(m.mutation(api.halls.rehearse, { n: 8 })).rejects.toThrow("the owner");
    await expect(m.mutation(api.halls.endRehearsal, {})).rejects.toThrow("the owner");
  });

  test("a rehearsal: made-up students on the same page, in no rack and on no print list; ended, nothing of them stays", async () => {
    const { t, m, raw, sign, seats, fill, rack } = await setup();
    await fill(5);
    min(1);
    await sign("Kumar");
    await expect(t.mutation(api.halls.rehearse, { n: 8 })).rejects.toThrow("Students are in class");
    await sign("Kumar", false);
    expect(await t.mutation(api.halls.rehearse, { n: 8 })).toBe(8);
    await expect(t.mutation(api.halls.rehearse, { n: 8 })).rejects.toThrow("running already");
    const list = [...(await seats()).values()];
    expect(list.map((x) => [x.demo, x.p])).toEqual(Array.from({ length: 8 }, () => [true, "desk"]));
    for (const [i, x] of list.entries()) {
      min(1);
      await m.mutation(api.halls.tap, { sid: x.sid, id: id(), o: "give", from: { p: x.p, since: x.since, k: x.k, s: x.s } });
      expect(i).toBeLessThan(8);
    }
    expect(await rack()).toMatchObject({ T1: 5 });
    const board = await t.query(api.sheets.print, {});
    expect(board.kids.map((k) => k.name)).toEqual(["Asha", "Kumar", "Raj"]);
    expect(await m.query(api.halls.others, {})).toHaveLength(3);
    // A real student who comes in the middle of it is simply there too; the class ended leaves the rehearsal running.
    await sign("Raj");
    expect((await seats()).size).toBe(9);
    await t.mutation(api.sessions.end, {});
    expect((await seats()).size).toBe(8);
    expect(await t.mutation(api.halls.endRehearsal, {})).toBe(8);
    const left = await raw.run(async (ctx) => [(await ctx.db.query("sheetSeats").collect()).filter((x) => x.demo).length, (await ctx.db.query("sheetRuns").collect()).length, (await ctx.db.query("students").collect()).filter((x) => x.demo).length, (await ctx.db.query("fees").collect()).length]);
    expect(left).toEqual([0, 0, 0, 0]);
  });
});
