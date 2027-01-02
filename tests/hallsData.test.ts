// The Halls page's lists, words and buttons (src/hallsData.ts) and the desk's voice (src/hallDesk.ts), from made-up seats.
// (The rules themselves: tests/halls.test.ts; the page on five phones: tests/e2e/halls.e2e.ts.)
import { describe, expect, test } from "vitest";
import type { HallUnit } from "../convex/halls";
import { CHAIRS, hasWork, mayTap, moveTo, newSeat, PLACES, PLACES_ON, POSTS, postOf, step, waitsAt, type Place, type Post, type Seat, type Tap } from "../convex/lib/halls";
import { newcomers, room1Phrase } from "../src/hallDesk";
import {
  actsOf,
  againWords,
  autoPick,
  boardOf,
  columnOf,
  columnsOf,
  deskWords,
  dotsOf,
  dryMin,
  firstList,
  giveName,
  groupsOf,
  headline,
  heatOf,
  hisQs,
  lastWords,
  minShort,
  nextList,
  otherWords,
  played,
  putChoices,
  redByPost,
  seatOfRow,
  sheetLong,
  sheetNow,
  sheetShort,
  stateWords,
  tileWords,
  tryWords,
  turnsOf,
  typesIn,
  undoable,
  unitsForHim,
  withoutWork,
  type Row,
  type Waiting,
} from "../src/hallsData";

const MIN = 60_000;
const NOW = 1_800_000_000_000;
const unit = (code: string, over: Partial<HallUnit> = {}): HallUnit => ({ u: code, grade: 7, code, n: 3, mix: true, v: 1, order: 1000 + Number(code.slice(1)), ta: `அலகு ${code}`, skills: ["அ", "ஆ", "இ"], types: [2, 3, 1], ...over });
const U = [unit("U05"), unit("U06", { n: 2, mix: false, v: 2 })];
/** Somebody of Grade 7 on U05's skill 1, in this place for so many minutes. */
function him(name: string, p: Place, min = 0, over: Partial<Seat> = {}): Row {
  const at = NOW - min * MIN;
  // (Past his guided questions: signature 2 is there, unless `over` says no.)
  const g = !["learn", "next", "guided", "fix"].includes(p);
  const on: Partial<Seat> = p === "desk" ? { u: "U05", k: "S", s: 1, to: { u: "U05", k: "T", s: 2 }, had: ["U05"] } : { u: "U05", k: "S", s: 1, had: ["U05"], g, ...(g ? { g2: true } : {}) };
  const seat = moveTo({ ...newSeat(at), ...on, dry: undefined }, p, at, over);
  return { sid: `s-${name}`, name, grade: 7, here: true, ...seat, ...over } as unknown as Row;
}
/** He has finished his guided questions, and nobody has signed them. */
const unsigned: Partial<Seat> = { g: true, g2: undefined };
const names = (xs: readonly { name: string }[]) => xs.map((x) => x.name).join(" ");

describe("the lists", () => {
  test("a post's list by who came first; Room 1's by who was written up first, the one who was not there last", () => {
    const rows = [him("vimal", "learn", 3), him("Asha", "desk", 1), him("Kumar", "learn", 12), him("Bala", "hand", 2)];
    expect(groupsOf("hall1", rows).filter((g) => g.rows.length).map((g) => `${g.key}: ${names(g.rows)}`)).toEqual(["learn: Kumar vimal"]);
    const wait = [him("A", "first", 1, { q: 30 }), him("B", "first", 9, { q: 10, away: true }), him("C", "first", 2, { q: 20 }), him("D", "next", 1, { q: 5 })];
    expect([names(firstList(wait)), names(nextList(wait))]).toEqual(["C A B", "D"]);
    // The rooms' and Hall 2's lines are always there, somebody on them or not; only "Coming" comes and goes.
    expect(groupsOf("hall2", []).map((g) => [g.short, !!g.extra])).toEqual([["Table", false], ["Again", false], ["Exam", false], ["Coming", true]]);
    expect(groupsOf("room2", []).map((g) => g.short)).toEqual(["Here", "Writing"]);
    // Room 2 sees who stands at Hall 2's door too: a practice sheet given and not tapped.
    expect(names(groupsOf("room2", [him("X", "door", 9), him("Y", "exam", 1)])[1].rows)).toBe("Y X");
    // Hall 1: who waits for signature 2 stands on top, and in no other list of hers; on First for Room 1 he stays.
    const hall = [him("A", "first", 2), him("B", "first", 5, unsigned), him("C", "guided", 9), him("D", "guided", 7, unsigned), him("E", "next", 8), him("F", "learn", 1)];
    expect(groupsOf("hall1", hall).filter((g) => g.rows.length).map((g) => `${g.key}: ${names(g.rows)}`)).toEqual(["sign: D B", "learn: F", "guided: C E", "first: A"]);
    expect(names(firstList(hall))).toBe("B A");
    expect(names(groupsOf("hall2", hall).find((g) => g.key === "coming")!.rows)).toBe("C D");
  });

  test("the red numbers of the five posts are together everybody without work", () => {
    const rows = PLACES.map((p, i) => him(`N${i}`, p, i));
    const red = redByPost(rows);
    expect(Object.values(red).reduce((a, b) => a + b, 0)).toBe(withoutWork(rows).length);
    expect(red).toEqual({ desk: 1, hall1: 1, room1: 1, hall2: 3, room2: 1 });
    // Guided questions still open: he has work while he waits for Room 1.
    expect(redByPost([him("K", "first", 2, { g: false, dry: undefined })]).room1).toBe(0);
    // Signed by Room 1, finished with them: he waits for the Hall 1 teacher.
    expect(redByPost([him("K", "guided", 2, unsigned)])).toEqual({ desk: 0, hall1: 1, room1: 0, hall2: 0, room2: 0 });
    for (const r of rows) expect(!hasWork(r)).toBe(waitsAt(r) !== null);
  });

  test("the pad shows who has waited longest for this post; at the desk, first whoever can get a sheet", () => {
    const rows = [him("A", "desk", 1), him("B", "desk", 6), him("C", "repair", 2), him("D", "door", 4), him("E", "red", 1), him("F", "learn", 40)];
    const next = (post: (typeof POSTS)[number], list: Row[], me = "Mala") => autoPick(post, list, U, me, NOW)?.name ?? null;
    expect(POSTS.map((p) => next(p, rows))).toEqual(["B", null, null, "D", null]);
    // B has finished everything there is: he is not in A's way.
    const done = [rows[0], him("B", "desk", 6, { k: "M", s: 0, to: undefined, had: ["U05", "U06"] })];
    expect(next("desk", done)).toBe("A");
    expect(next("desk", [done[1]])).toBe("B");
    expect(next("room1", [him("A", "room1", 1), him("B", "room1", 3)])).toBe("B");
    // Hall 1: signature 2 and the rescue table, the longest first; on First with it he is Room 1's alone.
    expect([next("hall1", [him("A", "first", 3, unsigned), him("B", "rescue", 2), him("C", "first", 9), him("D", "next", 30)]), next("hall1", [him("A", "guided", 3, unsigned), him("B", "rescue", 5)]), next("hall1", [him("C", "first", 9)])]).toEqual(["A", "B", null]);
    // Two teachers correct in Room 2: whom Cora has in front of her is not Hari's next one, for four minutes at most.
    const with_ = (r: Row, by: string, min: number): Row => ({ ...r, held: { by, at: NOW - min * MIN } }) as Row;
    const three = [with_(him("A", "hand", 5), "Cora", 1), him("B", "hand", 4), with_(him("C", "hand", 3), "Hari", 1)];
    expect([next("room2", three, "Cora"), next("room2", three, "Hari"), next("room2", three, "Eva")]).toEqual(["A", "B", "B"]);
    expect(next("room2", [three[0]], "Hari")).toBeNull(); // the only paper is hers
    expect(next("room2", [with_(him("A", "hand", 5), "Cora", 5)], "Hari")).toBe("A"); // forgotten
  });
});

describe("the pad's two buttons", () => {
  test("whatever his place, at every post: a button never does what the rules refuse, and somewhere there is one that moves him on", () => {
    for (const p of PLACES) {
      for (const k of ["S", "M"] as const) {
        if (p !== "desk" && p !== "other" && !PLACES_ON[k].includes(p) && p !== "room1") continue;
        if (k !== "S" && p === "room1") continue;
        const r = him("K", p, 3, { k, s: k === "S" ? 1 : 0, ...(p === "desk" || p === "other" ? { to: { u: "U05", k: "T", s: 2 } } : {}) });
        let on = false;
        for (const post of POSTS) {
          // (In Room 2 the first correction is the Correction page's.)
          if (post === "room2" && p === "hand") expect(actsOf(post, r, [r], U).main).toMatchObject({ correct: true });
          const { main, alt } = actsOf(post, r, [r], U);
          for (const a of [main, alt]) {
            if (!a) continue;
            expect(a.label.length, `${post} ${p}`).toBeGreaterThan(0);
            if (a.o) expect(mayTap(seatOfRow(r), a.o), `${post}: ${a.o} while ${p}`).toBe(true);
            // The place in the button's colour is the one the rules send him to.
            if (a.to && a.o) {
              const out = step(seatOfRow(r), { o: a.o }, U, 7, NOW);
              expect("seat" in out && columnOf(out.seat), `${post}: ${a.o} while ${p} goes to`).toBe(a.to);
            }
            // (At the desk, who is at his practice sheet goes on writing in Hall 2: his next tap is in Room 2.)
            if (a.go) expect([a.go, a.go !== post]).toEqual([post === "desk" && p === "exam" ? "hall2" : postOf(p), true]);
          }
          if (post === postOf(p) && (main?.o || main?.say || main?.correct)) on = true;
        }
        expect(on, `${p} on ${k} has a button at ${postOf(p)}`).toBe(true);
      }
    }
  });

  test("the desk: the next sheet by its name, where it is given, and what to do when there is none", () => {
    const at = (r: Row, rows: Row[] = [r]) => {
      const { main, alt } = actsOf("desk", r, rows, U);
      return [main?.label ?? null, main?.sub ?? null, alt?.label ?? null];
    };
    expect(at(him("K", "desk"))).toEqual(["Give 7·05·2 T", "ஆ", "Other work"]);
    // The Mixed sheet is in Hall 2's rack.
    expect(at(him("K", "desk", 0, { s: 3, to: { u: "U05", k: "M", s: 0 } }))).toEqual(["To Hall 2: 7·05 Mixed", "the unit's last sheet", "Other work"]);
    // The unit is finished: the next one's first theory sheet.
    expect(at(him("K", "desk", 0, { k: "M", s: 0, to: undefined, had: ["U05"] }))).toEqual(["Give 7·06·1 T", "அ", "Other work"]);
    // Nothing left: the big button is the other work, and nothing is asked of her afterwards.
    const done = { k: "M" as const, s: 0, to: undefined, had: ["U05", "U06"] };
    expect(at(him("K", "desk", 0, done))).toEqual(["Other work", "no sheet left for him in the app", null]);
    expect(at(him("K", "other", 0, done))).toEqual([null, null, null]);
    // Three and more at the desk: all at once.
    const three = [him("A", "desk"), him("B", "desk"), him("C", "desk")];
    expect(at(three[0], three)[2]).toBe("All 3 given");
    // One of them has nothing left: he is not counted.
    expect(at(three[0], [three[0], three[1], him("C", "desk", 0, done)])[2]).toBe("Other work");
    expect(giveName({ u: "U06", k: "T", s: 1 }, U)).toBe("7·06·1 T");
    // He stopped in the middle of his practice sheet last time: she sends him where he writes.
    expect([at(him("K", "exam")), at(him("K", "hand"))]).toEqual([["Hall 2 ›", "he goes on writing there", null], ["Room 2 ›", "his next tap is there", null]]);
  });

  test("Hall 1 signs the guided questions; the desk only says that he has finished them", () => {
    const at = (post: "desk" | "hall1" | "room1", p: Place, over: Partial<Seat> = {}) => {
      const { main, alt } = actsOf(post, him("K", p, 1, over), [], U);
      return [main && `${main.label} · ${main.sub}`, alt?.label ?? null];
    };
    expect(at("hall1", "learn")).toEqual(["Theory is done · he raised his sheet", "Signature 2"]);
    expect(at("hall1", "next")).toEqual(["Signature 2 · his guided questions are right", "Into Room 1"]);
    expect(at("hall1", "guided")).toEqual(["Signature 2 · to Hall 2", null]);
    expect(at("hall1", "guided", unsigned)).toEqual(["Signature 2 · to Hall 2", "Still mistakes"]);
    expect(at("hall1", "first", unsigned)).toEqual(["Signature 2 · his guided questions are right", "Still mistakes"]);
    expect(at("hall1", "first", { g: false, g2: undefined })).toEqual(["Signature 2 · his guided questions are right", "Into Room 1"]);
    expect(at("hall1", "first")).toEqual(["Into Room 1 now · before the others", null]);
    expect(at("hall1", "fix")).toEqual(["Raised again · he is First for Room 1", "Signature 2"]);
    expect(at("hall1", "fix", { g: true, g2: true })).toEqual(["Raised again · he is First for Room 1", null]);
    expect(at("hall1", "rescue")).toEqual(["Sat with him · he does one alone now", "Raised again"]);
    // The manager signs nothing.
    expect(at("desk", "learn")).toEqual(["Theory is done · he raised his sheet", "Guided too"]);
    expect(at("desk", "next")).toEqual(["Guided questions done · Hall 1 signs them", "Into Room 1"]);
    expect(at("desk", "guided")).toEqual(["Guided questions done · Hall 1 signs them", null]);
    expect(at("desk", "guided", unsigned)).toEqual(["Hall 1 › · his next tap is there", null]);
    expect(at("desk", "first", { g: false, g2: undefined })).toEqual(["Into Room 1 now · before the others", "Guided done"]);
    expect(at("desk", "first", unsigned)).toEqual(["Into Room 1 now · before the others", null]);
    // Room 1 says where he goes from there.
    expect([at("room1", "room1")[0], at("room1", "room1", unsigned)[0], at("room1", "room1", { g: false, g2: undefined })[0]]).toEqual(["Signature 1 · to Hall 2", "Signature 1 · then signature 2 in Hall 1", "Signature 1 · first his guided questions"]);
    for (const p of PLACES) expect([actsOf("desk", him("K", p, 1, unsigned), [], U), actsOf("room2", him("K", p, 1, unsigned), [], U)].flatMap((x) => [x.main?.o, x.alt?.o])).not.toContain("checked");
  });

  test("Hall 2: one sheet for the other, then the wrong ones explained, done again, signed", () => {
    const at = (p: Place, over: Partial<Seat> = {}) => {
      const { main, alt } = actsOf("hall2", him("K", p, 1, over), [], U);
      return [main && `${main.label} · ${main.sub}`, alt?.label ?? null];
    };
    expect(at("door")).toEqual(["Give 7·05·1 P · both signatures are there", "No signature 2"]);
    expect(at("guided")).toEqual(["Give 7·05·1 P · both signatures are there", null]); // (nobody tapped signature 2, and she sees it)
    expect(at("door", { back: true })).toEqual(["His sheet given back · his wrong ones again, alone", null]);
    expect(at("repair")).toEqual(["Explained · he does them again", "Signed"]);
    expect(at("back")).toEqual(["Practice sheet signed · to the desk", null]);
    expect(at("red")).toEqual(["Theory sheet back · Hall 1 and Room 1 again", null]);
    expect(at("exam")).toEqual(["Room 2 › · his next tap is there", null]);
    // The Mixed sheet: no guided questions, no signature 2, and it ends the unit.
    expect(at("door", { k: "M", s: 0 })).toEqual(["Give 7·05 Mixed · alone, like an exam", null]);
    expect(at("back", { k: "M", s: 0 })).toEqual(["Mixed sheet signed · the unit is finished", null]);
  });

  test("Room 2: his sheet opens on the Correction page; the second time, after a red sheet, what is still wrong is tapped here", () => {
    const at = (r: Row) => {
      const { main, alt } = actsOf("room2", r, [], U);
      return [main?.label, main?.sub, main?.o ?? null, alt?.label];
    };
    expect(at(him("K", "hand"))).toEqual(["Correct ›", "7·05·1 P", null, "Not here yet"]);
    expect(at(him("K", "hand", 0, { k: "M", s: 0 }))).toEqual(["Correct ›", "7·05 Mixed", null, "Not here yet"]);
    expect(at(him("K", "hand", 0, { back: true, x: [3, 5] }))).toEqual(["Save", undefined, "marks", "Not here yet"]);
    expect([againWords([]), againWords([3])].map((w) => Object.values(w).join(" | "))).toEqual(["All right now | to the desk | green | desk", "1 still wrong | to Hall 2 | amber | hall2"]);
    // His questions: the wrong ones; nobody said which (put right from the paper) = the whole sheet's. Their Types, for the red sheet.
    const qs = [{ q: 3, ty: "Type 1", t: [1] }, { q: 4, ty: "Type 2", t: [2] }, { q: 5, ty: "Types 1, 2", t: [1, 2] }];
    expect([hisQs({ x: [5, 3] }, qs).map((q) => q.q), hisQs({ x: [] }, qs).map((q) => q.q)]).toEqual([[3, 5], [3, 4, 5]]);
    expect([typesIn(qs, [4]), typesIn(qs, [5, 4]), typesIn(qs, [])]).toEqual([[2], [1, 2], []]);
  });
});

describe("the desk's board: the whole class in one view", () => {
  /** Who stands where on the board: "post line,col name" (a free chair: "-"). */
  const where = (rows: Row[], most: number) =>
    boardOf(rows, most)
      .spots.map((x) => `${x.post} ${x.line},${x.col} ${x.r?.name ?? "-"}`)
      .sort();

  test("every name under the post that has him; who has no work on top, the longest first; Room 1: its chairs, then First", () => {
    const rows = [him("Asha", "desk", 1), him("Bala", "learn", 30), him("Chitra", "learn", 4), him("Deepa", "guided", 6, unsigned), him("Esa", "room1", 3), him("Fazil", "first", 2, { q: 5 }), him("Gopi", "exam", 7), him("Hari", "door", 2), him("Ira", "hand", 1)];
    const c = columnsOf(rows);
    expect(Object.fromEntries(POSTS.map((p) => [p, c[p].map((r) => r?.name ?? "-").join(" ")]))).toEqual({
      desk: "Asha",
      // Deepa waits for signature 2: she is on top, above who learns, the longest learner first.
      hall1: "Deepa Bala Chitra",
      room1: "Esa - Fazil",
      // Who writes sits in Hall 2; Room 2 only waits for him.
      hall2: "Hari Gopi",
      room2: "Ira",
    });
    expect(columnOf({ p: "exam" })).toBe("hall2");
    for (const p of PLACES) if (p !== "exam") expect(columnOf({ p })).toBe(postOf(p));
    // Nobody lost, nobody twice.
    expect(boardOf(rows, 8).spots.filter((x) => x.r).map((x) => x.r!.name).sort()).toEqual(rows.map((r) => r.name).sort());
  });

  test("the columns hang from the heads; a column longer than the phone's room goes on below, over the free width, on its own ground", () => {
    const few = [him("A", "desk"), him("B", "learn", 2)];
    const b = boardOf(few, 6);
    // Two lines at least: Room 1's two chairs are always there.
    expect([b.lines, where(few, 6)]).toEqual([CHAIRS, ["desk 0,0 A", "hall1 0,1 B", "room1 0,2 -", "room1 1,2 -"]]);
    expect(b.grounds.map((g) => `${g.post} ${g.col}+${g.w} ${g.line}+${g.h}`)).toEqual(POSTS.map((p, i) => `${p} ${i}+1 0+2`));
    // The start of a class: fifteen in Hall 1, room for six lines. Not fifteen lines: the rest goes on below, five a line.
    const start = Array.from({ length: 15 }, (_, i) => him(`N${String(i).padStart(2, "0")}`, "learn", 20 - i));
    const s = boardOf(start, 6);
    expect(s.lines).toBeLessThanOrEqual(6);
    expect(s.spots.length).toBe(15 + CHAIRS);
    const below = s.grounds.filter((g) => g.line >= s.grounds[0].h);
    expect(below.length).toBeGreaterThan(0);
    for (const g of below) expect([g.post, g.h, g.w <= POSTS.length]).toEqual(["hall1", 1, true]);
    // No two names on one place, and every name on a ground of its own post.
    const seen = new Set(s.spots.map((x) => `${x.line},${x.col}`));
    expect(seen.size).toBe(s.spots.length);
    for (const x of s.spots) expect(s.grounds.some((g) => g.post === x.post && x.col >= g.col && x.col < g.col + g.w && x.line >= g.line && x.line < g.line + g.h), `${x.r?.name}`).toBe(true);
    // A line that isn't full stays under its own column (Hall 1 = column 1).
    const three = boardOf(Array.from({ length: 6 }, (_, i) => him(`M${i}`, "learn", i)), 4);
    expect(three.grounds.filter((g) => g.line >= three.grounds[0].h).map((g) => [g.col, g.w])).toEqual([[0, 3]]);
    // Room enough: nothing is spread.
    expect(boardOf(start, 20).lines).toBe(15);
  });

  test("red by the minutes without work: just begun, 2 minutes, 5; the small class on a teacher's page the same", () => {
    const d = (min: number | null) => ({ ...him("K", "desk"), dry: min === null ? undefined : NOW - min * MIN }) as Row;
    expect([null, 0, 1, 2, 4, 5, 30].map((m) => heatOf(d(m), NOW))).toEqual([0, 1, 1, 2, 2, 3, 3]);
    const rows = [d(6), { ...d(1), sid: "s-L", name: "L" } as Row, him("Bala", "learn", 30), him("Esa", "room1", 3)];
    const dots = dotsOf(rows, NOW);
    // The reddest first; a free chair is no dot.
    expect(dots).toEqual({ desk: [3, 1], hall1: [0], room1: [0], hall2: [], room2: [] });
  });

  test("whose turn for Room 1: First before Next, who was called and not there has none", () => {
    const rows = [him("A", "next", 1, { q: 1 }), him("B", "first", 3, { q: 20 }), him("C", "first", 1, { q: 10 }), him("D", "first", 9, { q: 5, away: true }), him("E", "learn")];
    expect([...turnsOf(rows)].map(([sid, n]) => `${sid}:${n}`)).toEqual(["s-C:1", "s-B:2", "s-A:3"]);
  });

  test("under his name: his sheet, or in a word what he waits for", () => {
    const w = (r: Row, post: Post = "desk") => tileWords(r, post, U);
    // At the desk: the sheet he gets, so she takes it from the rack first.
    expect(w(him("K", "desk"))).toBe("T2");
    expect(tileWords(him("K", "desk"), "desk", [])).toBe("no sheet");
    expect([w(him("K", "learn")), w(him("K", "hand"), "room2"), w(him("K", "learn", 0, { k: "M", s: 0 }))]).toEqual(["T1", "P1", "Mix"]);
    expect([w(him("K", "guided", 0, unsigned)), w(him("K", "guided", 0, unsigned), "hall2")]).toEqual(["sign 2", "coming"]);
    expect([w(him("K", "rescue")), w(him("K", "red")), w(him("K", "back"))]).toEqual(["rescue", "RED", "again"]);
    expect([w(him("K", "fix", 0, { ty: [2, 3] })), w(him("K", "repair", 0, { x: [3, 5] }), "room2")]).toEqual(["Type 2·3", "2 ✗"]);
    expect([w(him("K", "door"), "hall2"), w(him("K", "door", 0, { back: true }), "hall2"), w(him("K", "exam"), "hall2")]).toEqual(["give T1", "sheet back", "P1 writes"]);
    expect([w(him("K", "next"), "hall1"), w(him("K", "first"), "hall1")]).toEqual(["T1 guided", "Room 1"]);
    // Short enough for a name on the board of a 320 px phone.
    for (const p of PLACES) for (const post of POSTS) expect(w(him("K", p), post).length, `${p} at ${post}`).toBeLessThanOrEqual(16);
  });
});

describe("in words", () => {
  test("his sheet, his place, his minutes", () => {
    const k = him("K", "exam", 7);
    expect([sheetShort(k), sheetLong(k, U), stateWords(k, NOW)]).toEqual(["P1", "7·05·1 P", "writing his practice sheet · 7 min"]);
    const m = him("K", "exam", 7, { k: "M", s: 0 });
    expect([sheetShort(m), sheetLong(m, U), stateWords(m, NOW)]).toEqual(["Mixed", "7·05 Mixed", "writing the Mixed sheet · 7 min"]);
    expect(stateWords(him("K", "exam", 0, { back: true }), NOW)).toBe("writing his wrong questions again, alone · just now");
    expect(stateWords(him("K", "door", 4), NOW)).toBe("at the door of Hall 2 · 4 min without work");
    expect(stateWords(him("K", "fix", 2, { ty: [2, 3] }), NOW)).toBe("repairing Type 2 and 3 · 2 min");
    expect(stateWords(him("K", "first", 2, { away: true }), NOW)).toBe("called to Room 1, and he was not there · 2 min without work");
    expect(stateWords(him("K", "first", 2, unsigned), NOW)).toBe("waiting for signature 2 and Room 1 · 2 min without work");
    expect([stateWords(him("K", "guided", 2), NOW), stateWords(him("K", "guided", 2, unsigned), NOW)]).toEqual(["signed by Room 1, at his guided questions · 2 min", "waiting for signature 2 in Hall 1 · 2 min without work"]);
    expect([dryMin(k, NOW), dryMin(him("K", "red", 3), NOW), minShort(0), minShort(12)]).toEqual([null, 3, "now", "12m"]);
    expect([0, 1, 2, 3].map(tryWords)).toEqual(["first try", "2nd try", "3rd try", "4th try"]);
    // What he brings to the desk.
    expect(deskWords(him("K", "desk"), U)).toBe("7·05·1 ✓");
    expect(deskWords(him("K", "desk", 0, { s: 0, to: { u: "U05", k: "T", s: 1 } }), U)).toBe("new");
    expect(deskWords(him("K", "desk", 0, { s: 3, to: { u: "U05", k: "M", s: 0 } }), U)).toBe("7·05·3 ✓");
    expect(deskWords(him("K", "desk", 0, { k: "M", s: 0, to: undefined }), U)).toBe("7·05 finished");
    expect(deskWords(him("K", "desk", 0, { u: "U06", s: 2, to: undefined }), U)).toBe("7·06 finished"); // it has no Mixed sheet
    const seat = seatOfRow(him("K", "door"));
    expect(lastWords("Raj", "sign", seat)).toBe("Raj: signature 1 · at the door of Hall 2");
    expect([undoable(NOW - 119_000, NOW), undoable(NOW - 121_000, NOW)]).toEqual([true, false]);
  });

  test("the line under the posts: the number that matters, or the move the SOP asks for", () => {
    const say = (post: (typeof POSTS)[number], ...rows: Row[]) => {
      const h = headline(post, rows, NOW);
      return `${h.text}${h.red ? " (red)" : ""}${h.go ? ` → ${h.go}` : ""}`;
    };
    expect(say("desk")).toBe("Nobody is signed in");
    expect(say("desk", him("A", "learn", 3))).toBe("All 1 have work");
    expect(say("desk", him("A", "learn", 3), him("B", "repair", 4), him("C", "desk", 1))).toBe("2 without work · B 4 min, Hall 2 (red)");
    expect(say("hall1", him("A", "learn", 21), him("B", "learn", 3))).toBe("A has learned for 21 min: go and look");
    // Signature 2: her own line first; whoever has nobody in front of her helps there.
    const raised = him("C", "guided", 2, unsigned);
    expect(say("desk", raised)).toBe("1 without work · C 2 min, Hall 1 (red)");
    expect([say("hall1", him("A", "learn", 21), raised), say("hall1", raised, him("B", "first", 1, unsigned))]).toEqual(["C waits for signature 2 · 2 min (red)", "C and 1 more wait for signature 2 · 2 min (red)"]);
    // Under two minutes: no number yet, no red.
    expect(say("hall1", him("C", "guided", 1, unsigned))).toBe("C waits for signature 2 · 1 min");
    expect([say("room1", raised), say("hall2", raised), say("room2", raised, him("D", "exam", 1))]).toEqual(Array(3).fill("1 waits for signature 2: help there → hall1"));
    // (Not for one who has raised his sheet this moment; not from a room with somebody in it, nor out of an exam.)
    expect(say("room2", him("C", "guided", 0, unsigned), him("D", "exam", 1))).toBe("1 still writing: tap his name when he comes in");
    expect([say("room2", raised, him("D", "hand", 1)), say("hall2", raised, him("D", "exam", 1))]).toEqual(["1 paper waits", "1 in the exam: quiet"]);
    expect(say("hall2", him("C", "guided", 2))).toBe("They come in a minute");
    expect(say("room1")).toBe("Nobody waits: walk in Hall 1 → hall1");
    expect(say("room1", him("A", "room1", 1), him("B", "next", 1))).toBe("1 more waits");
    // Two papers in Room 2 and nobody at her door: she corrects too. And the other way round.
    expect(say("hall2", him("A", "hand", 1), him("B", "hand", 1))).toBe("2 papers wait in Room 2: correct too → room2");
    // Nobody to help in Hall 1 nor in Room 1: three correct, not one.
    expect([say("hall1", him("A", "hand", 1), him("B", "hand", 1)), say("room1", him("A", "hand", 1), him("B", "hand", 1))]).toEqual(["2 papers wait in Room 2: correct too → room2", "2 papers wait in Room 2: correct too → room2"]);
    expect(say("room1", him("A", "hand", 1), him("B", "hand", 1), him("C", "learn", 1))).toBe("Nobody waits: walk in Hall 1 → hall1");
    expect(say("room2", him("A", "door", 1), him("B", "repair", 1))).toBe("2 wait at the door of Hall 2: help there → hall2");
    expect(say("room2", him("A", "exam", 1))).toBe("1 still writing: tap his name when he comes in");
    expect(say("room2", him("A", "hand", 1), him("B", "exam", 1))).toBe("1 paper waits · 1 still writing");
    expect(say("hall2", him("A", "learn", 1))).toBe("Nobody here yet: help in Hall 1 → hall1");
    expect(say("room2")).toBe("No paper yet: help in Hall 1 → hall1");
  });
});

describe("Put him right", () => {
  test("every choice on every sheet is one the rules take, and brings him where it says", () => {
    const seat = seatOfRow(him("K", "learn"));
    for (const x of [{ k: "T" as const, s: 1 }, { k: "T" as const, s: 2 }, { k: "P" as const, s: 3 }, { k: "M" as const, s: 0 }]) {
      for (const back of [false, true]) {
        for (const c of putChoices(U[0], x, back)) {
          const out = step(seat, { o: "put", put: c.put }, U, 7, NOW);
          if ("no" in out) throw new Error(`${x.k}${x.s} "${c.label}": ${out.no}`);
          expect([c.label, out.seat.p, out.seat.s, out.seat.back]).toEqual([c.label, c.put.p, c.put.s, !!c.put.back]);
        }
      }
    }
    // All right on the last skill: the Mixed sheet, or the unit is finished where there is none.
    const last = (u: HallUnit, s: number) => putChoices(u, { k: "P", s }, false).at(-1)!;
    expect([last(U[0], 3).put.to, last(U[0], 1).put.to, last(U[1], 2).put.to]).toEqual([{ u: "U05", k: "M", s: 0 }, { u: "U05", k: "T", s: 2 }, undefined]);
    expect([last(U[0], 3).label, last(U[1], 2).label]).toEqual(["All right, or signed: his next sheet", "All right, or signed: the unit is finished"]);
    const end = step(seat, { o: "put", put: last(U[1], 2).put }, U, 7, NOW);
    expect("no" in end ? end.no : [end.seat.p, end.seat.to]).toEqual(["desk", undefined]);
    // The theory sheet's two signatures, each as it stands there; after a red sheet signature 2 is no question.
    const on = (back: boolean) => putChoices(U[0], { k: "T", s: 1 }, back).map((c) => {
      const out = step(seat, { o: "put", put: c.put }, U, 7, NOW);
      return "no" in out ? out.no : `${c.label}: ${out.seat.p}${out.seat.g2 ? " 2" : ""}`;
    });
    expect(on(false)).toEqual(["He has not got it yet: desk", "Learning it: learn", "At the guided questions (Next): next", "Guided questions done, no signature (First): first", "Signature 2: waits for Room 1 (First): first 2", "Repairs a circled Type: fix", "At the rescue table: rescue", "Signature 1, no signature 2 yet: guided", "Both signatures: to Hall 2: door 2"]);
    expect(on(true)).toEqual(["He has not got it yet: desk", "Learning it: learn 2", "Waits for Room 1 (First): first 2", "Repairs a circled Type: fix 2", "At the rescue table: rescue 2", "Both signatures: to Hall 2: door 2"]);
  });

  test("his page opens on the sheet he holds, else on the one he gets next; his grade's units, and the one he is in", () => {
    expect(sheetNow(him("K", "exam"), U, 7)).toEqual({ u: "U05", k: "P", s: 1 });
    expect(sheetNow(him("K", "desk"), U, 7)).toEqual({ u: "U05", k: "T", s: 2 });
    expect(sheetNow(null, U, 7)).toEqual({ u: "U05", k: "T", s: 1 });
    // He has finished everything there is: his last sheet.
    expect(sheetNow(him("K", "desk", 0, { u: "U06", s: 2, to: undefined, had: ["U05", "U06"] }), U, 7)).toEqual({ u: "U06", k: "P", s: 2 });
    expect(sheetNow(him("K", "desk", 0, { k: "M", s: 0, to: undefined, had: ["U05", "U06"] }), U, 7)).toEqual({ u: "U05", k: "M", s: 0 });
    expect(sheetNow(null, [], 7)).toBeNull();
    const many = [...U, unit("U01", { u: "g8", grade: 8 }), unit("U01", { u: "ol", grade: 12 })];
    expect(unitsForHim(null, many, 11).map((x) => x.u)).toEqual(["ol"]);
    expect(unitsForHim(him("K", "learn"), many, 8).map((x) => x.u)).toEqual(["U05", "g8"]);
    const out = (seat: Row | null, grade = 7) => otherWords({ sid: "x", name: "X", grade, seat }, U);
    expect([out(null), out(null, 9), out(him("X", "repair")), out(him("X", "desk")), out(him("X", "desk", 0, { s: 3, to: { u: "U05", k: "M", s: 0 } })), out(him("X", "desk", 0, { k: "M", s: 0, to: undefined, had: ["U05", "U06"] }))]).toEqual(["new", "no sheets", "P1", "T2", "Mixed", "done"]);
  });
});

describe("taps on their way", () => {
  const w = (id: string, r: Row, tap: Tap, min = 0): Waiting => ({ id, sid: r.sid, at: NOW + min * MIN, name: r.name, tap, from: { p: r.p, since: r.since, k: r.k, s: r.s } });

  test("shown at once, one on the other, by the server's own rules; one the server has already is not played twice", () => {
    const k = him("K", "learn", 10);
    const b = him("B", "learn", 5);
    const now = played([b, k], [w("t1", k, { o: "theory" }), w("t2", k, { o: "guided" }, 2)], U, "Mala");
    expect(now.map((r) => [r.name, r.p])).toEqual([["B", "learn"], ["K", "first"]]);
    expect(now[1]).toMatchObject({ dry: NOW + 2 * MIN, q: NOW + 2 * MIN, last: { id: "t2", o: "guided", by: "Mala" }, name: "K", sid: k.sid });
    expect(k.p).toBe("learn"); // what the server sent stays as it was
    const there = { ...now[1], last: { ...now[1].last!, id: "t1" } } as Row;
    expect(played([{ ...k, p: "next", last: { id: "t1", o: "theory", at: NOW, by: "Mala" } } as Row], [w("t1", k, { o: "theory" })], U, "Mala")[0].p).toBe("next");
    expect(there.p).toBe("first");
    // One that no longer fits is left out: the server will say why.
    expect(played([{ ...k, p: "rescue" } as Row], [w("t1", k, { o: "theory" })], U, "Mala")[0].p).toBe("rescue");
    // A field his seat no longer has is gone too.
    const sat = him("R", "room1", 1, { ask: 1, lane: "first" });
    expect(played([sat], [w("t3", sat, { o: "sign", ask: 1 })], U, "Mala")[0]).toMatchObject({ p: "door", asked: [1] });
    expect(played([sat], [w("t3", sat, { o: "sign", ask: 1 })], U, "Mala")[0].ask).toBeUndefined();
  });

  test("Undo before the first tap has even gone: he is where he was", () => {
    const k = him("K", "learn", 10);
    const undo: Waiting = { id: "u1", sid: k.sid, at: NOW, name: "K", undo: "t1", before: k };
    expect(played([k], [w("t1", k, { o: "theory" }), undo], U, "Mala")[0]).toEqual(k);
    // Somebody else's tap: nothing to show before the server answers.
    const later = { ...k, p: "next", last: { id: "t9", o: "theory", at: NOW, by: "Hema" } } as Row;
    expect(played([later], [{ ...undo, undo: "t9", before: undefined }], U, "Mala")[0].p).toBe("next");
  });
});

describe("the desk's voice", () => {
  test("a name is said when he comes in, never twice for one stay; at the first look only who came this minute", () => {
    const k = { sid: "k", since: NOW - 60_000, name: "Kumar" };
    const m = { sid: "m", since: NOW - 5_000, name: "Mala" };
    const a = newcomers(null, [k], NOW);
    expect(a.names).toEqual([]); // he sits there already
    const b = newcomers(a.seen, [k, m], NOW);
    expect(b.names).toEqual(["Mala"]);
    expect(newcomers(b.seen, [k, m], NOW).names).toEqual([]);
    // Called while this phone did not speak yet, a moment ago: said now.
    expect(newcomers(null, [k, m], NOW).names).toEqual(["Mala"]);
    // Out and in again: a new stay, said again.
    expect(newcomers(newcomers(b.seen, [m], NOW).seen, [m, { ...k, since: NOW }], NOW).names).toEqual(["Kumar"]);
    expect([room1Phrase(["Kumar"]), room1Phrase(["Kumar", "Mala"])]).toEqual(["Kumar, Room 1.", "Kumar and Mala, Room 1."]);
  });
});
