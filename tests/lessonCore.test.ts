// A skill's lesson, the pure part (4 Dec 2026): a line's words for the voice, the aligner and the screen; the pattern
// machine's states step by step; his answers; and THE check (lib/lessons.ts lessonProblem) that the app and the chat's
// tool share. Made-up lines and numbers only (the repo is public).
import { describe, expect, test } from "vitest";
import { applyPatch, askStateOf, blanksIn, columnsOf, EMPTY_PATTERN, exprOf, fillBlanks, judge, missOf, numberOf, padKeys, parseLine, sameAnswer, statesOf, type Script, type Step } from "../convex/lib/lessonCore";
import { hashesOf, isMp3, lessonCounts, lessonProblem, lineHash, LESSON_VOICE, timesProblem } from "../convex/lib/lessons";

describe("a line's words", () => {
  test("tags are for the voice only; a group shows its left side and says its right side", () => {
    const p = parseLine("[curious] The rule is {4n − 1|four en minus one}, right?");
    expect(p.voiced).toBe("[curious] The rule is four en minus one, right?");
    expect(p.spoken).toBe("The rule is four en minus one, right?");
    expect(p.words).toEqual(["The", "rule", "is", "four", "en", "minus", "one,", "right?"]);
    // The comma glued to the group stays with it on the screen, and the piece lights from "four" to "one,".
    expect(p.pieces).toEqual([
      { t: "The", a: 0, b: 0 },
      { t: "rule", a: 1, b: 1 },
      { t: "is", a: 2, b: 2 },
      { t: "4n − 1,", a: 3, b: 6 },
      { t: "right?", a: 7, b: 7 },
    ]);
  });

  test("a piece shown but not said lights with the next one said; a word said but not shown lights nothing", () => {
    const p = parseLine("{T₅ = 23|} so {|well} done");
    expect(p.words).toEqual(["so", "well", "done"]);
    expect(p.pieces.map((x) => [x.t, x.a])).toEqual([
      ["T₅ = 23", 0],
      ["so", 0],
      ["done", 2],
    ]);
  });

  test("a tag between words neither joins nor splits them; spaces squeezed", () => {
    expect(parseLine("one  [laughs]  two").words).toEqual(["one", "two"]);
    expect(parseLine("one[laughs]two").words).toEqual(["onetwo"]);
    expect(parseLine("  a   b ").voiced).toBe("a b");
  });

  test("broken markup says what is wrong", () => {
    expect(() => parseLine("{4n − 1 four en")).toThrow(/needs its/);
    expect(() => parseLine("a } b")).toThrow(/outside/);
    expect(() => parseLine("a | b")).toThrow(/outside/);
    expect(() => parseLine("[not closed")).toThrow(/emotion tag/);
    expect(() => parseLine("{a [x]|b}")).toThrow(/tag inside/);
  });

  test("the voice's hash changes with what is said and its tags, never with the shown side of a group", () => {
    const h = (ta: string) => lineHash(LESSON_VOICE, parseLine(ta).voiced);
    expect(h("{4n − 1|four en minus one}")).toBe(h("{4n−1|four en minus one}"));
    expect(h("{4n − 1|four en minus one}")).not.toBe(h("{4n − 1|four en minus two}"));
    expect(h("[curious] hello")).not.toBe(h("hello"));
    expect(lineHash("another_voice", "hello")).not.toBe(lineHash(LESSON_VOICE, "hello"));
    expect(h("hello")).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe("the pattern machine's states", () => {
  test("a row by id is replaced in its place, a new one added, one dropped; the rest replaced or kept", () => {
    let s = applyPatch(EMPTY_PATTERN, { rows: [{ id: "t", k: "terms", c: ["4", "10", "16"] }, { id: "n", k: "plain", c: ["1", "2", "3"], l: "n" }], cap: "d = 6" });
    s = applyPatch(s, { rows: [{ id: "t", k: "terms", c: ["4", "10", "16", "?a"] }, { id: "m", k: "plain", c: ["6", "12", "18"] }] });
    expect(s.rows.map((r) => r.id)).toEqual(["t", "n", "m"]);
    expect(s.rows[0].c).toEqual(["4", "10", "16", "?a"]);
    expect(s.cap).toBe("d = 6");
    s = applyPatch(s, { drop: ["n"], cap: null, m: { r: "6n − 2", i: "100", o: "?b" } });
    expect(s.rows.map((r) => r.id)).toEqual(["t", "m"]);
    expect(s.cap).toBeUndefined();
    expect([...blanksIn(s).entries()]).toEqual([
      ["a", "t4"],
      ["b", "m.o"],
    ]);
    expect(columnsOf(s)).toBe(4);
    expect(applyPatch(s, { clear: true }).rows).toEqual([]);
  });

  test("a step's boxes, filled right, stay filled for the next steps; pointing starts fresh every step", () => {
    const steps: Script["steps"] = [
      { say: "a", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "?x"] }], hi: ["t2"] }, ask: { k: "fill", want: { x: "16" } }, right: "r", wrong: "w" },
      { say: "b", tool: { rows: [{ id: "d", k: "steps", c: ["+6", "+6"] }] } },
      { say: "c", at: [{ w: 0, tool: { hi: ["t3"] } }] },
    ];
    const st = statesOf({ steps });
    expect(st[0].rows[0].c).toEqual(["4", "10", "?x"]);
    expect(st[0].hi).toEqual(["t2"]);
    expect(st[1].rows[0].c).toEqual(["4", "10", "16"]);
    expect(st[1].hi).toBeUndefined();
    expect(askStateOf({ steps }, 2).hi).toEqual(["t3"]);
    expect(fillBlanks(st[0], { x: "16" }).rows[0].c[2]).toBe("16");
  });
});

describe("his answers", () => {
  test("the same number written his other ways", () => {
    expect(numberOf("−3")).toBe(-3);
    expect(numberOf("08")).toBe(8);
    expect(numberOf("2¾")).toBe(2.75);
    expect(numberOf("2 3/4")).toBe(2.75);
    expect(numberOf("11/4")).toBe(2.75);
    expect(numberOf("-⅓")).toBeCloseTo(-1 / 3);
    expect(numberOf("1,250")).toBe(1250);
    expect(numberOf("4n")).toBeNull();
    for (const [a, b] of [
      ["0.30", "0.3"],
      ["-3", "−3"],
      ["2 3/4", "2¾"],
      ["08", "8"],
    ])
      expect(sameAnswer(a, b)).toBe(true);
    expect(sameAnswer("3", "−3")).toBe(false);
    expect(sameAnswer("", "0")).toBe(false);
  });

  test("the same general term written another way (same values for n = 1 to 7)", () => {
    expect(sameAnswer("4n-1", "4n − 1")).toBe(true);
    expect(sameAnswer("-1+4n", "4n − 1")).toBe(true);
    expect(sameAnswer("4×n−1", "4n − 1")).toBe(true);
    expect(sameAnswer("2(n+1)+3", "2n + 5")).toBe(true);
    expect(sameAnswer("100-3n", "100 − 3n")).toBe(true);
    expect(sameAnswer("n(n+1)/2", "(n² + n)/2".replace("n²", "n*n"))).toBe(true);
    expect(sameAnswer("4n+1", "4n − 1")).toBe(false);
    expect(sameAnswer("4n", "4n − 1")).toBe(false);
    expect(exprOf("4n-")).toBeNull();
    expect(exprOf("2((n)")).toBeNull();
    expect(exprOf("abc")).toBeNull();
  });

  test("words compare without spaces or case; the right one per box; the usual mistake found", () => {
    expect(sameAnswer(" Yes ", "yes")).toBe(true);
    const ask = { k: "fill" as const, want: { a: "22", b: "28" } };
    expect(judge(ask, { a: "22", b: "27" })).toEqual({ ok: false, boxes: { a: true, b: false } });
    expect(judge(ask, { a: "22", b: "28" }).ok).toBe(true);
    expect(judge({ k: "pick", opts: ["Yes", "No"], ok: 1 }, 1).ok).toBe(true);
    expect(judge({ k: "tap", at: "t3" }, "t2").ok).toBe(false);
    const step: Step = { say: "q", ask, miss: [{ is: { b: "26" }, say: "m1" }, { is: { a: "20", b: "24" }, say: "m2" }] };
    expect(missOf(step, { a: "22", b: "26" })?.say).toBe("m1");
    expect(missOf(step, { a: "20", b: "24" })?.say).toBe("m2");
    expect(missOf(step, { a: "20", b: "25" })).toBeNull();
    expect(missOf({ say: "q", miss: [{ is: 0, say: "m3" }] }, 0)?.say).toBe("m3");
  });

  test("the pad shows the keys the answers need", () => {
    expect(padKeys({ k: "fill", want: { a: "22" } })).toEqual([]);
    expect(padKeys({ k: "fill", want: { a: "−8" } })).toEqual(["-"]);
    expect(padKeys({ k: "fill", want: { a: "0.5" } })).toEqual([".".toString()]);
    expect(padKeys({ k: "fill", want: { a: "6n − 2" } })).toEqual(["n", "+", "-"]);
    expect(padKeys({ k: "fill", want: { a: "7" }, keys: "()" })).toEqual(["(", ")"]);
    expect(padKeys({ k: "pick", opts: ["a", "b"], ok: 0 })).toEqual([]);
  });
});

/** A made-up lesson that passes the check: the tests below break one thing at a time. */
function sample(): Script {
  return {
    v: 1,
    unit: "G7-U99",
    sk: "kz1",
    skill: "G7-U99-S2",
    tool: "pattern",
    lines: [
      { id: "l01", ta: "[curious] Look: {4, 10, 16|four comma, ten comma, sixteen}.", en: "Look at the pattern." },
      { id: "l02", ta: "What comes next?" },
      { id: "r01", ta: "[excited] Yes! {22|twenty two}." },
      { id: "m01", ta: "Count the jump again." },
      { id: "w01", ta: "Not quite." },
      { id: "s01", ta: "It is {22|twenty two}." },
      { id: "l03", ta: "Is {50|fifty} in it?" },
      { id: "r02", ta: "Right." },
      { id: "w02", ta: "Look again." },
    ],
    steps: [
      { say: "l01", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16"] }] }, at: [{ w: 1, tool: { rows: [{ id: "d", k: "steps", c: ["+6", "+6"] }], hi: ["t2"] } }] },
      { say: "l02", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16", "?a"] }] }, ask: { k: "fill", want: { a: "22" } }, right: "r01", miss: [{ is: { a: "20" }, say: "m01" }], wrong: "w01", show: "s01" },
      { say: "l03", tool: { m: { r: "6n − 2", i: "?n", o: "50" } }, ask: { k: "fill", want: { n: "8⅔" } }, right: "r02", wrong: "w02" },
    ],
  };
}
const SKILLS = [
  { id: "G7-U99-S1", k: "kz0" },
  { id: "G7-U99-S2", k: "kz1" },
];

describe("the check (the app's save and the chat's tool)", () => {
  test("a good lesson passes; its numbers; every line's voice hash", () => {
    expect(lessonProblem(sample(), "G7-U99", SKILLS)).toBe("");
    expect(lessonCounts(sample())).toEqual({ steps: 3, checks: 2, lines: 9, words: 29 });
    expect(hashesOf(sample()).size).toBe(9);
  });

  const broken: [string, (s: Script) => void, RegExp][] = [
    ["another unit", (s) => (s.unit = "G7-U98"), /is for G7-U98/],
    ["a key not of the unit", (s) => (s.sk = "kq9"), /not one of G7-U99's skills/],
    ["the skill moved", (s) => (s.skill = "G7-U99-S1"), /is G7-U99-S2 now/],
    ["a line twice", (s) => s.lines.push({ id: "l01", ta: "again" }), /comes twice/],
    ["broken markup", (s) => (s.lines[1].ta = "What {comes next"), /Line l02: a "\{" needs/],
    ["a line never said", (s) => s.lines.push({ id: "l09", ta: "spare" }), /l09 is never said/],
    ["a step naming no line", (s) => (s.steps[0].say = "l99"), /Step 1: line "l99"/],
    ["a move past the line's words", (s) => (s.steps[0].at![0].w = 9), /l01 says 6 words/],
    ["a box asked that isn't there", (s) => (s.steps[1].ask = { k: "fill", want: { b: "22" } }), /box "b" but the tool has no "\?b"/],
    ["a box there but not asked", (s) => (s.steps[1].ask = { k: "pick", opts: ["22", "20"], ok: 0 }), /has boxes \(\?a\) but the check is a pick/],
    ["a box with nothing to check", (s) => (s.steps[0].tool = { rows: [{ id: "t", k: "terms", c: ["4", "?q"] }] }), /\?q is on the screen with nothing to check/],
    ["a box twice", (s) => (s.steps[1].tool = { rows: [{ id: "t", k: "terms", c: ["?a", "10", "16", "?a"] }] }), /twice: one id, one box/],
    ["no right reply", (s) => delete s.steps[1].right, /needs the owl's right reply/],
    ["a mistake that is right", (s) => (s.steps[1].miss = [{ is: { a: "22" }, say: "m01" }]), /a "mistake" that is the right answer/],
    ["pointing at nothing", (s) => (s.steps[0].at![0].tool.hi = ["t7"]), /points at no cell/],
    ["too many cells", (s) => (s.steps[0].tool = { rows: [{ id: "t", k: "terms", c: ["1", "2", "3", "4", "5", "6", "7", "8", "9"] }] }), /8 at most/],
    ["a bad box id", (s) => (s.steps[0].tool = { rows: [{ id: "t", k: "terms", c: ["?A1"] }] }), /a box is "\?" and a short id/],
    ["a pick of one chip", (s) => {
      s.steps[2].tool = { m: null };
      s.steps[2].ask = { k: "pick", opts: ["Yes"], ok: 0 };
    }, /2 to 4 chips/],
    ["a figure with a stage too big", (s) => (s.steps[0].tool!.fig = { k: "sq", n: [1, 2, 30] }), /0 to 12/],
  ];
  for (const [what, breakIt, words] of broken) {
    test(`refused: ${what}`, () => {
      const s = sample();
      breakIt(s);
      expect(lessonProblem(s, "G7-U99", SKILLS)).toMatch(words);
    });
  }
});

describe("the voice's clips", () => {
  test("an mp3 by its first bytes; word times in order, inside the clip, one pair a word", () => {
    expect(isMp3(new Uint8Array([0x49, 0x44, 0x33, 4]))).toBe(true);
    expect(isMp3(new Uint8Array([0xff, 0xfb, 0x90, 0]))).toBe(true);
    expect(isMp3(new TextEncoder().encode("%PDF"))).toBe(false);
    expect(timesProblem([0.1, 0.4, 0.5, 0.9], 2, 1.2)).toBe("");
    expect(timesProblem([0.1, 0.4], 2, 1.2)).toMatch(/for 2 words/);
    expect(timesProblem([0.5, 0.4, 0.5, 0.9], 2, 1.2)).toMatch(/back in time/);
    expect(timesProblem([0.1, 0.4, 0.5, 3], 2, 1.2)).toMatch(/outside the clip/);
  });
});

describe("the emulator's made-up lesson (mobile/e2e/lesson.json)", () => {
  test("passes THE check, so the run-through on the emulator plays a lesson the app would save", async () => {
    const { readFileSync } = await import("node:fs");
    const s = JSON.parse(readFileSync(new URL("../mobile/e2e/lesson.json", import.meta.url), "utf8")) as Script;
    expect(lessonProblem(s, "G8-U01", [{ id: "G8-U01-S2", k: "kfake2" }])).toBe("");
    // Its first line has the emulator's one real clip: 7 spoken words.
    expect(parseLine(s.lines[0].ta).words).toHaveLength(7);
  });
});

describe("the chat's tool (scripts/lesson.ts)", () => {
  test("the aligner's word times for every spoken word: a word it skipped (a digit, a sign) gets the time between its neighbours", async () => {
    const { timesFor } = await import("../scripts/lesson");
    expect(
      timesFor(
        ["a", "b", "c"],
        [
          { text: "a", start: 0, end: 0.3 },
          { text: "c", start: 0.8, end: 1 },
        ],
        1.2,
      ),
    ).toEqual([0, 0.3, 0.3, 0.8, 0.8, 1]);
    // Nothing aligned at all: the clip spread over its words, in order, inside the clip.
    expect(timesFor(["a", "b"], [], 1)).toEqual([0, 1, 1, 1]);
    // An overlap of a frame is put in order.
    expect(timesFor(["a", "b"], [{ text: "a", start: 0, end: 0.52 }, { text: "b", start: 0.5, end: 0.9 }], 1)).toEqual([0, 0.52, 0.52, 0.9]);
  });
});
