// The Halls page (1 Jan 2027, part 2 of the class of two halls): its rules (convex/lib/halls.ts), walked by thousands of
// made-up students as the plan behind them was (teach-stages lib/hall/seats.py), and its server (convex/halls.ts): the four
// walks of his SOP, two phones on one student, taps sent late or twice, Undo, going home, the racks and the print list.
// Made-up units and names only (the repo is public).
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import {
  afterSkill,
  backAgain,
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
import schema from "../convex/schema";
import { listOf } from "../src/printData";
import { addPerson, asOwner, asPhone } from "./helpers";
import { putSheets, sheetsFor, plainPlan } from "./sheetsPlan";

const U: SheetUnit[] = [
  { u: "u5", grade: 7, code: "U05", n: 10, v: 1, order: 1005 },
  { u: "u6", grade: 7, code: "U06", n: 3, v: 2, order: 1006 },
  { u: "u8", grade: 8, code: "U01", n: 2, v: 1, order: 1001 },
];
const fresh = (at = 0): Seat => newSeat(at, { u: "u5", k: "C", s: 0 });
/** One tap that must work. */
const go = (s: Seat, tap: Tap, at = s.since + 60_000, units = U): Seat => {
  const r = step(s, tap, units, 7, at);
  if ("no" in r) throw new Error(`${tap.o} at ${s.p}: ${r.no}`);
  return r.seat;
};
const walk = (s: Seat, ...taps: Tap[]): Seat => taps.reduce((a, t) => go(a, t), s);
const T = (o: Tap["o"], more: Partial<Tap> = {}): Tap => ({ o, ...more });
/** On skill `s`'s theory sheet. */
const at = (s: number, more: Partial<Seat> = {}): Seat => ({ ...fresh(), k: "S", s, p: "learn", to: undefined, dry: undefined, ...more });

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
    const repair = go(hand, T("marks", { x: [3] }), 100);
    expect([repair.p, repair.since, repair.dry]).toEqual(["repair", 100, 10]);
    const back = go(repair, T("explained"), 200);
    expect([back.p, back.since, back.dry]).toEqual(["back", 200, undefined]);
    expect(go(back, T("sign2"), 300).dry).toBe(300);
  });
});

describe("the four walks of his SOP", () => {
  test("a new student: the skill check, then one skill with 100%", () => {
    let s = go(fresh(), T("give"));
    expect([s.k, s.p, placeWords(s)]).toEqual(["C", "exam", "writing the skill check"]);
    // Skills 1 and 2 signed on the check: no theory sheet for them.
    s = walk(s, T("in"), T("marks", { x: [3, 4, 5, 6, 7, 8, 9, 10] }));
    expect([s.p, s.skip, s.to]).toEqual(["desk", [1, 2], { u: "u5", k: "P", s: 1 }]);
    s = go(s, T("give"));
    expect([s.k, s.s, s.p, s.g]).toEqual(["S", 1, "door", true]);
    s = walk(s, T("out"), T("in"), T("marks", { x: [] }), T("give"), T("out"), T("in"), T("marks"), T("give"));
    // Skill 3 he has to learn.
    expect([s.s, s.p]).toEqual([3, "learn"]);
    s = walk(s, T("theory"), T("guided"), T("send"), T("sign"));
    expect([s.p, s.g]).toEqual(["door", true]);
    s = walk(s, T("out"), T("in"), T("marks", { x: [] }));
    expect([s.p, s.to, s.tries, s.asked, s.g]).toEqual(["desk", { u: "u5", k: "T", s: 4 }, 0, [], false]);
  });

  test("one mistake: explained, the same Type on the back, signature 2", () => {
    const s = walk(at(4), T("theory"), T("send"), T("sign"), T("guided"), T("out"), T("in"), T("marks", { x: [3] }));
    expect([s.p, s.x]).toEqual(["repair", [3]]);
    const d = walk(s, T("explained"), T("sign2"));
    expect([d.p, d.to, d.x]).toEqual(["desk", { u: "u5", k: "T", s: 5 }, []]);
    // Explained and signed in one go, with nobody tapping the first.
    expect(go(s, T("sign2")).p).toBe("desk");
  });

  test("a red sheet: signature 1 gone, Hall 1 and Room 1 again, then the back is his exam; a mistake there is repaired", () => {
    let s = walk(at(4), T("theory"), T("guided"), T("send"), T("sign", { ask: 0 }), T("out"), T("in"));
    const r = step(s, T("marks", { x: [1, 4] }), U, 7, s.since + 1);
    expect("no" in r ? r.no : r.red).toBe(true);
    s = go(s, T("marks", { x: [1, 4] }));
    expect([s.p, s.x]).toEqual(["red", [1, 4]]);
    s = go(s, T("theoryback", { ty: [2, 3] }));
    expect([s.p, s.back, s.tries, s.ty, s.asked]).toEqual(["fix", true, 0, [2, 3], [0]]);
    s = walk(s, T("raise"), T("send"), T("sign"));
    expect(s.p).toBe("door");
    // His own practice sheet comes back to him: no new copy leaves the rack.
    const out = step(s, T("out"), U, 7, s.since + 1);
    expect("no" in out ? out.no : out.got).toBeUndefined();
    s = walk(s, T("out"), T("in"));
    expect(placeWords({ ...s, p: "exam" })).toBe("writing the back side");
    // Three wrong on the back are no second red sheet.
    s = go(s, T("marks", { x: [1, 2, 3] }));
    expect(s.p).toBe("repair");
    expect(walk(s, T("explained"), T("sign2")).to).toEqual({ u: "u5", k: "T", s: 5 });
  });

  test("a red sheet on a skill signed on the check: the desk gives him the theory sheet he never had; the back is still his exam", () => {
    let s = walk(at(2, { skip: [2, 3], g: true, p: "door" }), T("out"), T("in"), T("marks", { x: [1, 2, 3] }), T("theoryback", { ty: [1] }));
    expect([s.p, s.to, s.back]).toEqual(["desk", { u: "u5", k: "T", s: 2 }, true]);
    // On the print list he is past his practice sheet: skill 3's is next (skill 3 is signed too).
    expect(nextSheet(s, U, 7)).toEqual({ u: "u5", k: "P", s: 3 });
    s = go(s, T("give"));
    expect([s.p, s.s, s.back, s.skip, s.ty]).toEqual(["learn", 2, true, [3], [1]]);
    s = walk(s, T("theory"), T("guided"), T("send"), T("sign"), T("out"), T("in"), T("marks", { x: [] }));
    expect(s.to).toEqual({ u: "u5", k: "P", s: 3 });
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

describe("the check, the test, the next unit", () => {
  test("a skill signed on the check: Hall 2 at once; the last skill, then the unit test: 8 of 10 closes the unit", () => {
    expect(afterSkill("u5", 10, 0, [])).toEqual({ u: "u5", k: "T", s: 1 });
    expect(afterSkill("u5", 10, 3, [4])).toEqual({ u: "u5", k: "P", s: 4 });
    expect(afterSkill("u5", 10, 10, [])).toEqual({ u: "u5", k: "U", s: 0 });
    let s = walk({ ...at(10), p: "exam", g: true }, T("in"), T("marks"), T("give"), T("in"));
    expect([s.k, s.p]).toEqual(["U", "hand"]);
    expect(walk(s, T("marks", { x: [2, 9] }), T("give"))).toMatchObject({ u: "u6", k: "C", p: "exam", pv: 2, had: ["u5", "u6"], skip: [] });
    // 7 of 10: only those are repaired, then the unit is finished.
    s = go(s, T("marks", { x: [2, 5, 9] }));
    expect([s.p, s.x]).toEqual(["repair", [2, 5, 9]]);
    expect(walk(s, T("explained"), T("sign2"), T("give")).u).toBe("u6");
  });

  test("no unit left: he stands at the desk, and the tap says why; a new unit's sheets come, he gets them", () => {
    const s = walk({ ...at(3), u: "u6", had: ["u5", "u6"], p: "exam", g: true }, T("in"), T("marks"), T("give"), T("in"), T("marks"));
    expect(giveOf(s, U, 7)).toBeUndefined();
    expect(nextSheet(s, U, 7)).toEqual({ u: "u6", k: "N", s: 0 });
    expect(step(s, T("give"), U, 7, s.since)).toEqual({ no: "no unit of his has sheets left" });
    const more = [...U, { u: "u7", grade: 7, code: "U07", n: 4, v: 1, order: 1007 }];
    expect(giveOf(s, more, 7)).toEqual({ u: "u7", k: "C", s: 0 });
    // Other work in the meantime: no longer red.
    const other = go(s, T("other"));
    expect([hasWork(other), go(other, T("give"), other.since + 1, more).u]).toEqual([true, "u7"]);
  });

  test("a new version with fewer skills: past its last one comes the unit test", () => {
    const short = U.map((x) => (x.u === "u5" ? { ...x, n: 4, v: 2 } : x));
    expect(giveOf({ ...at(5), p: "desk", to: { u: "u5", k: "T", s: 6 } }, short, 7)).toEqual({ u: "u5", k: "U", s: 0 });
    // He holds the old version's paper: a new one in the app does not change his answers.
    const s = walk({ ...at(3), p: "door", g: true, tv: 1 }, T("out"));
    expect(s.pv).toBe(1);
    expect(go({ ...at(3), p: "door", g: true, tv: 1 }, T("out"), 1, short)).toMatchObject({ tv: 1, pv: 2 });
  });
});

describe("the copies and the print list", () => {
  test("which sheet leaves a rack with which tap, and which he gets next", () => {
    const got = (s: Seat, o: Tap["o"]) => {
      const r = step(s, T(o), U, 7, s.since);
      return "no" in r ? r.no : r.got;
    };
    expect(got(fresh(), "give")).toEqual({ u: "u5", k: "C", s: 0 });
    const t4 = { ...at(3), p: "desk" as Place, to: { u: "u5", k: "T" as const, s: 4 } };
    expect(got(t4, "give")).toEqual({ u: "u5", k: "T", s: 4 });
    expect(got({ ...at(4), p: "door", g: true }, "out")).toEqual({ u: "u5", k: "P", s: 4 });
    // Nobody tapped it out: the corrector has it in her hand.
    expect(got({ ...at(4), p: "door", g: true }, "in")).toEqual({ u: "u5", k: "P", s: 4 });
    expect(got({ ...at(4), p: "exam", g: true }, "in")).toBeUndefined();
    // Signed on the check: the desk gives nothing, Hall 2 does.
    expect(got({ ...t4, to: { u: "u5", k: "P", s: 4 } }, "give")).toBeUndefined();
    expect(nextSheet(fresh(), U, 7)).toEqual({ u: "u5", k: "C", s: 0 });
    for (const p of ["learn", "next", "first", "room1", "guided", "fix", "rescue", "door"] as const) expect(nextSheet(at(4, { p }), U, 7)).toEqual({ u: "u5", k: "P", s: 4 });
    for (const p of ["exam", "hand", "repair", "back", "red"] as const) expect(nextSheet(at(4, { p }), U, 7)).toEqual({ u: "u5", k: "T", s: 5 });
    expect(nextSheet(at(4, { p: "fix", back: true }), U, 7)).toEqual({ u: "u5", k: "T", s: 5 });
    expect(nextSheet({ ...at(0), k: "C", p: "exam" }, U, 7)).toEqual({ u: "u5", k: "T", s: 1 });
    expect(nextSheet({ ...at(0), k: "U", p: "hand" }, U, 7)).toEqual({ u: "u5", k: "N", s: 0 });
  });
});

describe("Put him right: the paper is always right", () => {
  const put = (s: Seat, p: NonNullable<Tap["put"]>) => step(s, { o: "put", put: p }, U, 7, 77);
  test("any skill, any place its sheet has; from there every road goes on", () => {
    for (const k of ["S", "C", "U"] as const)
      for (const p of PLACES_ON[k]) {
        const r = put(at(1), { u: "u5", k, s: k === "S" ? 6 : 0, p, ...(p === "desk" ? { to: { u: "u5", k: "T", s: 7 } } : {}) });
        if ("no" in r) throw new Error(`${k} ${p}: ${r.no}`);
        expect([r.seat.p, r.seat.k, r.seat.s, r.seat.since]).toEqual([p, k, k === "S" ? 6 : 0, 77]);
        expect(TAPS.some((o) => o !== "put" && mayTap(r.seat, o))).toBe(true);
      }
    const red = put(at(1), { u: "u5", k: "S", s: 6, p: "door", back: true });
    expect("no" in red ? red.no : [red.seat.back, nextSheet(red.seat, U, 7)]).toEqual([true, { u: "u5", k: "T", s: 7 }]);
    // Another unit of his, and he keeps what he had.
    const u6 = put(at(1), { u: "u6", k: "S", s: 2, p: "learn" });
    expect("no" in u6 ? u6.no : [u6.seat.u, u6.seat.had, u6.seat.tv]).toEqual(["u6", ["u5", "u6"], 2]);
  });
  test("what the paper can't say is refused in words", () => {
    expect(put(at(1), { u: "u5", k: "S", s: 11, p: "learn" })).toEqual({ no: "that skill is not in the unit" });
    expect(put(at(1), { u: "nope", k: "S", s: 1, p: "learn" })).toEqual({ no: "that unit has no sheets in the app" });
    expect(put(at(1), { u: "u5", k: "C", s: 0, p: "learn" })).toEqual({ no: "he can't be there with that sheet" });
    expect(put(at(1), { u: "u5", k: "S", s: 1, p: "desk" })).toEqual({ no: "which sheet does he get next?" });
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
    const wrong = (n: number, p: number) => Array.from({ length: n }, (_, i) => i + 1).filter(() => R() > p);
    const seen = new Set<string>();
    let taps = 0;
    let skills = 0;
    let most = 0;
    const units = [U[0]];
    for (let i = 0; i < 4000; i++) {
      let s = fresh();
      let n = 0;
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
          : s.p === "door" ? T(!s.back && !s.skip.includes(s.s) && R() < 0.05 ? "more" : "out")
          : s.p === "exam" ? T("in")
          : s.p === "hand" ? T("marks", { x: s.k === "C" ? wrong(10, 0.12) : wrong(s.k === "U" ? 10 : 5, 0.94) })
          : s.p === "repair" ? T("explained")
          : s.p === "back" ? T("sign2")
          : T("theoryback", { ty: [1] });
        const r = step(s, o, units, 7, s.since + 1);
        if ("no" in r) throw new Error(`stuck at ${s.p} with ${o.o}: ${r.no}`);
        seen.add(`${s.p}>${r.seat.p}`);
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
    expect(PLACES.filter((p) => ![...seen].some((x) => x.startsWith(`${p}>`)))).toEqual(["other"]);
    for (const x of ["room1>rescue", "room1>guided", "door>guided", "hand>red", "red>fix", "red>desk", "hand>repair", "hand>desk", "desk>door"]) expect(seen.has(x)).toBe(true);
    expect(taps / skills).toBeGreaterThan(7.5);
    expect(taps / skills).toBeLessThan(9.5);
    expect(most).toBeLessThan(260);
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
    const u05 = await putSheets(raw, "G7-U05", o.types ?? [2, 2, 2]);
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
    const rack = async () => raw.run(async (ctx) => Object.fromEntries((await ctx.db.query("sheetRack").collect()).map((r) => [`${r.k}${r.s || ""}`, r.have])));
    const steps = async (name: string) => raw.run(async (ctx) => (await ctx.db.query("sheetSteps").withIndex("by_sid", (q) => q.eq("sid", kids[name])).collect()).map(({ _id, _creationTime, sid: _s, at: _a, by: _b, u: _u, had: _h, ...x }) => ({ ...x, used: x.used.map((y) => `${y.k}${y.s || ""}`) })));
    const runs = async (name: string) => raw.run(async (ctx) => await ctx.db.query("sheetRuns").withIndex("by_sid", (q) => q.eq("sid", kids[name])).collect());
    const fill = async (n: number) => {
      await t.mutation(api.sheets.count, { items: [{ k: "C", s: 0 }, { k: "U", s: 0 }, ...[1, 2, 3].flatMap((s) => [{ k: "T", s }, { k: "P", s }])].map((x) => ({ u: u05, n, ...(x as { k: "T"; s: number }) })) });
    };
    return { raw, t, m, u05, kids, sign, seats, seat, tap, taps, rack, steps, runs, fill };
  }

  test("signed in he has a seat: at the desk, for the skill check; signed out it waits for him; nobody else is on the page", async () => {
    const { t, m, raw, kids, sign, seats, seat, taps } = await setup();
    expect([...(await seats()).keys()]).toEqual([]);
    await sign("Kumar");
    expect(await seat("Kumar")).toMatchObject({ here: true, p: "desk", k: "C", grade: 7, inAt: NOW, dry: NOW });
    await taps("Kumar", "give");
    min(10);
    await sign("Kumar", false);
    expect((await seats()).size).toBe(0);
    // Two days later he goes on with the check, and his minutes start now.
    vi.setSystemTime(new Date("2027-01-06T10:00:00Z"));
    await sign("Kumar");
    expect(await seat("Kumar")).toMatchObject({ p: "exam", k: "C", since: NOW });
    // Who isn't ticked has no seat; unticked in the middle of a class he leaves the page, ticked again he is back at his place.
    const other = await t.mutation(api.students.add, { name: "Other", grade: 7, term: 1 });
    await m.mutation(api.students.setPresent, { id: other, present: true });
    expect([...(await seats()).keys()]).toEqual(["Kumar"]);
    await t.mutation(api.sheets.setClass, { studentIds: [kids.Kumar], on: false });
    expect((await seats()).size).toBe(0);
    await t.mutation(api.sheets.setClass, { studentIds: [kids.Kumar], on: true });
    expect((await seat("Kumar")).p).toBe("exam");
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
    await taps("Kumar", "in");
    min(5);
    await t.mutation(api.sessions.end, {});
    expect((await seats()).size).toBe(0);
    const after = (await runs("Kumar"))[0].ev;
    expect(after.map((e) => e.o)).toEqual(["give", "home", "here", "in", "home"]);
    expect(after[4].at).toEqual(NOW);
  });

  test("Room 1's two chairs fill by themselves: First before Next; a signature, a student gone home, and the next one is in", async () => {
    const { sign, taps, seat, seats, m, kids, raw } = await setup({ names: ["Asha", "Bala", "Chitra", "Deepan"] });
    for (const n of ["Asha", "Bala", "Chitra", "Deepan"]) {
      await sign(n);
      await taps(n, "give", "in", ["marks", { x: [1, 2, 3] }], "give");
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
    await taps("Kumar", "give", "in", ["marks", { x: [1, 2, 3] }], "give");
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
    await expect(t.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "boxes", from: { ...from, p: "room1" } })).rejects.toThrow("Kumar is at the door of Hall 2 by now (Mala, 3 min ago).");
    await expect(t.mutation(api.halls.tap, { sid: kids.Raj, id: id(), o: "give" })).rejects.toThrow("Raj is not signed in.");
  });

  test("two phones in the same moment: a tap that is as true after the other one's counts; a minute later it is asked again", async () => {
    const { m, kids, sign, taps, seat, fill, rack } = await setup();
    await fill(5);
    min(1);
    for (const n of ["Kumar", "Raj"]) {
      await sign(n);
      await taps(n, "give", "in", ["marks", { x: [1, 2, 3] }], "give", "guided", "sign");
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
    await expect(m.mutation(api.halls.tap, { sid: kids.Raj, id: id(), o: "in", from: raj })).rejects.toThrow("Raj is writing the front side by now");
    // The desk sends him while the app does: nothing to say about it.
    await taps("Kumar", ["marks", { x: [] }], "give");
    const learn = at(await seat("Kumar"));
    await taps("Kumar", "theory");
    const room1 = await seat("Kumar");
    expect(room1.p).toBe("room1");
    await expect(m.mutation(api.halls.tap, { sid: kids.Kumar, id: id(), o: "send", from: { ...learn, p: "next" } })).resolves.toEqual({ ok: true });
    expect(await seat("Kumar")).toEqual(room1);
  });

  test("two teachers at one post: a phone says whom it has; the next one on a pad never takes him from somebody, a tapped name does; any tap on him ends it", async () => {
    const { t, m, kids, sign, taps, seat } = await setup();
    for (const n of ["Kumar", "Raj"]) {
      await sign(n);
      await taps(n, "give", "in");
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
    await taps("Raj", ["marks", { x: [1] }]);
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
    await taps("Kumar", "give", "in", ["marks", { x: [1, 2, 3] }], "give");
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

  test("the copies leave the racks with the taps, and the print list knows his next sheet, his pace and the signed skills", async () => {
    const { t, m, u05, sign, taps, rack, steps, fill, kids, seat } = await setup();
    await t.mutation(api.money.setup, { fee: 350, paper: 7, start: "today" });
    await fill(5);
    min(1);
    await sign("Kumar");
    await taps("Kumar", "give");
    expect(await rack()).toMatchObject({ C: 4, T1: 5 });
    expect(await steps("Kumar")).toEqual([{ day: "2027-01-04", k: "T", s: 1, used: ["C"] }]);
    // Skill 1 signed on the check: its theory sheet stays in the rack, Hall 2 gives him the practice sheet.
    await taps("Kumar", "in", ["marks", { x: [2, 3] }]);
    expect(await steps("Kumar")).toEqual([{ day: "2027-01-04", k: "P", s: 1, used: ["C"], skip: [1] }]);
    await taps("Kumar", "give", "out", "in", ["marks", { x: [] }], "give", "theory");
    expect(await rack()).toEqual({ C: 4, U: 5, T1: 5, P1: 4, T2: 4, P2: 5, T3: 5, P3: 5 });
    expect(await steps("Kumar")).toEqual([{ day: "2027-01-04", k: "P", s: 2, used: ["C", "P1", "T2"], skip: [1] }]);
    // The next list, by the shared rules: 6 when new + 2 from P2 on; there are only P2 T3 P3 and the test.
    const board = await t.query(api.sheets.print, {});
    expect(board.kids.find((k) => k.name === "Kumar")).toMatchObject({ at: { u: u05, k: "P", s: 2 }, skip: [1], pace: 6, done: true, day: "2027-01-04" });
    // Next class: two sheets more: his pace from there is what he really did.
    await sign("Kumar", false);
    vi.setSystemTime(new Date("2027-01-07T10:00:00Z"));
    await sign("Kumar");
    expect((await seat("Kumar")).p).toBe("room1"); // he stopped on the list Next, and a chair is free
    await taps("Kumar", "guided", "sign", "out", "in", ["marks", { x: [4] }], "sign2", "give");
    expect((await steps("Kumar"))[1]).toEqual({ day: "2027-01-07", k: "P", s: 3, n: 2, c: 1, used: ["P2", "T3"], skip: [1] });
    expect((await t.query(api.sheets.print, {})).kids.find((k) => k.name === "Kumar")!.pace).toBe(2);
    // Raj has had none: the list counts him from the check on, Kumar only what is left of his road.
    const lines = listOf(await t.query(api.sheets.print, {}));
    expect(lines.find((l) => l.k === "T" && l.s === 1)?.who).toEqual(["Asha", "Raj"]);
    expect(lines.find((l) => l.k === "P" && l.s === 3)?.who).toEqual(["Asha", "Kumar", "Raj"]);
    expect(kids.Raj).toBeTruthy();
    expect(m).toBeTruthy();
  });

  test("Undo takes a tap back whole: his place and minutes, his story, the copy; for two minutes, the last tap only", async () => {
    const { m, kids, sign, taps, seat, tap, rack, steps, runs, fill } = await setup();
    await fill(5);
    min(1);
    await sign("Kumar");
    await taps("Kumar", "give", "in", ["marks", { x: [1, 2, 3] }]);
    const undo = (name: string, tapped: string) => m.mutation(api.halls.undo, { sid: kids[name], tap: tapped, id: id() });
    /** Everything of his, without what a tap leaves behind on purpose. */
    const all = async () => {
      const { last: _l, ...s } = await seat("Kumar");
      return JSON.stringify([s, await rack(), await steps("Kumar"), await runs("Kumar")]);
    };
    // Every tap of a whole skill, one after the other: tapped, taken back = as before; tapped again it goes on.
    for (const [o, more] of [["give"], ["theory"], ["sign", { ask: 1 }], ["guided"], ["out"], ["in"], ["marks", { x: [2] }], ["explained"], ["sign2"], ["give"]] as [Tap["o"], Partial<Tap>?][]) {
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
    await expect(undo("Kumar", first)).rejects.toThrow("Kumar is signed, finishing his guided questions by now (Mala, just now). The desk can put him right.");
    min(4);
    await expect(undo("Kumar", second)).rejects.toThrow("Undo is for two minutes");
  });

  test("Undo after the app has sent somebody into the free chair: both stay where they are, the chairs right themselves", async () => {
    const { m, kids, sign, taps, seats, tap } = await setup({ names: ["Asha", "Bala", "Chitra"] });
    for (const n of ["Asha", "Bala", "Chitra"]) {
      await sign(n);
      await taps(n, "give", "in", ["marks", { x: [1, 2, 3] }], "give", "theory");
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
    expect(await rack()).toEqual({ C: 4, U: 5, T1: 4, P1: 4, T2: 4, P2: 5, T3: 5, P3: 5 });
    expect(await steps("Kumar")).toEqual([{ day: "2027-01-04", k: "P", s: 2, used: ["C", "T1", "P1", "T2"] }]);
    // No: skill 1 is what he holds. What lies after it goes back.
    const wrong = id();
    await tap("Kumar", "put", { put: { u: u05, k: "S", s: 1, p: "exam" }, id: wrong });
    expect(await rack()).toMatchObject({ T1: 4, P1: 4, T2: 5 });
    expect((await steps("Kumar"))[0]).toMatchObject({ k: "T", s: 2, used: ["C", "T1", "P1"] });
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

  test("a new version while he holds the old sheet: his answers stay the old ones; a sheet given now is the new one", async () => {
    const { raw, m, u05, sign, taps, seat } = await setup();
    await raw.run(async (ctx) => {
      // As a version comes in (convex/sheets.ts `takeOver`): its questions a row a skill.
      const { savePapers } = await import("../convex/lib/hallSeats");
      await savePapers(ctx as never, u05, 1, sheetsFor("G7-U05", plainPlan([2, 2, 2]), 1));
    });
    await sign("Kumar");
    await taps("Kumar", "give", "in", ["marks", { x: [1, 2, 3] }], "give");
    const one = await m.query(api.halls.paper, { u: u05, v: 1, k: "S", s: 1 });
    await raw.run(async (ctx) => {
      const { savePapers } = await import("../convex/lib/hallSeats");
      const row = (await ctx.db.query("sheetUnits").withIndex("by_unit", (q) => q.eq("unitId", u05)).first())!;
      await ctx.db.patch(row._id, { v: 2 });
      await savePapers(ctx as never, u05, 2, sheetsFor("G7-U05", plainPlan([2, 2, 2]), 2));
    });
    expect(await seat("Kumar")).toMatchObject({ tv: 1 });
    expect(await m.query(api.halls.paper, { u: u05, v: 1, k: "S", s: 1 })).toEqual(one);
    expect(await m.query(api.halls.paper, { u: u05, v: 2, k: "S", s: 1 })).not.toEqual(one);
    // A version nobody keeps any more: the one in use.
    expect(await m.query(api.halls.paper, { u: u05, v: 9, k: "S", s: 1 })).toEqual(await m.query(api.halls.paper, { u: u05, v: 2, k: "S", s: 1 }));
    expect(await taps("Kumar", "theory", "sign", "guided", "out")).toMatchObject({ tv: 1, pv: 2 });
    expect((await m.query(api.halls.paper, { u: u05, v: 2, k: "C", s: 0 }))?.k).toBe("C");
    expect((await m.query(api.halls.paper, { u: u05, v: 2, k: "U", s: 0 }))?.d).toHaveLength(10);
  });

  test("the story of a skill: who tapped, how often Room 1 sent him back, the first marks of each side, both signatures", async () => {
    const { sign, taps, runs, seat } = await setup();
    await sign("Kumar");
    await taps("Kumar", "give", "in", ["marks", { x: [1, 2, 3] }], "give", "theory", ["type", { t: 2, ask: 1 }], "raise", "sign", "guided", "out", "in", ["marks", { x: [1, 2, 5] }], ["theoryback", { ty: [2] }], "raise", "sign", "out", "in", ["marks", { x: [4] }], "explained", "sign2");
    const [c, s] = (await runs("Kumar")).sort((a, b) => a.at - b.at);
    expect(c).toMatchObject({ k: "C", x: [1, 2, 3], tries: 0 });
    expect(c.done).toBeGreaterThan(0);
    expect(s).toMatchObject({ k: "S", s: 1, v: 1, tries: 1, reds: 1, front: [1, 2, 5], back: [4] });
    expect(s.sig1! < s.sig2! && s.sig2 === s.done).toBe(true);
    expect(new Set(s.ev.map((e) => e.by ?? "the app"))).toEqual(new Set(["Mala", "the app"]));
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
    await expect(k.query(api.halls.paper, { u: u05, v: 1, k: "S", s: 1 })).rejects.toThrow();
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
    expect(await rack()).toMatchObject({ C: 5 });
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
