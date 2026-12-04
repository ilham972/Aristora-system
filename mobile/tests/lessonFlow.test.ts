// A lesson step by step on the phone (src/lesson/flow.ts): the owl's line, his turn, right (blue), wrong (rose, the
// reply to his usual mistake), the answer shown after his second wrong try, the next step, the end; and the figures'
// counts. Made-up lines and numbers only.
import type { Script } from "../src/lesson/core";
import { figureOf } from "../src/lesson/figures";
import { begin, canCheck, check, choose, lineEnded, next, press, progress, select, tapCell, TRIES } from "../src/lesson/flow";

const script: Script = {
  v: 1,
  unit: "G7-U99",
  sk: "kz1",
  tool: "pattern",
  lines: [
    { id: "l01", ta: "Look." },
    { id: "l02", ta: "Next two?" },
    { id: "r01", ta: "Yes!" },
    { id: "m01", ta: "You added two." },
    { id: "w01", ta: "Not quite." },
    { id: "s01", ta: "It is 22 and 28." },
    { id: "l03", ta: "Is 50 in it?" },
    { id: "r02", ta: "Right." },
    { id: "w02", ta: "No." },
    { id: "l04", ta: "Tap the third." },
  ],
  steps: [
    { say: "l01", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16"] }] }, at: [{ w: 0, tool: { hi: ["t2"] } }] },
    { say: "l02", tool: { rows: [{ id: "t", k: "terms", c: ["4", "10", "16", "?a", "?b"] }] }, ask: { k: "fill", want: { a: "22", b: "28" } }, right: "r01", miss: [{ is: { a: "18" }, say: "m01" }], wrong: "w01", show: "s01" },
    { say: "l03", ask: { k: "pick", opts: ["Yes", "No"], ok: 1 }, right: "r02", wrong: "w02" },
    { say: "l04", ask: { k: "tap", at: "t3" }, right: "r02", wrong: "w02" },
  ],
};

test("a step that only teaches: its line, then Next", () => {
  let f = begin(script, 0);
  expect(f).toMatchObject({ k: 0, phase: "say", line: "l01" });
  expect(f.tool.hi).toBeUndefined();
  f = lineEnded(script, f);
  // Once the line is said, the tool is as its moves left it.
  expect(f).toMatchObject({ phase: "ready" });
  expect(f.tool.hi).toEqual(["t2"]);
  expect(progress(script, f)).toBe(0.25);
  f = next(script, f);
  expect(f).toMatchObject({ k: 1, phase: "say", line: "l02" });
});

test("a fill: his turn after the line, the boxes in order, Check only when all are filled; right first time", () => {
  let f = lineEnded(script, begin(script, 1));
  expect(f).toMatchObject({ phase: "ask", sel: "a" });
  f = press(press(f, "2"), "2");
  expect(canCheck(script, f)).toBe(false);
  f = select(f, "b");
  f = press(press(press(f, "2"), "9"), "⌫");
  f = press(f, "8");
  expect(f.given).toEqual({ a: "22", b: "28" });
  expect(canCheck(script, f)).toBe(true);
  f = check(script, f);
  expect(f).toMatchObject({ phase: "right", line: "r01", marks: { a: "ok", b: "ok" } });
  expect(f.tool.rows[0].c).toEqual(["4", "10", "16", "22", "28"]);
  expect(f.log).toEqual([{ s: 1, t: 1, ok: true }]);
});

test("wrong: the reply to his usual mistake, the wrong box rose (the right one stays); the second time the owl shows it", () => {
  let f = lineEnded(script, begin(script, 1));
  f = press(press(f, "1"), "8");
  f = select(f, "b");
  f = press(press(f, "2"), "8");
  f = check(script, f);
  expect(f).toMatchObject({ phase: "wrong", line: "m01", tries: 1, miss: "m01", marks: { a: "no", b: "ok" }, sel: "a" });
  // He may type again while the owl answers; the rose box clears as he types.
  f = press(f, "2");
  expect(f).toMatchObject({ phase: "ask", given: { a: "2", b: "28" } });
  expect(f.marks.a).toBeUndefined();
  f = press(f, "0");
  f = check(script, f);
  expect(f).toMatchObject({ phase: "wrong", line: "w01", tries: TRIES, queue: ["s01"] });
  // The reply said, the owl shows the answer: the boxes filled, the check logged as missed with his first mistake.
  f = lineEnded(script, f);
  expect(f).toMatchObject({ phase: "shown", line: "s01", given: { a: "22", b: "28" } });
  expect(f.log).toEqual([{ s: 1, t: 2, ok: false, m: "m01" }]);
  f = lineEnded(script, f);
  expect(f.phase).toBe("shown");
  f = next(script, f);
  expect(f).toMatchObject({ k: 2, phase: "say", log: [{ s: 1, t: 2, ok: false, m: "m01" }] });
});

test("a pick and a tap; the end", () => {
  let f = lineEnded(script, begin(script, 2, []));
  expect(canCheck(script, f)).toBe(false);
  f = check(script, choose(f, 0));
  expect(f).toMatchObject({ phase: "wrong", line: "w02", marks: { it: "no" } });
  f = lineEnded(script, f);
  expect(f.phase).toBe("ask");
  f = check(script, choose(f, 1));
  expect(f).toMatchObject({ phase: "right", log: [{ s: 2, t: 2, ok: false }] });
  f = next(script, f);
  f = lineEnded(script, f);
  // The tool of step 4 is the one he left at step 2 (its boxes filled).
  f = tapCell(script, f, "t3");
  f = check(script, f);
  expect(f.phase).toBe("right");
  f = next(script, f);
  expect(f.phase).toBe("end");
  expect(progress(script, f)).toBe(1);
});

test("the figures: square n², triangle n(n + 1)/2, rectangle n(n + 1), stick triangles 2n + 1, stick squares 3n + 1", () => {
  for (let n = 1; n <= 6; n++) {
    expect(figureOf({ k: "sq", n: [n] }, n).dots).toHaveLength(n * n);
    expect(figureOf({ k: "odd", n: [n] }, n).dots).toHaveLength(n * n);
    expect(figureOf({ k: "tri", n: [n] }, n).dots).toHaveLength((n * (n + 1)) / 2);
    expect(figureOf({ k: "rect", n: [n] }, n).dots).toHaveLength(n * (n + 1));
    expect(figureOf({ k: "rect", n: [n] }, n).dots.filter((d) => d.gold)).toHaveLength((n * (n + 1)) / 2);
    expect(figureOf({ k: "stri", n: [n] }, n).sticks).toHaveLength(2 * n + 1);
    expect(figureOf({ k: "ssq", n: [n] }, n).sticks).toHaveLength(3 * n + 1);
    expect(figureOf({ k: "rows", n: [n], rows: [[1, 0], [1, 1]] }, n).dots).toHaveLength(2 * n + 1);
  }
  expect(figureOf({ k: "sq", n: [0] }, 0)).toMatchObject({ w: 0, dots: [] });
});
